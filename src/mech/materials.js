import * as THREE from 'three';
import { panelMaps } from '../render/textures.js';

let maps;
export const wetness = { value: 0 };

/** Painted hull: worn edges go to bare metal, grime collects low down, rain makes it slick. */
function hull(color, { metal = 0.35, rough = 1, wear = 1, normal = 1 } = {}) {
  maps ||= panelMaps();
  const m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap, normalScale: new THREE.Vector2(normal, normal) });
  m.userData.hurt = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uWear = { value: wear }; s.uniforms.uWet = wetness; s.uniforms.uHurt = m.userData.hurt;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float wear; varying float vWear; varying vec3 vObj; varying float vUp; varying float vWy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear; vObj = position; vUp = normalize(mat3(modelMatrix) * normal).y; vWy = (modelMatrix * vec4(position, 1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uWear, uWet, uHurt; varying float vWear; varying vec3 vObj; varying float vUp, vWy; float gBare;
      float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1)),f.x),f.y),f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float nA = n3(vObj * 1.1 + 40.), nB = n3(vObj * 4.3);
        gBare = uWear * clamp(vWear * smoothstep(.28, .62, nA * .6 + nB * .4) + smoothstep(.735, .8, nA * .55 + nB * .45), 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .41, .4), gBare);
        float grime = smoothstep(.35, .8, n3(vObj * vec3(.9, .22, .9) + 9.)) * .42 + smoothstep(26., 0., vWy) * .4 * nB;
        diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .36, .3), grime);
        float burn = smoothstep(1.02 - uHurt * .62, 1.12 - uHurt * .55, n3(vObj * .42 + 70.) * .72 + nA * .4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .016, .015), burn * .88); gBare *= 1. - burn * .6;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .34, gBare); roughnessFactor = mix(roughnessFactor + grime * .25, .17, uWet * (.4 + .45 * max(vUp, 0.)));`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .95, gBare);');
  };
  return m;
}
const glow = (color, power) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }); m.userData.noShadow = true; m.userData.base = m.color.clone(); return m; };

export function mechMaterials(p) {
  return {
    armor: hull(p.armor, { wear: 1 }), accent: hull(p.accent, { wear: 1, metal: 0.45 }), dark: hull(p.dark, { wear: 0.6, metal: 0.7 }),
    frame: hull('#4a4e54', { metal: 0.9, rough: 0.95, wear: 0.4, normal: 0.8 }),
    steel: new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 1, roughness: 0.2 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#17181a', metalness: 0.1, roughness: 0.72 }),
    core: glow(p.core, 5), eye: glow(p.eye, 6), ring: glow(p.ring, 3.2), lamp: glow('#fff1d2', 9),
  };
}
