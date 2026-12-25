// The soundtrack: war drums, a low string pulse and brass, written as patterns and played by oscillators. It thickens as a fight gets desperate.
const BPM = 96, STEP = 60 / BPM / 4, N = (m) => 440 * 2 ** ((m - 69) / 12), ROOTS = [38, 38, 41, 36, 34, 34, 36, 37], MINOR = [0, 7, 12, 15];
export class Score {
  constructor() { this.bus = null; this.level = 0; this.want = 0; this.step = 0; this.at = 0; this.volume = 0.5; this.mood = 'off'; }
  open(ctx, out, noise, verb) { this.c = ctx; this.noise = noise; this.bus = ctx.createGain(); this.bus.gain.value = this.volume; this.bus.connect(out); const w = ctx.createGain(); w.gain.value = 0.3; this.bus.connect(w).connect(verb); this.at = ctx.currentTime + 0.1; }
  setVolume(v) { this.volume = v; if (this.bus) this.bus.gain.setTargetAtTime(v, this.c.currentTime, 0.1); }
  /** mood: title, fight, end or off. heat 0..1 is how desperate things are. */
  set(mood, heat = 0) { this.mood = mood; this.want = mood === 'fight' ? 0.35 + heat * 0.65 : mood === 'title' ? 0.12 : 0; }
  /** Schedules a little ahead of the clock. Call every frame. */
  tick() {
    if (!this.bus || this.c.state !== 'running' || this.volume <= 0) return; const now = this.c.currentTime; if (this.at < now - 0.3) this.at = now + 0.05; while (this.at < now + 0.18) { this.level += (this.want - this.level) * 0.06; if (this.mood !== 'off') this.play(this.step, this.at, this.level); this.step = (this.step + 1) % 128; this.at += STEP; }
  }
  play(i, t, k) {
    const s = i % 16, bar = Math.floor(i / 16), root = ROOTS[bar]; if (s === 0) this.pad(root, t, STEP * 17, 0.05 + 0.05 * k, k);
    if (k < 0.2) { if (i % 64 === 0) this.drum(t, 58, 0.35); if (i % 32 === 24) this.string(root + 24 + MINOR[(bar * 3) % 4], t, STEP * 7, 0.05, 900); return; }
    if ([0, 6, 10].includes(s)) this.drum(t, s ? 62 : 54, s ? 0.55 : 0.85); if (k > 0.5 && [3, 12, 13, 14].includes(s)) this.drum(t, 92 + s * 2, 0.32); if (k > 0.75 && s % 2 === 0) this.hat(t, 0.05); if (s === 4 || s === 12) this.hat(t, 0.13, 0.12);
    if (s % 2 === 0 || k > 0.65) this.string(root + (s % 8 === 6 ? 12 : s % 8 === 3 ? 7 : 0), t, STEP * 0.85, 0.1 + 0.05 * k, 380 + 900 * k);
    if (k > 0.45 && (s === 0 && bar % 2 === 0 || s === 10 && bar % 4 === 3)) for (const n of [0, 7, 12, 15]) this.brass(root + 12 + n, t, STEP * (s ? 5 : 9), 0.045 + 0.03 * k); if (k > 0.8 && s % 4 === 2) this.string(root + 24 + MINOR[(i >> 2) % 4], t, STEP * 1.6, 0.05, 2400);
  }
  env(t, a, d, v) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(this.bus); return g; }
  osc(type, f, t, d, to, detune = 0) { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; o.connect(to); o.start(t); o.stop(t + d + 0.05); return o; }
  low(f, q, to) { const l = this.c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; l.Q.value = q; l.connect(to); return l; }
  drum(t, f, v) { const o = this.osc('sine', f * 2.1, t, 0.5, this.env(t, 0.003, 0.5, v)); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.16); this.hit(t, 0.07, v * 0.35, 'lowpass', 900); }
  hat(t, v, d = 0.05) { this.hit(t, d, v, 'highpass', 5200); }
  hit(t, d, v, type, f) { const s = this.c.createBufferSource(), q = this.c.createBiquadFilter(); s.buffer = this.noise; q.type = type; q.frequency.value = f; s.connect(q).connect(this.env(t, 0.002, d, v)); s.start(t, (t * 7.3) % 2); s.stop(t + d + 0.05); }
  string(n, t, d, v, cut) { const l = this.low(cut, 3, this.env(t, 0.012, d, v)); for (const x of [-6, 6]) this.osc('sawtooth', N(n), t, d, l, x); }
  brass(n, t, d, v) { const l = this.low(300, 1.2, this.env(t, 0.07, d, v)); l.frequency.setValueAtTime(260, t); l.frequency.linearRampToValueAtTime(1700, t + 0.16); l.frequency.exponentialRampToValueAtTime(420, t + d); for (const x of [-9, 0, 8]) this.osc('sawtooth', N(n), t, d, l, x); }
  pad(n, t, d, v, k) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d); g.connect(this.bus); const l = this.low(260 + k * 500, 0.7, g); for (const [o, x] of [[0, -8], [0, 7], [7, 3], [12, -4]]) this.osc('sawtooth', N(n + o), t, d, l, x); }
}
