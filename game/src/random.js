// A tiny seeded random number generator (mulberry32). The game never calls
// Math.random for anything that shows on screen, so a given seed always
// paints the same stars, the same lantern sway and the same frame — which is
// what makes the staged screenshots reproducible.

export function makeRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random in [min, max) from the given generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of `list` with the given generator. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}
