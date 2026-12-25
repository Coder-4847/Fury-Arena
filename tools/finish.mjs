// Contact shots of finishing moves. Usage: node tools/finish.mjs <outDir> attacker:victim:finisher[@t,t,...] ... (env PORT, A arena, W weather, HUD)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright'), [out, ...jobs] = process.argv.slice(2), port = process.env.PORT || '4395';
const srv = spawn('node', ['serve.mjs', '--port', port], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } }); let bad = 0;
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) { bad++; console.log(m.type(), m.text().slice(0, 700)); } }); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.stack.slice(0, 700)); });
try {
  await p.goto(`http://127.0.0.1:${port}/?manual&q=${process.env.Q || 'medium'}&w=${process.env.W || 'dawn'}&a=${process.env.A || 'city'}`); await p.waitForFunction(() => { if (/could not start/.test(document.getElementById('loadnote')?.textContent)) throw Error('boot failed'); return window.ironwake; }, null, { timeout: 60000 }); await p.waitForTimeout(900);
  for (const [j, job] of jobs.entries()) {
    const [head, ts] = job.split('@'), [a, v, id] = head.split(':'), times = (ts || '1.5,2.7,3.9,5').split(',').map(Number);
    await p.evaluate(([a, v, id]) => { const g = ironwake, D = g.duel, pick = (el, x) => { document.getElementById(el).value = x; }, robot = [...document.getElementById('robot').options].some((o) => o.value === a), by = robot ? a : v, foe = robot ? v : a; D.end(); g.choose(by); pick('foe', foe); document.getElementById('deploy').click(); D.brain.update = () => ({ mx: 0, mz: 0 }); D.intro = 0.01; g.step(0.1); const c = robot ? D.A : D.B, f = c.foe; g.mech.place(0, -25, 0); D.B.body.place(0, 25, Math.PI); g.step(0.2); f.spent = true; f.hp = f.maxHp * 0.08; D.paint(f); f.to('dazed', 9); g.step(0.8); if (!D.fight.finish(c, id)) throw Error(`could not start ${id}: ${D.fight.gap(c)}`); window.T0 = c; }, [a, v, id]);
    for (const [i, t] of times.entries()) { await p.evaluate(([t, hud]) => { const g = ironwake, L = () => g.duel.finale.live; for (let i = 0; i < 1500 && L() && L().t < t; i++) g.tick(1 / 60); document.getElementById('hud').hidden = !hud; g.render(); }, [t, !!process.env.HUD]); await p.screenshot({ path: `${out}/f-${String(j).padStart(2, '0')}-${i}-${port}.png` }); }
    console.log(job);
  }
} catch (e) { bad++; console.log('FAIL', e.message.slice(0, 700)); } finally { await b.close(); srv.kill(); } process.exit(bad ? 1 : 0);
