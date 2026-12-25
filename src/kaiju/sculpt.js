// Shared kaiju workshop: bones placed in world space, flesh lofted relative to them, hard parts riding single bones.
import * as THREE from 'three';
import { Flesh, horn, hide, keratin } from './flesh.js';
import { Builder, plate, ball, torus, lathe, hose, cyl, box } from '../mech/kit.js';
import { frame } from '../mech/forge.js';
import { wetness } from '../mech/materials.js';
export { horn, plate, ball, torus, lathe, hose, cyl, box };

/** Tapering tube through points, for tusks, tendrils and curled horns. */
export function tusk(pts, r, tip = 0.08, n = 22, seg = 9, rib = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, n, r, seg), p = g.attributes.position, m = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, m); const k = (1 - (1 - tip) * Math.pow(i / n, 1.4)) * (1 + (rib && i % 2 ? rib : 0)); for (let j = 0; j <= seg; j++) { const q = i * (seg + 1) + j; v.fromBufferAttribute(p, q).sub(m).multiplyScalar(k).add(m); p.setXYZ(q, v.x, v.y, v.z); } }
  const o = g.toNonIndexed(); o.computeVertexNormals(); o.setAttribute('wear', new THREE.Float32BufferAttribute(new Float32Array(o.attributes.position.count), 1)); return o;
}

export class Sculpt {
  /** c: back, belly, glow, vein, horn, dark, eye. K scales the whole animal. */
  constructor(c, K = 1) {
    this.K = K; this.b = {}; this.W = {}; this.order = []; this.queue = []; this.B = new Builder(14); this.side = 1; const lit = (col, k) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) }); m.userData.noShadow = true; return m; };
    this.mats = { hide: hide({ blood: '#1a7dff', ...c }, wetness), horn: keratin(c.horn || '#c9b68e'), dark: keratin(c.dark || '#4b4038'), gum: new THREE.MeshStandardMaterial({ color: c.gum || '#4c1b33', roughness: 0.28 }), eye: lit(c.eye || '#ffc940', 4), throat: lit(c.glow || '#1a7dff', 0.5), glow: lit(c.glow || '#1a7dff', 1.6) };
  }
  /** Translucent tissue: membranes, sacs, ice. */
  sheer(name, color, opacity = 0.6, rough = 0.3, glow = 0.12) { this.mats[name] = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: opacity > 0.75, emissive: color, emissiveIntensity: glow, clearcoat: 0.6 }); return name; }
  bone(n, parent, x, y, z) { const k = this.K, o = this.b[n] = new THREE.Bone(), p = this.W[parent] || [0, 0, 0]; o.name = n; this.W[n] = [x * k, y * k, z * k]; o.position.set(x * k - p[0], y * k - p[1], z * k - p[2]); this.b[parent].add(o); this.order.push(n); }
  /** Takes over a ready-made upright skeleton. */
  adopt(rig) { const K = this.K, r = { ankle: 6, thigh: 18, shin: 17, hipX: 6.8, stance: 9.5, upperArm: 14, foreArm: 14.5, waist: 5, belly: 5.5, neckY: 17, neckZ: 1.6, clavX: 9, clavY: 12.5, shoulder: 7.6, hand: 1, ...rig }; for (const k in r) if (k !== 'hunch' && k !== 'wide') r[k] *= K; const f = frame(r); this.b = f.bones; this.R = f.rig; f.bones.root.updateMatrixWorld(true); for (const n in f.bones) { const p = new THREE.Vector3().setFromMatrixPosition(f.bones[n].matrixWorld); this.W[n] = [p.x, p.y, p.z]; if (n !== 'root') this.order.push(n); } return this.R; }
  /** rows: [bone, x, y, z, radiusAcross, radiusDeep, ridge], measured from the bone. */
  flesh(rows, opts) { this.queue.push([rows.map(([bone, x, y, z, rx, ry, ridge = 0]) => ({ bone, x: x * this.side, y, z, r: [rx * this.K, ry * this.K], ridge })), opts]); }
  hard(bone, mat, geo, p = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) { this.B.side = this.side; this.B.add(bone, mat, geo, p.map((v) => v * this.K), rot, sc.map((v) => v * this.K)); }
  both(fn) { for (const [k, s] of [[1, 'L'], [-1, 'R']]) { this.side = k; fn(s, k); } this.side = 1; }
  eye(bone, x, y, z, r, turn = 0.9) { this.hard(bone, 'dark', torus(r * 1.25, r * 0.5, 14), [x, y, z], [0, turn, 0]); this.hard(bone, 'eye', ball(r, 0, 12), [x, y, z], [0, 0, 0], [1, 0.75, 1]); }
  done(rig, extra = {}) {
    const f = new Flesh(this.order), K = this.K; for (const [rows, opts] of this.queue) f.loft(rows.map((r) => ({ bone: r.bone, r: r.r, ridge: r.ridge, p: [this.W[r.bone][0] + r.x * K, this.W[r.bone][1] + r.y * K, this.W[r.bone][2] + r.z * K] })), opts);
    this.b.root.updateMatrixWorld(true); const skin = f.build(this.mats.hide, this.b); this.b.root.add(skin); const info = this.B.bake(this.b, this.mats); info.tris += f.idx.length / 3; return { bones: this.b, mats: this.mats, info, rig, skin, W: this.W, rams: [], jets: [], ...extra };
  }

  // ---- Upright anatomy -------------------------------------------------------------------------------------------------
  /** r = [shoulder, bicep, elbow, forearm, wrist] radii; claws = length. */
  arm(s, r, { claws = 7, hand = 1, flat = 1 } = {}) {
    const R = this.R, K = this.K, U = R.upperArm / K, F = R.foreArm / K, u = 'arm' + s, f = 'fore' + s, h = 'hand' + s, q = R.hand / K, up = [0, 0, -1];
    this.flesh([['chest', this.W['clav' + s][0] / K * this.side * 0.55, (this.W['clav' + s][1] - this.W.chest[1]) / K, 0, r[0] * 0.9, r[0]], [u, 0, 1, 0, r[0], r[0] * 1.05], [u, 0, -U * 0.42, 0, r[1], r[1] * 1.08], [u, 0, -U * 0.86, 0, r[2], r[2]], [f, 0, -F * 0.26, 0, r[3], r[3] * 1.1], [f, 0, -F * 0.62, 0, (r[3] + r[4]) / 2, (r[3] + r[4]) / 2 * 1.08], [f, 0, -F, 0, r[4], r[4] * 1.1], [h, 0, -3.4 * q, 0, r[4] * 0.7 * hand, 3.4 * q * hand], [h, 0, -5.2 * q, 0, 1.2 * q, 2.6 * q]], { up, seg: 24, sub: 4 });
    for (let i = 0; i < 3; i++) { this.flesh([[h, 0, -3.6 * q, (2 - i * 2) * q, 1.1 * q, 1.1 * q], [`f${i}a${s}`, 0, -0.6 * q, 0, 1.05 * q, 1.05 * q], [`f${i}b${s}`, 0, 0, 0, 0.95 * q, 0.95 * q], [`f${i}b${s}`, 0, -2.2 * q, 0, 0.7 * q, 0.7 * q]], { up, seg: 10, sub: 2, lump: 0.05 }); if (claws) this.hard(`f${i}b${s}`, 'horn', horn(claws, 0.85 * q, 0.5), [0, -1.6 * q, 0], [Math.PI, this.side > 0 ? Math.PI / 2 : Math.PI / 2, 0]); }
    this.flesh([[h, 0, -1.6 * q, 1.4 * q, 1.1 * q, 1.1 * q], ['tha' + s, 0, -0.4 * q, 0, 1.05 * q, 1.05 * q], ['thb' + s, 0, -1.4 * q, 0, 0.7 * q, 0.7 * q]], { up, seg: 10, sub: 2, lump: 0.05 }); if (claws) this.hard('thb' + s, 'horn', horn(claws * 0.8, 0.8 * q, 0.4), [0, -1 * q, 0], [Math.PI, Math.PI / 2, 0]);
  }
  /** r = [hip, thigh, knee, calf, ankle]. */
  leg(s, r, { claws = 5, foot = 1, toes = 3 } = {}) {
    const R = this.R, K = this.K, T = R.thigh / K, S = R.shin / K, A = R.ankle / K, t = 'thigh' + s, c = 'shin' + s, o = 'foot' + s, e = 'toe' + s, up = [0, 0, -1], w = r[4] * 1.35 * foot;
    this.flesh([['hips', this.W[t][0] / K * this.side * 0.5, 0, 0, r[0] * 0.8, r[0]], [t, 0, -1, 0, r[0], r[0] * 1.12], [t, 0, -T * 0.45, 0.6, r[1], r[1] * 1.15], [t, 0, -T * 0.92, 0.4, r[2], r[2] * 1.05], [c, 0, -S * 0.3, -0.8, r[3], r[3] * 1.12], [c, 0, -S * 0.75, -0.4, r[4], r[4]], [o, 0, 0, 0, r[4], r[4] * 1.1], [o, 0, -A * 0.6, 0.4, w, w * 1.1], [o, 0, -A * 0.98, 0.6, w * 1.05, w * 1.2]], { up, seg: 24, sub: 4 });
    for (let i = 0; i < toes; i++) { const x = (i - (toes - 1) / 2) * w * 0.72; this.flesh([[o, x * 0.7, -A * 0.62, w * 0.3, w * 0.42, A * 0.3], [e, x, 0.4, 1.2, w * 0.38, A * 0.27], [e, x * 1.1, -0.6, 4.4 * foot, w * 0.27, A * 0.18]], { seg: 12, sub: 3, lump: 0.05 }); if (claws) this.hard(e, 'horn', horn(claws, w * 0.24, -0.5), [x * 1.1, -0.6, 4 * foot], [1.65, 0, 0]); }
  }
  tail(n, r, len, y = -2, z = -4, droop = 0.2, spikes = null) {
    const h = this.W.hips, K = this.K; let Y = h[1] / K + y, Z = z; for (let i = 0; i < n; i++) { this.bone('t' + i, i ? 't' + (i - 1) : 'hips', 0, Y, Z); Z -= len; Y -= len * droop * (1 - i / n); } const rad = (i) => r * Math.pow(1 - i / n, 0.8) + 0.5;
    this.flesh([['hips', 0, 0, 0, r * 1.05, r * 1.05], ...Array.from({ length: n }, (_, i) => ['t' + i, 0, 0, 0, rad(i), rad(i) * 1.05, 0.15]), ['t' + (n - 1), 0, -len * 0.1, -len, 0.5, 0.5]], { sub: 4, seg: 20 }); if (spikes) for (let i = 0; i < n; i++) spikes(i, rad(i), 't' + i); return rad;
  }

  // ---- Four-legged anatomy ---------------------------------------------------------------------------------------------
  /** at: hips, spine1, spine2, chest, neck1, neck2, head, jaw in metres. */
  spine(at, tail = { n: 7, len: 9.4, drop: 2.6, z: -8, y: 0 }) {
    this.b.root = new THREE.Group(); let prev = 'root'; for (const n of ['hips', 'spine1', 'spine2', 'chest', 'neck1', 'neck2', 'head', 'jaw']) { this.bone(n, prev, ...at[n]); prev = n; } let y = at.hips[1] + tail.y, z = at.hips[2] + tail.z; for (let i = 0; i < 7; i++) { this.bone('t' + i, i ? 't' + (i - 1) : 'hips', 0, y, z); y -= tail.drop * (1 - i * 0.05); z -= tail.len; }
  }
  /** e = leg pair letter; hangs under `parent` at x, y, z. */
  limb(e, parent, x, y, z, up, low, foot, home) { this.both((s, k) => { this.bone(e + 'u' + s, parent, k * x, y, z); this.bone(e + 'l' + s, e + 'u' + s, k * x, y - up, z); this.bone(e + 'p' + s, e + 'l' + s, k * x, y - up - low, z); }); return { up, low, foot, home }; }
  /** r = [root, upper, knee, shin, wrist, paw]. */
  paw(e, s, r, L, { toes = 4, claws = 8, reach = 1, hip = 6 } = {}) {
    const up = [0, 0, 1], u = e + 'u' + s, l = e + 'l' + s, p = e + 'p' + s, f = L.foot; this.flesh([[e === 'f' ? 'chest' : 'hips', hip, e === 'f' ? 1 : 0, 0, r[0] * 0.8, r[0] * 0.9], [u, 0.4, 0, 0, r[0], r[0] * 1.08], [u, 0.6, -L.up * 0.46, -0.6, r[1], r[1] * 1.12], [l, 0, 0.6, 0, r[2], r[2] * 1.05], [l, 0.2, -L.low * 0.36, 0.3, r[3], r[3] * 1.08], [l, 0, -L.low * 0.78, 0, r[4], r[4] * 1.05], [p, 0, 0, 0.4, r[4], r[4] * 1.1], [p, 0, -f * 0.9, 1.2, r[5], r[5] * 1.15]], { up, seg: 24, sub: 4 });
    for (let i = 0; i < toes; i++) { const x = (i - (toes - 1) / 2) * r[5] * 0.58; this.flesh([[p, x * 0.9, -f * 0.45, r[5] * 0.6, r[5] * 0.36, f * 0.42], [p, x, -f * 0.6, r[5] * 1.3 * reach, r[5] * 0.3, f * 0.34], [p, x * 1.05, -f * 0.75, r[5] * 1.85 * reach, r[5] * 0.22, f * 0.24]], { sub: 3, seg: 12, lump: 0.05 }); if (claws) this.hard(p, 'horn', horn(claws, r[5] * 0.21, -0.55), [x * 1.05, -f * 0.7, r[5] * 1.75 * reach], [1.62, 0, 0]); }
  }
  tailflesh(r, spikes) { const rad = (i) => r * Math.pow(1 - i / 7.4, 0.85); this.flesh([['hips', 0, 0, -2, r * 1.06, r * 1.06], ...Array.from({ length: 7 }, (_, i) => ['t' + i, 0, 0, 0, rad(i), rad(i) * 1.06, 0.15]), ['t6', 0, -2, -9, 0.6, 0.6]], { sub: 5, seg: 22 }); if (spikes) for (let i = 0; i < 7; i++) spikes(i, rad(i), 't' + i); }
}
