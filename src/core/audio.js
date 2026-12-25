// All sound is synthesised. Nothing plays until start() runs inside a click.
export class Sound {
  constructor() { this.ctx = null; this.volume = 0.7; }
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
    f.connect(this.hum).connect(this.out);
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
  horn() { if (!this.ctx) return; for (const [f, v] of [[58, 0.32], [87, 0.22], [116.5, 0.13], [174, 0.05]]) this.tone('sawtooth', f, f * 0.985, 2.6, v, 0, 1); }
  ui() { if (!this.ctx) return; this.tone('triangle', 520, 390, 0.09, 0.09, 0, 0.1); }
}
