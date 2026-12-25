// Lets a gamepad drive every menu: d-pad or stick moves, A presses, B goes back, left and right change a value.
const SEEN = 'button,select,input';
export class PadNav {
  constructor(back) { this.back = back; this.was = new Set(); this.wait = 0; }
  update(dt) {
    const p = [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.mapping === 'standard'); if (!p) return; const on = (i) => !!p.buttons[i]?.pressed, now = new Set(), x = p.axes[0], y = p.axes[1];
    if (on(12) || y < -0.6) now.add('up'); if (on(13) || y > 0.6) now.add('down'); if (on(14) || x < -0.6) now.add('left'); if (on(15) || x > 0.6) now.add('right'); if (on(0)) now.add('ok'); if (on(1)) now.add('back');
    this.wait -= dt; for (const k of now) if (!this.was.has(k)) { this.wait = 0.38; this.press(k); } else if (this.wait <= 0 && k !== 'ok' && k !== 'back') { this.wait = 0.13; this.press(k); } this.was = now;
  }
  /** Buttons already down when a menu opens should not count as presses in it. */
  skip() { this.was = new Set(['up', 'down', 'left', 'right', 'ok', 'back']); }
  press(k) {
    const open = [...document.querySelectorAll('dialog[open]')].at(-1), root = open || document.getElementById('title'); if (!root || root.hidden) return; const list = [...root.querySelectorAll(SEEN)].filter((e) => e.offsetParent && !e.disabled); let el = document.activeElement; if (!list.includes(el)) { list.find((e) => e.classList.contains('go'))?.focus(); if (k !== 'back') return; el = document.activeElement; }
    if (k === 'back') { this.back(open); return; } if (k === 'ok') { if (el.type === 'checkbox' || el.tagName === 'BUTTON') el.click(); return; }
    if ((k === 'left' || k === 'right') && el.tagName !== 'BUTTON' && el.type !== 'checkbox') { const d = k === 'left' ? -1 : 1; if (el.tagName === 'SELECT') { const o = [...el.options].filter((q) => !q.disabled && !q.hidden), i = o.indexOf(el.selectedOptions[0]); el.value = o[(i + d + o.length) % o.length].value; el.dispatchEvent(new Event('change')); } else { d > 0 ? el.stepUp() : el.stepDown(); el.dispatchEvent(new Event('input')); } return; }
    // Nearest control in that direction.
    const c = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = c(el), [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; let best = null, score = 1e9; for (const e of list) { if (e === el) continue; const [ex, ey] = c(e), a = (ex - cx) * dx + (ey - cy) * dy, off = Math.abs((ex - cx) * dy) + Math.abs((ey - cy) * dx); if (a > 6 && a + off * 1.8 < score) { score = a + off * 1.8; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
  }
}
