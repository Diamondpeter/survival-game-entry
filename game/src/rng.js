// Ember Isle — deterministic randomness. Every roll in the game comes from a
// mulberry32 stream seeded per world, so a given seed always builds the same
// island and a given scripted run always renders the same screenshot.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a stream. */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A float in [min, max) from a stream. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from a stream. */
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
