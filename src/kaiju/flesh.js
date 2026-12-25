// Organic bodies: lofted tubes skinned across a bone chain, and a hide shader that can be wounded.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';

const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, s = (t) => t * t * (3 - 2 * t), u = s(f), v = s(g), w = s(h), L = lerp; return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); }

/** Collects lofted parts into one skinned mesh. rings: { p:[x,y,z], r:[rx,ry], bone, ridge, belly } in bind-pose world space. */
export class Flesh {
  constructor(order) { this.order = order; this.pos = []; this.idx = []; this.si = []; this.sw = []; this.soft = []; }
  loft(rings, { sub = 5, seg = 26, lump = 0.09, up = [0, 1, 0], close = true } = {}) {
    const n = rings.length, base = this.pos.length / 3, rows = (n - 1) * sub + 1, U = new THREE.Vector3(...up), T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), at = (i) => rings[clamp(i, 0, n - 1)], mix = (i, t, f) => cat(f(at(i - 1)), f(at(i)), f(at(i + 1)), f(at(i + 2)), t);
    const centre = (row) => { const i = Math.min(n - 2, Math.floor(row / sub)), t = row / sub - i; return [i, t, [0, 1, 2].map((k) => mix(i, t, (r) => r.p[k]))]; };
    for (let row = 0; row < rows; row++) {
      const [i, t, p] = centre(row), a = centre(Math.max(0, row - 1))[2], b = centre(Math.min(rows - 1, row + 1))[2]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(U, T).normalize(); N.crossVectors(T, S);
      const rx = Math.max(0.05, mix(i, t, (r) => r.r[0])), ry = Math.max(0.05, mix(i, t, (r) => r.r[1])), ridge = mix(i, t, (r) => r.ridge || 0), A = this.order.indexOf(at(i).bone), B = this.order.indexOf(at(i + 1).bone), w = t * t * (3 - 2 * t);
      for (let k = 0; k < seg; k++) {
        const th = k / seg * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), q = 1 + ridge * Math.max(0, s) ** 6, x = S.x * c * rx + N.x * s * ry * q, y = S.y * c * rx + N.y * s * ry * q, z = S.z * c * rx + N.z * s * ry * q, X = p[0] + x, Y = p[1] + y, Z = p[2] + z;
        const m = 1 + (noise(X * 0.16, Y * 0.16, Z * 0.16) - 0.5) * lump * 2.6 + (noise(X * 0.5 + 9, Y * 0.5, Z * 0.5) - 0.5) * lump; this.pos.push(p[0] + x * m, p[1] + y * m, p[2] + z * m); this.si.push(A, B, 0, 0); this.sw.push(1 - w, w, 0, 0); this.soft.push(clamp(-s * 0.9 + 0.1));
        if (row < rows - 1) { const u = base + row * seg + k, v = base + row * seg + (k + 1) % seg; this.idx.push(u, v, u + seg, v, v + seg, u + seg); }
      }
    }
    if (close) for (const [row, flip] of [[0, 1], [rows - 1, 0]]) { const o = base + row * seg, p = centre(row)[2], c = this.pos.length / 3; this.pos.push(...p); const j = o * 4; this.si.push(...this.si.slice(j, j + 4)); this.sw.push(...this.sw.slice(j, j + 4)); this.soft.push(0.5); for (let k = 0; k < seg; k++) { const a = o + k, b = o + (k + 1) % seg; this.idx.push(...(flip ? [c, b, a] : [c, a, b])); } }
  }
  build(material, bones) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setAttribute('soft', new THREE.Float32BufferAttribute(this.soft, 1)); g.setIndex(this.idx); g.computeVertexNormals();
    const m = new THREE.SkinnedMesh(g, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(new THREE.Skeleton(this.order.map((n) => bones[n])), new THREE.Matrix4()); return m;
  }
}

/** Curved, tapering horn, tine or claw. Grows along +Y and hooks toward +Z. */
export function horn(len, r, bend = 0.4, flat = 1, seg = 9) {
  const pos = [], rows = 9; const at = (i, k) => { const t = i / rows, a = k / seg * Math.PI * 2, q = r * Math.pow(1 - t, 0.75) * (1 + 0.12 * Math.sin(t * 34)), an = bend * t; return [Math.cos(a) * q * flat, len * t * Math.cos(an * 0.6) + Math.sin(a) * q * Math.sin(an) * -1, len * t * Math.sin(an) + Math.sin(a) * q * Math.cos(an)]; };
  for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) { const a = at(i, k), b = at(i, k + 1), c = at(i + 1, k), d = at(i + 1, k + 1); pos.push(...a, ...c, ...b, ...b, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('wear', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); return g;
}

const NOISE = `float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } vec3 h33(vec3 p){ return vec3(h31(p), h31(p + 17.3), h31(p + 41.9)); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1)),f.x),f.y),f.z); }
  vec2 cell(vec3 p){ vec3 i = floor(p - .5); float a = 9., b = 9.; for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) for (int z = 0; z < 2; z++) { vec3 g = i + vec3(x, y, z); float d = length(g + .5 + (h33(g) - .5) * .6 - p); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }`;

/** hurt: 0..1 damage taken. charge: 0..1 glow before a power. */
export function hide(c, wet) {
  const u = { uHurt: { value: 0 }, uCharge: { value: 0 }, uTime: { value: 0 }, uLife: { value: 1 }, uBack: { value: new THREE.Color(c.back) }, uBelly: { value: new THREE.Color(c.belly) }, uBlood: { value: new THREE.Color(c.blood) }, uGlow: { value: new THREE.Color(c.glow || c.blood) }, uVein: { value: c.vein || 0 }, uWet: wet }, m = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 }); m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float soft; varying float vSoft; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoft = soft; vObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vSoft; varying vec3 vObj; uniform float uHurt, uCharge, uTime, uLife, uWet, uVein; uniform vec3 uBack, uBelly, uBlood, uGlow; ${NOISE} float gH, gW, gC;`)
      .replace('#include <map_fragment>', `float big = n3(vObj * .22), mid = n3(vObj * .9 + 5.); vec2 ce = cell(vObj * mix(.46, .74, vSoft)); float dist = clamp(length(vViewPosition) / 420., 0., 1.); float edge = mix(smoothstep(.02, .24, ce.y - ce.x), .8, dist * .7);
        gH = edge * .34 + mid * .5 + big * .9 + n3(vObj * 3.1) * .08; vec3 col = mix(uBack, uBelly, smoothstep(.35, .95, vSoft + (big - .5) * .5)); col *= .55 + .55 * mid + .25 * big; col *= mix(.62, 1.05, edge); col = mix(col, uBack * 1.9, smoothstep(.62, .8, n3(vObj * .5 + 30.)) * .35);
        float gash = abs(n3(vObj * vec3(.34, .2, .3) + 60.) - .5) + abs(n3(vObj * .8 + 11.) - .5) * .25; float lim = uHurt * .085; gW = smoothstep(lim, lim * .35, gash) * step(.02, uHurt) * smoothstep(.25, .6, n3(vObj * .12 + 3.) + uHurt * .3);
        gC = smoothstep(.12, .0, ce.y - ce.x) * smoothstep(.3, .9, n3(vObj * .16 + uTime * .25)); col = mix(col, uBlood * .28, gW); diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.8, .48, uWet) + .12 * mid, .12, gW);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float hh = (gH - gW * .9) * .62; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(det) * normal - g * clamp(1.4 - length(vViewPosition) / 420., .2, 1.)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = uLife * (uBlood * gW * (.55 + .35 * sin(uTime * 3. + vObj.y * .3)) + uGlow * gC * (uCharge * 2.6 + .05 + uVein * (.75 + .25 * sin(uTime * 1.3))));');
  }; return m;
}
export function keratin(color) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 }); const u = { uCol: { value: new THREE.Color(color) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj; uniform vec3 uCol; ${NOISE}`).replace('#include <map_fragment>', 'float a = n3(vObj * vec3(2.6, .5, 2.6)), b = n3(vObj * .7); diffuseColor.rgb = uCol * (.45 + .6 * a) * (.7 + .5 * b);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .32 + .4 * a;'); }; return m;
}
