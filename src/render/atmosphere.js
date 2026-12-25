// Sky dome, sun and shadows, fog, rain and lightning. One preset drives them all.
import * as THREE from 'three';
import { lerp } from '../core/math.js';
export const WEATHER = {
  storm: { label: 'Night storm', top: '#101c2a', mid: '#22384b', low: '#4c5a62', glow: '#8a5a34', sun: '#a9c6e6', sunPos: [-0.45, 0.62, 0.38], power: 2.9, hemi: 1.5, ground: '#2a2a30', env: 1.9, fog: '#2b3842', density: 0.00115, cloud: 0.95, disc: 0, rain: 1, wet: 1, night: 1, lit: 0.42, exposure: 1.12, sea: '#0b1a20', dust: '#6f767c', bolts: true },
  dusk: { label: 'Red dusk', top: '#25365a', mid: '#8a5f72', low: '#f09a5c', glow: '#ff8a3c', sun: '#ffa765', sunPos: [-0.8, 0.27, 0.42], power: 4.2, hemi: 0.9, ground: '#4a3630', env: 1, fog: '#b98066', density: 0.00085, cloud: 0.55, disc: 1, rain: 0, wet: 0.35, night: 0.55, lit: 0.3, exposure: 0.95, sea: '#233444', dust: '#b08d78' },
  noon: { label: 'Clear noon', top: '#2f6fb5', mid: '#79acd4', low: '#cfe0e6', glow: '#fff0cf', sun: '#fff3dc', sunPos: [0.42, 0.72, 0.5], power: 4.6, hemi: 1.15, ground: '#5d5b44', env: 0.85, fog: '#b6cad3', density: 0.00055, cloud: 0.42, disc: 1, rain: 0, wet: 0, night: 0, lit: 0.05, exposure: 0.86, sea: '#2d5a70', dust: '#c2b196' },
  gold: { label: 'Golden hour', top: '#38628f', mid: '#93a7b0', low: '#f0cb94', glow: '#ffd08a', sun: '#ffc27e', sunPos: [-0.62, 0.3, 0.5], power: 4.4, hemi: 1, ground: '#5a5040', env: 0.8, fog: '#d3bd9c', density: 0.0007, cloud: 0.5, disc: 1, rain: 0, wet: 0, night: 0.12, lit: 0.3, exposure: 0.88, sea: '#4c5c66', dust: '#bfa98a' },
  snow: { label: 'Snowfall', top: '#7d8fa3', mid: '#a8b6c4', low: '#d3dbe2', glow: '#f3ead8', sun: '#fff1de', sunPos: [-0.5, 0.5, 0.52], power: 3, hemi: 1.15, ground: '#8e98a5', env: 0.85, fog: '#bcc8d3', density: 0.00135, cloud: 0.78, disc: 0.3, rain: 0.8, snow: 0.8, wet: 0.2, night: 0.1, lit: 0.2, exposure: 0.8, sea: '#3f5561', dust: '#d4dce4' },
  dawn: { label: 'Grey dawn', top: '#6f8796', mid: '#9fb0b6', low: '#cfd3cd', glow: '#e8dcc0', sun: '#fff0d8', sunPos: [0.55, 0.6, 0.45], power: 2.7, hemi: 1.25, ground: '#5b5a55', env: 0.9, fog: '#a9b4b5', density: 0.00125, cloud: 0.8, disc: 0.25, rain: 0.35, wet: 0.7, night: 0.12, lit: 0.16, exposure: 0.88, sea: '#3a4d54', dust: '#a9a49b' },
};
const skyShader = {
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, cloud: { value: 1 }, disc: { value: 0 }, flash: { value: 0 }, flashDir: { value: new THREE.Vector3(0, 0.3, 1) }, time: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, glow, sunCol, sunDir, flashDir; uniform float cloud, disc, flash, time;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y); }
    float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
    void main(){ vec3 v = normalize(d); float y = max(v.y, 0.); vec3 c = mix(low, mid, smoothstep(0., .2, y)); c = mix(c, top, smoothstep(.12, .75, y)); float sd = max(dot(v, sunDir), 0.);
      c += glow * exp(-y * 9.) * (.18 + .8 * pow(sd, 3.)) * .7; vec2 uv = v.xz / (y + .16) * 1.15 + time * .004; float a = fbm(uv + fbm(uv * 1.7 + time * .006) * .9), b = fbm(uv * 1.05 + sunDir.xz * .18), m = smoothstep(.62 - cloud * .42, .95 - cloud * .18, a) * smoothstep(.0, .14, v.y);
      vec3 cl = mix(mid * .55, mix(low, sunCol, .35), clamp((a - b) * 2.4 + .38, 0., 1.)); c = mix(c, cl * (.72 + .5 * a), m * .9); c += sunCol * disc * (smoothstep(.9994, .9997, sd) * 14. * (1. - m) + pow(sd, 90.) * .7 + pow(sd, 8.) * .16);
      float fd = max(dot(v, normalize(flashDir)), 0.); c += vec3(.6, .72, 1.) * flash * (pow(fd, 5.) * 2.2 * a + .12); if (v.y < 0.) c = mix(low, mid * .5, smoothstep(0., -.4, v.y)); gl_FragColor = vec4(c, 1.); }`,
};

export class Atmosphere {
  constructor(renderer, scene, quality) {
    this.renderer = renderer; this.scene = scene; this.u = skyShader.uniforms; this.flash = 0; this.next = 5; this.time = 0;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), new THREE.ShaderMaterial({ ...skyShader, side: THREE.BackSide, depthWrite: false, fog: false })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    scene.fog = new THREE.FogExp2('#000', 0.001); this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true; scene.add(this.hemi, this.sun, this.sun.target);
    const c = this.sun.shadow.camera; c.left = c.bottom = -230; c.right = c.top = 230; c.near = 10; c.far = 900; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.5;
    this.pmrem = new THREE.PMREMGenerator(renderer); this.buildRain(); this.setQuality(quality);
  }
  setQuality(q) { this.q = q; this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.rain.geometry.instanceCount = Math.round(q.rain * (this.p?.rain ?? 1)); }
  buildRain() {
    const N = 9000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); const a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4));
    this.rainU = { time: { value: 0 }, cam: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, flash: { value: 0 }, snow: { value: 0 } };
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.rainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform float time, snow; uniform vec3 cam; varying float a; varying vec2 q; void main(){ q = position.xy; vec3 box = vec3(230., 150., 230.), fall = mix(vec3(-14., -(120. + seed.w * 50.), 6.), vec3(-16., -(13. + seed.w * 11.), 7.), snow); vec3 p = seed.xyz * box + fall * time; p = mod(p - cam + box * .5, box) - box * .5 + cam; vec3 dir = normalize(fall), toC = normalize(cameraPosition - p), s = normalize(cross(dir, toC)); float dist = length(cameraPosition - p);
        if (snow > .5) { vec3 up = cross(toC, s); p.xz += vec2(sin(time * 1.3 + seed.w * 40.), cos(time * 1.1 + seed.y * 40.)) * 1.6; float z = .16 + dist * .0042 + seed.w * .16; p += (s * position.x + up * (position.y - .5)) * z; } else p += s * position.x * (.045 + dist * .0011) - dir * position.y * (3.2 + seed.w * 2.6); a = smoothstep(3., 16., dist) * (1. - smoothstep(70., 118., dist)) * (.35 + seed.w * .65) * step(0., p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float a; varying vec2 q; uniform vec3 tint; uniform float flash, snow; void main(){ float k = snow > .5 ? smoothstep(.5, .2, length(q - vec2(0., .5))) * .85 : .2; gl_FragColor = vec4(tint * (1. + flash * 3.), a * k); }' })); this.rain.frustumCulled = false; this.scene.add(this.rain);
  }
  set(name) {
    const p = this.p = WEATHER[name] || WEATHER.storm; this.name = name; for (const k of ['top', 'mid', 'low', 'glow']) this.u[k].value.set(p[k]); this.u.sunCol.value.set(p.sun); this.u.sunDir.value.set(...p.sunPos).normalize(); this.u.cloud.value = p.cloud; this.u.disc.value = 0; this.u.flash.value = 0; this.flash = 0;
    this.scene.fog.color.set(p.fog); this.scene.fog.density = p.density; this.hemi.color.set(p.mid).lerp(new THREE.Color('#fff'), 0.35); this.hemi.groundColor.set(p.ground); this.hemi.intensity = p.hemi; this.sun.color.set(p.sun); this.sun.intensity = p.power; this.rainU.tint.value.set(p.low).lerp(new THREE.Color('#cfe0ee'), 0.6); this.rain.visible = p.rain > 0; this.rainU.snow.value = p.snow ? 1 : 0; this.rain.geometry.instanceCount = Math.round(this.q.rain * p.rain);
    const s = new THREE.Scene(); s.add(this.sky); this.env?.dispose(); this.env = this.pmrem.fromScene(s, 0.02, 1, 200); this.scene.add(this.sky); this.scene.environment = this.env.texture; this.scene.environmentIntensity = p.env; this.u.disc.value = p.disc; return p;
  }
  update(dt, cam, focus, onThunder) {
    this.time += dt; this.u.time.value = this.time; this.rainU.time.value = this.time % 1000; this.rainU.cam.value.copy(cam.position); this.sky.position.copy(cam.position);
    if (this.p.bolts) { this.next -= dt; if (this.next <= 0) { this.next = lerp(5, 15, Math.random()); this.flash = 1; this.near = Math.random(); this.strobe = Math.random() * 9; const a = Math.random() * 6.28; this.u.flashDir.value.set(Math.cos(a), 0.3, Math.sin(a)); onThunder(this.near); } }
    this.flash = Math.max(0, this.flash - dt * 1.9); const f = this.flash * (0.55 + 0.45 * Math.sin(this.time * 55 + (this.strobe || 0))) * (0.5 + (this.near || 0) * 0.6); this.u.flash.value = f; this.rainU.flash.value = f; this.sun.intensity = this.p.power + f * 5; this.hemi.intensity = this.p.hemi + f * 1.6;
    // Snap the shadow box to its own texels so edges do not crawl while walking.
    const step = 460 / this.q.shadow * 8, x = Math.round(focus.x / step) * step, z = Math.round(focus.z / step) * step; this.sun.target.position.set(x, 20, z); this.sun.position.copy(this.u.sunDir.value).multiplyScalar(450).add(this.sun.target.position);
  }
}
