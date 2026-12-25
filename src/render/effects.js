// Pooled billboards (dust, spray, sparks, jet fire), ground cracks and shock rings.
import * as THREE from 'three';
import { softPuff, glowDot, crackDecal } from './textures.js';
const rnd = (a, b) => a + (b - a) * Math.random();

class Billboards {
  constructor(scene, n, map, additive) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.at = at('at', 4); this.col = at('col', 4); this.vel = at('vel', 4); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, fogD: { value: 0 }, fogC: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 at, col, vel; varying vec2 u; varying vec4 c; varying float z; void main(){ u = position.xy + .5; c = col; vec4 mv = viewMatrix * vec4(at.xyz, 1.); vec2 o = position.xy * at.w;
        if (vel.w < 0.) { vec3 vv = (viewMatrix * vec4(vel.xyz, 0.)).xyz; vec2 d = normalize(vv.xy + 1e-4), s = vec2(-d.y, d.x); o = s * position.x * at.w + d * position.y * (at.w + length(vv.xy) * -vel.w); } else { float a = cos(vel.w), b = sin(vel.w); o = vec2(o.x * a - o.y * b, o.x * b + o.y * a); } mv.xy += o; z = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float fogD; uniform vec3 fogC; varying vec2 u; varying vec4 c; varying float z; void main(){ float a = texture2D(map, u).a * c.a; if (a < .003) discard; float f = exp(-pow(z * fogD, 2.)); gl_FragColor = ${additive ? 'vec4(c.rgb * f, a)' : 'vec4(mix(fogC, c.rgb, f), a * smoothstep(4., 26., z))'}; }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5; scene.add(this.mesh);
  }
  emit(o) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { grav: 0, drag: 0, grow: 0, spin: 0, streak: 0, rot: Math.random() * 6, fade: 1, max: o.life }, o); }
  update(dt) {
    let k = 0;
    for (const p of this.p) {
      if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.grav * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.2 && p.grav) { p.y = 0.2; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } p.size += p.grow * dt; p.rot += p.spin * dt;
      const t = p.life / p.max, a = p.a * Math.min(1, (1 - t) * 9 + (p.streak ? 1 : 0)) * Math.pow(t, p.fade); this.at.setXYZW(k, p.x, p.y, p.z, p.size); this.col.setXYZW(k, p.r, p.g, p.b, a); this.vel.setXYZW(k, p.vx, p.vy, p.vz, p.streak ? -p.streak : Math.abs(p.rot)); k++;
    }
    this.g.instanceCount = k; this.at.needsUpdate = this.col.needsUpdate = this.vel.needsUpdate = true;
  }
}
export class Effects {
  constructor(scene) {
    this.scene = scene; const dot = glowDot(); this.smoke = new Billboards(scene, 420, softPuff(), false); this.fire = new Billboards(scene, 700, dot, true); this.dust = new THREE.Color('#888'); this.wet = 1;
    const N = this.N = 56, g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.cracks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: crackDecal(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, color: '#777' }), N); this.cracks.count = 0; this.cracks.frustumCulled = false; this.ci = 0; scene.add(this.cracks); this.o = new THREE.Object3D();
    this.rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.life = 0; scene.add(m); return m; }); this.light = new THREE.PointLight('#8fc4ff', 0, 170, 1.6); scene.add(this.light);
  }
  mood(p) { this.dust.set(p.dust).multiplyScalar(p.night > 0.8 ? 0.5 : 0.9); this.wet = p.wet; for (const b of [this.smoke, this.fire]) { b.mesh.material.uniforms.fogD.value = p.density; b.mesh.material.uniforms.fogC.value.set(p.fog); } }
  crack(x, y, z, size) { this.o.position.set(x, y + 0.16, z); this.o.rotation.y = Math.random() * 6; this.o.scale.set(size, 1, size); this.o.updateMatrix(); this.cracks.setMatrixAt(this.ci, this.o.matrix); this.ci = (this.ci + 1) % this.N; this.cracks.count = Math.min(this.N, this.cracks.count + 1); this.cracks.instanceMatrix.needsUpdate = true; }
  ring(x, y, z, size, op = 0.4) { const r = this.rings.find((q) => q.life <= 0) || this.rings[0]; r.position.set(x, y + 0.5, z); r.life = 1; r.size = size; r.op = op; r.visible = true; r.material.color.copy(this.dust).multiplyScalar(1.6); }
  puff(x, y, z, k, size = 9) {
    const d = this.dust, n = Math.round(9 * k); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-0.3, 0.3), s = rnd(14, 32) * k, q = rnd(0.8, 1.15); this.smoke.emit({ x: x + Math.cos(a) * 5, y: y + 1, z: z + Math.sin(a) * 5, vx: Math.cos(a) * s, vy: rnd(1, 7) * k, vz: Math.sin(a) * s, drag: 2.3, life: rnd(1.1, 2.5), size: size * rnd(0.6, 1.1), grow: 9 * k, spin: rnd(-0.4, 0.4), r: d.r * q, g: d.g * q, b: d.b * q, a: 0.36, fade: 1.3 }); }
    if (this.wet > 0.5) for (let i = 0; i < 26 * k; i++) { const a = rnd(0, 6.283), s = rnd(12, 34) * k; this.fire.emit({ x: x + Math.cos(a) * 5, y: y + 0.5, z: z + Math.sin(a) * 5, vx: Math.cos(a) * s, vy: rnd(12, 34) * k, vz: Math.sin(a) * s, grav: 58, life: rnd(0.5, 1), size: rnd(0.25, 0.6), streak: 0.035, r: 0.4, g: 0.48, b: 0.55, a: 0.5 }); }
  }
  sparks(x, y, z, n, dir = [0, 1, 0], pow = 40) { for (let i = 0; i < n; i++) this.fire.emit({ x, y, z, vx: (dir[0] + rnd(-0.9, 0.9)) * pow * rnd(0.3, 1), vy: (dir[1] + rnd(-0.5, 0.9)) * pow * rnd(0.3, 1), vz: (dir[2] + rnd(-0.9, 0.9)) * pow * rnd(0.3, 1), grav: 60, drag: 0.5, life: rnd(0.35, 1.1), size: rnd(0.25, 0.65), streak: 0.03, r: 7, g: rnd(2.2, 4.2), b: 0.8, a: 1 }); }
  jet(p, dir, k, dt) { const n = Math.min(8, Math.ceil(k * 150 * dt)); for (let i = 0; i < n; i++) { const s = rnd(60, 100), hot = Math.random(); this.fire.emit({ x: p.x, y: p.y, z: p.z, vx: dir.x * s + rnd(-5, 5), vy: dir.y * s + rnd(-5, 5), vz: dir.z * s + rnd(-5, 5), drag: 2.5, life: rnd(0.12, 0.34), size: rnd(2.6, 4.2), grow: 5, r: 0.12 + hot * 0.3, g: 0.34 + hot * 0.3, b: 1.1, a: 0.42 * k }); }
    if (Math.random() < k * dt * 26) this.smoke.emit({ x: p.x + dir.x * 14, y: p.y + dir.y * 14, z: p.z + dir.z * 14, vx: dir.x * 26 + rnd(-6, 6), vy: dir.y * 26, vz: dir.z * 26 + rnd(-6, 6), drag: 1.4, life: rnd(1, 2), size: 6, grow: 10, spin: 0.3, r: this.dust.r * 1.2, g: this.dust.g * 1.2, b: this.dust.b * 1.2, a: 0.22 }); this.light.position.set(p.x + dir.x * 10, p.y + dir.y * 10, p.z + dir.z * 10); }
  steam(p) { const d = this.dust; this.smoke.emit({ x: p.x, y: p.y, z: p.z, vx: rnd(-2, 2), vy: rnd(7, 12), vz: rnd(-2, 2), drag: 0.7, life: rnd(1.2, 2.2), size: 2, grow: 5, spin: rnd(-0.5, 0.5), r: d.r * 1.5, g: d.g * 1.5, b: d.b * 1.5, a: 0.17 }); }
  update(dt, jet) { this.smoke.update(dt); this.fire.update(dt); this.light.intensity = jet * 2200; for (const r of this.rings) if (r.life > 0) { r.life -= dt * 1.5; const t = 1 - Math.max(0, r.life), s = r.size * (1 - Math.pow(1 - t, 3)); r.scale.set(s, 1, s); r.material.opacity = r.op * (1 - t) ** 1.5; if (r.life <= 0) r.visible = false; } }
}
