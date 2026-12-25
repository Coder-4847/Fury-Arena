// Training: watches the fight for each lesson and keeps the sparring partner polite.
import { LESSONS, sayOf } from '../data/modes.js';
export class Coach {
  constructor(duel, touch) { this.duel = duel; this.touch = touch; this.i = 0; this.pause = 0; this.home = null; this.jab = 1.5; this.show(); }
  get lesson() { return LESSONS[this.i]; }
  show() { const l = this.lesson; this.duel.ui.lesson(l ? { n: this.i + 1, of: LESSONS.length, say: sayOf(l, this.duel.player.data), key: this.touch ? l.touch : l.key, pad: l.pad } : null); }
  hear(name, info) { if (this.pause > 0 || !this.lesson || !this.duel.fight.live || !this.lesson.ok(name, info)) return; this.pause = this.lesson.last ? 9 : 1; this.duel.ui.lesson({ done: true }); this.duel.sound.ui(); }
  /** The partner's brain: stay close, and only swing when the lesson is about blocking. */
  update(dt) {
    const D = this.duel, { A, B, fight } = D, out = { mx: 0, mz: 0 }; if (fight.over || A.state === 'finish') return out; this.home ||= { x: A.body.pos.x, z: A.body.pos.z }; this.far = Math.max(this.far || 0, Math.hypot(A.body.pos.x - this.home.x, A.body.pos.z - this.home.z)); this.hear('walk', { far: this.far }); if (A.body.dashT > 0) this.hear('dash', {});
    if (this.pause > 0 && (this.pause -= dt) <= 0) { this.i++; this.home = null; this.far = 0; this.show(); }
    for (const c of [A, B]) { c.hp = Math.max(c.hp, c.maxHp * 0.4); if (c.stunT > 1.6) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.25 * dt); } const l = this.lesson; if (!l) return out; if (l.full) { A.energy = A.maxEnergy; for (const k in A.cool) A.cool[k] = 0; }
    if (l.last) { B.hp = B.maxHp * 0.12; B.spent = true; D.paint(B); if (!B.busy && B.body.grounded) { B.to('dazed', 1e4); fight.emit('dazed', B); } return out; }
    const gap = fight.gap(B), y = fight.bearing(B), want = l.hits ? 9 : 45; if (gap > want && !B.busy) { out.mx = Math.sin(y) * 0.8; out.mz = Math.cos(y) * 0.8; } if (l.hits && gap < 16 && !B.busy && (this.jab -= dt) < 0) { this.jab = 1.7; out.strike = 'cross'; } return out;
  }
}
