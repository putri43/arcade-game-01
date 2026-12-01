// Boot and the one loop of Neon Meteor Breaker.
//
// ?seed=N fixes the falling pattern. ?shot=cover|start|power|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice on a fixed
// clock and sets window.__shotReady for a screenshot. Without ?shot= the game
// runs: title, play, paused and game over, in fixed 1/60 s steps.

import { BEST_STORAGE_KEY, STEP } from './settings.js';
import { createRng } from './rng.js';
import { createSimulation, EV_GAME_OVER, EV_GOLD_BREAK, EV_POWERUP, EV_SHIP_HIT, EV_WAVE_CLEAR, resetSimulation, stepSimulation } from './simulation.js';
import { ACT_CONFIRM, ACT_PAUSE, createControls } from './controls.js';
import { createPainter, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './painter.js';
import { soundGold, soundHit, soundPower, soundShoot, soundWave, unlockSound } from './beeps.js';
import { stageScene } from './scenes.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** Clock the staged shots paint on, so a frame never depends on wall time. */
const SHOT_CLOCK_MS = 4200;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createSimulation(createRng(seed));
const painter = createPainter(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_STORAGE_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_STORAGE_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

/** A staged screenshot: paint the scene twice, then signal readiness. */
function runShot(name) {
  const scene = stageScene(name, state);
  let painted = 0;
  function paint() {
    painter.draw(scene.screen, state, scene.best, SHOT_CLOCK_MS);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const controls = createControls(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetSimulation(state);
    state.started = true;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${state.lives} lives. Wave 1.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${state.score}. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EV_SHIP_HIT) soundHit();
    if (events & EV_GOLD_BREAK) soundGold();
    if (events & EV_POWERUP) soundPower();
    if (events & EV_WAVE_CLEAR) soundWave();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: meteors fall behind the title, nothing can hit.
      stepSimulation(state, STEP, 0, false, true);
      return;
    }
    const firing = controls.firing();
    const timerBefore = state.fireTimer;
    const events = stepSimulation(state, STEP, controls.steer(), firing, false);
    if (firing && timerBefore <= 0) soundShoot();
    playEvents(events);
    if (events & EV_GAME_OVER) endGame();
    else if (events & EV_SHIP_HIT) announce(state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${state.lives} lives left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = controls.takeActions();
    if (actions & ACT_CONFIRM) unlockSound();
    if ((actions & ACT_CONFIRM) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if ((actions & ACT_PAUSE) && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if ((actions & (ACT_PAUSE | ACT_CONFIRM)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Mouse steering: the ship follows the pointer when it has moved.
    const pointerX = controls.pointerX();
    if (pointerX !== null && screen === SCREEN_PLAY) {
      state.ship.x = Math.max(8, Math.min(1280 - state.ship.width - 8, pointerX - state.ship.width / 2));
    }
    painter.draw(screen, state, best, now);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Meteor Breaker. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
