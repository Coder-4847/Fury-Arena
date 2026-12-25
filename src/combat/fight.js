// The rules of the fight. No rendering in here: bodies only need pos, yaw, vel, grounded, vy and extent().
import { clamp, wrapAngle } from '../core/math.js';
import { STRIKES, THROW, PRY, RUBBLE, POWERS, KIT, pickStrike } from '../data/moves.js';

const PARRY = 0.2, BUFFER = 0.32;
const FREE = new Set(['idle', 'block']), OUT = new Set(['down', 'rise', 'ko', 'held', 'thrown']);

export class Combatant {
  constructor(body, data, tune) {
    this.body = body; this.data = data; this.tune = tune; this.kaiju = data.kind === 'kaiju'; this.powers = KIT[data.id] || []; this.reset();
  }
  reset() {
    Object.assign(this, { hp: this.tune.hull, maxHp: this.tune.hull, energy: this.tune.reactor * 0.6, maxEnergy: this.tune.reactor, guard: 100, maxPoise: this.kaiju ? 90 : 50, poise: this.kaiju ? 90 : 50, poiseT: 0,
      state: 'idle', t: 0, dur: 0, cur: null, landed: false, last: null, lastT: 9, buffer: null, bufferT: 0, blocking: false, blockT: 9, safe: 0, stunHits: 0, stunT: 9, combo: 0, comboDmg: 0, comboT: 9, cool: {}, root: null, power: null, stage: '', hidden: false, reel: 0, reelSide: 0, wave: null, beamLen: 0, dealt: 0, best: 0, prop: null, buried: 0, buriedT: 0 });
  }
  get out() { return OUT.has(this.state); }
  get busy() { return !FREE.has(this.state); }
  to(state, dur = 0) { this.state = state; this.t = 0; this.dur = dur; if (state !== 'strike') this.cur = null; if (state !== 'power') { this.power = null; this.stage = ''; this.hidden = false; this.beamLen = 0; } this.root = null; }
}

export class Fight {
  /** world.ray(origin, dir, max) finds walls. on = event callbacks for effects and sound. */
  constructor(a, b, world, on = {}, rand = Math.random) { this.a = a; this.b = b; a.foe = b; b.foe = a; this.world = world; this.on = on; this.rand = rand; this.time = 0; this.over = false; this.winner = null; this.live = true; }
  emit(name, ...args) { this.on[name]?.(...args); }
  dist(c) { return Math.hypot(c.foe.body.pos.x - c.body.pos.x, c.foe.body.pos.z - c.body.pos.z); }
  bearing(c) { return Math.atan2(c.foe.body.pos.x - c.body.pos.x, c.foe.body.pos.z - c.body.pos.z); }
  offAngle(c) { return Math.abs(wrapAngle(this.bearing(c) - c.body.yaw)); }
  /** Space between the two outlines, along the line joining them. */
  gap(c) { const y = this.bearing(c); return this.dist(c) - c.body.extent(wrapAngle(y - c.body.yaw)) - c.foe.body.extent(wrapAngle(y + Math.PI - c.foe.body.yaw)); }
  sees(c) { const d = this.dist(c), p = c.body.pos, y = this.bearing(c); return d < 1 || this.world.ray({ x: p.x, y: p.y + 40, z: p.z }, { x: Math.sin(y), y: 0, z: Math.cos(y) }, d) >= d - 0.01; }

  /** cmd: light heavy kick grab p1 p2 p3 (pressed), block (held), fwd back side run, or strike/power by id. */
  update(dt, ca, cb) {
    this.time += dt; if (!this.live) ca = cb = {};
    // Who goes first alternates, so neither corner wins ties.
    const swap = this.flip = !this.flip, [p, q] = swap ? [this.b, this.a] : [this.a, this.b], [cp, cq] = swap ? [cb, ca] : [ca, cb];
    this.think(p, cp || {}, dt); this.think(q, cq || {}, dt); this.advance(p, dt); this.advance(q, dt); this.separate();
  }
  think(c, cmd, dt) {
    for (const k of ['light', 'heavy', 'kick', 'grab', 'p1', 'p2', 'p3']) if (cmd[k]) { c.buffer = k; c.bufferT = BUFFER; }
    if (cmd.strike) { c.buffer = '#' + cmd.strike; c.bufferT = 0.12; } if (cmd.power) { c.buffer = '!' + cmd.power; c.bufferT = 0.12; }
    if ((c.bufferT -= dt) < 0) c.buffer = null;
    const free = FREE.has(c.state) && !c.body.dashing, was = c.blocking; c.blocking = !!cmd.block && free && c.body.grounded && !c.prop; if (c.blocking) { c.blockT = was ? c.blockT + dt : 0; } else c.blockT = 9; if (free) c.state = c.blocking ? 'block' : 'idle';
    const link = c.state === 'strike' && c.t > c.cur.wind + c.cur.hit + c.cur.hold + c.cur.rec * 0.25; if (!c.buffer || !(free || link)) return;
    const b = c.buffer, ctx = { ...cmd, air: !c.body.grounded, kicks: c.tune.kicks, last: link ? c.cur.id : c.lastT < 0.35 ? c.last : null };
    if (b[0] === '!') { this.cast(c, b.slice(1)); return; } if (b[0] === '#') { c.buffer = null; this.strike(c, b.slice(1)); return; }
    if (b[0] === 'p' && b.length === 2) { this.cast(c, c.powers[+b[1] - 1]); return; }
    if (c.prop) { c.buffer = null; this.strike(c, b === 'grab' || b === 'kick' ? 'building hurl' : 'building smash'); return; }
    if (b === 'grab') { if (c.body.grounded) { c.buffer = null; if ((c.foe.out || c.foe.hidden || this.gap(c) > THROW.reach + THROW.lunge) && this.world.canRip?.(c.body)) { c.to('pry', PRY.end); c.landed = false; this.emit('pry', c); return; } c.to('grab', THROW.wind); c.landed = false; this.lunge(c, THROW); this.emit('swing', c, THROW); } return; }
    const id = pickStrike(b, ctx); if (id) { c.buffer = null; this.strike(c, id); }
  }
  strike(c, id) {
    const s = STRIKES[id]; if (!s || (!c.body.grounded && !s.air)) return false; c.to('strike', s.total); c.cur = s; c.landed = false; c.blocking = false; this.lunge(c, s); if (!s.prop) this.drop(c); if (s.hop && c.body.grounded) c.body.hop(s.hop); this.emit('swing', c, s); return true;
  }
  /** Works out how far to step in so the blow lands at its best distance instead of short or through the target. */
  lunge(c, s) {
    const near = this.offAngle(c) < 1.3 && !c.foe.hidden, g = this.gap(c), want = near ? clamp(g - (s.ideal ?? 6), -4, s.lunge) : s.lunge * 0.4; c.step = want; c.stepDur = s.wind + (s.hit || 0);
  }
  /** Lets go of whatever building is being held. */
  drop(c) { if (c.prop) { const p = c.prop; c.prop = null; this.world.letGo?.(p, null, c.body); this.emit('dropped', c, p); } }
  cast(c, id) {
    const p = POWERS[id]; if (!p || !c.powers.includes(id)) return false; if (c.energy < p.cost || c.cool[id] > 0 || !c.body.grounded) { if (c.buffer && !c.denied) { c.denied = 1; this.emit('denied', c, id); } c.buffer = null; return false; }
    this.drop(c); c.buffer = null; c.energy -= p.cost; c.cool[id] = p.cool; c.to('power', p.end); c.power = id; c.stage = 'wind'; c.landed = false; c.tick = 0; c.wave = null; this.emit('cast', c, id); return true;
  }

  advance(c, dt) {
    const f = c.foe, B = c.body; c.t += dt; c.lastT += dt; c.safe = Math.max(0, c.safe - dt); c.reel = Math.max(0, c.reel - dt * 2.4); c.denied = 0; c.stunT += dt; if (c.stunT > 1.1) c.stunHits = 0; if ((c.comboT += dt) > 1.6) { c.combo = 0; c.comboDmg = 0; }
    for (const k in c.cool) c.cool[k] = Math.max(0, c.cool[k] - dt);
    if (c.state !== 'ko' && c.state !== 'power') c.energy = Math.min(c.maxEnergy, c.energy + c.tune.recharge * 0.42 * dt);
    if (!c.blocking) c.guard = Math.min(100, c.guard + 16 * dt); if ((c.poiseT -= dt) < 0) c.poise = Math.min(c.maxPoise, c.poise + 26 * dt);
    c.root = null; c.faceRate = 0; const fwd = (v) => { c.root = { x: Math.sin(B.yaw) * v, z: Math.cos(B.yaw) * v }; };
    if (c.state === 'strike') {
      const s = c.cur, at = s.wind + s.hit; c.faceRate = c.t < s.wind ? 3.4 : 0;
      if (c.t < c.stepDur) { const k = c.t / c.stepDur; fwd(c.step / c.stepDur * 1.5 * (1 - (2 * k - 1) ** 2)); } else fwd(0);
      if (!c.landed && c.t >= at) { c.landed = true; if (s.prop) this.useProp(c, s); else this.contact(c, s); } if (c.state === 'strike' && c.t >= s.total) { c.last = s.id; c.lastT = 0; c.to('idle'); }
    } else if (c.state === 'grab') {
      fwd(c.t < THROW.wind ? c.step / THROW.wind : 0); c.faceRate = 3;
      if (c.stage === 'hold') { if (f.state !== 'held') { c.to('idle'); return; } fwd(0); c.faceRate = 0; const k = c.t / THROW.hold; f.body.carry(c.body, k); if (k >= 1) { f.body.release(); this.launch(f, 62, 25, B.yaw); f.throwDmg = THROW.dmg * c.tune.damage; c.stage = 'done'; c.t = 0; this.emit('thrown', c, f); } }
      else if (c.stage === 'done') { fwd(0); if (c.t > THROW.rec) c.to('idle'); }
      else if (!c.landed && c.t >= THROW.wind) { c.landed = true; const ok = this.gap(c) < THROW.reach && this.offAngle(c) < 0.8 && f.body.grounded && !f.out && !f.safe && !f.hidden && f.body.pos.y - B.pos.y < 6; if (ok && f.state === 'grab') { this.stun(f, 0.5, B.yaw, 26); this.stun(c, 0.5, B.yaw + Math.PI, 26); this.emit('clash', c, f); } else if (ok) { this.drop(f); f.to('held'); c.t = 0; c.stage = 'hold'; f.body.seize?.(); this.emit('grabbed', c, f); } } else if (c.t > THROW.wind + THROW.rec) c.to('idle');
    } else if (c.state === 'pry') { fwd(0); c.faceRate = c.landed ? 0 : 1; if (!c.landed && c.t >= PRY.rip) { c.landed = true; c.prop = this.world.rip?.(B) || null; if (!c.prop) { c.to('idle'); return; } this.emit('ripped', c, c.prop); } if (c.t > PRY.end) c.to('idle');
    } else if (c.state === 'power') this.runPower(c, dt, fwd);
    else if (c.state === 'stun') { if (c.t > c.dur) c.to('idle'); }
    else if (c.state === 'pulled') { const y = this.bearing(c), g = this.gap(c); if (g < 9 || c.t > 1.0) { c.to('stun', 0.62); c.root = { x: 0, z: 0 }; } else { const v = Math.min(130, 50 + c.t * 200); c.root = { x: Math.sin(y) * v, z: Math.cos(y) * v }; } }
    else if (c.state === 'thrown') {
      if ((B.wall > 14 || B.smashed > 0) && !c.walled) { c.walled = true; this.hurt(f, c, 34, null); this.emit('wall', c); }
      if (B.grounded && c.t > 0.08) { if (c.throwDmg) { this.hurt(f, c, c.throwDmg, null); c.throwDmg = 0; } this.emit('slam', c); if (c.state !== 'ko') c.to(c.hp > 0 ? 'down' : 'ko', 0.85); c.root = { x: 0, z: 0 }; }
    } else if (c.state === 'down') { if (c.t > c.dur) c.to('rise', 1.05); } else if (c.state === 'rise') { if (c.t > c.dur) { c.to('idle'); c.safe = 0.45; c.poise = c.maxPoise; c.stunHits = 0; } }
  }

  runPower(c, dt, fwd) {
    const p = POWERS[c.power], f = c.foe, B = c.body; fwd(0); c.faceRate = 0;
    if (c.power === 'tether') {
      if (c.t < p.fire) c.faceRate = 3.5; else if (!c.landed) { c.landed = true; c.stage = 'fire'; const ok = this.dist(c) < p.range && this.offAngle(c) < 0.5 && !f.out && !f.safe && !f.hidden && this.sees(c); c.hooked = ok; if (ok) { this.hurt(c, f, p.dmg * c.tune.damage, null); if (f.state !== 'ko' && f.state !== 'thrown') f.to('pulled'); } this.emit('tether', c, ok); }
      if (c.hooked && f.state === 'pulled') c.t = Math.min(c.t, p.fire + 0.3); if (c.t > p.end || (c.hooked && f.state === 'stun' && c.t > p.fire + 0.2)) c.to('idle');
    } else if (c.power === 'noonbreak') {
      c.faceRate = c.t < p.fire ? 2.4 : 0.55; if (c.t >= p.fire && c.stage === 'wind') { c.stage = 'fire'; this.emit('beam', c, true); }
      if (c.stage === 'fire') {
        const o = { x: B.pos.x, y: B.pos.y + 52, z: B.pos.z }, d = { x: Math.sin(B.yaw), y: 0, z: Math.cos(B.yaw) }, wall = this.world.ray(o, d, p.range), dist = this.dist(c), off = wrapAngle(this.bearing(c) - B.yaw), hit = !f.hidden && !(f.state === 'down' || f.state === 'ko') && Math.abs(off) < 1.2 && Math.abs(Math.sin(off)) * dist < 13 && dist < wall && f.body.pos.y < 45;
        c.beamLen = hit ? Math.max(8, dist - f.body.extent(wrapAngle(this.bearing(c) + Math.PI - f.body.yaw)) * 0.8) : wall; c.beamHit = hit; c.beamWall = !hit && wall < p.range;
        if ((c.tick -= dt) <= 0) { c.tick = 0.1; if (hit) { const g = f.blocking && this.faces(f, c); this.hurt(c, f, p.dmg * c.tune.damage * (g ? 0.35 : 1), 'burn'); if (g) f.guard = Math.max(0, f.guard - 3); else if (!f.out && f.state !== 'power') this.stun(f, 0.22, B.yaw, 9, true); } }
        if (c.t > p.stop) { c.stage = 'end'; c.beamLen = 0; this.emit('beam', c, false); }
      } if (c.t > p.end) c.to('idle');
    } else if (c.power === 'orbit') {
      if (c.t < p.fire) { c.faceRate = 2; if (c.t > 0.85) { const v = clamp((this.gap(c) - 14) / 0.5, 0, 80); fwd(v); } if (c.t > 0.85 && !c.hopped) { c.hopped = true; B.hop(17); } }
      else if (!c.landed) { c.landed = true; c.hopped = false; c.stage = 'end'; this.emit('orbitSlam', c); if (this.gap(c) < p.range && f.body.pos.y < B.pos.y + 14 && !f.out && !f.safe && !f.hidden) { const g = f.blocking; this.hurt(c, f, p.dmg * c.tune.damage * (g ? 0.4 : 1), 'power'); if (f.state !== 'ko') { if (g) { f.guard -= 60; this.stun(f, 0.5, this.bearing(c), 40); } else this.launch(f, 44, 21, this.bearing(c)); } } }
      if (c.t > p.end) c.to('idle');
    } else if (c.power === 'burrow') {
      const y = this.bearing(c);
      if (c.stage === 'wind') { c.faceRate = 2; if (c.t > p.dive) { c.stage = 'under'; c.t = 0; c.hidden = true; this.emit('dive', c); } }
      else if (c.stage === 'under') { c.faceRate = 6; const v = p.speed; c.root = { x: Math.sin(y) * v, z: Math.cos(y) * v }; if (this.dist(c) < 26 || c.t > p.max) { c.stage = 'tell'; c.t = 0; this.emit('tell', c); } }
      else if (c.stage === 'tell') { if (c.t > p.tell) { c.stage = 'up'; c.t = 0; c.hidden = false; this.emit('erupt', c); if (this.dist(c) < p.range + 22 && f.body.pos.y < 9 && !f.out && !f.safe) { this.hurt(c, f, p.dmg * c.tune.damage, 'power'); if (f.state !== 'ko') this.launch(f, 26, 27, y); } } }
      else if (c.t > p.end) c.to('idle'); if (c.power && c.t < p.max + 1) c.dur = 99;
    } else if (c.power === 'quake') {
      if (c.t < p.fire) c.faceRate = c.t < p.fire * 0.7 ? 2.6 : 0; else if (c.stage === 'wind') { c.stage = 'fire'; c.wave = { x: B.pos.x, z: B.pos.z, yaw: B.yaw, d: 30, hit: false, end: this.world.ray({ x: B.pos.x, y: 5, z: B.pos.z }, { x: Math.sin(B.yaw), y: 0, z: Math.cos(B.yaw) }, p.range) }; this.emit('quake', c); }
      if (c.t > p.end && !c.wave) c.to('idle');
    }
    if (c.wave) {
      const w = c.wave, s = Math.sin(w.yaw), k = Math.cos(w.yaw), was = w.d; w.d += p.speed * dt; this.emit('furrow', c, w.x + s * w.d, w.z + k * w.d, w);
      const dx = f.body.pos.x - w.x, dz = f.body.pos.z - w.z, along = dx * s + dz * k, off = Math.abs(dx * k - dz * s); if (!w.hit && along > was - 12 && along < w.d + 8 && off < p.width && f.body.pos.y < 5 && f.body.grounded && !f.out && !f.safe) { w.hit = true; this.hurt(c, f, p.dmg * c.tune.damage, 'power'); if (f.state !== 'ko') this.launch(f, 16, 17, w.yaw); }
      if (w.d > w.end) c.wave = null;
    }
  }

  faces(a, b) { return Math.abs(wrapAngle(Math.atan2(b.body.pos.x - a.body.pos.x, b.body.pos.z - a.body.pos.z) - a.body.yaw)) < 1.25; }
  contact(c, s) {
    const f = c.foe, dy = f.body.pos.y - c.body.pos.y; this.emit('contact', c, s); if (s.shock) this.emit('shock', c, s);
    if (this.gap(c) > s.reach || this.offAngle(c) > s.arc || f.out || f.hidden || dy > (s.low ? 6 : 34) || dy < -34) { this.emit('whiff', c, s); return false; }
    if (f.safe > 0 || f.body.dashing) { this.emit('dodge', c, f); return false; }
    const y = this.bearing(c);
    if (f.blocking && this.faces(f, c)) {
      if (f.blockT < PARRY) { f.energy = Math.min(f.maxEnergy, f.energy + 14); f.guard = Math.min(100, f.guard + 20); this.stun(c, 1.05, y + Math.PI, 22); this.emit('parry', c, f, s); return false; }
      f.guard -= s.poise * 0.95; this.hurt(c, f, s.dmg * c.tune.damage * 0.16, null); f.body.shove(Math.sin(y) * s.push * 0.8, Math.cos(y) * s.push * 0.8); this.emit('block', c, f, s); if (f.guard <= 0 && f.state !== 'ko') { f.guard = 45; this.stun(f, 1.35, y, 20); this.emit('break', c, f); } return true;
    }
    const counter = f.state === 'strike' && f.t < f.cur.wind, dmg = s.dmg * c.tune.damage * (counter ? 1.25 : 1) * Math.max(0.55, 1 - f.stunHits * 0.07);
    f.poise -= s.poise; f.poiseT = 1.6; c.energy = Math.min(c.maxEnergy, c.energy + dmg * 0.09); c.combo++; c.comboT = 0;
    this.emit('hit', c, f, s, dmg, counter); this.hurt(c, f, dmg, 'strike'); if (f.state === 'ko') return true;
    // Armoured wind-ups shrug off light work until poise runs out. That is what makes heavies heavy.
    const braced = f.poise > 0 && ((f.state === 'strike' && f.cur.armor && f.t < f.cur.wind + f.cur.hit) || (f.kaiju && f.state === 'power')); if (braced) return true;
    const broke = f.poise <= 0; if (broke) f.poise = f.maxPoise;
    if (s.launch && (broke || f.stunHits >= 2 || !f.body.grounded)) this.launch(f, s.push, s.launch, y);
    else if (f.stunHits >= 6) { this.stun(f, 0.3, y, 60); f.safe = 0.7; f.stunHits = 0; } else this.stun(f, s.stun * (f.kaiju ? 0.7 : 1) * (broke ? 1.7 : 1), y, s.push, false, s.turn || 0);
    return true;
  }
  /** Bringing a building down on someone, or letting it fly at them. */
  useProp(c, s) {
    const p = c.prop, B = c.body, f = c.foe; c.prop = null; if (!p) return;
    if (s.prop === 'smash') { this.contact(c, s); this.world.shatter?.(p, { x: Math.sin(B.yaw) * 40, y: -20, z: Math.cos(B.yaw) * 40 }); return; }
    const aimed = !f.hidden && this.offAngle(c) < 0.7, y = aimed ? this.bearing(c) : B.yaw, d = aimed ? this.dist(c) : 150, t = Math.max(0.25, (d - 24) / 125), rise = aimed ? f.body.pos.y + 38 - (B.pos.y + 98) : -98; p.by = c;
    this.world.letGo?.(p, { x: Math.sin(y) * 125, y: clamp(rise / t + 15 * t, -90, 42), z: Math.cos(y) * 125 }, B); this.emit('hurled', c, p);
  }
  /** A thrown building connects. */
  propHit(c, f) {
    if (f.out || f.hidden || f.safe > 0) return; const y = this.bearing(c), s = STRIKES['building hurl'], g = f.blocking && this.faces(f, c); this.hurt(c, f, s.dmg * c.tune.damage * (g ? 0.35 : 1), 'power'); if (f.state === 'ko') return;
    if (g) { f.guard = Math.max(0, f.guard - 55); f.body.shove(Math.sin(y) * 34, Math.cos(y) * 34); } else this.launch(f, 40, 15, y);
  }
  /** n cells of falling building land on f. */
  bury(f, n) {
    if (f.hidden || f.state === 'ko' || f.state === 'held') return; if (this.time - f.buriedT > 4) f.buried = 0; f.buriedT = this.time; const room = RUBBLE.cap - f.buried, dmg = Math.min(room, n * RUBBLE.cell * (f.out ? 0.4 : 1)); if (dmg <= 0) return; f.buried += dmg; this.hurt(f.foe, f, dmg, 'rubble');
    if (f.state !== 'ko' && f.buried > RUBBLE.floor && !f.out && !f.safe) this.launch(f, 8, 5, f.body.yaw + Math.PI);
  }
  stun(f, dur, yaw, push, soft = false, turn = 0) { if (f.state === 'ko') return; if (f.hidden) return; this.drop(f); if (!(soft && f.state === 'stun' && f.dur - f.t > dur)) f.to('stun', dur); f.blocking = false; if (!soft) { f.stunHits++; f.stunT = 0; f.reel = 1; f.reelSide = turn; } else f.reel = Math.max(f.reel, 0.5); f.reelYaw = yaw; f.body.shove(Math.sin(yaw) * push, Math.cos(yaw) * push); }
  launch(f, push, up, yaw) { this.drop(f); f.body.smashed = 0; f.to('thrown'); f.blocking = false; f.walled = false; f.throwDmg = 0; f.reelYaw = yaw; f.reel = 1; f.fallDir = Math.cos(wrapAngle(yaw - f.body.yaw)) > 0 ? 1 : -1; f.body.fling(Math.sin(yaw) * push, up * (f.kaiju ? 0.8 : 1), Math.cos(yaw) * push); }
  hurt(c, f, dmg, kind) {
    if (f.hp <= 0 || f.state === 'ko' || this.over) return; f.hp = Math.max(0, f.hp - dmg); c.dealt += dmg; c.comboDmg += dmg; c.best = Math.max(c.best, c.combo); this.emit('damage', c, f, dmg, kind);
    if (f.hp <= 0) { this.over = true; this.winner = c; this.drop(f); if (f.state === 'held') f.body.release?.(); f.hidden = false; f.to('ko'); f.fallDir = Math.cos(wrapAngle(this.bearing(c) - f.body.yaw)) > 0 ? 1 : -1; this.emit('ko', c, f); }
  }
  /** Bodies are solid to each other. */
  separate() {
    const { a, b } = this; if (a.hidden || b.hidden || a.state === 'held' || b.state === 'held' || Math.abs(a.body.pos.y - b.body.pos.y) > 48 || a.state === 'ko' || b.state === 'ko') return;
    const g = this.gap(a); if (g >= 0) return; const y = this.bearing(a), wa = b.data.mass / (a.data.mass + b.data.mass), sx = Math.sin(y), sz = Math.cos(y); a.body.pos.x += sx * g * wa; a.body.pos.z += sz * g * wa; b.body.pos.x -= sx * g * (1 - wa); b.body.pos.z -= sz * g * (1 - wa);
  }
}
