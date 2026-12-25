// Set dressing outside the city: forests on the hills, turbines, pools, fences, hay, and animals with opinions about giants.
import * as THREE from 'three';
import { rng, clamp, damp } from '../core/math.js';
import { box, cyl, ball } from '../mech/kit.js';
import { mat, merge, moved } from './city.js';
import { landAt } from './places.js';
import { EDGE } from './layout.js';

const raw = (g) => g.index ? g.toNonIndexed() : g, B = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => moved(new THREE.BoxGeometry(w, h, d).toNonIndexed(), x, y, z, rx, ry, rz), M = new THREE.Matrix4(), T = new THREE.Matrix4();
export class Wilds {
  constructor(city) {
    this.city = city; this.herd = []; const by = {}; for (const [kind, ...a] of city.plan.extra) (by[kind] ||= []).push(a); this.r = rng(61); if (city.place === 'city') return; const paint = (x) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...x }), r = this.r;
    // Trees that climb the hills. Nobody can reach them, so they never need to move.
    const far = [], many = city.place === 'mountains' ? 1900 : 1100; for (let i = 0; i < many * 3 && far.length < many; i++) { const a = r() * 6.283, d = EDGE + 20 + r() ** 1.6 * 640, x = Math.cos(a) * d * 1.25, z = Math.sin(a) * d * 1.25; if (Math.max(Math.abs(x), Math.abs(z)) < EDGE + 12) continue; const y = landAt(city.place, x, z), dy = Math.abs(landAt(city.place, x + 9, z) - y) + Math.abs(landAt(city.place, x, z + 9) - y); if (dy > 15 || y > 270) continue; far.push([x, y - 0.4, z, r.range(1.4, 3.1)]); }
    const fm = city.inst(city.place === 'mountains' ? city.pine() : city.leafy, paint(), far.length, false); far.forEach((t, i) => fm.setMatrixAt(i, mat(t[0], t[1], t[2], t[3], t[3], t[3], i)));
    const flat = (list, color, w, d, y, x = {}) => { if (!list) return; const m = city.inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, ...x }), list.length, false); list.forEach(([px, pz, t], i) => m.setMatrixAt(i, mat(px, y, pz, w, 1, d, t ? Math.PI / 2 : 0))); };
    flat(by.drive, '#4a4a47', 5, 27, 0.05); flat(by.pool, '#c9c3b4', 13, 8.5, 0.05); flat(by.pool, '#1f8fae', 11, 6.5, 0.1, { roughness: 0.04, metalness: 0.1, emissive: '#0d5a72', emissiveIntensity: 0.35, polygonOffsetFactor: -3 });
    for (const [x, z, b] of by.chimney || []) city.crate(x, 8, z, 1.5, 5, 1.5, '#5d3a2c', 0, b, 2);
    for (const [x, z, t, len] of by.fence || []) { const n = Math.round(len / 8.5), list = this.pickets ||= []; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 8.5; list.push([x + (t ? 0 : o), 0, z + (t ? o : 0), 1, t ? Math.PI / 2 : 0]); } }
    if (this.pickets) { const parts = [B(8.5, 0.12, 0.08, 0, 0.5, 0), B(8.5, 0.12, 0.08, 0, 1.15, 0)]; for (let i = 0; i < 11; i++) parts.push(B(0.34, 1.5, 0.07, -4 + i * 0.8, 0.75, 0.06)); city.scatterFlora(merge(parts, parts.map(() => '#d6d2c6')), paint(), this.pickets); }
    if (by.goal) city.scatterFlora(merge([B(0.2, 3, 0.2, -4, 1.5, 0), B(0.2, 3, 0.2, 4, 1.5, 0), B(8.2, 0.2, 0.2, 0, 3, 0), B(0.1, 3.4, 0.1, -4, 1.5, 1, -0.6), B(0.1, 3.4, 0.1, 4, 1.5, 1, -0.6)], Array(5).fill('#f2f2ee')), paint(), by.goal.map(([x, z, a]) => [x, 0, z, 1.3, a]));
    if (by.swing) city.scatterFlora(merge([B(0.14, 3.2, 0.14, -2, 1.5, 0.7, 0.4), B(0.14, 3.2, 0.14, -2, 1.5, -0.7, -0.4), B(0.14, 3.2, 0.14, 2, 1.5, 0.7, 0.4), B(0.14, 3.2, 0.14, 2, 1.5, -0.7, -0.4), B(4.2, 0.14, 0.14, 0, 2.95, 0), B(0.8, 0.08, 0.4, -0.8, 0.7, 0), B(0.8, 0.08, 0.4, 0.8, 0.7, 0.3), B(0.04, 2.2, 0.04, -0.8, 1.8, 0), B(0.04, 2.2, 0.04, 0.8, 1.8, 0.15)], ['#b03a2a', '#b03a2a', '#b03a2a', '#b03a2a', '#b03a2a', '#26384a', '#26384a', '#999', '#999']), paint(), by.swing.map(([x, z, a]) => [x, 0, z, 1.1, a]));
    if (by.bale) city.scatterFlora(merge([raw(moved(cyl(1.35, 1.35, 1.9, 18), 0, 1.3, 0, 0, 0, Math.PI / 2)), raw(moved(cyl(0.7, 0.7, 1.94, 14), 0, 1.3, 0, 0, 0, Math.PI / 2))], ['#b0893e', '#8f6c2c']), paint(), by.bale.map(([x, z, a]) => [x, 0, z, 1.25, a]), 0);
    // Things on top of towers, tied to the cell below so they come down with it.
    const perch = (list, geo, material, scale = () => 1) => { if (!list) return; const m = city.inst(geo, material, list.length); list.forEach((a, i) => { const s = scale(a); m.setMatrixAt(i, mat(a[0], a[1], a[2], s, s, s)); city.tieAt(a[3], a[0], a[1] - 1, a[2], m, i); }); return m; };
    perch(by.tank, merge([raw(moved(ball(9, 0, 22), 0, 7, 0)), raw(moved(cyl(9.3, 9.3, 0.7, 26), 0, 6.4, 0)), raw(moved(cyl(2.4, 4.2, 5, 16), 0, -1.6, 0))], ['#dfe4e2', '#9a3b2c', '#c4c9c8']), paint({ roughness: 0.45, metalness: 0.2 }));
    perch(by.cap, raw(merge([raw(new THREE.SphereGeometry(4.7, 22, 9, 0, 6.283, 0, 1.571))], ['#a4aaab'])), paint({ roughness: 0.4, metalness: 0.5 })); perch(by.dome, merge([raw(new THREE.SphereGeometry(17, 30, 12, 0, 6.283, 0, 1.571)), B(4, 13, 6, 0, 12, 9, -0.7)], ['#d9dee0', '#2a3036']), paint({ roughness: 0.4, metalness: 0.3 }));
    if (by.lift) { by.lift.forEach(([x, y, z, b], i) => { city.crate(x, y, z, 12, 1.2, 1.6, '#4b5358', 0, b, y - 2); const n = by.lift[i + 1]; if (!n) return; const len = n[0] - x; for (const s of [-1, 1]) { const g = city.boxes; g.push([mat((x + n[0]) / 2, y - 0.6, z + s * 5, len, 0.22, 0.22).clone(), new THREE.Color('#1d2023'), [b, x, y - 2, z]]); for (let o = 22; o < len - 10; o += 46) { city.crate(x + o + (s > 0 ? 12 : 0), y - 8, z + s * 5, 3.4, 4, 2.8, s > 0 ? '#b5342a' : '#d8a52c', 0, b, y - 2); city.crate(x + o + (s > 0 ? 12 : 0), y - 4, z + s * 5, 0.2, 3.6, 0.2, '#22272a', 0, b, y - 2); } } }); }
    if (by.turbine) { const blade = (a) => { const g = new THREE.BufferGeometry(), s = [[0, 1.1, 0.6], [4, 2.1, 0.5], [14, 1.4, 0.3], [34, 0.35, 0.1]], p = []; for (let i = 0; i < 3; i++) { const [y, w, t] = s[i], [Y, W, D] = s[i + 1], q = [[-w, y, 0], [0, y, t], [w * 0.4, y, 0], [0, y, -t]], Q = [[-W, Y, 0], [0, Y, D], [W * 0.4, Y, 0], [0, Y, -D]]; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; p.push(...q[k], ...q[n], ...Q[n], ...q[k], ...Q[n], ...Q[k]); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g.rotateZ(a); };
      const white = paint({ roughness: 0.5, side: THREE.DoubleSide }); perch(by.turbine, merge([raw(moved(box(3.6, 3.8, 9.5, 0.8), 0, 1.6, 0)), raw(moved(cyl(1.5, 1.5, 2.4, 14), 0, 1.6, 5.6, 0, 0, 0).clone())], ['#e6e9e8', '#cfd4d4']), white); const rotor = merge([0, 1, 2].map((i) => blade(i * 2.094)).concat(raw(ball(1.9, 0, 12))), ['#eceeed', '#eceeed', '#eceeed', '#b0402e']); this.rotor = city.inst(rotor, white, by.turbine.length); this.turbines = by.turbine.map(([x, y, z, b, a], i) => { const c = city.ruins.id(b, 0, b.ny - 1, 0), it = { mesh: this.rotor, i, base: mat(x, y + 1.6, z + 6.8).clone() }; (b.parts[c] ||= { list: [], frills: {} }).list.push(it); return { b, c, it, home: it.base.clone(), a, v: 0.9 + r() * 0.3 }; }); }
    this.animals(r, paint);
  }
  animals(r, paint) {
    const { place } = this.city, deer = place === 'mountains', n = { countryside: 74, mountains: 26, suburbs: 14 }[place], g = deer
      ? merge([B(0.5, 0.6, 1.4, 0, 1.2, 0), B(0.24, 0.8, 0.3, 0, 1.75, 0.75, 0.5), B(0.24, 0.26, 0.5, 0, 2.15, 1), B(0.04, 0.7, 0.04, 0.2, 2.6, 0.9, 0, 0, -0.4), B(0.04, 0.7, 0.04, -0.2, 2.6, 0.9, 0, 0, 0.4), ...[-1, 1].flatMap((x) => [-0.55, 0.55].map((z) => B(0.12, 1, 0.14, x * 0.18, 0.5, z)))], ['#7a5538', '#7a5538', '#6a4830', '#c7b495', '#c7b495', ...Array(4).fill('#4d3524')])
      : place === 'suburbs' ? merge([B(0.34, 0.4, 0.9, 0, 0.6, 0), B(0.26, 0.28, 0.42, 0, 0.9, 0.55), B(0.08, 0.08, 0.5, 0, 0.85, -0.6, 0.7), ...[-1, 1].flatMap((x) => [-0.32, 0.32].map((z) => B(0.1, 0.45, 0.1, x * 0.12, 0.22, z)))], ['#c08a4a', '#c08a4a', '#c08a4a', ...Array(4).fill('#a5733a')])
        : merge([B(0.9, 0.95, 2.1, 0, 1.25, 0), B(0.92, 0.5, 0.7, 0, 1.4, -0.4), B(0.46, 0.5, 0.75, 0, 1.55, 1.35, 0.25), B(0.48, 0.2, 0.2, 0, 1.4, 1.75), ...[-1, 1].flatMap((x) => [-0.75, 0.75].map((z) => B(0.2, 0.85, 0.22, x * 0.32, 0.42, z)))], ['#ece7dc', '#241d19', '#241d19', '#c79a8a', ...Array(4).fill('#e0dacd')]);
    this.herdMesh = this.city.inst(g, paint(), n); const home = place === 'countryside' ? [[20, 60], [-60, -70], [210, -120], [-150, 40], [180, 140], [-240, -160]] : place === 'mountains' ? [[-150, -40], [160, 180], [-40, 190]] : [[0, 0], [140, 30], [-140, 10], [0, 150], [10, -140]];
    for (let i = 0; i < n; i++) { const [x, z] = home[i % home.length]; this.herd.push({ hx: x, hz: z, r: r.range(4, 34), a0: r() * 6.283, s: r.range(1, 1.3) * (place === 'countryside' ? 1.25 : 1.1) }); } this.reset();
  }
  reset() { for (const t of this.turbines || []) { t.it.base.copy(t.home); t.stopped = false; } for (const c of this.herd) Object.assign(c, { x: c.hx + Math.cos(c.a0) * c.r, z: c.hz + Math.sin(c.a0) * c.r, a: c.a0 * 3, goal: c.a0 * 3, v: 0, ph: c.a0, t: c.a0 }); }
  update(dt, giants) {
    for (const t of this.turbines || []) { t.a += t.v * dt; if (t.b.own[t.c] !== 1) continue; t.it.base.copy(t.home).multiply(T.makeRotationZ(t.a)); if (!t.b.parts[t.c].hidden) { this.rotor.setMatrixAt(t.it.i, t.it.base); this.rotor.instanceMatrix.needsUpdate = true; } }
    if (!this.herd.length) return; const { solids } = this.city;
    this.herd.forEach((c, i) => {
      let want = 0, near = 1e9; for (const g of giants) { const dx = c.x - g.pos.x, dz = c.z - g.pos.z, d = Math.hypot(dx, dz); if (d < near) { near = d; if (d < 135) c.goal = Math.atan2(dx, dz) + Math.sin(c.ph * 0.3 + i) * 0.35; } }
      if (near < 135) want = 11 + (i % 5); else if ((c.t -= dt) < 0) { c.t = 2 + this.r() * 6; c.goal = this.r() * 6.283; c.amble = this.r() < 0.4 ? 0.8 : 0; } else want = c.amble || 0;
      c.a += Math.atan2(Math.sin(c.goal - c.a), Math.cos(c.goal - c.a)) * (1 - Math.exp(-4 * dt)); c.v = damp(c.v, want, 3, dt); const nx = clamp(c.x + Math.sin(c.a) * c.v * dt, -EDGE + 8, EDGE - 8), nz = clamp(c.z + Math.cos(c.a) * c.v * dt, -EDGE + 8, EDGE - 8); let hit = false; for (const b of solids.near(nx, nz, 1)) if (!b.down && Math.abs(nx - b.x) < b.hx + 1 && Math.abs(nz - b.z) < b.hz + 1) hit = true; if (hit) c.goal += 1.6; else { c.x = nx; c.z = nz; }
      c.ph += c.v * dt; const run = clamp(c.v / 9); this.herdMesh.setMatrixAt(i, mat(c.x, Math.abs(Math.sin(c.ph * 0.9)) * 0.55 * run, c.z, c.s, c.s, c.s, c.a, Math.sin(c.ph * 1.8) * 0.2 * run));
    }); this.herdMesh.instanceMatrix.needsUpdate = true;
  }
}
void M;
