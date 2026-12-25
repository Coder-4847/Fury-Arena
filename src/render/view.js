// Renderer, post chain, quality tiers and the camera operator.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { clamp, lerp, damp, wrapAngle } from '../core/math.js';
export const QUALITY = { low: { label: 'Low', scale: 1, shadow: 1024, rain: 2200, msaa: 0, bloom: false }, medium: { label: 'Medium', scale: 1, shadow: 2048, rain: 5000, msaa: 2, bloom: true }, high: { label: 'High', scale: 1.5, shadow: 3072, rain: 9000, msaa: 4, bloom: true } };
const lens = { uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hurt: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float time, hurt; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec2 c = u - .5; float r = dot(c, c); vec2 o = c * r * (.006 + hurt * .03); vec3 k = vec3(texture2D(tDiffuse, u + o).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u - o).b); float l = dot(k, vec3(.3, .59, .11)); k = mix(vec3(l), k, 1.08); k = mix(k, k * k * (3. - 2. * k), .28); k *= 1. - r * .72; k += (h(u * 900. + fract(time)) - .5) * .022; gl_FragColor = vec4(k, 1.); }` };

export class View {
  constructor(canvas, quality) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(48, 1, 1.5, 4200); this.rig = new CameraRig(this.camera); this.auto = 1; this.slow = 0; this.fast = 0; this.setQuality(quality); addEventListener('resize', () => this.resize());
  }
  setQuality(name) { this.q = QUALITY[name] || QUALITY.high; this.auto = 1; this.composer?.dispose(); this.bloom?.dispose(); const c = this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa })); c.addPass(new RenderPass(this.scene, this.camera)); this.bloom = null; if (this.q.bloom) c.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 1.15)); c.addPass(new OutputPass()); c.addPass(this.lens = new ShaderPass(lens)); this.resize(); }
  resize() { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio, this.q.scale) * this.auto; this.renderer.setPixelRatio(p); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(p); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** Drops internal resolution when frames run long, raises it again when there is room. */
  pace(dt) { if (dt > 1 / 42) { this.slow += dt; this.fast = 0; } else if (dt < 1 / 56) { this.fast += dt; this.slow = Math.max(0, this.slow - dt); } if (this.slow > 5 && this.auto <= 0.6) { this.slow = 0; this.struggling = true; } if (this.slow > 1.5 && this.auto > 0.6) { this.auto = Math.max(0.6, this.auto - 0.14); this.slow = 0; this.ceiling = this.auto + 0.07; this.resize(); } else if (this.fast > 12 && this.auto < Math.min(1, this.ceiling ?? 1)) { this.auto = Math.min(1, this.auto + 0.07); this.fast = 0; this.resize(); } }
  render(time) { this.lens.uniforms.time.value = time; this.renderer.info.reset(); this.composer.render(); }
}

export const VIEWS = ['Chase', 'Shoulder', 'Street'];
class CameraRig {
  constructor(cam) { this.cam = cam; this.yaw = Math.PI; this.pitch = 0.02; this.dist = 118; this.zoom = 1; this.cur = 1; this.trauma = 0; this.t = 0; this.mode = 0; this.look = new THREE.Vector3(0, 50, 0); this.idle = 9; this.street = null; this.shakeScale = 1; this.punch = 0; this.v = new THREE.Vector3(); this.d = new THREE.Vector3(); this.up = new THREE.Vector3(); this.carry = 0; }
  shake(n) { this.trauma = clamp(this.trauma + n); this.onShake?.(n); }
  cycle() { this.mode = (this.mode + 1) % VIEWS.length; this.street = null; return VIEWS[this.mode]; }
  follow(dt, m, inp, world, opt, foe = null) {
    const sens = opt.sensitivity; if (inp.lookX || inp.lookY) { this.yaw = wrapAngle(this.yaw - inp.lookX * sens); this.pitch = clamp(this.pitch + inp.lookY * sens * (opt.invertY ? -1 : 1), -0.32, 1.1); this.idle = 0; } else this.idle += dt;
    // Locked on: swing round so the opponent stays in frame, a little off the player's shoulder.
    let far = 0; if (foe) { const dx = foe.pos.x - m.pos.x, dz = foe.pos.z - m.pos.z; far = Math.hypot(dx, dz); const to = Math.atan2(dx, dz), off = this.duo ? 1.4 : lerp(0.82, 0.36, clamp((far - 60) / 120)); this.want = to + (this.side ??= -off);
      if (this.idle > 0.7) this.yaw = wrapAngle(this.yaw + wrapAngle(this.want - this.yaw) * (1 - Math.exp(-2.6 * dt))); this.pitch += this.idle > 2 ? (0.07 - this.pitch) * (1 - Math.exp(-1.2 * dt)) : 0; }
    const foc = this.foc ||= new THREE.Vector3(), pull = foe ? 0.5 : 0; foc.copy(m.pos); if (foe) foc.lerp(foe.pos, this.duo ? 0.5 : Math.min(pull, 62 / Math.max(far, 1)));
    this.zoom = clamp(this.zoom * (1 + inp.zoom * 0.08), 0.6, 1.6); const sp = m.speed; if (!foe && this.idle > 1.6 && sp > 6 && inp.y > 0.1) this.yaw = wrapAngle(this.yaw + wrapAngle(m.yaw - this.yaw) * (1 - Math.exp(-0.9 * dt)));
    const run = clamp((sp - 20) / 40), want = this.v, c = this.cam;
    if (this.mode === 2) {
      // A person on the pavement: fixed spot, tilts up, moves on once the giant has passed.
      if (!this.street || this.street.distanceTo(m.pos) > 210 || (this.street.distanceTo(m.pos) < 26)) { const a = m.yaw + (Math.random() - 0.5) * 0.5; this.d.set(Math.sin(a), 0, Math.cos(a)); this.v.copy(m.pos).setY(3); const far = Math.min(130, world.ray(this.v, this.d, 150) - 6); this.street = new THREE.Vector3(m.pos.x + this.d.x * far, 2.6, m.pos.z + this.d.z * far); this.look.copy(m.pos).setY(m.pos.y + 44); }
      c.position.copy(this.street); this.look.x = damp(this.look.x, m.pos.x, 5, dt); this.look.z = damp(this.look.z, m.pos.z, 5, dt); this.look.y = damp(this.look.y, m.pos.y + 46, 4, dt); this.setFov(62, dt);
    } else {
      const sh = this.mode === 1, big = Math.max(m.k || 1, foe?.k || 1), D = (sh ? 62 : 118 + (foe ? Math.min(85, 8 + far * 0.36) : 0) + this.carry * 34) * (big > 1.3 ? 1.2 : 1) * this.zoom * lerp(1, 1.1, run);
      this.look.x = damp(this.look.x, foc.x, 8, dt); this.look.z = damp(this.look.z, foc.z, 8, dt); this.look.y = damp(this.look.y, Math.max(0, foc.y) + (sh ? 62 : 47) + this.carry * 16, 6, dt); const side = foe ? 0 : sh ? -19 : -9; want.copy(this.look); want.x += Math.cos(this.yaw) * side; want.z -= Math.sin(this.yaw) * side;
      // Hemmed in: try other angles round the fight, then rise over the rooftops, rather than pressing into a wall. Sight lines start at the player.
      const from = this.from ||= new THREE.Vector3(), eye = this.eye ||= new THREE.Vector3(); from.copy(this.duo ? foc : m.pos).y += sh ? 62 : 50 * (m.k || 1); const wide = this.duo ? 0.14 : 0; const aim = (yaw, p) => { const q = Math.cos(p); eye.set(-Math.sin(yaw) * q, Math.sin(p) + 0.02, -Math.cos(yaw) * q).normalize().multiplyScalar(D).add(want).sub(from); const L = eye.length(); eye.divideScalar(L); return L; }, room = (yaw, p) => { const L = aim(yaw, p); return Math.min(1, (world.ray(from, eye, L + 6, 6) - 6) / L); };
      if ((this.riseT = (this.riseT || 0) - dt) < 0) { this.riseT = 0.3; this.riseTo = 0; if (!sh) { const to = foe ? Math.atan2(foe.pos.x - m.pos.x, foe.pos.z - m.pos.z) : 0, off = this.duo ? 1.4 : lerp(0.82, 0.36, clamp((far - 60) / 120)), sides = foe && this.duo ? [-off, off, -1.75, 1.75, -1.05, 1.05] : foe && this.idle > 0.7 ? [-off, off, -0.5, 0.5, -1.05, 1.05] : [null]; let best = -1e9; for (const o of sides) for (const e of [0, 0.16, 0.32, 0.5, 0.75]) { const r = room(o === null ? this.yaw : to + o, Math.min(1.2, this.pitch + e)), v = Math.max(r, 0) * 100 - e * 60 - (o === null ? 0 : Math.max(0, Math.abs(o) - off) * 60 + Math.max(0, off - Math.abs(o)) * 60 + (Math.abs(o - (this.side ?? 0)) > 0.5 ? 16 : 0)); if (v > best) { best = v; this.riseTo = e; if (o !== null) this.side = o; } if (r > 0.97) break; } } }
      this.rise = damp(this.rise || 0, this.riseTo, this.riseTo > (this.rise || 0) ? 4.5 : 1.3, dt); const L = aim(this.yaw, Math.min(1.2, this.pitch + this.rise + wide)), clear = this.duo ? 1 : Math.max(Math.min(1, (sh ? 24 : foe ? 98 : 58) / L), Math.min(1, (world.ray(from, eye, L + 6, 6) - 6) / L)); this.cur = damp(this.cur, clear, clear < this.cur ? 14 : 2.2, dt); if (this.cur > clear + 0.04) this.cur = clear + 0.04; c.position.copy(from).addScaledVector(eye, this.cur * L); c.position.y = Math.max(3, c.position.y); this.look2 = (this.look2 || new THREE.Vector3()).copy(want); this.setFov(lerp(48, 56, run) + (m.dashT > 0 ? 7 : 0) - this.punch, dt);
    }
    c.lookAt(this.mode === 2 ? this.look : this.look2); this.applyShake(dt);
  }
  orbit(dt, target, t) { const c = this.cam, a = 0.62 + Math.sin(t * 0.11) * 0.42; c.position.set(target.x + Math.sin(a) * 104, 15 + Math.sin(t * 0.17) * 6, target.z + Math.cos(a) * 104); const off = innerWidth > 900 ? 25 : 0; this.look.set(target.x - Math.cos(a) * off, innerWidth > 900 ? 45 : 32, target.z + Math.sin(a) * off); this.setFov(innerWidth > innerHeight ? 46 : 68, dt || 9); c.lookAt(this.look); this.applyShake(dt); }
  setFov(f, dt) { const n = damp(this.cam.fov, f, 5, dt); if (Math.abs(n - this.cam.fov) > 0.005) { this.cam.fov = n; this.cam.updateProjectionMatrix(); } }
  applyShake(dt) { this.t += dt; this.punch = Math.max(0, this.punch - dt * 26); this.trauma = Math.max(0, this.trauma - dt * 1.25); const k = this.trauma ** 2 * this.shakeScale, n = (s) => Math.sin(this.t * 31 + s * 17) * 0.6 + Math.sin(this.t * 53 + s * 41) * 0.4; this.cam.position.x += n(1) * k * 2.6; this.cam.position.y = Math.max(2, this.cam.position.y + n(2) * k * 3.6); this.cam.rotation.z += n(3) * k * 0.035; this.cam.rotation.x += n(4) * k * 0.02; }
}
