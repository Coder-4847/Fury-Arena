// Draws the planned city: facades with ray-traced fake rooms, wet streets, traffic, lamps and trees.
import * as THREE from 'three';
import { rng, clamp, lerp } from '../core/math.js';
import { box, cyl, plate } from '../mech/kit.js';
import { signAtlas, glowDot, SIGN_COLS, SIGN_ROWS } from '../render/textures.js';
import { Breakage } from './breakage.js';
import { Crowd } from './crowd.js';
import { planPlace, landAt, PLACES } from './places.js';
import { Wilds } from './wilds.js';
import { Solids, PITCH, BLOCK, HALF, TIER, FLOOR, EDGE, QUAY } from './layout.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
export const mat = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
export const cityUniforms = { uLit: { value: 0.45 }, uWet: { value: 1 }, uTime: { value: 0 }, uNight: { value: 1 }, uSnow: { value: 0 }, uPlace: { value: 0 }, uSeeA: { value: new THREE.Vector4(0, 0, 0, 0) }, uSeeB: { value: new THREE.Vector4(0, 0, 0, 0) } };
/** Dissolves whatever stands between the camera and a fighter (xyz = chest, w = clear radius, 0 = off). */
const SEE = 'uniform vec4 uSeeA, uSeeB; varying vec3 vWs; float seeOne(vec4 s){ if (s.w < .5) return 0.; vec3 l = s.xyz - cameraPosition; float n = length(l); l /= n; vec3 q = vWs - cameraPosition; float t = dot(q, l); float d = length((q - l * t) * vec3(1., .62, 1.)); return smoothstep(s.w, s.w * .62, d) * smoothstep(n - 15., n - 24., t); } void seeThrough(){ float k = max(seeOne(uSeeA), seeOne(uSeeB)); if (k > .01) { vec2 p = floor(mod(gl_FragCoord.xy, 4.)); float b = fract((p.x * 7. + p.y * 11. + p.x * p.y * 5.) / 16. + .03); if (k * 1.04 > b) discard; } }';
const glassy = (m) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was?.call(m, s, r); s.uniforms.uSeeA = cityUniforms.uSeeA; s.uniforms.uSeeB = cityUniforms.uSeeB; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWs;').replace('#include <project_vertex>', '#include <project_vertex>\nvWs = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SEE).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nseeThrough();'); }; return m; };
const HASH = 'float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1)),f.x),f.y); }';

export function merge(list, colors) {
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
export const moved = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.clone().applyMatrix4(mat(x, y, z, 1, 1, 1, ry, rx, rz));

function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, cityUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; attribute vec2 aRuin; flat varying vec2 vRuin; float bitOf(float m, float b){ return step(.5, mod(floor(m / b), 2.)); } attribute float aTrim; flat varying float vTrim; flat varying vec4 vInfo; varying vec3 vL, vLN, vVD, vWp; varying float vWy; vec3 craggy(vec3 p){ float h = floor(p.y / 7.3 + .5 * sin(p.x * .11 + p.z * .13)); return vec3(.55 * sin(h * 2.4) + .8 * sin(p.z * .43 + 1.7) + .55 * sin(p.y * .81 + p.z * .9 + p.x * .35), 1.1 * sin(p.x * .27 + p.z * .31), .55 * sin(h * 3.7 + 2.) + .8 * sin(p.x * .39) + .55 * sin(p.y * .77 - p.x * .85 + p.z * .3)) * 1.25; }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRuin = aRuin; if (aTrim > .5) { vec2 lo = -5. + .3 * vec2(bitOf(aRuin.x, 1.), bitOf(aRuin.x, 4.)), hi = 5. - .3 * vec2(bitOf(aRuin.x, 2.), bitOf(aRuin.x, 8.)); if (lo.x > -5.) transformed.x = max(transformed.x, lo.x); if (lo.y > -5.) transformed.z = max(transformed.z, lo.y); if (hi.x < 5.) transformed.x = min(transformed.x, hi.x); if (hi.y < 5.) transformed.z = min(transformed.z, hi.y); }
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        if (aInfo.x > 5.5 && aInfo.x < 6.5) { vec3 rp = position + vec3(aInfo.y * 10., aInfo.z * ${TIER.toFixed(2)}, aInfo.w * 10.); transformed += craggy(rp) * (rp.y < .1 ? vec3(1., 0., 1.) : vec3(1.)); }
        vL = position * sc; vLN = normal; vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vInfo = aInfo; vTrim = aTrim; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vWy = wp.y;
        vVD = (wp.xyz - cameraPosition) * mat3(instanceMatrix[0].xyz / sc.x, instanceMatrix[1].xyz / sc.y, instanceMatrix[2].xyz / sc.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec4 vInfo; flat varying vec2 vRuin; flat varying float vTrim; varying vec3 vL, vLN, vVD, vWp; varying float vWy; float bitOf(float m, float b){ return step(.5, mod(floor(m / b), 2.)); } uniform float uLit, uWet, uTime, uNight, uSnow; ${HASH} float gR, gM; vec3 gE;`)
      .replace('#include <map_fragment>', `
        float style = floor(vInfo.x + .5), seed = vInfo.y * 91.7, tier = vInfo.z, tone = vInfo.w; gE = vec3(0.); gM = 0.; gR = .86;
        vec3 an = abs(vLN); bool dark = vRuin.x > 63.5; float hurt = vRuin.y, tornF = an.y > .6 ? bitOf(vRuin.x, vLN.y > 0. ? 16. : 32.) : an.x > .5 ? bitOf(vRuin.x, vLN.x < 0. ? 1. : 2.) : bitOf(vRuin.x, vLN.z < 0. ? 4. : 8.);
        vec3 wN = normalize(cross(dFdx(vWp), dFdy(vWp)));
        if (style > 5.5 && style < 6.5) {
          vec3 q = vL + vec3(vInfo.y * 10., tier * ${TIER.toFixed(2)}, vInfo.w * 10.); float a = vn(q.xz * .19 + q.y * .13), b2 = vn(vec2(q.x + q.z, q.y * 2.6) * .33), c2 = vn((q.xy + q.z) * 1.9), strata = vn(vec2(q.y * .8 + a * 3., 3.)), ck = abs(vn(vec2(q.x - q.z, q.y * .5) * .42) - .5);
          diffuseColor.rgb = mix(vec3(.15, .15, .16), vec3(.33, .31, .29), a * .55 + strata * .45) * (.62 + .5 * c2) * mix(.42, 1., smoothstep(.0, .07, ck)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .22, .12), .5 * smoothstep(.62, .8, b2) * smoothstep(.1, .5, wN.y)); if (hurt > .05 || vRuin.x > .5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .47, .43) * (.5 + .7 * c2), clamp(hurt + .35 * tornF, 0., .8)); gR = .95;
        } else if (style > 6.5) { float rib = .5 + .5 * sin(vL.y * 9.), rust = smoothstep(.55, .8, vn(vec2(atan(vL.z, vL.x) * 3., vWy * .12 + seed))) * step(tone, .95); diffuseColor.rgb = mix(vec3(.62, .64, .65) * min(tone, 1.15) * (.86 + .14 * rib), vec3(.34, .17, .09), rust * .7) * (1. - .5 * hurt); gR = .42; gM = tone > 1. ? .1 : .55; }
        else if (vTrim > 1.5) { vec2 t = vec2(an.x > an.z ? vL.z : vL.x, vL.y) * vec2(1.4, 2.6); t.x += .5 * mod(floor(t.y), 2.); vec2 tf = fract(t); float soft = smoothstep(.2, .9, fwidth(t.y)); vec3 tile = style > 4.5 ? vec3(.17, .16, .16) : fract(seed * 3.) < .4 ? vec3(.3, .13, .08) : fract(seed * 3.) < .75 ? vec3(.11, .12, .14) : vec3(.2, .16, .13); diffuseColor.rgb = tile * tone * mix(.72 + .4 * h2(floor(t) + seed), .9, soft) * mix(mix(.5, 1., smoothstep(0., .25, tf.y)), .85, soft) * (1. - .6 * hurt); gR = mix(.88, .5, uWet); }
        else if (an.y > .6 && (tornF > .5 || vLN.y < 0.)) { float g = vn(vL.xz * 1.1 + seed) * .6 + vn(vL.xz * 5. + seed) * .4; vec2 rm = abs(fract(vL.xz / 5. + .5) - .5); diffuseColor.rgb = mix(vec3(.3, .285, .26), vec3(.16, .12, .1), step(.55, h2(floor(vL.xz / 5. + .5) + seed))) * (.35 + .8 * g) * mix(.55, 1., smoothstep(.01, .035, min(rm.x, rm.y))); gR = .95; }
        else if (tornF > .5 && vTrim < .5) {
          // Cutaway: slab edges, party walls and bare rooms running back into the dark.
          bool xf = an.x > .5; float sgn = xf ? sign(vLN.x) : sign(vLN.z); vec2 f = vec2((xf ? vL.z : vL.x) + 500., vL.y), cs = vec2(5., 3.5), id = floor(f / cs), u = fract(f / cs); float rag = vn(f * 1.3 + seed) * .07, hr = h2(id + seed + sgn * 3.);
          vec3 d = normalize(vVD); vec3 rd = vec3(xf ? d.z : d.x, d.y, max(.02, -(xf ? d.x : d.z) * sgn)); vec2 pr = u * cs; float dep = 5. + hr * 4.; float tx = ((rd.x > 0. ? cs.x : 0.) - pr.x) / (abs(rd.x) < 1e-3 ? 1e-3 : rd.x), ty = ((rd.y > 0. ? cs.y : 0.) - pr.y) / (abs(rd.y) < 1e-3 ? 1e-3 : rd.y), tz = dep / rd.z, t = min(tz, min(abs(tx), abs(ty))); vec3 hp = vec3(pr, 0.) + rd * t;
          vec3 paint = hr < .3 ? vec3(.42, .38, .3) : hr < .55 ? vec3(.25, .33, .35) : hr < .8 ? vec3(.4, .27, .22) : vec3(.36, .36, .34); vec3 room = (tz <= t + .001 ? paint : abs(ty) <= t + .001 ? vec3(.2, .18, .16) : paint * .75) * (.55 + .5 * vn(hp.xy * 1.6 + hp.z + seed)); if (tz <= t + .001 && abs(hp.x - 1.4) < .55 && hp.y < 2.3) room *= .12; room *= mix(.95, .12, clamp(hp.z / 8., 0., 1.));
          float edge = max(step(u.y, .1 + rag), step(1. - .03 - rag * .4, u.y)), pw = max(step(u.x, .03 + rag * .5), step(.97 - rag * .5, u.x)); diffuseColor.rgb = mix(mix(room, vec3(.33, .3, .27) * (.6 + .6 * vn(f * 3.)), pw), vec3(.42, .4, .37) * (.55 + .7 * vn(f * vec2(2.4, 9.))), edge); gR = .96;
          if (!dark && h2(id + seed * 1.7) > .72) gE = room * vec3(1.6, 1.15, .7) * (1. - edge) * (1. - pw);
        }
        else if (an.y > .6) { float g = vn(vL.xz * 1.7 + seed) * .5 + vn(vL.xz * .35 + seed) * .5; diffuseColor.rgb = vec3(.085, .088, .095) * (.6 + g); gR = mix(.95, .12, uWet * smoothstep(.5, .72, vn(vL.xz * .22 + seed * 3.))); }
        else {
          bool xf = an.x > .5; float sgn = xf ? sign(vLN.x) : sign(vLN.z); vec2 f = vec2((xf ? vL.z : vL.x) + 500., vL.y + tier * ${TIER.toFixed(2)});
          bool cosy = style > 3.5, shop = f.y < 4.2 && tier > -.5 && !cosy; float cols = style < .5 ? 2.5 : style < 1.5 ? 3.3333 : style < 2.5 ? 3.3333 : 5.;
          vec2 cs = shop ? vec2(5., 4.2) : vec2(cols, ${FLOOR.toFixed(1)}); vec2 c = f / cs, id = floor(c), u = fract(c), aa = fwidth(c) + .001;
          vec4 fr = shop ? vec4(.05, .95, .06, .7) : style < .5 ? vec4(.025, .975, .1, .97) : style < 1.5 ? vec4(.16, .84, .24, .82) : style < 2.5 ? vec4(.27, .73, .24, .8) : style < 4.5 ? vec4(.3, .7, .3, .78) : style < 5.5 ? vec4(2., 2., 2., 2.) : vec4(0., 1., .3, .84);
          float far = smoothstep(.35, 1.2, max(aa.x, aa.y));
          float win = smoothstep(fr.x - aa.x, fr.x + aa.x, u.x) * smoothstep(fr.y + aa.x, fr.y - aa.x, u.x) * smoothstep(fr.z - aa.y, fr.z + aa.y, u.y) * smoothstep(fr.w + aa.y, fr.w - aa.y, u.y);
          win = mix(win, (fr.y - fr.x) * (fr.w - fr.z), far); if (vTrim > .5) win = 0.;
          vec2 rid = id + vec2(seed + (xf ? 17. : 0.) + sgn * 5., seed * .37); float h = h2(rid), h3 = h2(rid + 7.7), floorLit = h2(vec2(seed + 3., id.y));
          float fill = style < .5 || style > 2.5 ? uLit * (floorLit > .55 ? 1.5 : .35) : uLit * .72; if (dark) fill = 0.; bool smashed = !dark ? h3 < hurt * .9 : h3 < .12 + hurt; bool lit = h < fill || (shop && !dark && h < .5 + uNight * .4); if (smashed) lit = false;
          vec3 wall = style < .5 ? vec3(.17, .2, .23) : style < 1.5 ? vec3(.44, .43, .4) : style < 2.5 ? mix(vec3(.36, .17, .12), vec3(.42, .3, .21), step(.5, fract(seed))) : vec3(.33, .35, .36); if (cosy) { float sd = fract(seed * 1.7); wall = style > 4.5 ? vec3(.33, .055, .04) : tone < .65 ? vec3(.3, .17, .09) : sd < .25 ? vec3(.62, .6, .54) : sd < .45 ? vec3(.34, .42, .47) : sd < .65 ? vec3(.58, .5, .34) : sd < .82 ? vec3(.36, .43, .33) : vec3(.42, .2, .15); float bd = fract((style > 4.5 ? f.x : f.y) * (style > 4.5 ? 1.1 : 2.4)); wall *= mix(mix(.6, 1., smoothstep(0., .14, bd)), .93, smoothstep(.2, .8, fwidth(f.y * 2.4))); vec2 wu = abs(u - vec2(.5, .54)); if (style < 4.5 && max(wu.x - .2, wu.y - .24) < .055) wall = vec3(.72, .7, .66); if (style > 4.5) { vec2 dr = vec2(abs(mod(f.x, 10.) - 5.), f.y); if (dr.y < 7. && dr.x < 3.6) { float x1 = abs(dr.x / 3.6 - dr.y / 7.), x2 = abs(dr.x / 3.6 - 1. + dr.y / 7.); wall = min(x1, x2) < .06 || dr.x > 3.3 || dr.y > 6.6 ? vec3(.68, .66, .6) : wall * .75; } } } wall *= tone < .65 ? 1. : tone; if (hurt > .05) { float ck = abs(vn(f * .5 + seed) - .5) + abs(vn(f * 1.7) - .5) * .35; wall *= mix(1., .3, hurt * smoothstep(.09, .0, ck)) * mix(1., .62, hurt * vn(f * .23 + 7.)); }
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
          if (smashed) diffuseColor.rgb = mix(diffuseColor.rgb, room * .13, win); gR = mix(mix(.9, .55, uWet), smashed ? .9 : .07, win); gM = smashed ? 0. : win * (style < .5 ? .72 : .35);
          if (lit) gE = room * tint * win * blind * (shop ? 1.5 : .95) * mix(.28, 1., uNight); else gE = room * vec3(.35, .45, .55) * win * .035;
          if (shop && vTrim < .5 && u.y > .74 && u.y < .93 && !dark) { vec3 sg = .5 + .5 * cos(6.283 * (h2(vec2(id.x, seed)) + vec3(0., .33, .67))); diffuseColor.rgb = sg * .3; gE += sg * sg * .85 * mix(.15, 1., uNight) * step(.3, h2(vec2(id.x + 3., seed))); }
        }
        { float up = style > 5.5 && style < 6.5 ? wN.y : vLN.y, sn = uSnow * smoothstep(.38, .72, up + .25 * vn(vWp.xz * .5)) * (1. - .8 * hurt); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .9), sn); gR = mix(gR, .7, sn); gM *= 1. - sn; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vInfo.x > 5.5 && vInfo.x < 6.5) { vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); vec2 sq = vec2(vWp.x + vWp.z, vWp.y * 1.7); float r0 = vn(sq * .7) + .5 * vn(sq * 2.1), rx = vn((sq + vec2(.25, 0.)) * .7) + .5 * vn((sq + vec2(.25, 0.)) * 2.1), ry = vn((sq + vec2(0., .25)) * .7) + .5 * vn((sq + vec2(0., .25)) * 2.1); normal = normalize(mix(normal, fn, .72) + (viewMatrix * vec4((r0 - rx) * .7, (r0 - ry), (r0 - rx) * .7, 0.)).xyz * 1.6 * clamp(1.4 - length(vViewPosition) / 420., 0., 1.)); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = gE;');
  };
  return m;
}

function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, cityUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz; vGN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW, vGN; uniform float uSnow, uPlace, uWet, uTime, uNight; ${HASH} float gR; float gP;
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
        float still = 0.; if (uPlace > .5) {
          float big = vn(w * .021), tuft = vn(w * 2.3), slope = 1. - normalize(vGN).y; vec3 grass = mix(vec3(.055, .085, .03), vec3(.12, .14, .05), big * .6 + tuft * .4) * (.7 + .5 * fine);
          if (uPlace < 1.5) {
            float rd = min(abs(ax - ${PITCH / 2}.), abs(az - ${PITCH / 2}.)); if (town && !inside && rd > 9.) { col = rd < 9.7 ? vec3(.3, .29, .27) * (.7 + .4 * n) : grass; gR = .95; }
            if (!town) col = mix(grass, vec3(.05, .07, .035), smoothstep(.4, .7, vn(w * .03))); else if (inside) { float e = H - max(ax, az); if (e > 3.4 || b == vec2(0.)) { float mow = step(.5, fract((h2(b) > .5 ? w.x : w.y) / 5.)); col = grass * (1. + .22 * mow); gR = .95; }
              if (b == vec2(0.)) { vec2 a = abs(q); float line = max(max(ln(a.x - 28., .3) * step(a.y, 40.), ln(a.y - 40., .3) * step(a.x, 28.)), max(ln(a.y, .3) * step(a.x, 28.), ln(length(q) - 9., .3))); line = max(line, max(ln(a.x - 14., .3) * step(28., a.y) * step(a.y, 40.), ln(a.y - 28., .3) * step(a.x, 14.))); col = mix(col, vec3(.6), line * .8); } }
          } else {
            float rx = w.x - ${PITCH / 2}. - (vn(vec2(w.y * .012, 4.)) - .5) * 0., rz = w.y + ${PITCH / 2}.; bool main_ = abs(rx) < 9.5 && uPlace < 3.5, lane = abs(rz) < 4.5 && uPlace > 2.5;
            if (uPlace > 2.5) {
              float id = h2(b + vec2(2.3, 7.7)), ang = h2(b + 5.1) > .5 ? w.x : w.y; vec2 fq = abs(q); float head = max(fq.x, fq.y); float row = fract(ang / 3.2), rs = smoothstep(.15, .9, fwidth(ang / 3.2)), rw = mix(smoothstep(.0, .35, row) * smoothstep(1., .65, row), .55, rs);
              vec3 crop = id < .34 ? mix(vec3(.36, .27, .1), vec3(.46, .36, .15), rw) * (.75 + .4 * tuft) : id < .52 ? mix(vec3(.1, .062, .038), vec3(.17, .11, .07), rw) * (.8 + .3 * fine) : id < .66 ? mix(vec3(.05, .07, .03), mix(vec3(.42, .34, .04), vec3(.3, .16, .36), step(.6, h2(b + 1.7))), rw * smoothstep(.3, .6, tuft)) : id < .8 ? mix(vec3(.09, .06, .035), vec3(.09, .15, .04), rw) : grass * 1.15;
              col = head > 66. ? grass * .9 : crop; if (length(w) < 46. + big * 14.) col = mix(grass * 1.1, vec3(.17, .13, .08), smoothstep(.45, .7, vn(w * .06))); if (lane && !main_) col = mix(vec3(.2, .155, .1), grass, max(smoothstep(2.6, 4.5, abs(rz)), .5 * smoothstep(.7, .2, abs(rz)))) * (.75 + .5 * n); gR = .96;
              if (length((w - vec2(-60., -175.)) * vec2(1., 1.5)) < 38. + 9. * vn(w * .06)) { col = vec3(.03, .05, .055); still = 1.; }
            } else {
              float rockk = smoothstep(.16, .42, slope + .12 * (tuft - .5)); col = mix(mix(vec3(.12, .115, .1), grass * .8, smoothstep(.35, .65, big)), vec3(.17, .165, .17) * (.55 + .8 * vn(vec2(w.x + w.y, vW.y) * .12)) * (.7 + .5 * tuft), rockk);
              float sn = uSnow * smoothstep(.34, .5, vn(w * .03) * .55 + tuft * .16 + .3) * (1. - .85 * rockk); if (abs(rx) < 9.5) sn *= smoothstep(2.4, 9., abs(rx)) * .9 + .1 * step(.6, tuft); col = mix(col, vec3(.72, .77, .85) * (.86 + .14 * fine) * (.92 + .1 * vn(w * .3)), sn); gR = mix(.95, .62, sn);
              float lk = length(w * vec2(1., 1.12)) - 60. - 14. * vn(w * .035 + 2.); if (lk < 0. && abs(rx) > 11.) { float c1 = abs(vn(w * .11) - .5), c3 = abs(vn(w * .33 + 7.) - .5), cr = max(smoothstep(.018, .0, c1), .6 * smoothstep(.02, .0, c3)); col = mix(vec3(.1, .2, .25), vec3(.3, .42, .47), .6 * vn(w * .05) + .3 * tuft); col = mix(col, vec3(.72, .8, .86), max(cr, uSnow * smoothstep(.52, .7, vn(w * .07 + 3.)))); gR = mix(.12, .5, cr); still = .6 * (1. - cr) * smoothstep(0., -4., lk); }
            }
            if (main_) { float a = abs(rx); vec3 tar = vec3(.075) * (.75 + .5 * n) * (.88 + .24 * fine); tar = mix(tar, vec3(.6, .57, .5), .8 * max(ln(a - .3, .12), ln(a - 8.4, .14)) * smoothstep(.2, .55, n)); float cover = uPlace < 2.5 ? uSnow * .75 * smoothstep(.4, .7, vn(w * vec2(.5, .07))) : 0.; col = mix(tar, col, max(smoothstep(8.8, 9.5, a), cover)); gR = .9; }
          }
          float s2 = uPlace > 1.5 && uPlace < 2.5 ? 0. : uSnow * smoothstep(.3, .6, vn(w * .05) * .6 + tuft * .2 + .25); col = mix(col, vec3(.74, .79, .87), s2);
        } else { float s2 = uSnow * smoothstep(.36, .62, vn(w * .07) * .6 + fine * .15 + (inside ? .28 : .1)); col = mix(col, vec3(.7, .75, .83), s2 * .92); }
        gP = uWet * smoothstep(.5, .66, vn(w * .045) * .62 + vn(w * .21) * .38 + (inside ? -.05 : .02)); col *= mix(1., .55, uWet * .55 + gP * .4); gP *= uPlace > .5 && (inside || !town || uPlace > 1.5) ? .3 : 1.; gP = max(gP, still); gR = mix(mix(gR, .48, uWet), .05, gP); diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gP * .5;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 rp = vW.xz * .8; float tt = uTime * 1.6; vec2 g = vec2(0.); for (int i = 0; i < 2; i++) { vec2 c = floor(rp) + .5; float ph = fract(tt + h2(c + float(i) * 9.)); vec2 o = rp - c - (vec2(h2(c + 3.), h2(c + 5.)) - .5) * .5; float r = length(o) + 1e-3; g += o / r * sin((r - ph * .7) * 26.) * exp(-abs(r - ph * .7) * 13.) * (1. - ph); rp = rp * 1.31 + 4.; }
          float fade = clamp(1. - length(vViewPosition) / 170., 0., 1.); normal = normalize(normal + (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz * .16 * gP * fade); }`);
  };
  return m;
}

export class City {
  constructor(scene, place = 'city', seed = 20) { this.scene = scene; this.seed = seed; this.time = 0; this.load(place); }
  /** Raises an arena, clearing away whichever one stood here before. */
  load(place) {
    if (!PLACES[place]) place = 'city'; if (this.group) { this.scene.remove(this.group); this.group.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); m.isInstancedMesh && m.dispose(); for (const q of [m.material].flat()) if (q !== this.crowdMat) q.dispose(); }); }
    const seed = this.seed; this.place = place; this.kind = PLACES[place]; cityUniforms.uPlace.value = this.kind.code; this.r = rng(seed + 100); this.plan = planPlace(place, seed); this.solids = new Solids(this.plan.buildings); this.group = new THREE.Group(); this.scene.add(this.group); this.well = this.lifted = null; this.breakage = new Breakage(this); for (const b of this.plan.buildings) b.parts = [];
    this.boxes = []; this.flora = []; this.spinners = []; this.sea = null; this.buildFacades(); this.buildGround(); this.buildRoofs(); this.buildSigns(); this.buildStreet(); this.buildTraffic(); if (place === 'city') this.buildHarbour(); this.wilds = new Wilds(this); this.flushBoxes(); this.buildInsides(); this.crowd = new Crowd(this); return this;
  }
  /** Per-cell shader data. Rock carries its grid position so its grain runs unbroken from cell to cell. */
  info(b, p) { return b.style === 6 ? [6, p.x / 10, p.y, p.z / 10] : [b.style, b.seed, p.y, b.tone]; }
  groundAt(x, z, below) { return this.solids.groundAt(x, z, below); }
  collide(p, r, v) { return this.solids.collide(p, r, v); }
  ray(o, d, m, pad) {
    let t = this.solids.ray(o, d, m, pad); if (this.place === 'city' || Math.max(Math.abs(o.x + d.x * t), Math.abs(o.z + d.z * t)) < EDGE) return t;
    for (let s = 8; s < t; s += 9) if (o.y + d.y * s < landAt(this.place, o.x + d.x * s, o.z + d.z * s) + 4) return Math.max(0, s - 9); return t;
  }
  fence(p, v) { this.solids.fence(p, v); }
  get ruins() { return this.breakage.ruins; }
  /** Things giants do to buildings. m is any body with pos, radius and tall. */
  plough(m, dir, speed) { return this.ruins.plough(m.pos, dir, m.radius, m.tall, speed); }
  breakFloor(m) { return this.ruins.floor(m.pos, m.radius * 0.8, 9) !== 0; }
  strain(m, dt) { this.ruins.floor(m.pos, m.radius * 0.6, dt * 0.42); }
  blast(p, r, dmg, vel) { return this.ruins.blast(p, r, dmg, vel); }
  /** Tells the shader who must stay visible. */
  reveal(a, b) { const set = (u, m) => m ? u.value.set(m.pos.x, m.pos.y + (m.big ? 30 : 44), m.pos.z, 34) : u.value.setW(0); set(cityUniforms.uSeeA, a); set(cityUniforms.uSeeB, b); }
  /** Closest wall within reach of a walk, for opponents looking for something to throw. */
  nearestWall(p, max = 75) { let best = null, d0 = max; for (const b of this.solids.near(p.x, p.z, max)) { if (b.standing < 8 || b.doom || b.ny < 3) continue; const x = clamp(p.x, b.x - b.hx, b.x + b.hx), z = clamp(p.z, b.z - b.hz, b.z + b.hz), d = Math.hypot(x - p.x, z - p.z); if (d < d0) { d0 = d; best = { x, z }; } } return best; }
  canRip(m) { return !m.big && !!this.ruins.graspable(m.pos, m.yaw, m.radius); }
  rip(m) { return this.ruins.rip(m.pos, m.yaw, m.radius); }
  letGo(P, v, by) { this.ruins.letGo(P, v, by); }
  shatter(P, v) { if (!P.dead) this.ruins.shatter(P, v); }
  /** Ties a drawn instance to the building cell it sits on, so they move and break together. */
  tie(b, i, y, k, mesh, n, face) { const c = this.ruins.id(b, clamp(i, 0, b.nx - 1), clamp(y, 0, b.ny - 1), clamp(k, 0, b.nz - 1)), base = new THREE.Matrix4(); mesh.getMatrixAt(n, base); const L = b.parts[c] ||= { list: [], frills: {} }, it = { mesh, i: n, base }; L.list.push(it); if (face) L.face = it; }
  /** Same, finding the cell from a position. */
  tieAt(b, x, y, z, mesh, n) { this.tie(b, Math.floor((x - b.x + b.hx) / 10), Math.floor(y / TIER), Math.floor((z - b.z + b.hz) / 10), mesh, n); }
  crate(x, y, z, sx, sy, sz, color, ry = 0, on = null, ay = y - 1) { this.boxes.push([mat(x, y + sy / 2, z, sx, sy, sz, ry).clone(), new THREE.Color(color), on && [on, x, ay, z]]); }
  inst(geo, material, n, shadow = true) { const m = new THREE.InstancedMesh(geo, material, Math.max(1, n)); m.count = n; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m; }

  buildFacades() {
    const T = TIER, core = slab(9.7, T, 9.7, 0, T / 2, 0, 'xXYyzZ', 0), smoothG = [core], ledge = [core], r = this.r;
    for (let i = 0; i < 3; i++) { ledge.push(slab(10.35, 0.42, 10.35, 0, i * FLOOR + 0.24, 0)); smoothG.push(slab(9.86, 0.2, 9.86, 0, i * FLOOR + 0.1, 0, 'xXzZ')); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) ledge.push(slab(1, T, 1, x * 4.6, T / 2, z * 4.6, (x > 0 ? 'X' : 'x') + (z > 0 ? 'Z' : 'z')));
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { smoothG.push(slab(0.16, T, 0.4, -3.75 + i * 2.5, T / 2, q * 4.95, 'xX' + (q > 0 ? 'Z' : 'z')), slab(0.4, T, 0.16, q * 4.95, T / 2, -3.75 + i * 2.5, 'zZ' + (q > 0 ? 'X' : 'x'))); }
    const roof = (turn) => {
      // Two storeys of wall under half a gable each way. Overhanging tiles are trim 2.
      const tri = (pts, trim) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); g.userData.trim = trim; if (turn) { g.rotateY(Math.PI / 2); } return g; }, y0 = 6.7, y1 = 11.4, o = 5.7, e = 5;
      const quad = (a, b, c, d, t) => tri([a, b, c, a, c, d], t); return merge([slab(9.8, 7, 9.8, 0, 3.5, 0, 'xXyzZ', 0), ...[1, -1].flatMap((s) => [quad(...(s > 0 ? [[-e, y0, o], [e, y0, o], [e, y1, 0], [-e, y1, 0]] : [[e, y0, -o], [-e, y0, -o], [-e, y1, 0], [e, y1, 0]]), 2), quad(...(s > 0 ? [[e, y0 - 0.5, o], [-e, y0 - 0.5, o], [-e, y1 - 0.5, 0], [e, y1 - 0.5, 0]] : [[-e, y0 - 0.5, -o], [e, y0 - 0.5, -o], [e, y1 - 0.5, 0], [-e, y1 - 0.5, 0]]), 2), quad([-e, y0 - 0.5, s * o], [e, y0 - 0.5, s * o], [e, y0, s * o], [-e, y0, s * o], 2), quad([e, y0 - 0.5, s * o], [-e, y0 - 0.5, s * o], [-e, y0, s * o], [e, y0, s * o], 2), tri(s > 0 ? [[4.9, 6.9, 4.9], [4.9, 6.9, -4.9], [4.9, 11.1, 0]] : [[-4.9, 6.9, -4.9], [-4.9, 6.9, 4.9], [-4.9, 11.1, 0]], 0)])]);
    };
    const rockG = new THREE.BoxGeometry(10.2, T + 0.2, 10.2, 3, 3, 3).toNonIndexed(); rockG.translate(0, T / 2, 0); rockG.userData.trim = 0; const tube = new THREE.CylinderGeometry(4.95, 4.95, T, 22).toNonIndexed(); tube.translate(0, T / 2, 0); tube.userData.trim = 0;
    const geos = [merge(smoothG), merge(ledge), merge([slab(10, T, 10, 0, T / 2, 0, 'xXYzZ', 0)]), roof(false), roof(true), merge([rockG]), merge([tube])], bins = new Map(); this.cells = 0;
    const put = (geo, x, z, item) => { const k = geo !== 2 ? `${geo}|${Math.round(x / 280)}|${Math.round(z / 280)}` : `2|${Math.sign(Math.round(x / 700))}|${z > -500 ? 1 : 0}`; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(item); this.cells++; };
    const R = this.ruins; for (const b of this.plan.buildings) for (let c = 0; c < b.was.length; c++) { if (!b.was[c]) continue; const p = R.at(b, c); if (![[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0]].some((s) => R.beside(b, c, s) < 0)) continue; const it = [p.x, p.y * T, p.z, 1, 1, 1, ...this.info(b, p)]; it[3] = it[5] = b.slim || 1; it.from = [b, p.i, p.y, p.k]; const top = p.y === b.ny - 1;
      if (b.style === 6) { // Knock the corners off and break up the skyline, or a spire looks like an office block.
        const side = (s) => R.beside(b, c, s) < 0, ex = side([1, 0, 0]) - side([-1, 0, 0]), ez = side([0, 0, 1]) - side([0, 0, -1]), h = Math.abs(Math.sin(p.x * 1.7 + p.z * 2.3 + p.y)), open = side([0, 1, 0]); if (ex && ez) { it[0] -= ex * (2.6 + h); it[2] -= ez * (2.6 + h); it.turn = 0.785 + (h - 0.5) * 0.5; it[3] = it[5] = 0.96; } else if (ex || ez) { it[0] += ex * (h * 2.6 - 1.3); it[2] += ez * (h * 2.6 - 1.3); it.turn = (h - 0.5) * 0.35; it[3] = it[5] = 1.06; } if (open) { it[4] = 0.55 + h * (ex && ez ? 0.5 : 1.1); }
      } put(b.style === 6 ? 5 : b.style === 7 ? 6 : b.style > 3 ? (top ? (b.ridge === 'x' ? 3 : 4) : 2) : b.style === 0 || b.style === 3 ? 0 : 1, b.x, b.z, it); }
    this.cellGeos = geos;
    // Skyline past the playable blocks: one stretched cell per tower.
    if (this.place === 'city') for (let i = -9; i <= 9; i++) for (let k = -9; k <= 3; k++) {
      if (Math.max(Math.abs(i), Math.abs(k)) <= HALF) continue;
      for (let n = 0; n < 2; n++) { const w = r.range(2.2, 4.5), d = r.range(2.2, 4.5), h = Math.round(r.range(3, 9) * (r.chance(0.2) ? 2 : 1)), x = i * PITCH + (n ? 24 : -24) + r.range(-6, 6), z = k * PITCH + (r.chance(0.5) ? 22 : -22); put(2, x, z, [x, 0, z, w, h, d, r.pick([0, 1, 1, 3]), r(), -1, r.range(0.6, 1)]); }
    }
    // One mesh per district so off-screen and unlit districts cost nothing.
    const material = this.facade = glassy(facadeMaterial());
    for (const [key, list] of bins) {
      const geo = geos[+key[0]].clone(), info = new Float32Array(list.length * 4), m = this.inst(geo, material, list.length, !!list[0].from);
      list.forEach((c, i) => { m.setMatrixAt(i, mat(...c.slice(0, 6), c.turn || 0)); info.set(c.slice(6), i * 4); if (c.from) this.tie(...c.from, m, i, true); }); geo.setAttribute('aRuin', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2)); geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4)); m.computeBoundingSphere(); m.frustumCulled = true;
    }
  }
  /** Pools for what only shows once a building is open: inner cells and ragged slab edges with rebar. */
  buildInsides() {
    const cells = [0, 1, 5].map((k) => { const n = k === 5 ? (this.place === 'mountains' ? 1500 : 1) : this.place === 'mountains' ? 300 : 1500, g = this.cellGeos[k].clone(); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aRuin', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); return this.inst(g, this.facade, n); });
    const r = rng(31), parts = [], cols = []; for (let f = 0; f < 3; f++) { const y = f * FLOOR + 0.2; let x = -4.85; while (x < 4.6) { const w = r.range(1.1, 2.9), e = Math.min(4.85, x + w), o = r.range(0.2, r.chance(0.35) ? 3.4 : 1.5), s = plate([[x, -0.4], [e, -0.4], [e, o * r.range(0.4, 1)], [(x + e) / 2, o], [x, o * r.range(0.3, 0.9)]], 0.42, 0.04); s.rotateX(Math.PI / 2); s.translate(0, y, 4.8); parts.push(s.index ? s.toNonIndexed() : s); cols.push(r.pick(['#8d887e', '#7b766d', '#999389'])); if (r.chance(0.75)) { parts.push(moved(new THREE.BoxGeometry(0.09, 0.09, o + 1.8).toNonIndexed(), (x + e) / 2, y + r.range(-0.1, 0.1) - 0.15, 4.8 + (o + 1.4) / 2, r.range(0, 0.45), r.range(-0.3, 0.3))); cols.push('#4a2b1c'); } x = e; } }
    for (let i = 0; i < 3; i++) { parts.push(moved(new THREE.BoxGeometry(0.14, r.range(2, 5), 0.14).toNonIndexed(), r.range(-4, 4), r.range(1, 7), 5.4 + r.range(0, 1.4), r.range(-0.3, 0.3), 0, r.range(-0.5, 0.5))); cols.push('#2b2f33'); }
    const frill = this.inst(merge(parts, cols), glassy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), 900); this.breakage.pools(cells, frill);
    const lump = new THREE.BoxGeometry(2, 0.9, 1.3, 2, 1, 1), lp = lump.attributes.position, key = (i) => Math.sin(lp.getX(i) * 12.9 + lp.getY(i) * 78.2 + lp.getZ(i) * 37.7); for (let i = 0; i < lp.count; i++) { const a = key(i), b = Math.sin(a * 91.7), c = Math.sin(b * 57.3); lp.setXYZ(i, lp.getX(i) + a * 0.32, lp.getY(i) + b * 0.16, lp.getZ(i) + c * 0.34); } const lumpy = lump.toNonIndexed(); lumpy.computeVertexNormals();
    const bit = [lumpy, moved(new THREE.BoxGeometry(0.05, 0.05, 1.5), 0.3, 0.05, 0.9, 0.25, 0.4), moved(new THREE.BoxGeometry(0.05, 0.05, 1.3), -0.4, 0, 0.8, -0.2, -0.3)].map((g) => g.index ? g.toNonIndexed() : g); this.chunkGeo = merge(bit, ['#fff', '#6b4030', '#6b4030']);
  }
  buildGround() {
    this.ground = groundMaterial(); if (this.place !== 'city') { const n = 170, g = new THREE.PlaneGeometry(4200, 4200, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, landAt(this.place, p.getX(i), p.getZ(i))); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.ground); m.receiveShadow = true; this.group.add(m); return; }
    const g = new THREE.Mesh(new THREE.PlaneGeometry(5200, 3000).rotateX(-Math.PI / 2), this.ground); g.position.z = QUAY - 1500; g.receiveShadow = true; this.group.add(g); }

  buildRoofs() {
    const r = this.r, beacons = [], tanks = [];
    for (const b of this.plan.buildings) {
      if (b.style > 3) continue; let below = null;
      b.tiers.forEach(([nx, nz], y) => { const next = b.tiers[y + 1]; if (!next || next[0] !== nx) { const t = (y + 1) * TIER, w = nx * 10, d = nz * 10, c = b.style === 2 ? '#4a2f26' : '#5b5d5e'; for (const s of [-1, 1]) { for (let i = 0; i < nx; i++) this.crate(b.x + (i - (nx - 1) / 2) * 10, t, b.z + s * (d / 2 - 0.4), 10, 1.5, 0.8, c, 0, b); for (let k = 0; k < nz; k++) this.crate(b.x + s * (w / 2 - 0.4), t, b.z + (k - (nz - 1) / 2) * 10, 0.8, 1.5, 10, c, 0, b); } } below = [nx, nz]; });
      const w = below[0] * 10 - 5, d = below[1] * 10 - 5, y = b.top;
      for (let i = r.int(2, 6); i--;) { const x = b.x + r.range(-w / 2 + 2, w / 2 - 2), z = b.z + r.range(-d / 2 + 2, d / 2 - 2), s = r.range(2.2, 4.4); this.crate(x, y, z, s, r.range(1.5, 2.8), s * 0.8, r.pick(['#7b8286', '#686e70', '#90918b']), 0, b); this.crate(x, y + 1.4, z, s * 0.5, 1.8, s * 0.5, '#3c4144', 0, b, y - 1); }
      if (r.chance(0.5)) this.crate(b.x + r.range(-w / 5, w / 5), y, b.z + r.range(-d / 5, d / 5), 7, 4.6, 6, '#6d6a64', 0, b);
      if (b.style === 2 && r.chance(0.75)) tanks.push([b.x + r.range(-w / 3, w / 3), y, b.z + r.range(-d / 3, d / 3), b]);
      if (b.top > 75) { const h = r.range(12, 28); this.crate(b.x, y, b.z, 0.7, h, 0.7, '#8b8f92', 0, b); this.crate(b.x, y + h * 0.55, b.z, 3.4, 0.3, 0.3, '#8b8f92', 0, b, y - 1); beacons.push([b.x, y + h + 0.6, b.z, b]); }
    }
    const legs = []; for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) legs.push(moved(box(0.3, 3.4, 0.3, 0.04), x, 1.7, z));
    const tg = merge([...legs, moved(cyl(2.5, 2.6, 4.6, 16), 0, 5.6, 0), moved(cyl(0.1, 2.8, 1.7, 16), 0, 8.7, 0)], ['#2b2b2b', '#2b2b2b', '#2b2b2b', '#2b2b2b', '#6b4a35', '#3e3a38']), tm = this.inst(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), tanks.length); tanks.forEach((t, i) => { tm.setMatrixAt(i, mat(...t.slice(0, 3))); this.tieAt(t[3], t[0], t[1] - 1, t[2], tm, i); });
    this.beaconMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a' }); const bm = this.inst(new THREE.SphereGeometry(0.75, 8, 6), this.beaconMat, beacons.length, false); beacons.forEach((p, i) => { bm.setMatrixAt(i, mat(...p.slice(0, 3))); this.tieAt(p[3], p[0], p[3].top - 1, p[2], bm, i); });
  }

  buildSigns() {
    const r = this.r, list = [];
    for (const b of this.plan.buildings) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      if (b.style > 3 || !this.kind.grid || !r.chance(this.place === 'city' ? 0.42 : 0.2)) continue;
      const half = nz ? b.hz : b.hx, wide = (nz ? b.hx : b.hz) * 2, ry = Math.atan2(nx, nz), big = r.chance(0.3), w = big ? Math.min(wide * 0.75, 26) : r.range(8, 13), h = w * 0.42, y = big ? clamp(b.top * r.range(0.45, 0.8), 12, b.top - h) : r.range(6.5, 12), o = r.range(-0.5, 0.5) * (wide - w) * 0.9;
      const x = b.x + nx * (half + 0.9) + (nz ? o : 0), z = b.z + nz * (half + 0.9) + (nx ? o : 0); if (y + h / 2 > b.tiers.filter((t) => t[0] === b.nx).length * TIER) continue;
      const ix = x - nx * 3, iz = z - nz * 3; list.push([x, y, z, w, h, ry, r.int(0, SIGN_COLS * SIGN_ROWS - 1), b, ix, iz]); this.crate(x - nx * 0.45, y - h / 2 - 0.3, z - nz * 0.45, nz ? w + 0.6 : 0.7, h + 0.6, nx ? w + 0.6 : 0.7, '#1d2023', 0, null); this.boxes.at(-1)[2] = [b, ix, y, iz];
    }
    const g = new THREE.PlaneGeometry(1, 1), cell = new Float32Array(list.length * 3), m = new THREE.MeshBasicMaterial({ map: signAtlas() }); this.signMat = m;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, cityUniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCell; varying float vF; uniform float uTime;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + vec2(aCell.x, ${SIGN_ROWS - 1}. - aCell.y)) / vec2(${SIGN_COLS}., ${SIGN_ROWS}.); vF = aCell.z > .88 ? step(.12, fract(sin(floor(uTime * 11.) * 12.99 + aCell.z * 77.) * 4375.)) : 1.;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vF; uniform float uNight;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(.75, 2.1, uNight) * mix(.12, 1., vF); diffuseColor.rgb *= mix(1., .3, smoothstep(.45, .95, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / 2.1));'); }; glassy(m);
    const mesh = this.inst(g, m, list.length, false); list.forEach(([x, y, z, w, h, ry, c, b, ix, iz], i) => { mesh.setMatrixAt(i, mat(x, y, z, w, h, 1, ry)); this.tieAt(b, ix, y, iz, mesh, i); cell.set([c % SIGN_COLS, Math.floor(c / SIGN_COLS), r()], i * 3); }); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 3)); this.signs = list.length;
  }

  buildStreet() {
    const r = this.r, lamps = [], trees = [];
    if (this.kind.grid) for (let bx = -HALF; bx <= HALF; bx++) for (let bz = -HALF; bz <= HALF; bz++) {
      const cx = bx * PITCH, cz = bz * PITCH, e = BLOCK / 2 - 1.6;
      const L = e + (this.place === 'suburbs' ? 13 : 0); for (const o of [-30, 0, 30]) for (const [x, z, ry] of [[cx + o, cz + L, 0], [cx + o, cz - L, Math.PI], [cx + L, cz + o, Math.PI / 2], [cx - L, cz + o, -Math.PI / 2]]) lamps.push({ x, z, ry, down: 0 });
      const G = e + (this.place === 'suburbs' ? 7 : -1); for (const o of [-38, -21, -10, 11, 20, 39]) for (const [x, z] of [[cx + o, cz + G], [cx + o, cz - G], [cx + G, cz + o], [cx - G, cz + o]]) if (r.chance(this.place === 'suburbs' ? 0.6 : 0.34)) trees.push([x, 0, z, r.range(0.8, 1.35)]);
    }
    for (const [cx, cz] of this.plan.parks) for (let i = 0; i < 46; i++) trees.push([cx + r.range(-39, 39), 0, cz + r.range(-39, 39), r.range(1, 2.1)]);
    trees.push(...this.plan.trees); this.lamps = lamps; const pole = merge([moved(cyl(0.12, 0.2, 9, 8), 0, 4.5, 0), moved(box(0.16, 0.16, 3, 0.03), 0, 8.95, 1.4), moved(box(0.5, 0.2, 1.1, 0.05), 0, 8.85, 2.8)], ['#2f3437', '#2f3437', '#2f3437']);
    this.lampMesh = this.inst(pole, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.4 }), lamps.length);
    this.bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc27a').multiplyScalar(5) }); this.bulbs = this.inst(moved(box(0.42, 0.1, 0.9, 0.02), 0, 8.7, 2.8), this.bulbMat, lamps.length, false);
    // Light pooled on the road; cheaper than 500 real lights and reads the same from this height.
    const pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.poolMat = new THREE.MeshBasicMaterial({ map: glowDot(), color: '#ff9d4a', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: true }); this.poolMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * 5.);'); }; this.pools = this.inst(pool, this.poolMat, lamps.length, false);
    lamps.forEach((l, i) => this.setLamp(i));
    const rr = rng(4), blobs = []; for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(rr.range(1.4, 2.2), 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const s = 0.82 + 0.36 * Math.abs(Math.sin(p.getX(k) * 7 + p.getY(k) * 11 + p.getZ(k) * 5)); p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.85, p.getZ(k) * s); } g.computeVertexNormals(); blobs.push(moved(g, rr.range(-1.4, 1.4), rr.range(4, 6.6), rr.range(-1.4, 1.4))); }
    const leafy = merge([moved(cyl(0.18, 0.32, 4.4, 7), 0, 2.2, 0), ...blobs], ['#3a2a1e', '#26402a', '#2e4a2c', '#223a28', '#35512f', '#2a4530', '#314a2a']); this.scatterFlora(this.place === 'mountains' ? this.pine() : leafy, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), trees); this.leafy = leafy;
  }
  pine() { const parts = [moved(cyl(0.16, 0.34, 3, 6), 0, 1.5, 0)], cols = ['#2f2218']; for (let i = 0; i < 4; i++) { const y = 2 + i * 1.9, w = 2.3 - i * 0.5; parts.push(moved(new THREE.ConeGeometry(w, 2.9, 9), 0, y + 1.4, 0), moved(new THREE.ConeGeometry(w * 0.86, 1.5, 9), 0, y + 2.2, 0)); cols.push(['#1c3226', '#203a2a', '#24402c', '#294631'][i], '#c4d0da'); } return merge(parts.map((g) => g.index ? g.toNonIndexed() : g), cols); }
  /** Anything thin enough to be knocked flat by a foot. Items are [x, y, z, scale, turn]. */
  scatterFlora(geo, material, items, fall = 1.45) { const mesh = this.inst(geo, material, items.length), F = { mesh, fall, items: items.map((t, i) => ({ x: t[0], y: t[1], z: t[2], s: t[3], a: t[4] ?? i, down: false })) }; F.items.forEach((t, i) => mesh.setMatrixAt(i, mat(t.x, t.y, t.z, t.s, t.s, t.s, t.a))); this.flora.push(F); return F; }
  setLamp(i) { const l = this.lamps[i]; this.lampMesh.setMatrixAt(i, mat(l.x, 0, l.z, 1, 1, 1, l.ry, l.down * 1.5)); this.lampMesh.instanceMatrix.needsUpdate = true; const k = l.down ? 0 : 1; this.bulbs.setMatrixAt(i, mat(l.x, 0, l.z, k, k, k, l.ry)); this.bulbs.instanceMatrix.needsUpdate = true; this.pools.setMatrixAt(i, mat(l.x + Math.sin(l.ry) * 2.8, 0.12, l.z + Math.cos(l.ry) * 2.8, 19 * k, 1, 19 * k)); this.pools.instanceMatrix.needsUpdate = true; }

  buildTraffic() {
    const r = this.r, paints = ['#a51d1d', '#d8d8d4', '#23292e', '#2c4f7c', '#c9952a', '#6e7478', '#e8e6df', '#1f5a4a'], cars = [];
    const L = 4.7; this.carGeo = merge([moved(box(1.95, 0.75, L, 0.14), 0, 0.72, 0), moved(box(1.7, 0.62, 2.5, 0.16, { tx: 0.84, tz: 0.7 }), 0, 1.38, -0.15), ...[-1, 1].flatMap((x) => [-1.45, 1.45].map((z) => moved(cyl(0.36, 0.36, 0.26, 12), x * 0.88, 0.36, z, 0, 0, Math.PI / 2)))], ['#fff', '#0b0d10', '#0a0a0a', '#0a0a0a', '#0a0a0a', '#0a0a0a']);
    this.lanes = [];
    for (const k of this.plan.roads) { const x = k * PITCH + PITCH / 2; for (const [o, d] of this.place === 'city' ? [[4, 1], [11.4, 1], [-4, -1], [-11.4, -1]] : [[4, 1], [-4, -1]]) { const lane = []; for (let z = -EDGE + r() * 30; z < EDGE; z += r.range(22, 70) * (this.place === 'city' ? 1 : 1.9)) lane.push(cars.length), cars.push({ x: x - o, z, y: 0, vy: 0, d, v: 0, max: r.range(11, 15), ry: d > 0 ? 0 : Math.PI, rx: 0, rz: 0, moving: true, len: r.chance(0.12) ? 2 : 1 }); this.lanes.push(lane); } }
    if (this.kind.grid) for (let k = -HALF; k < HALF; k++) for (let b = -HALF; b <= HALF; b++) for (const s of [-1, 1]) for (let o = -34; o <= 34; o += 6.4) if (r.chance(0.5)) cars.push({ x: b * PITCH + o, z: k * PITCH + PITCH / 2 + s * 20.6, y: 0, vy: 0, d: 0, v: 0, ry: Math.PI / 2 * s, rx: 0, rz: 0, len: 1 });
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
  flushBoxes() { const m = this.inst(new THREE.BoxGeometry(1, 1, 1), glassy(new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.15 })), this.boxes.length); this.boxes.forEach(([mm, c, on], i) => { m.setMatrixAt(i, mm); if (on) this.tieAt(...on, m, i); m.setColorAt(i, c); }); this.boxes = null; }

  /** A foot comes down: flatten what is under it, bounce what is near it. */
  shock(x, z, power, crush = 8.5) {
    const out = { crushed: [], lamps: 0 }; this.crowd.jolt(x, z, crush + 16 * power, power);
    for (const c of this.cars) {
      const d = Math.hypot(c.x - x, c.z - z); if (d > 75 * power) continue;
      if (d < crush && c.y < 3) { if (!c.flat) { c.flat = 1; c.moving = false; c.v = 0; c.y = 0; c.rx = c.rz = 0; out.crushed.push(c); } } else if (!c.flat) { const k = (1 - d / (75 * power)) * power; c.vy = Math.max(c.vy, 9 * k); c.vrz += (c.seed - 0.5) * 2.4 * k; c.vrx += (0.5 - c.seed) * 1.6 * k; if (k > 0.45) c.alarm = 7; }
      c.dirty = true;
    }
    this.lamps.forEach((l, i) => { if (!l.down && Math.hypot(l.x - x, l.z - z) < crush + 1) { l.down = 1; this.setLamp(i); out.lamps++; } });
    for (const F of this.flora) F.items.forEach((t, i) => { if (!t.down && Math.abs(t.x - x) < crush && Math.hypot(t.x - x, t.z - z) < crush) { t.down = true; F.mesh.setMatrixAt(i, mat(t.x, 0.3, t.z, t.s, t.s * (F.fall ? 1 : 0.25), t.s, t.a, F.fall)); F.mesh.instanceMatrix.needsUpdate = true; } });
    return out;
  }
  /** Gravity well: cars within r leave the ground and circle a moving point. */
  gather(p, r) { this.well = p; for (const c of this.cars) if (!c.flat && Math.hypot(c.x - p.x, c.z - p.z) < r && (this.lifted ||= []).length < 26) { this.lifted.push(c); c.held = 1; c.moving = false; c.v = 0; c.oa = Math.atan2(c.x - p.x, c.z - p.z); c.or = Math.hypot(c.x - p.x, c.z - p.z); } }
  scatter(p, k = 1) { for (const c of this.lifted || []) { c.held = 0; const a = Math.atan2(c.x - p.x, c.z - p.z); c.hx = Math.sin(a) * (40 + c.seed * 60) * k; c.hz = Math.cos(a) * (40 + c.seed * 60) * k; c.vy = -30 * k + c.seed * 30; c.vrx = (c.seed - 0.5) * 14; c.vrz = (0.5 - c.seed) * 11; c.wreck = true; } this.lifted = null; }
  update(dt, giants, focus) {
    this.time += dt; this.breakage.update(dt, giants); this.crowd.update(dt, giants, focus); this.wilds.update(dt, giants); cityUniforms.uTime.value = this.time; this.beaconMat.color.setRGB(Math.sin(this.time * 2.4) > 0.2 ? 7 : 0.25, 0.1, 0.05);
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
  restore() { this.breakage.restore(); this.crowd.reset(); this.lifted = null; this.cars.forEach((c, i) => { Object.assign(c, c.home, { y: 0, vy: 0, v: 0, rx: 0, rz: 0, vrx: 0, vrz: 0, flat: 0, alarm: 0, held: 0, hx: 0, hz: 0 }); this.setCar(i); }); this.lamps.forEach((l, i) => { if (l.down) { l.down = 0; this.setLamp(i); } }); for (const F of this.flora) { F.items.forEach((t, i) => { if (t.down) { t.down = false; F.mesh.setMatrixAt(i, mat(t.x, t.y, t.z, t.s, t.s, t.s, t.a)); } }); F.mesh.instanceMatrix.needsUpdate = true; } this.wilds.reset(); }
  mood(p, env) { this.ground.envMap = env; this.ground.envMapIntensity = p.env * 0.45; cityUniforms.uLit.value = p.lit; cityUniforms.uWet.value = p.wet; cityUniforms.uNight.value = p.night; this.poolMat.opacity = 0.34 * p.night; this.bulbMat.color.set('#ffc27a').multiplyScalar(lerp(0.6, 6, p.night)); this.headMat.color.set('#fff2d8').multiplyScalar(lerp(1.4, 6, p.night)); this.sea?.color.set(p.sea); cityUniforms.uSnow.value = Math.max(this.kind.snow, p.snow || 0); }
}
