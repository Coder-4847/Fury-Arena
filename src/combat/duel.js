// Runs one fight: feeds input and AI to the rules, copies the result onto the bodies, and stages the spectacle.
import * as THREE from 'three';
import { Combatant, Fight } from './fight.js';
import { Brain, Nav } from './ai.js';
import { Coach } from './coach.js';
import { Motion } from './motion.js';
import { makeBody } from './cast.js';
import { Spectacle } from '../render/spectacle.js';
import { Finale, vital, skull } from '../render/finale.js';
import { finishersFor, FINISHERS } from '../data/finishers.js';
import { LOOKS } from '../render/looks.js';
import { sever, rejoin, rejoinAll, stumpOf } from '../render/sever.js';
import { POWERS } from '../data/powers.js';
import { tune } from '../data/classes.js';
import { EDGE } from '../world/layout.js';
import { qaxis, qmul } from '../world/ruin.js';
import { clamp, lerp, smooth, damp, wrapAngle } from '../core/math.js';

/** Armour that tears off as the hull drops: [hull fraction, mesh]. */
const SHED = [[0.82, 'clavR|accent'], [0.68, 'clavR|armor'], [0.57, 'shinL|armor'], [0.47, 'armL|armor'], [0.37, 'thighR|armor'], [0.27, 'head|accent'], [0.18, 'clavL|armor'], [0, 'foreR|armor']];
const V = () => new THREE.Vector3(), a1 = V(), a2 = V(), a3 = V();

/** Stands in for an opponent when there is none, so the player keeps every move in free roam. */
const NOBODY = { pos: new THREE.Vector3(0, 0, 1e5), yaw: 0, vel: new THREE.Vector3(), grounded: true, wall: 0, smashed: 0, dashing: false, extent: () => 0, shove() {}, fling() {}, hop() {}, point: (a, o) => o.set(0, 0, 1e5) };
/** Strikes that carry the whole body forward hard enough to go through a wall. */
const RAMS = new Set(['shoulder charge', 'flying knee', 'ram', 'body slam', 'plough toss', 'gore', 'pounce']);

export class Duel {
  constructor(ctx) { Object.assign(this, ctx); this.cast = {}; this.active = false; this.stop = 0; this.slow = 0; this.nav = null; this.navV = 0; this.show = new Spectacle({ scene: this.scene, city: this.city, fx: this.fx, sound: this.sound, rig: this.rig, wreck: this.wreck, duel: this }); this.finale = new Finale(this); this.wire(); }
  set ui(u) { this._ui = u; this.show.ui = u; }
  get ui() { return this._ui; }
  get foe() { return this.active && !this.solo ? this.B.body : null; }
  get bodies() { return this.foe ? [this.player, this.foe] : [this.player]; }
  /** Bodies are built the first time they are needed, then reused. The same machine on both sides gets enemy paint. */
  castBody(id, side) {
    const rival = side === 'foe' && id === this.player.data.id, key = `${side}:${id}${rival ? ':rival' : ''}`; if (!this.cast[key]) { const c = this.cast[key] = makeBody(id, this.city, {}, rival), b = c.body; b.events = side === 'foe' ? this.bodyEvents(b) : this.playerEvents; b.group.visible = false; if (b.skin) { const w = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)).setAttribute('soft', new THREE.Float32BufferAttribute(3, 1)), b.mats.hide); w.castShadow = true; w.frustumCulled = false; b.group.add(w); } this.scene.add(b.group); }          // the empty triangle compiles the un-skinned hide early
    return this.cast[key];
  }
  /** Swaps the machine the player drives. */
  pilot(id) { this.end(); const old = this.player, { body } = this.castBody(id, 'me'); if (old) old.group.visible = false; this.player = body; body.group.visible = true; return body; }
  /** o: hull = opponent's hull multiplier, start = how healthy the player begins, duo = a second person drives the opponent, coach = training. */
  start(id, skill, o = {}) {
    this.duo = !!o.duo; this.coach = null; this.rig.duo = this.duo;
    this.end(); this.city.restore(); this.solo = id === 'free'; if (this.solo) { this.startSolo(); return; } this.id = id; const { data, body } = this.castBody(id, 'foe'), me = this.player; body.group.visible = true; me.place(0, -64, 0); body.place(0, body.k > 1.3 ? 74 : 64, Math.PI);
    const A = this.A = new Combatant(me, me.data, tune(me.data)), T = tune(data), B = this.B = new Combatant(body, data, { ...T, hull: Math.round(T.hull * (o.hull || 1)) }); this.fight = new Fight(A, B, this.city, this.rules()); this.nav ||= new Nav(this.city.solids, EDGE); this.brain = this.duo ? { update: () => this.second || { mx: 0, mz: 0 } } : new Brain(B, this.fight, skill, Math.random, this.nav); A.hp = A.maxHp * (o.start || 1); if (o.coach) { this.brain = this.coach = new Coach(this, o.touch); const F = this.fight, tell = F.emit; F.emit = (n, ...a) => { tell.call(F, n, ...a); this.coach?.hear(n, { me: a[0] === A, combo: a[0]?.combo, button: a[0]?.btn }); }; }
    for (const c of [A, B]) { c.body.motion = new Motion(c, (aim, out) => c.foe.body.point(aim, out, c.body.pos)); c.body.shedAt = 0; c.ghost = 1; c.muzzle = (id, i) => this.show.muzzle(c, id, i); c.vital = (o) => vital(c.body, o); c.skull = (o) => skull(c.body, o); }
    this.active = true; this.lock = true; this.intro = 2.7; this.roared = false; this.rig.side = -1; this.rig.sideT = 0; this.fight.live = false; this.stop = this.slow = 0; this.over = 0; this.sounded = 0; this.beamT = 0; this.tetherT = 0; this.beamC = this.tetherC = this.b0 = null; this.shown = false; this.drip = 0; this.ui.fightStart(me.data, data, A, this.duo); A.ghost = A.hp / A.maxHp; for (const c of [A, B]) this.paint(c);
  }
  startSolo() {
    const me = this.player; me.place(0, -20, 0); const A = this.A = new Combatant(me, me.data, tune(me.data)), B = this.B = new Combatant(NOBODY, me.data, tune(me.data)); B.hidden = true; this.fight = new Fight(A, B, this.city, this.rules()); me.motion = new Motion(A, (aim, out) => out.set(me.pos.x + Math.sin(me.yaw) * 27, me.pos.y + { head: 62, chest: 50, gut: 38, shin: 12 }[aim] * me.k, me.pos.z + Math.cos(me.yaw) * 27)); me.shedAt = 0; A.ghost = 1; A.muzzle = (id, i) => this.show.muzzle(A, id, i);
    this.active = true; this.lock = false; this.intro = this.stop = this.slow = this.over = this.beamT = this.tetherT = this.drip = 0; this.beamC = this.tetherC = this.b0 = null; this.shown = false; this.ui.soloStart(A); this.paint(A);
  }
  /** Moves the fight somewhere else. The old arena is cleared away first. */
  travel(place) { this.end(); this.wreck.clear(); this.city.load(place); this.nav = null; this.navV = 0; this.wire(); }
  /** What the city tells us as it comes apart. */
  wire() {
    const { city, fx, sound, rig, ui } = this, near = (p) => clamp(1.2 - rig.cam.position.distanceTo(p) / 420, 0.15, 1), who = (m) => this.A?.body === m ? this.A : this.B; city.breakage.wreck = this.wreck;
    Object.assign(city.breakage.on, {
      rumble: (p, k) => { sound.crumble(k * near(p)); rig.shake(0.32 * k * near(p)); }, creak: (b) => { sound.creak(); city.crowd.evacuate(b); for (let i = 0; i < 6; i++) this.wreck.dust({ x: b.x + (Math.random() - 0.5) * b.hx * 2, y: 8 + Math.random() * 14, z: b.z + (Math.random() - 0.5) * b.hz * 2 }, 9, { x: 0, y: -3, z: 0 }, 0.3, 1.6); },
      fall: (P, k) => { sound.collapse(k * near(P.p)); rig.shake(0.6 * k * near(P.p)); city.crowd.evacuate(P.b, 10); }, levelled: () => { if (this.active) this.levelled = city.ruins.fallen; },
      burst: (P, p) => { const f = P.thrown || P.held; fx.ring(p.x, 0, p.z, 70, 0.4); this.wreck.surge({ x: p.x, z: p.z }, f ? 0.9 : 0.6); sound.collapse(0.35); rig.shake(0.5 * near(p)); if (f) this.hold(0.06); },
      bury: (m, n) => { const c = who(m); if (this.active && c && c.hp > 0) { this.fight.bury(c, n); fx.sparks(m.pos.x, m.pos.y + 60, m.pos.z, 12, [0, 0.6, 0], 34); } }, struck: (P, m) => { const c = who(m); if (this.active && c && P.by && P.by.foe === c) { this.fight.propHit(P.by, c); if (P.by === this.A) this.ui.call('Direct hit', true); } },
    });
  }
  end() {
    if (!this.active) return; this.active = false; this.coach = null; this.rig.duo = false; this.ui.lesson(null); this.sound.beam(false); this.finale.clear(); this.show.clear(); this.ui.veil(null); this.fx.clearFight(); this.city.restore(); this.levelled = 0;
    for (const c of this.solo ? [this.A] : [this.A, this.B]) { const b = c.body; b.act = null; b.reel = b.charge = b.gravity01 = 0; b.guarding = false; b.ram = b.smashed = 0; b.under = false; b.fall = 0; b.limp = 0; b.rising = 0; b.ail = null; rejoinAll(b); b.t = c.base || b.t; b.group.traverse((m) => { if (m.shed) { m.visible = true; m.shed = false; } }); c.hp = c.maxHp; this.paint(c); }
    if (!this.solo) this.B.body.group.visible = false; this.fight = null;
  }
  paint(c) { const h = 1 - c.hp / c.maxHp, m = c.body.mats; if (c.kaiju) m.hide.userData.u.uHurt.value = h; else for (const k of ['armor', 'accent', 'dark', 'frame']) m[k].userData.hurt.value = h; }

  bodyEvents(b) { const e = this.playerEvents; return { footfall: e.footfall, land: e.land, bump: e.bump, jetStart: e.jetStart }; }
  hold(t) { this.stop = Math.max(this.stop, t); }
  mid(c, s, out) { c.body.tip(s.limb, out); c.foe.body.point(s.aim, a3, c.body.pos); return out.lerp(a3, s.limb === 'T' || s.limb === 'B' ? 0.6 : 0.35); }
  rules() {
    const { fx, rig, sound, city, ui } = this, dir = (c) => { const y = this.fight.bearing(c); return a2.set(Math.sin(y), 0, Math.cos(y)); }, say = (c, mine, theirs) => ui.call(c === this.A || this.duo ? mine : theirs, c === this.A || this.duo);
    return {
      contact: (c, s) => {                                                     // fists and tails do not stop at the opponent
        const p = c.body.tip(s.limb, V()), d = dir(c), y = c.body.yaw, v = { x: Math.sin(y) * 20, y: 6, z: Math.cos(y) * 20 }, r = s.limb === 'T' ? 13 : s.limb === 'B' ? 12 : 7; if (c.kaiju ? s.limb !== 'T' : true) { p.x += Math.sin(y) * 4; p.z += Math.cos(y) * 4; }
        if (this.city.blast(p, r, 0.45 + s.dmg / 48, v)) { fx.sparks(p.x, p.y, p.z, 24, [-d.x * 0.4, 0.5, -d.z * 0.4], 36); rig.shake(0.25); this.hold(0.035); }
      },
      pry: () => sound.creak(), ripped: (c, P) => { sound.tear(); sound.collapse(0.5); rig.shake(0.75); c.lift = { p: { ...P.p }, yaw: c.body.yaw }; for (let i = 0; i < 9; i++) this.wreck.dust({ x: P.p.x + (Math.random() - 0.5) * 28, y: 4 + Math.random() * 12, z: P.p.z + (Math.random() - 0.5) * 28 }, 14, { x: 0, y: -6, z: 0 }); this.wreck.cell({ x: P.p.x, y: 9, z: P.p.z }, { x: 0, y: 4, z: 0 }, P.b.style, 14); }, hurled: () => { sound.swing(1); rig.shake(0.35); }, dropped: () => sound.creak(),
      ...this.show.rules(), ...this.finale.rules(),
      taunt: (c) => { if (c.kaiju) { sound.roar(0.9 + Math.random() * 0.3, 1.5); rig.shake(0.35); } else { const p = c.body.tip('R', V()); fx.sparks(p.x, p.y, p.z, 40, [0, 0.6, 0], 34); sound.block(); rig.shake(0.2); } },
      swing: (c, s) => sound.swing(clamp((s.dmg || 30) / 80)),
      hit: (c, f, s, dmg, counter) => {
        const k = clamp(s.dmg / 58, 0.45, 1.6), p = this.mid(c, s, V()), d = dir(c).clone(); p.floor = f.body.pos.y; fx.impact(p, d, k); sound.hit(k, f.kaiju); rig.shake(0.3 + 0.32 * k); rig.punch = 3.5 * k; this.hold(0.045 + 0.075 * k);
        if (f.kaiju) fx.blood(p, d, k); else { fx.shard(p, d, Math.round(3 + 5 * k), '#' + f.body.mats.armor.color.getHexString()); }
        f.body.sp.drop.kick(-9 * k); if (f.body.sp.headX) f.body.sp.headX.kick(-4 * k); if (counter) say(c, 'Counter hit', ''); if (c === this.A) ui.combo(c.combo, c.comboDmg + dmg);
      },
      block: (c, f, s) => { const p = this.mid(c, s, V()), d = dir(c); fx.sparks(p.x, p.y, p.z, 34, [-d.x * 0.5, 0.5, -d.z * 0.5], 48); fx.flash(p, '#9fd0ff', 0.7, 11); sound.block(); rig.shake(0.3); this.hold(0.05); f.body.sp.drop.kick(-6); },
      parry: (c, f, s) => { const p = this.mid(c, s, V()), d = dir(c); fx.sparks(p.x, p.y, p.z, 70, [-d.x, 0.6, -d.z], 70); fx.flash(p, '#d8ecff', 1.5, 26); fx.halo(p, d, 34); sound.parry(); rig.shake(0.45); this.hold(0.14); this.slow = 0.35; say(f, 'Parry', 'Parried'); },
      break: (c, f) => { say(c, 'Guard broken', 'Your guard broke'); sound.tear(); rig.shake(0.6); }, dodge: (c, f) => say(f, 'Dodged', ''),
      shock: (c, s) => { const p = c.body.tip(s.limb, V()), y = c.body.pos.y; fx.puff(p.x, y, p.z, s.shock, 11); fx.ring(p.x, y, p.z, 48 * s.shock, 0.35); fx.crack(p.x, y, p.z, 34 * s.shock); if (y < 1) city.shock(p.x, p.z, 0.9 * s.shock, 10); rig.shake(0.35 * s.shock); sound.footfall(1.2); },
      damage: (c, f, dmg, kind) => { this.paint(f); if (!f.kaiju) this.tear(f, dir(c)); if (kind === 'power') { const p = f.body.point('chest', V(), c.body.pos), d = dir(c).clone(); fx.impact(p, d, 1.5); if (f.kaiju) fx.blood(p, d, 1.6); else fx.shard(p, d, 10); sound.hit(1.4, f.kaiju); this.hold(0.12); rig.shake(0.8); } },
      sever: (c, f, part) => { const b = f.body, d = dir(c).clone(), p = sever(b, part, fx, d, 1); if (f.kaiju) { fx.blood(p, d, part.cut ? 2.6 : 1.6); sound.roar(1.25, 1.4); } else { fx.shard(p, d, 16, '#' + b.mats.armor.color.getHexString()); fx.sparks(p.x, p.y, p.z, 150, [d.x * 0.6, 0.7, d.z * 0.6], 66); fx.flash(p, '#ffb060', 1.5, 34); } sound.tear(); sound.hit(1.5, f.kaiju); rig.shake(0.9); this.hold(0.2); this.slow = Math.max(this.slow, 0.45); say(c, part.cut ? `${part.label} torn off` : `${part.label} crippled`, part.cut ? `Your ${part.label} is gone` : `Your ${part.label} is crippled`); },
      mended: (c, part) => { rejoin(c.body, part.key); const p = stumpOf(c.body, part.key).getWorldPosition(V()), L = LOOKS[c.kaiju ? 'thorn' : 'scrap']; this.show.glow(p, L, 80, null, 50); fx.flash(p, L.css, 1.2, 28); say(c, `${part.label} back on`, `It has its ${part.label} back`); },
      denied: (c, id) => { if (c === this.A) { ui.call(c.cool[id] > 0 ? 'Recharging' : 'Not enough energy', false); sound.ui(); } },
      cast: (c, id) => { if (c === this.A) ui.call(POWERS[id].label, true); if (c.kaiju) { sound.roar(POWERS[id].type === 'wave' ? 1.15 : 0.85, 1.1); if (!this.solo && c !== this.A) ui.call(POWERS[id].label, false); } else sound.charge(POWERS[id].fire, POWERS[id].type === 'beam' ? 1.4 : 0.8); },
      tether: (c, ok) => { sound.tether(); this.tetherT = 0.5; this.tetherC = c; this.tetherP = POWERS[c.power]; this.tetherHit = ok; rig.shake(0.4); if (ok) { const p = c.foe.body.point('chest', V(), c.body.pos); fx.flash(p, LOOKS[POWERS[c.power]?.look || 'gravity'].css, 1.3, 24); fx.sparks(p.x, p.y, p.z, 30, [0, 0.5, 0], 40); this.hold(0.08); } },
      beam: (c, on) => { this.beamC = on ? c : null; sound.beam(on); if (on) { rig.shake(0.7); this.hold(0.05); } },
      dive: (c) => { const p = c.body.pos; fx.puff(p.x, p.y, p.z, 1.7, 16); fx.crack(p.x, p.y, p.z, 80); fx.ring(p.x, p.y, p.z, 60, 0.4); rig.shake(0.7); sound.land(); if (c.foe === this.A) ui.call('It went under. Move!', false); }, tell: (c) => { rig.shake(0.5); sound.footfall(1.4); },
      erupt: (c) => { const p = c.body.pos; city.blast({ x: p.x, y: 20, z: p.z }, 30, 9, { x: 0, y: 30, z: 0 }); fx.puff(p.x, p.y, p.z, 2, 17); fx.crack(p.x, p.y, p.z, 95); fx.ring(p.x, p.y, p.z, 80, 0.5); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; fx.spike(p.x + Math.cos(a) * 24, p.y, p.z + Math.sin(a) * 24, 20, -a + 1.57); } city.shock(p.x, p.z, 1.8, 20); rig.shake(1); sound.land(); sound.roar(1, 1.5); },
      grabbed: (c, f) => { sound.block(); sound.tear(); rig.shake(0.4); const p = f.body.point('gut', V(), c.body.pos); fx.sparks(p.x, p.y, p.z, 40, [0, 0.4, 0], 36); this.hold(0.06); }, clash: () => { sound.parry(); ui.call('Grapple broken', true); }, thrown: () => { sound.swing(1); rig.shake(0.3); },
      wall: (c) => { const p = c.body.pos; fx.puff(p.x, p.y + 30, p.z, 1.4, 15); fx.sparks(p.x, p.y + 40, p.z, 60, [0, 0.3, 0], 50); rig.shake(0.8); sound.land(); },
      slam: (c) => { const p = c.body.pos; city.blast({ x: p.x, y: p.y + 8, z: p.z }, 24, 1.1, { x: 0, y: 12, z: 0 }); fx.puff(p.x, p.y, p.z, 1.9, 17); fx.ring(p.x, p.y, p.z, 92, 0.5); fx.crack(p.x, p.y, p.z, 90); if (p.y < 1) this.crush(city.shock(p.x, p.z, 1.9, c.kaiju ? 26 : 22)); if (c.kaiju) fx.splat(p.x, p.z, 34, p.y); rig.shake(1); sound.land(); this.hold(0.06); },
      ko: (c, f) => { this.slow = 1.7; this.hold(0.22); rig.shake(1); sound.beam(false); this.beamC = null; if (f.kaiju) sound.roar(0.7, 2.6); else { sound.tear(); sound.land(); } const p = f.body.point('chest', V(), c.body.pos), d = dir(c).clone(); if (f.kaiju) fx.blood(p, d, 3); else { fx.shard(p, d, 24); fx.sparks(p.x, p.y, p.z, 160, [0, 0.6, 0], 70); fx.flash(p, '#ffb060', 2.4, 60); } this.over = 0.001; },
    };
  }
  /** Rips real armour off when hull thresholds pass. */
  tear(c, d) { const f = c.hp / c.maxHp, b = c.body; while (b.shedAt < SHED.length && f <= SHED[b.shedAt][0]) { const [bone] = SHED[b.shedAt][1].split('|'), m = b.bones[bone].children.find((x) => x.name === SHED[b.shedAt][1]); b.shedAt++; if (!m?.visible || (() => { for (let o = m; o; o = o.parent) if (!o.visible) return true; })()) continue; this.fx.shed(m, d); m.shed = true; const p = m.getWorldPosition(V()); this.fx.sparks(p.x, p.y, p.z, 70, [d.x, 0.7, d.z], 50); this.sound.tear(); this.rig.shake(0.4); if (f > 0) this.ui.call(c === this.A ? 'Armour lost' : 'Armour torn off', c !== this.A); } }

  /** Returns the time the rest of the world should advance by. */
  pace(dt) { if (this.stop > 0) { this.stop -= dt; return dt * 0.03; } if (this.slow > 0) { this.slow -= dt; return dt * 0.3; } return dt; }
  /** cmd is the player's movement plus pressed actions. */
  update(dt, real, cmd, time) {
    const { A, B, fight, fx } = this; if (!this.solo && this.city.ruins.version !== this.navV && (this.navT = (this.navT || 0) - dt) <= 0) { this.navT = 0.7; this.navV = this.city.ruins.version; this.nav.refresh(); } if (this.intro > 0) { this.intro -= real; if (!this.roared && this.intro < 2.2) { this.roared = true; if (B.kaiju) this.sound.roar(1, 2); else this.sound.horn(); this.rig.shake(0.7); } if (this.intro <= 0) { fight.live = true; this.ui.call('Fight', true); } }
    const ai = !this.solo && fight.live && !fight.over ? this.brain.update(dt) : { mx: 0, mz: 0 }; if (this.intro > 0 || fight.over) cmd = { mx: 0, mz: 0 };
    fight.update(dt, cmd, ai); this.finale.guide();
    for (const [c, m] of this.solo ? [[A, cmd]] : [[A, cmd], [B, ai]]) this.drive(c, m, dt);
    this.powers(dt, time); this.show.update(dt, time); this.finale.update(dt, real, time); fx.fightUpdate(dt, () => this.sound.crunch());
    if ((this.drip -= dt) < 0) { this.drip = 0.13; for (const c of this.solo ? [A] : [A, B]) { const h = c.hp / c.maxHp; if (Math.random() > (1 - h) * 0.9 || c.hidden) continue; const p = c.body.point(Math.random() < 0.5 ? 'chest' : 'gut', V(), { x: c.body.pos.x + Math.random() - 0.5, z: c.body.pos.z + Math.random() - 0.5 }); if (c.kaiju) { fx.goo.emit({ x: p.x, y: p.y - 6, z: p.z, vx: 0, vy: -4, vz: 0, grav: 50, life: 1.3, size: 1.8, streak: 0.06, r: 0.02, g: 0.2, b: 0.95, a: 1, fade: 0.2 }); if (Math.random() < 0.3) fx.splat(p.x, p.z, 6 + Math.random() * 6, c.body.pos.y); } else if (h < 0.65) { fx.sparks(p.x, p.y, p.z, 7, [0, 0.2, 0], 22); fx.steam(p); } }
      for (const c of this.solo ? [A] : [A, B]) for (const k in c.parts) if (c.parts[k].gone && !c.hidden && Math.random() < 0.55) { const p = stumpOf(c.body, k).getWorldPosition(V()); if (c.kaiju) { for (let i = 0; i < 3; i++) fx.goo.emit({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 16, vy: Math.random() * 9, vz: (Math.random() - 0.5) * 16, grav: 55, life: 1.4, size: 1.6, streak: 0.05, r: 0.02, g: 0.2, b: 0.95, a: 1, fade: 0.2 }); if (Math.random() < 0.12) fx.splat(p.x, p.z, 8, c.body.pos.y); } else { fx.sparks(p.x, p.y, p.z, 9, [0, 0.1, 0], 26); if (Math.random() < 0.4) fx.steam(p); } } }
    if (this.over) { this.over += real; if (this.over > (this.finale.live ? 5.2 : 4.2) && !this.shown) { this.shown = true; this.onEnd(fight.winner === A, { time: fight.time, dealt: A.dealt, taken: B.dealt, best: A.best, hull: A.hp / A.maxHp, finished: !!A.fin, levelled: this.city.ruins.fallen }); } } else this.shown = false;
    if ((this.promptT = (this.promptT || 0) - real) < 0) { this.promptT = 0.2; if (!this.solo && !fight.over && B.state === 'dazed' && !A.busy) { const l = finishersFor(A, B); this.ui.finish(fight.canFinish(A) ? l.map((id) => FINISHERS[id].label) : []); } else this.ui.prompt(A.state === 'dazed' && !fight.over ? 'mash' : fight.over || this.intro > 0 || A.busy ? null : A.prop ? 'held' : (this.solo || B.out || fight.gap(A) > 27) && this.city.canRip(A.body) ? 'rip' : null); }
    this.ui.fight(real, A, this.solo ? null : B);
  }
  drive(c, m, dt) {
    const b = c.body, f = this.fight, dead = c.state === 'ko', aiming = c !== this.A || this.lock, held = c.state === 'held', ref = f.bearing(c); let mx = m.mx || 0, mz = m.mz || 0; if (c.blocking) { mx *= 0.45; mz *= 0.45; } if (c.prop) { mx *= 0.72; mz *= 0.72; }
    // Leaning on a wall for a moment is asking to go through it.
    const mine = c === this.A || this.duo; c.lean = mine && b.wall > 0 && !c.busy && !c.prop && Math.hypot(mx, mz) > 0.5 ? (c.lean || 0) + dt : Math.max(0, (c.lean || 0) - dt * 0.7);
    b.ram = c.state === 'thrown' ? 3 : c.state === 'strike' && RAMS.has(c.cur?.id) || c.state === 'power' && c.stage === 'go' ? 2 : (c === this.A ? m.run || b.dashT > 0 || c.lean > 0.4 : m.barge || c.lean > 0.4) && !c.busy && !c.prop ? 1 : 0; b.under = c.hidden; if (c.state === 'idle' || c.state === 'strike' && c.t < 0.05) b.smashed = 0;
    c.base ||= b.t; { const k = c.pace; b.t = k === 1 ? c.base : { ...c.base, walk: Math.max(0.1, c.base.walk * k), run: Math.max(0.2, c.base.run * k), jump: k > 0 ? c.base.jump : 0.1 }; if (k === 0) mx = mz = 0; }
    b.act = b.motion.sample(dt); b.guarding = c.blocking; b.reel = c.state === 'stun' || c.state === 'pulled' ? Math.max(0.35 * (1 - c.t / Math.max(0.3, c.dur || 1)), c.reel) : c.reel; b.reelDir = Math.cos(wrapAngle((c.reelYaw ?? b.yaw + Math.PI) - b.yaw)) > 0 ? 1 : -1; b.reelTurn = c.reelSide || 0; b.fallDir = c.fallDir || -1;
    const want = c.state === 'thrown' ? smooth(c.t / 0.42) : c.state === 'down' ? 1 : c.state === 'rise' ? 1 - smooth((c.t - 0.12) / 0.78) : dead ? 1 : 0; b.fall = c.state === 'thrown' ? Math.max(b.fall, want) : dead || c.state === 'down' ? Math.min(1, b.fall + dt * (dead ? 0.95 : 5)) : want; b.rising = c.state === 'rise' ? clamp(c.t / 0.9) : 0;
    if (dead) { b.limp = damp(b.limp, 1, 1.5, dt); if (b.fall >= 1 && !b.crashed) { b.crashed = true; f.on.slam(c); } } else b.crashed = false;
    if (c.kaiju) { const s = c.stage; b.sink = !b.skin || !b.rig.fore ? 0 : c.state !== 'power' || c.power !== 'burrow' ? Math.max(0, (b.sink || 0) - dt * 5) : s === 'wind' ? smooth((c.t - 0.38) / 0.32) : s === 'up' ? Math.max(0, 1 - c.t * 6.5) : 1; const h = f.dist(c); b.lookYaw = dead ? 0 : wrapAngle(ref - b.yaw); b.lookPitch = dead ? 0 : clamp((c.foe.body.pos.y - b.pos.y) * -0.008 - 0.08 + (h < 60 ? 0.05 : 0), -0.5, 0.3); }
    b.charge = c.state === 'power' && c.stage === 'wind' && (c.kaiju || POWERS[c.power].pose === 'chest' || POWERS[c.power].type === 'beam') ? clamp(c.t / 0.7) : c.beamLen > 0 ? 1.6 : c.kaiju && c.stage === 'fire' ? 1 : 0; b.gravity01 = c.state === 'power' && c.data.plan === 'robot' ? clamp(c.t / 0.35) : damp(b.gravity01 || 0, 0, 5, dt);
    const locked = c.busy; b.update(dt, { mx, mz, run: m.run && !locked && !c.blocking && !c.prop, jump: m.jump && !c.blocking, jumpHeld: m.jumpHeld, dash: (m.dash || c.dashBuf > 0) && !locked && c.pace > 0, locked, root: locked ? c.root : null, faceRate: c.faceRate, face: this.solo ? locked ? b.yaw : undefined : locked || (aiming && !m.free) ? ref : undefined }); b.pose(dt); if (b.dashT > 0.3) c.dashBuf = 0; if (c.prop) this.lift(c, dt); b.glow(this.fight.time);
  }
  /** Keeps a torn-up building in the hands holding it. */
  lift(c) {
    const P = c.prop, b = c.body, L = b.tip('L', a1), R = b.tip('R', a2), mid = a3.copy(L).add(R).multiplyScalar(0.5), rip = c.state === 'pry', k = rip ? smooth((c.t - 0.62) / 0.7) : 1, s = Math.sin(b.yaw), z = Math.cos(b.yaw), f = (mid.x - b.pos.x) * s + (mid.z - b.pos.z) * z, h = mid.y - b.pos.y;
    // It leans with the arms: upright overhead, tipping forward as they come down.
    const lean = rip ? 0 : clamp(Math.atan2(f - 1, Math.max(4, h - 62)), -0.7, 1.75), half = P.tall / 2 + 3, yaw = b.yaw - c.lift.yaw, qy = qaxis(0, 1, 0, yaw), qp = qaxis(z, 0, -s, lean); P.q = qmul(qp, qy);
    const up = Math.cos(lean) * half, out = Math.sin(lean) * half; P.p.x = lerp(c.lift.p.x, mid.x + s * out, k); P.p.y = lerp(c.lift.p.y, mid.y + up, k); P.p.z = lerp(c.lift.p.z, mid.z + z * out, k);
    if (Math.random() < 0.12) this.wreck.cell({ x: P.p.x, y: P.p.y - half, z: P.p.z }, { x: 0, y: -2, z: 0 }, P.b.style, 1);
  }
  powers(dt, time) {
    const { fx } = this, U = V(), W = V();
    for (const c of this.solo ? [this.A] : [this.A, this.B]) {
      if (c.power === 'orbit' && c.stage === 'wind' && c.body.rig.upperArm && c.t > 0.15) { c.body.tip('L', U); U.y = Math.max(U.y, c.body.pos.y + 45); this.city.gather(U, 95); if (Math.random() < dt * 30) fx.fire.emit({ x: U.x + (Math.random() - 0.5) * 60, y: 4, z: U.z + (Math.random() - 0.5) * 60, vx: 0, vy: 40, vz: 0, drag: 0.3, life: 0.9, size: 1, streak: 0.09, r: 1.6, g: 1.2, b: 5, a: 0.8 }); } else if (this.city.lifted && !this.A.power && !this.B.power) this.city.scatter(this.city.well, 0.2);
      if (c.power === 'burrow' && c.stage === 'under') { const p = c.body.pos; if (!c.mark || Math.hypot(c.mark.x - p.x, c.mark.z - p.z) > 9) { c.mark = { x: p.x, z: p.z }; fx.crack(p.x, 0, p.z, 34); fx.puff(p.x, 0, p.z, 0.7, 10); fx.spike(p.x, 0, p.z, 8, Math.random() * 6); this.city.shock(p.x, p.z, 0.6, 9); this.rig.shake(0.18); this.sound.footfall(0.5); } }
      if (c.kaiju && !this.solo) c.body.group.visible = !(c.power === 'burrow' && (c.stage === 'under' || c.stage === 'tell'));
    }
    const c = this.beamC && this.beamC.beamLen > 0 ? this.beamC : null; this.beamT = damp(this.beamT, c ? 1 : 0, c ? 18 : 12, dt); if (c) this.beamP = POWERS[c.power]; const bp = this.beamP, L = bp && LOOKS[bp.look];
    if (c) { const s = Math.sin(c.body.yaw), k = Math.cos(c.body.yaw); this.b0 = bp.arm ? this.show.hand(c) : this.show.chest(c); this.b1 = V().set(c.body.pos.x + s * c.beamLen, c.body.pos.y + 47, c.body.pos.z + k * c.beamLen); if (c.beamHit) c.foe.body.point('chest', this.b1, c.body.pos); if (c.beamWall && (this.burnT = (this.burnT || 0) - dt) <= 0) { this.burnT = 0.09; const p = this.b1; this.city.blast({ x: p.x + s * 3, y: p.y, z: p.z + k * 3 }, 6.5, 0.8, { x: -s * 12, y: 8, z: -k * 12 }); if (bp.look === 'sun' && Math.random() < 0.12) this.wreck.fire({ x: p.x, y: p.y - 4, z: p.z }); }
      if (c.beamHit || c.beamWall) { const p = this.b1; bp.look === 'sun' ? fx.sparks(p.x, p.y, p.z, 5, [-s, 0.5, -k], 58) : this.show.glow(p, L, 5, a1.set(-s, 0.5, -k), 58); if (Math.random() < dt * 24) { fx.flash(p, L.css, 1.1, 13); if (c.beamHit && c.foe.kaiju) fx.blood(p, a1.set(-s, 0.2, -k), 0.3); fx.puff(p.x, p.y, p.z, 0.3, 8); } } this.rig.shake(dt * 2.6); }
    if (c && bp.jag) { this.jagT = (this.jagT || 0) - dt; if (this.jagT < 0) { this.jagT = 0.045; for (let i = 0; i < 3; i++) this.show.arc(this.b0, this.b1.clone().add(a1.randomDirection().multiplyScalar(5)), L, 0.8 - i * 0.2, 0.07, 0.07); } }
    if (this.b0 && bp) { const wd = bp.width * (bp.jag ? 0.6 : 1); fx.tint(fx.sun[0], L, 2.2); fx.tint(fx.sun[1], L, 5); fx.aimBeam(fx.sun[0], this.b0, this.b1, wd * this.beamT, this.beamT * (bp.jag ? 0.35 : 0.75), time); fx.aimBeam(fx.sun[1], this.b0, this.b1, wd * 0.4 * this.beamT, this.beamT * (bp.jag ? 0.4 : 1), time); }
    const t = this.tetherC, live = t && (t.foe.state === 'pulled' || this.tetherT > 0.25); this.tetherT = live && t.foe.state === 'pulled' ? 0.5 : Math.max(0, this.tetherT - dt); if (t && this.tetherT > 0) { const L = LOOKS[this.tetherP.look]; fx.tint(fx.tetherM, L, L.thin ? 0.9 : 2.4); this.show.source(t, this.tetherP, U); if (this.tetherHit) t.foe.body.point('chest', W, t.body.pos); else W.set(U.x + Math.sin(t.body.yaw) * 190, U.y - 6, U.z + Math.cos(t.body.yaw) * 190); fx.aimBeam(fx.tetherM, U, W, L.thin ? 0.9 : 1.9, clamp(this.tetherT * 3), time); } else fx.tetherM.visible = false;
  }
  /** Opening shot: low in front of the opponent while it announces itself. */
  introCamera(cam) { const b = this.B.body, k = b.k > 1.3 ? 1.45 : 1, t = 2.7 - this.intro, a = b.yaw + 0.55 - t * 0.12, r = (b.big ? 104 : 90) * k; cam.position.set(b.pos.x + Math.sin(a) * r, 14 + t * 5, b.pos.z + Math.cos(a) * r); cam.lookAt(b.pos.x, (b.big && k === 1 ? 38 : 48) * k, b.pos.z); }
}
