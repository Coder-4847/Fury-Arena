import { TRIM } from './trim.js';
// Weight class decides what a body can physically do. Everything else is per machine.
// Kicks need balance on one leg: only frames light enough to recover get them.
export const CLASSES = {
  light:  { label: 'Light',       kicks: true,  accel: 1.35, turn: 2.6, step: 0.88, shake: 0.65, jump: 1.2 },
  medium: { label: 'Medium',      kicks: true,  accel: 1.0,  turn: 2.0, step: 1.0,  shake: 1.0,  jump: 1.0 },
  heavy:  { label: 'Heavy',       kicks: false, accel: 0.75, turn: 1.5, step: 1.12, shake: 1.35, jump: 0.78 },
  super:  { label: 'Super heavy', kicks: false, accel: 0.6,  turn: 1.2, step: 1.22, shake: 1.6,  jump: 0.62 },
};

// Ratings run 1-10. Every fighter spends the same budget, so nobody is simply better.
export const STAT_KEYS = ['armor', 'power', 'speed', 'reach', 'energy'];
export const STAT_BUDGET = 30;

/** Turns ratings and class into the numbers the simulation uses. */
export function tune(f) {
  const c = CLASSES[f.class], s = f.stats, trim = TRIM[f.id] || 1;
  return {
    hull: Math.round((890 + s.armor * 56) * trim * (f.boss ? 1.15 : 1)),
    damage: (0.84 + s.power * 0.033) * trim,
    tempo: 0.88 + s.speed * 0.022,
    walk: 20 + s.speed * 2.2,
    run: 46 + s.speed * 5.2,
    accel: 46 * c.accel,
    turn: c.turn * 1.3,
    strideTime: c.step,
    reach: 0.85 + s.reach * 0.03,
    reactor: 60 + s.energy * 8,
    recharge: 7 + s.energy,
    jump: 46 * c.jump,
    shake: c.shake,
    kicks: c.kicks,
  };
}
