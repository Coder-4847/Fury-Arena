// A giant's body: movement physics plus a fully procedural walk. Feet are planted in the world and
// solved with two-bone IK, so they never slide, and every footfall is a real event others react to.
import * as THREE from 'three';
import { Spring, clamp, lerp, damp, smooth, wrapAngle } from '../core/math.js';
import { CLASSES, tune } from '../data/classes.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qParent = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

/** World rotation for a bone that hangs down -Y, aimed along `dir`, with its front turned toward `front`. */
function aim(dir, front, out) {
  Y.copy(dir).negate().normalize(); Z.copy(front).addScaledVector(Y, -front.dot(Y)).normalize(); X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

export class Mech {
  constructor(model, data, world, events) {
    Object.assign(this, model); this.data = data; this.world = world; this.events = events;
    this.cls = CLASSES[data.class]; this.t = tune(data); this.group = this.bones.root;
    this.radius = 13; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.yawRate = 0; this.vy = 0; this.grounded = true;
    this.fuel = 1; this.fuelLock = 0; this.jet = 0; this.dashT = 0; this.dashCool = 0; this.dashDir = new THREE.Vector3(); this.crouch = 0; this.jumpWind = 0; this.time = 0; this.stepClock = 0; this.nextFoot = 0; this.lamps = true;
    this.feet = ['L', 'R'].map((s, i) => ({ s, side: i ? -1 : 1, pos: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), yaw: 0, fromYaw: 0, toYaw: 0, swing: -1, dur: 0.5, pitch: 0, lift: 6 }));
    const S = (f, z) => new Spring(f, z);
    this.sp = { drop: S(1.5, 0.42), leanX: S(1.0, 0.5), leanZ: S(1.0, 0.5), sway: S(1.5, 0.8), twist: S(1.25, 0.55), headY: S(1.7, 0.8), armLx: S(1.5, 0.85), armRx: S(1.5, 0.85), elL: S(1.5, 0.8), elR: S(1.5, 0.8), spread: S(1.2, 0.5), roll: S(1.4, 0.55) };
    this.group.rotation.order = 'YXZ'; this.place(0, 0, 0);
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  place(x, z, yaw = 0) {
    this.pos.set(x, this.world.groundAt(x, z, 1e9), z); this.vel.set(0, 0, 0); this.vy = 0; this.yaw = yaw; this.grounded = true;
    for (const f of this.feet) { this.home(f, f.pos); f.yaw = yaw + f.side * 0.13; f.swing = -1; f.pitch = 0; }
    this.update(0, { mx: 0, mz: 0 }); this.pose(0);
  }
  /** Where a foot wants to rest, in world space. */
  home(f, out, x = this.pos.x, z = this.pos.z, yaw = this.yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), ox = f.side * this.rig.stance, oz = f.side * 2.6;          // staggered fighting stance
    out.set(x + ox * c + oz * s, 0, z - ox * s + oz * c); out.y = this.pos.y + this.rig.ankle; return out;
  }

  /** cmd: mx,mz = desired world direction (length 0..1), run, jump, jumpHeld, dash. */
  update(dt, cmd) {
    this.time += dt;
    const t = this.t, want = Math.min(1, Math.hypot(cmd.mx, cmd.mz)), top = cmd.run ? t.run : t.walk, air = this.grounded ? 1 : 0.35;
    this.dashCool = Math.max(0, this.dashCool - dt); this.fuelLock = Math.max(0, this.fuelLock - dt);
    const heading = want > 0.05 ? Math.atan2(cmd.mx, cmd.mz) : this.yaw, err = wrapAngle(heading - this.yaw);
    // Turning is an acceleration, not a snap: a body this heavy leads with the shoulders and drags its hips round.
    const rateWant = want > 0.05 ? clamp(err * 3.2, -t.turn, t.turn) * (this.speed > t.walk * 1.2 ? 0.72 : 1) : 0;
    this.yawRate = damp(this.yawRate, rateWant * (this.grounded ? 1 : 0.5), 5.5, dt); this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    // Drive along the way it faces; slow down while turning hard.
    const push = want * top * clamp(Math.cos(err) * 1.25, 0.12, 1), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    if (this.dashT > 0) {
      this.dashT -= dt; const k = 98 * smooth(this.dashT / 0.42 + 0.35);
      this.vel.x = damp(this.vel.x, this.dashDir.x * k, 9, dt); this.vel.z = damp(this.vel.z, this.dashDir.z * k, 9, dt);
    } else {
      const tx = fx * push, tz = fz * push, dx = tx - this.vel.x, dz = tz - this.vel.z, d = Math.hypot(dx, dz), a = (want > 0.05 ? t.accel : t.accel * 1.5) * air * (cmd.run ? 1.25 : 1) * dt;
      const k = d > a && d > 0 ? a / d : 1; this.vel.x += dx * k; this.vel.z += dz * k;
    }
    if (cmd.dash && this.dashCool <= 0 && this.fuel > 0.3) {
      const hx = want > 0.05 ? cmd.mx / want : fx, hz = want > 0.05 ? cmd.mz / want : fz; this.dashDir.set(hx, 0, hz); this.dashT = 0.42; this.dashCool = 0.9; this.burn(0.3); this.events.jetStart?.(this);
    }
    // Jump: load the knees, then jets. Holding the button keeps the jets lit while fuel lasts.
    if (cmd.jump && this.grounded && !this.jumpWind) this.jumpWind = 0.26;
    let thrust = this.dashT > 0 ? 1 : 0;
    if (this.jumpWind) {
      this.jumpWind -= dt;
      if (this.jumpWind <= 0) { this.jumpWind = 0; this.grounded = false; this.vy = t.jump; this.events.jetStart?.(this); this.events.footfall?.(this, v1.copy(this.pos), 1.1, true); this.sp.drop.kick(26); }
    } else if (!this.grounded && cmd.jumpHeld && this.fuel > 0 && !this.fuelLock) { this.vy = Math.min(this.vy + 74 * dt, 34); this.burn(0.42 * dt); thrust = 1; }
    if (this.grounded && !this.dashT) this.fuel = Math.min(1, this.fuel + dt * 0.3);
    if (!this.grounded && this.vy > 12) thrust = Math.max(thrust, 0.75);
    this.jet = damp(this.jet, thrust, thrust > this.jet ? 16 : 6, dt);

    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const hit = this.world.collide(this.pos, this.radius, this.vel);
    if (hit > 9) this.events.bump?.(this, hit);
    const floor = this.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 4);
    if (this.grounded && floor < this.pos.y - 1.5) this.grounded = false;                                       // walked off a roof
    if (!this.grounded) {
      this.vy -= 58 * dt; this.pos.y += this.vy * dt;
      if (this.pos.y <= floor && this.vy < 0) { const v = -this.vy; this.pos.y = floor; this.vy = 0; this.grounded = true; this.touchdown(v); }
    } else this.pos.y = floor;
    this.step(dt);
  }
  burn(n) { this.fuel -= n; if (this.fuel <= 0) { this.fuel = 0; this.fuelLock = 1.2; } }
  touchdown(v) {
    for (const f of this.feet) { this.home(f, f.pos); f.swing = -1; f.yaw = this.yaw + f.side * 0.13; f.pitch = 0; }
    const k = clamp(v / 55, 0.35, 1.5); this.sp.drop.kick(-v * 1.35); this.sp.leanX.kick(k * 1.6); this.vel.multiplyScalar(0.45); this.stepClock = 0; this.events.land?.(this, k);
  }

  /** Decides when each foot lifts, and carries it to where the body is about to be. */
  step(dt) {
    if (!this.grounded) return;
    const sp = this.speed, running = clamp((sp - this.t.walk * 1.05) / (this.t.run - this.t.walk)), moving = sp > 2.5;
    const stride = lerp(15, 35, clamp(sp / this.t.run) ** 0.8), stepTime = clamp(stride / Math.max(sp, 1), 0.42, 0.95) * this.cls.step;
    const [a, b] = this.feet, busy = a.swing >= 0 || b.swing >= 0;
    if (moving && this.dashT <= 0) {
      this.stepClock += dt / stepTime;
      if (this.stepClock >= 1) { this.stepClock %= 1; const f = this.feet[this.nextFoot]; if (f.swing < 0) this.lift(f, stepTime * lerp(0.86, 1.05, running), sp, stepTime, running); this.nextFoot ^= 1; }
    } else {
      this.stepClock = 0.72;
      if (!busy) {                                                                                               // settle: fix whichever foot is furthest out of place
        let worst = null, d = 0;
        for (const f of this.feet) { const e = this.home(f, v1).distanceTo(f.pos) + Math.abs(wrapAngle(this.yaw - f.yaw)) * 9; if (e > d) { d = e; worst = f; } }
        if (d > 5) { this.lift(worst, 0.5 * this.cls.step, sp, 0.5, 0); this.nextFoot = this.feet.indexOf(worst) ^ 1; }
      }
    }
    for (const f of this.feet) {
      if (f.swing < 0) { f.pitch = damp(f.pitch, 0, 14, dt); continue; }
      f.swing += dt / f.dur; const p = clamp(f.swing), k = smooth(p * 0.9 + 0.1 * p * p);
      // Keep correcting the landing spot early on, then commit.
      if (p < 0.6) this.landing(f, f.to, f.dur * (1 - p), f.lead);
      f.pos.lerpVectors(f.from, f.to, k); f.pos.y = lerp(f.from.y, f.to.y, k) + Math.sin(Math.PI * Math.pow(p, 0.82)) * f.lift; f.yaw = f.fromYaw + wrapAngle(f.toYaw - f.fromYaw) * k;
      f.pitch = p < 0.45 ? lerp(0, 0.62, Math.sin(p / 0.45 * Math.PI)) * f.drive : lerp(0, -0.34, Math.sin((p - 0.45) / 0.55 * Math.PI)) * f.drive;
      if (p >= 1) { f.swing = -1; f.pos.copy(f.to); const w = clamp(0.5 + sp / 60, 0.5, 1.15); this.sp.drop.kick(-7.5 * w); this.sp.roll.kick(f.side * -0.32 * w); this.events.footfall?.(this, f.pos, w, false); }
    }
  }
  landing(f, out, time, lead) {
    const yaw = this.yaw + this.yawRate * time; this.home(f, out, this.pos.x + this.vel.x * (time + lead), this.pos.z + this.vel.z * (time + lead), yaw); f.toYaw = yaw + f.side * 0.13;
    out.y = this.world.groundAt(out.x, out.z, this.pos.y + 4) + this.rig.ankle; if (Math.abs(out.y - this.pos.y - this.rig.ankle) > 8) out.y = this.pos.y + this.rig.ankle; return out;
  }
  lift(f, dur, speed, stepTime, running) {
    f.swing = 0; f.dur = dur; f.lead = speed > 2.5 ? stepTime * 0.46 : 0; f.from.copy(f.pos); f.fromYaw = f.yaw; f.lift = lerp(4.6, 10.5, clamp(speed / this.t.run)); f.drive = clamp(speed / 20, 0.15, 1);
    this.landing(f, f.to, dur, f.lead); this.events.lift?.(this, f, running);
  }

  /** Writes the skeleton for this frame. */
  pose(dt) {
    const b = this.bones, s = this.sp, R = this.rig, sp = this.speed, fast = clamp(sp / this.t.run), run = clamp((sp - this.t.walk) / (this.t.run - this.t.walk));
    const fwd = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw), side = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw);
    const ax = dt ? (fwd - (this.pf ?? fwd)) / dt : 0; this.pf = fwd;
    this.group.position.copy(this.pos); this.group.rotation.set(0, this.yaw, 0);
    const [L, Rr] = this.feet, off = (f) => { const dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z; return [dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw), dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)]; };
    const lo = off(L), ro = off(Rr), stagger = this.grounded ? clamp((lo[1] - ro[1]) / 34, -1, 1) : 0.25;                    // + when the left foot leads
    const stance = L.swing >= 0 ? -1 : Rr.swing >= 0 ? 1 : 0, breathe = Math.sin(this.time * 1.25), dash = clamp(this.dashT / 0.3);
    const crouch = this.jumpWind ? smooth(1 - this.jumpWind / 0.26) * 8.5 : 0;
    s.drop.step(dt, 0); s.leanX.step(dt, clamp(ax * 0.0042, -0.16, 0.2) + run * 0.3 + fast * 0.06 + dash * 0.34 - (this.grounded ? 0 : clamp(this.vy / 260, -0.14, 0.1)));
    s.leanZ.step(dt, clamp(-this.yawRate * sp * 0.0032, -0.16, 0.16) - clamp(side / 420, -0.1, 0.1)); s.sway.step(dt, stance * lerp(2.3, 1.2, run) * (sp > 2 ? 1 : 0.7)); s.roll.step(dt, stance * -0.035);
    s.twist.step(dt, -stagger * lerp(0.2, 0.34, fast) + clamp(this.yawRate * 0.16, -0.22, 0.22)); s.headY.step(dt, clamp(this.yawRate * 0.4, -0.55, 0.55) - s.twist.x * 0.8);
    // Hips: low and braced at rest, vaulting over the planted leg at speed. Never higher than the legs can reach.
    let hip = R.hipY - 3.1 - run * 1.5 - crouch + breathe * 0.12 + clamp(s.drop.x, -13, 1.6) - (this.grounded ? 0 : 0.6);
    for (const [i, f] of this.feet.entries()) if (f.swing < 0 && this.grounded) { const [ox, oz] = i ? ro : lo, d = Math.hypot(ox - f.side * R.hipX - s.sway.x, oz), len = (R.thigh + R.shin) * 0.997; hip = Math.min(hip, 1 + R.ankle + (f.pos.y - R.ankle - this.pos.y) + Math.sqrt(Math.max(260, len * len - d * d))); }
    this.hipY = dt ? damp(this.hipY ?? hip, hip, 22, dt) : hip;
    b.hips.position.set(s.sway.x, this.hipY, -s.leanX.x * 9); b.hips.rotation.set(s.leanX.x * 0.45, -s.twist.x * 0.55, s.leanZ.x + s.roll.x);
    b.spine.rotation.set(s.leanX.x * 0.3 + 0.03, s.twist.x * 0.7, -s.roll.x * 0.7); b.chest.rotation.set(s.leanX.x * 0.3 + 0.05 + breathe * 0.008 - s.drop.v * 0.0016, s.twist.x * 0.95, -s.roll.x * 0.6 - s.leanZ.x * 0.4);
    b.neck.rotation.set(-s.leanX.x * 0.5 - 0.03, s.headY.x * 0.45, 0); b.head.rotation.set(-s.leanX.x * 0.35 + s.drop.v * 0.002, s.headY.x * 0.55 + Math.sin(this.time * 0.37) * 0.05 * (1 - fast), 0);

    // Arms: loose guard that opens into a counter-swing. They lag the shoulders because they are heavy.
    const air = this.grounded ? 0 : 1, sw = stagger * lerp(0.5, 0.62, fast);
    s.armLx.step(dt, lerp(-0.3, 0.05, fast) + sw * (sp > 2 ? 1 : 0.25) + dash * 0.75 + air * 0.15); s.armRx.step(dt, lerp(-0.3, 0.05, fast) - sw * (sp > 2 ? 1 : 0.25) + dash * 0.75 + air * 0.15);
    s.elL.step(dt, -lerp(0.95, 1.15, fast) + sw * 0.3 + dash * 0.5 + air * 0.25 - s.drop.v * 0.006); s.elR.step(dt, -lerp(0.95, 1.15, fast) - sw * 0.3 + dash * 0.5 + air * 0.25 - s.drop.v * 0.006); s.spread.step(dt, 0.2 + run * 0.06 + air * 0.32 + dash * 0.2 + Math.abs(s.drop.x) * 0.012);
    b.clavL.rotation.set(0, 0, s.drop.x * -0.012); b.clavR.rotation.set(0, 0, s.drop.x * 0.012);
    b.armL.rotation.set(s.armLx.x, 0.12, s.spread.x); b.armR.rotation.set(s.armRx.x, -0.12, -s.spread.x); b.foreL.rotation.set(s.elL.x, 0, -0.12); b.foreR.rotation.set(s.elR.x, 0, 0.12);
    const curl = lerp(0.55, 1.05, fast) + breathe * 0.04;
    for (const k of ['L', 'R']) { const m = k === 'L' ? -1 : 1; b['hand' + k].rotation.set(0.1, 0, m * 0.05); for (let i = 0; i < 3; i++) { b[`f${i}a${k}`].rotation.z = m * (curl + i * 0.06); b[`f${i}b${k}`].rotation.z = m * (curl * 1.15 + i * 0.05); } b['tha' + k].rotation.set(-0.5, 0, m * 0.55); b['thb' + k].rotation.set(0.35, 0, m * 0.4); }

    this.group.updateMatrixWorld(true);
    b.hips.getWorldQuaternion(qParent);
    for (const f of this.feet) this.solveLeg(f, dt, air);
    this.group.updateMatrixWorld(true); this.aimRams();
  }
  solveLeg(f, dt, air) {
    const b = this.bones, R = this.rig, th = b['thigh' + f.s], sh = b['shin' + f.s], ft = b['foot' + f.s], hip = th.getWorldPosition(v1), yaw = lerp(this.yaw, this.yaw + wrapAngle(f.yaw - this.yaw), 0.6);
    if (air) {                                                                                                     // legs trail in flight and reach for the ground on the way down
      const tuck = clamp(this.vy / 45, -0.4, 1), c = Math.cos(this.yaw), s = Math.sin(this.yaw), ox = f.side * 7.4, oz = f.side * 4 - 3 - tuck * 6 - clamp(this.speed / 50) * 6;
      v2.set(this.pos.x + ox * c + oz * s, this.pos.y + R.ankle + 2 + Math.max(0, tuck) * 2 + f.side * 1.2, this.pos.z - ox * s + oz * c); f.pos.lerp(v2, dt ? 1 - Math.exp(-9 * dt) : 1); if (dt) f.pos.y += this.vy * dt * 0.85; f.pitch = damp(f.pitch, 0.5, 6, dt); f.yaw = this.yaw + f.side * 0.1;
    }
    const target = v2.copy(f.pos), d = v3.subVectors(target, hip), max = (R.thigh + R.shin) * 0.9995, len = clamp(d.length(), 9, max); d.normalize();
    const knee = Math.acos(clamp((R.thigh ** 2 + len ** 2 - R.shin ** 2) / (2 * R.thigh * len), -1, 1));
    const front = v4.set(Math.sin(yaw + f.side * 0.1), 0.0001, Math.cos(yaw + f.side * 0.1));
    aim(d, front, q1); X.set(1, 0, 0).applyQuaternion(q1);                                                         // bend plane axis
    const td = Z.copy(d).applyAxisAngle(X, -knee).clone(), kneePos = td.clone().multiplyScalar(R.thigh).add(hip), sd = d.multiplyScalar(len).add(hip).sub(kneePos).normalize();
    aim(td, front, q1); th.quaternion.copy(q2.copy(qParent).invert()).multiply(q1);
    const wThigh = q1.clone(); aim(sd, front, q1); sh.quaternion.copy(q2.copy(wThigh).invert()).multiply(q1);
    const wShin = q1.clone(); q1.setFromAxisAngle(UP, f.yaw).multiply(q2.setFromAxisAngle(X.set(1, 0, 0), f.pitch)); ft.quaternion.copy(q2.copy(wShin).invert()).multiply(q1);
    b['toe' + f.s].rotation.x = -Math.max(0, f.pitch) * 0.7;
  }
  aimRams() {
    M.copy(this.group.matrixWorld).invert();
    for (const r of this.rams) {
      const a = v1.copy(r.pa).applyMatrix4(r.a.matrixWorld).applyMatrix4(M), c = v2.copy(r.pb).applyMatrix4(r.b.matrixWorld).applyMatrix4(M), d = v3.subVectors(c, a), l = d.length(), sl = Math.min(l * 0.6, l);
      d.divideScalar(l || 1); q1.setFromUnitVectors(UP, d);
      r.sleeve.position.copy(a).addScaledVector(d, sl / 2); r.sleeve.scale.y = sl; r.sleeve.quaternion.copy(q1); r.rod.position.copy(a).addScaledVector(d, l / 2); r.rod.scale.y = l; r.rod.quaternion.copy(q1); r.sleeve.updateMatrixWorld(); r.rod.updateMatrixWorld();
    }
  }
  /** Light and power flicker. */
  glow(time) {
    const { core, ring, eye } = this.mats, p = 0.82 + Math.sin(time * 2.1) * 0.12 + this.jet * 0.5; core.color.copy(core.userData.base).multiplyScalar(p);
    ring.color.copy(ring.userData.base).multiplyScalar(0.7 + Math.sin(time * 1.3) * 0.25 + this.jet * 0.4); eye.color.copy(eye.userData.base).multiplyScalar(1 - 0.75 * Math.max(0, Math.sin(time * 0.71) * 40 - 39));
  }
}
