import { cleanSave } from '../data/modes.js';
const KEY = 'ironwake.settings.v1';
export const DEFAULTS = { quality: 'high', weather: 'auto', arena: 'city', volume: 0.7, sensitivity: 1, shake: 1, invertY: false, robot: 'meridian', foe: 'harrowmaw', skill: 'normal', mode: 'versus', music: 0.5, tuned: false, rumble: true, binds: {} };
const SAVE = 'ironwake.save.v1';
export function loadSave() { try { return cleanSave(JSON.parse(localStorage.getItem(SAVE))); } catch { return cleanSave(null); } }
export function storeSave(s) { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* storage blocked */ } }
export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || {};
    const out = { ...DEFAULTS };
    for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k]) out[k] = s[k];
    return out;
  } catch { return { ...DEFAULTS }; }
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } }
