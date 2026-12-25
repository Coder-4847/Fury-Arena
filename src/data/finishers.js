// Finishing moves. A fighter near the end of its hull reels for a moment; whoever closes in then can end it here.
export const FINISH = { at: 0.15, floor: 0.05, daze: 3.2, shake: 0.2, reach: 40, angle: 1.1 };
/** beats = [seconds, what happens]. kill = when it is over for them. */
export const FINISHERS = {
  heart: { label: 'Tear out its heart', done: 'Heart torn out', kill: 4.4, end: 5.7, beats: [[0.55, 'grip'], [1.4, 'plunge'], [2.05, 'wrench'], [2.55, 'wrench'], [3.0, 'tear'], [4.4, 'crush']] },
  core: { label: 'Pull its core', done: 'Core pulled', kill: 4.4, end: 5.7, beats: [[0.55, 'grip'], [1.4, 'plunge'], [2.05, 'wrench'], [2.55, 'wrench'], [3.0, 'tear'], [4.4, 'crush']] },
  skull: { label: 'Smash its head in', done: 'Head smashed', kill: 3.35, end: 4.6, beats: [[1.05, 'smash'], [1.95, 'smash'], [3.35, 'burst']] },
  blast: { label: 'Point blank', done: 'Point blank', kill: 2.7, end: 4.3, beats: [[0.55, 'grip'], [0.8, 'charge'], [2.7, 'fire']] },
  maul: { label: 'Maul', done: 'Mauled', kill: 3.1, end: 4.6, beats: [[0.75, 'bite'], [1.5, 'shake'], [2.1, 'shake'], [3.1, 'rend']] },
};
/** What this fighter can do to that one, in the order neutral, back, sideways. */
export function finishersFor(c, f) {
  const head = !f.lost('head') || f.kaiju, out = []; if (!c.hands || (c.kaiju && c.armless)) return ['maul'];
  if (!c.armless) out.push(f.kaiju ? 'heart' : 'core'); if (head) out.push('skull'); if (!c.armless && !c.kaiju) out.push('blast'); return out.length ? out : ['skull'];
}
export const chosen = (list, cmd) => cmd.back ? list[1] || list[0] : cmd.side ? list[2] || list[0] : list[0];
