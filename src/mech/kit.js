// Geometry kit for hard-surface machines. Plates are real chamfered solids: the bevel faces
// carry a `wear` value so the paint shader can rub them down to bare metal.
import * as THREE from 'three';

function finish(pos, wear) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('wear', new THREE.Float32BufferAttribute(wear, 1));
  g.computeVertexNormals();
  return g;
}

/** Cuts every polygon corner so vertical edges catch light too. Returns points plus which edges are cuts. */
function cutCorners(pts, c) {
  if (!c) return { pts, cut: pts.map(() => 0) };
  const out = [], cut = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ca = Math.min(c, la * 0.4) / la, cb = Math.min(c, lb * 0.4) / lb;
    out.push([p[0] + (a[0] - p[0]) * ca, p[1] + (a[1] - p[1]) * ca], [p[0] + (b[0] - p[0]) * cb, p[1] + (b[1] - p[1]) * cb]);
    cut.push(1, 0);
  });
  return { pts: out, cut };
}

/** Extruded polygon (XY outline, depth along Z, centred) with chamfered faces and corners. */
export function plate(points, depth, bevel = 0.18) {
  let src = points.map((p) => [...p]);
  if (THREE.ShapeUtils.area(src.map(([x, y]) => ({ x, y }))) < 0) src.reverse();
  const { pts, cut } = cutCorners(src, bevel), n = pts.length, h = depth / 2, b = Math.min(bevel, h * 0.8);
  const inner = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n];
    const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2], m = [n1[0] + n2[0], n1[1] + n2[1]];
    const k = b / Math.max(0.35, (m[0] * n1[0] + m[1] * n1[1]));
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
  const pos = [], wear = [];
  const tri = (a, c, d, w) => { pos.push(...a, ...c, ...d); wear.push(w, w, w); };
  const quad = (a, c, d, e, w) => { tri(a, c, d, w); tri(a, d, e, w); };
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(inner.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    tri([...inner[i], h], [...inner[j], h], [...inner[k], h], 0);
    tri([...inner[k], -h], [...inner[j], -h], [...inner[i], -h], 0);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, z = h - b;
    quad([...pts[i], -z], [...pts[j], -z], [...pts[j], z], [...pts[i], z], cut[i]);
    quad([...pts[i], z], [...pts[j], z], [...inner[j], h], [...inner[i], h], 1);
    quad([...pts[j], -z], [...pts[i], -z], [...inner[i], -h], [...inner[j], -h], 1);
  }
  return finish(pos, wear);
}

/** Chamfered box. tx/tz scale the top face, sx/sz shear it, so limbs can taper. */
export function box(w, h, d, bevel = 0.18, { tx = 1, tz = 1, sx = 0, sz = 0 } = {}) {
  const g = plate([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, bevel), p = g.attributes.position;
  if (tx !== 1 || tz !== 1 || sx || sz) {
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / h + 0.5;
      p.setX(i, p.getX(i) * (1 + (tx - 1) * t) + sx * t); p.setZ(i, p.getZ(i) * (1 + (tz - 1) * t) + sz * t);
    }
    g.computeVertexNormals();
  }
  return g;
}

const plain = (g, w = 0) => { const n = g.index ? g.toNonIndexed() : g; n.setAttribute('wear', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count).fill(w), 1)); return n; };
export const cyl = (r1, r2, h, seg = 20, w = 0) => plain(new THREE.CylinderGeometry(r1, r2, h, seg), w);
export const torus = (r, t, seg = 28, arc = Math.PI * 2, tube = 8, w = 0) => plain(new THREE.TorusGeometry(r, t, tube, seg, arc), w);
export const ball = (r, w = 0, seg = 20) => plain(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.6)), w);
/** Lathed profile, points as [radius, y]. */
export const lathe = (pts, seg = 24, w = 0) => plain(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), w);
export const hose = (pts, r, seg = 14) => plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 7), 0);

const V = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();

/** Collects parts per bone and material, then bakes each group into a single mesh. */
export class Builder {
  constructor(texelMetres = 16) { this.bins = new Map(); this.side = 1; this.scale = 1 / texelMetres; this.n = 0; this.parts = 0; }
  /** at = [x,y,z], rot = [x,y,z] radians. `side = -1` mirrors across the machine's centre line. */
  add(bone, mat, geo, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    const g = geo.clone();
    M.compose(V.set(...at), Q.setFromEuler(EU.set(...rot)), new THREE.Vector3(...scale));
    g.applyMatrix4(M);
    if (this.side < 0) {
      g.applyMatrix4(M.makeScale(-1, 1, 1));
      for (const name of Object.keys(g.attributes)) {                    // mirrored triangles need their winding restored
        const a = g.attributes[name], s = a.itemSize, arr = a.array;
        for (let t = 0; t < a.count; t += 3) for (let k = 0; k < s; k++) { const i = (t + 1) * s + k, j = (t + 2) * s + k, tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; }
      }
    }
    // Box projection keeps panel lines the same size everywhere; the offset stops parts matching.
    const p = g.attributes.position, nn = g.attributes.normal, uv = new Float32Array(p.count * 2), ox = (this.n * 0.381) % 1, oy = (this.n * 0.617) % 1; this.n++; this.parts++;
    for (let t = 0; t < p.count; t += 3) {
      N.set(0, 0, 0); for (let k = 0; k < 3; k++) N.add(V.fromBufferAttribute(nn, t + k));
      const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
      for (let k = t; k < t + 3; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        const [u, v] = ax > ay && ax > az ? [z, y] : ay > az ? [x, z] : [x, y];
        uv[k * 2] = u * this.scale + ox; uv[k * 2 + 1] = v * this.scale + oy;
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const key = `${bone}|${mat}`; if (!this.bins.has(key)) this.bins.set(key, []);
    this.bins.get(key).push(g);
  }
  bake(bones, materials) {
    let tris = 0;
    for (const [key, list] of this.bins) {
      const [bone, mat] = key.split('|'), out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['wear', 1]]) {
        const arr = new Float32Array(list.reduce((s, g) => s + g.attributes[name].array.length, 0)); let o = 0;
        for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
        out.setAttribute(name, new THREE.BufferAttribute(arr, size));
      }
      out.computeBoundingSphere(); tris += out.attributes.position.count / 3;
      const m = new THREE.Mesh(out, materials[mat]); m.castShadow = !materials[mat].userData.noShadow; m.receiveShadow = true; m.name = key;
      bones[bone].add(m);
    }
    return { tris, parts: this.parts, meshes: this.bins.size };
  }
}
