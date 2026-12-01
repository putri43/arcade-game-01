// Tiny WebAudio bleeps for Neon Meteor Breaker.
//
// No audio files: every sound is a short oscillator burst made on the spot.
// The audio context is created on the first user gesture only, so the game
// stays silent (and error-free) in screenshot mode and before anyone plays.

let audio = null;
let master = null;

function ensureAudio() {
  if (audio) return audio;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
    master = audio.createGain();
    master.gain.value = 0.12;
    master.connect(audio.destination);
  } catch {
    audio = null;
  }
  return audio;
}

/** Unlock audio from a user gesture (key or pointer). Safe to call anytime. */
export function unlockSound() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** One short tone: `freq` Hz start, sliding to `slideTo`, lasting `seconds`. */
function blip(freq, slideTo, seconds, shape) {
  const ctx = ensureAudio();
  if (!ctx || !master) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + seconds);
    gain.gain.setValueAtTime(1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

export const soundShoot = () => blip(880, 320, 0.08, 'square');
export const soundBreak = () => blip(220, 40, 0.22, 'sawtooth');
export const soundGold = () => { blip(660, 990, 0.12, 'sine'); blip(990, 1320, 0.16, 'sine'); };
export const soundHit = () => blip(160, 50, 0.35, 'sawtooth');
export const soundPower = () => blip(520, 1040, 0.18, 'triangle');
export const soundWave = () => { blip(392, 392, 0.1, 'triangle'); blip(523, 523, 0.14, 'triangle'); };
