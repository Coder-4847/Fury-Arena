// Every power in the game. `type` picks the rule in combat/powers.js, the rest are its numbers.
//   use  = [nearest gap, furthest gap, weight] for the computer opponent
//   look = colour family for effects, pose = how the body throws it, arm = needs a working arm
// Times in seconds, distances in metres. wind-up ends at `fire`, the fighter is free again at `end`.
const p = (type, label, short, cost, cool, o) => ({ type, label, short, cost, cool, range: 60, dmg: 0, look: 'fire', pose: 'flex', ...o });

export const POWERS = {
  // ---- Meridian Vow
  tether: p('tether', 'Gravity tether', 'Tether', 28, 3, { fire: 0.42, end: 1.15, range: 210, dmg: 18, look: 'gravity', arm: true, use: [32, 180, 2] }),
  noonbreak: p('beam', 'Noonbreak', 'Beam', 55, 6, { fire: 0.85, stop: 2.45, end: 2.95, range: 260, dmg: 13, look: 'sun', width: 4.2, use: [21, 170, 2] }),
  orbit: p('nova', 'Orbit slam', 'Orbit', 42, 5, { fire: 1.35, end: 2.1, range: 60, dmg: 118, launch: [44, 21], hop: 17, close: true, lift: true, look: 'gravity', pose: 'slam', arm: true, use: [0, 40, 1.5] }),
  // ---- Iron Cantor
  toll: p('cone', 'Great toll', 'Toll', 40, 6, { fire: 0.8, stop: 0.95, end: 1.6, range: 105, arc: 0.62, dmg: 86, launch: [54, 12], guard: 60, pulse: true, look: 'sonic', pose: 'chest', use: [10, 90, 2] }),
  resonance: p('buff', 'Resonance guard', 'Guard', 34, 14, { fire: 0.5, end: 0.8, last: 7, mod: { take: 0.62, thorns: 16 }, look: 'sonic', use: [0, 70, 1.2] }),
  stompwave: p('nova', 'Shockwave stomp', 'Stomp', 34, 6, { fire: 0.75, end: 1.4, range: 62, dmg: 74, launch: [30, 17], ground: true, look: 'dust', pose: 'stomp', use: [0, 45, 1.6] }),
  // ---- Tallow King
  magma: p('buff', 'Magma fists', 'Magma', 34, 13, { fire: 0.6, end: 0.9, last: 8, mod: { dmg: 1.22, burn: 3 }, look: 'lava', use: [0, 90, 1.4] }),
  molten: p('zone', 'Molten floor', 'Molten', 38, 9, { fire: 0.7, end: 1.3, range: 90, r: 30, last: 6, dps: 13, slow: 0.72, look: 'lava', pose: 'slam', use: [0, 80, 1.5] }),
  vent: p('nova', 'Vent burst', 'Vent', 40, 7, { fire: 0.65, end: 1.2, range: 48, dmg: 82, launch: [58, 14], burn: 4, look: 'lava', use: [0, 28, 2] }),
  // ---- Kestrel Nine
  afterburn: p('charge', 'Afterburner', 'Burner', 30, 4, { fire: 0.28, end: 0.4, speed: 132, max: 0.85, dmg: 62, launch: [36, 12], look: 'jet', pose: 'dash', use: [25, 110, 2] }),
  wingblades: p('bolt', 'Wing blades', 'Blades', 28, 5, { fire: 0.35, end: 0.8, n: 2, gap: 0.14, speed: 135, spread: 0.1, home: 0.9, size: 8, dmg: 32, shot: 'blade', look: 'jet', pose: 'throw', use: [25, 160, 1.7] }),
  stoop: p('dive', 'Stoop dive', 'Stoop', 42, 7, { fire: 0.3, end: 0.6, hop: 44, range: 30, reach: 130, dmg: 96, launch: [40, 14], look: 'jet', pose: 'dive', use: [20, 125, 1.8] }),
  // ---- Dredge Mother
  crane: p('tether', 'Crane arm', 'Crane', 26, 4, { fire: 0.5, end: 1.25, range: 165, dmg: 32, look: 'cable', arm: true, use: [25, 150, 2.4] }),
  wrecker: p('nova', 'Wrecking ball', 'Ball', 44, 7, { fire: 0.95, end: 1.6, range: 52, dmg: 104, launch: [66, 12], ball: true, look: 'dust', pose: 'spin', use: [0, 38, 2] }),
  scrap: p('buff', 'Scrap armor', 'Scrap', 40, 18, { fire: 0.9, end: 1.2, last: 9, heal: 55, mod: { take: 0.7 }, mend: true, look: 'scrap', use: [28, 300, 1.3] }),
  // ---- Lantern Widow
  snare: p('bolt', 'Cable snare', 'Snare', 28, 6, { fire: 0.4, end: 0.85, speed: 150, size: 10, dmg: 26, root: 1.7, shot: 'net', look: 'cable', pose: 'throw', use: [20, 140, 2] }),
  pounceleap: p('dive', 'Wall leap', 'Leap', 34, 6, { fire: 0.28, end: 0.55, hop: 48, range: 27, reach: 145, dmg: 80, launch: [28, 12], look: 'dust', pose: 'dive', use: [25, 135, 1.6] }),
  lampblind: p('cone', 'Nine-lamp flash', 'Flash', 36, 9, { fire: 0.55, stop: 0.7, end: 1.1, range: 120, arc: 0.75, dmg: 30, stun: 0.8, blind: 3.2, pulse: true, look: 'sun', pose: 'chest', use: [0, 100, 1.4] }),
  // ---- Quarry Saint
  piledriver: p('hold', 'Pile driver', 'Driver', 46, 7, { fire: 0.4, end: 0.7, reach: 17, lunge: 24, hop: 46, dmg: 118, launch: [18, 12], look: 'dust', arm: true, use: [0, 26, 2.6] }),
  drill: p('charge', 'Drill charge', 'Drill', 38, 6, { fire: 0.55, end: 0.7, speed: 74, max: 1.3, dmg: 88, launch: [30, 14], look: 'spark', pose: 'dash', use: [20, 95, 1.8] }),
  bedrock: p('buff', 'Bedrock stance', 'Bedrock', 28, 13, { fire: 0.4, end: 0.6, last: 5, mod: { take: 0.5, speed: 0.55, armor: 1 }, look: 'dust', use: [0, 40, 1.2] }),
  // ---- Volt Shepherd
  crook: p('zone', 'Storm crook', 'Storm', 32, 5, { fire: 0.6, end: 1.0, range: 230, at: 'foe', r: 19, delay: 0.62, burst: 70, launch: [14, 12], look: 'volt', pose: 'raise', use: [21, 200, 2] }),
  flock: p('bolt', 'Drone flock', 'Drones', 40, 10, { fire: 0.6, end: 1.0, n: 6, gap: 0.12, speed: 62, spread: 1.1, home: 2.1, loft: 24, life: 5, size: 7, dmg: 18, shot: 'drone', look: 'volt', pose: 'raise', use: [25, 220, 1.6] }),
  chain: p('beam', 'Chain arc', 'Arc', 32, 5, { fire: 0.4, stop: 0.85, end: 1.2, range: 125, dmg: 13, look: 'volt', width: 1.6, jag: true, arm: true, use: [15, 110, 2] }),
  // ---- Glasswing
  cloak: p('buff', 'Refraction cloak', 'Cloak', 32, 13, { fire: 0.3, end: 0.4, last: 4.5, mod: { hide: 1, speed: 1.2, dmg: 1.2 }, look: 'glass', use: [21, 200, 1.4] }),
  decoys: p('buff', 'Decoys', 'Decoys', 30, 14, { fire: 0.3, end: 0.45, last: 9, decoys: 2, mod: {}, look: 'glass', use: [0, 90, 1.4] }),
  prism: p('beam', 'Prism lance', 'Prism', 40, 6, { fire: 0.55, stop: 1.0, end: 1.35, range: 230, dmg: 17, look: 'glass', width: 2.6, use: [21, 190, 2] }),
  // ---- Old Thursday
  rockets: p('bolt', 'Shoulder rockets', 'Rockets', 34, 7, { fire: 0.45, end: 1.2, n: 6, gap: 0.09, speed: 105, spread: 0.34, home: 0.8, loft: 14, size: 6, dmg: 15, shot: 'rocket', look: 'fire', pose: 'chest', use: [28, 190, 2] }),
  lastround: p('bolt', 'Last round', 'Cannon', 48, 10, { fire: 0.95, end: 1.6, speed: 230, size: 9, dmg: 98, launch: [54, 16], shot: 'shell', look: 'fire', pose: 'throw', arm: true, use: [32, 200, 1.4] }),
  haymaker: p('charge', 'Haymaker', 'Haymaker', 36, 6, { fire: 0.7, end: 0.7, speed: 88, max: 0.55, dmg: 104, launch: [62, 18], look: 'spark', pose: 'punch', arm: true, use: [0, 42, 2] }),

  // ==== Kaiju ====
  burrow: p('burrow', 'Burrow charge', '', 40, 11, { dive: 0.7, speed: 66, max: 2.6, tell: 0.42, range: 19, end: 0.9, dmg: 112, look: 'dust', use: [28, 400, 1.2] }),
  quake: p('wave', 'Furrow quake', '', 34, 8, { fire: 0.85, end: 1.7, range: 175, speed: 125, width: 15, dmg: 84, launch: [16, 17], look: 'dust', use: [20, 150, 1.6] }),
  lavavents: p('bolt', 'Lava vents', '', 40, 7, { fire: 0.7, end: 1.4, n: 5, gap: 0.12, speed: 70, lob: true, spread: 26, size: 11, dmg: 27, burn: 2, shot: 'magma', look: 'lava', pose: 'back', use: [20, 170, 2] }),
  ash: p('zone', 'Ash cloud', '', 32, 12, { fire: 0.6, end: 1.1, at: 'self', r: 52, last: 7, dps: 5, blind: 0.6, look: 'ash', pose: 'back', use: [0, 45, 1.2] }),
  acid: p('bolt', 'Acid spit', '', 28, 4, { fire: 0.5, end: 0.95, n: 2, gap: 0.2, speed: 105, lob: true, spread: 6, size: 10, dmg: 36, soft: 5, burn: 3, shot: 'acid', look: 'acid', pose: 'mouth', use: [22, 150, 2.2] }),
  bladder: p('zone', 'Gas bladder', '', 36, 9, { fire: 0.6, end: 1.1, range: 90, r: 34, delay: 1.25, burst: 78, launch: [34, 15], look: 'acid', pose: 'mouth', use: [0, 85, 1.6] }),
  brood: p('bolt', 'Brood pods', '', 42, 11, { fire: 0.8, end: 1.4, n: 5, gap: 0.13, speed: 44, spread: 1.5, home: 1.7, loft: 20, life: 5.5, size: 7, dmg: 26, shot: 'pod', look: 'thorn', pose: 'back', use: [21, 220, 1.6] }),
  quills: p('bolt', 'Quill volley', '', 34, 5, { fire: 0.55, end: 1.1, n: 9, gap: 0.03, speed: 150, spread: 0.5, fan: true, size: 6, dmg: 19, shot: 'quill', look: 'thorn', pose: 'back', use: [12, 120, 2] }),
  snatch: p('hold', 'Snatch and drop', '', 40, 7, { fire: 0.45, end: 0.6, reach: 17, lunge: 40, hop: 66, dmg: 96, drop: true, launch: [14, 4], look: 'wind', use: [0, 40, 2.4] }),
  gale: p('cone', 'Gale beat', '', 30, 6, { fire: 0.5, stop: 1.4, end: 1.8, range: 110, arc: 0.7, dmg: 4, shove: 15, look: 'wind', pose: 'wings', use: [10, 95, 1.6] }),
  lure: p('tether', 'Lure light', '', 30, 6, { fire: 0.7, end: 1.3, range: 150, dmg: 10, slowpull: true, look: 'lure', use: [21, 140, 2.2] }),
  ink: p('zone', 'Blackout ink', '', 34, 11, { fire: 0.45, end: 0.9, at: 'foe', range: 130, r: 42, last: 6, dps: 5, blind: 0.6, look: 'ink', pose: 'mouth', use: [0, 110, 1.5] }),
  concuss: p('cone', 'Concussion horn', '', 34, 7, { fire: 0.7, stop: 0.85, end: 1.4, range: 90, arc: 0.55, dmg: 52, stun: 1.2, guard: 45, pulse: true, look: 'sonic', pose: 'mouth', use: [8, 80, 1.7] }),
  stampede: p('charge', 'Stampede', '', 40, 8, { fire: 0.8, end: 0.8, speed: 96, max: 1.9, dmg: 100, launch: [58, 17], look: 'dust', pose: 'dash', use: [25, 190, 2] }),
  web: p('bolt', 'Web street', '', 28, 6, { fire: 0.45, end: 0.9, n: 3, gap: 0.1, speed: 120, spread: 0.24, fan: true, size: 10, dmg: 16, root: 1.4, shot: 'net', look: 'web', pose: 'mouth', use: [20, 130, 2] }),
  thread: p('tether', 'Building trap', '', 30, 6, { fire: 0.45, end: 1.1, range: 160, dmg: 24, look: 'web', use: [28, 150, 1.6] }),
  freeze: p('cone', 'Freeze breath', '', 42, 7, { fire: 0.7, stop: 1.9, end: 2.3, range: 78, arc: 0.45, dmg: 5.5, chill: 0.11, look: 'ice', pose: 'mouth', use: [0, 65, 2.2] }),
  gauntlets: p('buff', 'Ice gauntlets', '', 32, 14, { fire: 0.6, end: 0.9, last: 8, mod: { dmg: 1.2, take: 0.88 }, look: 'ice', use: [0, 90, 1.3] }),
  splitbite: p('charge', 'Split bite', '', 32, 5, { fire: 0.5, end: 0.7, speed: 72, max: 0.8, dmg: 27, hits: 3, launch: [26, 9], look: 'thorn', pose: 'bite', use: [8, 60, 2.4] }),
  regrow: p('buff', 'Regrow head', '', 46, 20, { fire: 1.0, end: 1.4, last: 4, heal: 85, mend: true, mod: { take: 0.9 }, look: 'thorn', use: [20, 300, 1.2] }),
  discharge: p('nova', 'Discharge', '', 38, 6, { fire: 0.65, end: 1.15, range: 46, dmg: 72, stun: 1.0, look: 'volt', use: [0, 30, 2] }),
  gridsurge: p('wave', 'Grid surge', '', 34, 7, { fire: 0.6, end: 1.2, range: 170, speed: 150, width: 11, lanes: 3, dmg: 58, stun: 0.9, look: 'volt', use: [22, 150, 1.8] }),
  tidal: p('wave', 'Tidal arm', '', 40, 7, { fire: 0.95, end: 1.8, range: 200, speed: 88, width: 27, dmg: 88, launch: [44, 15], look: 'water', use: [15, 180, 2] }),
  whirlpool: p('zone', 'Whirlpool', '', 40, 12, { fire: 0.8, end: 1.4, at: 'foe', range: 190, r: 44, last: 5, dps: 10, pull: 13, slow: 0.7, look: 'water', pose: 'slam', use: [20, 180, 1.6] }),
  barnacle: p('buff', 'Barnacle armor', '', 34, 18, { fire: 0.7, end: 1.1, last: 8, mod: { take: 0.6, armor: 1 }, look: 'water', use: [0, 200, 1] }),
};

export const KIT = {
  meridian: ['tether', 'noonbreak', 'orbit'], cantor: ['toll', 'resonance', 'stompwave'], tallow: ['magma', 'molten', 'vent'], kestrel: ['afterburn', 'wingblades', 'stoop'], dredge: ['crane', 'wrecker', 'scrap'],
  widow: ['snare', 'pounceleap', 'lampblind'], quarry: ['piledriver', 'drill', 'bedrock'], volt: ['crook', 'flock', 'chain'], glasswing: ['cloak', 'decoys', 'prism'], thursday: ['rockets', 'lastround', 'haymaker'],
  harrowmaw: ['burrow', 'quake'], cinderback: ['lavavents', 'ash'], mirelung: ['acid', 'bladder'], thornmother: ['brood', 'quills'], skyrend: ['snatch', 'gale'], gloamjaw: ['lure', 'ink'], bellhorn: ['concuss', 'stampede'],
  silkgrave: ['web', 'thread'], frostgullet: ['freeze', 'gauntlets'], hydravine: ['splitbite', 'regrow'], voltgill: ['discharge', 'gridsurge'], undertow: ['tidal', 'whirlpool', 'barnacle'],
};
