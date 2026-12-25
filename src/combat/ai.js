// Opponent brain. Emits the same command object a player does, so it plays by the same rules.
import { clamp } from '../core/math.js';
import { POWERS } from '../data/powers.js';
import { styleOf } from '../data/styles.js';
import { finishersFor } from '../data/finishers.js';
export const SKILL = {
  easy: { label: 'Recruit', think: 0.8, block: 0.18, parry: 0.02, string: 0.35, power: 0.45, dodge: 0.1, finish: 0.35 },
  normal: { label: 'Veteran', think: 0.42, block: 0.42, parry: 0.1, string: 0.65, power: 0.8, dodge: 0.28, finish: 0.65 },
  hard: { label: 'Ace', think: 0.2, block: 0.66, parry: 0.26, string: 0.92, power: 1, dodge: 0.5, finish: 0.95 },
};
const down0 = (f) => f.out || f.hidden;
export class Brain {
  constructor(me, fight, skill = 'normal', rand = Math.random, nav = null) { this.me = me; this.fight = fight; this.k = SKILL[skill] || SKILL.normal; this.r = rand; this.nav = nav; this.style = styleOf(me.data); this.wait = 1; this.queue = []; this.guard = 0; this.circle = 1; this.circleT = 0; this.reacted = false; this.seenT = 0; }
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
    if (this.room && gap > this.room - 14 && this.wait > 0.12) this.wait = 0.12;
    if (this.wait <= 0 && !down) {
      this.wait = k.think * (0.6 + this.r()) + (this.r() < 0.3 ? 0.5 : 0);
      if (this.r() < k.power * (this.room ? 1.1 : gap > 30 ? 0.8 : 0.4) && fight.offAngle(me) < 0.4) {
        const list = me.powers.map((id) => [id, POWERS[id]]).filter(([id, p]) => me.energy > p.cost && !(me.cool[id] > 0) && gap >= p.use[0] && gap <= p.use[1] && !(p.arm && me.armless) && !(me.buffs[id] > 0) && !(this.room && p.use[0] < 20 && gap > 18) && !(p.heal && me.hp > me.maxHp * 0.8));
        let w = this.r() * list.reduce((s, [, p]) => s + p.use[2], 1); for (const [id, p] of list) if ((w -= p.use[2]) <= 0) { out.power = id; this.room = 0; return out; }
      }
      if (me.hands && !me.lost('armL') && !me.lost('armR') && gap > 42 && fight.world.nearestWall && this.r() < k.power * 0.6) { const w = fight.world.nearestWall(me.body.pos); if (w) { this.hunt = { ...w, t: 4.5 }; return out; } }
      if (gap < 14 && me.hands && !me.armless && this.r() < (foe.blocking ? 0.4 : 0.1)) { out.grab = true; return out; }
      const list = this.style.filter((o) => gap < o[0]); if (list.length && fight.offAngle(me) < 0.9) { let w = list.reduce((s, o) => s + o[1], 0) * this.r(), pick = list[0]; for (const o of list) if ((w -= o[1]) <= 0) { pick = o; break; } const str = pick[2]; out.strike = str[0]; this.queue = str.slice(1).filter(() => this.r() < k.string); return out; }
    }
    // Footwork: close in, circle at the edge of range, back off from someone getting up.
    // With something long-ranged ready, it is worth making room to use it.
    if (down && !this.wasDown) this.rangeT = Math.min(this.rangeT ?? 2, 0); this.wasDown = down;
    if ((this.rangeT = (this.rangeT ?? 0) - dt) < 0) { const far = me.powers.map((id) => POWERS[id]).filter((p, i) => p.use[0] >= 20 && me.energy > p.cost * 0.8 && !(me.cool[me.powers[i]] > 0.6)); this.room = far.length && this.r() < (down || gap > 50 ? 0.85 : 0.4) ? far[Math.floor(this.r() * far.length)].use[0] + 12 : 0; this.rangeT = this.room ? 3.4 : 1.6 + this.r() * 2; }
    const ideal = down ? 34 : Math.max(15, this.room || 0); if (gap > ideal + 7) { step(yaw, 1); out.run = gap > 70; } else if (gap < ideal - 9) { step(yaw + Math.PI, this.room ? 1 : 0.6); if (this.room && down) out.run = out.free = true; if (this.room && gap < 16 && this.r() < dt * 2.5) out.dash = true; } else step(yaw + this.circle * Math.PI / 2, 0.55); return out;
  }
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
