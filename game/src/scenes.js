// The staged scenes behind ?shot=cover|start|power|end.
//
// Each scene plays the real rules forward from a fresh world with a fixed
// seed, steered by a simple pilot, so the frame is what a short game really
// looks like — and the same seed always gives the same frame. The cover then
// sets its score, wave and combo to the planned values and adds a dense,
// readable field of meteors, bullets and explosions on top of that real state.
//
// Shot names and seeds live in shots.json at the repository root.

import { COMBO, METEOR, SHIP, STEP, VIEW } from './settings.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './painter.js';
import { EV_GAME_OVER, resetSimulation, stepSimulation } from './simulation.js';

const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the pilot checks each way it could move. */
const PILOT_FAR = 0.8;
const PILOT_NEAR = 0.3;

/** Seconds until steering `direction` runs the ship into a meteor; Infinity if never. */
function secondsToCrash(state, direction, horizon) {
  const ship = state.ship;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.max(8, Math.min(VIEW.width - SHIP.width - 8, ship.x + direction * SHIP.speed * t));
    for (const meteor of state.meteors) {
      const y = meteor.y + meteor.vy * t;
      const mx = meteor.x + meteor.vx * t;
      if (y + meteor.r > ship.y && y - meteor.r < ship.y + ship.height
        && mx + meteor.r > x - 6 && mx - meteor.r < x + ship.width + 6) return t;
    }
  }
  return Infinity;
}

/**
 * Steer toward the lowest meteor (to shoot it) when that way is safe, else
 * toward whichever way is hit last. `horizon` is the pilot's eyesight: far
 * for a careful player, near for a careless one.
 */
function pilot(state, horizon) {
  let lowest = null;
  for (const meteor of state.meteors) {
    if (!lowest || meteor.y > lowest.y) lowest = meteor;
  }
  const centre = state.ship.x + state.ship.width / 2;
  const target = lowest ? lowest.x : VIEW.width / 2;
  const wanted = target > centre + 10 ? 1 : target < centre - 10 ? -1 : 0;
  let best = wanted;
  let bestTime = secondsToCrash(state, wanted, horizon);
  for (const direction of [0, -1, 1]) {
    if (bestTime === Infinity) break;
    const time = secondsToCrash(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  return best;
}

/** Run the world forward `seconds`, firing the whole time, piloted. */
function playForward(state, seconds, horizon) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.over) break;
    stepSimulation(state, STEP, pilot(state, horizon), true, false);
  }
}

/** Add one meteor by hand at a fixed spot (staging only, never in play). */
function placeMeteor(state, x, y, radius, gold, vy) {
  state.meteors.push({
    x, y, r: radius,
    vx: 0, vy: vy ?? 120,
    hp: gold ? METEOR.goldHits : 1, maxHp: gold ? METEOR.goldHits : 1,
    gold, spin: 0.4, rot: 0.6,
  });
}

/** Add one bullet by hand at a fixed spot (staging only). */
function placeBullet(state, x, y) {
  state.bullets.push({ x, y, vx: 0, vy: -SHIP.bulletSpeed });
}

/** A ring of fading fragments at (x, y), from the state's own stream. */
function stageBurst(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const rush = state.rng.range(60, 240);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * rush, vy: Math.sin(angle) * rush,
      life: 0.55, maxLife: 0.8, color, size: state.rng.range(2, 5),
    });
  }
}

/**
 * Put `state` in the named scene and say which screen to draw over it and
 * which best score to show. Unknown names stage the opening.
 */
export function stageScene(name, state) {
  const rng = state.rng;
  if (name === 'cover') {
    resetSimulation(state);
    state.started = true;
    // Play forward until wave 3 with a careful pilot, so the field is real.
    let guard = 0;
    while (state.wave < 3 && guard < 60 * 240) {
      stepSimulation(state, STEP, pilot(state, PILOT_FAR), true, false);
      guard += 1;
    }
    // Then set the planned showcase numbers and thicken the field.
    state.score = 5400;
    state.streak = 5;
    state.comboLeft = COMBO.windowSeconds;
    state.lives = 3;
    state.credits = 2;
    state.banner = 0;
    state.ship.x = VIEW.width / 2 - SHIP.width / 2;
    state.ship.invuln = 0;
    state.ship.spreadUntil = 0;
    state.meteors.length = 0;
    state.bullets.length = 0;
    placeMeteor(state, 300, 250, 30, false, 130);
    placeMeteor(state, 470, 180, 24, false, 150);
    placeMeteor(state, 640, 300, 32, false, 120);
    placeMeteor(state, 820, 210, 27, false, 140);
    placeMeteor(state, 990, 290, 30, false, 125);
    placeMeteor(state, 905, 150, 26, true, 110);
    placeMeteor(state, 150, 350, 22, false, 145);
    placeMeteor(state, 1130, 360, 24, false, 135);
    placeBullet(state, 620, 520);
    placeBullet(state, 655, 470);
    placeBullet(state, 690, 540);
    placeBullet(state, 905, 420);
    stageBurst(state, 640, 300, '#ff7a2f', 16);
    stageBurst(state, 470, 180, '#ffb347', 12);
    stageBurst(state, 905, 150, '#ffd23e', 14);
    return { screen: SCREEN_PLAY, best: 12000 };
  }

  if (name === 'start') {
    resetSimulation(state);
    state.started = true;
    playForward(state, 4, PILOT_FAR);
    state.banner = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'power') {
    resetSimulation(state);
    state.started = true;
    playForward(state, 22, PILOT_FAR);
    state.banner = 0;
    // Keep the field readable: nothing may overlap the HUD band at the top.
    state.meteors = state.meteors.filter((m) => m.y > 130);
    // Thicken the mid-field so the moment reads as busy, not empty.
    state.ship.x = VIEW.width / 2 - SHIP.width / 2;
    state.ship.spreadUntil = state.elapsed + 6;
    placeMeteor(state, 330, 260, 26, false, 130);
    placeMeteor(state, 560, 190, 22, false, 145);
    placeMeteor(state, 830, 300, 30, false, 125);
    placeMeteor(state, 1060, 220, 24, true, 115);
    placeBullet(state, 600, 500);
    placeBullet(state, 640, 430);
    // A spread power-up falls just above the ship, mid-catch.
    state.powerups.push({ x: state.ship.x + state.ship.width / 2 + 40, y: 520, kind: 'spread', vy: 130 });
    return { screen: SCREEN_PLAY, best: state.score };
  }

  if (name === 'end') {
    resetSimulation(state);
    state.started = true;
    // A careless pilot that fires but never dodges: it scores a little,
    // then the meteors find it on their own.
    let guard = 0;
    while (!state.over && guard < 60 * 180) {
      const events = stepSimulation(state, STEP, 0, true, false);
      if (events & EV_GAME_OVER) break;
      guard += 1;
    }
    if (!state.over) {
      // Belt and braces: three direct hits end any run that survived.
      for (let i = 0; i < 3 && !state.over; i += 1) {
        state.ship.invuln = 0;
        state.ship.shield = false;
        state.meteors.push({
          x: state.ship.x + state.ship.width / 2, y: state.ship.y,
          r: 24, vx: 0, vy: 0, hp: 1, maxHp: 1, gold: false, spin: 0, rot: 0,
        });
        stepSimulation(state, STEP, 0, false, false);
      }
    }
    state.banner = 0;
    return { screen: SCREEN_OVER, best: 12000 };
  }

  // Anything else stages the title screen over a falling attract field.
  resetSimulation(state);
  playForward(state, 5, PILOT_FAR);
  return { screen: SCREEN_TITLE, best: 0 };
}
