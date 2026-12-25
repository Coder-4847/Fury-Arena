import test from 'node:test'; import assert from 'node:assert/strict';
import { MODES, CAMPAIGN, LESSONS, Run, wave, cleanSave, scoreOf, sayOf } from '../src/data/modes.js';
import { KAIJU } from '../src/data/kaiju.js'; import { ROBOTS } from '../src/data/robots.js'; import { PLACES } from '../src/world/places.js'; import { SKILL } from '../src/combat/ai.js';
const win = { win: true, hull: 0.5, finished: true }, lose = { win: false, hull: 0 };
test('the campaign meets every kaiju once in real places and ends on the boss', () => {
  assert.deepEqual(CAMPAIGN.map((c) => c.foe).sort(), KAIJU.map((k) => k.id).sort()); assert.equal(CAMPAIGN.at(-1).foe, 'undertow'); for (const c of CAMPAIGN) { assert.ok(PLACES[c.arena] && SKILL[c.skill] && c.brief); } assert.equal(new Set(CAMPAIGN.map((c) => c.arena)).size, 4);
});
test('campaign progress moves on a win, stays on a loss, and wraps after the last fight', () => {
  const s = cleanSave(null), r = new Run('campaign', s); r.settle(lose); assert.equal(s.stage, 0); assert.equal(r.settle(win).button, 'Next fight'); assert.equal(s.stage, 1); assert.equal(r.next().foe, CAMPAIGN[1].foe); s.stage = 11; assert.match(r.settle(win).title, /over/); assert.equal(s.stage, 0); assert.equal(s.cleared, 12);
});
test('survival never repeats early, brings the boss every tenth fight, and carries damage', () => {
  for (const seed of [1, 7, 99999]) { const l = Array.from({ length: 23 }, (_, i) => wave(i, seed)); assert.equal(l[9].foe, 'undertow'); assert.equal(l[19].foe, 'undertow'); const rest = l.filter((_, i) => i % 10 !== 9).map((w) => w.foe); assert.equal(new Set(rest).size, KAIJU.length - 1 + ROBOTS.length); assert.ok(l.every((w) => w.hull > 0.3 && w.hull <= 1.25)); }
  const s = cleanSave(null), r = new Run('survival', s, 3); r.settle({ win: true, hull: 0.2 }); assert.ok(Math.abs(r.next().start - 0.55) < 1e-9); r.settle({ win: true, hull: 0.9 }); assert.equal(r.next().start, 1); r.settle(lose); assert.equal(s.best, 2); assert.equal(r.next().start, 1);
});
test('demolition keeps the best score only', () => { const s = cleanSave(null), r = new Run('demolition', s); assert.ok(r.settle({ levelled: 5, crushed: 3 }).record); assert.equal(s.demolition, scoreOf(5, 3)); assert.ok(!r.settle({ levelled: 1, crushed: 0 }).record); assert.equal(s.demolition, 530); });
test('broken saves are repaired', () => { assert.equal(cleanSave({ stage: 99 }).stage, 11); assert.equal(cleanSave({ stage: 'x', best: -4 }).best, 0); assert.equal(cleanSave('no').stage, 0); assert.equal(cleanSave({ best: NaN }).best, 0); });
test('every mode and lesson is described', () => { for (const m of Object.values(MODES)) assert.ok(m.label && m.line); for (const l of LESSONS) for (const f of ROBOTS) assert.ok(sayOf(l, f) && l.key && l.touch); });
