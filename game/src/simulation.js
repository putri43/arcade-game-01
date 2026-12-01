// The world of Neon Meteor Breaker: ship, meteors, bullets, power-ups, waves.
//
// One fixed-step function advances everything. The boot loop calls it at
// 1/60 s; the staged screenshots call it hundreds of times in a row to reach a
// real mid-game state. All chance comes from the seeded stream, so a seed
// replays the same game exactly.

import {
  BULLET, COMBO, CREDITS_START, LIVES_START, METEOR, POWERUP, SHIP, STEP, VIEW, wavePlan,
} from './settings.js';

export const EV_NONE = 0;
export const EV_SHIP_HIT = 1;
export const EV_GAME_OVER = 2;
export const EV_WAVE_CLEAR = 4;
export const EV_POWERUP = 8;
export const EV_GOLD_BREAK = 16;

/** A fresh, empty state. `rng` is the seeded stream this run plays with. */
export function createSimulation(rng) {
  const state = {
    rng,
    ship: {
      x: VIEW.width / 2 - SHIP.width / 2, y: SHIP.y, width: SHIP.width, height: SHIP.height,
      invuln: 0, shield: false, spreadUntil: 0,
    },
    bullets: [],
    meteors: [],
    powerups: [],
    particles: [],
    stars: [],
    score: 0,
    wave: 1,
    lives: LIVES_START,
    credits: CREDITS_START,
    streak: 0,
    comboLeft: 0,
    spawnLeft: 0,
    spawnTimer: 0,
    fireTimer: 0,
    elapsed: 0,
    banner: 0,
    shake: 0,
    over: false,
    started: false,
  };
  resetSimulation(state);
  return state;
}

/** Restart the run: wave 1, full lives, an empty sky, a fresh starfield. */
export function resetSimulation(state) {
  const { rng } = state;
  state.ship.x = VIEW.width / 2 - SHIP.width / 2;
  state.ship.invuln = 0;
  state.ship.shield = false;
  state.ship.spreadUntil = 0;
  state.bullets.length = 0;
  state.meteors.length = 0;
  state.powerups.length = 0;
  state.particles.length = 0;
  state.score = 0;
  state.wave = 1;
  state.lives = LIVES_START;
  state.credits = CREDITS_START;
  state.streak = 0;
  state.comboLeft = 0;
  state.spawnTimer = 0.6;
  state.fireTimer = 0;
  state.elapsed = 0;
  state.banner = 2.2;
  state.shake = 0;
  state.over = false;
  state.started = false;
  state.stars = [];
  for (let i = 0; i < 90; i += 1) {
    state.stars.push({
      x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height),
      size: rng.range(0.6, 2.2), phase: rng.range(0, Math.PI * 2),
    });
  }
  state.spawnLeft = wavePlan(1).count;
}

/** Current combo multiplier from the hit streak. */
export function comboMultiplier(state) {
  return Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.streak / COMBO.hitsPerStep));
}

/** Score a broken meteor, growing the streak and refreshing its window. */
function bankPoints(state, base) {
  state.streak += 1;
  state.comboLeft = COMBO.windowSeconds;
  state.score += base * comboMultiplier(state);
}

/** Burst of glowing fragments at (x, y). */
function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const rush = state.rng.range(speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * rush, vy: Math.sin(angle) * rush,
      life: state.rng.range(0.35, 0.8), maxLife: 0.8,
      color, size: state.rng.range(2, 5),
    });
  }
}

/** Drop one meteor from the top of the sky, gold sometimes. */
function spawnMeteor(state) {
  const plan = wavePlan(state.wave);
  const gold = state.rng.chance(plan.goldChance);
  const radius = gold ? METEOR.goldRadius : state.rng.range(METEOR.minRadius, METEOR.maxRadius);
  state.meteors.push({
    x: state.rng.range(radius + 10, VIEW.width - radius - 10),
    y: -radius - 8,
    r: radius,
    vx: state.rng.range(-plan.driftMax, plan.driftMax),
    vy: state.rng.range(plan.fallMin, plan.fallMax),
    hp: gold ? METEOR.goldHits : 1,
    maxHp: gold ? METEOR.goldHits : 1,
    gold,
    spin: state.rng.range(-1.6, 1.6),
    rot: state.rng.range(0, Math.PI * 2),
  });
}

/** Fire from the ship's nose; a spread power-up fires three at once. */
function fireBullets(state) {
  const noseX = state.ship.x + state.ship.width / 2;
  const noseY = state.ship.y - 6;
  const spread = state.elapsed < state.ship.spreadUntil;
  const angles = spread ? [-0.16, 0, 0.16] : [0];
  for (const tilt of angles) {
    state.bullets.push({
      x: noseX, y: noseY,
      vx: Math.sin(tilt) * SHIP.bulletSpeed, vy: -Math.cos(tilt) * SHIP.bulletSpeed,
    });
  }
  state.fireTimer = SHIP.fireGap;
}

/** Break a meteor: points, particles, maybe a power-up, maybe a gold bonus. */
function breakMeteor(state, meteor) {
  meteor.alive = false;
  const colour = meteor.gold ? '#ffd23e' : '#ff7a2f';
  burst(state, meteor.x, meteor.y, colour, meteor.gold ? 26 : 14, 260);
  burst(state, meteor.x, meteor.y, '#ffffff', 6, 160);
  bankPoints(state, meteor.gold ? METEOR.goldPoints : METEOR.points);
  if (meteor.gold || state.rng.chance(METEOR.dropChance)) {
    state.powerups.push({
      x: meteor.x, y: meteor.y,
      kind: meteor.gold ? 'life' : state.rng.pick(POWERUP.kinds),
      vy: POWERUP.fallSpeed,
    });
  }
  return meteor.gold ? EV_GOLD_BREAK : EV_NONE;
}

/** A meteor reaches the ship: shield absorbs it, else a life is lost. */
function hitShip(state) {
  const ship = state.ship;
  if (ship.invuln > 0 || state.over) return EV_NONE;
  if (ship.shield) {
    ship.shield = false;
    ship.invuln = 1.2;
    burst(state, ship.x + ship.width / 2, ship.y, '#37f4ff', 18, 220);
    return EV_SHIP_HIT;
  }
  state.lives -= 1;
  state.streak = 0;
  state.comboLeft = 0;
  ship.invuln = SHIP.invulnerableSeconds;
  state.shake = 0.45;
  burst(state, ship.x + ship.width / 2, ship.y + ship.height / 2, '#ff3b6b', 30, 320);
  if (state.lives <= 0) {
    state.over = true;
    return EV_SHIP_HIT | EV_GAME_OVER;
  }
  return EV_SHIP_HIT;
}

/** Catch a falling power-up and apply it. */
function collectPowerup(state, drop) {
  drop.alive = false;
  if (drop.kind === 'spread') state.ship.spreadUntil = state.elapsed + POWERUP.spreadSeconds;
  else if (drop.kind === 'shield') state.ship.shield = true;
  else if (drop.kind === 'life') state.lives = Math.min(LIVES_START, state.lives + 1);
  burst(state, drop.x, drop.y, '#37f4ff', 12, 180);
  return EV_POWERUP;
}

/** Begin the next wave once the sky is empty. */
function startWave(state, wave) {
  state.wave = wave;
  state.spawnLeft = wavePlan(wave).count;
  state.spawnTimer = 0.8;
  state.banner = 2.2;
}

/**
 * Advance the world one fixed step.
 * `steer` is -1/0/1, `firing` true while the fire control is held, `demo`
 * runs the attract mode (meteors fall, nothing can hurt the ship).
 * Returns a bitmask of EV_* events that happened this step.
 */
export function stepSimulation(state, dt, steer, firing, demo) {
  let events = EV_NONE;
  state.elapsed += dt;
  if (state.banner > 0) state.banner -= dt;
  if (state.shake > 0) state.shake -= dt;
  if (state.ship.invuln > 0) state.ship.invuln -= dt;
  if (state.comboLeft > 0) {
    state.comboLeft -= dt;
    if (state.comboLeft <= 0) state.streak = 0;
  }

  // Ship: keyboard steers; firing is a held control with a fixed gap.
  const ship = state.ship;
  if (!demo) {
    ship.x += steer * SHIP.speed * dt;
    ship.x = Math.max(8, Math.min(VIEW.width - SHIP.width - 8, ship.x));
    state.fireTimer -= dt;
    if (firing && state.fireTimer <= 0) fireBullets(state);
  }

  // Waves: meteors arrive on a timer until the wave's count is spent.
  if (state.spawnLeft > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnMeteor(state);
      state.spawnLeft -= 1;
      state.spawnTimer = wavePlan(state.wave).spawnGap;
    }
  } else if (state.meteors.length === 0 && !state.over) {
    // The sky is empty: the wave is cleared and the next one begins.
    // (In attract mode this just keeps meteors falling behind the title.)
    events |= EV_WAVE_CLEAR;
    startWave(state, state.wave + 1);
  }

  // Bullets fly straight up (spread ones slant) and leave at the top.
  for (const bullet of state.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  }
  state.bullets = state.bullets.filter((b) => b.y > -24 && b.x > -24 && b.x < VIEW.width + 24);

  // Meteors tumble down, drifting sideways, bouncing softly off the walls.
  for (const meteor of state.meteors) {
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    meteor.rot += meteor.spin * dt;
    if (meteor.x < meteor.r) { meteor.x = meteor.r; meteor.vx = Math.abs(meteor.vx); }
    if (meteor.x > VIEW.width - meteor.r) { meteor.x = VIEW.width - meteor.r; meteor.vx = -Math.abs(meteor.vx); }
  }
  state.meteors = state.meteors.filter((m) => m.y < VIEW.height + m.r + 20);

  // Power-ups drift down slowly, waiting to be caught.
  for (const drop of state.powerups) drop.y += drop.vy * dt;
  state.powerups = state.powerups.filter((d) => d.y < VIEW.height + 30);

  // Particles fade out.
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy = p.vy * 0.985 + 60 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Bullets vs meteors: a hit chips the meteor; a break pays out.
  for (const bullet of state.bullets) {
    if (bullet.spent) continue;
    for (const meteor of state.meteors) {
      if (meteor.alive === false) continue;
      const dx = bullet.x - meteor.x;
      const dy = bullet.y - meteor.y;
      if (dx * dx + dy * dy < meteor.r * meteor.r) {
        bullet.spent = true;
        meteor.hp -= 1;
        burst(state, bullet.x, bullet.y, '#ffe95e', 4, 120);
        if (meteor.hp <= 0) events |= breakMeteor(state, meteor);
        break;
      }
    }
  }
  state.bullets = state.bullets.filter((b) => !b.spent);
  state.meteors = state.meteors.filter((m) => m.alive !== false);

  if (!demo && !state.over) {
    // Meteors vs ship: a touch costs a shield or a life.
    const cx = ship.x + ship.width / 2;
    const cy = ship.y + ship.height / 2;
    for (const meteor of state.meteors) {
      const dx = meteor.x - cx;
      const dy = meteor.y - cy;
      const reach = meteor.r + 16;
      if (dx * dx + dy * dy < reach * reach) {
        meteor.alive = false;
        burst(state, meteor.x, meteor.y, '#ff7a2f', 16, 240);
        events |= hitShip(state);
      }
    }
    state.meteors = state.meteors.filter((m) => m.alive !== false);

    // Power-ups vs ship: catch one to collect it.
    for (const drop of state.powerups) {
      if (drop.alive === false) continue;
      if (drop.y > ship.y - POWERUP.radius && drop.y < ship.y + ship.height + POWERUP.radius
        && drop.x > ship.x - POWERUP.radius && drop.x < ship.x + ship.width + POWERUP.radius) {
        events |= collectPowerup(state, drop);
      }
    }
    state.powerups = state.powerups.filter((d) => d.alive !== false);
  }

  return events;
}

/** Re-exported step size so callers never hard-code 1/60 twice. */
export { STEP };
