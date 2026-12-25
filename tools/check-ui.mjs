// Clicks through the real menus and a phone layout, live loop running. Usage: node tools/check-ui.mjs <outDir>
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), out = process.argv[2] || '.', port = 4403, srv = spawn('node', ['serve.mjs', '--port', String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], url = `http://127.0.0.1:${port}/?q=low`;
const open = async (o) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto(url); await p.waitForFunction(() => window.ironwake, null, { timeout: 60000 }); return p; }, state = (p, s) => p.waitForFunction((x) => ironwake.state === x, s, { timeout: 15000 });
try {
  const p = await open({ viewport: { width: 640, height: 400 } });
  await p.click('#openroster'); assert.equal(await p.locator('.rs').count(), 22); await p.screenshot({ path: `${out}/roster.png` }); await p.click('#roster .go');
  await p.click('#deploy'); await state(p, 'play'); await p.keyboard.press('Escape'); await state(p, 'pause'); await p.keyboard.press('Escape'); await state(p, 'play');
  await p.keyboard.down('KeyW'); await p.waitForFunction(() => ironwake.mech.speed > 5, null, { timeout: 20000 }); await p.keyboard.up('KeyW');
  await p.keyboard.press('KeyP'); await state(p, 'pause'); await p.click('#psettings'); await p.selectOption('#s-weather', 'dusk'); assert.equal(await p.evaluate(() => ironwake.air.name), 'dusk'); await p.click('#settings .go'); await p.click('#quit'); await state(p, 'title'); await p.close();
  const m = await open({ ...devices['Pixel 5 landscape'] }); await m.tap('#deploy'); await state(m, 'play'); assert.ok(await m.locator('#touch').isVisible()); await m.screenshot({ path: `${out}/phone.png` }); await m.close();
  assert.deepEqual(errs, []); console.log('UI checks passed');
} catch (e) { console.log('FAILED', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
