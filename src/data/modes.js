// Every way to play, as plain data and rules. No rendering, so all of it can be tested.
import { KAIJU } from './kaiju.js';
import { ROBOTS } from './robots.js';
import { CLASSES } from './classes.js';

/** uses = which pickers matter for this mode. */
export const MODES = {
  versus: { label: 'Single fight', line: 'Pick anyone, anywhere.', uses: ['foe', 'arena', 'skill'] },
  campaign: { label: 'Campaign', line: 'Twelve kaiju, one long night. Progress is saved.', uses: [] },
  survival: { label: 'Survival', line: 'Your damage carries over. How many can you drop?', uses: ['arena'] },
  demolition: { label: 'Demolition', line: 'Two minutes. Level everything.', uses: ['arena'] },
  duo: { label: 'Two players', line: 'Robots only. Player two takes a gamepad, or the arrow keys and number pad.', uses: ['foe', 'arena'] },
  training: { label: 'Training', line: 'Learn every move on something that hardly hits back.', uses: ['arena'] },
};
/** The campaign, in order: who, where, under what sky, how sharp it is, and what the radio says. */
export const CAMPAIGN = [
  ['voltgill', 'suburbs', 'dusk', 'easy', 'Power is out in six districts. Whatever did it is still walking.'],
  ['mirelung', 'countryside', 'dawn', 'easy', 'Farmers report a smell. Then they stopped reporting.'],
  ['harrowmaw', 'suburbs', 'gold', 'easy', 'It is ploughing straight for the school. Get in its way.'],
  ['skyrend', 'mountains', 'snow', 'normal', 'Radar lost it above the pass. Look up.'],
  ['bellhorn', 'countryside', 'noon', 'normal', 'It charges in straight lines. Do not be at the end of one.'],
  ['gloamjaw', 'city', 'storm', 'normal', 'There is a light in the harbour fog. Do not follow it.'],
  ['thornmother', 'mountains', 'dawn', 'normal', 'She is nesting in the pass. The nest is hatching.'],
  ['silkgrave', 'city', 'dusk', 'normal', 'The bridges are webbed shut. You are going through on foot.'],
  ['frostgullet', 'mountains', 'snow', 'hard', 'The lake froze in four seconds. Keep moving.'],
  ['cinderback', 'countryside', 'dusk', 'hard', 'The horizon is on fire, and it is getting closer.'],
  ['hydravine', 'suburbs', 'storm', 'hard', 'Three heads. Command suggests starting with one.'],
  ['undertow', 'city', 'storm', 'normal', 'The tide went out and did not come back. This is the last one. It is also the biggest.'],
].map(([foe, arena, weather, skill, brief]) => ({ foe, arena, weather, skill, brief }));

export const REPAIR = 0.35, CLOCK = 120;
/** Survival opponents: everyone once in a shuffled order before anyone repeats, and the boss every tenth fight. */
export function wave(n, seed) {
  if (n % 10 === 9) return { foe: 'undertow', skill: n > 10 ? 'hard' : 'normal', hull: 0.6 + n * 0.02 }; const pool = [...KAIJU.filter((k) => !k.boss), ...ROBOTS].map((f) => f.id), round = Math.floor((n - Math.floor(n / 10)) / pool.length), at = (n - Math.floor(n / 10)) % pool.length;
  let s = seed * 7919 + round * 104729 + 1; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) r(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return { foe: pool[at], skill: n < 2 ? 'easy' : n < 8 ? 'normal' : 'hard', hull: Math.min(1.25, 0.5 + n * 0.06) };
}
export const scoreOf = (levelled, crushed) => levelled * 100 + crushed * 10;

const FRESH = { stage: 0, cleared: 0, best: 0, demolition: 0, fights: 0, wins: 0, finishers: 0, trained: false };
/** Records and campaign progress. Bad or missing data falls back to a clean slate. */
export function cleanSave(raw) { const o = { ...FRESH }; for (const k in FRESH) if (typeof raw?.[k] === typeof FRESH[k] && (typeof raw[k] !== 'number' || (Number.isFinite(raw[k]) && raw[k] >= 0))) o[k] = raw[k]; o.stage = Math.min(CAMPAIGN.length - 1, Math.floor(o.stage)); return o; }

/** One sitting of a mode: decides the next fight and what a result means. */
export class Run {
  constructor(mode, save, seed = 1) { this.mode = MODES[mode] ? mode : 'versus'; this.save = save; this.seed = seed; this.n = 0; this.hull = 1; }
  /** What to set up next. Null fields mean "whatever the player picked". */
  next() {
    if (this.mode === 'campaign') { const s = CAMPAIGN[this.save.stage]; return { ...s, tag: `Fight ${this.save.stage + 1} of ${CAMPAIGN.length}`, hull: 1, start: 1 }; }
    if (this.mode === 'survival') return { arena: null, weather: null, ...wave(this.n, this.seed), tag: `Survival, round ${this.n + 1}`, start: this.hull };
    if (this.mode === 'demolition') return { foe: 'free', arena: null, weather: null, skill: 'normal', hull: 1, start: 1, clock: CLOCK, tag: 'Demolition' };
    if (this.mode === 'training') return { foe: 'thursday', arena: null, weather: null, skill: 'easy', hull: 1, start: 1, tag: 'Training' };
    return { foe: null, arena: null, weather: null, skill: null, hull: 1, start: 1, tag: this.mode === 'duo' ? 'Two players' : '' };
  }
  /** r: { win, hull, finished, levelled, crushed }. Returns what the result screen says. */
  settle(r) {
    const s = this.save, out = { title: null, line: '', button: 'Rematch', record: false, over: true }; if (!['demolition', 'training', 'duo'].includes(this.mode)) { s.fights++; if (r.win) s.wins++; if (r.win && r.finished) s.finishers++; }
    if (this.mode === 'campaign') { if (!r.win) { out.title = 'Machine lost'; out.line = 'The line fell back one street. Go again.'; out.button = 'Try again'; } else { const last = s.stage === CAMPAIGN.length - 1; s.cleared = Math.max(s.cleared, s.stage + 1); if (last) { s.stage = 0; out.title = 'The night is over'; out.line = 'Twelve down. The harbour is quiet, and it is yours.'; out.button = 'Fight it again'; out.record = true; } else { s.stage++; out.line = CAMPAIGN[s.stage].brief; out.button = 'Next fight'; out.over = false; } } }
    else if (this.mode === 'survival') { if (r.win) { this.n++; this.hull = Math.min(1, r.hull + REPAIR); out.over = false; out.button = 'Next fight'; out.line = `Crews patched you up to ${Math.round(this.hull * 100)}% hull.`; } else { out.title = `You dropped ${this.n}`; out.button = 'Start over'; out.line = this.n > s.best ? 'A new record.' : `Your best is ${s.best}.`; } if (this.n > s.best) { s.best = this.n; out.record = true; } if (!r.win) { this.n = 0; this.hull = 1; this.seed++; } }
    else if (this.mode === 'demolition') { const v = scoreOf(r.levelled, r.crushed); out.title = `${v.toLocaleString('en')} points`; out.record = v > s.demolition; out.line = out.record ? 'A new record.' : `Your best is ${s.demolition.toLocaleString('en')}.`; if (out.record) s.demolition = v; out.button = 'Again'; }
    else if (this.mode === 'duo') out.title = r.win ? 'Player one wins' : 'Player two wins';
    else if (this.mode === 'training') { s.trained = true; out.title = 'Ready for the real thing'; out.line = 'Esc shows every move at any time.'; out.button = 'Train again'; }
    return out;
  }
}

/** Training steps. ok(event, info) is asked about everything that happens; me = the player did it. */
export const LESSONS = [
  { say: 'Walk around it', key: 'W A S D', pad: 'Left stick', touch: 'Left stick', ok: (e, i) => e === 'walk' && i.far > 45 },
  { say: 'Land three punches in a row', key: 'J, J, J', pad: '[light] x3', touch: 'Punch x3', ok: (e, i) => e === 'hit' && i.me && i.combo >= 3 },
  { say: 'Bring down a heavy slam', key: 'K', pad: '[heavy]', touch: 'Heavy', ok: (e, i) => e === 'hit' && i.me && i.button === 'heavy' },
  { say: (heavy) => heavy ? 'Too heavy to kick, so use your head' : 'Kick it', key: 'L', pad: '[kick]', touch: 'Kick', ok: (e, i) => e === 'hit' && i.me && i.button === 'kick' },
  { say: 'Hold block and take a punch', key: 'F', pad: '[block]', touch: 'Block', hits: true, ok: (e, i) => (e === 'block' || e === 'parry') && !i.me },
  { say: 'Grab it and throw it', key: 'U', pad: '[grab]', touch: 'Grab', ok: (e, i) => e === 'thrown' && i.me },
  { say: 'Use a power', key: '1, 2 or 3', pad: '[p1], [p2] or [p3]', touch: 'A power button', full: true, ok: (e, i) => e === 'cast' && i.me },
  { say: 'Dash out of trouble', key: 'Q', pad: '[dash]', touch: 'Dash', ok: (e) => e === 'dash' },
  { say: 'It is reeling. Get close and end it', key: 'X', pad: '[finish]', touch: 'Finish it', last: true, ok: (e, i) => e === 'finish' && i.me },
];
export const sayOf = (l, data) => typeof l.say === 'function' ? l.say(!CLASSES[data.class].kicks) : l.say;
