import { tune } from '../src/data/classes.js';
import { clamp, wrapAngle } from '../src/core/math.js';
/** Bare-bones body: enough physics to stand in for the animated one. */
export class Dummy {
  constructor(d) { this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, z: 0 }; this.push = { x: 0, z: 0 }; this.yaw = 0; this.vy = 0; this.grounded = true; this.wall = 0; this.big = d.plan === 'beast'; this.k = d.boss ? 1.5 : 1; this.t = tune(d); this.dashT = 0; }
  get dashing() { return this.dashT > 0.18; } extent(a) { return this.big ? 17 + 17 * Math.max(0, Math.cos(a)) : 12; } hop(v) { this.vy = v; this.grounded = false; } shove(x, z) { this.push.x += x; this.push.z += z; } fling(x, y, z) { this.push = { x, z }; this.hop(y); } carry(by) { this.pos.x = by.pos.x + Math.sin(by.yaw) * 26; this.pos.z = by.pos.z + Math.cos(by.yaw) * 26; } release() {}
  move(dt, c, cmd, face) {
    const r = c.root, sp = (cmd.run ? this.t.run : this.t.walk) * c.pace, free = !c.busy; if (cmd.dash && free) this.dashT = 0.4; this.dashT -= dt; if (cmd.jump && free && this.grounded) this.hop(40); const vx = r ? r.x : free ? cmd.mx * sp : 0, vz = r ? r.z : free ? cmd.mz * sp : 0;
    this.pos.x = clamp(this.pos.x + (vx + this.push.x) * dt, -300, 300); this.pos.z = clamp(this.pos.z + (vz + this.push.z) * dt, -300, 300); const k = Math.exp(-3 * dt); this.push.x *= k; this.push.z *= k; if (free || c.faceRate) this.yaw += clamp(wrapAngle(face - this.yaw), -2.4 * dt, 2.4 * dt); if (!this.grounded) { this.vy -= 58 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0) { this.pos.y = 0; this.grounded = true; } }
  }
}
