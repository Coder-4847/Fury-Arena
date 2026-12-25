// Stages the finishing moves: where everyone stands, what comes out of whom, and where the camera is.
import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/math.js';
import { FINISHERS } from '../data/finishers.js';
import { POWERS } from '../data/powers.js';
import { LOOKS } from './looks.js';
import { sever, torn, meat, wires } from './sever.js';
import { ball, cyl, torus, plate } from '../mech/kit.js';

const V = () => new THREE.Vector3(), a1 = V(), a2 = V(), UP = new THREE.Vector3(0, 1, 0), rnd = (a, b) => a + (b - a) * Math.random();
/** Where the heart or core sits. */
export const vital = (b, o) => b.rig.fore ? o.set(0, -7, 15).applyMatrix4(b.bones.chest.matrixWorld) : o.set(0, 8.4 * b.k, 7 * b.k).applyMatrix4(b.bones.chest.matrixWorld);
export const skull = (b, o) => b.gone.has('head') ? o.set(0, 2, 0).applyMatrix4((b.bones.neck || b.bones.neck2).matrixWorld) : b.rig.fore ? o.set(0, 4, 8).applyMatrix4(b.bones.head.matrixWorld) : o.set(0, 4 * b.k, 1).applyMatrix4(b.bones.head.matrixWorld);

export class Finale {
  constructor(duel) {
    this.d = duel; this.live = null; this.cam = V(); this.look = V(); const std = (o) => new THREE.MeshStandardMaterial(o);
    // Heart: four chambers of wet muscle lit from inside, with the vessels still attached.
    const flesh = this.flesh = std({ color: '#8fa4ff', vertexColors: true, roughness: 0.14, emissive: '#0a1f9c', emissiveIntensity: 0.12 }), vein = std({ color: '#1c2f86', roughness: 0.22, emissive: '#0c2ee0', emissiveIntensity: 0.18 }), H = this.heart = new THREE.Group();
    for (const [x, y, z, s] of [[-1.5, -0.4, 0.3, 3], [1.6, 0.1, 0.2, 2.7], [0.2, -2.4, 0.4, 2.6], [0, 2, -0.5, 2.1]]) { const m = new THREE.Mesh(torn, flesh); m.position.set(x, y, z); m.scale.set(s, s * 1.12, s); m.rotation.set(x, y, z); H.add(m); }
    for (const [x, z, h, r, t] of [[-1.4, 0, 4.4, 0.85, 0.3], [0.9, -0.6, 5.2, 1.05, -0.2], [2.6, 0.5, 3.2, 0.6, -0.6], [-2.8, 0.6, 3, 0.55, 0.7]]) { const m = new THREE.Mesh(cyl(r * 0.8, r, h, 14), vein); m.position.set(x, 3 + h * 0.3, z); m.rotation.z = t; H.add(m); }
    const cage = std({ color: '#39424a', roughness: 0.35, metalness: 0.9 }), C = this.core = new THREE.Group(); this.hot = new THREE.MeshBasicMaterial({ color: '#ffb347' }); C.add(new THREE.Mesh(cyl(1.7, 1.7, 7, 24), this.hot)); for (const y of [-3.4, -1.2, 1.2, 3.4]) { const m = new THREE.Mesh(torus(2.3, 0.36, 26), cage); m.rotation.x = Math.PI / 2; m.position.y = y; C.add(m); } for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(cyl(0.22, 0.22, 8, 8), cage), a = i * 1.047; m.position.set(Math.cos(a) * 2.35, 0, Math.sin(a) * 2.35); C.add(m); } for (const s of [-1, 1]) { const m = new THREE.Mesh(cyl(2.5, 1.9, 1.3, 20), cage); m.position.y = s * 4.4; C.add(m); }
    this.cord = [std({ color: '#1a1d20', roughness: 0.5 }), std({ color: '#3b63ff', roughness: 0.2, emissive: '#0f2fd8', emissiveIntensity: 0.7 })]; const tube = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0); this.cords = Array.from({ length: 30 }, () => { const m = new THREE.Mesh(tube, this.cord[0]); m.visible = false; m.frustumCulled = false; return m; });
    this.burnt = std({ color: '#0b0c0e', roughness: 0.8 }); this.pit = new THREE.MeshBasicMaterial({ color: '#000' }); for (const o of [H, C, ...this.cords]) { o.visible = false; o.traverse((m) => { m.castShadow = true; }); duel.scene.add(o); }
  }
  rules() {
    return {
      dazed: (c) => { const { d } = this, p = c.body.point('head', V(), c.foe.body.pos); d.slow = 0.7; d.sound.creak(); if (c.kaiju) d.sound.roar(1.4, 1.6); else { d.fx.sparks(p.x, p.y, p.z, 60, [0, 0.8, 0], 40); d.sound.tear(); } if (!d.solo) d.ui.call(c === d.A ? 'Losing control. Mash to recover!' : 'It is reeling. Finish it!', c !== d.A); },
      rallied: (c) => this.d.ui.call(c === this.d.A ? 'Back in control' : 'It recovered', c === this.d.A),
      finish: (c, f, id) => this.start(c, f, id), beat: (c, f, what, i) => this.beat(c, f, what, i),
    };
  }
  start(c, f, id) {
    this.clear(); const { d } = this, robot = !f.kaiju; this.live = { c, f, id, t: 0, p: FINISHERS[id], shot: -1, arm: c.lost('armR') ? 'L' : 'R', side: 1, snap: 0 }; document.body.classList.add('cine'); d.ui.prompt(null); d.sound.swing(1); if (robot) this.hot.color.copy(f.body.mats.core.userData.base || f.body.mats.core.color).multiplyScalar(1.6);
    // Whichever side has more air around it gets the camera.
    const y = c.body.yaw, o = a1.copy(c.body.pos).lerp(f.body.pos, 0.5).setY(45), run = (s) => d.city.ray(o, { x: Math.cos(y) * s, y: 0, z: -Math.sin(y) * s }, 130, 4); this.live.side = run(1) >= run(-1) ? 1 : -1; d.sound.beam(false); d.beamC = null; for (const q of [c, f]) q.reel = 0;
  }
  /** Walks the attacker to the right distance. Called after the rules have moved and before the bodies do. */
  guide() {
    const L = this.live; if (!L || L.c.state !== 'finish' || L.t > L.p.kill) return; const { c, f, id } = L, b = c.body, y = d2(b.pos, f.body.pos), s = Math.sin(y), z = Math.cos(y), to = id === 'skull' || id === 'maul' ? skull(f.body, a1) : vital(f.body, a1), ahead = (to.x - b.pos.x) * s + (to.z - b.pos.z) * z;
    const mouth = id === 'maul' ? (b.tip('H', a2), (a2.x - b.pos.x) * s + (a2.z - b.pos.z) * z - 4) : 0, want = id === 'maul' ? clamp(mouth, 24, 62) : { heart: 25, core: 25, blast: 27, skull: c.armless ? 13 : 24 }[id] * b.k + (L.item ? (f.body.k > 1.3 ? 34 : 9) : 0), e = ahead - want, v = clamp(e * 7, -60, 75) * (L.t < 1.3 ? 1 : L.item ? 0.7 : 0.35); c.root = { x: s * v, z: z * v };
  }
  hand(o) { const { c, arm } = this.live; return c.body.tip(arm, o); }
  gore(f, p, dir, k) { const { fx } = this.d; if (f.kaiju) { fx.blood(p, dir, k); for (let i = 0; i < 26 * k; i++) fx.goo.emit({ x: p.x, y: p.y, z: p.z, vx: dir.x * rnd(5, 46) + rnd(-15, 15), vy: rnd(-6, 34), vz: dir.z * rnd(5, 46) + rnd(-15, 15), grav: 55, life: rnd(0.9, 1.9), size: rnd(1, 3), streak: 0.05, r: 0.02, g: 0.2, b: 0.95, a: 1, fade: 0.2 }); fx.splat(p.x + dir.x * 12, p.z + dir.z * 12, 16 * k, f.body.pos.y); } else { fx.sparks(p.x, p.y, p.z, 90 * k, [dir.x * 0.8, 0.5, dir.z * 0.8], 62); fx.shard(p, dir, Math.round(9 * k), '#' + f.body.mats.armor.color.getHexString()); } }
  beat(c, f, what) {
    const L = this.live, { d } = this, { fx, rig, sound } = d; if (!L) return; const y = c.body.yaw, dir = V().set(Math.sin(y), 0, Math.cos(y)), out = dir.clone().negate(), p = V(); c.body.group.updateMatrixWorld(true); f.body.group.updateMatrixWorld(true);
    if (what === 'grip') { vital(f.body, p); fx.sparks(p.x, p.y + 6, p.z, 30, [out.x * 0.4, 0.5, out.z * 0.4], 36); sound.block(); sound.creak(); rig.shake(0.4); if (f.kaiju) sound.roar(1.3, 2.2); }
    if (what === 'plunge') { vital(f.body, p); this.wound(f); this.gore(f, p, out, 1.5); sound.hit(1.6, f.kaiju); sound.tear(); rig.shake(0.9); d.hold(0.16); d.slow = 0.5; if (f.kaiju) sound.roar(1.6, 1.8); else fx.flash(p, '#ffb060', 1.2, 24); }
    if (what === 'wrench') { vital(f.body, p); this.gore(f, p, out, 0.7); sound.tear(); rig.shake(0.5); d.hold(0.05); }
    if (what === 'tear') { vital(f.body, p); L.item = f.kaiju ? this.heart : this.core; L.item.visible = true; L.item.scale.setScalar(clamp(f.body.k || 1, 1, 1.4)); L.from = L.t; this.cords.forEach((m) => { m.material = this.cord[f.kaiju ? 1 : 0]; }); this.gore(f, p, out, 2.4); fx.flash(p, f.kaiju ? '#4a78ff' : '#ffc070', 0.8, 18); sound.tear(); sound.hit(1.5, f.kaiju); rig.shake(1); d.hold(0.18); d.slow = 0.9; L.dark = true; d.ui.call(L.p.done, c === d.A); if (f.kaiju) sound.roar(0.8, 1.2); }
    if (what === 'crush') { L.item?.getWorldPosition(p); if (L.item) L.item.visible = false; L.item = null; this.gore(f, p, V().set(out.x * 0.3, 0, out.z * 0.3), 2.6); if (!f.kaiju) { fx.flash(p, '#ffcf90', 1.5, 34); fx.halo(p, dir, 60); sound.collapse(0.8); } else sound.crunch(); sound.hit(1.6, f.kaiju); }
    if (what === 'smash') { skull(f.body, p); this.gore(f, p, V().set(dir.x * 0.3, -0.4, dir.z * 0.3), 1.2); fx.impact(p, dir, 1.3); sound.hit(1.6, f.kaiju); rig.shake(0.9); d.hold(0.13); f.body.sp.drop.kick(-16); fx.puff(f.body.pos.x, f.body.pos.y, f.body.pos.z, 1.2, 12); }
    if (what === 'burst') { skull(f.body, p); this.gore(f, p, dir, 2.8); this.gore(f, p, out, 1.4); fx.impact(p, dir, 1.8); fx.ring(f.body.pos.x, f.body.pos.y, f.body.pos.z, 80, 0.5); sound.hit(1.6, f.kaiju); sound.tear(); rig.shake(1); this.behead(f, dir, 1.5); fx.crack(f.body.pos.x, f.body.pos.y, f.body.pos.z, 70); d.ui.call(L.p.done, c === d.A); }
    if (what === 'charge') { sound.charge(1.9, 1.6); vital(f.body, p); this.wound(f); this.gore(f, p, out, 0.9); sound.hit(1.2, f.kaiju); rig.shake(0.6); d.hold(0.08); L.charge = LOOKS[powerLook(c)]; }
    if (what === 'fire') { const K = L.charge; vital(f.body, p); L.charge = null; L.beam = 0.8; L.beamAt = p.clone(); L.beamDir = dir.clone(); L.K = K; d.show.glow(p, K, 200, dir, 130, { size: 1.6 }); d.show.pulse(p, dir, K, 90, 16); d.show.pulse(p, dir, K, 60, 24, 0.08); this.gore(f, p, dir, 2.8); fx.flash(p, K.css, 1, 24); sound.collapse(1); sound.hit(1.6, f.kaiju); rig.shake(1); d.city.blast({ x: p.x + dir.x * 60, y: p.y, z: p.z + dir.z * 60 }, 26, 3, { x: dir.x * 40, y: 12, z: dir.z * 40 }); d.ui.call(L.p.done, c === d.A); }
    if (what === 'bite') { skull(f.body, p); this.gore(f, p, out, 1.3); sound.hit(1.4, false); sound.crunch(); sound.roar(1.1, 1.6); rig.shake(0.8); d.hold(0.12); }
    if (what === 'shake') { skull(f.body, p); this.gore(f, p, out, 0.8); sound.tear(); rig.shake(0.6); }
    if (what === 'rend') { skull(f.body, p); this.gore(f, p, out, 2.4); fx.flash(p, '#ffb060', 1.5, 34); if (f.lost('head')) this.limb(f, dir); else this.behead(f, out, 1.3); sound.tear(); sound.hit(1.6, false); sound.roar(0.8, 2.4); rig.shake(1); d.ui.call(L.p.done, c === d.A); }
  }
  behead(f, dir, k) { const p = f.parts.head || { key: 'head', label: 'head', cut: true }; if (f.parts.head?.gone || !f.body.bones.head) return; if (f.parts.head) f.parts.head.gone = true; sever(f.body, p, this.d.fx, dir, k); }
  limb(f, dir) { const p = ['armL', 'armR'].map((k) => f.parts[k]).find((q) => q && !q.gone); if (p) { p.gone = true; sever(f.body, p, this.d.fx, dir, 1.3); } }
  /** Opens a hole in the chest and leaves it there. */
  wound(f) {
    const b = f.body, g = this.hole = new THREE.Group(), k = clamp(b.k || 1, 1, 1.5); if (f.kaiju) { const rim = new THREE.Mesh(torn, meat), pit = new THREE.Mesh(ball(1, 0, 18), this.pit); rim.scale.set(6.6 * k, 6.4 * k, 2.8 * k); pit.scale.set(3.9 * k, 3.7 * k, 2.4 * k); pit.position.z = 1.3 * k; g.add(rim, pit); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, m = new THREE.Mesh(cyl(0.12, 0.6, 4.6, 8), this.flesh); m.position.set(Math.cos(a) * 5 * k, Math.sin(a) * 5 * k, 2 * k); m.rotation.set(rnd(0.6, 1.2), 0, a - 1.57); g.add(m); } }
    else { const pit = new THREE.Mesh(cyl(4, 4, 1.2, 9), this.pit); pit.rotation.x = Math.PI / 2; g.add(pit); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, m = new THREE.Mesh(plate([[-1.7, 0], [1.6, 0.2], [rnd(-0.6, 0.6), rnd(2.4, 4)]], 0.4, 0.06), i % 3 ? b.mats.frame : b.mats.armor); m.position.set(Math.cos(a) * 3.7, Math.sin(a) * 3.7, 0.5); m.rotation.set(0, 0, a - 1.57); m.rotateX(rnd(0.7, 1.3)); g.add(m); } for (const [i, w] of wires.slice(0, 3).entries()) { const m = new THREE.Mesh(w, b.mats.rubber); m.scale.setScalar(1.2); m.position.set(i * 1.6 - 1.6, -1, 1); m.rotation.x = -0.9; g.add(m); } g.scale.setScalar(k); }
    vital(b, a1); b.bones.chest.worldToLocal(a1); g.position.copy(a1); g.position.z -= b.rig.fore ? 2.4 : 1.4; if (b.rig.fore) g.rotation.x = 0.35; b.bones.chest.add(g);
  }
  update(dt, real, time) {
    const L = this.live; if (!L) return; const { d } = this, { fx } = d, { c, f } = L; L.t = c.state === 'finish' ? c.t : L.t + dt; c.grasp = (c.grasp || V()); this.hand(c.grasp);
    if (L.dark && f.state === 'finished') { f.body.limp = damp(f.body.limp, 0.55, 2.4, dt); }
    if (L.item) {
      const it = L.item, k = L.t - L.from, h = this.hand(a1), y = c.body.yaw; it.position.set(h.x + Math.sin(y) * 2, h.y + 3.4, h.z + Math.cos(y) * 2); it.quaternion.setFromAxisAngle(UP, y); if (f.kaiju) { const beat = Math.max(0, Math.sin(k * 7.5)) ** 6; it.scale.setScalar(clamp(f.body.k || 1, 1, 1.4) * (1 + beat * 0.13)); this.flesh.emissiveIntensity = 0.1 + beat * 0.5; if (Math.random() < dt * 40) fx.goo.emit({ x: it.position.x + rnd(-2, 2), y: it.position.y - 3, z: it.position.z + rnd(-2, 2), vx: 0, vy: -3, vz: 0, grav: 50, life: 1.4, size: 1.6, streak: 0.06, r: 0.02, g: 0.2, b: 0.95, a: 1, fade: 0.2 }); } else { this.d.show.glow(it.position, LOOKS.sun || LOOKS.fire, Math.random() < 0.5 ? 1 : 0, null, 22); if (Math.random() < dt * 14) fx.sparks(it.position.x, it.position.y, it.position.z, 8, [0, 0.3, 0], 26); }
      // Whatever still joins it to the body stretches, sags and snaps.
      const from = vital(f.body, a2), gap = from.distanceTo(it.position), snap = clamp((gap - 17) / 13), n = 5, seg = 6; for (let i = 0; i < n; i++) { const off = Math.sin(i * 2.4) * 2.2, up = Math.cos(i * 2.4) * 2.2, cut = snap > (i + 1) / (n + 1); let q = null; for (let j = 0; j <= seg; j++) { const u = j / seg, sag = Math.sin(u * Math.PI) * Math.max(0, 9 - gap * 0.2), w = V().lerpVectors(from, it.position, u); w.x += Math.cos(y) * off * (1 - u * 0.5); w.z -= Math.sin(y) * off * (1 - u * 0.5); w.y += up * (1 - u * 0.5) - sag; if (q) { const m = this.cords[i * seg + j - 1]; m.visible = !cut; if (m.visible) { const l = q.distanceTo(w), r = (0.55 - i * 0.05) * clamp(16 / Math.max(gap, 12), 0.35, 1); m.position.copy(q); m.quaternion.setFromUnitVectors(UP, w.clone().sub(q).normalize()); m.scale.set(r, l * 1.05, r); } } q = w; } if (cut && !(L.snap & 1 << i)) { L.snap |= 1 << i; const m = V().lerpVectors(from, it.position, 0.5); this.gore(f, m, a1.set(0, 0, 0), 0.25); d.sound.tear(); d.rig.shake(0.2); } }
    } else for (const m of this.cords) m.visible = false;
    if (L.charge) { const p = this.hand(V()), k = clamp((L.t - 0.8) / 1.9); d.show.glow(p, L.charge, 3 + Math.round(k * 5), null, 22 + k * 50); d.rig.shake(real * (1.4 + k * 2)); if (Math.random() < dt * (6 + k * 20)) fx.flash(p, L.charge.css, 0.4 + k * 0.6, 9 + k * 14); }
    if (L.beam > 0) { L.beam -= dt * 1.5; const k = clamp(L.beam / 0.5), e = L.beamAt.clone().addScaledVector(L.beamDir, 330); if (!L.K.beam) L.K = { ...LOOKS.sun, ...L.K, beam: LOOKS.sun.beam }; fx.tint(fx.sun[0], L.K, 2.2); fx.tint(fx.sun[1], L.K, 5); d.b0 = null; fx.aimBeam(fx.sun[0], L.beamAt, e, 9 * k, k * 0.5, time); fx.aimBeam(fx.sun[1], L.beamAt, e, 3.6 * k, k, time); if (L.beam <= 0) for (const m of fx.sun) m.visible = false; }
    if (f.kaiju && this.hole && Math.random() < dt * 20) { const p = vital(f.body, V()); fx.goo.emit({ x: p.x, y: p.y, z: p.z, vx: -Math.sin(c.body.yaw) * 7, vy: rnd(-2, 5), vz: -Math.cos(c.body.yaw) * 7, grav: 50, life: 1.5, size: 2, streak: 0.06, r: 0.02, g: 0.2, b: 0.95, a: 1, fade: 0.2 }); } else if (this.hole && Math.random() < dt * 9) { const p = vital(f.body, V()); fx.sparks(p.x, p.y, p.z, 12, [0, 0.2, 0], 30); fx.steam(p); }
  }
  /** Cuts between a few framed shots. True while it owns the camera. */
  camera(cam, real) {
    const L = this.live; if (!L || (L.t > L.p.end - 0.25 && !this.d.fight?.over)) return false; const { c, f, p, t } = L, A = c.body.pos, B = f.body.pos, y = c.body.yaw, big = Math.max(1, c.body.k || 1, f.body.k || 1), long = c.body.rig.fore ? 1.25 : 1, s = L.side, dx = Math.sin(y), dz = Math.cos(y), at = (o, fwd, side, up) => o.set(A.x + dx * fwd * big + dz * side * s * big, A.y + up * big, A.z + dz * fwd * big - dx * side * s * big);
    const grab = L.id === 'heart' || L.id === 'core', n = t > p.kill + 0.35 ? 3 : grab ? (t < 1.18 ? 0 : t < 3.12 ? 1 : 2) : L.id === 'blast' ? (t < 0.62 ? 0 : t < 2.62 ? 1 : 2) : L.id === 'maul' ? (t < 0.6 ? 0 : t < 2.95 ? 1 : 2) : t < 2.5 ? 0 : 2, cut = n !== L.shot; if (cut) { L.shot = n; L.st = 0; } L.st += real; const e = V(), g = V(), q = L.st; let fov = 44;
    if (n === 0) { at(e, 4 + q * 5, 104 * long - q * 8, 24 + q * 3); at(g, 26 * long, 0, 51); } else if (n === 1) { const m = L.id === 'maul' ? skull(f.body, V()) : vital(f.body, V()); g.copy(m); const huge = big > 1.3, boss = huge && c.body.k > 1.3, out = (huge ? 72 : L.id === 'maul' ? 78 : 52) - q * 4, back = boss ? -34 : L.id === 'maul' ? 4 : huge ? 34 : 20; e.set(m.x - dx * back * big + dz * out * s * big, m.y + (L.id === 'maul' ? -6 : 8) * big, m.z - dz * back * big - dx * out * s * big); g.x -= dx * (L.id === 'maul' ? 8 : 6); g.z -= dz * (L.id === 'maul' ? 8 : 6); fov = 42; }
    else if (n === 2) { if (grab) { const h = this.hand(V()).y - A.y; if (big > 1.3) { at(e, 24, 112 - q * 5, 22); at(g, 20, 0, 52); } else { at(e, 9, 74 - q * 6, h * 0.55); at(g, 12, 0, h - 8); } fov = 50; } else if (L.id === 'blast') { at(e, 20, 116, 26); at(g, 46, 0, 48); fov = 54; } else if (L.id === 'maul') { at(e, 20, 88, 20); at(g, 34, 0, 52); } else { at(e, 10, 84 - q * 5, 16); at(g, 22, 0, 60); fov = 52; } } else { at(e, 14, 122 * long + q * 5, 32 + q * 4); at(g, 32, 0, 30); fov = 46; }
    // Never inside a building: come in along the sight line until there is air.
    const dir = a1.copy(e).sub(g), l = dir.length(); dir.divideScalar(l); const free = this.d.city.ray(g, dir, l + 4, 3); if (free < l) e.copy(g).addScaledVector(dir, Math.max(34, free - 4)); e.y = Math.max(4, e.y); if (cut) { this.cam.copy(e); this.look.copy(g); } else { const k = 1 - Math.exp(-7 * real); this.cam.lerp(e, k); this.look.lerp(g, k); }
    cam.position.copy(this.cam); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(this.look); return true;
  }
  clear() { document.body.classList.remove('cine'); if (this.hole) { this.hole.removeFromParent(); this.hole = null; } this.heart.visible = this.core.visible = false; for (const m of this.cords) m.visible = false; if (this.live?.beam > 0) for (const m of this.d.fx.sun) m.visible = false; this.live = null; }
}
const d2 = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const powerLook = (c) => { const p = c.powers.map((id) => POWERS[id]).find((q) => ['beam', 'cone', 'shot', 'tether'].includes(q.type) && LOOKS[q.look]?.add); return p?.look || 'sun'; };
