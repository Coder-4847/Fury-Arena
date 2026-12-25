import test from 'node:test';
import assert from 'node:assert/strict';
import { Combatant, Fight } from '../src/combat/fight.js';
import { Brain } from '../src/combat/ai.js';
import { STRIKES } from '../src/data/moves.js';
import { POWERS, KIT } from '../src/data/powers.js';
import { ROBOTS } from '../src/data/robots.js';
import { KAIJU } from '../src/data/kaiju.js';
import { tune } from '../src/data/classes.js';
import { rng } from '../src/core/math.js';
import { Dummy } from './dummy.js';

const ALL = [...ROBOTS, ...KAIJU], by = (id) => ALL.find((f) => f.id === id), open = { ray: (o, d, m) => m };
function setup(a, b, z = 40, on = {}, r = rng(5)) { const mk = (d) => new Combatant(new Dummy(d), d, tune(d)), A = mk(a), B = mk(b); B.body.pos.z = z; B.body.yaw = Math.PI; return new Fight(A, B, open, on, r); }
const run = (f, sec, ca = () => ({}), cb = () => ({}), dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) { const x = ca(t), y = cb(t); f.update(dt, x, y); f.a.body.move(dt, f.a, { mx: 0, mz: 0, ...x }, f.bearing(f.a)); f.b.body.move(dt, f.b, { mx: 0, mz: 0, ...y }, f.bearing(f.b)); } };
const once = (o) => (t) => t === 0 ? o : {};
/** Wears a part down and lands the blow that takes it off. */
const cut = (f, c, key) => { const p = c.parts[key]; p.hp = 0.1; const [aim, limb] = key.startsWith('arm') ? ['chest', key.at(-1)] : key.startsWith('leg') ? ['shin', key.at(-1)] : ['head', '']; for (let i = 0; i < 60 && !p.gone; i++) { for (const q of Object.values(c.parts)) if (q !== p && !q.gone) q.hp = q.max; f.wound(c, 5, { aim, limb: limb ? (limb === 'L' ? 'KR' : 'KL') : '', strong: true }); } return p.gone; };

test('twenty-two fighters, each with a kit of defined powers it can afford', () => { assert.equal(ROBOTS.length, 10); assert.equal(KAIJU.length, 12); const seen = new Set(); for (const d of ALL) { assert.ok(KIT[d.id]?.length >= 2, d.id); for (const id of KIT[d.id]) { assert.ok(POWERS[id], id); assert.ok(!seen.has(id), `${id} is shared`); seen.add(id); assert.ok(POWERS[id].cost <= tune(d).reactor, id); assert.ok(POWERS[id].label); } } });
test('every power does something to somebody', () => {
  for (const d of ALL) for (const id of KIT[d.id]) { const p = POWERS[id], heard = [], on = new Proxy({}, { get: (_, k) => () => heard.push(k) }), tries = [0.3, 0.6, 0.9].map((k) => p.use[0] + (Math.min(p.use[1], 170) - p.use[0]) * k + 26); let ok = false; for (const z of tries) { const f = setup(d, by('meridian'), z, on); f.a.energy = 200; f.a.maxEnergy = 200; if (p.type === 'buff' && d.id) { const q = Object.values(f.a.parts)[0]; q.gone = true; q.hp = 0; f.a.hp *= 0.5; } const hp = f.b.hp; run(f, (p.end || 2) + 5, once({ power: id })); assert.notEqual(f.a.state, 'power', `${id} never lets go`); assert.ok([f.a.hp, f.b.hp, f.a.body.pos.x, f.b.body.pos.z].every(Number.isFinite), id); if (f.b.hp < hp || heard.includes('buff') || heard.includes('mended') || heard.includes('zone')) { ok = true; break; } } assert.ok(ok, `${d.name}: ${id} had no effect`); }
});
test('limbs come off, moves adapt, and at most three are ever cut away', () => {
  const f = setup(by('meridian'), by('harrowmaw')), a = f.a; assert.ok(cut(f, a, 'armL')); assert.equal(f.able(a, STRIKES.jab).limb, 'R'); assert.ok(cut(f, a, 'armR')); assert.ok(a.armless); assert.equal(f.able(a, STRIKES.cross).id, 'headbutt'); const e = a.energy = 100; assert.equal(f.cast(a, 'tether'), false, 'no arm to throw it with'); assert.equal(a.energy, e);
  const pace = a.pace; assert.ok(cut(f, a, 'legL')); assert.ok(a.pace < pace, 'a wrecked leg slows it'); f.mend(a); assert.ok(Object.values(a.parts).filter((p) => p.gone).length === 2);
  const g = setup(by('meridian'), by('hydravine')); for (const k in g.b.parts) if (g.b.parts[k].cut) { g.b.parts[k].hp = 0.1; } for (let i = 0; i < 400; i++) g.wound(g.b, 40, { aim: ['head', 'chest', 'gut', 'shin'][i % 4], strong: true, yaw: i % 3 ? null : Math.PI }); assert.ok(Object.values(g.b.parts).filter((p) => p.gone && p.cut).length <= 3);
  const w = setup(by('meridian'), by('harrowmaw')); w.a.parts.head.hp = 0.1; for (let i = 0; i < 40; i++) w.wound(w.a, 5, { aim: 'head', strong: false }); assert.ok(!w.a.lost('head'), 'light hits only loosen it');
});
test('every fighter can finish a fight, and limbs are lost along the way', () => {
  let lost = 0, n = 0; for (const [i, d] of ALL.entries()) for (const e of [ALL[(i + 7) % 22], ALL[(i + 12) % 22]]) { const r = rng(i * 9 + 3), f = setup(d, e, 110, { sever: () => lost++ }, r), a = new Brain(f.a, f, 'normal', r), b = new Brain(f.b, f, 'normal', r); let t = 0; while (!f.over && t < 400) { const x = a.update(1 / 30), y = b.update(1 / 30); run(f, 1 / 31, () => x, () => y, 1 / 30); t += 1 / 30; } assert.ok(f.over, `${d.name} vs ${e.name} never ended`); n++; } console.log(`${n} fights, ${(lost / n).toFixed(1)} limbs lost each`); assert.ok(lost / n > 0.4 && lost / n < 5);
});
