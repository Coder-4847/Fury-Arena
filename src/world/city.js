// Draws the planned city: facades with ray-traced fake rooms, wet streets, traffic, lamps and trees.
import * as THREE from 'three';
import { rng, clamp, lerp } from '../core/math.js';
import { box, cyl, plate } from '../mech/kit.js';
import { signAtlas, glowDot, SIGN_COLS, SIGN_ROWS } from '../render/textures.js';
import { planCity, eachShellCell, Solids, PITCH, BLOCK, HALF, TIER, FLOOR, EDGE, QUAY } from './layout.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
const mat = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
export const cityUniforms = { uLit: { value: 0.45 }, uWet: { value: 1 }, uTime: { value: 0 }, uNight: { value: 1 } };
const HASH = 'float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1)),f.x),f.y); }';

function merge(list, colors) {
  const g = new THREE.BufferGeometry(); let n = 0; for (const x of list) n += x.attributes.position.count;
  const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3); let o = 0;
  list.forEach((x, i) => { p.set(x.attributes.position.array, o * 3); nn.set(x.attributes.normal.array, o * 3); C.set(colors?.[i] ?? '#fff'); for (let k = 0; k < x.attributes.position.count; k++) C.toArray(c, (o + k) * 3); o += x.attributes.position.count; });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aTrim', new THREE.Float32BufferAttribute(list.flatMap((x) => Array(x.attributes.position.count).fill(x.userData.trim || 0)), 1)); return g;
}
/** Plain box keeping only the listed sides (x X y Y z Z = -x +x -y +y -z +z). `trim` faces never get windows. */
function slab(w, h, d, x, y, z, sides = 'xXYzZ', trim = 1) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), keep = [], order = 'XxYyZz', out = new THREE.BufferGeometry(); for (let i = 0; i < 6; i++) if (sides.includes(order[i])) for (let k = 0; k < 6; k++) keep.push(i * 6 + k);
  for (const n of ['position', 'normal']) out.setAttribute(n, new THREE.Float32BufferAttribute(keep.flatMap((i) => [...g.attributes[n].array.slice(i * 3, i * 3 + 3)]), 3)); out.translate(x, y, z); out.userData.trim = trim; return out;
}
const moved = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.clone().applyMatrix4(mat(x, y, z, 1, 1, 1, ry, rx, rz));

function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, cityUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; attribute float aTrim; flat varying float vTrim; flat varying vec4 vInfo; varying vec3 vL, vLN, vVD; varying float vWy;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vL = position * sc; vLN = normal; vInfo = aInfo; vTrim = aTrim; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vWy = wp.y;
        vVD = (wp.xyz - cameraPosition) * mat3(instanceMatrix[0].xyz / sc.x, instanceMatrix[1].xyz / sc.y, instanceMatrix[2].xyz / sc.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec4 vInfo; flat varying float vTrim; varying vec3 vL, vLN, vVD; varying float vWy; uniform float uLit, uWet, uTime, uNight; ${HASH} float gR, gM; vec3 gE;`)
      .replace('#include <map_fragment>', `
        float style = floor(vInfo.x + .5), seed = vInfo.y * 91.7, tier = vInfo.z, tone = vInfo.w; gE = vec3(0.); gM = 0.; gR = .86;
        vec3 an = abs(vLN);
        if (an.y > .6) { float g = vn(vL.xz * 1.7 + seed) * .5 + vn(vL.xz * .35 + seed) * .5; diffuseColor.rgb = vec3(.085, .088, .095) * (.6 + g); gR = mix(.95, .12, uWet * smoothstep(.5, .72, vn(vL.xz * .22 + seed * 3.))); }
        else {
          bool xf = an.x > .5; float sgn = xf ? sign(vLN.x) : sign(vLN.z); vec2 f = vec2((xf ? vL.z : vL.x) + 500., vL.y + tier * ${TIER.toFixed(2)});
          bool shop = f.y < 4.2 && tier > -.5; float cols = style < .5 ? 2.5 : style < 1.5 ? 3.3333 : style < 2.5 ? 3.3333 : 5.;
          vec2 cs = shop ? vec2(5., 4.2) : vec2(cols, ${FLOOR.toFixed(1)}); vec2 c = f / cs, id = floor(c), u = fract(c), aa = fwidth(c) + .001;
          vec4 fr = shop ? vec4(.05, .95, .06, .7) : style < .5 ? vec4(.025, .975, .1, .97) : style < 1.5 ? vec4(.16, .84, .24, .82) : style < 2.5 ? vec4(.27, .73, .24, .8) : vec4(0., 1., .3, .84);
          float far = smoothstep(.35, 1.2, max(aa.x, aa.y));
          float win = smoothstep(fr.x - aa.x, fr.x + aa.x, u.x) * smoothstep(fr.y + aa.x, fr.y - aa.x, u.x) * smoothstep(fr.z - aa.y, fr.z + aa.y, u.y) * smoothstep(fr.w + aa.y, fr.w - aa.y, u.y);
          win = mix(win, (fr.y - fr.x) * (fr.w - fr.z), far); if (vTrim > .5) win = 0.;
          vec2 rid = id + vec2(seed + (xf ? 17. : 0.) + sgn * 5., seed * .37); float h = h2(rid), h3 = h2(rid + 7.7), floorLit = h2(vec2(seed + 3., id.y));
          float fill = style < .5 || style > 2.5 ? uLit * (floorLit > .55 ? 1.5 : .35) : uLit * .72; bool lit = h < fill || (shop && h < .5 + uNight * .4);
          vec3 wall = style < .5 ? vec3(.17, .2, .23) : style < 1.5 ? vec3(.44, .43, .4) : style < 2.5 ? mix(vec3(.36, .17, .12), vec3(.42, .3, .21), step(.5, fract(seed))) : vec3(.33, .35, .36); wall *= tone;
          if (style > 1.5 && style < 2.5) { vec2 b = f * vec2(1.9, 3.8); b.x += .5 * mod(floor(b.y), 2.); vec2 bf = fract(b), ba = fwidth(b); float mort = smoothstep(.0, .12, bf.x) * smoothstep(0., .2, bf.y); wall *= mix(mix(.62, 1., mort) * (.8 + .4 * h2(floor(b))), .95, smoothstep(.25, .9, max(ba.x, ba.y))); }
          else { vec2 j = abs(fract(f / vec2(cs.x, ${FLOOR.toFixed(1)}) + .5) - .5); wall *= mix(.7, 1., smoothstep(0., .02, min(j.x, j.y))); }
          float streak = vn(vec2(f.x * 1.3, f.y * .09 + seed)) * vn(vec2(f.x * .3 + seed, f.y * .05)); wall *= mix(1., .45, smoothstep(.22, .55, streak)); wall *= mix(.55, 1., smoothstep(0., 22., vWy + (tier < -.5 ? 40. : 0.)));
          // Interior mapping: trace the view ray into a box-shaped room behind the glass.
          vec3 d = normalize(vVD); vec3 rd = vec3(xf ? d.z : d.x, d.y, max(.02, -(xf ? d.x : d.z) * sgn)); vec2 pr = u * cs; float dep = shop ? 7. : 4.5;
          float tx = ((rd.x > 0. ? cs.x : 0.) - pr.x) / (abs(rd.x) < 1e-3 ? (rd.x > 0. ? 1e-3 : -1e-3) : rd.x), ty = ((rd.y > 0. ? cs.y : 0.) - pr.y) / (abs(rd.y) < 1e-3 ? (rd.y > 0. ? 1e-3 : -1e-3) : rd.y), tz = dep / rd.z, t = min(tz, min(tx, ty)); vec3 hp = vec3(pr, 0.) + rd * t;
          vec3 room = tz <= t + .001 ? mix(vec3(.55, .5, .44), vec3(.35, .42, .5), h3) * (.75 + .5 * step(.5, fract(hp.x * .7 + h3))) * (hp.y < cs.y * .38 ? .45 : 1.) : ty <= t + .001 ? (rd.y > 0. ? vec3(1.25) : vec3(.22, .19, .17)) : vec3(.62, .6, .56);
          room *= mix(1.15, .45, hp.z / dep); vec3 tint = shop ? (h3 < .33 ? vec3(1., .74, .42) : h3 < .66 ? vec3(.62, .9, 1.) : vec3(1., .5, .55)) : (h3 < .62 ? vec3(1., .72, .4) : h3 < .9 ? vec3(.86, .93, 1.) : vec3(.55, .78, 1.));
          room = mix(room, vec3(.62), far); float blind = !shop && h3 * 7. - floor(h3 * 7.) > .62 && u.y > .52 ? .35 : 1.;
          vec3 glass = style < .5 ? vec3(.05, .085, .1) : vec3(.028, .034, .04); diffuseColor.rgb = mix(wall, glass, win);
          gR = mix(mix(.9, .55, uWet), .07, win); gM = win * (style < .5 ? .72 : .35);
          if (lit) gE = room * tint * win * blind * (shop ? 1.5 : .95) * mix(.28, 1., uNight); else gE = room * vec3(.35, .45, .55) * win * .035;
          if (shop && vTrim < .5 && u.y > .74 && u.y < .93) { vec3 sg = .5 + .5 * cos(6.283 * (h2(vec2(id.x, seed)) + vec3(0., .33, .67))); diffuseColor.rgb = sg * .3; gE += sg * sg * .85 * mix(.15, 1., uNight) * step(.3, h2(vec2(id.x + 3., seed))); }
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = gE;');
  };
  return m;
}

function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, cityUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uWet, uTime, uNight; ${HASH} float gR; float gP;
      float ln(float d, float w){ float a = fwidth(d) + .001; return smoothstep(w + a, w - a, abs(d)) * clamp(w * 2.5 / a, 0., 1.); }`)
      .replace('#include <map_fragment>', `
        vec2 w = vW.xz, b = floor(w / ${PITCH}. + .5), q = w - b * ${PITCH}.; float ax = abs(q.x), az = abs(q.y), H = ${BLOCK / 2}.; bool inside = max(ax, az) < H, town = max(abs(b.x), abs(b.y)) < ${HALF}.5;
        float n = vn(w * .9) * .5 + vn(w * .13) * .5, fine = vn(w * 6.); vec3 col = vec3(.062, .064, .068) * (.72 + .5 * n) * (.88 + .24 * fine); gR = .92;
        float patchy = step(.7, vn(floor(w / vec2(9., 13.)) * 3.1)); col *= 1. - .16 * patchy;
        if (town && inside) {
          float e = H - max(ax, az); vec2 tile = fract(w / 2.5), ta = fwidth(w / 2.5); float jt = mix(smoothstep(0., .05, min(tile.x, tile.y)), 1., smoothstep(.2, .7, max(ta.x, ta.y)));
          col = vec3(.2, .195, .185) * (.75 + .4 * n) * mix(.62, 1., jt); if (e < .7) col = vec3(.34, .33, .31) * (.7 + .4 * n); if (e > 5.8) col *= .62; gR = .85;
          if (b == vec2(0.)) { float r = length(q); vec2 pt = fract(q / 5.) ; col = mix(vec3(.23, .2, .17), vec3(.13, .135, .14), step(.5, fract(r / 14.))) * (.7 + .5 * n) * mix(.7, 1., smoothstep(0., .04, min(pt.x, pt.y))); if (e < .7) col = vec3(.36, .34, .3); }
        } else if (town) {
          float dx = abs(ax - ${PITCH / 2}.), dz = abs(az - ${PITCH / 2}.); bool alongZ = az < H, alongX = ax < H; float paint = 0.; vec3 pc = vec3(.62);
          if (alongZ || alongX) { float d = alongZ ? dx : dz, l = alongZ ? q.y : q.x, k = H - abs(l);
            float dy = ln(d - .32, .14); paint = max(ln(d - 7.6, .14) * step(.45, fract(l / 9.)), ln(d - 15.2, .14)); if (k < 9.) paint *= step(k, 9.) * 0.; if (k > 9.) { pc = mix(pc, vec3(.72, .46, .08), step(d, 2.)); paint = max(paint, dy); }
            if (k > 1.2 && k < 5.6) paint = max(paint, smoothstep(.12, .16, abs(fract(d / 2.4) - .5)) * step(d, 21.)); if (k > 6.8 && k < 7.6) paint = max(paint, step(d, 21.)); }
          paint *= smoothstep(.25, .6, n + fine * .25); col = mix(col, pc, paint * .85); vec2 mh = q - vec2(${PITCH / 2 - 4}., 12.); if (length(mh) < 1.1) { col = vec3(.05); gR = .5; }
        } else col = mix(vec3(.05, .055, .05), vec3(.085, .08, .07), n);
        gP = uWet * smoothstep(.5, .66, vn(w * .045) * .62 + vn(w * .21) * .38 + (inside ? -.05 : .02)); col *= mix(1., .55, uWet * .55 + gP * .4); gR = mix(mix(gR, .48, uWet), .05, gP); diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gP * .5;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 rp = vW.xz * .8; float tt = uTime * 1.6; vec2 g = vec2(0.); for (int i = 0; i < 2; i++) { vec2 c = floor(rp) + .5; float ph = fract(tt + h2(c + float(i) * 9.)); vec2 o = rp - c - (vec2(h2(c + 3.), h2(c + 5.)) - .5) * .5; float r = length(o) + 1e-3; g += o / r * sin((r - ph * .7) * 26.) * exp(-abs(r - ph * .7) * 13.) * (1. - ph); rp = rp * 1.31 + 4.; }
          float fade = clamp(1. - length(vViewPosition) / 170., 0., 1.); normal = normalize(normal + (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz * .16 * gP * fade); }`);
  };
  return m;
}

export class City {
  constructor(scene, seed = 20) {
    this.scene = scene; this.r = rng(seed + 100); this.plan = planCity(seed); this.solids = new Solids(this.plan.buildings); this.group = new THREE.Group(); scene.add(this.group); this.time = 0;
    this.boxes = []; this.lights = []; this.buildFacades(); this.buildGround(); this.buildRoofs(); this.buildSigns(); this.buildStreet(); this.buildTraffic(); this.buildHarbour(); this.flushBoxes();
  }
  groundAt(x, z, below) { return this.solids.groundAt(x, z, below); }
  collide(p, r, v) { return this.solids.collide(p, r, v); }
  ray(o, d, m, pad) { return this.solids.ray(o, d, m, pad); }
  crate(x, y, z, sx, sy, sz, color, ry = 0) { this.boxes.push([mat(x, y + sy / 2, z, sx, sy, sz, ry).clone(), new THREE.Color(color)]); }
  inst(geo, material, n, shadow = true) { const m = new THREE.InstancedMesh(geo, material, Math.max(1, n)); m.count = n; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m; }

  buildFacades() {
    const T = TIER, core = slab(9.7, T, 9.7, 0, T / 2, 0, 'xXYzZ', 0), smoothG = [core], ledge = [core], r = this.r;
    for (let i = 0; i < 3; i++) { ledge.push(slab(10.35, 0.42, 10.35, 0, i * FLOOR + 0.24, 0)); smoothG.push(slab(9.86, 0.2, 9.86, 0, i * FLOOR + 0.1, 0, 'xXzZ')); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) ledge.push(slab(1, T, 1, x * 4.6, T / 2, z * 4.6, (x > 0 ? 'X' : 'x') + (z > 0 ? 'Z' : 'z')));
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { smoothG.push(slab(0.16, T, 0.4, -3.75 + i * 2.5, T / 2, q * 4.95, 'xX' + (q > 0 ? 'Z' : 'z')), slab(0.4, T, 0.16, q * 4.95, T / 2, -3.75 + i * 2.5, 'zZ' + (q > 0 ? 'X' : 'x'))); }
    const geos = [merge(smoothG), merge(ledge), merge([slab(10, T, 10, 0, T / 2, 0, 'xXYzZ', 0)])], bins = new Map(); this.cells = 0;
    const put = (geo, x, z, item) => { const k = geo < 2 ? `${geo}|${Math.round(x / 280)}|${Math.round(z / 280)}` : `2|${Math.sign(Math.round(x / 700))}|${z > -500 ? 1 : 0}`; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(item); this.cells++; };
    for (const b of this.plan.buildings) eachShellCell(b, (x, y, z, tier) => put(b.style === 0 || b.style === 3 ? 0 : 1, b.x, b.z, [x, y, z, 1, 1, 1, b.style, b.seed, tier, b.tone]));
    // Skyline past the playable blocks: one stretched cell per tower.
    for (let i = -9; i <= 9; i++) for (let k = -9; k <= 3; k++) {
      if (Math.max(Math.abs(i), Math.abs(k)) <= HALF) continue;
      for (let n = 0; n < 2; n++) { const w = r.range(2.2, 4.5), d = r.range(2.2, 4.5), h = Math.round(r.range(3, 9) * (r.chance(0.2) ? 2 : 1)), x = i * PITCH + (n ? 24 : -24) + r.range(-6, 6), z = k * PITCH + (r.chance(0.5) ? 22 : -22); put(2, x, z, [x, 0, z, w, h, d, r.pick([0, 1, 1, 3]), r(), -1, r.range(0.6, 1)]); }
    }
    // One mesh per district so off-screen and unlit districts cost nothing.
    const material = facadeMaterial();
    for (const [key, list] of bins) {
      const geo = geos[+key[0]].clone(), info = new Float32Array(list.length * 4), m = this.inst(geo, material, list.length, key[0] !== '2');
      list.forEach((c, i) => { m.setMatrixAt(i, mat(...c.slice(0, 6))); info.set(c.slice(6), i * 4); }); geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4)); m.computeBoundingSphere(); m.frustumCulled = true;
    }
  }
  buildGround() { this.ground = groundMaterial(); const g = new THREE.Mesh(new THREE.PlaneGeometry(5200, 3000).rotateX(-Math.PI / 2), this.ground); g.position.z = QUAY - 1500; g.receiveShadow = true; this.group.add(g); }

  buildRoofs() {
    const r = this.r, beacons = [], tanks = [];
    for (const b of this.plan.buildings) {
      let below = null;
      b.tiers.forEach(([nx, nz], y) => { const next = b.tiers[y + 1]; if (!next || next[0] !== nx) { const t = (y + 1) * TIER, w = nx * 10, d = nz * 10, c = b.style === 2 ? '#4a2f26' : '#5b5d5e'; for (const s of [-1, 1]) { this.crate(b.x, t, b.z + s * (d / 2 - 0.4), w, 1.5, 0.8, c); this.crate(b.x + s * (w / 2 - 0.4), t, b.z, 0.8, 1.5, d, c); } } below = [nx, nz]; });
      const w = below[0] * 10 - 5, d = below[1] * 10 - 5, y = b.top;
      for (let i = r.int(2, 6); i--;) { const x = b.x + r.range(-w / 2 + 2, w / 2 - 2), z = b.z + r.range(-d / 2 + 2, d / 2 - 2), s = r.range(2.2, 4.4); this.crate(x, y, z, s, r.range(1.5, 2.8), s * 0.8, r.pick(['#7b8286', '#686e70', '#90918b'])); this.crate(x, y + 1.4, z, s * 0.5, 1.8, s * 0.5, '#3c4144'); }
      if (r.chance(0.5)) this.crate(b.x + r.range(-w / 5, w / 5), y, b.z + r.range(-d / 5, d / 5), 7, 4.6, 6, '#6d6a64');
      if (b.style === 2 && r.chance(0.75)) tanks.push([b.x + r.range(-w / 3, w / 3), y, b.z + r.range(-d / 3, d / 3)]);
      if (b.top > 75) { const h = r.range(12, 28); this.crate(b.x, y, b.z, 0.7, h, 0.7, '#8b8f92'); this.crate(b.x, y + h * 0.55, b.z, 3.4, 0.3, 0.3, '#8b8f92'); beacons.push([b.x, y + h + 0.6, b.z]); }
    }
    const legs = []; for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) legs.push(moved(box(0.3, 3.4, 0.3, 0.04), x, 1.7, z));
    const tg = merge([...legs, moved(cyl(2.5, 2.6, 4.6, 16), 0, 5.6, 0), moved(cyl(0.1, 2.8, 1.7, 16), 0, 8.7, 0)], ['#2b2b2b', '#2b2b2b', '#2b2b2b', '#2b2b2b', '#6b4a35', '#3e3a38']), tm = this.inst(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), tanks.length); tanks.forEach((t, i) => tm.setMatrixAt(i, mat(...t)));
    this.beaconMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a' }); const bm = this.inst(new THREE.SphereGeometry(0.75, 8, 6), this.beaconMat, beacons.length, false); beacons.forEach((p, i) => bm.setMatrixAt(i, mat(...p)));
  }

  buildSigns() {
    const r = this.r, list = [];
    for (const b of this.plan.buildings) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      if (!r.chance(0.42)) continue;
      const half = nz ? b.hz : b.hx, wide = (nz ? b.hx : b.hz) * 2, ry = Math.atan2(nx, nz), big = r.chance(0.3), w = big ? Math.min(wide * 0.75, 26) : r.range(8, 13), h = w * 0.42, y = big ? clamp(b.top * r.range(0.45, 0.8), 12, b.top - h) : r.range(6.5, 12), o = r.range(-0.5, 0.5) * (wide - w) * 0.9;
      const x = b.x + nx * (half + 0.9) + (nz ? o : 0), z = b.z + nz * (half + 0.9) + (nx ? o : 0); if (y + h / 2 > b.tiers.filter((t) => t[0] === b.nx).length * TIER) continue;
      list.push([x, y, z, w, h, ry, r.int(0, SIGN_COLS * SIGN_ROWS - 1)]); this.crate(x - nx * 0.45, y - h / 2 - 0.3, z - nz * 0.45, nz ? w + 0.6 : 0.7, h + 0.6, nx ? w + 0.6 : 0.7, '#1d2023');
    }
    const g = new THREE.PlaneGeometry(1, 1), cell = new Float32Array(list.length * 3), m = new THREE.MeshBasicMaterial({ map: signAtlas() }); this.signMat = m;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, cityUniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCell; varying float vF; uniform float uTime;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + vec2(aCell.x, ${SIGN_ROWS - 1}. - aCell.y)) / vec2(${SIGN_COLS}., ${SIGN_ROWS}.); vF = aCell.z > .88 ? step(.12, fract(sin(floor(uTime * 11.) * 12.99 + aCell.z * 77.) * 4375.)) : 1.;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vF; uniform float uNight;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(.75, 2.1, uNight) * mix(.12, 1., vF);'); };
    const mesh = this.inst(g, m, list.length, false); list.forEach(([x, y, z, w, h, ry, c], i) => { mesh.setMatrixAt(i, mat(x, y, z, w, h, 1, ry)); cell.set([c % SIGN_COLS, Math.floor(c / SIGN_COLS), r()], i * 3); }); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 3)); this.signs = list.length;
  }

  buildStreet() {
    const r = this.r, lamps = [], trees = [];
    for (let bx = -HALF; bx <= HALF; bx++) for (let bz = -HALF; bz <= HALF; bz++) {
      const cx = bx * PITCH, cz = bz * PITCH, e = BLOCK / 2 - 1.6;
      for (const o of [-30, 0, 30]) for (const [x, z, ry] of [[cx + o, cz + e, 0], [cx + o, cz - e, Math.PI], [cx + e, cz + o, Math.PI / 2], [cx - e, cz + o, -Math.PI / 2]]) lamps.push({ x, z, ry, down: 0 });
      for (const o of [-38, -21, -10, 11, 20, 39]) for (const [x, z] of [[cx + o, cz + e - 1], [cx + o, cz - e + 1], [cx + e - 1, cz + o], [cx - e + 1, cz + o]]) if (r.chance(0.34)) trees.push([x, 0, z, r.range(0.8, 1.35)]);
    }
    for (const [cx, cz] of this.plan.parks) for (let i = 0; i < 46; i++) trees.push([cx + r.range(-39, 39), 0, cz + r.range(-39, 39), r.range(1, 2.1)]);
    this.lamps = lamps; const pole = merge([moved(cyl(0.12, 0.2, 9, 8), 0, 4.5, 0), moved(box(0.16, 0.16, 3, 0.03), 0, 8.95, 1.4), moved(box(0.5, 0.2, 1.1, 0.05), 0, 8.85, 2.8)], ['#2f3437', '#2f3437', '#2f3437']);
    this.lampMesh = this.inst(pole, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.4 }), lamps.length);
    this.bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc27a').multiplyScalar(5) }); this.bulbs = this.inst(moved(box(0.42, 0.1, 0.9, 0.02), 0, 8.7, 2.8), this.bulbMat, lamps.length, false);
    // Light pooled on the road; cheaper than 500 real lights and reads the same from this height.
    const pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.poolMat = new THREE.MeshBasicMaterial({ map: glowDot(), color: '#ff9d4a', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: true }); this.poolMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * 5.);'); }; this.pools = this.inst(pool, this.poolMat, lamps.length, false);
    lamps.forEach((l, i) => this.setLamp(i));
    const rr = rng(4), blobs = []; for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(rr.range(1.4, 2.2), 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const s = 0.82 + 0.36 * Math.abs(Math.sin(p.getX(k) * 7 + p.getY(k) * 11 + p.getZ(k) * 5)); p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.85, p.getZ(k) * s); } g.computeVertexNormals(); blobs.push(moved(g, rr.range(-1.4, 1.4), rr.range(4, 6.6), rr.range(-1.4, 1.4))); }
    for (const t of trees) t[4] = t[3]; this.trees = trees; this.treeMesh = this.inst(merge([moved(cyl(0.18, 0.32, 4.4, 7), 0, 2.2, 0), ...blobs], ['#3a2a1e', '#26402a', '#2e4a2c', '#223a28', '#35512f', '#2a4530', '#314a2a']), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), trees.length); trees.forEach(([x, y, z, s], i) => this.treeMesh.setMatrixAt(i, mat(x, y, z, s, s, s, i)));
  }
  setLamp(i) { const l = this.lamps[i]; this.lampMesh.setMatrixAt(i, mat(l.x, 0, l.z, 1, 1, 1, l.ry, l.down * 1.5)); this.lampMesh.instanceMatrix.needsUpdate = true; const k = l.down ? 0 : 1; this.bulbs.setMatrixAt(i, mat(l.x, 0, l.z, k, k, k, l.ry)); this.bulbs.instanceMatrix.needsUpdate = true; this.pools.setMatrixAt(i, mat(l.x + Math.sin(l.ry) * 2.8, 0.12, l.z + Math.cos(l.ry) * 2.8, 19 * k, 1, 19 * k)); this.pools.instanceMatrix.needsUpdate = true; }

  buildTraffic() {
    const r = this.r, paints = ['#a51d1d', '#d8d8d4', '#23292e', '#2c4f7c', '#c9952a', '#6e7478', '#e8e6df', '#1f5a4a'], cars = [];
    const L = 4.7; this.carGeo = merge([moved(box(1.95, 0.75, L, 0.14), 0, 0.72, 0), moved(box(1.7, 0.62, 2.5, 0.16, { tx: 0.84, tz: 0.7 }), 0, 1.38, -0.15), ...[-1, 1].flatMap((x) => [-1.45, 1.45].map((z) => moved(cyl(0.36, 0.36, 0.26, 12), x * 0.88, 0.36, z, 0, 0, Math.PI / 2)))], ['#fff', '#0b0d10', '#0a0a0a', '#0a0a0a', '#0a0a0a', '#0a0a0a']);
    this.lanes = [];
    for (let k = -HALF - 1; k <= HALF; k++) { const x = k * PITCH + PITCH / 2; for (const [o, d] of [[4, 1], [11.4, 1], [-4, -1], [-11.4, -1]]) { const lane = []; for (let z = -EDGE + r() * 30; z < EDGE; z += r.range(22, 70)) lane.push(cars.length), cars.push({ x: x - o, z, y: 0, vy: 0, d, v: 0, max: r.range(11, 15), ry: d > 0 ? 0 : Math.PI, rx: 0, rz: 0, moving: true, len: r.chance(0.12) ? 2 : 1 }); this.lanes.push(lane); } }
    for (let k = -HALF; k < HALF; k++) for (let b = -HALF; b <= HALF; b++) for (const s of [-1, 1]) for (let o = -34; o <= 34; o += 6.4) if (r.chance(0.5)) cars.push({ x: b * PITCH + o, z: k * PITCH + PITCH / 2 + s * 20.6, y: 0, vy: 0, d: 0, v: 0, ry: Math.PI / 2 * s, rx: 0, rz: 0, len: 1 });
    this.cars = cars; for (const c of cars) { c.vrx = c.vrz = 0; c.flat = 0; c.alarm = 0; c.seed = r(); c.home = { x: c.x, z: c.z, moving: c.moving }; }
    this.carMesh = this.inst(this.carGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.28 }), cars.length); cars.forEach((c, i) => this.carMesh.setColorAt(i, C.set(c.len > 1 ? r.pick(['#d9d6cc', '#c77f1d', '#3d6b8f']) : r.pick(paints))));
    const light = (z, col) => merge([-0.68, 0.68].map((x) => slab(0.42, 0.2, 0.08, x, 0.85, z, 'zZxX')), [col, col]);
    this.headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2d8').multiplyScalar(5) }); this.tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2010').multiplyScalar(3) }); this.heads = this.inst(light(2.38, '#fff'), this.headMat, cars.length, false); this.tails = this.inst(light(-2.38, '#fff'), this.tailMat, cars.length, false);
    cars.forEach((c, i) => this.setCar(i));
  }
  setCar(i) { const c = this.cars[i], sy = lerp(1, 0.2, c.flat) * (c.len > 1 ? 1.7 : 1), w = 1 + c.flat * 0.25; mat(c.x, c.y, c.z, w * (c.len > 1 ? 1.2 : 1), sy, w * c.len, c.ry, c.rx, c.rz); this.carMesh.setMatrixAt(i, M); const on = !c.flat && (c.moving || (c.alarm > 0 && (this.time * 2.5 + c.seed) % 1 < 0.5)); if (!on) M.scale(S.set(0, 0, 0)); this.heads.setMatrixAt(i, M); this.tails.setMatrixAt(i, M); }

  buildHarbour() {
    const r = this.r; this.sea = new THREE.MeshStandardMaterial({ color: '#0b1a20', roughness: 0.12, metalness: 0.35 });
    this.sea.onBeforeCompile = (s) => { Object.assign(s.uniforms, cityUniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime; ${HASH} float wv(vec2 p){ return vn(p * .05 + uTime * .18) + vn(p * .13 - uTime * .3) * .5 + vn(p * .4 + uTime * .7) * .18; }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p = vW.xz; float e = 1.2, a = wv(p); vec2 g = vec2(wv(p + vec2(e, 0.)) - a, wv(p + vec2(0., e)) - a); float k = 1.6 / (1. + length(vViewPosition) * .0016); normal = normalize(normal - (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz * k); }'); };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2600).rotateX(-Math.PI / 2), this.sea); sea.position.set(0, -4, QUAY + 1300); this.group.add(sea);
    this.crate(0, -9, QUAY, 5200, 9.7, 3, '#4c4b47');
    const cols = ['#a8462f', '#2f6a86', '#c18a2d', '#4b7a52', '#86898c', '#7d2f3a']; for (let x = -430; x < 430; x += 13.2) if (Math.abs(x % 140) < 58 && r.chance(0.75)) for (let y = 0, n = r.int(1, 4); y < n; y++) this.crate(x, y * 2.6, EDGE + 14, 12.2, 2.6, 2.45, r.pick(cols));
    for (const x of [-250, 40, 310]) { const c = '#b5532c', z = EDGE + 12; for (const a of [-11, 11]) for (const b of [-7, 9]) this.crate(x + a, 0, z + b, 1.8, 46, 1.8, c); for (const b of [-7, 9]) this.crate(x, 44, z + b, 24, 2.4, 1.8, c); for (const a of [-4, 4]) this.crate(x + a, 46, z + 18, 1.6, 2.4, 86, c); this.crate(x, 48, z - 4, 9, 6, 9, '#d8d3c6'); this.crate(x, 46, z + 3, 1.4, 26, 1.4, c); this.crate(x, 30, z + 40, 12, 2.6, 2.6, '#2f6a86'); this.crate(x, 32.6, z + 40, 0.3, 13.5, 0.3, '#222'); }
    for (const [x, z, s] of [[-420, 330, 1], [220, 520, 1.5], [620, 260, 0.8]]) { const Z = QUAY + z; this.crate(x, -6, Z, 130 * s, 13 * s, 22 * s, '#23272c'); this.crate(x - 48 * s, 7 * s - 6 + 6, Z, 16 * s, 20 * s, 18 * s, '#c9c5b8'); for (let i = 0; i < 8; i++) this.crate(x - 28 * s + i * 11 * s, 6 * s, Z, 10 * s, r.range(3, 12) * s, 18 * s, r.pick(cols)); }
  }
  flushBoxes() { const m = this.inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.15 }), this.boxes.length); this.boxes.forEach(([mm, c], i) => { m.setMatrixAt(i, mm); m.setColorAt(i, c); }); this.boxes = null; }

  /** A foot comes down: flatten what is under it, bounce what is near it. */
  shock(x, z, power, crush = 8.5) {
    const out = { crushed: [], lamps: 0 };
    for (const c of this.cars) {
      const d = Math.hypot(c.x - x, c.z - z); if (d > 75 * power) continue;
      if (d < crush && c.y < 3) { if (!c.flat) { c.flat = 1; c.moving = false; c.v = 0; c.y = 0; c.rx = c.rz = 0; out.crushed.push(c); } } else if (!c.flat) { const k = (1 - d / (75 * power)) * power; c.vy = Math.max(c.vy, 9 * k); c.vrz += (c.seed - 0.5) * 2.4 * k; c.vrx += (0.5 - c.seed) * 1.6 * k; if (k > 0.45) c.alarm = 7; }
      c.dirty = true;
    }
    this.lamps.forEach((l, i) => { if (!l.down && Math.hypot(l.x - x, l.z - z) < crush + 1) { l.down = 1; this.setLamp(i); out.lamps++; } });
    this.trees.forEach((t, i) => { if (t[3] > 0 && Math.hypot(t[0] - x, t[2] - z) < crush) { this.treeMesh.setMatrixAt(i, mat(t[0], 0.3, t[2], t[3], t[3], t[3], i, 1.45)); t[3] = 0; this.treeMesh.instanceMatrix.needsUpdate = true; } });
    return out;
  }
  /** Gravity well: cars within r leave the ground and circle a moving point. */
  gather(p, r) { this.well = p; for (const c of this.cars) if (!c.flat && Math.hypot(c.x - p.x, c.z - p.z) < r && (this.lifted ||= []).length < 26) { this.lifted.push(c); c.held = 1; c.moving = false; c.v = 0; c.oa = Math.atan2(c.x - p.x, c.z - p.z); c.or = Math.hypot(c.x - p.x, c.z - p.z); } }
  scatter(p, k = 1) { for (const c of this.lifted || []) { c.held = 0; const a = Math.atan2(c.x - p.x, c.z - p.z); c.hx = Math.sin(a) * (40 + c.seed * 60) * k; c.hz = Math.cos(a) * (40 + c.seed * 60) * k; c.vy = -30 * k + c.seed * 30; c.vrx = (c.seed - 0.5) * 14; c.vrz = (0.5 - c.seed) * 11; c.wreck = true; } this.lifted = null; }
  update(dt, giants) {
    this.time += dt; cityUniforms.uTime.value = this.time; this.beaconMat.color.setRGB(Math.sin(this.time * 2.4) > 0.2 ? 7 : 0.25, 0.1, 0.05);
    for (const lane of this.lanes) for (let i = 0; i < lane.length; i++) {
      const c = this.cars[lane[i]]; if (!c.moving) continue; let gap = 1e9;
      for (const j of lane) { if (j === lane[i]) continue; const o = this.cars[j]; let g = (o.z - c.z) * c.d; if (g < 0) g += EDGE * 2; if (g < gap) gap = g; }
      let want = clamp((gap - 9 - c.len * 3) * 0.8, 0, c.max);
      for (const g of giants) if (Math.abs(g.pos.x - c.x) < 22) { const a = (g.pos.z - c.z) * c.d; if (a > -6 && a < 62) want = Math.min(want, clamp((a - 34) * 0.6, 0, c.max)); }
      c.v += clamp(want - c.v, -20 * dt, 6 * dt); if (c.y <= 0) c.z += c.v * c.d * dt; if (c.z * c.d > EDGE) c.z -= c.d * EDGE * 2; c.dirty = true;
    }
    this.cars.forEach((c, i) => {
      if (c.held) { const w = this.well, k = 1 - Math.exp(-3.4 * dt); c.oa += dt * (2 + 26 / (6 + c.or)); c.or += (11 + c.seed * 13 - c.or) * k; c.x += (w.x + Math.sin(c.oa) * c.or - c.x) * k * 2; c.z += (w.z + Math.cos(c.oa) * c.or - c.z) * k * 2; c.y += (w.y - 6 + c.seed * 14 - c.y) * k; c.rx += dt * 2 * (c.seed + 0.3); c.rz += dt * 1.7; c.dirty = true; }
      else if (c.hx) { c.x += c.hx * dt; c.z += c.hz * dt; const q = Math.exp(-1.4 * dt); c.hx *= q; c.hz *= q; if (c.y <= 0) { c.hx = 0; c.hz = 0; c.flat = 0.55; c.rx = c.rz = 0; } }
      if (c.held) ; else if (c.vy || c.y > 0) { c.vy -= 24 * dt; c.y += c.vy * dt; c.rz += c.vrz * dt; c.rx += c.vrx * dt; if (c.y <= 0) { c.y = 0; c.vy = c.vy < -3 ? -c.vy * 0.28 : 0; c.vrx = c.vrz = 0; } c.dirty = true; } else if (c.rz || c.rx) { const k = Math.exp(-10 * dt); c.rz = Math.abs(c.rz) < 0.003 ? 0 : c.rz * k; c.rx = Math.abs(c.rx) < 0.003 ? 0 : c.rx * k; c.dirty = true; }
      if (c.alarm > 0) { c.alarm -= dt; c.dirty = true; } if (c.dirty) { this.setCar(i); c.dirty = false; }
    });
    for (const m of [this.carMesh, this.heads, this.tails]) m.instanceMatrix.needsUpdate = true;
  }
  /** Puts every car, lamp and tree back for a rematch. */
  restore() { this.lifted = null; this.cars.forEach((c, i) => { Object.assign(c, c.home, { y: 0, vy: 0, v: 0, rx: 0, rz: 0, vrx: 0, vrz: 0, flat: 0, alarm: 0, held: 0, hx: 0, hz: 0 }); this.setCar(i); }); this.lamps.forEach((l, i) => { if (l.down) { l.down = 0; this.setLamp(i); } }); this.trees.forEach((t, i) => { if (!t[3]) { t[3] = t[4]; this.treeMesh.setMatrixAt(i, mat(t[0], t[1], t[2], t[3], t[3], t[3], i)); } }); this.treeMesh.instanceMatrix.needsUpdate = true; }
  mood(p, env) { this.ground.envMap = env; this.ground.envMapIntensity = p.env * 0.45; cityUniforms.uLit.value = p.lit; cityUniforms.uWet.value = p.wet; cityUniforms.uNight.value = p.night; this.poolMat.opacity = 0.34 * p.night; this.bulbMat.color.set('#ffc27a').multiplyScalar(lerp(0.6, 6, p.night)); this.headMat.color.set('#fff2d8').multiplyScalar(lerp(1.4, 6, p.night)); this.sea.color.set(p.sea); }
}
