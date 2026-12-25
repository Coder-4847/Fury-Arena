// HARROWMAW. A plough-jawed quadruped: a scoop of tines for a lower jaw, a back planted with rows of
// blades like a farm harrow, six small eyes under a split brow, and forelimbs built for digging.
import * as THREE from 'three';
import { Flesh, horn, hide, keratin } from './flesh.js';
import { Builder, plate, ball, torus } from '../mech/kit.js';
import { wetness } from '../mech/materials.js';

export const RIG = { hip: [0, 33, -17], fore: { up: 20, low: 19, foot: 5, home: [18, 22] }, hind: { up: 16, low: 14.5, foot: 4.5, home: [13, -20] } };
const ORDER = ['hips', 'spine1', 'spine2', 'chest', 'neck1', 'neck2', 'head', 'jaw', 't0', 't1', 't2', 't3', 't4', 't5', 't6', ...['L', 'R'].flatMap((s) => ['fu' + s, 'fl' + s, 'fp' + s, 'hu' + s, 'hl' + s, 'hp' + s])];

export function buildHarrowmaw() {
  const b = {}, W = {}, mk = (n, parent, x, y, z) => { const o = b[n] = new THREE.Bone(); o.name = n; const p = parent ? W[parent] : [0, 0, 0]; W[n] = [x, y, z]; o.position.set(x - p[0], y - p[1], z - p[2]); if (parent) b[parent].add(o); return o; };
  b.root = new THREE.Group(); W.root = [0, 0, 0];
  mk('hips', 'root', ...RIG.hip); mk('spine1', 'hips', 0, 37, -7); mk('spine2', 'spine1', 0, 41, 4); mk('chest', 'spine2', 0, 43, 14); mk('neck1', 'chest', 0, 44, 23); mk('neck2', 'neck1', 0, 43, 30); mk('head', 'neck2', 0, 42, 36); mk('jaw', 'head', 0, 37.5, 37);
  let y = 33, z = -25; for (let i = 0; i < 7; i++) { mk('t' + i, i ? 't' + (i - 1) : 'hips', 0, y, z); y -= 2.6 - i * 0.12; z -= 9.4; }
  for (const [s, k] of [['L', 1], ['R', -1]]) { mk('fu' + s, 'chest', k * 13, 42, 14); mk('fl' + s, 'fu' + s, k * 13, 22, 14); mk('fp' + s, 'fl' + s, k * 13, 3, 14); mk('hu' + s, 'hips', k * 9.5, 31, -17); mk('hl' + s, 'hu' + s, k * 9.5, 15, -17); mk('hp' + s, 'hl' + s, k * 9.5, 0.5, -17); }

  const mats = { hide: hide({ back: '#4a3b46', belly: '#a5835a', blood: '#1a7dff' }, wetness), horn: keratin('#c9b68e'), dark: keratin('#4b4038'), gum: new THREE.MeshStandardMaterial({ color: '#4c1b33', roughness: 0.28 }), eye: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc940').multiplyScalar(4) }), throat: new THREE.MeshBasicMaterial({ color: new THREE.Color('#1a7dff').multiplyScalar(0.5) }) };
  mats.eye.userData.noShadow = mats.throat.userData.noShadow = true;
  const f = new Flesh(ORDER), R = (bone, p, rx, ry, ridge = 0) => ({ bone, p, r: [rx, ry], ridge });
  // Trunk, neck and skull
  f.loft([R('hips', [0, 32, -29], 5, 5), R('hips', [0, 33.5, -23], 11, 10, 0.1), R('hips', [0, 34, -15], 13.5, 12.5, 0.14), R('spine1', [0, 37, -7], 13, 13, 0.16), R('spine2', [0, 40, 3], 15.5, 15.5, 0.2), R('chest', [0, 42, 13], 17.5, 17, 0.2), R('neck1', [0, 43.5, 22], 13.5, 13.5, 0.18), R('neck2', [0, 43.5, 29], 10.5, 10.5, 0.1), R('head', [0, 43.5, 35], 10.5, 8.6, 0.06), R('head', [0, 43, 42], 9.6, 6.4, 0.05), R('head', [0, 41.4, 49], 6.8, 4.2), R('head', [0, 40.2, 53.5], 3.2, 2.2)], { sub: 6, seg: 40, lump: 0.1 });
  const T = [8.6, 7.4, 6.2, 5.1, 4.1, 3.2, 2.3]; f.loft([R('hips', [0, 33, -19], 9, 9), ...T.map((r, i) => R('t' + i, W['t' + i], r, r * 1.06, 0.18)), R('t6', [0, W.t6[1] - 3, W.t6[2] - 10], 0.7, 0.7)], { sub: 5, seg: 24 });
  // Scoop jaw: wide, shallow and heavy at the lip
  f.loft([R('jaw', [0, 38, 33], 7, 4), R('jaw', [0, 35.4, 38], 10.6, 3.8), R('jaw', [0, 34, 45], 12.6, 3), R('jaw', [0, 34.6, 52], 11.4, 2.4), R('jaw', [0, 36, 56.5], 7.5, 1.4)], { sub: 5, seg: 30, lump: 0.06 });
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    f.loft([R('chest', [k * 8, 45, 12], 8, 9), R('fu' + s, [k * 13.4, 42, 13.6], 10.4, 10.8), R('fu' + s, [k * 14, 33, 13], 8.4, 9), R('fl' + s, [k * 13, 23, 13.6], 6.8, 7), R('fl' + s, [k * 13.3, 15, 14.4], 8.8, 9.2), R('fl' + s, [k * 13, 7.5, 14.2], 7.2, 7.4), R('fp' + s, [k * 13, 2, 14.6], 6.4, 6.6), R('fp' + s, [k * 13, -1.6, 15], 6.6, 7.4)], { up: [0, 0, 1], seg: 26 });
    f.loft([R('hips', [k * 6, 34, -17], 7.6, 9), R('hu' + s, [k * 10, 29, -16.4], 9, 11), R('hu' + s, [k * 10, 21, -15.8], 7.6, 9.4), R('hl' + s, [k * 9.5, 14, -16.6], 5.6, 6.4), R('hl' + s, [k * 9.5, 7, -17.6], 4.6, 5.4), R('hp' + s, [k * 9.5, 0.5, -17], 5, 5.4), R('hp' + s, [k * 9.5, -3.6, -15.6], 5.4, 7.2)], { up: [0, 0, 1], seg: 24 });
    for (let i = 0; i < 4; i++) { const x = k * 13 + (i - 1.5) * 3.7; f.loft([R('fp' + s, [x * 0.985, 0.2, 18], 2.3, 2.4), R('fp' + s, [x, -0.6, 23], 2.2, 2.2), R('fp' + s, [x * 1.01, -2.4, 27], 1.7, 1.6)], { sub: 3, seg: 12, lump: 0.05 }); }
    for (let i = 0; i < 3; i++) { const x = k * 9.5 + (i - 1) * 3.6; f.loft([R('hp' + s, [x, -2.2, -11.5], 2.1, 2), R('hp' + s, [x, -3, -7.4], 1.8, 1.6)], { sub: 3, seg: 12, lump: 0.05 }); }
  }
  b.root.updateMatrixWorld(true); const skin = f.build(mats.hide, b); b.root.add(skin);

  // Hard parts ride single bones
  const B = new Builder(14), add = (bone, mat, g, p, rot, sc) => B.add(bone, mat, g, [p[0] - W[bone][0], p[1] - W[bone][1], p[2] - W[bone][2]], rot, sc);
  const blade = (h, w) => plate([[-w, -1.5], [w, -1.5], [w * 0.9, h * 0.35], [w * 0.1, h], [-w * 0.35, h * 0.92], [-w * 0.55, h * 0.4]], 1.1, 0.3);
  for (const [bone, z, y, h] of [['hips', -20, 43, 9], ['hips', -12, 46.6, 12], ['spine1', -4, 50.6, 15], ['spine2', 5, 56, 18], ['chest', 14, 59, 17], ['neck1', 23, 56.6, 12], ['neck2', 30, 53, 7]]) for (const k of [-1, 0, 1]) add(bone, k ? 'dark' : 'horn', blade(h * (k ? 0.72 : 1), h * 0.25), [k * h * 0.42, y - Math.abs(k) * 2.2, z + Math.abs(k) * 3], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 7; i++) add('t' + i, i % 2 ? 'dark' : 'horn', blade(7.5 - i * 0.7, 2.2 - i * 0.18), [0, W['t' + i][1] + T[i] * 1.05, W['t' + i][2] - 2], [0, Math.PI / 2, 0]);
  for (const k of [-1, 0, 1]) add('t6', 'horn', horn(15 - Math.abs(k) * 3, 1.7, 0.5), [k * 1.4, W.t6[1] - 2, W.t6[2] - 6], [-1.75, 0, k * 0.5]);
  for (const k of [1, -1]) {
    B.side = k; const s = k > 0 ? 'L' : 'R', at = (bone, mat, g, p, r, sc) => B.add(bone, mat, g, [p[0] - Math.abs(W[bone][0]), p[1] - W[bone][1], p[2] - W[bone][2]], r, sc);
    // split brow, swept horns, three eyes a side
    at('head', 'dark', plate([[-7, -1], [6, -1.6], [8, 1.2], [2, 4.2], [-6, 3.6]], 4.4, 0.7), [5, 49.4, 38], [0.1, -Math.PI / 2 + 0.24, 0.3]); at('head', 'horn', horn(17, 2.7, 1.0), [8, 48.5, 33.5], [-0.95, 0.1, -0.75]); at('head', 'horn', horn(10, 1.9, 0.8), [9.6, 45, 36], [-0.7, 0.1, -1.25]);
    for (const [x, y, z, r] of [[7.1, 46.5, 43.6, 0.95], [8.5, 45.2, 40.4, 0.8], [5.7, 45.8, 47, 0.62]]) { at('head', 'dark', torus(r * 1.25, r * 0.5, 14), [x, y, z], [0, 0.95, 0]); at('head', 'eye', ball(r, 0, 12), [x + 0.1, y, z + 0.1], [0, 0, 0], [1, 0.72, 1]); }
    for (let i = 0; i < 6; i++) at('head', 'horn', horn(3.6 - (i % 2) * 1.1, 0.75, 0.3), [8.6 - i * 1.15, 39.6 + i * 0.05, 39.5 + i * 2.35], [Math.PI, 0, 0.12]);
    // jaw tines fan forward like a plough
    for (let i = 0; i < 4; i++) at('jaw', 'horn', horn(11.5 - i * 1.1, 1.75, -0.55), [2 + i * 3.1, 34.8 + i * 0.35, 54.5 - i * 1.9], [1.12, i * 0.2, 0], [1, 1, 1]); at('jaw', 'dark', plate([[-9, -2], [8, -2.6], [10, 0.6], [6, 2.8], [-8, 2.4]], 1.6, 0.5), [11.6, 35.6, 45.5], [0, -Math.PI / 2 + 0.12, 0]); at('jaw', 'gum', ball(5.4, 0, 16), [3.6, 36.6, 44], [0, 0, 0], [1, 0.26, 1.7]);
    // shoulder shields and elbow spurs
    at('fu' + s, 'dark', plate([[-9, -5], [-4, -9], [5, -8], [9, -1], [6, 8], [-3, 10], [-9, 5]], 2.6, 0.8), [23, 43, 13.5], [0, Math.PI / 2, 0.16]); at('fu' + s, 'horn', plate([[-5, -3], [4, -4], [6, 1], [2, 6], [-4, 5]], 1.6, 0.5), [24.6, 45, 13.5], [0, Math.PI / 2, 0.16]);
    for (let i = 0; i < 3; i++) at('fu' + s, 'horn', horn(9 - i * 1.6, 1.5, 0.6), [23.4, 51 - i * 4.4, 9 + i * 4], [-0.5, 0, -1.0]); at('fl' + s, 'horn', horn(10, 1.9, -0.4), [13.4, 21, 7.5], [-1.9, 0, 0]);
    at('fl' + s, 'dark', plate([[-4, -7], [4, -7], [5, 2], [2, 8], [-3, 7]], 2, 0.6), [21.2, 14, 14.5], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 4; i++) at('fp' + s, 'horn', horn(9.4, 1.5, -0.6), [13 + (i - 1.5) * 3.74, -2.2, 26.4], [1.62, 0, 0]); for (let i = 0; i < 3; i++) at('hp' + s, 'horn', horn(5.4, 1.15, -0.5), [9.5 + (i - 1) * 3.6, -3, -7], [1.6, 0, 0]);
  }
  B.side = 1; add('head', 'gum', ball(7, 0, 16), [0, 39.4, 43], [0, 0, 0], [0.95, 0.22, 1.4]); add('head', 'throat', ball(4, 0, 12), [0, 38.8, 36], [0, 0, 0], [1, 0.7, 0.6]);
  const info = B.bake(b, mats); info.tris += f.idx.length / 3; return { bones: b, mats, info, rig: RIG, skin };
}
