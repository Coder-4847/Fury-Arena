// Keeps the drawn city in step with the ruin rules. The facade cells themselves move, tilt and vanish,
// so a falling tower is the same tower that was standing there.
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { Ruins, SIDES } from './ruin.js';
import { TIER } from './layout.js';
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion();
const TURN = { 1: -Math.PI / 2, 2: Math.PI / 2, 4: Math.PI, 8: 0 };

/** Instances handed out and returned one at a time. */
class Pool {
  constructor(mesh) { this.mesh = mesh; this.cap = mesh.instanceMatrix.count; this.free = []; this.top = 0; mesh.count = 0; mesh.visible = false; }
  take(base) { const i = this.free.pop() ?? (this.top < this.cap ? this.top++ : -1); if (i < 0) return null; this.mesh.count = this.top; this.mesh.visible = true; const it = { mesh: this.mesh, i, base, pool: this }; put(it, base); return it; }
  give(it) { put(it, ZERO); this.free.push(it.i); }
  clear() { this.free = []; this.top = 0; this.mesh.count = 0; this.mesh.visible = false; }
}
const put = (it, m) => { it.mesh.setMatrixAt(it.i, m); it.mesh.instanceMatrix.needsUpdate = true; };

export class Breakage {
  constructor(city) {
    this.city = city; this.touched = new Set(); this.gone = []; this.soundT = 0; this.on = {}; this.strainT = 0; const go = (n, ...a) => this.on[n]?.(...a);
    this.ruins = new Ruins(city.solids, {
      cell: (b, c) => this.touched.add(b.id * 4096 + c), gone: (b, c, p, v) => { this.touched.add(b.id * 4096 + c); this.gone.push([b, p, v]); },
      piece: (P) => { if (P.held) return; const k = clamp(P.size / 70, 0.25, 1.4); go('fall', P, k); }, creak: (b) => go('creak', b), levelled: (b) => go('levelled', b), bury: (m, n, P) => go('bury', m, n, P), struck: (P, m) => go('struck', P, m), burst: (P, p) => { if (P.size > 4) go('burst', P, p); },
    });
  }
  pools(cells, frill) { this.inner = cells.map((m) => new Pool(m)); this.frill = new Pool(frill); }
  /** Brings one cell's appearance up to date. */
  look(b, c) {
    const own = b.own[c], L = b.parts[c] ||= { list: [], frills: {} }; if (!own) { if (L.hidden) return; L.hidden = true; for (const it of L.list) put(it, ZERO); if (L.slot) { L.slot.pool.give(L.slot); L.slot = null; } for (const k in L.frills) L.frills[k].pool.give(L.frills[k]); L.frills = {}; return; }
    const mask = this.ruins.torn(b, c), p = this.ruins.at(b, c); if (!L.face && mask && !L.slot) { const pool = this.inner[b.style === 6 ? 2 : b.style === 0 || b.style === 3 ? 0 : 1]; L.slot = pool.take(new THREE.Matrix4().makeTranslation(p.x, p.y * TIER, p.z)); if (L.slot) L.slot.mesh.geometry.attributes.aInfo.setXYZW(L.slot.i, ...this.city.info(b, p)), L.slot.mesh.geometry.attributes.aInfo.needsUpdate = true; }
    const f = L.face || L.slot; if (f) { const a = f.mesh.geometry.attributes.aRuin; a.setXY(f.i, mask + (b.dark ? 64 : 0), clamp(1 - b.hp[c], own > 1 ? 0.35 : 0, 1)); a.needsUpdate = true; f.mesh.boundingSphere && (f.mesh.boundingSphere.radius = Math.max(f.mesh.boundingSphere.radius, 420)); }
    if (b.style < 4) for (const s of SIDES) { const bit = s[3]; if (bit > 8) continue; const want = mask & bit; if (want && !L.frills[bit]) { const it = this.frill.take(M.makeRotationY(TURN[bit]).setPosition(p.x, p.y * TIER, p.z).clone()); if (it) { L.frills[bit] = it; } } }
  }
  carry(P) { R.compose(new THREE.Vector3(P.p.x, P.p.y, P.p.z), Q.set(...P.q), new THREE.Vector3(1, 1, 1)).multiply(T.makeTranslation(-P.com.x, -P.com.y, -P.com.z)); for (const c of P.cells) { const L = P.b.parts[c]; if (!L) continue; for (const it of L.list) put(it, M.multiplyMatrices(R, it.base)); if (L.slot) put(L.slot, M.multiplyMatrices(R, L.slot.base)); for (const k in L.frills) put(L.frills[k], M.multiplyMatrices(R, L.frills[k].base)); } }

  update(dt, bodies) {
    this.ruins.update(dt, bodies); const w = this.wreck, list = this.solidsList ||= this.city.solids.list;
    if (this.touched.size) { for (const k of this.touched) { const b = list[k >> 12]; if (!b.dark && b.standing < b.total - 5) { b.dark = true; for (let c = 0; c < b.own.length; c++) if (b.own[c]) this.look(b, c); } } for (const k of this.touched) this.look(list[k >> 12], k & 4095); this.touched.clear(); }
    for (const P of this.ruins.pieces) this.carry(P);
    if (this.gone.length && w) {
      // However much breaks at once, the frame only pays for so much of it.
      const n = this.gone.length, each = clamp(Math.round(130 / n), 2, 9), every = Math.ceil(n / 26); let x = 0, y = 0, z = 0;
      this.gone.forEach(([b, p, v], i) => { w.cell(p, v, b.style, each); x += p.x / n; y += p.y / n; z += p.z / n; if (i % every) return; w.dust(p, 19, { x: v.x * 0.5 + (Math.random() - 0.5) * 12, y: 4 + Math.random() * 9, z: v.z * 0.5 + (Math.random() - 0.5) * 12 }); if (p.y < 14 && i % (every * 3) === 0) w.surge(p, 0.55); w.glass(p, v, b.style === 0 ? 9 : b.style > 5 ? 0 : 4); if (b.style < 6 && Math.random() < 0.035) w.fire({ x: p.x, y: Math.min(p.y, 6), z: p.z }); });
      if ((this.soundT -= dt) <= 0) { this.soundT = 0.11; this.on.rumble?.({ x, y, z }, clamp(n / 14, 0.15, 1)); } this.gone.length = 0;
    } w?.update(dt);
  }
  restore() { for (const b of this.ruins.restore()) { b.dark = false; b.parts.forEach((L) => { if (!L) return; L.slot = null; L.frills = {}; L.hidden = false; for (const it of L.list) put(it, it.base); if (L.face) { const a = L.face.mesh.geometry.attributes.aRuin; a.setXY(L.face.i, 0, 0); a.needsUpdate = true; } }); } for (const p of [...this.inner, this.frill]) p.clear(); this.touched.clear(); this.gone.length = 0; this.wreck?.clear(); }
}
