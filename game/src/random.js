// Deadlight Station — seeded randomness.
// One job: deterministic pseudo-random numbers, so stars, sparks and flicker
// render exactly the same way every run (and every screenshot).

// mulberry32: small, fast, seedable.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A fixed star field for a room: same stars every time the room is drawn.
export function starField(seed, count, w, h) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * w,
      y: rng() * h,
      r: 0.5 + rng() * 1.6,
      twinkle: rng() * Math.PI * 2,
    });
  }
  return stars;
}

// Flicker value for the emergency lighting: deterministic in shot mode
// (fixed t), alive in play (t advances). Returns 0..1, mostly bright with
// occasional dips — a dying light, not a strobe.
export function flickerLevel(t) {
  const slow = Math.sin(t * 1.7) * 0.5 + 0.5;
  const fast = Math.sin(t * 13.1) * 0.5 + 0.5;
  const dip = Math.sin(t * 0.9) > 0.985 ? 0.25 : 1; // rare brown-out
  return Math.min(1, 0.55 + slow * 0.3 + fast * 0.15) * dip;
}
