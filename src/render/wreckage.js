// Loose masonry: chunks with real ballistics that come to rest in heaps, plus the dust and fires that follow.
import * as THREE from 'three';
import { clamp } from '../core/math.js';
const rnd = (a, b) => a + (b - a) * Math.random(), O = new THREE.Object3D(), C = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const TINT = [['#6b6e6d', '#85847f', '#434a4d'], ['#8b877d', '#a19c90', '#6d6a63'], ['#70402f', '#8a5a43', '#8d877c'], ['#77776f', '#8e8b82', '#5d5d59'], ['#b9ab92', '#8a5a43', '#d8d2c4'], ['#7a2a1e', '#6b4a32', '#8f8574'], ['#6a6e74', '#83878c', '#d5dde2'], ['#a9adb0', '#c9ccca', '#7c8286']];

export class Wreckage {
  constructor(scene, fx, chunk, max = 1500) {
    this.fx = fx; this.max = max; this.mesh = new THREE.InstancedMesh(chunk, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), max); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.count = 0; scene.add(this.mesh);
    this.list = Array.from({ length: max }, (_, i) => { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, C.set('#888')); return { rest: true }; }); this.i = 0; this.live = new Set(); this.heap = new Map(); this.fires = [];
  }
  height(x, z) { return this.heap.get(Math.round(x / 9) * 1000 + Math.round(z / 9)) || 0; }
  /** One 10 m cell of building coming apart. n = how many pieces it may cost. */
  cell(p, vel, style, n) {
    for (let i = 0; i < n; i++) {
      const k = this.i; this.i = (this.i + 1) % this.max; this.mesh.count = Math.max(this.mesh.count, k + 1); const big = Math.random() < 0.3, s = big ? rnd(1.5, 3) : rnd(0.4, 1.3);
      Object.assign(this.list[k], { k, rest: false, x: p.x + rnd(-4.5, 4.5), y: Math.max(0.5, p.y + rnd(-4, 4)), z: p.z + rnd(-4.5, 4.5), vx: vel.x * rnd(0.4, 1.2) + rnd(-9, 9), vy: vel.y + rnd(-4, 15), vz: vel.z * rnd(0.4, 1.2) + rnd(-9, 9), rx: rnd(0, 6), ry: rnd(0, 6), rz: rnd(0, 6), w: rnd(-5, 5) / s, s, flat: rnd(0.55, 1.3), hits: 0 }); this.live.add(this.list[k]); this.mesh.setColorAt(k, C.set(TINT[style][Math.floor(Math.random() * 3)]).multiplyScalar(rnd(0.6, 1.05)));
    } if (n) this.mesh.instanceColor.needsUpdate = true;
  }
  dust(p, size, vel, a = 0.5, life = 4.6) { const d = this.fx.dust, q = rnd(0.72, 1.12); this.fx.cloud.emit({ x: p.x, y: p.y, z: p.z, vx: vel.x, vy: vel.y, vz: vel.z, drag: 1.15, life: life * rnd(0.7, 1.25), size: size * rnd(0.7, 1.1), grow: size * 0.5, spin: rnd(-0.18, 0.18), r: d.r * 1.02 * q, g: d.g * 0.98 * q, b: d.b * 0.92 * q, a, fade: 1.2 }); }
  /** Dust boiling out along the ground. */
  surge(p, k) { const n = Math.round(9 * k); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-0.2, 0.2), s = rnd(20, 46) * k; this.dust({ x: p.x + Math.cos(a) * 9, y: rnd(3, 11), z: p.z + Math.sin(a) * 9 }, 20, { x: Math.cos(a) * s, y: rnd(1, 7), z: Math.sin(a) * s }, 0.46, 6); } }
  glass(p, vel, n) { for (let i = 0; i < n; i++) { const b = rnd(0.25, 1.1); this.fx.fire.emit({ x: p.x + rnd(-5, 5), y: p.y + rnd(-5, 5), z: p.z + rnd(-5, 5), vx: vel.x * 0.7 + rnd(-16, 16), vy: rnd(-4, 16), vz: vel.z * 0.7 + rnd(-16, 16), grav: 40, life: rnd(0.7, 1.7), size: rnd(0.25, 0.65), spin: 9, r: b * 0.75, g: b * 0.95, b: b * 1.1, a: 0.85, fade: 0.3 }); } }
  fire(p) { this.fires.push({ ...p, t: rnd(25, 50), e: 0 }); if (this.fires.length > 7) this.fires.shift(); }
  update(dt) {
    for (const o of this.live) {
      o.vy -= 46 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rx += o.w * dt; o.rz += o.w * 0.8 * dt; const key = Math.round(o.x / 9) * 1000 + Math.round(o.z / 9), h = this.heap.get(key) || 0, floor = h + o.s * 0.22;
      if (o.y < floor) { o.y = floor; o.hits++; if (Math.abs(o.vy) > 9 && o.hits < 4) { o.vy *= -0.24; o.vx *= 0.5; o.vz *= 0.5; o.w *= 0.5; } else { o.rest = true; o.rx = rnd(-0.7, 0.7); o.rz = rnd(-0.7, 0.7); this.live.delete(o); this.heap.set(key, Math.min(5.5, h + o.s * o.s * 0.06)); } }
      O.position.set(o.x, o.y, o.z); O.rotation.set(o.rx, o.ry, o.rz); O.scale.set(o.s, o.s * o.flat, o.s); O.updateMatrix(); this.mesh.setMatrixAt(o.k, O.matrix); this.moved = true;
    }
    if (this.moved) { this.mesh.instanceMatrix.needsUpdate = true; this.moved = false; }
    for (const f of this.fires) { if ((f.t -= dt) < 0) continue; if ((f.e -= dt) > 0) continue; f.e = 0.05; const k = clamp(f.t / 6); this.fx.fire.emit({ x: f.x + rnd(-3, 3), y: f.y, z: f.z + rnd(-3, 3), vx: rnd(-1, 1), vy: rnd(7, 14), vz: rnd(-1, 1), life: rnd(0.4, 0.9) * k, size: rnd(3, 6), grow: -3, r: 1.7, g: rnd(0.4, 0.75), b: 0.1, a: 0.55 }); if (Math.random() < 0.22) this.fx.smoke.emit({ x: f.x, y: f.y + 8, z: f.z, vx: rnd(1, 4), vy: rnd(9, 14), vz: rnd(-1, 1), drag: 0.2, life: rnd(2, 3.6), size: 6, grow: 6, spin: 0.2, r: 0.035, g: 0.033, b: 0.034, a: 0.42 * k }); }
  }
  clear() { this.live.clear(); this.heap.clear(); this.fires = []; for (let i = 0; i < this.mesh.count; i++) this.mesh.setMatrixAt(i, ZERO); this.mesh.count = 0; this.i = 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
