import { ROBOTS } from '../data/robots.js';
import { KAIJU } from '../data/kaiju.js';
import { CLASSES, STAT_KEYS } from '../data/classes.js';
import { QUALITY } from '../render/view.js';
import { WEATHER } from '../render/atmosphere.js';
import { PLACES } from '../world/places.js';
import { SKILL } from '../combat/ai.js';
import { MODES, CAMPAIGN } from '../data/modes.js';
import { FIGHTERS } from '../combat/cast.js';
import { POWERS, KIT } from '../data/powers.js';
import { saveSettings } from '../core/settings.js';
import { ACTIONS, DEFAULT_BINDS, bind, cleanBinds, nameOf, pads, down } from '../core/pad.js';
export const $ = (id) => document.getElementById(id);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const bars = (f) => STAT_KEYS.map((k) => `<div><dt>${cap(k)}</dt><dd><i style="--v:${f.stats[k] * 10}%"></i></dd><span>${f.stats[k]}</span></div>`).join('');

export class UI {
  constructor(settings, on, save) {
    this.settings = settings; this.save = save; settings.binds = cleanBinds(settings.binds); this.on = on; this.toastT = 0;
    const card = (f) => `<div class="rs"><h4>${f.name}</h4><p>${CLASSES[f.class].label}, ${(f.role || f.body).toLowerCase()}${f.kind === 'robot' ? (CLASSES[f.class].kicks ? ', kicks' : ', no kicks') : f.boss ? ', boss' : ''}</p><dl>${bars(f)}</dl><p>${KIT[f.id].map((p) => POWERS[p].label).join(', ')}</p></div>`;
    $('rosterlist').innerHTML = `<h3>Robots</h3>${ROBOTS.map(card).join('')}<h3>Kaiju</h3>${KAIJU.map(card).join('')}`;
    const opts = (o) => Object.entries(o).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join(''); $('s-quality').innerHTML = opts(QUALITY); $('s-weather').innerHTML = '<option value="auto">Match the arena</option>' + opts(WEATHER); $('arena').innerHTML = opts(PLACES); const names = (l) => l.map((f) => `<option value="${f.id}">${f.name}${f.boss ? ' (boss)' : ''}</option>`).join(''); $('robot').innerHTML = names(ROBOTS); $('foe').innerHTML = `<optgroup label="Kaiju">${names(KAIJU)}</optgroup><optgroup label="Robots">${names(ROBOTS)}</optgroup><option value="free">Nobody, just wreck things</option>`; $('skill').innerHTML = opts(SKILL); $('mode').innerHTML = opts(MODES); for (const k of ['foe', 'skill']) { $(k).value = settings[k]; if ($(k).selectedIndex < 0) $(k).value = k === 'foe' ? 'harrowmaw' : 'normal'; $(k).addEventListener('change', () => { settings[k] = $(k).value; saveSettings(settings); }); }
    if (!MODES[settings.mode]) settings.mode = 'versus'; $('mode').addEventListener('change', () => { on.click(); settings.mode = $('mode').value; saveSettings(settings); this.mode(); }); $('bout').addEventListener('change', () => { save.stage = +$('bout').value; on.saved(); this.mode(); });
    for (const k of Object.keys(settings)) { const el = $('s-' + k); if (!el) continue; el.addEventListener(el.type === 'range' ? 'input' : 'change', () => { settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; saveSettings(settings); on.setting(k); }); }
    this.sync(); this.mode(); const click = (id, fn) => $(id).addEventListener('click', () => { on.click(); fn(); });
    const pick = (id) => { on.robot(id); this.pilot(ROBOTS.find((r) => r.id === id)); }, step = (d) => pick(ROBOTS[(ROBOTS.findIndex((r) => r.id === $('robot').value) + d + ROBOTS.length) % ROBOTS.length].id); $('robot').addEventListener('change', () => { on.click(); pick($('robot').value); }); click('prev', () => step(-1)); click('next', () => step(1));
    $('arena').addEventListener('change', () => { on.click(); on.arena($('arena').value); });
    click('deploy', on.deploy); click('rematch', on.deploy); click('leave', on.quit); $('result').addEventListener('cancel', (e) => e.preventDefault()); click('openroster', () => { $('roster').showModal(); $('roster').scrollTop = 0; }); click('opensettings', () => this.openSettings()); click('psettings', () => this.openSettings()); click('opencontrols', () => this.openControls()); click('opencontrols2', () => this.openControls()); click('controlsdone', () => $('controls').close()); click('padreset', () => { settings.binds = { ...DEFAULT_BINDS }; saveSettings(settings); on.binds(); this.asking = null; this.drawBinds(); }); click('resume', on.resume); click('quit', on.quit); $('pause').addEventListener('cancel', (e) => { e.preventDefault(); on.resume(); });
  }
  /** The controller screen: what is plugged in, and one button per action. Press one, then press the pad. */
  openControls() { $('controls').showModal(); this.drawBinds(); }
  drawBinds() {
    const p = pads()[0], b = this.settings.binds; $('padname').textContent = p ? 'Connected: ' + p.id.replace(/\s*\(.*/, '') : 'No controller found. Plug it in or pair it, then press any button on it.'; const sig = (p?.id || '') + JSON.stringify(b) + this.asking; if (sig === this.bindSig && $('binds').children.length) return; this.bindSig = sig; const focus = document.activeElement?.dataset?.bind;
    $('binds').innerHTML = Object.entries(ACTIONS).map(([k, l]) => `<button data-bind="${k}"><span>${l}</span><kbd>${this.asking === k ? 'Press one' : nameOf(b[k], p?.id)}</kbd></button>`).join(''); for (const e of $('binds').children) e.addEventListener('click', () => { this.asking = e.dataset.bind; this.waitUp = true; this.drawBinds(); }); if (focus) $('binds').querySelector(`[data-bind=${focus}]`)?.focus();
  }
  /** Runs every frame while the controller screen is open. True while it is waiting for a button. */
  listen() {
    if (!$('controls').open) { this.asking = null; return false; } const p = pads()[0]; if (p && this.asking) { const i = p.buttons.findIndex(down); if (this.waitUp) { if (i < 0) this.waitUp = false; } else if (i >= 0) { this.settings.binds = bind(this.settings.binds, this.asking, i); saveSettings(this.settings); this.asking = null; this.on.binds(); this.drawBinds(); return true; } } this.drawBinds(); return !!this.asking;
  }
  /** Swaps every on-screen key name when the player picks up a pad or goes back to the keyboard. */
  device(kind, id) { const sig = kind + id + JSON.stringify(this.settings.binds); if (sig === this.devSig) return false; this.devSig = sig; this.padOn = kind === 'pad'; this.padId = id; this.ask = undefined; [...$('powers').children].forEach((li, i) => { li.firstElementChild.textContent = this.key('p' + (i + 1)); }); document.body.classList.toggle('padded', this.padOn); return true; }
  key(a) { return this.padOn ? nameOf(this.settings.binds[a], this.padId) : { p1: '1', p2: '2', p3: '3', light: 'J', heavy: 'K', kick: 'L', grab: 'U', finish: 'X', block: 'F', dash: 'Q', jump: 'Space', run: 'Shift', pause: 'Esc' }[a]; }
  /** Shows the chosen machine on the title screen and relabels every power button. */
  pilot(m) { $('robot').value = m.id; $('mname').textContent = $('hname').textContent = m.name; $('mline').textContent = m.line; $('mstats').innerHTML = bars(m); $('mmeta').textContent = `${CLASSES[m.class].label} ${m.role.toLowerCase()}, ${m.height} m, ${m.mass.toLocaleString()} tonnes, ${CLASSES[m.class].kicks ? 'can kick' : 'too heavy to kick'}`; $('mpowers').textContent = KIT[m.id].map((p) => POWERS[p].label).join(', '); $('pkeys').textContent = KIT[m.id].map((p) => POWERS[p].label).join(' / '); KIT[m.id].forEach((p, i) => { document.querySelector(`#touch [data-act=p${i + 1}]`).textContent = POWERS[p].short || POWERS[p].label; }); }
  veil(k) { const v = $('veil'); if (k) v.className = k; v.classList.toggle('on', !!k); }
  /** One tick per breakable part: full, hurt, or gone. */
  limbs(id, c) { const el = $(id), list = Object.values(c.parts), sig = list.map((p) => p.gone ? 'x' : p.hp < p.max * 0.5 ? 'h' : 'o').join(''); if (el.dataset.sig === c.data.id + sig) return; el.dataset.sig = c.data.id + sig; el.innerHTML = list.map((p, i) => `<li class="${{ x: 'gone', h: 'hurt', o: '' }[sig[i]]}" title="${cap(p.label)}">${cap(p.label).replace('Left ', 'L ').replace('Right ', 'R ')}</li>`).join(''); }
  /** Covers the moment an arena is being swapped. */
  moving(on) { $('deploy').disabled = on; $('deploy').textContent = on ? 'Moving out' : 'Deploy'; $('mline').parentElement.classList.toggle('wait', on); }
  /** Shows only the pickers a mode uses, with its records. */
  mode() {
    const id = this.settings.mode, m = MODES[id], s = this.save; $('mode').value = id; for (const k of ['foe', 'arena', 'skill']) $(k).parentElement.hidden = !m.uses.includes(k); $('bout').parentElement.hidden = id !== 'campaign'; const robots = id === 'duo'; for (const g of $('foe').children) g.disabled = g.hidden = robots && g.label !== 'Robots'; if (robots && FIGHTERS[$('foe').value]?.kind !== 'robot') $('foe').value = 'kestrel'; else if (!robots) { $('foe').value = this.settings.foe; if ($('foe').selectedIndex < 0) $('foe').value = 'harrowmaw'; }
    const st = CAMPAIGN[s.stage]; if (id === 'campaign') { $('bout').innerHTML = CAMPAIGN.slice(0, Math.min(CAMPAIGN.length, s.cleared + 1)).map((c, i) => `<option value="${i}">${i + 1}. ${FIGHTERS[c.foe].name}</option>`).join(''); $('bout').value = s.stage; } $('minfo').textContent = id === 'campaign' ? `${PLACES[st.arena].label}. ${st.brief}` : m.line + (id === 'survival' && s.best ? ` Best: ${s.best}.` : id === 'demolition' && s.demolition ? ` Best: ${s.demolition.toLocaleString('en')}.` : '');
  }
  /** The training card, or nothing. */
  lesson(l) { const el = $('lesson'); if (!l) { el.hidden = true; return; } el.hidden = false; el.classList.toggle('done', !!l.done); if (!l.done) el.innerHTML = `<small>Lesson ${l.n} of ${l.of}</small><b>${l.say}</b><kbd>${this.padOn && l.pad ? l.pad.replace(/\[(\w+)\]/g, (_, a) => this.key(a)) : l.key}</kbd>`; }
  /** Demolition clock and score. Null hides it. */
  clock(t, score) { const el = $('clock'); el.hidden = t === null; if (t === null) return; const s = Math.max(0, Math.ceil(t)), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (el.firstElementChild.textContent !== txt) el.firstElementChild.textContent = txt; el.classList.toggle('low', s <= 10); const v = score.toLocaleString('en') + ' points'; if (el.lastElementChild.textContent !== v) el.lastElementChild.textContent = v; }
  /** Covers the screen while the crew moves somewhere else. */
  cover(title, note) { const el = $('loading'); if (title === null) { el.classList.add('out'); setTimeout(() => { if (el.classList.contains('out')) el.hidden = true; }, 850); return; } el.style.transition = 'none'; el.hidden = false; el.classList.remove('out'); el.querySelector('p').textContent = title; $('loadnote').textContent = note; el.querySelector('i').style.width = '100%'; void el.offsetWidth; el.style.transition = ''; }
  sync() { $('arena').value = this.settings.arena; for (const [k, v] of Object.entries(this.settings)) { const el = $('s-' + k); if (!el) continue; if (el.type === 'checkbox') el.checked = v; else el.value = v; } }
  openSettings() { this.sync(); $('settings').showModal(); }
  fightStart(me, foe, a, duo = false) { this.duo = duo; $('fpower').hidden = !duo; $('foebox').hidden = false; $('speedo').hidden = true; $('tally').hidden = true; $('fname').textContent = foe.name; $('powers').innerHTML = a.powers.map((p, i) => `<li><kbd>${this.key('p' + (i + 1))}</kbd>${POWERS[p].label}</li>`).join(''); this.comboT = 0; $('combo').classList.remove('on'); }
  soloStart(a) { this.fightStart(a.data, { name: '' }, a); $('foebox').hidden = true; $('speedo').hidden = false; $('tally').hidden = false; }
  /** Offers whichever finishers are open. An empty list means get closer. */
  finish(list) { const k = 'fin' + list.join(); if (k === this.ask) return; this.ask = k; const el = $('prompt'); el.innerHTML = list.length ? list.map((l, i) => `<span><kbd>${(this.padOn ? ['', 'Back + ', 'Side + '] : ['', 'S + ', 'A + '])[i] + this.key('finish')}</kbd>${l}</span>`).join('') : 'Get closer to finish it'; el.classList.add('on', 'fin'); $('tfinish').hidden = !list.length; }
  prompt(k) { if (k === this.ask) return; $('prompt').classList.toggle('fin', k === 'mash'); $('tfinish').hidden = true; this.ask = k; const el = $('prompt'); if (k) el.innerHTML = k === 'mash' ? `<kbd>${this.key('light')}</kbd> Mash to recover` : k === 'rip' ? `<kbd>${this.key('grab')}</kbd> Tear it up` : `<kbd>${this.key('light')}</kbd> Smash <kbd>${this.key('grab')}</kbd> Throw`; el.classList.toggle('on', !!k); }
  call(t, good = true) { if (!t) return; this.toast(t, 1.1); $('toast').classList.toggle('bad', !good); }
  combo(n, dmg) { if (n < 2) return; $('ccount').textContent = n + ' hits'; $('cdmg').textContent = Math.round(dmg) + ' damage'; $('combo').classList.add('on'); this.comboT = 1.7; }
  fight(dt, a, b) {
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) $('combo').classList.remove('on'); const set = (id, v) => { $(id).style.transform = `scaleX(${v.toFixed(3)})`; };
    for (const [c, k] of b ? [[a, 'h'], [b, 'f']] : [[a, 'h']]) { const v = c.hp / c.maxHp; if (c.stunT > 0.6) c.ghost = Math.max(v, c.ghost - dt * 0.35); set(k + 'hull', v); set(k + 'ghost', c.ghost); } set('henergy', a.energy / a.maxEnergy); if (this.duo && b) set('fenergy', b.energy / b.maxEnergy); this.limbs('hlimbs', a); if (b) this.limbs('flimbs', b); if (!(a.ail.blind > 0)) this.veil(null);
    [...$('powers').children].forEach((li, i) => { const id = a.powers[i]; li.classList.toggle('ok', a.energy >= POWERS[id].cost && !(a.cool[id] > 0)); });
  }
  result(win, foe, r, out) { $('rtitle').textContent = out.title || (win ? foe + ' is down' : 'Machine lost'); $('rline').textContent = out.line; $('rline').classList.toggle('best', out.record); $('rematch').textContent = out.button; const m = Math.floor(r.time / 60), s = String(Math.floor(r.time % 60)).padStart(2, '0'); $('rstats').innerHTML = (r.rows || [['Time', `${m}:${s}`], ['Longest combo', r.best], ['Damage dealt', Math.round(r.dealt)], ['Damage taken', Math.round(r.taken)], ['Buildings levelled', r.levelled]]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''); $('result').showModal(); }
  toast(t, s = 1.6) { $('toast').classList.remove('bad'); $('toast').textContent = t; $('toast').classList.add('on'); this.toastT = s; }
  hint(t) { $('hint').textContent = t; $('hint').style.opacity = t ? 1 : 0; }
  hud(dt, m, crushed, fallen) {
    if ($('hfallen').textContent !== String(fallen)) $('hfallen').textContent = fallen;
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').classList.remove('on'); $('hfuel').style.transform = `scaleX(${m.fuel.toFixed(3)})`; $('hfuel').parentElement.classList.toggle('low', m.fuel < 0.3);
    const s = String(Math.round(m.speed * 3.6)); if ($('hspeed').textContent !== s) $('hspeed').textContent = s; if ($('hcrush').textContent !== String(crushed)) $('hcrush').textContent = crushed;
  }
}
