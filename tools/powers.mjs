// Photographs powers and lost limbs in the real game. Usage: node tools/powers.mjs <outDir> power[@seconds] | cut:fighter:part[+part] ...
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright'), [,, out, ...jobs] = process.argv, port = +(process.env.PORT || 4490), srv = spawn('node', ['serve.mjs', '--port', String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 800, height: 500 } }); p.on('pageerror', (e) => { console.log('ERR', e.stack.slice(0, 700)); bad++; }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) { console.log(m.type(), m.text().slice(0, 900)); bad++; } });
  await p.goto(`http://127.0.0.1:${port}/?manual&q=low&w=${process.env.W || 'dawn'}`); await p.waitForFunction(() => { if (/could not start/.test(document.getElementById('loadnote')?.textContent)) throw Error('boot failed'); return window.ironwake; }, null, { timeout: 30000 });
  for (const job of jobs) {
    const note = await p.evaluate(async (job) => {
      const g = ironwake, { KIT, POWERS } = await import('./src/data/powers.js'), { FIGHTERS } = await import('./src/combat/cast.js'), cut = job.startsWith('cut:'), [id, at] = job.split('@'), who = cut ? job.split(':')[1] : Object.keys(KIT).find((k) => KIT[k].includes(id)), robot = FIGHTERS[who].kind === 'robot', P = POWERS[id];
      g.choose(robot ? who : 'meridian'); document.getElementById('foe').value = robot ? (cut ? 'harrowmaw' : 'frostgullet') : who; document.getElementById('deploy').click(); const D = g.duel, me = robot ? D.A : D.B, k = me.body.k || 1; D.brain.update = () => ({ mx: 0, mz: 0 }); D.intro = 0.01; g.step(0.1);
      const gap = cut ? 200 : Math.min(120, Math.max(34, (P.use[0] + Math.min(P.use[1], 110)) / 2.4 + 26)); me.body.place(0, cut ? -20 : -gap / 2, 0); me.foe.body.place(0, cut ? 150 : gap / 2, Math.PI); g.step(0.3); me.energy = 200; me.maxEnergy = 200;
      if (cut) { for (const q of job.split(':')[2].split('+')) { me.parts[q].gone = true; me.parts[q].hp = 0; D.fight.emit('sever', me.foe, me, me.parts[q]); } g.step(3); } else { if (!D.fight.cast(me, id)) return 'refused ' + job; g.step(at ? +at : (P.fire || 0.5) + (P.type === 'bolt' ? 0.35 : P.type === 'wave' ? 0.6 : 0.32)); }
      const c = g.view.camera, r = cut ? 135 * Math.max(1, k) : 82 + gap * 0.75, mz = cut ? me.body.pos.z : 0; c.fov = 44; c.updateProjectionMatrix(); c.position.set(cut ? r * 0.55 : -r, 48 * k, mz + (cut ? r * 0.85 : -26)); c.lookAt(0, 36 * k, mz); document.getElementById('hud').hidden = true; g.render(); return `${job} hp ${me.foe.hp.toFixed(0)}/${me.foe.maxHp}`;
    }, job); await p.screenshot({ path: `${out}/w-${job.replace(/[:+@]/g, '_')}.png` }); if (process.env.V) console.log(note); else if (/refused/.test(note)) { console.log(note); bad++; }
  }
} catch (e) { console.log('FAIL', e.message.slice(0, 900)); bad++; } finally { await b.close(); srv.kill(); process.exit(bad ? 1 : 0); }
