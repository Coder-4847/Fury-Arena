import { ROBOTS } from '../data/robots.js';
import { KAIJU } from '../data/kaiju.js';
import { CLASSES, STAT_KEYS } from '../data/classes.js';
import { QUALITY } from '../render/view.js';
import { WEATHER } from '../render/atmosphere.js';
import { saveSettings } from '../core/settings.js';
export const $ = (id) => document.getElementById(id);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const bars = (f) => STAT_KEYS.map((k) => `<div><dt>${cap(k)}</dt><dd><i style="--v:${f.stats[k] * 10}%"></i></dd><span>${f.stats[k]}</span></div>`).join('');

export class UI {
  constructor(settings, on) {
    this.settings = settings; this.on = on; this.toastT = 0; const m = ROBOTS[0];
    $('mname').textContent = $('hname').textContent = m.name; $('mline').textContent = m.line; $('mstats').innerHTML = bars(m); $('mmeta').textContent = `${CLASSES[m.class].label} class, ${m.height} m, ${m.mass.toLocaleString()} tonnes`;
    const card = (f) => `<div class="rs"><h4>${f.name}</h4><p>${CLASSES[f.class].label}, ${(f.role || f.body).toLowerCase()}${f.kind === 'robot' ? (CLASSES[f.class].kicks ? ', kicks' : ', no kicks') : f.boss ? ', boss' : ''}</p><dl>${bars(f)}</dl><p>${f.powers.join(', ')}${f.built ? '. Playable now' : ''}</p></div>`;
    $('rosterlist').innerHTML = `<h3>Robots</h3>${ROBOTS.map(card).join('')}<h3>Kaiju</h3>${KAIJU.map(card).join('')}`;
    const opts = (o) => Object.entries(o).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join(''); $('s-quality').innerHTML = opts(QUALITY); $('s-weather').innerHTML = opts(WEATHER);
    for (const k of Object.keys(settings)) { const el = $('s-' + k); el.addEventListener(el.type === 'range' ? 'input' : 'change', () => { settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; saveSettings(settings); on.setting(k); }); }
    this.sync(); const click = (id, fn) => $(id).addEventListener('click', () => { on.click(); fn(); });
    click('deploy', on.deploy); click('openroster', () => { $('roster').showModal(); $('roster').scrollTop = 0; }); click('opensettings', () => this.openSettings()); click('psettings', () => this.openSettings()); click('resume', on.resume); click('quit', on.quit); $('pause').addEventListener('cancel', (e) => { e.preventDefault(); on.resume(); });
  }
  sync() { for (const [k, v] of Object.entries(this.settings)) { const el = $('s-' + k); if (el.type === 'checkbox') el.checked = v; else el.value = v; } }
  openSettings() { this.sync(); $('settings').showModal(); }
  toast(t, s = 1.6) { $('toast').textContent = t; $('toast').classList.add('on'); this.toastT = s; }
  hint(t) { $('hint').textContent = t; $('hint').style.opacity = t ? 1 : 0; }
  hud(dt, m, crushed) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').classList.remove('on'); $('hfuel').style.transform = `scaleX(${m.fuel.toFixed(3)})`; $('hfuel').parentElement.classList.toggle('low', m.fuel < 0.3);
    const s = String(Math.round(m.speed * 3.6)); if ($('hspeed').textContent !== s) $('hspeed').textContent = s; if ($('hcrush').textContent !== String(crushed)) $('hcrush').textContent = crushed;
  }
}
