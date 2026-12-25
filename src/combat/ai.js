// Opponent brain. Emits the same command object a player does, so it plays by the same rules.
import { clamp } from '../core/math.js';
import { POWERS } from '../data/powers.js';
import { STRIKES } from '../data/moves.js';
import { styleOf, temperOf, MOODS } from '../data/styles.js';
import { finishersFor } from '../data/finishers.js';
export const SKILL = {
  easy: { label: 'Recruit', think: 0.8, block: 0.18, parry: 0.02, string: 0.35, power: 0.45, dodge: 0.1, finish: 0.35 },
  normal: { label: 'Veteran', think: 0.42, block: 0.42, parry: 0.1, string: 0.65, power: 0.8, dodge: 0.28, finish: 0.65 },
  hard: { label: 'Ace', think: 0.2, block: 0.66, parry: 0.26, string: 0.92, power: 1, dodge: 0.5, finish: 0.95 },
};
const down0 = (f) => f.out || f.hidden;
export class Brain {
  constructor(me, fight, skill = 'normal', rand = Math.random, nav = null) { this.me = me; this.fight = fight; this.k = SKILL[skill] || SKILL.normal; this.r = rand; this.nav = nav; this.style = styleOf(me.data); this.temper = temperOf(me.data); this.mood = 'stalk'; this.moodT = 0.4 + rand() * 1.6; this.log = []; this.fallT = 9; this.taunted = false; this.wait = 1; this.queue = []; this.guard = 0; this.circle = 1; this.circleT = 0; this.reacted = false; this.seenT = 0; }
  update(dt) {
    const { me, fight, k } = this, foe = me.foe, out = { mx: 0, mz: 0 }, gap = fight.gap(me), yaw = fight.bearing(me); this.wait -= dt; this.guard -= dt; this.circleT -= dt; if (this.circleT < 0) { this.circleT = 1.2 + this.r() * 2.2; this.circle = this.r() < 0.5 ? -1 : 1; }
    // React once to each incoming blow, late enough that feints and quick jabs still get through.
    if (foe.state !== 'strike' || foe.t < this.seenT) this.reacted = false; this.seenT = foe.t;
    if (foe.state === 'strike' && !this.reacted && foe.t > 0.12 + k.think * 0.3) {
      this.reacted = true; const t = foe.cur.wind + foe.cur.hit - foe.t, x = this.r();
      if (!me.busy && gap < 34 && t > 0) { if (x < k.parry) { this.guard = t + 0.15; this.delay = Math.max(0, t - 0.12); } else if (x < k.block) { this.guard = t + 0.35; this.delay = 0; } else if (x < k.block + k.dodge * 0.4) out.dash = true; }
    }
    // An opponent on its last legs: walk in and end it.
    if (foe.state !== 'dazed') this.mercy = null; else { this.mercy ??= this.r() < k.finish ? 0.35 + k.think : -1; if (this.mercy > 0 && !me.busy && !me.prop) { this.mercy = Math.max(0.001, this.mercy - dt); out.mx = Math.sin(yaw); out.mz = Math.cos(yaw); out.run = gap > 45; if (gap < 14) out.mx = out.mz = 0; if (this.mercy <= 0.001 && fight.canFinish(me)) { const l = finishersFor(me, foe); out.finish = l[Math.floor(this.r() * l.length)]; } return out; } }
    if (foe.state === 'power' && ['beam', 'cone', 'charge', 'dive'].includes(POWERS[foe.power]?.type) && foe.stage !== 'end' && !me.busy && this.r() < dt * 3 * k.dodge) { out.dash = true; out.mx = Math.cos(yaw) * this.circle; out.mz = -Math.sin(yaw) * this.circle; return out; }
    if (fight.waves.some((w) => w.c === foe) && this.r() < dt * 6 * k.dodge) out.jump = true; if (foe.hidden && foe.stage === 'tell' && this.r() < dt * 9 * k.dodge) out.dash = true;
    // Get out of anything about to go off underfoot, and swat at nothing while it cannot see.
    const zone = fight.zones.find((z) => z.c === foe && Math.hypot(z.x - me.body.pos.x, z.z - me.body.pos.z) < z.r + 8); if (zone && !me.busy && this.r() < k.dodge + 0.4) { const a = Math.atan2(me.body.pos.x - zone.x, me.body.pos.z - zone.z); out.mx = Math.sin(a); out.mz = Math.cos(a); out.run = out.free = true; if (zone.p.delay && this.r() < dt * 5 * k.dodge) out.dash = true; return out; }
    if (fight.shots.some((s) => s.c === foe && !s.seen && Math.hypot(s.x - me.body.pos.x, s.z - me.body.pos.z) < 55 && (s.seen = true)) && !me.busy) { const x = this.r(); if (x < k.block * 0.8) { this.guard = 0.5; this.delay = 0; } else if (x < k.block * 0.8 + k.dodge * 0.5) { out.dash = true; out.mx = Math.cos(yaw) * this.circle; out.mz = -Math.sin(yaw) * this.circle; return out; } }
    if ((me.ail.blind > 0 || foe.mod('hide') > 1) && !me.busy) { if (this.wait > 0 || this.r() < 0.97) { const a = yaw + Math.sin(fight.time * 1.3) * 1.6; out.mx = Math.sin(a) * 0.5; out.mz = Math.cos(a) * 0.5; out.block = gap < 30 && this.r() < k.block; return out; } }
    if (this.guard > 0) { this.delay = (this.delay || 0) - dt; out.block = this.delay <= 0; this.queue = []; if (out.dash) out.block = false; return out; }
    if (this.queue.length && me.state === 'strike') { if (me.t > me.cur.wind + me.cur.hit + 0.05 && this.queue[0]) { out.strike = this.queue[0]; } }
    if (this.queue.length && me.state === 'strike' && me.cur.id === this.queue[0] && me.t < 0.1) this.queue.shift();
    if (me.state !== 'strike') this.queue = this.queue.length && me.busy ? [] : this.queue;
    const step = (y, v) => { out.mx = Math.sin(y) * v; out.mz = Math.cos(y) * v; }, clear = fight.sees(me);
    // Something heavy overhead: get into range and use it.
    if (me.prop) { if (me.busy) return out; step(yaw, gap > 26 ? 0.8 : 0); if (this.wait <= 0 && !down0(foe)) { this.wait = 0.5; if (fight.offAngle(me) < 0.4) { if (gap < 32) out.strike = 'building smash'; else if (clear && gap < 170) out.strike = 'building hurl'; } } return out; }
    // Machines with hands go looking for something big to throw.
    if (this.hunt && ((this.hunt.t -= dt) < 0 || gap < 30 || me.busy)) this.hunt = null;
    if (this.hunt) { const p = me.body.pos; out.free = true; step(Math.atan2(this.hunt.x - p.x, this.hunt.z - p.z), 1); if (fight.world.canRip(me.body)) { out.grab = true; this.hunt = null; } return out; }
    // Sometimes the quick way is through the building.
    if ((this.bargeT = (this.bargeT || 0) - dt) < 0) { this.bargeT = 2.2; this.barging = !clear && this.r() < (me.kaiju ? 0.6 : 0.3); }
    if (!clear && this.barging && !me.busy) { step(yaw, 1); out.run = out.barge = true; return out; }
    if (!clear && this.nav) { const d = this.nav.dir(me.body.pos, foe.body.pos); if (d) { out.mx = d.x; out.mz = d.z; } else step(yaw, 1); out.free = true; out.run = gap > 60; return out; }
    if (me.busy || foe.state === 'ko') return out; const down = foe.out;
    // ---- what it is up to right now
    this.moodT -= dt; this.fallT += dt; if (foe.state === 'thrown' && !this.wasDown) this.fallT = 0; if (down && !this.wasDown) this.shift(gap, 'down'); this.wasDown = down; const hurt = me.stunHits >= 2; if (hurt && !this.wasHurt) this.shift(gap, 'hurt'); this.wasHurt = hurt; if (this.moodT < 0) this.shift(gap); const mood = this.mood, calm = down || foe.steady > 2.6;
    if (mood === 'rest') { if (!this.taunted && gap > 26) { this.taunted = true; out.strike = me.kaiju ? 'roar' : 'fist bump'; return out; } if (gap < 20) this.moodT = 0; }
    // A big miss right in front of it is an invitation.
    const missed = foe.state === 'strike' && foe.t > foe.cur.wind + foe.cur.hit + 0.08 && foe.cur.total - foe.t > 0.3; if (missed && gap < 26 && mood === 'bait' && this.r() < dt * 14 * k.string) this.wait = 0;
    if (this.wait <= 0 && !down) {
      const pace = { press: 1, rush: 0.5, flank: 0.6, bait: 1.5, zone: 1.4, stalk: 1.7, rest: 2, retreat: 1.6 }[mood]; this.wait = (0.3 + k.think * (0.7 + this.r() * 1.3)) * pace * (calm ? 1.5 : 1);
      if (this.r() < k.power * { press: 0.3, rush: 0.2, flank: 0.2, bait: 0.35, zone: 0.95, stalk: 0.5, rest: 0.3, retreat: 0.5 }[mood] && fight.offAngle(me) < 0.4) {
        const list = me.powers.map((id) => [id, POWERS[id]]).filter(([id, p]) => me.energy > p.cost && !(me.cool[id] > 0) && gap >= p.use[0] && gap <= p.use[1] && !(p.arm && me.armless) && !(me.buffs[id] > 0) && !(p.heal && me.hp > me.maxHp * 0.8)), wt = ([id, p]) => p.use[2] * this.fresh(id);
        let w = this.r() * list.reduce((n, o) => n + wt(o), 0.4); for (const o of list) if ((w -= wt(o)) <= 0) { out.power = o[0]; this.note(o[0]); return out; }
      }
      if (me.hands && !me.lost('armL') && !me.lost('armR') && gap > 42 && (mood === 'zone' || mood === 'stalk') && fight.world.nearestWall && this.r() < k.power * 0.45) { const w = fight.world.nearestWall(me.body.pos); if (w) { this.hunt = { ...w, t: 4.5 }; return out; } }
      if (gap < 14 && me.hands && !me.armless && this.r() < (foe.blocking ? 0.4 : 0.08) * this.fresh('grab')) { out.grab = true; this.note('grab'); return out; }
      // Holding back means holding back: only the committed moods throw themselves across open ground.
      const eager = mood === 'press' || mood === 'rush' || mood === 'flank', list = this.style.filter((o) => gap < o[0] && gap >= (o[3] || 0)); if (list.length && fight.offAngle(me) < 0.9 && (gap < 24 || eager || this.r() < 0.35)) {
        const wt = (o) => { const s = STRIKES[o[2][0]], big = s.launch >= 9 || s.lunge > 36; return o[1] * this.fresh(o[2][0]) * (big && this.fallT < 7 ? 0.25 : 1); }; let w = this.r() * (list.reduce((n, o) => n + wt(o), 0) + (gap > 24 ? 1.6 : 0)); for (const o of list) if ((w -= wt(o)) <= 0) { out.strike = o[2][0]; this.note(o[2][0]); this.queue = o[2].slice(1).filter(() => this.r() < k.string); if ((mood === 'rush' || mood === 'flank') && this.moodT > 0.9) this.moodT = 0.9; return out; }
      }
    }
    // ---- footwork
    const side = yaw + this.circle * Math.PI / 2, away = yaw + Math.PI, hold = (ideal, v, slack = 7) => { if (gap > ideal + slack) { step(yaw + this.circle * 0.25, v); out.run = gap > ideal + 60; } else if (gap < ideal - slack) step(away - this.circle * 0.5, v * 0.85); else step(side, v * 0.7); };
    if (mood === 'press') { if (down) hold(26, 0.6); else if (gap > 16) { step(yaw, 1); out.run = gap > 60; } else if (gap < 6) step(away, 0.5); else step(side, 0.45); }
    else if (mood === 'stalk') hold(44, 0.65); else if (mood === 'zone') { hold(80, 0.9, 12); if (gap < 40 && !me.busy) { step(away - this.circle * 0.4, 1); out.run = out.free = true; } }
    else if (mood === 'bait') { const in01 = Math.sin(fight.time * 2.1 + this.circle) > 0; hold(in01 ? 21 : 34, 0.95, 4); out.block = gap < 30 && !in01 && this.r() < k.block * 1.4; }
    else if (mood === 'rush') { step(yaw, 1); out.run = gap > 24; if (gap < 14) step(side, 0.5); }
    else if (mood === 'flank') { const turn = gap > 20 ? 1.05 : 0.7; if (gap < 14) step(side, 0.8); else { step(yaw + this.circle * turn, 1); out.run = out.free = gap > 26; } }
    else if (mood === 'retreat') { if (gap < 62) { step(away + this.circle * 0.35, 1); out.run = out.free = gap > 20; if (gap < 22 && this.r() < dt * 3) out.dash = true; } else this.moodT = Math.min(this.moodT, 0.2); }
    return out;
  }
  /** Picks the next mood. Never the same one twice running, and it reads the situation: someone on the floor, taking a beating, far away, nearly dead. */
  shift(gap, why = '') {
    const { me } = this, foe = me.foe, w = { ...this.temper }; delete w[this.mood]; if (gap > 90) { w.zone *= 1.6; w.rest *= 1.4; delete w.bait; delete w.retreat; } if (gap < 24) delete w.rest;
    if (why === 'down') { w.press = (w.press || 0) * 0.35; w.rush = (w.rush || 0) * 0.2; w.rest = (w.rest || 0) * 2.5 + 0.5; w.stalk = (w.stalk || 0) * 1.8; w.retreat = (w.retreat || 0) * 1.6; } if (why === 'hurt') { w.retreat = (w.retreat || 0) * 3 + 1; w.bait = (w.bait || 0) * 1.6; delete w.rest; } if (me.hp < me.maxHp * 0.3) { w.press = (w.press || 0) * 1.6; w.rush = (w.rush || 0) * 1.4; delete w.rest; } if (!me.powers.some((id) => me.energy > POWERS[id].cost && !(me.cool[id] > 0.8))) w.zone = (w.zone || 0) * 0.25;
    if (foe.hp < foe.maxHp * 0.3 && w.press) w.press *= 1.5; let n = this.r() * Object.values(w).reduce((a, b) => a + (b || 0), 0); for (const m in w) if (w[m] > 0 && (n -= w[m]) <= 0) { this.mood = m; break; } const [a, b] = MOODS[this.mood]; this.moodT = a + this.r() * (b - a); this.taunted = false; if (this.r() < 0.5) this.circle *= -1; this.wait = Math.max(this.wait, why === 'down' ? 0.5 : 0);
  }
  /** Remembers the last few things it did, and how stale each would be now. */
  note(id) { this.log.unshift(id); this.log.length = Math.min(this.log.length, 5); }
  fresh(id) { const i = this.log.indexOf(id); return i < 0 ? 1 : [0.03, 0.25, 0.45, 0.65, 0.8][i]; }
}

/** Shortest walkable way through the streets, as a flow field spreading out from the target. */
export class Nav {
  constructor(solids, edge, cell = 14, radius = 15) {
    this.cell = cell; this.n = Math.ceil(edge * 2 / cell); this.edge = edge; this.open = new Uint8Array(this.n * this.n); for (let i = 0; i < this.open.length; i++) { const p = this.at(i); this.open[i] = solids.free(p.x, p.z, radius) ? 1 : 0; } this.solids = solids; this.radius = radius; this.field = new Int16Array(this.open.length); this.goal = -1;
  }
  /** Streets change shape as buildings come down. */
  refresh() { for (let i = 0; i < this.open.length; i++) { const p = this.at(i); let hurt = false; for (const b of this.solids.near(p.x, p.z, this.radius)) hurt ||= b.broken; if (hurt || !this.open[i]) this.open[i] = this.solids.free(p.x, p.z, this.radius) ? 1 : 0; } this.goal = -1; }
  at(i) { return { x: (i % this.n + 0.5) * this.cell - this.edge, z: (Math.floor(i / this.n) + 0.5) * this.cell - this.edge }; }
  index(x, z) { const f = (v) => clamp(Math.floor((v + this.edge) / this.cell), 0, this.n - 1); return f(z) * this.n + f(x); }
  dir(from, to) {
    const g = this.index(to.x, to.z), n = this.n; if (g !== this.goal) { this.goal = g; this.field.fill(-1); const q = [g]; this.field[g] = 0; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % n; for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && this.field[j] < 0 && (this.open[j] || this.field[i] < 3)) { this.field[j] = this.field[i] + 1; q.push(j); } } }
    const i = this.index(from.x, from.z), x = i % n, z = Math.floor(i / n); let best = null, low = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if ((!a && !b) || x + a < 0 || x + a >= n || z + b < 0 || z + b >= n) continue; const j = i + a + b * n, v = this.field[j]; if (v < 0 || (a && b && (!this.open[i + a] || !this.open[i + b * n]))) continue; const c = v + (a && b ? 0.4 : 0); if (c < low) { low = c; best = j; } }
    if (best === null) return null; const p = this.at(best), d = Math.hypot(p.x - from.x, p.z - from.z) || 1; return { x: (p.x - from.x) / d, z: (p.z - from.z) / d };
  }
}
