// Plays whole fights in the real game with both sides on AI, without drawing. Looks for bad numbers, stuck states and foot sliding.
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright'), foe = process.argv[2] || 'harrowmaw', port = +(process.env.PORT || 4420), srv = spawn('node', ['serve.mjs', '--port', String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }), errs = []; p.on('pageerror', (e) => errs.push(e.stack.slice(0, 500)));
try {
  await p.goto(`http://127.0.0.1:${port}/?manual&q=low`); await p.waitForFunction(() => window.ironwake, null, { timeout: 60000 });
  const r = await p.evaluate(async (foe) => {
    const { Brain } = await import('./src/combat/ai.js'), g = ironwake, D = g.duel, out = [], t0 = performance.now(); document.getElementById('foe').value = foe;
    for (let n = 0; n < 3 && performance.now() - t0 < 22000; n++) {
      document.getElementById('deploy').click(); const a = new Brain(D.A, D.fight, 'normal', Math.random, D.nav), real = Duel(D), used = {}, stuck = { s: '', t: 0, max: 0, at: '' }; let slide = 0, t = 0; function Duel(d) { return Object.getPrototypeOf(d).update; } D.update = (dt, r2, c, time) => real.call(D, dt, r2, D.fight.live && !D.fight.over ? a.update(dt) : { mx: 0, mz: 0 }, time);
      const was = g.mech.feet.map((f) => f.pos.clone());
      while (!D.fight.over && t < 300) { g.step(1 / 30, 1 / 30); t += 1 / 30; const c = [D.A, D.B]; for (const x of c) { const k = x.power || x.cur?.id || x.state; used[k] = 1; for (const v of [x.hp, x.energy, ...x.body.pos.toArray(), ...x.body.bones.head.matrixWorld.elements]) if (!Number.isFinite(v)) return { bad: k, t }; } const s = c.map((x) => x.state).join(); if (s === stuck.s) { stuck.t += 1 / 30; if (stuck.t > stuck.max) { stuck.max = stuck.t; stuck.at = s; } } else { stuck.s = s; stuck.t = 0; }
        g.mech.feet.forEach((f, i) => { if (f.swing < 0 && D.A.state === 'idle' && g.mech.grounded && g.mech.fall === 0) { const d = Math.hypot(f.pos.x - was[i].x, f.pos.z - was[i].z); if (f.still) slide = Math.max(slide, d); f.still = true; } else f.still = false; was[i].copy(f.pos); }); }
      out.push({ over: D.fight.over, win: D.fight.winner === D.A ? 'player' : 'foe', sec: Math.round(D.fight.time), hp: [D.A.hp, D.B.hp].map(Math.round), longest: `${stuck.at} ${stuck.max.toFixed(1)}s`, slide: +slide.toFixed(2), used: Object.keys(used).length }); g.step(5, 1 / 30); out.at(-1).screen = g.state;
    } return out;
  }, foe); console.log(foe, JSON.stringify(r, null, 0).replaceAll('},', '},\n')); if (errs.length || r.bad || r.some?.((x) => !x.over || x.screen !== 'result')) { console.log('PROBLEM', errs.slice(0, 3)); process.exitCode = 1; }
} catch (e) { console.log('FAIL', e.message.slice(0, 500), errs.slice(0, 2)); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
