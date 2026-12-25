import test from 'node:test';
import assert from 'node:assert/strict';
import { Combatant, Fight } from '../src/combat/fight.js';
import { Brain, Nav } from '../src/combat/ai.js';
import { STRIKES, POWERS, KIT, KICK_STRIKES, BASE_STRIKES, KAIJU_STRIKES, pickStrike } from '../src/data/moves.js';
import { ROBOTS } from '../src/data/robots.js';
import { KAIJU } from '../src/data/kaiju.js';
import { tune } from '../src/data/classes.js';
import { rng, clamp, wrapAngle } from '../src/core/math.js';
import { planCity, Solids, EDGE } from '../src/world/layout.js';

/** Bare-bones body: enough physics to stand in for the animated one. */
class Dummy {
  constructor(d) { this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, z: 0 }; this.push = { x: 0, z: 0 }; this.yaw = 0; this.vy = 0; this.grounded = true; this.wall = 0; this.big = d.kind === 'kaiju'; this.t = tune(d); this.dashT = 0; }
  get dashing() { return this.dashT > 0.18; } extent(a) { return this.big ? 17 + 17 * Math.max(0, Math.cos(a)) : 12; } hop(v) { this.vy = v; this.grounded = false; } shove(x, z) { this.push.x += x; this.push.z += z; } fling(x, y, z) { this.push = { x, z }; this.hop(y); } carry(by) { this.pos.x = by.pos.x + Math.sin(by.yaw) * 26; this.pos.z = by.pos.z + Math.cos(by.yaw) * 26; } release() {}
  move(dt, c, cmd, face) {
    const r = c.root, sp = cmd.run ? this.t.run : this.t.walk, free = !c.busy; if (cmd.dash && free) this.dashT = 0.4; this.dashT -= dt; if (cmd.jump && free && this.grounded) this.hop(40); const vx = r ? r.x : free ? cmd.mx * sp : 0, vz = r ? r.z : free ? cmd.mz * sp : 0;
    this.pos.x = clamp(this.pos.x + (vx + this.push.x) * dt, -300, 300); this.pos.z = clamp(this.pos.z + (vz + this.push.z) * dt, -300, 300); const k = Math.exp(-3 * dt); this.push.x *= k; this.push.z *= k; if (free || c.faceRate) this.yaw += clamp(wrapAngle(face - this.yaw), -2.4 * dt, 2.4 * dt); if (!this.grounded) { this.vy -= 58 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0) { this.pos.y = 0; this.grounded = true; } }
  }
}
const open = { ray: (o, d, m) => m }, M = ROBOTS[0], H = KAIJU[0];
function setup(da = M, db = H, z = 40, on = {}, r = rng(5)) { const mk = (d) => new Combatant(new Dummy(d), d, tune(d)), a = mk(da), b = mk(db); b.body.pos.z = z; b.body.yaw = Math.PI; return new Fight(a, b, open, on, r); }
const run = (f, sec, ca = () => ({}), cb = () => ({})) => { for (let t = 0; t < sec; t += 1 / 60) { const x = ca(t), y = cb(t); f.update(1 / 60, x, y); f.a.body.move(1 / 60, f.a, { mx: 0, mz: 0, ...x }, f.bearing(f.a)); f.b.body.move(1 / 60, f.b, { mx: 0, mz: 0, ...y }, f.bearing(f.b)); } };
const once = (o) => (t) => t === 0 ? o : {};

test('every listed strike is defined and hittable', () => { for (const id of [...BASE_STRIKES, ...KICK_STRIKES, ...KAIJU_STRIKES]) { const s = STRIKES[id]; assert.ok(s, id); assert.ok(s.total > 0.5 && s.total < 2.2, id); assert.ok(s.wind >= 0.17, id + ' has a readable wind-up'); const f = setup(KAIJU_STRIKES.includes(id) ? H : M, M, KAIJU_STRIKES.includes(id) ? 58 : 36); let hit = 0; f.on.hit = () => hit++; run(f, 1.7, once({ strike: id })); assert.equal(hit, 1, id); assert.ok(f.b.hp < f.b.maxHp); } });
test('buttons build strings and heavy frames never kick', () => {
  let l = null; const s = []; for (let i = 0; i < 4; i++) s.push(l = pickStrike('light', { last: l })); assert.deepEqual(s, ['jab', 'cross', 'hook', 'uppercut']); assert.equal(pickStrike('heavy', { last: 'cross' }), 'body blow'); assert.equal(pickStrike('kick', { last: 'hook' }), 'roundhouse'); assert.equal(pickStrike('light', { run: true }), 'shoulder charge'); assert.equal(pickStrike('kick', { back: true }), 'low sweep');
  for (const c of [{}, { back: true }, { run: true }, { air: true }]) for (const b of ['light', 'heavy', 'kick']) assert.ok(!KICK_STRIKES.includes(pickStrike(b, { ...c, kicks: false })));
});
test('blocking softens, a late block parries, a throw beats a block', () => {
  const taken = (cb) => { const seen = [], f = setup(M, M, 36, { parry: () => seen.push('parry'), block: () => seen.push('block'), hit: () => seen.push('hit') }); run(f, 0.9, once({ strike: 'cross' }), cb); return [f, seen]; };
  const [open1, s1] = taken(() => ({})), [held, s2] = taken(() => ({ block: true })), [late, s3] = taken((t) => ({ block: t > 0.27 })); assert.deepEqual([s1, s2, s3], [['hit'], ['block'], ['parry']]); assert.ok(open1.b.hp < held.b.hp); assert.equal(late.b.hp, late.b.maxHp); assert.ok(late.b.energy > held.b.energy);
  const g = setup(M, M, 34); run(g, 3, once({ grab: true }), () => ({ block: true })); assert.ok(g.b.hp < g.b.maxHp - 60);
});
test('powers cost energy, are refused when empty, and connect', () => { for (const [d, ids] of [[M, KIT.meridian], [H, KIT.harrowmaw]]) for (const id of ids) { const f = setup(d, M, 80); f.a.energy = 100; run(f, 5, once({ power: id })); assert.ok(f.b.hp < f.b.maxHp || id === 'orbit', id); const e = setup(d, M, 80); e.a.energy = 0; run(e, 0.1, once({ power: id })); assert.notEqual(e.a.state, 'power', id); assert.ok(POWERS[id].cost <= tune(d).reactor); } });
test('jumping clears the furrow quake', () => { const f = setup(H, M, 100); f.a.energy = 100; run(f, 3, once({ power: 'quake' }), (t) => ({ jump: t > 0.85 && t < 0.9 })); assert.equal(f.b.hp, f.b.maxHp); });
test('full AI fights end, and neither side is overpowered', () => {
  for (const foe of [H, M]) { const wins = [0, 0], times = []; for (let s = 0; s < 120; s++) { const r = rng(s + 1), f = setup(M, foe, 110, {}, r), a = new Brain(f.a, f, 'normal', r), b = new Brain(f.b, f, 'normal', r); let t = 0; while (!f.over && t < 400) { const x = a.update(1 / 60), y = b.update(1 / 60); run(f, 1 / 61, () => x, () => y); t += 1 / 60; } assert.ok(f.over, `${foe.name} seed ${s} never ended`); wins[f.winner === f.a ? 0 : 1]++; times.push(t); } times.sort((x, y) => x - y); console.log(`Meridian vs ${foe.name}: ${wins.join('-')}, median ${times[60].toFixed(0)}s`); assert.ok(Math.min(...wins) > 30, `lopsided: ${wins}`); assert.ok(times[60] > 25 && times[60] < 180); }
});
test('pathfinding walks around buildings to the target', () => { const s = new Solids(planCity(20).buildings), n = new Nav(s, EDGE), p = { x: -210, y: 0, z: -210 }, goal = { x: 210, z: 70 }; let k = 0; while (Math.hypot(p.x - goal.x, p.z - goal.z) > 20 && k++ < 4000) { const d = n.dir(p, goal); p.x += d.x * 0.5; p.z += d.z * 0.5; s.collide(p, 13, { x: d.x, z: d.z }); } assert.ok(k < 4000, 'arrived'); });
test('a building can be torn up, swung, thrown, blocked and knocked out of hand', () => {
  const calls = [], world = { ...open, canRip: () => true, rip: () => ({ id: 1 }), letGo: (p, v) => calls.push(v ? 'hurl' : 'drop'), shatter: () => calls.push('shatter') }, make = (z) => { const f = setup(M, M, z); f.world = world; return f; };
  const a = make(90); run(a, 1.5, once({ grab: true })); assert.ok(a.a.prop, 'holding it'); assert.equal(a.a.state, 'idle'); run(a, 0.9, once({ grab: true })); assert.deepEqual(calls, ['hurl']); assert.equal(a.a.prop, null); a.propHit(a.a, a.b); assert.ok(a.b.hp < a.b.maxHp - 60); assert.equal(a.b.state, 'thrown');
  const b = make(40); b.a.prop = { id: 2 }; run(b, 1.2, once({ heavy: true })); assert.ok(b.b.hp < b.b.maxHp - 60); assert.equal(calls.pop(), 'shatter');
  const c = make(36); c.a.prop = { id: 3 }; run(c, 0.6, () => ({}), once({ strike: 'cross' })); assert.equal(c.a.prop, null); assert.equal(calls.pop(), 'drop');
  const d = make(20); run(d, 0.5, once({ grab: true })); assert.equal(d.a.state, 'grab', 'a foe in reach is grabbed first');
});
test('rubble hurts and floors, but only up to its limit', () => { const f = setup(M, M, 90); for (let i = 0; i < 40; i++) f.bury(f.b, 5); assert.ok(f.b.maxHp - f.b.hp <= 72.01 && f.b.hp < f.b.maxHp - 20); assert.equal(f.b.state, 'thrown'); });
