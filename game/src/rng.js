// Seeded random numbers for Neon Meteor Breaker.
//
// Every bit of chance in the game — where a meteor spawns, whether it is gold,
// what a power-up is — comes from one of these streams, so the same seed always
// plays the same game. The staged screenshots rely on that: ?seed=N renders the
// same frame on every machine. Nothing in the game calls Math.random().

/** Mulberry32: a small, fast seeded generator with a full 32-bit period. */
export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return {
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), state | 1);
      t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Next float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** Next integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** True with probability `p` (0..1). */
    chance(p) {
      return this.next() < p;
    },
    /** One element of `items`, uniformly. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
