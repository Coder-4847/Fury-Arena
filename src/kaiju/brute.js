// Upright kaiju. They borrow the machines' walk, guard and punches, then add what steel lacks: a jaw, a tail, wings, breath.
import { Mech } from '../mech/mech.js';
import { Spring, clamp, damp } from '../core/math.js';

export class Brute extends Mech {
  constructor(model, data, world, events) { super(model, data, world, events); this.big = this.k > 1.3; }
  flourish(dt, A, fast) {
    const b = this.bones, s = this.fx ||= { jaw: new Spring(3, 0.6), tail: new Spring(0.8, 0.35), wing: new Spring(2.2, 0.6) }, t = this.time, live = 1 - this.limp, h = this.rig.hunch || 0, reel = this.reelS;
    b.spine.rotation.x += h * 0.35; b.chest.rotation.x += h * 0.65 + Math.sin(t * 1.4) * 0.014 * live; b.neck.rotation.x -= h * 0.55 + (A.neck || 0) * -0.4; b.head.rotation.x -= h * 0.45 + (A.neck || 0) * -0.4 + (this.lookPitch || 0) * -0.5;
    s.jaw.step(dt, 0.1 + Math.sin(t * 1.5) * 0.03 + (A.jaw || 0) * 0.8 + reel * 0.55 + this.limp * 0.3 + (this.charge || 0) * 0.15); b.jaw.rotation.x = clamp(s.jaw.x, -0.03, 0.95); s.tail.step(dt, -this.yawRate * 0.5 + (A.tail || 0) * 1.3);
    for (let i = 0; b['t' + i]; i++) b['t' + i].rotation.set((i ? 0.02 : -h * 0.2) + Math.sin(t * 1.1 - i * 0.5) * 0.03 * live - this.sp.drop.x * 0.006 + this.fall * (this.fallDir < 0 ? 0.12 : -0.05), s.tail.x * 0.24 + Math.sin(t * 0.9 - i * 0.65) * 0.09 * live, 0);
    if (b.waL) { const air = this.grounded && !this.held ? 0 : 1, beat = Math.sin(t * (air || A.wings ? 15 : 1.6)) * (air ? 0.55 : A.wings ? 0.75 : 0.05), open = air || A.wings ? 0.1 : -0.75 + fast * 0.35; s.wing.step(dt, open * live - this.limp * 0.9); for (const [n, d] of [['a', 0], ['c', 0.35]]) for (const [q, m] of [['L', 1], ['R', -1]]) { b['w' + n + q].rotation.set(0, m * (-s.wing.x * 0.7 - d * 0.3), m * (s.wing.x * 0.7 + beat - d)); b['w' + (n === 'a' ? 'b' : 'd') + q].rotation.set(0, m * -s.wing.x * 0.5, m * (beat * 0.7 + s.wing.x * 0.4)); } }
  }
  glow(time) {
    const u = this.mats.hide.userData.u, live = 1 - this.limp; u.uTime.value = time; u.uLife.value = 1 - this.limp * 0.8; u.uCharge.value = damp(u.uCharge.value, this.charge || 0, 6, 0.016); this.eyeC ||= this.mats.eye.color.clone();
    this.mats.throat.color.copy(u.uGlow.value).multiplyScalar((0.4 + u.uCharge.value * 5) * live + 0.02); this.mats.glow.color.copy(u.uGlow.value).multiplyScalar((1.6 + Math.sin(time * 1.7) * 0.35 + u.uCharge.value * 3) * live + 0.05); this.mats.eye.color.copy(this.eyeC).multiplyScalar(live * (Math.sin(time * 0.9) > 0.992 ? 0 : 1));
  }
}
