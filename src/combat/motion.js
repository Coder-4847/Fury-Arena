// Turns combat state into motion: limb targets in world space plus a curve for the torso behind them.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.js';
import { THROW, PRY, POWERS } from '../data/moves.js';

const KEYS = ['twist', 'lean', 'side', 'drop', 'rear', 'neck', 'jaw', 'thrust', 'tail'], v = new THREE.Vector3(), w = new THREE.Vector3();
const easeIn = (t) => t * t * (2.2 - 1.2 * t), easeOut = (t) => 1 - (1 - t) ** 3;
export const blank = () => { const o = { limbs: {}, spin: 0 }; for (const k of KEYS) o[k] = 0; return o; };

export class Motion {
  /** targetOf(aim, out) gives the point on the opponent a strike is meant for. */
  constructor(c, targetOf) { this.c = c; this.targetOf = targetOf; this.out = blank(); this.T = new THREE.Vector3(); }
  local(p, out) { const b = this.c.body, s = Math.sin(b.yaw), c = Math.cos(b.yaw); return out.set(b.pos.x + p[0] * c + p[2] * s, b.pos.y + p[1], b.pos.z - p[0] * s + p[2] * c); }
  limb(k, p, weight, extra) { const L = this.out.limbs[k] ||= { p: new THREE.Vector3(), w: 0 }; L.p.copy(p); L.w = weight; L.live = true; L.pole = null; L.tip = null; L.pitch = 0; Object.assign(L, extra); return L; }
  blend(a, b, t) { for (const k of KEYS) this.out[k] = lerp(a[k] || 0, b[k] || 0, t); }

  sample(dt) {
    const c = this.c, o = this.out; o.spin = 0; for (const k in o.limbs) o.limbs[k].live = false; const target = {};
    if (c.state === 'strike' && c.cur) this.strike(c.cur, c.t);
    else {
      if (c.state === 'grab') this.grab(c, target); else if (c.state === 'pry') this.pry(c, target); else if (c.prop) this.hoist(c, target, 1); else if (c.state === 'power') this.power(c, target);
      const k = 1 - Math.exp(-11 * dt); for (const n of KEYS) o[n] = lerp(o[n], target[n] || 0, dt ? k : 1);
    }
    for (const k in o.limbs) if (!o.limbs[k].live) o.limbs[k].w = 0; return o;
  }
  strike(s, t) {
    const a = s.wind, b = a + s.hit, h = b + s.hold, [W, H] = s.body;
    if (t < a) this.blend({}, W, smooth(t / a)); else if (t < b) this.blend(W, H, easeIn((t - a) / s.hit)); else if (t < h) this.blend(H, H, 1); else this.blend(H, {}, smooth((t - h) / s.rec));
    if (s.spin) { const k = t < a ? 0.09 * smooth(t / a) : t < b ? lerp(0.09, 0.55, (t - a) / s.hit) : t < h ? lerp(0.55, 0.75, easeOut((t - b) / s.hold)) : lerp(0.75, 1, smooth((t - h) / s.rec)); this.out.spin = -k * Math.PI * 2; }
    if (!s.W) return; if (s.T) this.local(s.T, this.T); else if (t < b) this.targetOf(s.aim, this.T);
    const W0 = this.local(s.W, new THREE.Vector3()), F = v.set(...s.F); { const y = this.c.body.yaw, x = F.x, z = F.z; F.x = x * Math.cos(y) + z * Math.sin(y); F.z = -x * Math.sin(y) + z * Math.cos(y); }
    const P = new THREE.Vector3(); let weight = 1;
    if (t < a) { P.copy(W0); weight = smooth(t / a); }
    else if (t < b) { const k = easeIn((t - a) / s.hit), M = s.M ? this.local(s.M, w) : w.copy(W0).lerp(this.T, 0.5); P.copy(W0).multiplyScalar((1 - k) ** 2).addScaledVector(M, 2 * k * (1 - k)).addScaledVector(this.T, k * k); }
    else if (t < h) P.copy(this.T).addScaledVector(F, easeOut((t - b) / s.hold)); else { P.copy(this.T).add(F); weight = 1 - smooth((t - h) / s.rec); }
    const x = { pole: s.pole, tip: s.tip, pitch: s.limb[0] === 'K' ? (t < a ? 0.5 : -0.75) * weight : 0 }; this.limb(s.limb, P, weight, x);
    if (s.both) this.limb('L', P.clone().add(this.local([s.span || 5, 0, 0], w).sub(this.c.body.pos)), weight, x);
  }
  /** Arms up under a building. */
  hoist(c, T, k) { T.lean = -0.1; T.drop = 4; const sway = Math.sin(c.body.time * 1.7) * 1.4; for (const s of [1, -1]) this.limb(s > 0 ? 'L' : 'R', this.local([s * 13, lerp(40, 85, k) + sway, lerp(30, 3, k)], new THREE.Vector3()), 1, { pole: 'out' }); }
  /** Dig in low, tear loose, heave overhead. */
  pry(c, T) {
    if (c.landed) { const k = smooth((c.t - PRY.rip) / (PRY.end - PRY.rip)); this.hoist(c, T, k); T.lean = lerp(0.4, -0.16, k); T.drop = lerp(13, 3, k); return; }
    const k = smooth(c.t / 0.35), j = Math.sin(c.t * 46) * 1.3 * k; T.lean = 0.42; T.drop = 13 * k; for (const s of [1, -1]) this.limb(s > 0 ? 'L' : 'R', this.local([s * 14 + j, 36, 29 + j], new THREE.Vector3()), k, { pole: 'out' });
  }
  grab(c, T) {
    const f = c.foe.body, hold = c.stage === 'hold', k = c.t / THROW.hold; if (c.stage === 'done') { T.lean = 0.42; T.drop = 5; T.twist = 0.1; for (const s of [1, -1]) this.limb(s > 0 ? 'L' : 'R', this.local([s * 9, 58, 30], new THREE.Vector3()), 1 - smooth(c.t / THROW.rec)); return; }
    T.lean = hold ? (k < 0.3 ? 0.3 : k < 0.75 ? -0.34 : 0.35) : 0.22; T.drop = hold ? (k < 0.35 ? 9 : k < 0.75 ? 1 : 5) : 5; T.rear = hold ? 0.5 : 0.25; T.jaw = 0.6; const p = new THREE.Vector3();
    for (const s of [1, -1]) { if (hold) { f.point('gut', p, c.body.pos); const y = c.body.yaw; p.x += Math.cos(y) * s * 11; p.z += -Math.sin(y) * s * 11; } else this.local([s * 14, 54, 26], p); this.limb(s > 0 ? 'L' : 'R', p, smooth(c.stage === 'hold' ? 1 : c.t / 0.25), { pole: 'out' }); }
  }
  power(c, T) {
    const p = POWERS[c.power], t = c.t, P = new THREE.Vector3(), up = (a, b) => smooth((t - a) / (b - a));
    if (c.power === 'tether') { const k = up(0, 0.3), rec = 1 - up(p.end - 0.35, p.end); T.twist = -0.5 * rec; T.lean = c.hooked ? -0.16 : 0.12; T.drop = 4; if (t < p.fire) this.local([14, 60, 10 + 16 * k], P); else { this.targetOf('chest', P); const o = this.local([9, 62, 27], w); P.sub(o).setLength(4).add(o); } this.limb('L', P, k * rec); }
    else if (c.power === 'noonbreak') { const k = up(0, 0.6), rec = 1 - up(p.stop, p.end); T.lean = (c.stage === 'fire' ? 0.02 + Math.sin(t * 60) * 0.008 : -0.2) * rec; T.drop = 6 * rec; for (const s of [1, -1]) this.limb(s > 0 ? 'L' : 'R', this.local([s * 25, 40, -8], P), k * rec, { pole: 'out' }); }
    else if (c.power === 'orbit') { const k = up(0, 0.5), rec = 1 - up(p.end - 0.45, p.end); if (t < p.fire - 0.16) { this.local([15, 88, 8], P); T.lean = -0.24; T.twist = 0.5; } else { this.local([4, 14, 27], P); T.lean = 0.8 * rec; T.twist = -0.5; T.drop = 12 * rec; } this.limb('L', P, k * rec); }
    else if (c.power === 'burrow') { if (c.stage === 'wind') { T.neck = 0.7; T.drop = 8; T.jaw = 0.3; T.rear = -0.12; const s = Math.sin(t * 22); this.limb('FL', this.local([14, 12 + 9 * s, 34], P), 1); this.limb('FR', this.local([-14, 12 - 9 * s, 34], P), 1); } else if (c.stage === 'up') { T.rear = 0.95 * (1 - up(0.35, 0.9)); T.neck = -0.7 * (1 - up(0.3, 0.9)); T.jaw = 1; } }
    else if (c.power === 'quake') { if (t < p.fire - 0.14) { T.rear = 0.7; T.neck = -0.5; T.jaw = 0.7; } else { T.rear = -0.14; T.neck = 0.95 * (1 - up(1.2, 1.7)); T.drop = 9; T.jaw = 0.2; } }
  }
}
