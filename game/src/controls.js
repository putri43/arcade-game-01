// Keyboard and mouse controls for Neon Meteor Breaker.
//
// The game reads movement every frame (arrows / A D, or the pointer's x), and
// edge-triggered actions (start, fire, pause) are consumed once by the loop, so
// holding Space never restarts the game by accident.

export const ACT_CONFIRM = 1;
export const ACT_PAUSE = 2;
export const ACT_FIRE_HELD = 4;

const KEY_LEFT = new Set(['ArrowLeft', 'a', 'A']);
const KEY_RIGHT = new Set(['ArrowRight', 'd', 'D']);
const KEY_FIRE = new Set([' ', 'Spacebar', 'ArrowUp', 'w', 'W']);
const KEY_CONFIRM = new Set([' ', 'Enter', 'Spacebar']);
const KEY_PAUSE = new Set(['p', 'P', 'Escape']);

export function createControls(canvas) {
  const held = new Set();
  let queued = 0;
  let pointerX = null;
  let pointerDown = false;

  function press(code) {
    if (KEY_CONFIRM.has(code)) queued |= ACT_CONFIRM;
    if (KEY_PAUSE.has(code)) queued |= ACT_PAUSE;
  }

  function onKeyDown(event) {
    if (KEY_LEFT.has(event.key) || KEY_RIGHT.has(event.key) || KEY_FIRE.has(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) press(event.key);
    held.add(event.key);
  }

  function onKeyUp(event) {
    held.delete(event.key);
  }

  function canvasX(clientX) {
    const box = canvas.getBoundingClientRect();
    return ((clientX - box.left) / box.width) * canvas.width;
  }

  function onPointerMove(event) {
    pointerX = canvasX(event.clientX);
  }

  function onPointerDown(event) {
    pointerX = canvasX(event.clientX);
    pointerDown = true;
    queued |= ACT_CONFIRM;
  }

  function onPointerUp() {
    pointerDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    /** -1, 0 or 1: where the ship should move this frame. */
    steer() {
      const left = held.has('ArrowLeft') || held.has('a') || held.has('A');
      const right = held.has('ArrowRight') || held.has('d') || held.has('D');
      if (left && !right) return -1;
      if (right && !left) return 1;
      return 0;
    },
    /** Pointer x in canvas pixels, or null when the pointer never moved. */
    pointerX() {
      return pointerX;
    },
    /** True while Space / ArrowUp / W is held, or the pointer is down. */
    firing() {
      if (pointerDown) return true;
      for (const key of KEY_FIRE) if (held.has(key)) return true;
      return false;
    },
    /** Actions pressed since the last call; clears them. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
