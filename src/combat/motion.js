// Turns combat state into motion: limb targets in world space plus a curve for the torso behind them.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.js';
import { THROW, PRY } from '../data/moves.js';
import { POWERS } from '../data/powers.js';
import { FINISHERS } from '../data/finishers.js';

const KEYS = ['twist', 'lean', 'side', 'drop', 'rear', 'neck', 'jaw', 'thrust', 'tail'], v = new THREE.Vector3(), w = new THREE.Vector3();
const easeIn = (t) => t * t * (2.2 - 1.2 * t), easeOut = (t) => 1 - (1 - t) ** 3;
export const blank = () => { const o = { limbs: {}, spin: 0 }; for (const k of KEYS) o[k] = 0; return o; };

export class Motion {
  /** targetOf(aim, out) gives the point on the opponent a strike is meant for. */
  constructor(c, targetOf) { this.c = c; this.targetOf = targetOf; this.out = blank(); this.T = new THREE.Vector3(); }
  local(p, out) { const b = this.c.body, k = b.k || 1, s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = p[0] * k, z = p[2] * (k > 1 ? k : 1); return out.set(b.pos.x + x * c + z * s, b.pos.y + p[1] * k, b.pos.z - x * s + z * c); }
  limb(k, p, weight, extra) { const L = this.out.limbs[k] ||= { p: new THREE.Vector3(), w: 0 }; L.p.copy(p); L.w = weight; L.live = true; L.pole = null; L.tip = null; L.pitch = 0; Object.assign(L, extra); return L; }
  blend(a, b, t) { for (const k of KEYS) this.out[k] = lerp(a[k] || 0, b[k] || 0, t); }

  sample(dt) {
    const c = this.c, o = this.out; o.spin = o.wings = o.heads = 0; for (const k in o.limbs) o.limbs[k].live = false; const target = {};
    if (c.state === 'strike' && c.cur) this.strike(c.cur, c.t);
    else {
      if (c.state === 'finish') this.finish(c, target); else if (c.state === 'finished') this.suffer(c, target); else if (c.state === 'dazed') this.dazed(c, target); else if (c.state === 'grab') this.grab(c, target); else if (c.state === 'pry') this.pry(c, target); else if (c.prop) this.hoist(c, target, 1); else if (c.state === 'power') this.power(c, target);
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
    if (s.both && !this.c.lost('armL') && !this.c.lost('armR')) this.limb('L', P.clone().add(this.local([s.span || 5, 0, 0], w).sub(this.c.body.pos)), weight, x);
  }
  /** Swaying, guard gone, barely upright. */
  dazed(c, T) { const t = c.body.time, on = smooth(c.t / 0.4); T.lean = (0.34 + Math.sin(t * 1.6) * 0.08) * on; T.twist = Math.sin(t * 1.1) * 0.3 * on; T.side = Math.cos(t * 1.1) * 0.08; T.drop = (6 + Math.sin(t * 2.2) * 2) * on; T.neck = 0.4 * on; T.jaw = 0.5; T.rear = -0.06; if (!c.body.rig.fore) for (const s of [1, -1]) this.limb(s > 0 ? 'L' : 'R', this.local([s * 15, 25 + Math.sin(t * 1.4 + s) * 2, 6], new THREE.Vector3()), on * 0.9); }
  /** On the receiving end of a finisher. */
  suffer(c, T) {
    const f = c.foe, t = f.t, up = (a, z) => smooth((t - a) / (z - a)), beast = !!c.body.rig.fore, jolt = (at) => t > at && t < at + 0.5 ? Math.exp(-(t - at) * 7) * Math.sin((t - at) * 40) : 0, beats = FINISHERS[c.fin].beats, shake = beats.reduce((s, b) => s + jolt(b[0]), 0);
    if (c.fin === 'skull') { let k = 0; for (const [b, w] of beats) if (t >= b) k = w === 'burst' ? 0.55 : Math.min(1, k * 0.6 + 0.6) * (1 - 0.4 * up(b + 0.15, b + 0.8)); T.lean = 0.5 * k + 0.08; T.neck = beast ? 0.9 * k - 0.1 : 0.7 * k; T.drop = 13 * k; T.jaw = 0.6; T.side = shake * 0.2; T.rear = -0.1 * k; }
    else if (c.fin === 'maul') { const k = up(0.55, 0.85); T.lean = -0.3 * k + shake * 0.2; T.twist = Math.sin(t * 13) * 0.45 * up(1.4, 1.6) * (1 - up(2.9, 3.1)); T.drop = 7 * k; T.neck = -0.5 * k; }
    else { const k = up(0.45, 1.15), gone = up(3, 3.5) * (c.fin === 'blast' ? 0 : 1); T.rear = (0.95 - gone * 0.12) * k + shake * 0.08; T.neck = (-0.75 + gone * 1.3) * k + shake * 0.2; T.jaw = 1 - gone * 0.5; T.lean = beast ? 0 : -0.26 * k + gone * 0.5 + shake * 0.12; T.drop = 3 * k + gone * 6; T.twist = shake * 0.15; T.tail = shake; }
    // Clawing at whatever has hold of it, then not.
    const grip = up(0.7, 1.2) * (1 - up(3, 3.4)); if (grip > 0.01 && f.grasp && !beast) { const p = f.grasp; if (!c.lost('armL')) this.limb('L', p.clone().add(w.set(0, -3, 0)), grip * 0.85, { pole: 'out' }); if (!c.lost('armR') && c.fin !== 'blast') this.limb('R', this.local([-17, 34 + shake * 8, 14], new THREE.Vector3()), grip * 0.7, { pole: 'out' }); }
    if (beast && grip > 0.01) for (const s of [1, -1]) this.limb(s > 0 ? 'FL' : 'FR', this.local([s * 21, 40 + Math.sin(t * 9 + s) * 5, 27], new THREE.Vector3()), grip * 0.6);
  }
  finish(c, T) {
    const f = c.foe, t = c.t, p = FINISHERS[c.fin], up = (a, z) => smooth((t - a) / (z - a)), R = !c.lost('armR'), m = R ? -1 : 1, main = R ? 'R' : 'L', two = !c.armless && !c.lost('armL') && R, P = new THREE.Vector3(), Q = new THREE.Vector3(), rec = 1 - up(p.end - 0.9, p.end - 0.1);
    const hand = (side, at, k) => this.limb(side, at.clone(), k, { pole: 'out' }), brace = (k) => { if (!two) return; f.vital(Q); const y = c.body.yaw; Q.x += Math.cos(y) * 10; Q.z -= Math.sin(y) * 10; Q.y += 6; hand('L', Q, k); };
    if (c.fin === 'heart' || c.fin === 'core') {
      const wind = up(0.6, 1.1), in_ = easeIn(clamp((t - 1.24) / 0.16)), out = up(3, 3.28), high = up(3.25, 3.9), crush = up(4.32, 4.42), jerk = t > 1.4 && t < 3 ? Math.sin(t * 34) * 0.8 + [2.05, 2.55].reduce((s, b) => s + (t > b - 0.12 && t < b + 0.3 ? Math.sin((t - b + 0.12) / 0.42 * Math.PI) * 5 : 0), 0) : 0;
      f.vital(P); const y = c.body.yaw, s = Math.sin(y), z = Math.cos(y); P.x -= s * (jerk - 2); P.z -= z * (jerk - 2); this.local([m * 19, 50, -12], Q); const at = Q.clone().lerp(P, in_); if (out > 0) { this.local([m * 11, 58, 13], Q); at.lerp(Q, out); this.local([m * 12, 82, 17], Q); at.lerp(Q, high); }
      hand(main, at, up(0.35, 0.8) * rec); brace(up(0.25, 0.6) * (1 - up(3.05, 3.4))); T.twist = m * (-0.55 * wind * (1 - in_) + 0.35 * in_ * (1 - out) - 0.35 * out * (1 - high)); T.lean = (0.12 + 0.2 * in_ * (1 - out) - 0.22 * out) * rec; T.drop = (5 * wind * (1 - out) + 2 * crush) * rec; T.neck = -0.25 * high * rec; T.jaw = 0.5; return;
    }
    if (c.fin === 'skull') {
      let k = 0; const beats = p.beats.map((b) => b[0]); for (const b of beats) { const lead = b === beats[2] ? 0.95 : 0.6; if (t > b - lead && t < b) k = t < b - 0.17 ? up(b - lead, b - 0.3) : 1 - easeIn((t - b + 0.17) / 0.17) * 2; else if (t >= b && t < b + 0.4) k = -1 + up(b + 0.12, b + 0.4); }
      f.skull(P); P.y += 3; this.local([0, 98, k > 0 ? 2 : 14], Q); const at = k >= 0 ? this.local([0, 62, 20], new THREE.Vector3()).lerp(Q, k) : this.local([0, 62, 20], new THREE.Vector3()).lerp(P, -k), y = c.body.yaw; T.lean = k > 0 ? -0.26 * k : -0.62 * k; T.drop = k < 0 ? -8 * k : 1; T.neck = k > 0 ? -0.3 * k : -0.5 * k; T.jaw = 0.6; if (c.armless) { T.lean *= 1.3; return; }
      for (const s of two ? [1, -1] : [m]) hand(s > 0 ? 'L' : 'R', Q.copy(at).add(w.set(Math.cos(y) * s * 3.6, 0, -Math.sin(y) * s * 3.6)), up(0.1, 0.45) * rec); return;
    }
    if (c.fin === 'blast') {
      const kick = up(2.7, 2.78) * (1 - up(2.95, 3.6)); f.vital(P); this.local([m * 8, 55, 12], Q); const back = this.local([m * 17, 50, -14], new THREE.Vector3()), at = back.lerp(P, easeIn(clamp((t - 0.6) / 0.2))); at.lerp(Q, kick * 0.7); if (t > 0.8 && t < 2.7) { const j = (t - 0.8) * 0.5; at.x += Math.sin(t * 70) * j; at.y += Math.sin(t * 83) * j; }
      hand(main, at, up(0.2, 0.55) * (1 - up(3.1, 3.9))); brace(up(0.25, 0.6) * (1 - up(2.6, 2.75))); T.twist = m * (0.3 - 0.8 * kick); T.lean = 0.22 - 0.5 * kick; T.drop = 6; return;
    }
    const bite = up(0.45, 0.72), rend = up(3, 3.2), sh = up(1.4, 1.55) * (1 - up(2.8, 3)); T.jaw = t < 0.72 ? up(0, 0.4) : t < 3.9 ? 0.22 : 0.22 + 0.7 * up(3.9, 4.2) * rec; T.rear = (0.42 * bite - 0.15 * rend) * rec; T.neck = (-0.35 * up(0, 0.4) + 0.75 * bite - 0.95 * rend) * rec; T.thrust = 0.8 * bite * (1 - rend); T.twist = Math.sin(t * 13) * 0.55 * sh + 0.8 * rend * rec; T.drop = 3 * bite; T.lean = 0.3 * bite;
    f.vital(P); const y = c.body.yaw; for (const s of [1, -1]) { Q.copy(P).add(w.set(Math.cos(y) * s * 10, 6, -Math.sin(y) * s * 10)); if (c.body.rig.fore) this.limb(s > 0 ? 'FL' : 'FR', Q.clone(), bite * (1 - up(3.3, 3.8)) * 0.9); else if (!c.lost(s > 0 ? 'armL' : 'armR')) hand(s > 0 ? 'L' : 'R', Q, bite * rec); }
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
  /** Every power borrows one of a dozen stances. Beasts answer with neck, jaw and a rear instead of hands. */
  power(c, T) {
    const p = POWERS[c.power], t = c.t, b = c.body, P = new THREE.Vector3(), up = (a, z) => smooth((t - a) / Math.max(0.01, z - a)), beast = !!b.rig.fore, wind = c.stage === 'wind', left = c.power === 'lastround' ? c.lost('armR') : !c.lost('armL'), arm = left ? 'L' : 'R', m = left ? 1 : -1, none = c.armless || beast;
    const both = (x, y, z, w, o = { pole: 'out' }) => { if (!beast) for (const s of [1, -1]) this.limb(s > 0 ? 'L' : 'R', this.local([s * x, y, z], new THREE.Vector3()), w, o); }, one = (x, y, z, w, o) => { if (!none) this.limb(arm, this.local([m * x, y, z], P), w, o); };
    if (p.type === 'burrow') { if (wind) { T.neck = 0.7; T.drop = 8; T.jaw = 0.3; T.rear = -0.12; const s = Math.sin(t * 22); this.limb('FL', this.local([14, 12 + 9 * s, 34], P), 1); this.limb('FR', this.local([-14, 12 - 9 * s, 34], P), 1); } else if (c.stage === 'up') { T.rear = 0.95 * (1 - up(0.35, 0.9)); T.neck = -0.7 * (1 - up(0.3, 0.9)); T.jaw = 1; } return; }
    if (p.type === 'tether') { const k = up(0, 0.3), rec = 1 - up(p.end - 0.35, p.end); T.drop = 4; T.jaw = 0.8 * rec; if (none) { T.neck = (t < p.fire ? -0.45 : 0.35) * rec; T.rear = 0.2 * rec; T.lean = (t < p.fire ? -0.25 : 0.2) * rec; return; } T.twist = -0.5 * m * rec; T.lean = c.hooked ? -0.16 : 0.12; if (t < p.fire) this.local([14 * m, 60, 10 + 16 * k], P); else { this.targetOf('chest', P); const o = this.local([9 * m, 62, 27], w); P.sub(o).setLength(4).add(o); } this.limb(arm, P, k * rec); return; }
    if (p.type === 'wave') { const go = p.fire - 0.14, rec = 1 - up(p.fire + 0.4, p.end); if (t < go) { T.rear = 0.7; T.neck = -0.5; T.jaw = 0.7; T.lean = -0.3; T.twist = 0.5; both(12, 92, -8, up(0, 0.5)); } else { T.rear = -0.14; T.neck = 0.95 * rec; T.drop = (beast ? 9 : 16) * rec; T.jaw = 0.2; T.lean = 0.85 * rec; T.twist = -0.2; both(9, 8, 28, rec); } return; }
    if (p.type === 'dive') { if (wind) { T.drop = 15 * up(0, p.fire); T.lean = 0.35; T.rear = -0.1; both(20, 34, -14, 1); } else if (c.stage === 'air') { const down = b.vy < 0; T.lean = down ? 0.6 : -0.1; T.jaw = 0.8; T.wings = 1; both(down ? 12 : 24, down ? 26 : 44, down ? 26 : -18, 1); this.limb('KR', this.local([-7, down ? 2 : 14, down ? 20 : 6], new THREE.Vector3()), down ? 0.9 : 0.4, { pitch: 0.4 }); } else { const k = 1 - up(0, p.end); T.drop = 15 * k; T.lean = 0.7 * k; T.rear = -0.1; one(5, 6, 22, k); } this.out.wings = T.wings || 0; return; }
    if (p.type === 'hold') { const f = c.foe.body; T.jaw = 0.9; T.lean = wind ? 0.35 : c.stage === 'hold' ? (b.vy < 0 ? 0.4 : -0.2) : 0.6; T.drop = wind ? 5 : 2; if (c.stage !== 'end') for (const s of [1, -1]) { if (c.stage === 'hold') { f.point('gut', P, b.pos); P.x += Math.cos(b.yaw) * s * 11; P.z -= Math.sin(b.yaw) * s * 11; } else this.local([s * 15, 54, 27], P); if (!c.lost(s > 0 ? 'armL' : 'armR')) this.limb(s > 0 ? 'L' : 'R', P.clone(), wind ? up(0, 0.3) : 1, { pole: 'out' }); } this.out.wings = c.stage === 'hold' ? 1 : 0; return; }
    if (p.type === 'charge') {
      const go = c.stage === 'go', end = c.stage === 'end' ? 1 - up(0, p.end) : 1; T.jaw = p.pose === 'bite' ? (go ? 0.5 + 0.5 * Math.sin(t * 22) : 1) : 0.3; T.neck = (p.pose === 'bite' ? (go ? 0.2 : -0.4) : go ? 0.6 : 0.4) * end; T.thrust = p.pose === 'bite' && go ? 0.8 : 0; T.drop = (wind ? 9 : 5) * end; T.rear = wind && beast ? 0.16 * Math.sin(t * 14) : 0; this.out.heads = p.pose === 'bite' && go ? 0.6 + 0.6 * Math.sin(t * 20) : 0;
      if (p.pose === 'punch') { const w = wind ? up(0, 0.4) : end; T.twist = (wind ? 0.8 : go ? 0.1 : -0.9) * m * end; T.lean = (wind ? -0.05 : 0.35) * end; if (wind || go) one(20, 54, -20, w); else { this.targetOf('chest', P); if (!none) this.limb(arm, P, w); } } else { T.lean = (wind ? 0.45 : 0.62) * end; both(p.look === 'spark' ? 10 : 22, p.look === 'spark' ? 48 : 40, p.look === 'spark' ? 28 : -22, wind ? up(0, 0.3) : end); } return;
    }
    const hold = p.stop || p.fire + (p.gap || 0) * (p.n || 1), rise = up(0, p.fire * 0.75), rec = 1 - up(Math.max(hold, p.end - 0.4), p.end), shake = c.stage === 'fire' && p.stop ? Math.sin(t * 60) * 0.008 : 0, before = t < p.fire - 0.1;
    switch (p.pose) {
      case 'slam': if (t < p.fire - 0.16) { T.lean = -0.24; T.twist = 0.5 * m; T.rear = 0.6; T.neck = -0.4; one(15, 88, 8, rise); } else { T.lean = 0.8 * rec; T.twist = -0.5 * m * rec; T.drop = 12 * rec; T.neck = 0.6 * rec; one(4, 14, 27, rec); } break;
      case 'chest': T.lean = (before ? -0.24 : 0.04 + shake) * rec; T.drop = 6 * rec; T.jaw = 0.8 * rec; both(25, 40, -8, rise * rec); break;
      case 'stomp': if (before) { T.lean = -0.18; T.side = 0.12; this.limb('KR', this.local([-8, 34, 15], P), rise, { pitch: 0.3 }); } else { T.lean = 0.3 * rec; T.drop = 9 * rec; this.limb('KR', this.local([-8, 5, 15], P), rec); } both(24, 46, -4, rise * rec); break;
      case 'throw': T.twist = (before ? 0.7 : -0.75) * m * rec; T.lean = (before ? -0.1 : 0.24) * rec; T.drop = 3; T.neck = (before ? -0.4 : 0.3) * rec; T.rear = 0.2 * rec; T.jaw = rec; if (before) one(22, 72, -16, rise); else if (!none) { this.targetOf('chest', P); this.limb(arm, P, rec); } break;
      case 'spin': T.lean = 0.12; T.drop = 6 * rec; one(30, 48, 10, rise * rec, { pole: 'out' }); { const a = p.fire - 0.42; if (t > a) this.out.spin = -Math.PI * 2 * (t < p.fire ? 0.8 * ((t - a) / 0.42) ** 2 : 0.8 + 0.2 * easeOut(clamp((t - p.fire) / 0.35))); } break;
      case 'raise': T.lean = -0.14 * rec; T.twist = -0.2 * m; T.drop = 2; one(13, 98, 6, rise * rec); break;
      case 'back': T.drop = 7 * rise * rec; T.lean = (0.62 + Math.sin(t * 40) * 0.02) * rise * rec; T.neck = 0.45 * rise * rec; T.jaw = 0.9 * rec; T.rear = -0.1 * rec; both(17, 22, 18, rise * rec); break;
      case 'mouth': T.lean = (before ? -0.3 : 0.32 + shake) * rec; T.neck = (before ? -0.5 : 0.22) * rec; T.jaw = (before ? 0.4 : 1) * rec; T.rear = (before ? 0.4 : 0.14) * rec; T.drop = 3; both(23, 34, before ? -10 : 4, rise * rec); break;
      case 'wings': T.lean = -0.16 * rec; T.jaw = 0.7; both(20, 44, -6, rise * rec); this.out.wings = rec; break;
      default: T.lean = (before ? 0.3 : -0.2) * rec; T.drop = (before ? 7 : 2) * rec; T.jaw = (before ? 0.2 : 1) * rec; T.rear = (before ? 0 : 0.4) * rec; T.neck = (before ? 0.4 : -0.4) * rec; both(before ? 9 : 26, before ? 40 : 52, before ? 18 : 4, rise * rec);
    }
  }
}
