// MERIDIAN VOW. Medium frame, 78 m. Signature shapes: the graduated meridian arch standing behind
// the head, the sundial-blade face, the shuttered chest slit, and one oversized gravity gauntlet.
import * as THREE from 'three';
import { Builder, plate, box, cyl, torus, ball, lathe, hose } from './kit.js';
import { mechMaterials } from './materials.js';

const PI = Math.PI, HALF = PI / 2;
export const RIG = { hipY: 41, ankle: 6, thigh: 18, shin: 17, hipX: 6.8, stance: 9.5, upperArm: 14, foreArm: 14.5 };

/** Bone hierarchy. Each bone is its own group, so later phases can detach a limb as one unit. */
function skeleton() {
  const b = {}, mk = (n, parent, x, y, z) => { const o = b[n] = new THREE.Group(); o.name = n; o.position.set(x, y, z); if (parent) b[parent].add(o); return o; };
  mk('root', null, 0, 0, 0); mk('hips', 'root', 0, RIG.hipY, 0); mk('spine', 'hips', 0, 5, 0); mk('chest', 'spine', 0, 5.5, 0); mk('neck', 'chest', 0, 17, 1.6); mk('head', 'neck', 0, 2, 0);
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    mk('clav' + s, 'chest', k * 9, 12.5, 0); mk('arm' + s, 'clav' + s, k * 7.6, 0, 0); mk('fore' + s, 'arm' + s, 0, -RIG.upperArm, 0); mk('hand' + s, 'fore' + s, 0, -RIG.foreArm, 0);
    for (let f = 0; f < 3; f++) { mk(`f${f}a${s}`, 'hand' + s, k * 0.3, -4.6, 2 - f * 2); mk(`f${f}b${s}`, `f${f}a${s}`, 0, -2.5, 0); }
    mk('tha' + s, 'hand' + s, -k * 0.4, -1.6, 2.9); mk('thb' + s, 'tha' + s, 0, -2.4, 0);
    mk('thigh' + s, 'hips', k * RIG.hipX, -1, 0); mk('shin' + s, 'thigh' + s, 0, -RIG.thigh, 0); mk('foot' + s, 'shin' + s, 0, -RIG.shin, 0); mk('toe' + s, 'foot' + s, 0, -3.9, 5.2);
  }
  return b;
}

export function buildMeridian(palette = {}) {
  const pal = { armor: '#d9d2c0', accent: '#b0532a', dark: '#29343b', core: '#ffb347', eye: '#ffd890', ring: '#8d7bff', ...palette };
  const bones = skeleton(), mats = mechMaterials(pal), b = new Builder(15), A = (...a) => b.add(...a);
  const bolts = (bone, list, r = 0.28) => list.forEach(([x, y, z, rx = HALF, rz = 0]) => A(bone, 'steel', cyl(r, r, 0.3, 6), [x, y, z], [rx, 0, rz]));

  // ---- Pelvis and waist
  A('hips', 'frame', box(12, 5.4, 7.6, 0.5), [0, 0, 0]); A('hips', 'dark', cyl(3.4, 3.4, 15.4, 24), [0, -1, 0], [0, 0, HALF]);
  A('hips', 'armor', plate([[-4.2, 3], [4.2, 3], [3.4, -2.4], [1.5, -6.4], [-1.5, -6.4], [-3.4, -2.4]], 1.8, 0.35), [0, 0, 4.7], [-0.1, 0, 0]);
  A('hips', 'accent', plate([[-1.5, 2.2], [1.5, 2.2], [1, -4.4], [-1, -4.4]], 0.9, 0.2), [0, -0.3, 5.7], [-0.1, 0, 0]);
  A('hips', 'armor', plate([[-4.8, 2.8], [4.8, 2.8], [3.6, -4.8], [-3.6, -4.8]], 1.6, 0.35), [0, 0, -4.8], [0.14, 0, 0]);
  for (let i = 0; i < 3; i++) A('hips', 'dark', box(5.4, 0.5, 0.6, 0.1), [0, 1.2 - i * 1.4, -5.8], [0.14, 0, 0]);
  A('spine', 'frame', cyl(3.6, 4.2, 7, 18), [0, 1.4, -0.4]); for (let i = 0; i < 5; i++) A('spine', 'rubber', torus(4.25, 0.42, 26), [0, -1.4 + i * 1.35, -0.4], [HALF, 0, 0]);
  A('spine', 'armor', plate([[-3.4, 2.6], [3.4, 2.6], [2.7, -2.6], [-2.7, -2.6]], 1.5, 0.3), [0, 1.4, 3.9], [0.06, 0, 0]); A('spine', 'dark', box(2.6, 1.1, 0.8, 0.15), [0, 2.1, 4.8]); A('spine', 'dark', box(2.2, 1.1, 0.8, 0.15), [0, 0.5, 4.8]);

  // ---- Chest: a broad keel over a deep frame, split by the shuttered "noon" slit
  A('chest', 'frame', box(15, 14, 9, 0.8, { tx: 1.15 }), [0, 7.6, -0.6]); A('chest', 'dark', box(9, 5, 7.4, 0.5, { tx: 1.45 }), [0, 1.8, 0.2]);
  A('chest', 'core', box(1.7, 9.6, 0.5, 0.05), [0, 8.6, 5.1]); A('chest', 'dark', box(3.6, 11.4, 1.2, 0.2), [0, 8.5, 4.5]);
  for (let i = 0; i < 7; i++) A('chest', 'steel', box(3.1, 0.32, 1.1, 0.08), [0, 4.6 + i * 1.32, 5.55], [0.5, 0, 0]);
  A('chest', 'accent', plate([[-2.2, 0.4], [2.2, 0.4], [1.2, -2.8], [-1.2, -2.8]], 1.6, 0.25), [0, 2.9, 5.4], [0.2, 0, 0]);
  // Spine column, exhaust stacks and the reactor drum
  A('chest', 'dark', cyl(3.7, 3.7, 9, 24), [0, 8, -6.4]); A('chest', 'accent', torus(3.75, 0.4, 26), [0, 10.8, -6.4], [HALF, 0, 0]); A('chest', 'accent', torus(3.75, 0.4, 26), [0, 5.2, -6.4], [HALF, 0, 0]);
  A('chest', 'ring', torus(3.78, 0.16, 30), [0, 8, -6.4], [HALF, 0, 0]);
  // Meridian arch: segmented, graduated like an instrument, with glowing inner scale
  const R = 15.6, C = [0, 17.4, -7.2];
  for (let i = 0; i <= 12; i++) {
    const t = -0.32 + (PI + 0.64) * i / 12, c = Math.cos(t), s = Math.sin(t), big = i % 3 === 0;
    A('chest', big ? 'accent' : 'armor', box(4.1, big ? 2.7 : 2, big ? 2.5 : 1.9, 0.26), [C[0] + c * R, C[1] + s * R, C[2]], [0, 0, t + HALF]);
    A('chest', 'dark', box(0.3, big ? 2.2 : 1.2, 0.5, 0.06), [c * (R + 1.7), C[1] + s * (R + 1.7), C[2]], [0, 0, t + HALF]);
  }
  A('chest', 'frame', torus(R, 0.8, 60, PI + 0.64), C, [0, 0, -0.32]); A('chest', 'ring', torus(R - 1.35, 0.17, 70, PI + 0.5, 6), C, [0, 0, -0.25]);
  for (const s of [1, -1]) {
    b.side = s;
    // pectoral slabs: layered, raked back, with a cut-in intake
    A('chest', 'armor', plate([[1.9, 14.6], [9.8, 15.2], [11.6, 11], [9.4, 5.2], [4.6, 2.4], [1.9, 4.6]], 3, 0.5), [0, 0, 4.9], [-0.05, 0.2, 0]);
    A('chest', 'armor', plate([[2.8, 13.4], [8.6, 13.8], [9.8, 11], [8.2, 8.6], [2.8, 9.4]], 1.1, 0.3), [0, 0, 6.8], [-0.05, 0.2, 0]);
    A('chest', 'accent', plate([[2.8, 8.7], [7.9, 7.9], [6.8, 5.5], [4.4, 4.1], [2.8, 5.2]], 0.8, 0.2), [0, 0, 6.6], [-0.05, 0.2, 0]);
    for (let i = 0; i < 4; i++) A('chest', 'dark', box(3.8, 0.42, 0.7, 0.08), [6.1, 10.2 + i * 0.85, 6.4], [0.5, 0.2, 0.04]);
    bolts('chest', [[3.4, 13, 7.1], [8.5, 13.1, 6], [3.3, 9.9, 7.1]]);
    A('chest', 'armor', plate([[-4, 5], [4, 5], [3, -5], [-2, -5]], 1.3, 0.3), [9.1, 6.4, -0.6], [0, HALF, -0.18]); for (let i = 0; i < 4; i++) A('chest', 'dark', box(0.5, 0.6, 4.6, 0.1), [9.9 - i * 0.24, 8.6 - i * 1.5, -0.6]);
    A('chest', 'armor', box(6.6, 2.2, 7.6, 0.4, { tx: 0.8 }), [6, 15.3, -0.8], [0, 0, -0.13]); A('chest', 'dark', cyl(0.85, 1.05, 5.4, 14), [5.6, 15.4, -6.6], [-0.5, 0, -0.15]); A('chest', 'rubber', cyl(0.62, 0.62, 0.5, 14), [5.95, 17.7, -7.85], [-0.5, 0, -0.15]);
    // jump jets
    A('chest', 'dark', box(4.4, 7.4, 4, 0.5, { tx: 0.8 }), [6.2, 6.8, -6.6], [0.14, 0, 0.06]); A('chest', 'armor', plate([[-2.1, 3.6], [1.9, 3.6], [2.4, -2.6], [-1.8, -3.4]], 0.9, 0.22), [6.2, 7, -8.9], [0.14, PI, 0]);
    A('chest', 'frame', lathe([[1.1, 1.6], [1.55, 0.6], [1.25, -0.2], [2.05, -2.2], [1.85, -2.2], [1.05, -0.1]], 22), [6.3, 2, -7.5], [0.3, 0, 0]);
    A('chest', 'rubber', hose([[2.4, 11, -7.6], [4.6, 13.4, -7.4], [7.4, 12.6, -4.6], [9, 12, -1]], 0.42)); A('chest', 'rubber', hose([[2, 5.4, -7.4], [4, 3.2, -6.4], [6.6, 2.8, -3], [6.2, 1, 1.6]], 0.36));
    A('chest', 'lamp', cyl(0.5, 0.5, 0.25, 12), [10, 14.5, 4.1], [HALF, 0, 0]); A('chest', 'dark', cyl(0.75, 0.75, 1, 12), [10, 14.5, 3.6], [HALF, 0, 0]);
    // hip skirts
    A('hips', 'armor', plate([[-3.6, 2.6], [3.8, 2.6], [3.2, -5.2], [0.2, -7], [-2.8, -4.6]], 1.3, 0.3), [8.4, -0.4, 0], [0, HALF, 0.2]); A('hips', 'accent', plate([[-2.2, 0.6], [2.2, 0.6], [1.7, -1.1], [-1.7, -1.1]], 0.6, 0.12), [9.6, -3.6, 0], [0, HALF, 0.2]);

    // ---- Shoulder: collar gimbal and a stacked pauldron
    const S = s > 0 ? 'L' : 'R';
    A('clav' + S, 'frame', cyl(2.4, 2.4, 8, 20), [3.4, 0, 0], [0, 0, HALF]); A('clav' + S, 'steel', torus(2.6, 0.35, 24), [1.4, 0, 0], [0, HALF, 0]);
    A('arm' + S, 'frame', ball(3.5), [0, 0, 0]); A('arm' + S, 'dark', cyl(3.1, 3.1, 6.4, 24), [0, 0, 0], [HALF, 0, 0]); for (const z of [3.3, -3.3]) { A('arm' + S, 'steel', cyl(1.6, 1.6, 0.4, 20), [0, 0, z], [HALF, 0, 0]); }
    A('clav' + S, 'armor', plate([[-4.8, -2.6], [-4.4, 2.4], [-1.6, 4.4], [2.6, 3.8], [5.2, 0.6], [5.6, -4.6], [3.8, -5]], 9.4, 0.7), [7.6, 1.8, 0]);
    A('clav' + S, 'accent', plate([[-2.8, 3.9], [2.7, 3.2], [5, 0.2], [5.4, -3.2], [6.2, -3.2], [6, 0.8], [3.2, 4.4], [-2.6, 5.1]], 6.2, 0.25), [7.6, 1.9, 0]);
    for (const z of [4.9, -4.9]) A('clav' + S, 'armor', plate([[-3, -2], [-2.8, 1.6], [-0.8, 3], [2, 2.6], [3.6, 0], [3.8, -3.4]], 0.9, 0.22), [7.6, 1.6, z]);
    for (let i = 0; i < 3; i++) A('clav' + S, 'dark', box(0.6, 0.55, 5, 0.1), [13.1, 0.6 - i * 1.15, 0]);
    bolts('clav' + S, [[5.6, 2, 5.5], [9.6, 1, 5.5], [9.6, 1, -5.5], [5.6, 2, -5.5]], 0.36);

    // ---- Upper arm
    const u = 'arm' + S, L = RIG.upperArm;
    A(u, 'frame', cyl(2.1, 1.9, L - 2, 18), [0, -L / 2, 0]); A(u, 'armor', box(4.8, 6.6, 5.4, 0.45, { tx: 1.12, tz: 1.1 }), [0.35, -6.4, 0]); A(u, 'accent', box(1, 4.4, 3.4, 0.2), [2.95, -6.4, 0]);
    A(u, 'dark', box(3.6, 1, 6, 0.18), [0.2, -10.3, 0]); A(u, 'rubber', hose([[-1.9, -2.6, -2], [-2.8, -6, -2.8], [-2.2, -11, -2.2], [-1.6, -13.4, -1.6]], 0.36));
    A(u, 'dark', cyl(2.3, 2.3, 5.8, 22), [0, -L, 0], [0, 0, HALF]); A(u, 'steel', cyl(1.15, 1.15, 6.5, 16), [0, -L, 0], [0, 0, HALF]); A(u, 'accent', torus(1.75, 0.24, 22), [3, -L, 0], [0, HALF, 0]);

    // ---- Forearm. Left carries the gravity gauntlet; right is a braced striking arm.
    const f = 'fore' + S, F = RIG.foreArm;
    A(f, 'frame', cyl(1.9, 1.6, F - 1, 18), [0, -F / 2, 0]);
    if (s > 0) {
      A(f, 'dark', cyl(3.5, 3.1, 9.4, 12), [0, -7.4, 0]);
      for (let i = 0; i < 3; i++) { A(f, 'armor', torus(4.35, 0.75, 32, PI * 2, 6), [0, -4 - i * 3.3, 0], [HALF, 0, 0]); A(f, 'ring', torus(3.85, 0.26, 32), [0, -5.65 - i * 3.3, 0], [HALF, 0, 0]); }
      for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2; A(f, i % 2 ? 'accent' : 'armor', box(2, 10.4, 1.1, 0.25, { tx: 0.75 }), [Math.sin(t) * 4.75, -7.2, Math.cos(t) * 4.75], [0, t, 0]); }
      A(f, 'frame', torus(3.3, 0.6, 28), [0, -12.6, 0], [HALF, 0, 0]);
    } else {
      A(f, 'armor', box(5.8, 11, 6.2, 0.55, { tx: 0.86, tz: 0.88 }), [0.4, -7.2, 0]); A(f, 'armor', plate([[-2.4, 6.4], [2.2, 5.2], [2.9, -5.2], [0, -7.2], [-2.7, -5.2]], 1.3, 0.3), [3.7, -6.8, 0], [0, HALF, -0.05]);
      A(f, 'accent', plate([[-1.2, 4.4], [1.1, 3.8], [1.5, -3.8], [0, -5], [-1.4, -3.8]], 0.7, 0.18), [4.6, -6.8, 0], [0, HALF, -0.05]);
      for (const z of [1.9, -1.9]) { A(f, 'steel', cyl(0.5, 0.5, 9, 12), [-2.9, -7, z]); A(f, 'dark', cyl(0.8, 0.8, 4.4, 12), [-2.9, -4.7, z]); }
      for (let i = 0; i < 4; i++) A(f, 'dark', box(3.2, 0.5, 0.6, 0.1), [0.4, -4.4 - i * 1.3, 3.15]);
      A(f, 'dark', box(4.7, 1.2, 5.2, 0.2), [0.2, -13.1, 0]);
    }
    A(f, 'rubber', hose([[-1.8, -1, -1.6], [-2.9, -3, -2.9], [-2.8, -9, -3], [-1.4, -13.2, -1.6]], 0.3));

    // ---- Hand: knuckle guard, three jointed fingers and a thumb
    const h = 'hand' + S;
    A(h, 'frame', cyl(1.5, 1.7, 1.8, 16), [0, -0.4, 0]); A(h, 'dark', box(2.7, 4.4, 6, 0.4), [0, -2.7, 0]); A(h, 'armor', box(1, 3.9, 5.7, 0.3), [1.6, -2.6, 0], [0, 0, 0.05]); A(h, 'accent', box(1.3, 1.1, 6, 0.22), [1.65, -4.6, 0]);
    for (let i = 0; i < 3; i++) {
      A(`f${i}a${S}`, 'steel', cyl(0.75, 0.75, 1.7, 14), [0, 0, 0], [HALF, 0, 0]); A(`f${i}a${S}`, 'frame', box(1.4, 2.4, 1.45, 0.2), [0, -1.2, 0]); A(`f${i}a${S}`, 'armor', box(0.6, 1.9, 1.5, 0.15), [0.75, -1.2, 0]);
      A(`f${i}b${S}`, 'steel', cyl(0.62, 0.62, 1.55, 14), [0, 0, 0], [HALF, 0, 0]); A(`f${i}b${S}`, 'dark', box(1.25, 2.5, 1.35, 0.25, { tx: 1.25 }), [0, -1.2, 0]);
    }
    A('tha' + S, 'steel', ball(0.95), [0, 0, 0]); A('tha' + S, 'frame', box(1.5, 2.4, 1.5, 0.2), [0, -1.2, 0]); A('thb' + S, 'dark', box(1.4, 2.4, 1.4, 0.28, { tx: 1.2 }), [0, -1.1, 0]);

    // ---- Thigh
    const t = 'thigh' + S;
    A(t, 'dark', ball(3.5), [0, 0, 0]); A(t, 'frame', cyl(2.6, 2.3, 16, 18), [0, -9, 0]);
    A(t, 'armor', plate([[-3.3, -2.4], [3.5, -2.2], [4, -7], [2.9, -13.8], [-2.5, -13.8], [-3.6, -7]], 3, 0.5), [0.2, 0, 2.5], [0.03, 0, 0]);
    A(t, 'accent', plate([[-1.5, -4], [1.8, -4], [1.6, -10.8], [0, -12.4], [-1.4, -10.8]], 0.8, 0.2), [0.2, 0, 4.3], [0.03, 0, 0]);
    A(t, 'armor', box(1.7, 10, 6, 0.38, { tx: 1.1 }), [3.6, -8.2, 0]); A(t, 'dark', box(5, 9.4, 1.6, 0.35), [0.2, -8.6, -3]); for (let i = 0; i < 4; i++) A(t, 'frame', box(3.4, 0.5, 0.7, 0.1), [0.2, -5.8 - i * 1.6, -4]);
    bolts(t, [[-2.1, -3.6, 4.1], [2.6, -3.5, 4.1], [2.1, -12.6, 4.4], [-1.7, -12.6, 4.4]]);
    A(t, 'dark', cyl(2.7, 2.7, 7, 24), [0, -18, 0], [0, 0, HALF]); for (const x of [3.7, -3.7]) { A(t, 'armor', cyl(2.2, 2.2, 0.8, 24), [x, -18, 0], [0, 0, HALF]); A(t, 'steel', cyl(1, 1, 1.2, 6), [x, -18, 0], [0, 0, HALF]); }

    // ---- Shin: heavy greave, calf block with vents
    const c = 'shin' + S;
    A(c, 'frame', cyl(2.2, 1.9, 15, 18), [0, -8, 0]); A(c, 'armor', plate([[-2.7, 3], [2.7, 3], [3.3, 0], [1.9, -3.2], [-1.9, -3.2], [-3.3, 0]], 1.8, 0.4), [0, 0.2, 3.4], [-0.06, 0, 0]); A(c, 'accent', plate([[-1.3, 1.7], [1.3, 1.7], [1.2, -1.5], [-1.2, -1.5]], 0.7, 0.16), [0, 0.4, 4.5], [-0.06, 0, 0]);
    A(c, 'armor', plate([[-3.1, -3], [3.1, -3], [4, -7], [3.4, -14.6], [-3.4, -14.6], [-4, -7]], 3.2, 0.55), [0, 0, 2.3], [-0.04, 0, 0]); A(c, 'armor', plate([[-1, -3.8], [1, -3.8], [1.5, -13.8], [-1.5, -13.8]], 1.3, 0.35), [0, 0, 4.2], [-0.04, 0, 0]);
    for (const x of [2.5, -2.5]) for (let i = 0; i < 3; i++) A(c, 'dark', box(1.1, 0.5, 0.5, 0.08), [x, -10.4 - i * 1.1, 4.25]);
    A(c, 'dark', box(6.2, 9, 4, 0.6, { tx: 1.1 }), [0, -6.6, -2.2]); A(c, 'armor', box(4.2, 7.4, 1.4, 0.35, { tx: 1.1 }), [0, -6.4, -4.4]); A(c, 'accent', box(4.6, 0.9, 1.6, 0.15), [0, -10.6, -4.3]);
    A(c, 'dark', cyl(1.9, 1.9, 6, 20), [0, -17, 0], [0, 0, HALF]); A(c, 'steel', cyl(1, 1, 6.7, 6), [0, -17, 0], [0, 0, HALF]);

    // ---- Foot: arched, split toe, heel spur
    const o = 'foot' + S;
    A(o, 'frame', box(5, 3.4, 6, 0.5, { tz: 0.75 }), [0, -2, 0.4]); A(o, 'armor', box(7.4, 3, 8, 0.6, { tx: 0.66, tz: 0.58, sz: -0.9 }), [0, -3.2, 1.5]); A(o, 'dark', box(7.8, 1.3, 9.4, 0.3), [0, -5.35, 0.4]);
    A(o, 'armor', box(5.4, 3.4, 3.6, 0.5, { tz: 0.6 }), [0, -3.8, -4.3]); A(o, 'accent', box(7.6, 0.6, 2, 0.14), [0, -1.8, 3.2], [0.5, 0, 0]);
    for (const x of [2, -2]) { A('toe' + S, 'armor', box(3.6, 2.3, 5.4, 0.45, { tz: 0.55, sz: -1 }), [x, -0.6, 2.4]); A('toe' + S, 'dark', box(3.8, 0.8, 5.8, 0.2), [x, -1.7, 2.4]); } A('toe' + S, 'steel', cyl(0.8, 0.8, 7.2, 14), [0, -0.7, 0], [0, 0, HALF]);
    b.side = 1;
  }

  // ---- Neck and head: narrow cowl split by a sundial blade, one stacked eye each side
  A('neck', 'frame', cyl(1.9, 2.4, 4, 16), [0, 0.6, 0]); for (let i = 0; i < 3; i++) A('neck', 'rubber', torus(2.2, 0.32, 20), [0, -0.4 + i * 0.95, 0], [HALF, 0, 0]);
  A('head', 'dark', box(4.4, 5.4, 5.2, 0.6, { tx: 0.85, tz: 0.9 }), [0, 2.6, 0]); A('head', 'armor', box(5.2, 2.2, 6, 0.5, { tx: 0.62, tz: 0.7, sz: -0.5 }), [0, 5.7, -0.1]);
  A('head', 'accent', plate([[-3.4, 0], [3.6, 0.6], [3.1, 1.9], [-1, 5.2], [-3.8, 4.4], [-4.1, 1.4]], 0.8, 0.22), [0, 5.7, 0.4], [0, -HALF, 0]);         // the gnomon
  A('head', 'armor', plate([[-0.95, 1.5], [0.95, 1.5], [0.75, -2], [0, -2.9], [-0.75, -2]], 1.1, 0.24), [0, 3, 3.1], [0.06, 0, 0]); A('head', 'dark', box(2.6, 1.1, 1.4, 0.25), [0, 0.3, 2.6]);
  for (const s of [1, -1]) {
    b.side = s;
    A('head', 'eye', box(1.35, 0.42, 0.3, 0.06), [1.65, 3.75, 2.85], [0, 0.16, 0.13]); A('head', 'eye', box(0.75, 0.24, 0.3, 0.05), [1.55, 2.95, 2.88], [0, 0.16, 0.13]);
    A('head', 'armor', plate([[-2.5, 2.6], [1.7, 2.4], [2.9, 0.3], [2, -2.9], [0.4, -3.4], [-1.9, -1.2]], 0.9, 0.24), [2.5, 2.6, 0.2], [0, -HALF, 0.05]);
    A('head', 'dark', cyl(0.95, 0.95, 0.7, 18), [3, 3.4, -0.5], [0, 0, HALF]); A('head', 'steel', cyl(0.12, 0.2, 4.6, 6), [3.1, 5.8, -1.6], [-0.35, 0, -0.1]);
    A('head', 'armor', plate([[0, 0.9], [2.4, 1.3], [2.6, 0.7], [0.2, 0]], 0.9, 0.12), [0.2, 4.1, 3], [0, 0.16, 0]);
  }
  b.side = 1;

  const info = b.bake(bones, mats);
  // Legs carry the visual weight: broaden them without touching joint positions.
  for (const [n, k] of [['thigh', 1.24], ['shin', 1.26], ['foot', 1.2], ['toe', 1.2]]) for (const s of ['L', 'R']) bones[n + s].children.forEach((m) => { if (m.isMesh) m.scale.set(k, 1, k * 0.97); });
  // Live hydraulics: each ram spans two bones and is re-aimed every frame.
  const rams = [], ram = (a, pa, c, pc, r) => {
    const sleeve = new THREE.Mesh(cyl(r * 1.55, r * 1.55, 1, 12), mats.rubber), rod = new THREE.Mesh(cyl(r, r, 1, 12), mats.steel);
    sleeve.castShadow = rod.castShadow = true; bones.root.add(sleeve, rod); rams.push({ a: bones[a], pa: new THREE.Vector3(...pa), b: bones[c], pb: new THREE.Vector3(...pc), sleeve, rod });
  };
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    for (const x of [1.9, -1.9]) { ram('thigh' + s, [x, -8, -3.3], 'shin' + s, [x, -5, -3.9], 0.42); ram('shin' + s, [x, -10, -2.8], 'foot' + s, [x, -2.4, -3.8], 0.38); }
    ram('arm' + s, [-k * 1.5, -4.4, 2.6], 'fore' + s, [-k * 1.5, -4, 2.2], 0.4); ram('hips', [k * 4, 1, 3.4], 'chest', [k * 4.6, 2.4, 3.6], 0.45); ram('hips', [k * 4, 1, -3.6], 'chest', [k * 4.6, 2.4, -3.4], 0.45);
    ram('chest', [k * 3.2, 15.6, -2.8], 'head', [k * 1.3, 0.6, -2.2], 0.28);
  }
  return { bones, mats, rams, info, rig: RIG, jets: [['chest', new THREE.Vector3(6.3, -0.2, -8.1)], ['chest', new THREE.Vector3(-6.3, -0.2, -8.1)]] };
}
