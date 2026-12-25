import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, planPlace, landAt } from '../src/world/places.js';
import { Solids, EDGE } from '../src/world/layout.js';
import { Ruins } from '../src/world/ruin.js';
import { Nav } from '../src/combat/ai.js';
for (const id of Object.keys(PLACES)) test(`${id}: room to fight, nothing overlaps, everything reachable`, () => {
  const p = planPlace(id), q = planPlace(id), S = new Solids(p.buildings); assert.deepEqual(p.buildings.map((b) => [b.x, b.z, b.ny]), q.buildings.map((b) => [b.x, b.z, b.ny]), 'same every time'); assert.ok(p.buildings.length > 40);
  for (const z of [-64, 0, 64, 74]) assert.ok(S.free(0, z, 20), `start ${z} is clear`);
  for (const [i, a] of p.buildings.entries()) { assert.equal(a.id, i); assert.ok(Math.abs(a.x) + a.hx < EDGE && Math.abs(a.z) + a.hz < EDGE); for (const b of p.buildings.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= a.hx + b.hx - 6 || Math.abs(a.z - b.z) >= a.hz + b.hz - 6, `${i} and ${b.id} overlap`); }
  const nav = new Nav(S, EDGE); nav.dir({ x: 0, z: 0 }, { x: 0, z: 60 }); let cut = 0, open = 0; nav.open.forEach((o, i) => { if (o) { open++; if (nav.field[i] < 0) cut++; } }); assert.ok(cut / open < 0.02, `${cut} of ${open} cells cut off`);
  for (let a = 0; a < 6.28; a += 0.1) assert.equal(landAt(id, Math.cos(a) * 480, Math.sin(a) * 480), 0, 'flat where giants walk');
});
test('small buildings come down when their legs go', () => {
  for (const id of ['suburbs', 'mountains', 'countryside']) { const p = planPlace(id), S = new Solids(p.buildings), on = { }, R = new Ruins(S, new Proxy(on, { get: () => () => {} })); for (const style of new Set(p.buildings.map((b) => b.style))) { const b = p.buildings.find((o) => o.style === style && o.ny > 1); if (!b) continue; for (let c = 0; c < b.nx * b.nz; c++) if (b.own[c]) R.damage(b, c, 9); for (let i = 0; i < 700; i++) R.update(1 / 60, []); assert.ok(b.standing < b.total * 0.3, `${id} style ${style} kept ${b.standing} of ${b.total}`); } R.restore(); }
});
