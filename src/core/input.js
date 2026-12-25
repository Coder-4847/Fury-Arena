// Keyboard, mouse, gamepad and touch merged into one intent object per frame.
import { clamp } from './math.js';
import { pads, down, DEFAULT_BINDS } from './pad.js';
const KEYS = {
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump', KeyQ: 'dash', KeyV: 'view', KeyH: 'horn', KeyT: 'weather', KeyN: 'lamps',
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'kick', KeyU: 'grab', KeyX: 'finish', KeyF: 'block', KeyE: 'lock', Digit1: 'p1', Digit2: 'p2', Digit3: 'p3',
  Escape: 'pause', KeyP: 'pause', ArrowLeft: 'camL', ArrowRight: 'camR', ArrowUp: 'camU', ArrowDown: 'camD',
};
/** Player two on the same keyboard. */
const KEYS2 = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', NumpadAdd: 'run', Numpad4: 'light', Numpad5: 'heavy', Numpad6: 'kick', NumpadEnter: 'grab', Numpad0: 'block', Numpad7: 'jump', Numpad8: 'dash', Numpad9: 'finish', Numpad1: 'p1', Numpad2: 'p2', Numpad3: 'p3' };
/** Round dead zone, so pushing slightly off a straight line still works. */
const stick = (x, y) => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const k = Math.min(1, (l - 0.18) / 0.74) / l; return [x * k, y * k]; };

export class Input {
  constructor(surface) {
    this.surface = surface; this.held = new Set(); this.pressed = new Set(); this.padHeld = new Set();
    this.look = { x: 0, y: 0 }; this.zoom = 0; this.stick = { x: 0, y: 0 }; this.enabled = false; this.binds = { ...DEFAULT_BINDS }; this.pad = null; this.device = 'keys'; this.runOn = false; this.usedLook = 0; this.duo = false; this.two = { held: new Set(), pressed: new Set(), pad: new Set() };
    addEventListener('keydown', (e) => {
      if (this.duo && this.enabled && KEYS2[e.code]) { e.preventDefault(); const k = KEYS2[e.code]; if (!e.repeat) { this.two.held.add(k); this.two.pressed.add(k); } return; }
      const a = KEYS[e.code];
      this.device = 'keys'; if (!a || e.ctrlKey || e.metaKey) return;
      if (e.target.matches?.('input,select,button') && a !== 'pause') return;
      if (document.querySelector('dialog[open]:not(#pause)')) return;                 // those dialogs handle their own keys
      if (this.enabled || a === 'pause') e.preventDefault();
      if (!e.repeat) { this.held.add(a); this.pressed.add(a); }
    });
    addEventListener('keyup', (e) => { this.two.held.delete(KEYS2[e.code]); const a = KEYS[e.code]; if (a) this.held.delete(a); });
    addEventListener('blur', () => { this.held.clear(); this.two.held.clear(); this.pressed.add('blur'); });
    let drag = null;
    surface.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse' && (e.button === 0 || e.button === 2)) this.pressed.add(e.button ? 'heavy' : 'light');
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { surface.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (e.pointerType === 'mouse') { try { surface.requestPointerLock()?.catch?.(() => {}); } catch { /* sandboxed: dragging still works */ } }
    });
    surface.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === surface) this.addLook(e.movementX, e.movementY);
      else if (drag?.id === e.pointerId) { this.addLook((e.clientX - drag.x) * 1.4, (e.clientY - drag.y) * 1.4); drag.x = e.clientX; drag.y = e.clientY; }
    });
    const end = (e) => { if (drag?.id === e.pointerId) drag = null; };
    surface.addEventListener('pointerup', end); surface.addEventListener('pointercancel', end);
    surface.addEventListener('wheel', (e) => { if (this.enabled) { e.preventDefault(); this.zoom += Math.sign(e.deltaY); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === surface) this.wasLocked = true;
      else if (this.wasLocked) { this.wasLocked = false; if (this.enabled) this.pressed.add('pause'); }
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  addLook(x, y) { this.look.x += x * 0.0024; this.look.y += y * 0.0024; this.usedLook = performance.now(); }
  bindTouch(root) {
    const pad = root.querySelector('[data-stick]'), nub = pad.firstElementChild;
    let id = null;
    const move = (e) => {
      if (e.pointerId !== id) return;
      const r = pad.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      this.stick = { x, y: -y }; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`;
    };
    pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); move(e); });
    pad.addEventListener('pointermove', move);
    const up = (e) => { if (e.pointerId === id) { id = null; this.stick = { x: 0, y: 0 }; nub.style.transform = ''; } };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    for (const b of root.querySelectorAll('[data-act]')) {
      const a = b.dataset.act;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.held.add(a); this.pressed.add(a); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => this.held.delete(a));
    }
  }
  release() { if (document.pointerLockElement) { this.wasLocked = false; document.exitPointerLock(); } }
  /** Player two: a gamepad if there is one spare, plus arrows and number pad. */
  second(pad) {
    const T = this.two, now = new Set(), h = T.held; let x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0), y = (h.has('up') ? 1 : 0) - (h.has('down') ? 1 : 0);
    if (pad) { const [ax, ay] = stick(pad.axes[0], pad.axes[1]); x += ax; y -= ay; for (const a in this.binds) if (down(pad.buttons[this.binds[a]])) { now.add(a); if (!T.pad.has(a)) (a === 'pause' ? this : T).pressed.add(a); } }
    T.pad = now; const l = Math.max(1, Math.hypot(x, y)), on = (a) => h.has(a) || now.has(a), out = { x: x / l, y: y / l, run: on('run'), pressed: T.pressed, hold: { jump: on('jump'), block: on('block') } }; T.pressed = new Set(); return out;
  }
  /** Reads everything once. Call exactly once per rendered frame. */
  poll(dt) {
    const h = this.held, on = (a) => h.has(a) || this.padHeld.has(a);
    let x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0) + this.stick.x;
    let y = (h.has('up') ? 1 : 0) - (h.has('down') ? 1 : 0) + this.stick.y;
    const all = pads(), pad = this.pad = this.duo && all.length < 2 ? null : all[0] || null, two = this.duo ? this.second(all.length < 2 ? all[0] : all[1]) : null;
    const now = new Set();
    if (pad) {
      const [ax, ay] = stick(pad.axes[0], pad.axes[1]), [lx, ly] = stick(pad.axes[2], pad.axes[3]); x += ax; y -= ay; if (ax || ay || lx || ly) this.device = 'pad';
      if (lx || ly) this.addLook(lx * dt * 1100, ly * dt * 750);
      for (const a in this.binds) if (down(pad.buttons[this.binds[a]])) { this.device = 'pad'; now.add(a); if (!this.padHeld.has(a)) this.pressed.add(a); }
      // Clicking the left stick also runs, and keeps running until the stick is let go.
      if (down(pad.buttons[10]) && !Object.values(this.binds).includes(10)) { this.device = 'pad'; this.runOn = true; } if (!ax && !ay) this.runOn = false; if (this.runOn) now.add('run');
    } else this.runOn = false;
    this.padHeld = now;
    const kx = (h.has('camR') ? 1 : 0) - (h.has('camL') ? 1 : 0), ky = (h.has('camD') ? 1 : 0) - (h.has('camU') ? 1 : 0);
    if (kx || ky) this.addLook(kx * dt * 900, ky * dt * 600);
    const l = Math.max(1, Math.hypot(x, y));
    const out = { x: clamp(x / l, -1, 1), y: clamp(y / l, -1, 1), run: on('run') || Math.hypot(this.stick.x, this.stick.y) > 0.92, lookX: this.look.x, lookY: this.look.y,
      two, zoom: this.zoom, pressed: this.pressed, hold: { jump: on('jump'), block: on('block') } };
    this.look = { x: 0, y: 0 }; this.zoom = 0; this.pressed = new Set();
    return out;
  }
}
