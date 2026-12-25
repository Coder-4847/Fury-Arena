import test from 'node:test';
import assert from 'node:assert/strict';
import { ROBOTS } from '../src/data/robots.js';
import { KAIJU } from '../src/data/kaiju.js';
import { CLASSES, STAT_BUDGET, STAT_KEYS, tune } from '../src/data/classes.js';
import { strikesFor, KICK_STRIKES } from '../src/data/moves.js';
import { Spring } from '../src/core/math.js';
import { planCity, Solids, eachShellCell, EDGE } from '../src/world/layout.js';

const ALL = [...ROBOTS, ...KAIJU];
test('every fighter is distinct and spends the same stat budget', () => {
  assert.equal(new Set(ALL.map((f) => f.id)).size, ALL.length);
  assert.equal(new Set(ALL.map((f) => STAT_KEYS.map((k) => f.stats[k]).join())).size, ALL.length, 'no two stat lines match');
  for (const f of ALL) { assert.equal(STAT_KEYS.reduce((s, k) => s + f.stats[k], 0), STAT_BUDGET, f.name); for (const k of STAT_KEYS) assert.ok(f.stats[k] >= 1 && f.stats[k] <= 10, f.name); assert.ok(CLASSES[f.class], f.name); }
});
test('only light and medium robots can kick', () => {
  for (const f of ROBOTS) { const can = strikesFor(f, CLASSES).some((m) => KICK_STRIKES.includes(m)); assert.equal(can, f.class === 'light' || f.class === 'medium', f.name); assert.equal(tune(f).kicks, can); }
});
test('springs settle and stay stable on long frames', () => { for (const dt of [1 / 240, 1 / 60, 0.1]) { const s = new Spring(1.5, 0.4); s.kick(-40); for (let t = 0; t < 8; t += dt) { s.step(dt, 1); assert.ok(Math.abs(s.x) < 40); } assert.ok(Math.abs(s.x - 1) < 0.02); } });
test('city is deterministic, inside bounds, with no overlapping buildings', () => {
  const { buildings: a } = planCity(20); assert.deepEqual(a, planCity(20).buildings); assert.ok(a.length > 80);
  for (const b of a) { assert.ok(Math.abs(b.x) + b.hx < EDGE); for (const c of a) if (c !== b) assert.ok(Math.abs(b.x - c.x) >= b.hx + c.hx || Math.abs(b.z - c.z) >= b.hz + c.hz, `${b.id}/${c.id}`); let n = 0; eachShellCell(b, () => n++); assert.ok(n > 0); }
});
test('walls stop a body, roofs carry it, rays find walls', () => {
  const { buildings } = planCity(20), s = new Solids(buildings);
  for (const b of buildings) {
    const p = { x: b.x + b.hx + 2, y: 0, z: b.z }, v = { x: -20, z: 0 }; s.collide(p, 13, v);
    assert.equal(s.groundAt(b.x, b.z), b.top); assert.equal(s.groundAt(b.x, b.z, b.top - 1), 0);
    assert.ok(Math.abs(s.ray({ x: b.x, y: b.top + 50, z: b.z }, { x: 0, y: -1, z: 0 }, 999) - 50) < 1e-6);
  }
  const b = buildings[0], p = { x: b.x - b.hx - 5, y: 0, z: b.z }, v = { x: 20, z: 0 }; assert.ok(s.collide(p, 13, v) > 0); assert.ok(p.x <= b.x - b.hx - 13 + 1e-6); assert.ok(v.x <= 0);
});
