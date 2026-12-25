import test from 'node:test';
import assert from 'node:assert/strict';
import { planCity, Solids, TIER, CELL } from '../src/world/layout.js';
import { Ruins, qaxis, qrot } from '../src/world/ruin.js';

const city = (on) => { const s = new Solids(planCity(20).buildings); return { s, r: new Ruins(s, on) }; };
const run = (r, sec, bodies = []) => { for (let t = 0; t < sec; t += 1 / 60) r.update(1 / 60, bodies); };
const tall = (s) => s.list.find((b) => b.ny >= 9), small = (s) => s.list.find((b) => b.nx === 3 && b.nz === 3 && b.ny <= 4) || s.list.find((b) => b.standing <= 48 && b.ny <= 4);
const giant = (x, z, y = 0) => ({ pos: { x, y, z }, radius: 13, tall: 72, grounded: false });

test('an untouched city never falls down on its own', () => { const { s, r } = city(); for (const b of s.list) { b.broken = true; r.dirty.add(b); } run(r, 3); assert.equal(r.pieces.length, 0); for (const b of s.list) assert.equal(b.standing, b.total); });
test('broken columns open the way for bodies, rays and feet', () => {
  const { s, r } = city(), b = s.list.find((q) => q.nx === 4 && q.nz >= 3 && q.ny >= 5), o = { x: b.x - b.hx - 6, y: 47, z: b.z - b.hz + 5 }; const d = s.ray(o, { x: 1, y: 0, z: 0 }, 400); assert.ok(Math.abs(d - 6) < 1e-6);
  for (let i = 0; i < 2; i++) for (let y = 0; y < b.ny; y++) r.damage(b, r.id(b, i, y, 0), 9); const wall = s.ray(o, { x: 1, y: 0, z: 0 }, 400); assert.ok(wall > d + 10, `${d} ${wall}`); assert.equal(s.groundAt(b.x - b.hx + 5, b.z - b.hz + 5), 0); assert.equal(s.groundAt(b.x + b.hx - 5, b.z + b.hz - 5), b.top);
});
test('cutting one side of the base makes a tower topple that way', () => {
  let P = null; const { s, r } = city({ piece: (p) => { if (!P || p.size > P.size) P = p; } }), b = tall(s); for (let i = 0; i < Math.ceil(b.nx / 2) + (b.nx > 4 ? 1 : 0); i++) for (let k = 0; k < b.nz; k++) for (let y = 0; y < 2; y++) r.damage(b, r.id(b, i, y, k), 9);
  run(r, 2); assert.ok(P, 'something fell'); assert.ok(P.size > b.total * 0.4, 'most of the tower went as one'); assert.ok(P.p.x < P.com.x - 1, 'toward the missing side'); run(r, 14); assert.equal(r.pieces.length, 0); assert.ok(b.down); assert.ok(r.fallen >= 1);
});
test('losing the whole ground floor drops a tower straight down', () => { const { s, r } = city(), b = tall(s); for (let c = 0; c < b.nx * b.nz; c++) if (b.own[c]) r.damage(b, c, 9); run(r, 14); assert.equal(r.pieces.length, 0); assert.ok(b.standing < b.total * 0.5, `${b.standing}/${b.total}`); });
test('a flung giant goes through walls, a small knock does not bring a block down', () => {
  const { s, r } = city(), b = s.list.find((q) => q.nx === 4 && q.ny >= 5), p = { x: b.x - b.hx - 12, y: 0, z: b.z }; let n = 0; for (let i = 0; i < 40; i++) { n += r.plough(p, { x: 1, z: 0 }, 13, 72, 60); p.x += 1; } assert.ok(n > 10);
  const c2 = city(), t = tall(c2.s); c2.r.blast({ x: t.x - t.hx, y: 45, z: t.z }, 7, 1.4); run(c2.r, 6); assert.ok(t.standing > t.total * 0.85);
});
test('landing hard breaks through floors one at a time', () => { const { s, r } = city(), b = tall(s), p = { x: b.x, y: b.top, z: b.z }; assert.ok(r.floor(p, 13, 9) > 0); const g = s.groundAt(b.x + 1, b.z + 1, 1e9); assert.ok(Math.abs(g - (b.top - TIER)) < 1e-6); });
test('small buildings come up whole, big ones lose a bite, and thrown ones hit', () => {
  let hit = null; const { s, r } = city({ struck: (P, m) => { hit = m; } }), b = small(s), P = r.rip({ x: b.x - b.hx - 15, y: 0, z: b.z }, Math.PI / 2, 13); assert.ok(P); assert.equal(P.size, b.total); assert.equal(b.standing, 0);
  const t = tall(s), Q = r.rip({ x: t.x - t.hx - 15, y: 0, z: t.z }, Math.PI / 2, 13); assert.ok(Q && Q.size >= 5 && Q.size <= 16); r.letGo(Q, { x: 0, y: 0, z: 0 }, null);
  const by = giant(0, 0), foe = giant(0, 100); P.p = { x: 0, y: 95, z: 20 }; r.letGo(P, { x: 0, y: -10, z: 120 }, by); run(r, 2, [by, foe]); assert.equal(hit, foe); assert.ok(P.dead); assert.equal(P.cells.size, 0);
});
test('debris lands on whoever is underneath', () => { let n = 0; const { s, r } = city({ bury: (m, k) => { n += k; } }), b = tall(s), P = r.piece(b, [...b.own.keys()].filter((c) => b.own[c] && c >= 4 * b.nx * b.nz)); P.p = { x: 0, y: 130, z: 0 }; run(r, 6, [giant(0, 0)]); assert.ok(n > 3); assert.ok(!r.pieces.includes(P)); });
test('restore puts every building back exactly', () => { const { s, r } = city(); for (const b of s.list.slice(0, 40)) r.blast({ x: b.x, y: 10, z: b.z }, 26, 3); run(r, 5); const list = r.restore(); assert.ok(list.length >= 40); for (const b of s.list) { assert.equal(b.standing, b.total); assert.ok(!b.broken); assert.equal(s.groundAt(b.x, b.z), b.top); } assert.equal(r.fallen, 0); });
test('rotation helper turns up toward the fall direction', () => { const o = qrot(qaxis(0, 0, -1, Math.PI / 2), 0, 1, 0); assert.ok(Math.abs(o.x - 1) < 1e-9); assert.ok(CELL === 10); });
