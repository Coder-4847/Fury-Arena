// The rules of the fight. No rendering in here: bodies only need pos, yaw, vel, grounded, vy and extent().
import { clamp, wrapAngle } from '../core/math.js';
import { STRIKES, THROW, PRY, RUBBLE, pickStrike, mirror } from '../data/moves.js';
import { POWERS, KIT } from '../data/powers.js';
import { partsOf, REACHES } from '../data/parts.js';
import { FINISH, FINISHERS, finishersFor, chosen } from '../data/finishers.js';
import { runPower, runField } from './powers.js';

const FOOTING = 5, PARRY = 0.2, BUFFER = 0.32;
const FREE = new Set(['idle', 'block']), OUT = new Set(['down', 'rise', 'ko', 'held', 'thrown', 'finished']), STAGED = new Set(['finish', 'finished']);

export class Combatant {
  constructor(body, data, tune) {
    this.body = body; this.data = data; this.tune = tune; this.kaiju = data.kind === 'kaiju'; this.powers = KIT[data.id] || []; this.hands = data.plan !== 'beast'; this.partList = partsOf(data); this.reset();
  }
  reset() {
    Object.assign(this, { hp: this.tune.hull, maxHp: this.tune.hull, energy: this.tune.reactor * 0.6, maxEnergy: this.tune.reactor, guard: 100, maxPoise: this.kaiju ? 90 : 50, poise: this.kaiju ? 90 : 50, poiseT: 0,
      state: 'idle', t: 0, dur: 0, cur: null, landed: false, last: null, lastT: 9, buffer: null, bufferT: 0, blocking: false, blockT: 9, safe: 0, stunHits: 0, stunT: 9, combo: 0, comboDmg: 0, comboT: 9, cool: {}, root: null, power: null, stage: '', hidden: false, reel: 0, reelSide: 0, wave: null, shot: 0, hopped: false, hooked: false, drag: 1, buffs: {}, decoys: 0, ail: { slow: 0, burn: 0, root: 0, blind: 0, soft: 0, chill: 0, frozen: 0 }, beamLen: 0, dealt: 0, best: 0, prop: null, buried: 0, buriedT: 0, fin: null, beat: 0, reeling: false, spent: false, steady: 0, route: -1, dashBuf: 0 });
    this.parts = {}; for (const p of this.partList) { const hp = this.maxHp * p.share; this.parts[p.key] = { ...p, hp, max: hp, gone: false }; }
  }
  lost(k) { return !!this.parts[k]?.gone; }
  get armless() { return this.lost('armL') && this.lost('armR'); }
  /** Combined effect of every active buff on one number. */
  mod(k) { let m = 1; for (const id in this.buffs) if (this.buffs[id] > 0) { const v = POWERS[id].mod[k]; if (v !== undefined) m = k === 'armor' || k === 'hide' ? 2 : m * v; } return m; }
  /** How fast it can move right now, 0..1ish. */
  get pace() { const a = this.ail, legs = (this.lost('legL') ? 1 : 0) + (this.lost('legR') ? 1 : 0); return a.root > 0 ? 0 : this.mod('speed') * (a.slow > 0 ? 0.6 : 1) * (1 - Math.min(0.4, a.chill * 0.5)) * [1, 0.78, 0.62][legs] * (this.lost('wingL') || this.lost('wingR') ? 0.9 : 1); }
  get out() { return OUT.has(this.state); }
  get busy() { return !FREE.has(this.state); }
  to(state, dur = 0) { this.state = state; this.t = 0; this.dur = dur; if (state !== 'strike') this.cur = null; if (state !== 'power') { this.shot = 0; this.hopped = false; this.hits = 0; this.power = null; this.stage = ''; this.hidden = false; this.beamLen = 0; } this.root = null; }
}

export class Fight {
  /** world.ray(origin, dir, max) finds walls. on = event callbacks for effects and sound. */
  constructor(a, b, world, on = {}, rand = Math.random) { this.a = a; this.b = b; a.foe = b; b.foe = a; this.world = world; this.on = on; this.rand = rand; this.time = 0; this.over = false; this.winner = null; this.live = true; this.shots = []; this.waves = []; this.zones = []; this.serial = 0; }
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
    this.think(p, cp || {}, dt); this.think(q, cq || {}, dt); this.advance(p, dt); this.advance(q, dt); runField(this, dt); this.separate();
  }
  think(c, cmd, dt) {
    if (STAGED.has(c.state)) { c.buffer = null; return; } if (cmd.finish && this.finish(c, cmd.finish === true ? chosen(finishersFor(c, c.foe), cmd) : cmd.finish)) return;
    if (c.state === 'dazed') { c.buffer = null; for (const k of ['light', 'heavy', 'kick', 'grab', 'jump', 'dash']) if (cmd[k]) c.t += FINISH.shake; return; }
    for (const k of ['light', 'heavy', 'kick', 'grab', 'p1', 'p2', 'p3']) if (cmd[k]) { c.buffer = k; c.bufferT = BUFFER; }
    if (cmd.strike) { c.buffer = '#' + cmd.strike; c.bufferT = 0.12; } if (cmd.power) { c.buffer = '!' + cmd.power; c.bufferT = 0.12; }
    if ((c.bufferT -= dt) < 0) c.buffer = null; c.dashBuf = cmd.dash ? 0.3 : Math.max(0, c.dashBuf - dt);
    // Once a blow has landed or missed, moving, blocking or dashing cuts the recovery short. A dash also rolls you off the floor early.
    const s = c.cur, over = c.state === 'strike' && !s.prop ? (c.t - s.wind - s.hit - s.hold) / s.rec : -1, go = Math.hypot(cmd.mx || 0, cmd.mz || 0) > 0.3; if (c.body.grounded && ((over > 0 && c.dashBuf > 0) || (over > 0.15 && cmd.block) || (over > 0.45 && go && !c.buffer) || (c.state === 'rise' && c.t > 0.45 && c.dashBuf > 0))) { if (over > 0) { c.last = s.id; c.lastT = 0; } else this.footing(c); c.to('idle'); }
    const free = FREE.has(c.state) && !c.body.dashing, was = c.blocking; c.blocking = !!cmd.block && free && c.body.grounded && !c.prop; if (c.blocking) { c.blockT = was ? c.blockT + dt : 0; } else c.blockT = 9; if (free) c.state = c.blocking ? 'block' : 'idle';
    const link = c.state === 'strike' && c.t > c.cur.wind + c.cur.hit + c.cur.hold + c.cur.rec * 0.25; if (!c.buffer || !(free || link)) return;
    const b = c.buffer, ctx = { ...cmd, air: !c.body.grounded, kicks: c.tune.kicks && !(c.lost('legL') && c.lost('legR')), last: link ? c.cur.id : c.lastT < 0.45 ? c.last : null, route: c.route };
    if (b[0] === '!') { this.cast(c, b.slice(1)); return; } if (b[0] === '#') { c.buffer = null; this.strike(c, b.slice(1)); return; }
    if (b[0] === 'p' && b.length === 2) { this.cast(c, c.powers[+b[1] - 1]); return; }
    if (c.prop) { c.buffer = null; this.strike(c, b === 'grab' || b === 'kick' ? 'building hurl' : 'building smash'); return; }
    if (b === 'grab') { if (c.armless) { c.buffer = null; return; } if (c.body.grounded) { c.buffer = null; if ((c.foe.out || c.foe.hidden || this.gap(c) > THROW.reach + THROW.lunge) && !c.lost('armL') && !c.lost('armR') && this.world.canRip?.(c.body)) { c.to('pry', PRY.end); c.landed = false; this.emit('pry', c); return; } c.to('grab', THROW.wind); c.landed = false; this.lunge(c, THROW); this.emit('swing', c, THROW); } return; }
    if (!ctx.last) ctx.route = c.route = (c.route + 1) % 6; const id = pickStrike(b, ctx); if (id) { c.buffer = null; c.btn = b; this.strike(c, id); }
  }
  strike(c, id) {
    const s = this.able(c, STRIKES[id]); if (!s || (!c.body.grounded && !s.air)) return false; c.to('strike', s.total); c.cur = s; c.safe = Math.min(c.safe, 0.1); c.landed = false; c.blocking = false; this.lunge(c, s); if (!s.prop) this.drop(c); if (s.hop && c.body.grounded) c.body.hop(s.hop); this.emit('swing', c, s); return true;
  }
  /** Swaps in the other arm or leg when one is gone. */
  able(c, s) {
    if (!s) return s; const L = s.limb, side = L.endsWith('L') ? 'L' : 'R', leg = L[0] === 'K', key = L === 'L' || L === 'R' ? 'arm' + side : leg ? 'leg' + side : L === 'T' ? 'tail' : null; if (!key || !c.lost(key)) return s;
    if (L === 'T') return STRIKES[c.data.plan === 'beast' ? 'body slam' : 'swipe']; const other = (leg ? 'leg' : 'arm') + (side === 'L' ? 'R' : 'L'); if (!c.lost(other)) return mirror(s); const spare = c.kaiju ? ['lunging bite', 'barge', 'stomp', 'tail lash'] : c.tune.kicks && !leg && !c.lost('legR') ? ['headbutt', 'front kick', 'roundhouse', 'shoulder charge'] : ['headbutt', 'shoulder charge']; c.spare = (c.spare ?? -1) + 1; return STRIKES[spare[c.spare % spare.length]];
  }
  /** Is the opponent finished if this one steps in now? */
  canFinish(c) { const f = c.foe; return this.live && !this.over && !c.busy && c.body.grounded && !c.hidden && !c.body.dashing && f.body.grounded && !f.hidden && !(f.safe > 0) && (f.state === 'dazed' || (f.spent && f.hp <= f.maxHp * FINISH.at && f.state === 'stun')) && this.gap(c) < FINISH.reach && this.offAngle(c) < FINISH.angle && Math.abs(f.body.pos.y - c.body.pos.y) < 8; }
  finish(c, id) {
    const f = c.foe; if (!this.canFinish(c) || !finishersFor(c, f).includes(id)) return false; this.drop(c); this.drop(f); c.buffer = f.buffer = null; c.blocking = f.blocking = false; f.buffs = {}; for (const k in f.ail) f.ail[k] = c.ail[k] = 0;
    c.to('finish', FINISHERS[id].end); f.to('finished', 99); c.fin = f.fin = id; c.beat = 0; f.reel = c.reel = 0; this.emit('finish', c, f, id); return true;
  }
  /** Damage also wears down one part of the body. Only a solid blow can actually take it off. */
  wound(f, dmg, { aim = 'chest', limb = '', strong = false, yaw = null } = {}) {
    if (this.over || f.hp <= 0 || STAGED.has(f.state)) return; const behind = yaw !== null && Math.abs(wrapAngle(yaw - f.body.yaw)) < 0.9, side = limb.endsWith('R') ? 'L' : limb.endsWith('L') ? 'R' : this.rand() < 0.5 ? 'L' : 'R', up = (k) => f.parts[k] && !f.parts[k].gone; let key = null;
    if (behind && up('tail')) key = 'tail'; else for (const r of REACHES[aim] || REACHES.chest) { const list = r === 'limb' ? ['limbA', 'limbB', 'limbC'] : r === 'tail' || r === 'head' || r === 'horns' ? [r] : [r + side, r + (side === 'L' ? 'R' : 'L')]; key = list.find(up); if (key && this.rand() < 0.75) break; }
    if (!key) return; const p = f.parts[key]; p.hp -= dmg * 0.85; if (p.hp > 0) return; if (!strong) { p.hp = 1; return; } if (p.cut && Object.values(f.parts).filter((o) => o.gone && o.cut).length >= 3) { p.hp = 1; return; }
    p.hp = 0; p.gone = true; if (key.startsWith('arm')) this.drop(f); if (key === 'head') f.tune = { ...f.tune, recharge: f.tune.recharge * 0.6 }; this.emit('sever', f.foe, f, p); f.foe.energy = Math.min(f.foe.maxEnergy, f.foe.energy + 12);
  }
  /** Bolts or grows one lost part back on. */
  mend(c) { const p = Object.values(c.parts).find((o) => o.gone); if (!p) return; p.gone = false; p.hp = p.max * 0.6; if (p.key === 'head') c.tune = { ...c.tune, recharge: c.tune.recharge / 0.6 }; this.emit('mended', c, p); }
  /** Works out how far to step in so the blow lands at its best distance instead of short or through the target. */
  lunge(c, s) {
    const near = this.offAngle(c) < 1.3 && !c.foe.hidden, g = this.gap(c), want = near ? clamp(g - (s.ideal ?? 6), -4, s.lunge) : s.lunge * 0.4; c.step = want; c.stepDur = s.wind + (s.hit || 0);
  }
  /** Lets go of whatever building is being held. */
  drop(c) { if (c.prop) { const p = c.prop; c.prop = null; this.world.letGo?.(p, null, c.body); this.emit('dropped', c, p); } }
  cast(c, id) {
    const p = POWERS[id]; if (!p || !c.powers.includes(id)) return false; if (c.energy < p.cost || c.cool[id] > 0 || !c.body.grounded || (p.arm && c.armless)) { if (c.buffer && !c.denied) { c.denied = 1; this.emit('denied', c, id); } c.buffer = null; return false; }
    this.drop(c); c.buffer = null; c.energy -= p.cost; c.cool[id] = p.cool; c.to('power', p.end); c.power = id; c.stage = 'wind'; c.landed = false; c.tick = 0; c.wave = null; this.emit('cast', c, id); return true;
  }

  advance(c, dt) {
    const f = c.foe, B = c.body, tempo = c.state === 'strike' ? c.tune.tempo : 1; c.t += dt * tempo; c.lastT += dt; c.safe = Math.max(0, c.safe - dt); c.steady = Math.max(0, c.steady - dt); c.reel = Math.max(0, c.reel - dt * 2.4); c.denied = 0; c.stunT += dt; if (c.stunT > 1.1) c.stunHits = 0; if ((c.comboT += dt) > 1.6) { c.combo = 0; c.comboDmg = 0; }
    for (const k in c.cool) c.cool[k] = Math.max(0, c.cool[k] - dt);
    for (const k in c.buffs) if (c.buffs[k] > 0 && (c.buffs[k] -= dt) <= 0) { delete c.buffs[k]; this.emit('buffEnd', c, k); }
    const a = c.ail; for (const k in a) if (k !== 'chill') a[k] = Math.max(0, a[k] - dt); a.chill = Math.max(0, a.chill - dt * 0.12); if (a.burn > 0 && c.state !== 'ko') { c.burnT = (c.burnT || 0) - dt; if (c.burnT <= 0) { c.burnT = 0.5; this.hurt(f, c, 4.5, 'burn'); if (c.state === 'ko') return; } }
    if (c.state !== 'ko' && c.state !== 'power') c.energy = Math.min(c.maxEnergy, c.energy + c.tune.recharge * 0.42 * dt);
    if (!c.blocking) c.guard = Math.min(100, c.guard + 16 * dt); if ((c.poiseT -= dt) < 0) c.poise = Math.min(c.maxPoise, c.poise + 26 * dt);
    if (c.reeling && c.body.grounded && !c.hidden && c.state !== 'ko' && (FREE.has(c.state) || (c.state === 'stun' && c.t > 0.25))) { c.reeling = false; c.to('dazed', FINISH.daze); c.stunHits = 0; this.emit('dazed', c); }
    c.root = null; c.faceRate = 0; const fwd = (v) => { c.root = { x: Math.sin(B.yaw) * v, z: Math.cos(B.yaw) * v }; };
    if (c.state === 'strike') {
      const s = c.cur, at = s.wind + s.hit; c.faceRate = c.t < s.wind ? 3.4 : 0;
      if (c.t < c.stepDur) { const k = c.t / c.stepDur; fwd(c.step / c.stepDur * tempo * 1.5 * (1 - (2 * k - 1) ** 2)); } else fwd(0);
      if (!c.landed && c.t >= at) { c.landed = true; if (s.prop) this.useProp(c, s); else this.contact(c, s); } if (c.state === 'strike' && c.t >= s.total) { c.last = s.id; c.lastT = 0; c.to('idle'); }
    } else if (c.state === 'grab') {
      fwd(c.t < THROW.wind ? c.step / THROW.wind : 0); c.faceRate = 3;
      if (c.stage === 'hold') { if (f.state !== 'held') { c.to('idle'); return; } fwd(0); c.faceRate = 0; const k = c.t / THROW.hold; f.body.carry(c.body, k); if (k >= 1) { f.body.release(); this.launch(f, 62, 25, B.yaw, true); f.throwDmg = THROW.dmg * c.tune.damage; c.stage = 'done'; c.t = 0; this.emit('thrown', c, f); } }
      else if (c.stage === 'done') { fwd(0); if (c.t > THROW.rec) c.to('idle'); }
      else if (!c.landed && c.t >= THROW.wind) { c.landed = true; const ok = this.gap(c) < THROW.reach && this.offAngle(c) < 0.8 && f.body.grounded && !f.out && !f.safe && !f.hidden && f.body.pos.y - B.pos.y < 6; if (ok && f.state === 'grab') { this.stun(f, 0.5, B.yaw, 26); this.stun(c, 0.5, B.yaw + Math.PI, 26); this.emit('clash', c, f); } else if (ok) { this.drop(f); f.to('held'); c.t = 0; c.stage = 'hold'; f.body.seize?.(); this.emit('grabbed', c, f); } } else if (c.t > THROW.wind + THROW.rec) c.to('idle');
    } else if (c.state === 'finish') {
      const p = FINISHERS[c.fin]; fwd(0); c.faceRate = c.t < 0.6 ? 4 : 0; while (c.beat < p.beats.length && c.t >= p.beats[c.beat][0]) { const [t, what] = p.beats[c.beat++]; this.emit('beat', c, f, what, c.beat - 1); if (t >= p.kill && !this.over) this.hurt(c, f, f.hp + 1, 'finish'); } if (c.t >= p.end) c.to('idle');
    } else if (c.state === 'finished') { fwd(0); c.faceRate = f.t < 0.6 ? 4 : 0;
    } else if (c.state === 'dazed') { fwd(0); if (c.t > c.dur) { c.to('idle'); c.safe = 0.5; c.poise = c.maxPoise; c.energy = Math.min(c.maxEnergy, c.energy + 30); this.emit('rallied', c); }
    } else if (c.state === 'pry') { fwd(0); c.faceRate = c.landed ? 0 : 1; if (!c.landed && c.t >= PRY.rip) { c.landed = true; c.prop = this.world.rip?.(B) || null; if (!c.prop) { c.to('idle'); return; } this.emit('ripped', c, c.prop); } if (c.t > PRY.end) c.to('idle');
    } else if (c.state === 'power') runPower(this, c, dt, fwd);
    else if (c.state === 'held') { if (!(f.state === 'grab' || (f.state === 'power' && f.stage === 'hold'))) { B.release?.(); this.launch(c, 6, 4, B.yaw + Math.PI, true); } }
    else if (c.state === 'stun') { if (c.t > c.dur) c.to('idle'); }
    else if (c.state === 'pulled') { const y = this.bearing(c), g = this.gap(c); if (g < 9 || c.t > 1.0 / c.drag) { c.to('stun', 0.62); c.root = { x: 0, z: 0 }; } else { const v = Math.min(130, 50 + c.t * 200) * c.drag; c.root = { x: Math.sin(y) * v, z: Math.cos(y) * v }; } }
    else if (c.state === 'thrown') {
      if ((B.wall > 14 || B.smashed > 0) && !c.walled) { c.walled = true; this.hurt(f, c, 34, null); this.emit('wall', c); }
      if (B.grounded && c.t > 0.08) { if (c.throwDmg) { this.hurt(f, c, c.throwDmg, null); c.throwDmg = 0; } this.emit('slam', c); if (c.state !== 'ko') c.to(c.hp > 0 ? 'down' : 'ko', 0.85); c.root = { x: 0, z: 0 }; }
    } else if (c.state === 'down') { if (c.t > c.dur) c.to('rise', 1.05); } else if (c.state === 'rise') { if (c.t > c.dur) { c.to('idle'); this.footing(c); } }
  }
  /** Back on its feet: briefly untouchable, and planted firmly enough that nothing but a throw floors it again for a while. */
  footing(c) { c.safe = 0.8; c.steady = FOOTING; c.poise = c.maxPoise; c.stunHits = 0; }

  faces(a, b) { return Math.abs(wrapAngle(Math.atan2(b.body.pos.x - a.body.pos.x, b.body.pos.z - a.body.pos.z) - a.body.yaw)) < 1.25; }
  contact(c, s) {
    if (s.taunt) { this.emit('taunt', c, s); return false; } const f = c.foe, dy = f.body.pos.y - c.body.pos.y; this.emit('contact', c, s); if (s.shock) this.emit('shock', c, s);
    if (this.gap(c) > s.reach * (c.tune.reach || 1) * (c.body.k > 1.3 ? 1.25 : 1) || this.offAngle(c) > s.arc || f.out || f.hidden || dy > (s.low ? 6 : 34) || dy < -34) { this.emit('whiff', c, s); return false; }
    if (f.safe > 0 || f.body.dashing) { this.emit('dodge', c, f); return false; }
    if (f.decoys > 0) { f.decoys--; this.emit('decoy', f); return false; }
    const y = this.bearing(c);
    if (f.blocking && this.faces(f, c)) {
      if (f.blockT < PARRY) { f.energy = Math.min(f.maxEnergy, f.energy + 14); f.guard = Math.min(100, f.guard + 20); this.stun(c, 1.05, y + Math.PI, 22); this.emit('parry', c, f, s); return false; }
      f.guard -= s.poise * 0.95; this.hurt(c, f, s.dmg * c.tune.damage * 0.16, null); f.body.shove(Math.sin(y) * s.push * 0.8, Math.cos(y) * s.push * 0.8); this.emit('block', c, f, s); if (f.guard <= 0 && f.state !== 'ko') { f.guard = 45; this.stun(f, 1.35, y, 20); this.emit('break', c, f); } return true;
    }
    const counter = f.state === 'strike' && f.t < f.cur.wind, dmg = s.dmg * c.tune.damage * c.mod('dmg') * (s.limb === 'H' && (c.lost('horns') || c.lost('neckL')) ? 0.75 : 1) * (counter ? 1.25 : 1) * Math.max(0.55, 1 - f.stunHits * 0.07);
    f.poise -= s.poise; f.poiseT = 1.6; c.energy = Math.min(c.maxEnergy, c.energy + dmg * 0.09); c.combo++; c.comboT = 0;
    this.emit('hit', c, f, s, dmg, counter); this.wound(f, dmg, { aim: s.aim, limb: s.limb, strong: s.dmg >= 40 || f.poise <= 0, yaw: y }); this.hurt(c, f, dmg, 'strike'); if (f.state === 'ko') return true; if (c.buffs.magma > 0) f.ail.burn = 3; const th = f.mod('thorns'); if (th > 1) { this.hurt(f, c, th, null); this.emit('thorns', f, c); if (c.state === 'ko') return true; }
    // Armoured wind-ups shrug off light work until poise runs out. That is what makes heavies heavy.
    const braced = f.poise > 0 && ((f.state === 'strike' && f.cur.armor && f.t < f.cur.wind + f.cur.hit) || (f.kaiju && f.state === 'power') || f.mod('armor') > 1); if (braced) return true;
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
    if (f.hidden || f.state === 'ko' || f.state === 'held' || STAGED.has(f.state)) return; if (this.time - f.buriedT > 4) f.buried = 0; f.buriedT = this.time; const room = RUBBLE.cap - f.buried, dmg = Math.min(room, n * RUBBLE.cell * (f.out ? 0.4 : 1)); if (dmg <= 0) return; f.buried += dmg; this.hurt(f.foe, f, dmg, 'rubble');
    if (f.state !== 'ko' && f.buried > RUBBLE.floor && !f.out && !f.safe) this.launch(f, 8, 5, f.body.yaw + Math.PI);
  }
  stun(f, dur, yaw, push, soft = false, turn = 0) { if (f.state === 'ko' || STAGED.has(f.state)) return; if (f.hidden) return; this.drop(f); if (!(soft && f.state === 'stun' && f.dur - f.t > dur)) f.to('stun', dur); f.blocking = false; if (!soft) { f.stunHits++; f.stunT = 0; f.reel = 1; f.reelSide = turn; } else f.reel = Math.max(f.reel, 0.5); f.reelYaw = yaw; f.body.shove(Math.sin(yaw) * push, Math.cos(yaw) * push); }
  launch(f, push, up, yaw, force = false) { if (STAGED.has(f.state)) return; if (f.steady > 0 && !force && f.body.grounded && !f.out) { this.stun(f, 0.42, yaw, Math.min(48, push * 1.2)); return; } this.drop(f); f.body.smashed = 0; f.to('thrown'); f.blocking = false; f.walled = false; f.throwDmg = 0; f.reelYaw = yaw; f.reel = 1; f.fallDir = Math.cos(wrapAngle(yaw - f.body.yaw)) > 0 ? 1 : -1; f.body.fling(Math.sin(yaw) * push, up * (f.kaiju ? 0.8 : 1), Math.cos(yaw) * push); }
  hurt(c, f, dmg, kind) {
    if (f.hp <= 0 || f.state === 'ko' || this.over || (STAGED.has(f.state) && kind !== 'finish')) return; if (kind !== 'finish') dmg *= f.mod('take') * (f.ail.soft > 0 ? 1.18 : 1);
    // The first time a solid blow takes someone this low they hang on by a thread, reeling, wide open.
    if (!f.spent && (kind === 'strike' || kind === 'power') && f.hp - dmg <= f.maxHp * FINISH.at) { f.spent = f.reeling = true; dmg = Math.min(dmg, Math.max(0, f.hp - f.maxHp * FINISH.floor)); }
    f.hp = Math.max(0, f.hp - dmg); c.dealt += dmg; c.comboDmg += dmg; c.best = Math.max(c.best, c.combo); this.emit('damage', c, f, dmg, kind);
    if (f.hp <= 0) { this.over = true; this.winner = c; this.drop(f); if (f.state === 'held') f.body.release?.(); f.hidden = false; f.to('ko'); f.fallDir = Math.cos(wrapAngle(this.bearing(c) - f.body.yaw)) > 0 ? 1 : -1; this.emit('ko', c, f); }
  }
  /** Bodies are solid to each other. */
  separate() {
    const { a, b } = this; if (a.hidden || b.hidden || STAGED.has(a.state) || STAGED.has(b.state) || a.state === 'held' || b.state === 'held' || Math.abs(a.body.pos.y - b.body.pos.y) > 48 || a.state === 'ko' || b.state === 'ko') return;
    const g = this.gap(a); if (g >= 0) return; const y = this.bearing(a), wa = b.data.mass / (a.data.mass + b.data.mass), sx = Math.sin(y), sz = Math.cos(y); a.body.pos.x += sx * g * wa; a.body.pos.z += sz * g * wa; b.body.pos.x -= sx * g * (1 - wa); b.body.pos.z -= sz * g * (1 - wa);
  }
}
