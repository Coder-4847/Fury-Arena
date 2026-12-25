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
  'knee strike': st('KR', [0.24, 0.12, 0.1, 0.34], 42, { W: [-8, 20, -4], F: [0, 6, 4], tip: 'knee', aim: 'gut', reach: 20, ideal: 4, lunge: 16, poise: 24, push: 16, body: [{ lean: 0.1, drop: 2 }, { lean: -0.16, twist: 0.35 }] }),
  // ---- any robot with two arms
  'double punch': st('R', [0.36, 0.13, 0.12, 0.42], 56, { W: [-13, 50, -8], F: [0, 0, 6], both: true, span: 9, aim: 'chest', poise: 34, push: 44, lunge: 18, body: [{ lean: -0.16, drop: 4 }, { lean: 0.36, drop: 3 }] }),
  'fist bump': st('R', [0.45, 0.12, 0.35, 0.3], 0, { taunt: true, W: [-24, 54, 14], T: [-5, 52, 21], F: [0, 0, 0], both: true, span: 5, lunge: 0, body: [{ lean: -0.12, drop: 2 }, { lean: 0.08, drop: 4 }] }),
  // ---- heavy frames: no kicks, so the weight comes down instead
  'double hammer': st('R', [0.56, 0.18, 0.22, 0.6], 86, { W: [-8, 92, -12], M: [-8, 98, 18], F: [2, -20, 0], both: true, span: 12, poise: 56, launch: 10, push: 22, armor: true, shock: 1.1, body: [{ lean: -0.36, drop: 1 }, { lean: 0.58, drop: 10 }] }),
  'ground pound': st('R', [0.6, 0.16, 0.24, 0.6], 64, { W: [-10, 88, 6], T: [-9, 5, 26], F: [0, 0, 0], both: true, span: 18, reach: 34, ideal: 18, lunge: 4, arc: 3.2, low: true, aim: 'shin', poise: 60, launch: 14, push: 26, armor: true, shock: 1.6, body: [{ lean: -0.3, drop: 0 }, { lean: 0.95, drop: 17 }] }),
  headbutt: st('H', [0.3, 0.12, 0.1, 0.36], 44, { reach: 18, ideal: 3, lunge: 18, poise: 34, push: 20, body: [{ lean: -0.4, drop: 2 }, { lean: 0.66, drop: 5 }] }),
  // ---- upright kaiju
  'claw jab': st('L', [0.22, 0.11, 0.08, 0.3], 26, { W: [17, 60, 2], F: [0, -2, 4], reach: 28, poise: 11, aim: 'chest', body: [{ twist: 0.3, jaw: 0.2 }, { twist: -0.6, lean: 0.16, jaw: 0.5 }] }),
  'rising claw': st('R', [0.4, 0.16, 0.16, 0.46], 54, { W: [-20, 22, 6], M: [-16, 34, 28], F: [4, 20, -2], poise: 34, launch: 17, push: 20, body: [{ twist: -0.55, lean: 0.4, drop: 10 }, { twist: 0.6, lean: -0.2, jaw: 1 }] }),
  'cross chop': st('R', [0.4, 0.16, 0.14, 0.46], 56, { W: [9, 90, -4], M: [-2, 94, 24], F: [-12, -24, 0], poise: 32, push: 22, turn: -1, body: [{ twist: 0.6, lean: -0.16 }, { twist: -0.5, lean: 0.36, drop: 6, jaw: 0.6 }] }),
  barge: st('B', [0.32, 0.3, 0.14, 0.5], 52, { reach: 21, ideal: 0, lunge: 42, poise: 34, push: 52, armor: true, aim: 'chest', body: [{ twist: 0.4, lean: 0.14, drop: 4 }, { twist: -0.9, lean: 0.46, drop: 6, jaw: 0.4 }] }),
  roar: st('H', [0.4, 0.25, 0.75, 0.3], 0, { taunt: true, lunge: 0, body: [{ neck: 0.45, lean: 0.35, drop: 6, jaw: 0.1 }, { neck: -0.75, lean: -0.3, rear: 0.45, jaw: 1 }] }),
  swipe: st('R', [0.34, 0.16, 0.12, 0.42], 40, { W: [-30, 66, -4], M: [-34, 60, 30], F: [24, -14, 0], pole: 'out', reach: 27, lunge: 18, ideal: 10, arc: 1.1, poise: 22, push: 18, turn: 1, aim: 'chest', body: [{ twist: -0.7, side: -0.06, jaw: 0.3 }, { twist: 0.85, lean: 0.2, drop: 3, jaw: 0.7 }] }),
  'back swipe': st('L', [0.3, 0.16, 0.12, 0.44], 42, { W: [30, 62, -4], M: [34, 58, 30], F: [-24, -10, 0], pole: 'out', reach: 27, lunge: 18, ideal: 10, arc: 1.1, poise: 22, push: 18, turn: -1, aim: 'chest', body: [{ twist: 0.7, side: 0.06, jaw: 0.3 }, { twist: -0.85, lean: 0.2, drop: 3, jaw: 0.7 }] }),
  maul: st('R', [0.56, 0.18, 0.2, 0.62], 76, { W: [-14, 92, -10], M: [-12, 96, 22], F: [2, -24, 0], both: true, span: 16, lunge: 20, poise: 50, launch: 9, push: 20, armor: true, shock: 1.1, body: [{ lean: -0.36, jaw: 1 }, { lean: 0.56, drop: 10, jaw: 0.5 }] }),
  'lunging bite': st('H', [0.42, 0.14, 0.2, 0.5], 54, { reach: 22, ideal: 3, lunge: 32, poise: 28, push: 16, body: [{ lean: -0.26, neck: -0.4, jaw: 1, drop: 3 }, { lean: 0.6, neck: 0.3, jaw: 0, drop: 6 }] }),
  gore: st('H', [0.5, 0.2, 0.18, 0.6], 66, { reach: 22, ideal: 0, lunge: 44, poise: 48, launch: 16, push: 36, armor: true, aim: 'gut', body: [{ lean: 0.5, neck: 0.5, drop: 8 }, { lean: 0.3, neck: -0.6, drop: 4 }] }),
  stomp: st('KR', [0.5, 0.18, 0.18, 0.58], 58, { W: [-8, 34, 16], T: [-7, 6, 24], F: [0, 0, 0], reach: 26, ideal: 12, lunge: 8, low: true, aim: 'shin', poise: 44, launch: 9, push: 20, arc: 1.6, shock: 1.3, body: [{ lean: -0.2 }, { lean: 0.28, drop: 5 }] }),
  'tail lash': st('T', [0.44, 0.3, 0.18, 0.56], 54, { reach: 40, ideal: 24, lunge: 0, arc: 3.2, push: 40, poise: 34, launch: 8, aim: 'gut', spin: true, body: [{ twist: 0.4, tail: 0.9, drop: 5, lean: 0.2 }, { twist: -0.3, tail: -0.9, drop: 5, lean: 0.26 }] }),
  pounce: st('B', [0.5, 0.42, 0.18, 0.66], 74, { reach: 22, ideal: 0, lunge: 58, hop: 20, air: true, poise: 50, push: 30, launch: 10, armor: true, aim: 'chest', shock: 1.2, body: [{ lean: 0.4, drop: 13, jaw: 0.4 }, { lean: 0.5, drop: 2, jaw: 1 }] }),
  talon: st('KR', [0.24, 0.16, 0.12, 0.44], 48, { W: [-7, 36, 6], M: [-9, 56, 22], F: [2, -14, 4], reach: 32, ideal: 20, lunge: 20, hop: 16, air: true, poise: 28, push: 26, launch: 9, aim: 'chest', body: [{ lean: 0.2, drop: 5 }, { lean: -0.4, jaw: 1 }] }),
  // ---- with a torn-up building overhead. T = fixed end point in own space, span = hand spacing
  'building smash': st('R', [0.46, 0.2, 0.22, 0.6], 92, { prop: 'smash', W: [-13, 92, -16], M: [-13, 104, 16], T: [-13, 52, 27], F: [0, -10, 0], span: 26, both: true, reach: 38, ideal: 26, lunge: 16, arc: 1, poise: 80, launch: 12, push: 28, armor: true, shock: 1.3, body: [{ lean: -0.34, drop: 1 }, { lean: 0.5, drop: 9 }] }),
  'building hurl': st('R', [0.42, 0.18, 0.16, 0.5], 84, { prop: 'hurl', W: [-13, 88, -18], M: [-13, 102, 6], T: [-13, 82, 24], F: [0, -14, 6], span: 26, both: true, lunge: 5, ideal: 0, body: [{ lean: -0.4, drop: 3 }, { lean: 0.42, drop: 5 }] }),
  // ---- four-legged kaiju
  snap: st('H', [0.26, 0.1, 0.1, 0.34], 28, { reach: 20, ideal: 3, lunge: 16, poise: 13, aim: 'chest', body: [{ neck: -0.25, jaw: 0.8 }, { neck: 0.2, thrust: 0.7, jaw: 0 }] }),
  'skull swat': st('H', [0.4, 0.17, 0.14, 0.46], 48, { reach: 22, ideal: 4, lunge: 14, arc: 1.3, poise: 26, push: 38, turn: 1, aim: 'chest', body: [{ twist: 0.8, neck: 0.1, drop: 4 }, { twist: -0.85, neck: -0.1, thrust: 0.5 }] }),
  'fore stomp': st('FR', [0.5, 0.16, 0.18, 0.5], 52, { W: [-14, 62, 26], T: [-11, 6, 40], F: [0, 0, 0], reach: 23, ideal: 7, lunge: 12, low: true, arc: 1.3, aim: 'shin', poise: 36, shock: 1.1, body: [{ rear: 0.75, neck: -0.2, jaw: 0.6 }, { rear: 0.02, neck: 0.3, drop: 5 }] }),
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

export const BASE_STRIKES = ['jab', 'cross', 'hook', 'uppercut', 'body blow', 'overhead slam', 'elbow', 'shoulder charge', 'backhand', 'double punch', 'fist bump'];
export const KICK_STRIKES = ['front kick', 'roundhouse', 'low sweep', 'axe kick', 'flying knee', 'knee strike'];
export const HEAVY_STRIKES = ['double hammer', 'ground pound', 'headbutt'];
export const KAIJU_STRIKES = ['claw rake', 'claw rake back', 'bite', 'plough toss', 'tail whip', 'ram', 'body slam', 'snap', 'skull swat', 'fore stomp', 'roar'];
export const BRUTE_STRIKES = ['swipe', 'back swipe', 'maul', 'lunging bite', 'gore', 'stomp', 'tail lash', 'pounce', 'talon', 'claw jab', 'rising claw', 'cross chop', 'barge', 'roar'];

/** Which strikes a fighter may use. Kicks belong to frames that can balance on one leg. */
export function strikesFor(f, classes) {
  if (f.plan === 'beast') return KAIJU_STRIKES; if (f.plan === 'brute') return BRUTE_STRIKES;
  return [...BASE_STRIKES, ...(classes[f.class].kicks ? KICK_STRIKES : HEAVY_STRIKES)];
}

/** Repeating a button walks through one of these. Each new string takes the next one, so mashing never looks the same twice. */
const HANDS = [['jab', 'cross', 'hook', 'uppercut'], ['jab', 'body blow', 'elbow', 'double punch'], ['cross', 'hook', 'backhand', 'uppercut']], LEGS = [['front kick', 'roundhouse', 'axe kick'], ['knee strike', 'roundhouse', 'front kick']];
const hand = new Set(HANDS.flat()), next = (R, last) => { const i = R.indexOf(last); return R[i < 0 || i === R.length - 1 ? 0 : i + 1]; };
/** Turns a button plus what the body is doing into a strike. `last` is the strike being chained from. */
export function pickStrike(btn, { fwd = false, back = false, side = false, run = false, air = false, kicks = true, last = null, route = 0 } = {}) {
  if (btn === 'kick') {
    if (!kicks) return air ? null : run ? 'shoulder charge' : back || last === 'headbutt' ? 'ground pound' : 'headbutt';
    if (air || run) return 'flying knee'; if (back) return 'low sweep'; if (hand.has(last)) return 'roundhouse'; return next(LEGS[route % LEGS.length], last);
  }
  if (air) return kicks ? 'flying knee' : null;
  if (run) return 'shoulder charge';
  if (btn === 'heavy') return back ? 'uppercut' : last === 'body blow' ? 'uppercut' : hand.has(last) ? 'body blow' : fwd ? 'double punch' : kicks ? 'overhead slam' : 'double hammer';
  if (side && !last) return 'backhand'; if (fwd && last === 'cross') return 'elbow'; return next(HANDS[route % HANDS.length], last);
}

/** The same blow thrown with the other side of the body, for when an arm or leg is gone. */
const FLIP = { L: 'R', R: 'L', KL: 'KR', KR: 'KL', FL: 'FR', FR: 'FL' }, FLIPPED = {};
export function mirror(s) {
  if (!FLIP[s.limb]) return s; if (FLIPPED[s.id]) return FLIPPED[s.id];
  const x = (p) => p && [-p[0], p[1], p[2]], body = s.body.map((b) => ({ ...b, twist: -(b.twist || 0), side: -(b.side || 0) }));
  return FLIPPED[s.id] = { ...s, limb: FLIP[s.limb], W: x(s.W), M: x(s.M), T: x(s.T), F: x(s.F), turn: -(s.turn || 0), body, mirrored: true };
}
