import * as THREE from 'three';
import { View } from './render/view.js';
import { Atmosphere, WEATHER } from './render/atmosphere.js';
import { Effects } from './render/effects.js';
import { City } from './world/city.js';
import { PLACES } from './world/places.js';
import { wetness } from './mech/materials.js';
import { Wreckage } from './render/wreckage.js';
import { Duel } from './combat/duel.js';
import { FIGHTERS } from './combat/cast.js';
import { Input } from './core/input.js';
import { Sound } from './core/audio.js';
import { Run, scoreOf } from './data/modes.js';
import { rumble, pads, nameOf } from './core/pad.js';
import { PadNav } from './ui/padnav.js';
import { loadSettings, saveSettings, loadSave, storeSave } from './core/settings.js';
import { clamp, wrapAngle } from './core/math.js';
import { UI, $ } from './ui/ui.js';

const settings = loadSettings(), qs = new URLSearchParams(location.search);
if (!localStorageHas() && matchMedia('(pointer: coarse)').matches) settings.quality = 'low';
function localStorageHas() { try { return !!localStorage.getItem('ironwake.settings.v1'); } catch { return false; } }
if (qs.has('q')) settings.quality = qs.get('q'); if (qs.has('w')) settings.weather = qs.get('w'); if (PLACES[qs.get('a')]) settings.arena = qs.get('a'); if (!PLACES[settings.arena]) settings.arena = 'city';
const progress = async (p, note) => { $('loading').querySelector('i').style.width = p + '%'; if (note) $('loadnote').textContent = note; await new Promise((r) => setTimeout(r, 20)); };

async function boot() {
  await Promise.race([document.fonts.load('900 40px "Shoulders"').then(async (f) => { if (f[0]) { const a = new FontFace('Big Shoulders Display', 'url(vendor/fonts/big-shoulders-display-latin-900-normal.woff2)', { weight: '900' }); await a.load(); document.fonts.add(a); } }).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  await progress(8); const view = new View($('stage'), settings.quality), { scene, camera, rig } = view, sound = new Sound();
  await progress(20, 'Raising the arena'); const city = new City(scene, settings.arena);
  await progress(55, 'Bolting on armour'); await progress(75, 'Rolling in the weather'); const fx = new Effects(scene), air = new Atmosphere(view.renderer, scene, view.q);
  const wreck = new Wreckage(scene, fx, city.chunkGeo, settings.quality === 'low' ? 900 : 2200), detail = () => city.crowd.setCount({ low: 160, medium: 300, high: 420 }[settings.quality] || 300); detail();
  const beams = headlamps(); let mech = null, state = 'title', crushed = 0, time = 0, steam = 0, hintT = 0, still = 0, skyNow = null, clock = null, tips = null, busy = false, run = null; const save = loadSave(), LOWER = { high: 'medium', medium: 'low' };

  const sky = () => skyNow ? skyNow : WEATHER[settings.weather] ? settings.weather : PLACES[city.place].weather, weather = (name = sky()) => { const p = air.set(name); city.mood(p, air.env.texture); fx.mood(p); wetness.value = p.wet; view.renderer.toneMappingExposure = p.exposure; for (const b of beams.cones) b.material.uniforms.k.value = 0.05 + p.night * 0.11; };
  const near = (p) => clamp(1.25 - camera.position.distanceTo(p) / 230, 0.15, 1);
  const events = {
    footfall(m, p, w, jump, size) {
      const y = p.y - (m.big ? 0 : m.rig.ankle), on = y < 1, s = on ? city.shock(p.x, p.z, w * 0.9, size) : { crushed: [], lamps: 0 }; if (m.k > 1.3) w *= 1.35; fx.puff(p.x, Math.max(0, y), p.z, 0.55 * w, 8); if (w > 0.75 && !jump) fx.crack(p.x, Math.max(0, y), p.z, 15 + w * 9);
      rig.shake(0.36 * w * near(p) * m.cls.shake); sound.footfall(w); crush(s);
    },
    land(m, k) { const p = m.pos; fx.puff(p.x, p.y, p.z, 1.5 * k, 15); fx.ring(p.x, p.y, p.z, 85 * k, 0.45); fx.crack(p.x, p.y, p.z, 62 * k); if (p.y < 1) crush(city.shock(p.x, p.z, 1.6 * k, 17)); rig.shake(0.95 * k); sound.land(); },
    jetStart() { sound.ignite(); rig.shake(0.22); },
    bump(m, v) { const x = m.pos.x + Math.sin(m.yaw) * 11, z = m.pos.z + Math.cos(m.yaw) * 11; for (const h of [38, 55, 64]) fx.sparks(x, m.pos.y + h, z, 9, [-Math.sin(m.yaw), 0.4, -Math.cos(m.yaw)], 34); fx.puff(x, m.pos.y + 30, z, 0.5, 10); rig.shake(0.4); sound.crunch(); sound.footfall(0.8); },
  };
  const duel = new Duel({ wreck, scene, city, fx, sound, rig, player: null, playerEvents: events, crush: (s) => crush(s), onEnd: (win, r) => { const out = run.settle({ win, ...r, crushed }); storeSave(save); go('result'); ui.result(win, duel.B.data.name, r, out); } });
  function crush(s) { crushed += s.crushed.length; for (const c of s.crushed) fx.sparks(c.x, 1, c.z, 22, [0, 0.9, 0], 30); if (s.lamps) fx.sparks(mech.pos.x, 5, mech.pos.z, 12, [0, 1, 0], 26); if (s.crushed.length || s.lamps) sound.crunch(); }

  const input = new Input($('stage')); input.bindTouch($('touch')); const coarse = matchMedia('(pointer: coarse)').matches;
  const go = (s) => { state = s; const play = s === 'play'; input.enabled = play; $('title').hidden = s !== 'title'; $('hud').hidden = s === 'title' || s === 'result'; if (s !== 'result' && $('result').open) $('result').close(); if (s === 'result') input.release(); $('touch').hidden = !(play && coarse); document.body.classList.toggle('touching', coarse); if (s === 'pause') { input.release(); $('pause').showModal(); } else if ($('pause').open) $('pause').close(); sound.setPaused(s === 'pause'); };
  /** Starts the fight a run asked for. */
  function begin(n) {
    const mode = run.mode; skyNow = n.weather; weather(); duel.start(n.foe || $('foe').value, n.skill || $('skill').value, { hull: n.hull, start: n.start, duo: mode === 'duo', coach: mode === 'training', touch: coarse }); input.duo = mode === 'duo'; clock = n.clock ?? null; ui.clock(clock, 0); if (n.tag && mode !== 'training' && mode !== 'duo') ui.toast(n.tag, 2.2);
    crushed = 0; rig.yaw = 0; rig.pitch = 0.02; rig.look.copy(mech.pos).setY(47); rig.mode = 0; rig.idle = 9; rig.side = null; rig.cur = 1; hintT = 14; tips = () => coarse || mode === 'training' ? '' : mode === 'duo' ? 'Player two: gamepad, or arrow keys and number pad. Esc shows every key' : duel.solo ? 'Sprint through walls, punch them, or face a building and press U to tear it up. ' + ui.key('pause') + ' shows every move' : `${ui.key('light')} punch, ${ui.key('heavy')} heavy, ${ui.key('kick')} kick, ${ui.key('block')} block, ${ui.key('grab')} grab, ${ui.key('run')} run, ${ui.key('dash')} dash. ${ui.key('pause')} shows every move`; ui.hint(tips()); if (duel.solo) sound.horn(); go('play'); document.activeElement?.blur();
  }
  /** Takes everyone to another arena behind a cover, and draws it once so the first frame is ready. */
  async function move(place, title, note, w = null) { busy = true; go('title'); ui.cover(title, note); await new Promise((r) => setTimeout(r, 80)); skyNow = w; duel.travel(place); detail(); weather(); mech.place(0, 0, 0); tick(0.016); view.render(time); await new Promise((r) => setTimeout(r, w ? 1100 : 60)); busy = false; ui.cover(null); }
  function timeUp() { const v = scoreOf(city.ruins.fallen, crushed), out = run.settle({ levelled: city.ruins.fallen, crushed }); storeSave(save); clock = null; go('result'); ui.result(true, '', { rows: [['Buildings levelled', city.ruins.fallen], ['Cars flattened', crushed], ['Score', v.toLocaleString('en')]] }, out); }
  const ui = new UI(settings, {
    click() { sound.start(); sound.setVolume(settings.volume); sound.ui(); },
    saved() { storeSave(save); },
    deploy() {
      if (busy) return; if (state === 'title' || !run) run = new Run(settings.mode, save, 1 + Math.floor(Math.random() * 1e6)); const n = run.next(), place = n.arena || settings.arena; if (city.place === place) { begin(n); return; }
      const f = FIGHTERS[n.foe]; move(place, f ? f.name : 'Moving out', n.brief || PLACES[place].label, n.weather).then(() => begin(n));
    },
    robot(id) { settings.robot = id; saveSettings(settings); choose(id); },
    async arena(id) { settings.arena = id; settings.weather = 'auto'; saveSettings(settings); ui.moving(true); await new Promise((r) => setTimeout(r, 60)); duel.travel(id); detail(); weather(); mech.place(0, 0, 0); ui.moving(false); },
    binds() { input.binds = settings.binds; ui.device(input.device, input.pad?.id || ''); },
    resume() { go('play'); }, quit() { duel.end(); clock = null; ui.clock(null); input.duo = false; skyNow = null; weather(); mech.place(0, 0, 0); go('title'); ui.mode(); if (city.place !== settings.arena) move(settings.arena, 'Ironwake', PLACES[settings.arena].label); },
    setting(k) { if (k === 'music') sound.score.setVolume(settings.music); if (k === 'quality') { settings.tuned = true; saveSettings(settings); view.setQuality(settings.quality); detail(); air.setQuality(view.q); } if (k === 'weather') weather(); if (k === 'volume') sound.setVolume(settings.volume); },
  }, save); sound.score.volume = settings.music; input.binds = settings.binds; rig.onShake = (n) => { if (settings.rumble && input.device === 'pad' && state === 'play' && n > 0.24) rumble(input.pad, n * 0.9, 90 + n * 160); };
  addEventListener('gamepadconnected', (e) => { if (state === 'play') ui.toast('Controller connected', 2); }); const nav = new PadNav((open) => { if (!open) return; if (open.id === 'pause') go('play'); else if (open.id === 'result') $('leave').click(); else open.close(); });

  duel.ui = ui; const choose = (id) => { mech = duel.pilot(FIGHTERS[id]?.kind === 'robot' ? id : 'meridian'); beams.attach(mech); weather(); if (state === 'title') mech.place(0, 0, 0); }; choose(settings.robot); ui.pilot(mech.data);
  const ahead = new THREE.Vector3(), magnet = (c, a, b) => { const l = Math.hypot(c.mx, c.mz); if (l < 0.2) return; const y = Math.atan2(c.mx, c.mz), d = wrapAngle(Math.atan2(b.x - a.x, b.z - a.z) - y), k = 1 - clamp((Math.abs(d) - 0.8) / 0.3), n = y + d * k; c.mx = Math.sin(n) * l; c.mz = Math.cos(n) * l; };
  function tick(real) {
    let dt = real; const inp = input.poll(real), hit = (a) => inp.pressed.has(a);
    if (state === 'play' && (hit('pause') || hit('blur'))) go('pause');
    if (state === 'play' && ui.device(input.device, input.pad?.id || '') && hintT > 0 && tips) ui.hint(tips()); if (state === 'pause') { rig.applyShake(0); return; }
    if (duel.active) dt = duel.pace(real); time += dt; let cmd = { mx: 0, mz: 0 };
    if (state === 'play') {
      if (hit('view') && !duel.duo) ui.toast(rig.cycle() + ' camera'); if (hit('horn')) { sound.horn(); rig.shake(0.18); }
      if (hit('weather')) { const k = Object.keys(WEATHER); const w = k[(k.indexOf(sky()) + 1) % k.length]; if (skyNow) skyNow = w; else { settings.weather = w; saveSettings(settings); } weather(); ui.toast(WEATHER[w].label); }
      if (hit('lock') && duel.foe && !duel.duo) { duel.lock = !duel.lock; ui.toast(duel.lock ? 'Locked on' : 'Lock off'); }
      if (hit('lamps')) mech.lamps = !mech.lamps;
      // The stick always means what it looks like on screen. When it points roughly at a locked opponent it bends to go straight at them.
      camera.getWorldDirection(ahead); const yaw = Math.atan2(ahead.x, ahead.z), s = Math.sin(yaw), c = Math.cos(yaw);
      cmd = { mx: s * inp.y - c * inp.x, mz: c * inp.y + s * inp.x, run: inp.run, jump: hit('jump'), jumpHeld: inp.hold.jump, dash: hit('dash'), block: inp.hold.block, fwd: inp.y > 0.5, back: inp.y < -0.5, side: Math.abs(inp.x) > 0.6 && Math.abs(inp.y) < 0.4 }; for (const k of ['light', 'heavy', 'kick', 'grab', 'finish', 'p1', 'p2', 'p3']) cmd[k] = hit(k); cmd.run = cmd.run && Math.hypot(inp.x, inp.y) > 0.3; if (duel.foe && duel.lock && !duel.duo) magnet(cmd, mech.pos, duel.B.body.pos);
      if (inp.two) { const t = inp.two, q = duel.second = { mx: s * t.y - c * t.x, mz: c * t.y + s * t.x, run: t.run && Math.hypot(t.x, t.y) > 0.3, jump: t.pressed.has('jump'), jumpHeld: t.hold.jump, dash: t.pressed.has('dash'), block: t.hold.block, fwd: t.y > 0.5, back: t.y < -0.5, side: Math.abs(t.x) > 0.6 && Math.abs(t.y) < 0.4 }; q.barge = q.run; for (const k of ['light', 'heavy', 'kick', 'grab', 'finish', 'p1', 'p2', 'p3']) q[k] = t.pressed.has(k); }
      if (clock !== null) { clock -= real; ui.clock(clock, scoreOf(city.ruins.fallen, crushed)); if (clock <= 0) { timeUp(); return; } }
      if (hintT > 0 && (hintT -= real) <= 0) ui.hint('');
    }
    // Physics in small slices so slow devices behave the same as fast ones.
    const n = Math.max(1, Math.ceil(dt / (1 / 60))), once = { jump: false, dash: false, light: false, heavy: false, kick: false, grab: false, finish: false, p1: false, p2: false, p3: false };
    if (duel.active) for (let i = 0; i < n; i++) { duel.update(dt / n, real / n, cmd, time); cmd = { ...cmd, ...once }; if (duel.second) duel.second = { ...duel.second, ...once }; }
    else { for (let i = 0; i < n; i++) { mech.update(dt / n, cmd); cmd = { ...cmd, ...once }; } mech.pose(dt); mech.glow(time); }
    beams.update(mech.lamps); city.update(dt, duel.active ? duel.bodies : [], mech.pos);
    for (const m of duel.bodies) if (m.jets && m.jet > 0.08) for (const [bone, p] of m.jets) { const w = p.clone().applyMatrix4(m.bones[bone].matrixWorld), d = new THREE.Vector3(0, -1, -0.32).transformDirection(m.bones[bone].matrixWorld); fx.jet(w, d, m.jet, dt); }
    if ((steam -= dt) <= 0) { steam = 0.16; const s = Math.random() < 0.5 ? 1 : -1; fx.steam(new THREE.Vector3(s * 5.9, 18 * mech.k, -8).applyMatrix4(mech.bones.chest.matrixWorld)); }
    fx.update(dt, mech.jet);
    if (state === 'title') rig.orbit(dt, mech.pos, time); else { rig.carry += ((duel.A?.prop ? 1 : 0) - rig.carry) * Math.min(1, real * 3); rig.follow(real, mech, inp, city, settings, duel.lock ? duel.foe : null); if (duel.active && duel.intro > 0) { duel.introCamera(camera); rig.applyShake(0); } else if (duel.active && duel.finale.camera(camera, real)) rig.applyShake(0); }
    city.reveal(state === 'title' || rig.mode === 2 ? null : mech, state === 'title' ? null : duel.foe && !duel.B.hidden ? duel.foe : null);
    rig.shakeScale = settings.shake; air.update(dt, camera, mech.pos, (k) => { if (state !== 'pause') sound.thunder(k); }); sound.levels({ rain: air.p.snow ? 0 : air.p.rain, jet: mech.jet, speed: mech.speed }); if (state === 'play') ui.hud(real, mech, crushed, city.ruins.fallen);
  }
  await progress(90, 'Warming the reactor'); go('title'); tick(0.016); view.renderer.compile(scene, camera); view.render(0); await progress(100); $('loading').classList.add('out'); setTimeout(() => $('loading').hidden = true, 900);

  let last = performance.now(); const manual = qs.has('manual');
  const frame = (now) => { requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (state === 'pause') { const esc = input.poll(0).pressed.has('pause'); if (esc) go('play'); else if (still++ > 1) return; } else still = 0; if (raw < 0.5 && !busy) view.pace(raw); if (view.struggling) { view.struggling = false; const q = LOWER[settings.quality]; if (q && !settings.tuned) { settings.quality = q; saveSettings(settings); view.setQuality(q); detail(); air.setQuality(view.q); ui.toast('Graphics lowered to keep it smooth', 2.5); } } tick(Math.min(raw, 0.066)); view.render(time); menus(raw); music(); };
  const menus = (raw) => { nav.busy = ui.listen(); if (state === 'play' || nav.busy) nav.skip(); else nav.update(raw); const seen = pads()[0]; if (seen && !input.pad) input.pad = seen; if (state !== 'play' && $('padhint').dataset.id !== (seen?.id || '')) { $('padhint').dataset.id = seen?.id || ''; $('padhint').textContent = seen ? `Controller ready. ${nameOf(0, seen.id)} selects, stick moves.` : ''; } };
  const music = () => { const A = duel.A, B = duel.B, S = sound.score; S.set(state === 'title' || state === 'result' ? 'title' : duel.fight?.over ? 'off' : 'fight', duel.solo ? 0.35 : A && B ? clamp(1.05 - Math.min(A.hp / A.maxHp, B.hp / B.maxHp)) : 0); S.tick(); };
  if (!manual) requestAnimationFrame(frame);
  // Hook for automated checks: advance time by hand and read state.
  window.ironwake = { nav, menus, duel, view, city, save, sound, get run() { return run; }, get clock() { return clock; }, set clock(v) { clock = v; }, get mech() { return mech; }, choose, fx, rig, input, air, weather, tick, render: () => view.render(time), get state() { return state; }, get crushed() { return crushed; }, step(sec, dt = 1 / 60) { for (let t = 0; t < sec - 1e-6; t += dt) tick(dt); } };
}

/** Shoulder lamps: soft additive cones, no real light cost. */
function headlamps() {
  const cones = [], g = new THREE.CylinderGeometry(0.6, 15, 95, 28, 1, true).translate(0, -47.5, 0);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: { value: 0.1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float y; varying vec3 n, v; void main(){ y = -position.y / 95.; n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float y; varying vec3 n, v; uniform float k; void main(){ float e = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(vec3(1., .88, .66), k * pow(e, 2.) * pow(1. - y, 2.2)); }' }));
    m.rotation.set(-1.28, 0, s * 0.07); m.renderOrder = 4; m.userData.s = s; cones.push(m);
  }
  let mech; return { cones, attach(m) { mech = m; const [x, y, z] = m.lampAt || [10, 14.5, 4.1]; for (const c of cones) { c.position.set(c.userData.s * x, y, z + 0.3); m.bones.chest.add(c); } }, update(on) { for (const c of cones) c.visible = on; mech.mats.lamp.color.copy(mech.mats.lamp.userData.base).multiplyScalar(on ? 1 : 0.05); } };
}
boot().catch((e) => { console.error(e); $('loading').hidden = false; $('loading').classList.remove('out'); $('loadnote').textContent = 'This browser could not start the 3D view. It needs WebGL 2.'; });
