// Game controllers. Browsers only promise a tidy layout for pads they recognise, so everything else is translated here, and any button can be reassigned.
export const ACTIONS = { light: 'Punch', heavy: 'Heavy', kick: 'Kick', jump: 'Jets', dash: 'Dash', block: 'Block', grab: 'Grab, tear up', run: 'Run', finish: 'Finisher', p1: 'Power 1', p2: 'Power 2', p3: 'Power 3', lock: 'Lock on', view: 'Camera', pause: 'Pause' };
export const DEFAULT_BINDS = { light: 2, heavy: 3, kick: 1, jump: 0, block: 4, dash: 5, grab: 6, run: 7, view: 8, pause: 9, lock: 11, p2: 12, finish: 13, p1: 14, p3: 15 };
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'], SONY = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'], NINTENDO = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'];
export const brand = (id = '') => /054c|playstation|dualshock|dualsense|sony|wireless controller/i.test(id) ? 'sony' : /057e|nintendo|switch|joy-?con/i.test(id) ? 'nintendo' : 'xbox';
export const nameOf = (i, id) => ({ sony: SONY, nintendo: NINTENDO, xbox: XBOX })[brand(id)][i] || `Button ${i + 1}`;
const v = (b) => typeof b === 'object' && b ? Math.max(b.value || 0, b.pressed ? 1 : 0) : +b || 0;
/** Any pad in, one layout out: 16 button values in the standard order and two sticks. Up to 32 raw buttons stay reachable for rebinding. */
export function readPad(p) {
  const raw = [...p.buttons].map(v), ax = [...p.axes].map((x) => Number.isFinite(x) ? x : 0); if (p.mapping === 'standard') return { id: p.id, buttons: raw.slice(0, 16), axes: [ax[0] || 0, ax[1] || 0, ax[2] || 0, ax[3] || 0], raw: p };
  const b = Array(16).fill(0), put = (l) => l.forEach((from, to) => { if (from >= 0) b[to] = raw[from] || 0; }), xinput = /xbox|xinput|045e|x-box/i.test(p.id) && ax.length >= 6; let right;
  if (xinput) { put([0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10]); b[6] = Math.max(0, ax[2]) ; b[7] = Math.max(0, ax[5]); right = [ax[3], ax[4]]; if (ax.length >= 8) { b[14] = +(ax[6] < -0.5); b[15] = +(ax[6] > 0.5); b[12] = +(ax[7] < -0.5); b[13] = +(ax[7] > 0.5); } }
  else { put([1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11]); right = ax.length >= 6 ? [ax[2], ax[5]] : [ax[2] || 0, ax[3] || 0]; for (let i = 12; i < 16; i++) b[i] = raw[i] || 0;
    // Many older pads report the d-pad as one axis with eight steps, resting outside -1..1.
    const hat = ax[9]; if (hat !== undefined && Math.abs(hat) <= 1.01) { const k = Math.round((hat + 1) * 3.5); b[12] = +(k === 7 || k <= 1); b[15] = +(k >= 1 && k <= 3); b[13] = +(k >= 3 && k <= 5); b[14] = +(k >= 5 && k <= 7); if (ax.length < 10 || (hat === 0 && !p.touched)) for (let i = 12; i < 16; i++) b[i] = raw[i] || 0; } }
  return { id: p.id, buttons: b, axes: [ax[0] || 0, ax[1] || 0, right[0] || 0, right[1] || 0], raw: p };
}
/** Everything plugged in, translated. Some embedded pages are not allowed to look, which must not stop the game. */
export function pads() { try { return [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected && p.buttons.length > 3).map(readPad); } catch { return []; } }
export const down = (x) => x > 0.45;
export const cleanBinds = (o) => { const out = { ...DEFAULT_BINDS }; for (const k in out) if (Number.isInteger(o?.[k]) && o[k] >= 0 && o[k] < 16) out[k] = o[k]; return out; };
/** Gives a button to an action. Whatever had it takes the old one, so nothing is ever left without a button. */
export function bind(binds, action, i) { const out = { ...binds }, had = Object.keys(out).find((k) => out[k] === i); if (had) out[had] = out[action]; out[action] = i; return out; }
export function rumble(p, k, ms = 140) { try { p?.raw.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * 0.6) })?.catch?.(() => {}); } catch { /* no motors */ } }
