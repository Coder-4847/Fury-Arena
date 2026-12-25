// All sound is synthesised. Nothing plays until start() runs inside a click.
import { Score } from './score.js';
export class Sound {
  constructor() { this.score = new Score(); this.ctx = null; this.volume = 0.7; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createGain(); this.out.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
    this.out.connect(comp).connect(c.destination);
    // Long city echo: impacts at this scale should roll away between buildings.
    const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.35; this.verb.connect(wet).connect(this.out);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = n.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.rain = this.loop('bandpass', 3400, 0.5); this.wind = this.loop('lowpass', 260, 0.8);
    this.jet = this.loop('lowpass', 900, 0.7); this.servo = this.loop('bandpass', 420, 9);
    this.wind.gain.gain.value = 0.09;
    // Reactor hum: two detuned saws, barely there.
    this.hum = c.createGain(); this.hum.gain.value = 0.035; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 150;
    for (const hz of [41, 41.6, 82.3]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.connect(f); o.start(); }
    f.connect(this.hum).connect(this.out); this.score.open(c, this.out, n, this.verb);
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setPaused(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
  loop(type, freq, q) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(this.out); s.start(); return { filter: f, gain: g };
  }
  levels({ rain, jet, speed }) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.rain.gain.gain.setTargetAtTime(rain * 0.085, t, 0.5);
    this.jet.gain.gain.setTargetAtTime(jet * 0.5, t, 0.06);
    this.servo.gain.gain.setTargetAtTime(Math.min(1, speed / 40) * 0.05, t, 0.1);
    this.servo.filter.frequency.setTargetAtTime(330 + speed * 9, t, 0.12);
  }
  tone(type, f0, f1, dur, vol, delay = 0, wet = 0.5) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out); if (wet) { const s = c.createGain(); s.gain.value = wet; g.connect(s).connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  burst(type, f0, f1, dur, vol, delay = 0, wet = 0.5, q = 0.8) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); g.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.verb); }
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }
  footfall(power = 1) {
    if (!this.ctx) return; const v = Math.min(1.5, power), d = 1 + (Math.random() - 0.5) * 0.12;
    this.tone('sine', 78 * d, 26, 0.55, 0.85 * v); this.burst('lowpass', 900, 90, 0.42, 0.5 * v);
    this.burst('bandpass', 2100 * d, 700, 0.12, 0.13 * v, 0.02, 0.6, 3);                // plates knocking together
    this.tone('triangle', 196 * d, 170, 0.3, 0.05 * v, 0.03, 0.8);
  }
  land() { if (!this.ctx) return; this.footfall(1.5); this.tone('sine', 54, 18, 1.3, 1); this.burst('lowpass', 1600, 60, 1.4, 0.7); }
  crunch() { if (!this.ctx) return; this.burst('bandpass', 3200, 800, 0.22, 0.3, 0, 0.4, 1.6); this.tone('square', 240, 60, 0.14, 0.05); }
  ignite() { if (!this.ctx) return; this.burst('lowpass', 300, 2600, 0.35, 0.35); this.tone('sine', 60, 110, 0.4, 0.3); }
  thunder(near) { if (!this.ctx) return; this.burst('lowpass', 1400 * near + 200, 50, 3.4, 0.35 + near * 0.4, (1 - near) * 2.2, 1); }
  /** Masonry breaking: k is how much of it. */
  crumble(k) { if (!this.ctx) return; const d = 1 + (Math.random() - 0.5) * 0.4; this.burst('lowpass', 1500 * d, 160, 0.35 + k * 0.6, 0.22 + k * 0.4); this.burst('bandpass', 2900 * d, 700, 0.18 + k * 0.2, 0.12 + k * 0.1, 0.03, 0.5, 1.4); if (Math.random() < 0.5) this.burst('highpass', 6200, 3400, 0.3, 0.05 + k * 0.05, 0.02, 0.8); this.tone('sine', 66 * d, 28, 0.4 + k * 0.4, 0.3 + k * 0.4); }
  collapse(k) { if (!this.ctx) return; this.burst('lowpass', 420, 60, 2.2 + k * 1.6, 0.5 + 0.25 * k, 0, 1); this.tone('sine', 44, 20, 2 + k, 0.7, 0, 0.6); for (let i = 0; i < 6; i++) this.burst('bandpass', 500 + Math.random() * 1500, 200, 0.3, 0.16, 0.2 + Math.random() * 1.7, 0.8, 1.5); }
  creak() { if (!this.ctx) return; const f = 90 + Math.random() * 60; this.tone('sawtooth', f, f * 1.7, 0.5, 0.1, 0, 0.9); this.tone('sawtooth', f * 2.7, f * 1.9, 0.38, 0.06, 0.12, 0.9); this.burst('bandpass', 1800, 700, 0.25, 0.12, 0.2, 0.8, 4); }
  horn() { if (!this.ctx) return; for (const [f, v] of [[58, 0.32], [87, 0.22], [116.5, 0.13], [174, 0.05]]) this.tone('sawtooth', f, f * 0.985, 2.6, v, 0, 1); }
  hit(k, flesh) { if (!this.ctx) return; const d = 1 + (Math.random() - 0.5) * 0.16, v = Math.min(1.3, 0.55 + k * 0.5); this.tone('sine', 120 * d, 30, 0.42, 0.8 * v); this.burst('lowpass', 2400, 140, 0.3, 0.6 * v); if (flesh) { this.burst('bandpass', 700 * d, 240, 0.24, 0.55 * v, 0.01, 0.3, 1.2); this.burst('highpass', 2600, 1200, 0.16, 0.08, 0.03, 0.2); this.burst('bandpass', 3600, 2200, 0.12, 0.13 * v, 0, 0.6, 5); } else for (const [f, a] of [[311, 0.12], [523, 0.08], [789, 0.06], [1240, 0.04]]) this.tone('square', f * d, f * d * 0.96, 0.34 * v, a * v, 0, 0.9); }
  swing(k) { if (this.ctx) this.burst('bandpass', 240, 900, 0.16 + k * 0.2, 0.13 + k * 0.12, 0, 0.2, 1.4); }
  block() { if (!this.ctx) return; this.burst('lowpass', 1500, 200, 0.2, 0.45); for (const f of [220, 347, 611]) this.tone('triangle', f, f * 0.98, 0.3, 0.15, 0, 0.7); }
  parry() { if (!this.ctx) return; for (const f of [1180, 1770, 2640]) this.tone('sine', f, f * 0.995, 1.1, 0.13, 0, 1); this.block(); }
  roar(low = 1, len = 1.9) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), w = c.createGain(); f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(760, t + len * 0.3); f.frequency.linearRampToValueAtTime(230, t + len); f2.type = 'lowshelf'; f2.frequency.value = 170; f2.gain.value = 9; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75, t + 0.14); g.gain.setValueAtTime(0.75, t + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + len); w.gain.value = 0.9;
    for (const [hz, type, a] of [[62, 'sawtooth', 0.5], [66.5, 'sawtooth', 0.45], [31, 'square', 0.4], [131, 'sawtooth', 0.18]]) { const o = c.createOscillator(), v = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = type; o.frequency.setValueAtTime(hz * low * 0.8, t); o.frequency.linearRampToValueAtTime(hz * low * 1.5, t + len * 0.28); o.frequency.linearRampToValueAtTime(hz * low * 0.55, t + len); l.frequency.value = 23 + Math.random() * 9; lg.gain.value = hz * 0.22; l.connect(lg).connect(o.frequency); v.gain.value = a; o.connect(v).connect(f); o.start(t); l.start(t); o.stop(t + len); l.stop(t + len); }
    f.connect(f2).connect(g); g.connect(this.out); g.connect(w).connect(this.verb); this.burst('bandpass', 500, 260, len * 0.8, 0.3, 0.05, 0.8, 0.7); }
  charge(len, up = 1) { if (!this.ctx) return; this.tone('sawtooth', 48, 190 * up, len, 0.16, 0, 0.6); this.tone('sine', 220, 880 * up, len, 0.09, 0, 0.8); }
  beam(on) { if (!this.ctx) return; if (!this.beamG) { const l = this.loop('bandpass', 760, 0.6), o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 73; g.gain.value = 0; o.connect(g).connect(this.out); o.start(); this.beamG = [l.gain, g]; } this.beamG[0].gain.setTargetAtTime(on ? 0.42 : 0, this.ctx.currentTime, 0.05); this.beamG[1].gain.setTargetAtTime(on ? 0.17 : 0, this.ctx.currentTime, 0.05); if (on) this.land(); }
  tether() { if (!this.ctx) return; this.tone('sine', 900, 70, 0.7, 0.3, 0, 0.9); this.tone('triangle', 110, 420, 0.5, 0.2, 0, 0.9); }
  tear() { if (!this.ctx) return; this.burst('bandpass', 2600, 500, 0.7, 0.4, 0, 0.7, 2.5); for (const f of [180, 263, 407]) this.tone('sawtooth', f * 1.4, f * 0.5, 0.6, 0.08, 0, 0.8); }
  ui() { if (!this.ctx) return; this.tone('triangle', 520, 390, 0.09, 0.09, 0, 0.1); }
}
