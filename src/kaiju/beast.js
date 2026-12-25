// Four-legged giant: diagonal gait on planted IK feet, a spine that can rear, and limbs that borrow strike paths.
import * as THREE from 'three';
import { Spring, clamp, lerp, damp, smooth, wrapAngle } from '../core/math.js';
import { CLASSES, tune } from '../data/classes.js';
import { Giant, reach } from '../mech/mech.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), XX = new THREE.Vector3(1, 0, 0);

export class Beast extends Giant {
  constructor(model, data, world, events) {
    super(); Object.assign(this, model); this.data = data; this.initGiant(world, events); this.cls = CLASSES[data.class]; this.t = tune(data); this.group = this.bones.root; this.group.rotation.order = 'YXZ'; this.big = true; this.radius = 16; this.gripY = 38; this.gone = new Set(); this.wide = data.wide || 17; this.ks = this.rig.hip[1] / 33; this.rest = ['neck1', 'neck2', 'head'].map((n) => this.bones[n].position.z); this.jet = 0; this.act = null; this.reelS = 0; this.limp = 0; this.fallDir = 1; this.phase = 0; this.sink = 0;
    const S = (f, z) => new Spring(f, z); this.sp = { drop: S(1.4, 0.45), rear: S(1.7, 0.75), lean: S(1.2, 0.5), roll: S(1.2, 0.5), headY: S(1.5, 0.6), headX: S(1.6, 0.5), jaw: S(3, 0.6), tail: S(0.8, 0.35), bendY: S(1.2, 0.6) };
    // Diagonal pairs move together, the hind foot a touch late, which reads as mass.
    this.feet = (this.rig.gait || [['f', 'L', 0], ['h', 'R', 0.08], ['f', 'R', 0.5], ['h', 'L', 0.58]]).map(([e, s, at]) => ({ e, s, at, side: s === 'L' ? 1 : -1, r: e === 'f' ? this.rig.fore : e === 'h' ? this.rig.hind : this.rig[e], pos: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), swing: -1, dur: 0.5, yaw: 0, done: false })); this.place(0, 0, 0);
  }
  get tall() { return this.fall > 0.5 ? 34 : 54; }
  extent(a) { const c = Math.cos(a); return c > 0 ? lerp(this.wide, 36, c ** 1.6) : lerp(this.wide, 30, (-c) ** 1.6); }
  place(x, z, yaw = 0) { this.pos.set(x, this.world.groundAt(x, z, 1e9), z); this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.vy = 0; this.yaw = yaw; this.yawRate = 0; this.grounded = true; this.held = false; this.holdTilt = 0; this.fall = 0; this.limp = 0; this.sink = 0; for (const k in this.sp) this.sp[k].x = this.sp[k].v = 0; for (const f of this.feet) { this.home(f, f.pos); f.swing = -1; f.yaw = yaw; } this.pose(0); }
  home(f, out, x = this.pos.x, z = this.pos.z, yaw = this.yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), ox = f.side * f.r.home[0], oz = f.r.home[1]; out.set(x + ox * c + oz * s, 0, z - ox * s + oz * c); out.y = this.pos.y + f.r.foot; return out; }

  update(dt, cmd) {
    this.time += dt; if (cmd.locked) cmd = { ...cmd, mx: 0, mz: 0, jump: false, dash: false }; const t = this.t, want = Math.min(1, Math.hypot(cmd.mx || 0, cmd.mz || 0)), run = cmd.run && !cmd.locked, top = run ? t.run * 1.08 : t.walk * 1.05, facing = cmd.face !== undefined && !run, heading = facing || cmd.locked ? cmd.face ?? this.yaw : want > 0.05 ? Math.atan2(cmd.mx, cmd.mz) : this.yaw, err = wrapAngle(heading - this.yaw), rate = cmd.locked ? cmd.faceRate || 0 : t.turn * (facing ? 1.35 : Math.abs(err) > 1 ? 1.7 : 1.1);
    this.aim = want > 0.3 ? { x: cmd.mx / want, z: cmd.mz / want } : null;
    this.yawRate = damp(this.yawRate, clamp(err * 3.6, -rate, rate), 6, dt); this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    if (cmd.root) { this.vel.x = cmd.root.x; this.vel.z = cmd.root.z; this.dashT = 0; } else if ((this.dashT -= dt) > 0) { this.vel.x = damp(this.vel.x, this.dx * 74, 9, dt); this.vel.z = damp(this.vel.z, this.dz * 74, 9, dt); }
    else { const k = want > 0.05 ? (facing ? 0.85 : clamp(0.55 + 0.5 * Math.cos(err), 0.25, 1)) : 0, tx = cmd.mx * top * k, tz = cmd.mz * top * k, dx = tx - this.vel.x, dz = tz - this.vel.z, d = Math.hypot(dx, dz), a = t.accel * 1.5 * dt, m = d > a ? a / d : 1; this.vel.x += dx * m; this.vel.z += dz * m; }
    if (cmd.dash && this.dashT < -0.8 && this.grounded) { const s = want > 0.05 ? 1 : 0; this.dx = s ? cmd.mx / want : -Math.sin(this.yaw); this.dz = s ? cmd.mz / want : -Math.cos(this.yaw); this.dashT = 0.4; }
    if (cmd.jump && this.grounded) this.hop(t.jump * 0.8);
    if (!this.slide(dt)) { if (this.wall > 9) this.events.bump?.(this, this.wall); this.gravity(dt); } this.step(dt);
  }
  touchdown(v) { if (this.fall > 0.4) return; for (const f of this.feet) { this.home(f, f.pos); f.swing = -1; } this.sp.drop.kick(-v); this.events.land?.(this, clamp(v / 55, 0.4, 1.4)); }
  step(dt) {
    if (!this.grounded || this.held || this.fall > 0.02) return; const sp = this.speed, moving = sp > 2.5, stride = lerp(19, 40, clamp(sp / this.t.run)), T = clamp(stride / Math.max(sp, 1), 0.5, 1.25), limbs = this.act?.limbs || {};
    if (moving) this.phase = (this.phase + dt / T) % 1;
    for (const f of this.feet) {
      const lift = (dur) => { f.swing = 0; f.dur = dur; f.lead = moving ? T * 0.28 : 0; f.from.copy(f.pos); f.fy = f.yaw; };
      if (f.e === 'f' && ((limbs['F' + f.s]?.w || 0) > 0.05 || this.sp.rear.x > 0.24)) { f.busy = true; continue; } if (f.busy) { f.busy = false; f.pos.copy(this.air(f, v1)); lift(0.24); }
      if (f.swing < 0) { if (moving) { const u = (this.phase - f.at + 1) % 1; if (u < 0.4 && !f.done) { lift(T * lerp(0.42, 0.5, clamp(sp / 50))); f.done = true; } if (u > 0.5) f.done = false; } else if (this.home(f, v1).distanceTo(f.pos) > 6 && !this.feet.some((o) => o !== f && o.swing >= 0)) lift(0.42); continue; }
      f.swing += dt / f.dur; const p = clamp(f.swing), k = smooth(p); if (p < 0.65) { const w = f.dur * (1 - p) + f.lead; this.home(f, f.to, this.pos.x + this.vel.x * w, this.pos.z + this.vel.z * w, this.yaw + this.yawRate * w); }
      f.pos.lerpVectors(f.from, f.to, k); f.pos.y += Math.sin(Math.PI * p) * lerp(5, 9, clamp(sp / 50)); f.yaw = f.fy + wrapAngle(this.yaw - f.fy) * k; if (p >= 1) { f.swing = -1; f.pos.copy(f.to); const w = clamp(0.42 + sp / 80, 0.4, 1) * (f.e === 'f' ? 1 : 0.75); this.sp.drop.kick(-5 * w); this.events.footfall?.(this, v1.copy(f.pos).setY(f.pos.y - f.r.foot), w, false, f.e === 'f' ? 8 : 6); }
    }
  }
  /** Where a forefoot hangs when it is off the ground. */
  air(f, out) { return this.bones['fu' + f.s].getWorldPosition(out).add(v3.set(Math.sin(this.yaw) * 19 + Math.cos(this.yaw) * f.side * 5, -0.6 * (f.r.up + f.r.low), Math.cos(this.yaw) * 19 - Math.sin(this.yaw) * f.side * 5)); }

  pose(dt) {
    const b = this.bones, s = this.sp, A = this.act || {}, H = this.rig.hip, fell = this.fall, tilt = this.holdTilt = this.held ? this.holdTilt || 0 : damp(this.holdTilt || 0, 0, 7, dt), sp = this.speed, fast = clamp(sp / this.t.run), br = Math.sin(this.time * 1.5), dead = this.limp;
    this.reelS = damp(this.reelS, this.reel || 0, 14, dt); const reel = this.reelS, air = this.grounded || this.held ? 0 : 1, gait = this.phase * Math.PI * 2 * (sp > 2.5 ? 1 : 0);
    this.group.position.copy(this.pos); this.group.rotation.set(0, this.yaw + (A.spin || 0), 0); const lie = Math.sin(Math.min(1, fell) * Math.PI / 2);
    this.group.rotation.z = fell * (dead > 0 ? 0.32 : 1.35) * (this.rollSide || 1) + tilt * 0.35; this.group.rotation.x = -tilt * 0.5 - air * clamp(this.vy / 90, -0.3, 0.3); this.group.position.y += (dead > 0 ? -21 * lie * this.ks : 9 * lie) - this.sink * 74;
    s.drop.step(dt, 0); s.rear.step(dt, (A.rear || 0) + reel * 0.34 * (this.reelDir < 0 ? 1 : 0) + tilt * 0.3); s.lean.step(dt, fast * 0.05); s.roll.step(dt, Math.sin(gait) * 0.035 * (1 + fast) + (this.reelTurn || 0) * reel * 0.16); s.bendY.step(dt, clamp(this.yawRate * 0.32, -0.4, 0.4) + (A.twist || 0) * 0.55 + (this.reelTurn || 0) * reel * 0.35);
    s.headY.step(dt, clamp((this.lookYaw || 0), -0.7, 0.7) + (this.reelTurn || 0) * reel * 0.9); s.headX.step(dt, (this.lookPitch || 0) - reel * 0.6 + Math.sin(gait * 2) * 0.03 * (1 + fast)); s.jaw.step(dt, 0.1 + br * 0.03 + (A.jaw || 0) * 0.75 + reel * 0.55 + dead * 0.25); s.tail.step(dt, -this.yawRate * 0.5 + (A.tail || 0) * 1.3);
    const rear = s.rear.x, th = A.thrust || 0, drop = clamp(s.drop.x, -9, 3) - (A.drop || 0) - reel * 3; b.hips.position.set(H[0], H[1] + drop + br * 0.25 + rear * 3, H[2] + th * 5 - rear * 5); b.hips.rotation.set(-rear * 0.62 + s.lean.x + drop * -0.006, s.bendY.x * -0.35, s.roll.x);
    b.spine1.rotation.set(-rear * 0.16 + br * 0.008, s.bendY.x * 0.45, -s.roll.x * 0.5); b.spine2.rotation.set(-rear * 0.14, s.bendY.x * 0.5, -s.roll.x * 0.5); b.chest.rotation.set(-rear * 0.06 + br * 0.012, s.bendY.x * 0.4, 0);
    const nk = (A.neck || 0) + s.headX.x + rear * 0.62; b.neck1.rotation.set(nk * 0.4 + dead * 0.3, s.headY.x * 0.4, 0); b.neck2.rotation.set(nk * 0.35 + dead * 0.2, s.headY.x * 0.35, 0); b.head.rotation.set(nk * 0.3, s.headY.x * 0.3, Math.sin(this.time * 0.8) * 0.03 * (1 - dead)); b.neck1.position.z = this.rest[0] + th * 4; b.neck2.position.z = this.rest[1] + th * 4; b.head.position.z = this.rest[2] + th * 3; b.jaw.rotation.x = clamp(s.jaw.x, -0.04, 0.95);
    for (let i = 0; i < 7; i++) b['t' + i].rotation.set(-0.02 - rear * 0.05 + (i > 3 ? -0.05 : 0.03) + Math.sin(this.time * 1.1 - i * 0.5) * 0.02 * (1 - dead) - s.drop.x * 0.006, s.tail.x * 0.2 + Math.sin(this.time * 0.9 - i * 0.65) * 0.075 * (1 - dead) + Math.sin(gait - i * 0.6) * 0.07 * fast, 0);
    this.flourish?.(dt, A, nk, dead);
    this.group.updateMatrixWorld(true); const limp = fell > 0.02 || tilt > 0.02;
    for (const f of this.feet) {
      const u = b[f.e + 'u' + f.s], l = b[f.e + 'l' + f.s], p = b[f.e + 'p' + f.s], bend = this.rig.arch ? v2.set(Math.cos(this.yaw) * f.side, 1.5, -Math.sin(this.yaw) * f.side) : v2.set(Math.sin(this.yaw) * (f.e === 'f' ? -1 : 1) + Math.cos(this.yaw) * f.side * 0.35, 0.05, Math.cos(this.yaw) * (f.e === 'f' ? -1 : 1) - Math.sin(this.yaw) * f.side * 0.35);
      if (limp && !(dead > 0)) { const w = Math.sin(this.time * 5 + f.side * 2 + (f.e === 'f' ? 0 : 1.5)) * 0.25 * (1 - dead); u.rotation.set((f.e === 'f' ? -0.7 : 0.4) + w, 0, f.side * 0.35); l.rotation.set(f.e === 'f' ? -0.5 : 0.7, 0, 0); p.rotation.set(0.3, 0, 0); this.home(f, f.pos); f.swing = -1; continue; }
      const T = v1.copy(f.pos); if (dead > 0) { this.home(f, T); T.x += Math.cos(this.yaw) * f.side * 15 * lie + Math.sin(this.yaw) * 5 * lie; T.z += -Math.sin(this.yaw) * f.side * 15 * lie + Math.cos(this.yaw) * 5 * lie; T.y = lerp(T.y, 3, lie); }
      if (air) { this.home(f, T); T.y = this.pos.y + 11; f.pos.copy(T); } let k = 0; const act = A.limbs?.['F' + f.s];
      if (f.e === 'f' && !dead) { if (f.busy || rear > 0.24) { T.lerp(this.air(f, new THREE.Vector3()), clamp((rear - 0.1) * 5)); k = clamp(rear * 2.5); } if (act?.w > 0.001) { v3.copy(act.p); v3.x -= Math.sin(this.yaw) * 6; v3.z -= Math.cos(this.yaw) * 6; T.lerp(v3, act.w); k = Math.max(k, act.w); } }
      T.y -= this.sink * 74 * (dead ? 0 : 1); reach(u, l, f.r.up, f.r.low, T, bend, 1); u.updateMatrixWorld(true); l.getWorldQuaternion(q); q2.setFromAxisAngle(UP, f.yaw); if (f.swing >= 0) q2.multiply(new THREE.Quaternion().setFromAxisAngle(XX, Math.sin(f.swing * Math.PI) * 0.5)); p.quaternion.copy(q.invert().multiply(q2)); if (k > 0) p.quaternion.slerp(q2.setFromAxisAngle(XX, act?.w > 0.1 ? -0.9 : 0.5), k);
    }
    this.group.updateMatrixWorld(true);
  }
  tip(limb, out) { const k = { FL: ['fpL', 0, -2, 14], FR: ['fpR', 0, -2, 14], H: ['jaw', 0, 0, 20], T: ['t6', 0, -3, -12], B: ['chest', 0, -8, 16] }[limb] || ['head', 0, 0, 12]; return out.set(k[1], k[2], k[3]).applyMatrix4(this.bones[k[0]].matrixWorld); }
  /** Presents whichever part of a long body is nearest the attacker. */
  point(aim, out, from) {
    const side = from ? wrapAngle(Math.atan2(from.x - this.pos.x, from.z - this.pos.z) - this.yaw) : 0, c = Math.cos(side), k = this.fall > 0.3 ? ['spine2', 0, 6, 0] : c > 0.55 ? { head: ['head', 0, 3, 9], chest: ['head', 0, -1, 8], gut: ['jaw', 0, -2, 12], shin: [side > 0 ? 'flL' : 'flR', 0, -10, 6] }[aim] : c < -0.6 ? ['hips', 0, 4, -12] : { head: ['spine2', Math.sign(side) * 10, 12, 0], chest: ['spine2', Math.sign(side) * 14, 3, 0], gut: ['spine1', Math.sign(side) * 13, -2, 0], shin: [side > 0 ? 'flL' : 'flR', Math.sign(side) * 5, -8, 0] }[aim]; return out.set(k[1], k[2], k[3]).applyMatrix4(this.bones[k[0]].matrixWorld);
  }
  glow(time) { const u = this.mats.hide.userData.u; u.uTime.value = time; u.uLife.value = 1 - this.limp * 0.8; u.uCharge.value = damp(u.uCharge.value, this.charge || 0, 6, 0.016); this.mats.throat.color.copy(u.uGlow.value).multiplyScalar((0.4 + u.uCharge.value * 5) * (1 - this.limp * 0.8)); if (this.mats.glow) this.mats.glow.color.copy(u.uGlow.value).multiplyScalar((1.6 + Math.sin(time * 1.7) * 0.35 + u.uCharge.value * 3) * (1 - this.limp * 0.9)); this.mats.eye.color.copy(this.eyeC ||= this.mats.eye.color.clone().multiplyScalar(0.25)).multiplyScalar(4 * (1 - this.limp) * (Math.sin(time * 0.9) > 0.992 ? 0 : 1)); }
}
