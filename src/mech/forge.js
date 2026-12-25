// Shared machine shop. Every robot has its own frame and signature gear; limbs come from here in several house
// styles, so a slab-sided tank and a bladed striker share joints but not a silhouette.
import * as THREE from 'three';
import { Builder, plate, box, cyl, torus, ball, lathe, hose } from './kit.js';
import { mechMaterials } from './materials.js';

const PI = Math.PI, HALF = PI / 2;
export { plate, box, cyl, torus, ball, lathe, hose, PI, HALF };

/** Bones for an upright body. r overrides any default measurement, in metres. */
export function frame(r = {}) {
  const R = { ankle: 6, thigh: 18, shin: 17, hipX: 6.8, stance: 9.5, upperArm: 14, foreArm: 14.5, waist: 5, belly: 5.5, neckY: 17, neckZ: 1.6, clavX: 9, clavY: 12.5, shoulder: 7.6, hand: 1, wide: 1, ...r }; R.hipY = r.hipY ?? R.ankle + R.thigh + R.shin;
  const b = {}, mk = (n, parent, x, y, z) => { const o = b[n] = new THREE.Group(); o.name = n; o.position.set(x, y, z); if (parent) b[parent].add(o); return o; };
  mk('root', null, 0, 0, 0); mk('hips', 'root', 0, R.hipY, 0); mk('spine', 'hips', 0, R.waist, 0); mk('chest', 'spine', 0, R.belly, 0); mk('neck', 'chest', 0, R.neckY, R.neckZ); mk('head', 'neck', 0, 2, 0);
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const h = R.hand; mk('clav' + s, 'chest', k * R.clavX, R.clavY, 0); mk('arm' + s, 'clav' + s, k * R.shoulder, 0, 0); mk('fore' + s, 'arm' + s, 0, -R.upperArm, 0); mk('hand' + s, 'fore' + s, 0, -R.foreArm, 0);
    for (let f = 0; f < 3; f++) { mk(`f${f}a${s}`, 'hand' + s, k * 0.3 * h, -4.6 * h, (2 - f * 2) * h); mk(`f${f}b${s}`, `f${f}a${s}`, 0, -2.5 * h, 0); }
    mk('tha' + s, 'hand' + s, -k * 0.4 * h, -1.6 * h, 2.9 * h); mk('thb' + s, 'tha' + s, 0, -2.4 * h, 0);
    mk('thigh' + s, 'hips', k * R.hipX, -1, 0); mk('shin' + s, 'thigh' + s, 0, -R.thigh, 0); mk('foot' + s, 'shin' + s, 0, -R.shin, 0); mk('toe' + s, 'foot' + s, 0, -3.9 * R.ankle / 6, 5.2);
    if (r.legs4) { mk('thigh' + s + '2', 'hips', k * (R.hipX - 1), -1, -5); mk('shin' + s + '2', 'thigh' + s + '2', 0, -R.thigh, 0); mk('foot' + s + '2', 'shin' + s + '2', 0, -R.shin, 0); mk('toe' + s + '2', 'foot' + s + '2', 0, -3.9 * R.ankle / 6, 5.2); }
  }
  R.k = (R.hipY + R.waist + R.belly + R.clavY) / 64; return { bones: b, rig: R };
}

export class Forge {
  constructor(rig, palette) { const { bones, rig: R } = frame(rig); this.bones = bones; this.R = R; this.b = new Builder(15); this.pal = { armor: '#d9d2c0', accent: '#b0532a', dark: '#29343b', core: '#ffb347', eye: '#ffd890', ring: '#8d7bff', ...palette }; this.mats = mechMaterials(this.pal); this.rams = []; this.jets = []; }
  A(...a) { this.b.add(...a); }
  /** Runs fn for the left side, then mirrored for the right. */
  both(fn) { for (const [k, s] of [[1, 'L'], [-1, 'R']]) { this.b.side = k; fn(s, k); } this.b.side = 1; }
  bolts(bone, list, r = 0.3) { for (const [x, y, z, rx = HALF, rz = 0] of list) this.A(bone, 'steel', cyl(r, r, 0.34, 6), [x, y, z], [rx, 0, rz]); }
  vents(bone, x, y, z, w, n, rot = [0.5, 0, 0], gap = 0.9, mat = 'dark') { for (let i = 0; i < n; i++) this.A(bone, mat, box(w, 0.42, 0.75, 0.08), [x, y - i * gap, z], rot); }
  rivets(bone, x0, y0, x1, y1, z, n, r = 0.24) { for (let i = 0; i < n; i++) { const t = i / (n - 1); this.A(bone, 'steel', ball(r, 0, 8), [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z]); } }

  /** One limb segment hanging down -Y: core, armour in a house style, then the clutter that sells the scale. out = side facing away from the body. */
  segment(bone, L, w, d, style, { top = 1, tip = 0.8, accent = true, from = 0.12, to = 0.9 } = {}) {
    const A = (...a) => this.A(...a), y0 = -L * from, y1 = -L * to, h = y0 - y1, my = (y0 + y1) / 2;
    A(bone, 'frame', cyl(w * 0.4 * top, w * 0.36 * tip, L * 0.94, 16), [0, -L / 2, 0]);
    if (style === 'slab') {
      A(bone, 'armor', box(w * tip, h, d * tip, w * 0.1, { tx: top / tip, tz: top / tip }), [0, my, 0]); A(bone, 'armor', plate([[-w * 0.36, h * 0.44], [w * 0.36, h * 0.44], [w * 0.42, 0], [w * 0.26, -h * 0.46], [-w * 0.26, -h * 0.46], [-w * 0.42, 0]], d * 0.2, 0.32), [0, my, d * 0.48 * (top + tip) / 2]);
      A(bone, 'armor', plate([[-d * 0.36, h * 0.4], [d * 0.36, h * 0.46], [d * 0.4, -h * 0.3], [0, -h * 0.48], [-d * 0.38, -h * 0.3]], w * 0.16, 0.3), [w * 0.5 * (top + tip) / 2, my, 0], [0, HALF, 0]);
      if (accent) A(bone, 'accent', plate([[-w * 0.16, h * 0.3], [w * 0.16, h * 0.3], [w * 0.2, -h * 0.1], [0, -h * 0.3], [-w * 0.2, -h * 0.1]], d * 0.1, 0.18), [0, my, d * 0.62 * (top + tip) / 2]);
      this.vents(bone, w * 0.02, my + h * 0.26, -d * 0.5, w * 0.6, Math.max(3, Math.round(h / 2.4)), [-0.4, 0, 0], 1.5); this.bolts(bone, [[-w * 0.34, y0 - 0.8, d * 0.52], [w * 0.34, y0 - 0.8, d * 0.52], [w * 0.24, y1 + 1, d * 0.46], [-w * 0.24, y1 + 1, d * 0.46]]);
    } else if (style === 'drum') {
      const n = Math.max(3, Math.round(h / 3)); A(bone, 'dark', cyl(w * 0.46 * top, w * 0.44 * tip, h, 22), [0, my, 0]);
      for (let i = 0; i < n; i++) { const t = i / (n - 1), r = w * 0.52 * (top + (tip - top) * t); A(bone, i % 2 ? 'accent' : 'armor', cyl(r, r * 0.97, h / n * 0.72, 26, 0.2), [0, y0 - h * (i + 0.5) / n, 0]); A(bone, 'steel', torus(r * 1.01, 0.16, 26), [0, y0 - h * (i + 0.5) / n + h / n * 0.3, 0], [HALF, 0, 0]); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.4; A(bone, 'frame', box(0.9, h * 0.92, 0.8, 0.14), [Math.sin(a) * w * 0.54 * (top + tip) / 2, my, Math.cos(a) * w * 0.54 * (top + tip) / 2], [0, a, 0]); }
    } else if (style === 'blade') {
      A(bone, 'armor', plate([[-d * 0.42, h * 0.5], [d * 0.36, h * 0.44], [d * 0.62, h * 0.06], [d * 0.3, -h * 0.5], [-d * 0.26, -h * 0.5], [-d * 0.5, h * 0.1]], w * 0.62, 0.5), [0, my, 0], [0, -HALF, 0]); A(bone, 'accent', plate([[-d * 0.1, h * 0.46], [d * 0.2, h * 0.36], [d * 0.78, h * 0.02], [d * 0.24, -h * 0.4]], w * 0.2, 0.2), [0, my, d * 0.06], [0, -HALF, 0]);
      A(bone, 'armor', plate([[-d * 0.3, h * 0.4], [d * 0.24, h * 0.34], [d * 0.2, -h * 0.34], [-d * 0.1, -h * 0.5]], w * 0.14, 0.2), [w * 0.4, my, 0], [0, HALF, 0]); this.vents(bone, 0, my + h * 0.2, -d * 0.46, w * 0.4, 4, [-0.5, 0, 0], 1.1);
      A(bone, 'steel', cyl(0.36, 0.36, h * 0.9, 10), [w * 0.36, my, -d * 0.36]); A(bone, 'steel', cyl(0.36, 0.36, h * 0.9, 10), [-w * 0.36, my, -d * 0.36]);
    } else if (style === 'rivet') {
      A(bone, 'dark', box(w * 0.8, h, d * 0.8, 0.4, { tx: top / tip, tz: top / tip }), [0, my, 0]);
      const n = Math.max(2, Math.round(h / 4.4)), q = h / n; for (let i = 0; i < n; i++) { const s = top + (tip - top) * (i + 0.5) / n; A(bone, i % 3 === 1 ? 'accent' : 'armor', box(w * 0.98 * s, q * 0.92, d * 0.98 * s, 0.35, { tx: 1.07, tz: 1.07 }), [0, y0 - q * (i + 0.5), 0]); this.rivets(bone, -w * 0.36 * s, y0 - q * (i + 0.24), w * 0.36 * s, y0 - q * (i + 0.24), d * 0.53 * s, 5); for (const z of [-1, 0, 1]) A(bone, 'steel', ball(0.24, 0, 8), [w * 0.52 * s, y0 - q * (i + 0.24), z * d * 0.3]); }
    } else {                                                                                              // open truss with live pistons
      for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) A(bone, 'armor', box(w * 0.16, h, d * 0.16, 0.2), [x * w * 0.38, my, z * d * 0.36]); const n = Math.max(3, Math.round(h / 3.2));
      for (let i = 0; i < n; i++) for (const z of [1, -1]) A(bone, 'accent', box(w * 0.95, 0.5, 0.5, 0.1), [0, y0 - h * (i + 0.5) / n, z * d * 0.36], [0, 0, i % 2 ? 0.6 : -0.6]); A(bone, 'steel', cyl(w * 0.15, w * 0.15, h, 14), [0, my, 0]); A(bone, 'dark', cyl(w * 0.24, w * 0.24, h * 0.5, 14), [0, my + h * 0.2, 0]); A(bone, 'armor', box(w * 1.0, h * 0.16, d * 0.95, 0.3), [0, y0 - h * 0.06, 0]); A(bone, 'armor', box(w * 0.94, h * 0.14, d * 0.9, 0.3), [0, y1 + h * 0.06, 0]);
    }
    A(bone, 'rubber', hose([[-w * 0.36, -L * 0.05, -d * 0.34], [-w * 0.6, -L * 0.3, -d * 0.52], [-w * 0.56, -L * 0.7, -d * 0.5], [-w * 0.28, -L * 0.97, -d * 0.3]], 0.34)); A(bone, 'rubber', hose([[-w * 0.3, -L * 0.04, d * 0.2], [-w * 0.56, -L * 0.3, d * 0.1], [-w * 0.5, -L * 0.72, d * 0.06], [-w * 0.26, -L * 0.96, d * 0.1]], 0.26));
  }
  joint(bone, y, r, w) { this.A(bone, 'dark', cyl(r, r, w, 22), [0, y, 0], [0, 0, HALF]); for (const x of [w / 2, -w / 2]) { this.A(bone, 'armor', cyl(r * 0.84, r * 0.84, 0.7, 22), [x, y, 0], [0, 0, HALF]); this.A(bone, 'steel', cyl(r * 0.4, r * 0.4, 1.3, 6), [x, y, 0], [0, 0, HALF]); this.A(bone, 'accent', torus(r * 0.66, r * 0.09, 20), [x * 1.05, y, 0], [0, HALF, 0]); } }

  arm(s, { upper = 'slab', fore = 'slab', w = 5.4, fw = 6.2, ball: br = 3.4, hand = true, foreOpt = {}, upOpt = {} } = {}) {
    const R = this.R, u = 'arm' + s, f = 'fore' + s, A = (...a) => this.A(...a);
    A('clav' + s, 'frame', cyl(br * 0.7, br * 0.7, R.shoulder + 1, 18), [R.shoulder * 0.46, 0, 0], [0, 0, HALF]); A('clav' + s, 'steel', torus(br * 0.78, 0.36, 22), [R.shoulder * 0.2, 0, 0], [0, HALF, 0]);
    A(u, 'frame', ball(br), [0, 0, 0]); A(u, 'dark', cyl(br * 0.86, br * 0.86, br * 1.9, 22), [0, 0, 0], [HALF, 0, 0]); for (const z of [1, -1]) A(u, 'steel', cyl(br * 0.44, br * 0.44, 0.5, 18), [0, 0, z * br * 0.98], [HALF, 0, 0]);
    this.segment(u, R.upperArm, w, w * 1.08, upper, { from: 0.2, to: 0.82, ...upOpt }); this.joint(u, -R.upperArm, w * 0.44, w * 1.08); this.segment(f, R.foreArm, fw, fw * 1.06, fore, { from: 0.14, to: 0.92, ...foreOpt });
    if (hand) this.hand(s); const k = s === 'L' ? 1 : -1; this.ram(u, [-k * w * 0.28, -R.upperArm * 0.32, w * 0.5], f, [-k * w * 0.28, -R.foreArm * 0.28, w * 0.42], 0.42);
  }
  hand(s) {
    const h = 'hand' + s, q = this.R.hand, S = [q, q, q], at = (bone, m, g, p, r) => this.A(bone, m, g, p.map((v) => v * q), r, S);
    at(h, 'frame', cyl(1.5, 1.7, 1.8, 16), [0, -0.4, 0]); at(h, 'dark', box(2.7, 4.4, 6, 0.4), [0, -2.7, 0]); at(h, 'armor', box(1, 3.9, 5.7, 0.3), [1.6, -2.6, 0], [0, 0, 0.05]); at(h, 'accent', box(1.3, 1.1, 6, 0.22), [1.65, -4.6, 0]);
    for (let i = 0; i < 3; i++) { at(`f${i}a${s}`, 'steel', cyl(0.75, 0.75, 1.7, 14), [0, 0, 0], [HALF, 0, 0]); at(`f${i}a${s}`, 'frame', box(1.4, 2.4, 1.45, 0.2), [0, -1.2, 0]); at(`f${i}a${s}`, 'armor', box(0.6, 1.9, 1.5, 0.15), [0.75, -1.2, 0]); at(`f${i}b${s}`, 'steel', cyl(0.62, 0.62, 1.55, 14), [0, 0, 0], [HALF, 0, 0]); at(`f${i}b${s}`, 'dark', box(1.25, 2.5, 1.35, 0.25, { tx: 1.25 }), [0, -1.2, 0]); }
    at('tha' + s, 'steel', ball(0.95), [0, 0, 0]); at('tha' + s, 'frame', box(1.5, 2.4, 1.5, 0.2), [0, -1.2, 0]); at('thb' + s, 'dark', box(1.4, 2.4, 1.4, 0.28, { tx: 1.2 }), [0, -1.1, 0]);
  }
  leg(s, { thigh = 'slab', shin = 'slab', w = 7.4, sw = 7.6, foot = 'split', knee = 'armor', q = '' } = {}) {
    const R = this.R, t = 'thigh' + s + q, c = 'shin' + s + q, o = 'foot' + s + q, e = 'toe' + s + q, A = (...a) => this.A(...a), an = R.ankle / 6, k = s === 'L' ? 1 : -1;
    A(t, 'dark', ball(w * 0.46), [0, 0, 0]); this.segment(t, R.thigh, w, w * 1.05, thigh, { from: 0.1, to: 0.84, tip: 0.86 }); this.joint(t, -R.thigh, w * 0.38, w * 1.02); this.segment(c, R.shin, sw, sw * 1.05, shin, { from: 0.2, to: 0.95, top: 1.02, tip: 0.82 });
    A(c, knee, plate([[-sw * 0.36, 3], [sw * 0.36, 3], [sw * 0.44, 0], [sw * 0.26, -3.4], [-sw * 0.26, -3.4], [-sw * 0.44, 0]], 1.9, 0.4), [0, 0.2, w * 0.56], [-0.08, 0, 0]); A(c, 'accent', plate([[-sw * 0.18, 1.7], [sw * 0.18, 1.7], [sw * 0.15, -1.7], [-sw * 0.15, -1.7]], 0.8, 0.16), [0, 0.3, w * 0.56 + 1.1], [-0.08, 0, 0]);
    A(c, 'dark', cyl(sw * 0.26, sw * 0.26, sw * 0.84, 18), [0, -R.shin, 0], [0, 0, HALF]); A(c, 'steel', cyl(sw * 0.13, sw * 0.13, sw * 0.96, 6), [0, -R.shin, 0], [0, 0, HALF]);
    const fw = sw * 1.12, sole = -R.ankle + 0.35; A(o, 'frame', box(fw * 0.62, 3.6 * an, 6.4, 0.5, { tz: 0.75 }), [0, -2.2 * an, 0.4]);
    if (foot === 'block') { A(o, 'armor', box(fw * 1.12, 4.2 * an, 14, 0.8, { tx: 0.72, tz: 0.6 }), [0, sole + 2.4 * an, 0.6]); A(o, 'dark', box(fw * 1.2, 1.2, 14.8, 0.3), [0, sole + 0.35, 0.6]); A(o, 'accent', box(fw * 1.0, 0.8, 2.4, 0.2), [0, sole + 4 * an, 3.6], [0.5, 0, 0]); for (const x of [1, 0, -1]) A(e, 'armor', box(fw * 0.34, 2.6 * an, 4.6, 0.4, { tz: 0.5, sz: -1 }), [x * fw * 0.37, sole + 5.1 * an - R.ankle * 0.1 - 0.6, 3.4]); for (const x of [1, -1]) this.rivets(o, x * fw * 0.5, sole + 1.6, x * fw * 0.44, sole + 1.6, 5, 2); }
    else if (foot === 'claw') { for (const x of [1, 0, -1]) { A(e, 'dark', cyl(1.2, 1.2, 1.9, 14), [x * fw * 0.32, 0.4, -0.4], [0, 0, HALF]); A(e, 'armor', plate([[-2, 1.7], [2.2, 1.4], [7.6, -1.5], [7, -2], [-2, -1.9]], 1.9, 0.3), [x * fw * 0.36, 0, 1.4], [0, -HALF + x * 0.2, 0]); } A(o, 'armor', box(fw * 0.86, 2.6 * an, 7.6, 0.5, { tx: 0.7, tz: 0.6 }), [0, sole + 2.6 * an, 1]); A(o, 'accent', plate([[-1.6, 2.4], [1.6, 2], [5, -1.8], [-1.6, -1.8]], 1.7, 0.3), [0, sole + 2.1, -4], [0, HALF, 0]); A(o, 'dark', box(fw * 0.8, 0.9, 7.8, 0.2), [0, sole + 0.5, 0.6]); }
    else { A(o, 'armor', box(fw, 3 * an, 9.6, 0.6, { tx: 0.66, tz: 0.58, sz: -0.9 }), [0, sole + 2.5 * an, 1.4]); A(o, 'dark', box(fw * 1.05, 1.3, 11, 0.3), [0, sole + 0.3, 0.4]); A(o, 'armor', box(fw * 0.72, 3.4 * an, 4.2, 0.5, { tz: 0.6 }), [0, sole + 1.9 * an, -4.8]); A(o, 'accent', box(fw * 1.02, 0.6, 2.2, 0.14), [0, sole + 3.8 * an, 3.2], [0.5, 0, 0]); for (const x of [1, -1]) { A(e, 'armor', box(fw * 0.48, 2.3 * an, 6, 0.45, { tz: 0.55, sz: -1 }), [x * fw * 0.26, -0.6, 2.4]); A(e, 'dark', box(fw * 0.5, 0.8, 6.4, 0.2), [x * fw * 0.26, -1.7, 2.4]); } }
    if (!q) for (const x of [1, -1]) { this.ram(t, [x * w * 0.26, -R.thigh * 0.44, -w * 0.46], c, [x * w * 0.26, -R.shin * 0.3, -w * 0.52], 0.44); this.ram(c, [x * sw * 0.32, -R.shin * 0.6, -sw * 0.4], o, [x * sw * 0.3, -R.ankle * 0.4, -3.8], 0.4); }
  }
  /** Hip block and waist column. */
  hips({ w = 12, d = 7.6, skirt = true, style = 'slab' } = {}) {
    const A = (...a) => this.A(...a), R = this.R, H = R.waist + R.belly; A('hips', 'frame', box(w, 5.4, d, 0.5), [0, 0, 0]); A('hips', 'dark', cyl(3.2, 3.2, R.hipX * 2 + 2.4, 22), [0, -1, 0], [0, 0, HALF]);
    A('hips', 'armor', plate([[-w * 0.36, 3], [w * 0.36, 3], [w * 0.28, -2.4], [w * 0.12, -6], [-w * 0.12, -6], [-w * 0.28, -2.4]], 1.9, 0.35), [0, 0, d * 0.62], [-0.1, 0, 0]); A('hips', 'accent', plate([[-1.5, 2.2], [1.5, 2.2], [1, -4.2], [-1, -4.2]], 0.9, 0.2), [0, -0.3, d * 0.62 + 1.1], [-0.1, 0, 0]); A('hips', 'armor', plate([[-w * 0.4, 2.8], [w * 0.4, 2.8], [w * 0.3, -4.8], [-w * 0.3, -4.8]], 1.6, 0.35), [0, 0, -d * 0.63], [0.14, 0, 0]); this.vents('hips', 0, 1.2, -d * 0.63 - 1, w * 0.45, 3, [0.14, 0, 0], 1.4);
    A('spine', 'frame', cyl(w * 0.3, w * 0.35, H * 0.8, 18), [0, H * 0.18, -0.4]); const n = Math.round(H * 0.62); for (let i = 0; i < n; i++) A('spine', 'rubber', torus(w * 0.355, 0.44, 24), [0, -R.waist * 0.3 + i * 1.35, -0.4], [HALF, 0, 0]); A('spine', 'armor', plate([[-w * 0.28, 2.6], [w * 0.28, 2.6], [w * 0.22, -2.6], [-w * 0.22, -2.6]], 1.6, 0.3), [0, 1.4, w * 0.33], [0.06, 0, 0]);
    if (skirt) this.both(() => { A('hips', style === 'rivet' ? 'accent' : 'armor', plate([[-3.6, 2.6], [3.8, 2.6], [3.2, -5.2], [0.2, -7], [-2.8, -4.6]], 1.4, 0.3), [R.hipX + 2.2 + (w - 12) * 0.2, -0.2, 0], [0, HALF, 0.22]); A('hips', 'accent', plate([[-2.2, 0.6], [2.2, 0.6], [1.7, -1.1], [-1.7, -1.1]], 0.6, 0.12), [R.hipX + 3.4 + (w - 12) * 0.2, -3.4, 0], [0, HALF, 0.22]); });
  }
  jet(x, y, z, r = 1) { this.both(() => { this.A('chest', 'dark', box(4.2 * r, 5 * r, 4 * r, 0.5, { tx: 0.8 }), [x, y + 3.4 * r, z + 0.7], [0.14, 0, 0.06]); this.A('chest', 'frame', lathe([[1.1, 1.6], [1.55, 0.6], [1.25, -0.2], [2.05, -2.2], [1.85, -2.2], [1.05, -0.1]].map((p) => [p[0] * r, p[1] * r]), 22), [x, y, z], [0.3, 0, 0]); this.A('chest', 'steel', torus(1.65 * r, 0.16, 20), [x, y - 1.2 * r, z - 0.3], [HALF + 0.3, 0, 0]); }); for (const k of [1, -1]) this.jets.push(['chest', new THREE.Vector3(k * x, y - 2.2 * r, z - 0.6)]); }
  lamps(x, y, z) { this.both(() => { this.A('chest', 'dark', cyl(0.8, 0.8, 1.1, 12), [x, y, z - 0.5], [HALF, 0, 0]); this.A('chest', 'lamp', cyl(0.54, 0.54, 0.25, 12), [x, y, z], [HALF, 0, 0]); }); this.lampAt = [x, y, z]; }
  neck() { this.A('neck', 'frame', cyl(1.9, 2.4, 4, 16), [0, 0.6, 0]); for (let i = 0; i < 3; i++) this.A('neck', 'rubber', torus(2.2, 0.32, 20), [0, -0.4 + i * 0.95, 0], [HALF, 0, 0]); }
  ram(a, pa, c, pc, r) { this.rams.push([a, pa, c, pc, r]); }
  done(extra = {}) {
    const { bones, mats, R } = this, info = this.b.bake(bones, mats), rams = this.rams.map(([a, pa, c, pc, r]) => { const sleeve = new THREE.Mesh(cyl(r * 1.55, r * 1.55, 1, 12), mats.rubber), rod = new THREE.Mesh(cyl(r, r, 1, 12), mats.steel); sleeve.castShadow = rod.castShadow = true; bones.root.add(sleeve, rod); return { a: bones[a], pa: new THREE.Vector3(...pa), b: bones[c], pb: new THREE.Vector3(...pc), sleeve, rod }; });
    return { bones, mats, rams, info, rig: R, jets: this.jets, lampAt: this.lampAt || [10, 14.5, 4.1], ...extra };
  }
}
