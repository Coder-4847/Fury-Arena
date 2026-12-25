// Taking limbs off, and putting them back. Machines are rigid, so the real parts fly. Kaiju are skinned: the lost
// limb is frozen in its current pose as a loose mesh while its bones shrink to a sealed stump.
import * as THREE from 'three';
import { ball, hose, plate } from '../mech/kit.js';

export const CUTS = { armL: ['armL'], armR: ['armR'], head: ['head'], tail: ['t1'], neckL: ['naL'], neckR: ['naR'], wingL: ['waL', 'wcL'], wingR: ['waR', 'wcR'], limbA: ['muL'], limbB: ['muR'], limbC: ['ouL'] };
const KNEE = { legL: ['shinL', 'flL'], legR: ['shinR', 'flR'] }, v = new THREE.Vector3(), under = (o, root) => { for (; o; o = o.parent) if (o === root) return true; return false; };
export const wires = [hose([[0, 0, 0], [0.6, -1.6, 0.8], [0.2, -4, 1.2]], 0.42), hose([[0.6, 0, -0.6], [1.8, -1, -1], [1.6, -3.4, -2]], 0.34), hose([[-0.6, 0, 0.2], [-1.6, -1.6, 0.4], [-1.2, -4.8, 0.2]], 0.38), plate([[-2.6, 0.8], [2.2, 1], [2.8, -0.8], [0.6, -1.4], [0.2, -0.4], [-1.4, -1.8]], 1.6, 0.2)];
/** Torn flesh: a lumpy cap, dark in the folds and wet blue on the ridges. */
export const torn = (() => { const g = new THREE.IcosahedronGeometry(1, 12), p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 9 + Math.sin(v.z * 7) * 2) * Math.cos(v.z * 11 + v.y * 5) * 0.5 + Math.sin(v.x * 23 + v.y * 17) * Math.sin(v.z * 21) * 0.35, k = Math.max(0, n + 0.25); v.multiplyScalar(0.92 + n * 0.17); p.setXYZ(i, v.x, v.y, v.z); col.push(0.012 + k * 0.03, 0.02 + k * 0.16, 0.06 + k * 0.62); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })();
export const meat = new THREE.MeshStandardMaterial({ color: '#fff', vertexColors: true, roughness: 0.22 }), bone = new THREE.MeshStandardMaterial({ color: '#b9b59c', roughness: 0.5 });

/** A frozen copy of the skin that follows `root` or its children, in the root's own space. */
function frozen(body, root) {
  const skin = body.skin, g = skin.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, own = skin.skeleton.bones.map((b) => under(b, root)), n = g.attributes.position.count, map = new Int32Array(n).fill(-1), pos = [], soft = [], idx = [], inv = root.matrixWorld.clone().invert(), weight = (i) => (own[si.getX(i)] ? sw.getX(i) : 0) + (own[si.getY(i)] ? sw.getY(i) : 0);
  let rim = 0, rims = 0; for (let i = 0; i < n; i++) { const w = weight(i); if (w < 0.35) continue; map[i] = pos.length / 3; v.fromBufferAttribute(g.attributes.position, i); skin.applyBoneTransform(i, v); v.applyMatrix4(skin.matrixWorld).applyMatrix4(inv); if (w < 0.8) { rim += v.length(); rims++; } pos.push(v.x, v.y, v.z); soft.push(g.attributes.soft.getX(i)); }
  for (let i = 0; i < g.index.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => map[g.index.getX(i + k)]); if (a >= 0 && b >= 0 && c >= 0) idx.push(a, b, c); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('soft', new THREE.Float32BufferAttribute(soft, 1)); o.setIndex(idx); o.computeVertexNormals(); o.computeBoundingSphere(); return { geometry: o, r: rims ? Math.min(9, rim / rims * 0.8) : 4 };
}
export const stumpOf = (body, key) => { const n = CUTS[key]?.[0] || KNEE[key]?.find((k) => body.bones[k]) || 'head'; return body.bones[n]; };

/** Removes a part. Returns where it came away, in world space. */
export function sever(body, part, fx, dir, power = 1) {
  const cuts = body.cuts ||= {}, rec = cuts[part.key] = { bones: [], meshes: [], extras: [], rams: [] }, at = new THREE.Vector3(); body.group.updateMatrixWorld(true); body.gone?.add(part.key);
  if (part.key === 'horns') { for (const [n, m] of [['head', 'horn'], body.data.id === 'silkgrave' ? ['jaw', 'horn'] : ['jaw', '-']]) { const q = body.bones[n].children.find((x) => x.name === `${n}|${m}`); if (q?.visible) { fx.shed(q, dir); rec.meshes.push(q); } } return body.bones.head.getWorldPosition(at); }
  if (KNEE[part.key]) { const s = part.key.at(-1), b = body.bones['shin' + s]; if (b && !body.skin) for (const m of ['armor', 'accent']) { const q = b.children.find((x) => x.name === `shin${s}|${m}`); if (q?.visible) { fx.shed(q, dir); rec.meshes.push(q); } } return stumpOf(body, part.key).getWorldPosition(at); }
  for (const n of CUTS[part.key] || []) {
    const b = body.bones[n]; if (!b) continue; b.getWorldPosition(at); const g = new THREE.Group(); b.matrixWorld.decompose(g.position, g.quaternion, g.scale); const inv = b.matrixWorld.clone().invert(), centre = new THREE.Vector3(); let count = 0, cap = 3.4;
    b.traverse((m) => { if (!m.isMesh || !m.visible || m.isSkinnedMesh) return; const c = new THREE.Mesh(m.geometry, m.material); c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(inv, m.matrixWorld); c.castShadow = true; g.add(c); m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); centre.add(v.copy(m.geometry.boundingSphere.center).applyMatrix4(c.matrix)); count++; });
    if (body.skin) { const f = frozen(body, b), c = new THREE.Mesh(f.geometry, body.mats.hide); c.castShadow = true; g.add(c); centre.add(f.geometry.boundingSphere.center); count++; cap = f.r; const end = new THREE.Mesh(torn, meat); end.scale.set(cap * 0.9, cap * 0.4, cap * 0.9); g.add(end); }
    // Turn it about its own middle, not the joint.
    centre.divideScalar(count || 1); const pivot = new THREE.Group(); pivot.quaternion.copy(g.quaternion); pivot.position.copy(v.copy(centre).applyMatrix4(b.matrixWorld)); g.position.copy(centre).negate(); g.quaternion.identity(); g.scale.set(1, 1, 1); pivot.add(g); fx.toss(pivot, dir, 5, power);
    // Whatever stays behind on the body.
    const stump = new THREE.Group(); stump.position.copy(b.position); if (body.skin) { const k = new THREE.Mesh(torn, meat), c = new THREE.Mesh(ball(cap * 0.36, 0, 10), bone); stump.add(k); k.scale.set(cap * 0.8, cap * 0.62, cap * 0.8); c.position.y = -cap * 0.55; stump.add(c); b.scale.setScalar(0.001); } else { wires.forEach((w, i) => { const m = new THREE.Mesh(w, i === 3 ? body.mats.frame : body.mats.rubber); m.scale.setScalar(part.key === 'head' ? 0.8 : 1.15); stump.add(m); }); if (part.key === 'head') stump.rotation.x = Math.PI; b.visible = false; } b.parent.add(stump); rec.extras.push(stump); rec.bones.push(b);
    for (const r of body.rams || []) if (!r.off && (under(r.a, b) || under(r.b, b))) { r.off = true; r.sleeve.visible = r.rod.visible = false; rec.rams.push(r); }
  }
  return at;
}
/** Undoes one cut. */
export function rejoin(body, key) {
  const rec = body.cuts?.[key]; if (!rec) return; for (const b of rec.bones) { b.visible = true; b.scale.setScalar(1); } for (const m of rec.meshes) m.visible = true; for (const e of rec.extras) e.removeFromParent(); for (const r of rec.rams) { r.off = false; r.sleeve.visible = r.rod.visible = true; } delete body.cuts[key]; body.gone?.delete(key);
}
export const rejoinAll = (body) => { for (const k of Object.keys(body.cuts || {})) rejoin(body, k); };
