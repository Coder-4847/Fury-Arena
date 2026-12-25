// Drives the real game in headless Chromium and saves screenshots. Usage: node tools/shots.mjs <outDir> [scene...]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright'), out = process.argv[2] || '.', only = process.argv.slice(3), port = +(process.env.PORT || 4391);
const srv = spawn('node', ['serve.mjs', '--port', String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); let bad = 0;
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) { bad++; console.log(m.type(), m.text().slice(0, 900)); } }); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.stack.slice(0, 900)); });
const S = {
  gait: () => p.evaluate(() => { document.getElementById('deploy').click(); const g = ironwake; g.weather('dawn'); g.mech.place(-330, -70, Math.PI / 2); g.rig.yaw = Math.PI / 2; g.input.held.add('up'); g.step(3); document.getElementById('hud').hidden = true; }),
  title: () => p.evaluate(() => ironwake.step(1)),
  chase: () => p.evaluate(() => { document.getElementById('deploy').click(); ironwake.mech.place(70, -330, 0); ironwake.input.held.add('up'); ironwake.step(5.2); }),
  run: () => p.evaluate(() => { ironwake.input.held.add('run'); ironwake.step(3.4); }),
  front: () => p.evaluate(() => { const g = ironwake; g.input.held.clear(); g.mech.place(0, -10, 0); g.rig.yaw = Math.PI + 0.45; g.rig.pitch = -0.1; g.rig.idle = -99; g.step(1.5); }),
  land: () => p.evaluate(() => { const g = ironwake; g.rig.yaw = 0.5; g.input.pressed.add('jump'); g.input.held.add('jump'); g.step(1.1); g.render(); }),
  shoulder: () => p.evaluate(() => { const g = ironwake; g.input.held.clear(); g.step(2.6); g.rig.cycle(); g.rig.pitch = 0.1; g.step(1); }),
  street: () => p.evaluate(() => { const g = ironwake; g.mech.place(70, -150, 0); g.rig.cycle(); g.input.held.add('up'); g.step(2.2); }),
  dusk: () => p.evaluate(() => { const g = ironwake; g.input.held.clear(); g.rig.cycle(); g.weather('dusk'); g.mech.place(70, 60, 0.4); g.rig.yaw = -2.4; g.rig.pitch = 0.0; g.step(1.2); }),
  dawn: () => p.evaluate(() => { const g = ironwake; g.weather('dawn'); g.rig.yaw = 0.1; g.rig.pitch = 0.3; g.step(1.2); }),
  aerial: () => p.evaluate(() => { const g = ironwake; g.weather('storm'); g.view.camera.position.set(330, 260, 430); g.view.camera.lookAt(0, 20, 40); }),
};
try {
  await p.goto(`http://127.0.0.1:${port}/?manual&q=${process.env.Q || 'medium'}`); await p.waitForFunction(() => window.ironwake, null, { timeout: 180000 }); await p.waitForTimeout(1000);
  for (const k in S) {
    if (k === 'gait') { if (!only.includes(k)) continue; await S[k](); for (let i = 0; i < 12; i++) { if (i === 6) await p.evaluate(() => { ironwake.input.held.add('run'); ironwake.step(2); }); await p.evaluate(() => { const g = ironwake, m = g.mech.pos, c = g.view.camera; g.step(0.15); c.fov = 40; c.position.set(m.x + 40, 34, m.z + 118); c.lookAt(m.x, 40, m.z); c.updateProjectionMatrix(); g.render(); }); await p.screenshot({ path: `${out}/gait${String(i).padStart(2, '0')}.png` }); } continue; }
    await S[k](); if (only.length && !only.includes(k)) continue; await p.evaluate(() => ironwake.render()); await p.screenshot({ path: `${out}/${k}.png` }); console.log(k, JSON.stringify(await p.evaluate(() => ({ calls: ironwake.view.renderer.info.render.calls, tris: ironwake.view.renderer.info.render.triangles, mech: ironwake.mech.info, cells: ironwake.city.cells, crushed: ironwake.crushed, y: ironwake.mech.pos.toArray().map(Math.round) })))); }
} finally { await b.close(); srv.kill(); } if (bad) process.exitCode = 1;
