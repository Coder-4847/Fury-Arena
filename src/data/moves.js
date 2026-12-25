// Strike vocabulary. A strike is a path for one limb plus a curve for the body behind it.
// Times are seconds: wind (load up), hit (travel to contact), hold (follow through), rec (recover).
// W = wound-up limb position, M = optional mid point that bends the path, F = follow-through offset.
// Points are metres in the attacker's own space: +x its left, +y up, +z forward.
// body: [at wind-up, at contact] for twist (+ brings the right side forward), lean, side, drop.
const st = (limb, [wind, hit, hold, rec], dmg, o) => ({ limb, wind, hit, hold, rec, dmg, stun: 0.38, push: 14, poise: 14, reach: 29, lunge: 14, ideal: 16, arc: 0.8, aim: 'head', body: [{}, {}], ...o });

export const STRIKES = {
  // ---- hands
  jab: st('L', [0.2, 0.1, 0.06, 0.26], 22, { W: [11, 59, 7], F: [0, 0, 3], poise: 9, stun: 0.32, body: [{ twist: 0.24, lean: -0.03 }, { twist: -0.55, lean: 0.12, drop: 1 }] }),
  cross: st('R', [0.26, 0.11, 0.08, 0.32], 32, { W: [-15, 58, -5], F: [2, -1, 5], push: 20, body: [{ twist: -0.5, lean: -0.05, drop: 1 }, { twist: 0.82, lean: 0.2, drop: 2 }] }),
  hook: st('L', [0.32, 0.15, 0.1, 0.36], 42, { W: [25, 58, -2], M: [31, 64, 24], F: [-13, 0, -2], pole: 'out', poise: 20, push: 18, turn: -1, body: [{ twist: 0.72, side: 0.08, drop: 2.5 }, { twist: -0.92, side: -0.1, lean: 0.08, drop: 1 }] }),
  uppercut: st('R', [0.38, 0.15, 0.16, 0.46], 58, { W: [-12, 32, 5], M: [-7, 36, 26], F: [2, 17, -1], poise: 40, launch: 21, push: 24, body: [{ twist: -0.5, lean: 0.34, drop: 9 }, { twist: 0.6, lean: -0.2, drop: -1 }] }),
  'body blow': st('R', [0.27, 0.12, 0.1, 0.32], 38, { W: [-17, 43, -4], M: [-17, 43, 12], F: [2, 1, 5], aim: 'gut', poise: 22, body: [{ twist: -0.55, lean: 0.12, drop: 4 }, { twist: 0.75, lean: 0.3, side: 0.08, drop: 6 }] }),
  'overhead slam': st('R', [0.52, 0.17, 0.2, 0.6], 78, { W: [-13, 90, -9], M: [-9, 92, 20], F: [3, -18, 2], poise: 46, launch: 9, push: 12, armor: true, both: true, shock: 0.8, body: [{ twist: -0.28, lean: -0.3, drop: -1 }, { twist: 0.24, lean: 0.52, drop: 8 }] }),
  elbow: st('R', [0.22, 0.12, 0.1, 0.32], 40, { W: [-19, 58, -6], M: [-19, 63, 10], F: [7, 0, 0], tip: 'elbow', pole: 'out', reach: 19, ideal: 6, poise: 24, body: [{ twist: -0.55, drop: 1 }, { twist: 1.15, lean: 0.14, drop: 2 }] }),
  'shoulder charge': st('B', [0.2, 0.3, 0.12, 0.46], 60, { reach: 21, ideal: 0, lunge: 46, poise: 44, push: 46, launch: 11, armor: true, aim: 'chest', body: [{ twist: 0.35, lean: 0.12, drop: 3 }, { twist: -1.0, lean: 0.46, drop: 5 }] }),
  backhand: st('R', [0.3, 0.15, 0.14, 0.38], 44, { W: [12, 60, 12], M: [-2, 65, 33], F: [-17, 2, -5], pole: 'down', arc: 1.5, poise: 22, turn: -1, body: [{ twist: 0.65 }, { twist: -0.5, lean: 0.05 }] }),
  // ---- legs: light and medium frames only
  'front kick': st('KR', [0.32, 0.14, 0.1, 0.42], 46, { W: [-6, 34, 12], F: [0, 1, 7], aim: 'gut', reach: 32, ideal: 21, lunge: 8, push: 46, poise: 28, body: [{ lean: 0.08, drop: 1 }, { lean: -0.3, twist: 0.25 }] }),
  roundhouse: st('KR', [0.38, 0.18, 0.13, 0.5], 62, { W: [-24, 28, -9], M: [-31, 54, 19], F: [18, 0, -3], aim: 'chest', reach: 31, ideal: 19, lunge: 8, poise: 38, push: 32, launch: 10, turn: 1, body: [{ twist: -0.6, side: 0.05 }, { twist: 0.9, side: -0.4, lean: -0.1 }] }),
  'low sweep': st('KR', [0.32, 0.18, 0.12, 0.46], 34, { W: [-23, 9, -4], M: [-23, 7, 24], F: [22, 0, 2], aim: 'shin', reach: 30, ideal: 17, lunge: 6, poise: 55, launch: 5, low: true, arc: 1.2, body: [{ twist: -0.5, drop: 10, lean: 0.2 }, { twist: 0.7, drop: 13, lean: 0.24 }] }),
  'axe kick': st('KR', [0.52, 0.16, 0.16, 0.6], 74, { W: [-7, 80, 25], F: [0, -26, 0], reach: 31, ideal: 20, lunge: 8, poise: 48, launch: 6, shock: 0.8, body: [{ lean: -0.36 }, { lean: 0.22, drop: 5 }] }),
  'flying knee': st('KR', [0.17, 0.18, 0.16, 0.42], 56, { W: [-6, 22, -6], F: [0, 10, 5], tip: 'knee', aim: 'chest', reach: 20, ideal: 2, lunge: 40, hop: 21, air: true, poise: 36, launch: 13, push: 30, body: [{ lean: 0.24, drop: 4 }, { lean: -0.12, twist: 0.3 }] }),
  // ---- with a torn-up building overhead. T = fixed end point in own space, span = hand spacing
  'building smash': st('R', [0.46, 0.2, 0.22, 0.6], 92, { prop: 'smash', W: [-13, 92, -16], M: [-13, 104, 16], T: [-13, 52, 27], F: [0, -10, 0], span: 26, both: true, reach: 38, ideal: 26, lunge: 16, arc: 1, poise: 80, launch: 12, push: 28, armor: true, shock: 1.3, body: [{ lean: -0.34, drop: 1 }, { lean: 0.5, drop: 9 }] }),
  'building hurl': st('R', [0.42, 0.18, 0.16, 0.5], 84, { prop: 'hurl', W: [-13, 88, -18], M: [-13, 102, 6], T: [-13, 82, 24], F: [0, -14, 6], span: 26, both: true, lunge: 5, ideal: 0, body: [{ lean: -0.4, drop: 3 }, { lean: 0.42, drop: 5 }] }),
  // ---- kaiju
  'claw rake': st('FL', [0.42, 0.17, 0.14, 0.46], 44, { W: [28, 62, 14], M: [30, 58, 46], F: [-22, -12, 2], reach: 24, ideal: 8, lunge: 18, arc: 1.0, poise: 24, aim: 'chest', body: [{ rear: 0.5, twist: 0.3, jaw: 0.4 }, { rear: 0.26, twist: -0.42, jaw: 0.7 }] }),
  'claw rake back': st('FR', [0.32, 0.17, 0.14, 0.5], 44, { W: [-28, 62, 14], M: [-30, 58, 46], F: [22, -12, 2], reach: 24, ideal: 8, lunge: 18, arc: 1.0, poise: 24, aim: 'chest', body: [{ rear: 0.5, twist: -0.3, jaw: 0.4 }, { rear: 0.26, twist: 0.42, jaw: 0.7 }] }),
  bite: st('H', [0.46, 0.14, 0.26, 0.5], 56, { reach: 20, ideal: 2, lunge: 30, poise: 26, aim: 'chest', body: [{ neck: -0.45, jaw: 1, rear: 0.12, drop: 3 }, { neck: 0.3, thrust: 1, jaw: 0.1, rear: 0.12 }] }),
  'plough toss': st('H', [0.6, 0.2, 0.2, 0.62], 70, { reach: 21, ideal: 0, lunge: 30, launch: 24, push: 22, poise: 60, armor: true, aim: 'gut', body: [{ neck: 0.62, jaw: 0.55, drop: 9 }, { neck: -0.85, jaw: 0.3, rear: 0.5, thrust: 0.6 }] }),
  'tail whip': st('T', [0.46, 0.3, 0.2, 0.6], 56, { reach: 42, ideal: 24, lunge: 0, arc: 3.2, push: 42, poise: 36, launch: 8, aim: 'gut', spin: true, body: [{ twist: 0.3, tail: 0.9, drop: 4 }, { twist: -0.2, tail: -0.9, drop: 4 }] }),
  ram: st('H', [0.55, 0.5, 0.16, 0.7], 64, { reach: 16, ideal: 0, lunge: 74, push: 54, launch: 12, poise: 50, armor: true, aim: 'gut', body: [{ neck: 0.45, drop: 5, jaw: 0.2 }, { neck: 0.25, thrust: 0.5, drop: 4 }] }),
  'body slam': st('B', [0.78, 0.24, 0.24, 0.8], 88, { reach: 25, ideal: 4, lunge: 24, launch: 7, push: 20, poise: 60, armor: true, arc: 1.4, aim: 'chest', shock: 1.4, body: [{ rear: 1, neck: -0.35, jaw: 1 }, { rear: -0.06, neck: 0.2, drop: 8, jaw: 0.6 }] }),
};
for (const id in STRIKES) { STRIKES[id].id = id; STRIKES[id].total = STRIKES[id].wind + STRIKES[id].hit + STRIKES[id].hold + STRIKES[id].rec; }
export const THROW = { id: 'throw', reach: 14, lunge: 13, wind: 0.32, hold: 1.0, rec: 0.55, dmg: 96, ideal: 2 };

export const PRY = { rip: 0.62, end: 1.35 };
/** What a falling city does to whoever is under it: per 10 m cell, with a ceiling so it never decides a fight alone. */
export const RUBBLE = { cell: 3.4, cap: 72, floor: 22 };

export const BASE_STRIKES = ['jab', 'cross', 'hook', 'uppercut', 'body blow', 'overhead slam', 'elbow', 'shoulder charge', 'backhand'];
export const KICK_STRIKES = ['front kick', 'roundhouse', 'low sweep', 'axe kick', 'flying knee'];
export const HEAVY_STRIKES = ['double-fist hammer', 'ground pound', 'bear hug', 'headbutt'];          // animated in Phase 4 with the first heavy frame
export const KAIJU_STRIKES = ['claw rake', 'claw rake back', 'bite', 'plough toss', 'tail whip', 'ram', 'body slam'];

/** Powers: cost in reactor energy. fire = when it goes off, end = full length. */
export const POWERS = {
  tether: { label: 'Gravity tether', cost: 28, fire: 0.42, end: 1.15, range: 210, dmg: 18, cool: 3 },
  noonbreak: { label: 'Noonbreak', cost: 55, fire: 0.85, stop: 2.45, end: 2.95, range: 260, dmg: 13, cool: 6 },
  orbit: { label: 'Orbit slam', cost: 42, fire: 1.35, end: 2.1, range: 60, dmg: 118, cool: 5 },
  burrow: { label: 'Burrow charge', cost: 40, dive: 0.7, speed: 66, max: 2.6, tell: 0.42, range: 19, end: 0.9, dmg: 112, cool: 11 },
  quake: { label: 'Furrow quake', cost: 34, fire: 0.85, end: 1.7, range: 175, speed: 125, width: 15, dmg: 84, cool: 8 },
};
export const KIT = { meridian: ['tether', 'noonbreak', 'orbit'], harrowmaw: ['burrow', 'quake'] };

/** Which strikes a fighter may use. Kicks belong to frames that can balance on one leg. */
export function strikesFor(f, classes) {
  if (f.kind === 'kaiju') return KAIJU_STRIKES;
  return [...BASE_STRIKES, ...(classes[f.class].kicks ? KICK_STRIKES : HEAVY_STRIKES)];
}

const HANDS = ['jab', 'cross', 'hook', 'uppercut'], LEGS = ['front kick', 'roundhouse', 'axe kick'];
/** Turns a button plus what the body is doing into a strike. `last` is the strike being chained from. */
export function pickStrike(btn, { fwd = false, back = false, side = false, run = false, air = false, kicks = true, last = null } = {}) {
  if (btn === 'kick') {
    if (!kicks) return null;
    if (air || run) return 'flying knee'; if (back) return 'low sweep'; if (HANDS.includes(last)) return 'roundhouse';
    const i = LEGS.indexOf(last); return LEGS[i < 0 || i === LEGS.length - 1 ? 0 : i + 1];
  }
  if (air) return kicks ? 'flying knee' : null;
  if (run) return 'shoulder charge';
  if (btn === 'heavy') return back ? 'uppercut' : HANDS.includes(last) ? 'body blow' : last === 'body blow' ? 'uppercut' : 'overhead slam';
  if (side && !last) return 'backhand'; if (fwd && last === 'cross') return 'elbow';
  const i = HANDS.indexOf(last); return HANDS[i < 0 || i === HANDS.length - 1 ? 0 : i + 1];
}
