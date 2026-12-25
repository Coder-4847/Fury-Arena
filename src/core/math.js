// Small maths helpers with no renderer dependency, so tests can use them.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach: moves a toward b, closing `rate` e-folds per second. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export const approach = (a, b, step) => a < b ? Math.min(b, a + step) : Math.max(b, a - step);

/** Damped spring. freq in Hz, ratio 1 = no overshoot. */
export class Spring {
  constructor(freq = 2, ratio = 0.6, x = 0) { this.w = freq * Math.PI * 2; this.z = ratio; this.x = x; this.v = 0; this.target = x; }
  step(dt, target = this.target) {
    this.target = target;
    // Implicit Euler: stable at any frame time, which matters on slow devices.
    const { w, z } = this, k = w * w, c = 2 * z * w;
    this.v = (this.v + dt * k * (target - this.x)) / (1 + dt * c + dt * dt * k);
    this.x += this.v * dt;
    return this.x;
  }
  kick(v) { this.v += v; }
}

/** Deterministic random stream (mulberry32). */
export function rng(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + (b - a) * next();
  next.int = (a, b) => Math.floor(next.range(a, b + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  return next;
}
