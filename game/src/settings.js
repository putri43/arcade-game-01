// Neon Meteor Breaker — tuning constants and shared names.
// One place holds every number the simulation and the painter agree on, so a
// wave, a meteor or a bullet never means two different things in two files.

export const VIEW = { width: 1280, height: 720 };

/** Fixed simulation step, seconds. The loop and the staged scenes both use it. */
export const STEP = 1 / 60;

export const SHIP = {
  width: 76,
  height: 34,
  y: 648,
  speed: 560,
  fireGap: 0.16,
  bulletSpeed: 780,
  invulnerableSeconds: 2.0,
};

export const BULLET = { width: 6, height: 18 };

export const METEOR = {
  minRadius: 15,
  maxRadius: 34,
  goldRadius: 26,
  /** Points for a plain meteor before the combo multiplier. */
  points: 100,
  /** Points for a gold meteor before the combo multiplier. */
  goldPoints: 500,
  /** Hits a gold meteor takes before it breaks. */
  goldHits: 3,
  /** Chance a destroyed meteor drops a power-up (gold always drops one). */
  dropChance: 0.14,
};

export const POWERUP = {
  radius: 16,
  fallSpeed: 130,
  spreadSeconds: 9,
  kinds: ['spread', 'shield', 'life'],
};

export const COMBO = {
  /** Seconds a streak may go quiet before it resets. */
  windowSeconds: 2.5,
  /** Hits per extra multiplier step. */
  hitsPerStep: 5,
  maxMultiplier: 5,
};

export const LIVES_START = 3;
export const CREDITS_START = 2;
export const BEST_STORAGE_KEY = 'neon-meteor-breaker-best';

/** Colours of the neon palette, shared by meteors, bullets and the HUD. */
export const PALETTE = {
  backgroundTop: '#070312',
  backgroundBottom: '#150833',
  gridLine: 'rgba(120, 80, 255, 0.10)',
  star: '#cfe8ff',
  shipHull: '#37f4ff',
  shipTrim: '#ff2fd6',
  bullet: '#ffe95e',
  meteorRock: '#8a5a3b',
  meteorHot: '#ff7a2f',
  gold: '#ffd23e',
  goldGlow: 'rgba(255, 210, 62, 0.55)',
  explosion: '#ffb347',
  heart: '#ff3b6b',
  text: '#f2f6ff',
  dimText: '#9fb4d8',
  comboGold: '#ffd23e',
  panel: 'rgba(8, 6, 24, 0.78)',
  panelEdge: '#4b2fd6',
};

/** How a wave is built: how many meteors, how fast, how often gold shows up. */
export function wavePlan(wave) {
  return {
    count: 6 + wave * 3,
    spawnGap: Math.max(0.55, 1.25 - wave * 0.09),
    fallMin: 95 + wave * 16,
    fallMax: 165 + wave * 22,
    goldChance: Math.min(0.22, 0.05 + wave * 0.02),
    driftMax: 34 + wave * 4,
  };
}
