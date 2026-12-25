// People on the pavements. They go about their day, notice the giants, and run. Nobody gets hurt: a near miss bowls them over and they get up again.
import * as THREE from 'three';
import { rng, clamp, damp } from '../core/math.js';
import { PITCH, BLOCK, HALF, EDGE } from './layout.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3();

function person() {
  const pos = [], nor = [], col = [], part = [], add = (w, h, d, x, y, z, c, limb, tint) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), k = new THREE.Color(c); for (let i = 0; i < 36; i++) { pos.push(g.attributes.position.getX(i) + x, g.attributes.position.getY(i) + y, g.attributes.position.getZ(i) + z); nor.push(...g.attributes.normal.array.slice(i * 3, i * 3 + 3)); col.push(k.r, k.g, k.b); part.push(limb, tint); } };
  add(0.46, 0.62, 0.27, 0, 1.2, 0, '#fff', 0, 1); add(0.24, 0.28, 0.25, 0, 1.68, 0.01, '#b98a6a', 0, 0); add(0.27, 0.12, 0.28, 0, 1.82, -0.02, '#2a1d16', 0, 0); for (const s of [1, -1]) { add(0.18, 0.9, 0.2, s * 0.12, 0.45, 0, '#20242c', s, 0); add(0.13, 0.62, 0.15, s * 0.31, 1.18, 0, '#e8e8e8', s * -2, 1); }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aPart', part, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g;
}
export class Crowd {
  constructor(city, n = 420) {
    this.city = city; this.r = rng(77); const g = person(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), r = this.r; this.pace = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aPace', this.pace); this.time = { value: 0 };
    m.onBeforeCompile = (s) => { s.uniforms.uT = this.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPart, aPace; uniform float uT;').replace('#include <color_vertex>', 'vColor = vec4(color, 1.); if (aPart.y > .5) vColor.rgb *= instanceColor;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float l = aPart.x, run = clamp(aPace.y / 7., 0., 1.); if (l != 0.) { float arm = step(1.5, abs(l)), hip = mix(.9, 1.46, arm), a = sin(aPace.x + uT * 0.) * sign(l) * mix(.12, 1.05, run) * step(.2, aPace.y) - arm * run * .5; vec2 q = vec2(transformed.y - hip, transformed.z); transformed.y = hip + q.x * cos(a) - q.y * sin(a); transformed.z = q.x * sin(a) + q.y * cos(a); } else transformed.z += (transformed.y - .9) * run * .2; }`); };
    const mesh = this.mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false; mesh.castShadow = true; city.group.add(mesh); this.list = Array.from({ length: n }, (_, i) => { mesh.setColorAt(i, new THREE.Color(r.pick(['#c43c32', '#e0b23a', '#3f77b5', '#e8e6de', '#2d3138', '#4d8a5c', '#8a4f8f', '#d9793a', '#6f7d88']))); return { s: r.range(0.92, 1.1), ph: r() * 6 }; }); this.count = n; this.reset();
  }
  setCount(n) { this.mesh.count = this.active = Math.min(this.count, n); }
  /** Drops someone on a pavement, near `by` if given. */
  spawn(p, by = null) {
    const r = this.r, spots = this.city.plan.spots; if (spots) { const s = by && r.chance(0.5) ? [by.x, by.z, 150] : r.pick(spots); let k = 0; do { const a = r() * 6.283, d = Math.sqrt(r()) * s[2]; p.x = clamp(s[0] + Math.cos(a) * d, -EDGE + 9, EDGE - 9); p.z = clamp(s[1] + Math.sin(a) * d, -EDGE + 9, EDGE - 9); } while (++k < 6 && !this.city.solids.free(p.x, p.z, 1)); p.a = r() * 6.283; p.goal = undefined; Object.assign(p, { y: 0, v: 0, want: r.range(1, 1.8), fear: 0, down: 0, vx: 0, vz: 0, vy: 0, look: 0, calm: r.range(0, 3) }); return; }
    let bx = r.int(-HALF, HALF), bz = r.int(-HALF, HALF); if (by) { bx = clamp(Math.round(by.x / PITCH) + r.int(-1, 1), -HALF, HALF); bz = clamp(Math.round(by.z / PITCH) + r.int(-1, 1), -HALF, HALF); } const e = BLOCK / 2 - r.range(1.4, 5), o = r.range(-e, e), s = r.pick([-1, 1]); if (r.chance(0.5)) { p.x = bx * PITCH + o; p.z = bz * PITCH + s * e; p.a = r.pick([1, -1]) * Math.PI / 2; } else { p.x = bx * PITCH + s * e; p.z = bz * PITCH + o; p.a = r.pick([0, Math.PI]); } Object.assign(p, { y: 0, v: 0, want: r.range(1, 1.8), fear: 0, down: 0, vx: 0, vz: 0, vy: 0, look: 0, calm: r.range(0, 3) }); }
  reset() { for (const p of this.list) this.spawn(p, { x: 0, z: 0 }); }
  /** Everyone inside a damaged building runs out of the front door. */
  evacuate(b, n = 14) { let k = 0; for (const p of this.list) { if (k >= n) break; if (p.fear > 0 || p.near < 170) continue; const s = this.r.pick([-1, 1]), side = this.r.chance(0.5); p.x = side ? b.x + s * (b.hx + 1.2) : b.x + this.r.range(-b.hx, b.hx); p.z = side ? b.z + this.r.range(-b.hz, b.hz) : b.z + s * (b.hz + 1.2); p.fear = 9; p.down = 0; p.y = 0; p.a = Math.atan2(p.x - b.x, p.z - b.z); k++; } }
  /** Ground shock: bowls people over. */
  jolt(x, z, r, k) { for (const p of this.list) { const d = Math.hypot(p.x - x, p.z - z); if (d > r) continue; const a = Math.atan2(p.x - x, p.z - z), f = (1 - d / r) * k; p.fear = 8; if (f < 0.25 || p.down > 0) continue; p.down = 1.3 + this.r(); p.vx = Math.sin(a) * 18 * f; p.vz = Math.cos(a) * 18 * f; p.vy = 9 * f; } }
  update(dt, giants, focus) {
    const n = this.active ?? this.count, { solids } = this.city; this.f = ((this.f || 0) + 1) % 4;
    for (let i = 0; i < n; i++) {
      const p = this.list[i]; if (i % 4 === this.f) {
        let ax = 0, az = 0, near = 1e9; for (const g of giants) { const dx = p.x - g.pos.x, dz = p.z - g.pos.z, d = Math.hypot(dx, dz); near = Math.min(near, d); if (d < 150) { const w = (150 - d) / 150 / (d || 1); ax += dx * w; az += dz * w; } } for (const c of this.city.breakage.ruins.pieces) { const dx = p.x - c.p.x, dz = p.z - c.p.z, d = Math.hypot(dx, dz); if (!c.held && d < 90) { const w = 2 * (90 - d) / 90 / (d || 1); ax += dx * w; az += dz * w; p.fear = 8; } } p.near = near;
        if (near < 115) p.fear = Math.max(p.fear, 5); if (near > 330 && focus && Math.hypot(p.x - focus.x, p.z - focus.z) > 420) this.spawn(p, focus); p.fear -= dt * 4;
        if (p.fear > 0) { if (ax || az) p.goal = Math.atan2(ax, az) + Math.sin(p.ph) * 0.4; p.want = 6.5 + p.s * 2; } else if (near < 260 && p.calm > 1.4) { p.want = 0; const g = giants[0]; if (g) p.goal = Math.atan2(g.pos.x - p.x, g.pos.z - p.z); p.film = true; } else { p.want = 1 + p.s * 0.5; p.film = false; if (p.goal === undefined) p.goal = p.a; }
      }
      if (p.down > 0) { p.down -= dt; p.x += p.vx * dt; p.z += p.vz * dt; const q = Math.exp(-2.5 * dt); p.vx *= q; p.vz *= q; p.vy -= 22 * dt; p.y = Math.max(0, p.y + p.vy * dt); p.v = 0; }
      else { p.a += Math.atan2(Math.sin(p.goal - p.a), Math.cos(p.goal - p.a)) * (1 - Math.exp(-6 * dt)); p.v = damp(p.v, p.want, 4, dt); p.x += Math.sin(p.a) * p.v * dt; p.z += Math.cos(p.a) * p.v * dt; p.y = 0; }
      for (const b of solids.near(p.x, p.z, 1)) { const dx = b.hx + 0.6 - Math.abs(p.x - b.x), dz = b.hz + 0.6 - Math.abs(p.z - b.z); if (dx > 0 && dz > 0) { if (dx < dz) { p.x += Math.sign(p.x - b.x) * dx; p.goal = Math.cos(p.goal) > 0 ? 0 : Math.PI; } else { p.z += Math.sign(p.z - b.z) * dz; p.goal = Math.sin(p.goal) > 0 ? Math.PI / 2 : -Math.PI / 2; } } }
      if (Math.abs(p.x) > EDGE || Math.abs(p.z) > EDGE) this.spawn(p, focus); p.ph += p.v * dt * 1.9; const lie = p.down > 0 ? clamp(p.down * 3) : 0, k = p.s * 1.12; M.compose(P.set(p.x, p.y + lie * 0.2, p.z), Q.setFromEuler(E.set(-lie * 1.45, p.a, 0)), S.set(k, k, k)); this.mesh.setMatrixAt(i, M); this.pace.setXY(i, p.ph * 2, p.v);
    } this.mesh.instanceMatrix.needsUpdate = true; this.pace.needsUpdate = true;
  }
}
