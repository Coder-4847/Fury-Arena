// Round robin of every fighter on AI, rules only. Usage: node tools/ladder.mjs [games per pair] [slice/of]
import { Combatant, Fight } from '../src/combat/fight.js'; import { Brain } from '../src/combat/ai.js'; import { ROBOTS } from '../src/data/robots.js'; import { KAIJU } from '../src/data/kaiju.js'; import { tune } from '../src/data/classes.js'; import { rng } from '../src/core/math.js'; import { Dummy } from '../tests/dummy.js';
const N = +(process.argv[2] || 6), [slice, of] = (process.argv[3] || '0/1').split('/').map(Number), all = [...ROBOTS, ...KAIJU], out = {}; let k = 0;
for (const d of all) out[d.id] = { w: 0, n: 0, t: 0, cut: 0, use: {} };
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { if (all[i].kind === 'kaiju' || k++ % of !== slice) continue; for (let g = 0; g < N; g++) {
  const r = rng(g * 977 + i * 31 + j + 1), mk = (d) => new Combatant(new Dummy(d), d, tune(d)), a = mk(all[i]), b = mk(all[j]); b.body.pos.z = 110; b.body.yaw = Math.PI; let last = '';
  const f = new Fight(a, b, { ray: (o, d, m) => m }, { cast: (c, id) => { const u = out[c.data.id].use; u[id] = (u[id] || 0) + 1; }, sever: (c, v) => { out[v.data.id].cut++; }, damage: (c, v, d, kind) => { if (c.state === 'power' || kind !== 'strike') { const u = out[c.data.id]; u.pow = (u.pow || 0) + d; } out[c.data.id].dmg = (out[c.data.id].dmg || 0) + d; } }, r), A = new Brain(a, f, 'normal', r), B = new Brain(b, f, 'normal', r); let t = 0;
  while (!f.over && t < 300) { const x = A.update(1 / 60), y = B.update(1 / 60); f.update(1 / 60, x, y); a.body.move(1 / 60, a, x, f.bearing(a)); b.body.move(1 / 60, b, y, f.bearing(b)); t += 1 / 60; } if (!Number.isFinite(a.hp + b.hp + a.body.pos.x + b.body.pos.x)) throw Error('NaN ' + all[i].id + all[j].id);
  for (const c of [a, b]) { const o = out[c.data.id]; o.n++; o.t += t; if (f.winner === c) o.w++; } if (!f.over) console.log('never ended', all[i].id, all[j].id, a.state, b.state);
} }
console.log(JSON.stringify(out));
