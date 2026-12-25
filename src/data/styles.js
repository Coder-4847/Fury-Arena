// How each computer fighter likes to fight.
// Strings: [longest useful gap, weight, strikes in order, shortest useful gap].
const BOXER = [[15, 4, ['jab', 'cross', 'hook', 'uppercut']], [16, 3, ['jab', 'body blow', 'elbow']], [16, 2, ['body blow', 'hook']], [16, 2, ['cross', 'hook', 'backhand']], [22, 1.5, ['overhead slam']], [22, 1.6, ['double punch']], [46, 1.4, ['shoulder charge'], 18], [16, 1.4, ['backhand', 'cross']]];
const KICKER = [[19, 2, ['front kick', 'roundhouse']], [18, 1.6, ['low sweep']], [18, 1.4, ['roundhouse', 'axe kick']], [17, 2, ['knee strike', 'roundhouse']], [16, 1.6, ['jab', 'cross', 'roundhouse']], [42, 1.2, ['flying knee'], 18]];
const HEAVY = [[15, 3, ['jab', 'cross', 'body blow']], [15, 2, ['hook', 'uppercut']], [20, 2, ['double hammer']], [18, 2, ['headbutt', 'body blow']], [26, 1.5, ['ground pound']], [22, 2, ['double punch']], [46, 1.2, ['shoulder charge'], 20], [16, 1.6, ['backhand', 'cross']]];
const BEAST = [[20, 3, ['claw rake', 'claw rake back']], [22, 3, ['snap', 'snap', 'claw rake']], [30, 2, ['bite']], [22, 2, ['skull swat']], [20, 2, ['fore stomp']], [24, 1.4, ['claw rake', 'skull swat', 'bite']], [26, 1, ['plough toss']], [34, 1.6, ['tail whip'], 12], [26, 1, ['body slam']], [80, 1, ['ram'], 34]];
const BRUTE = [[20, 3, ['swipe', 'back swipe']], [20, 3, ['claw jab', 'swipe']], [20, 2, ['claw jab', 'claw jab', 'rising claw']], [22, 2, ['cross chop']], [30, 2, ['lunging bite'], 10], [22, 1.4, ['maul']], [18, 1.4, ['stomp']], [28, 1.4, ['tail lash'], 12], [48, 1.3, ['barge'], 20], [52, 1, ['gore'], 26]];
/** Turns up a fighter's favourites and drops what does not suit it. */
const fav = (base, more, never = []) => [...base.filter((o) => !never.includes(o[2][0])), ...more];
const STRINGS = {
  meridian: fav([...BOXER, ...KICKER], [[16, 3, ['jab', 'cross', 'uppercut']]]),
  cantor: fav(HEAVY, [[26, 3, ['ground pound']], [18, 2, ['headbutt', 'headbutt']]], ['shoulder charge']),
  tallow: fav(HEAVY, [[20, 4, ['double hammer']], [22, 3, ['hook', 'double punch']]], ['shoulder charge']),
  kestrel: fav([...KICKER, ...KICKER], [[17, 3, ['knee strike', 'front kick']], [16, 2, ['jab', 'jab']], [42, 2, ['flying knee'], 18]]),
  dredge: fav(HEAVY, [[16, 4, ['backhand', 'hook', 'backhand']], [46, 2, ['shoulder charge'], 22]], ['headbutt']),
  widow: fav(KICKER, [[18, 4, ['low sweep']], [16, 3, ['jab', 'elbow']]], ['front kick']),
  quarry: fav(HEAVY, [[18, 4, ['headbutt', 'body blow', 'uppercut']], [15, 3, ['body blow', 'body blow']]]),
  volt: fav(BOXER, [[19, 3, ['front kick']], [16, 2, ['backhand', 'front kick']]], ['overhead slam', 'shoulder charge']),
  glasswing: fav(KICKER, [[16, 3, ['jab', 'elbow', 'roundhouse']], [16, 3, ['backhand', 'low sweep']]]),
  thursday: fav(BOXER, [[16, 5, ['hook', 'hook', 'uppercut']], [16, 3, ['body blow', 'body blow', 'overhead slam']], [18, 2, ['knee strike', 'elbow']]]),
  harrowmaw: fav(BEAST, [[24, 3, ['snap', 'plough toss']], [22, 2, ['skull swat', 'skull swat']]]),
  thornmother: fav(BEAST, [[34, 4, ['tail whip'], 12], [20, 2, ['fore stomp', 'claw rake']]], ['ram', 'plough toss']),
  gloamjaw: fav(BEAST, [[22, 4, ['snap', 'snap', 'bite']], [32, 3, ['bite', 'snap']]], ['ram', 'fore stomp']),
  bellhorn: fav(BEAST, [[22, 4, ['skull swat', 'plough toss']], [90, 2, ['ram'], 34], [20, 3, ['fore stomp', 'skull swat']]], ['snap', 'tail whip']),
  silkgrave: fav(BEAST, [[20, 4, ['claw rake', 'claw rake back', 'claw rake']], [20, 3, ['fore stomp', 'fore stomp']]], ['plough toss', 'ram', 'skull swat']),
  hydravine: fav(BEAST, [[32, 4, ['bite', 'snap', 'bite']], [22, 4, ['snap', 'skull swat', 'snap']]], ['body slam', 'ram']),
  cinderback: fav(BRUTE, [[22, 4, ['maul']], [20, 2, ['stomp', 'cross chop']]], ['gore']),
  mirelung: fav(BRUTE, [[28, 4, ['tail lash'], 10], [30, 2, ['claw jab', 'lunging bite']]], ['gore', 'maul']),
  skyrend: fav([[34, 3, ['talon']], [20, 3, ['swipe', 'back swipe']], [20, 3, ['claw jab', 'claw jab', 'talon']], [30, 2, ['lunging bite']], [62, 1.4, ['pounce'], 26], [26, 1.6, ['tail lash']], [22, 2, ['rising claw']]], []),
  frostgullet: [[20, 3, ['swipe', 'back swipe', 'double hammer']], [20, 2, ['double hammer']], [26, 1.6, ['ground pound']], [18, 3, ['hook', 'uppercut']], [18, 3, ['claw jab', 'hook']], [60, 1, ['pounce'], 28], [18, 1.6, ['headbutt']], [22, 2, ['cross chop']], [48, 1.4, ['barge'], 20]],
  voltgill: fav(BRUTE, [[20, 4, ['claw jab', 'claw jab', 'back swipe']], [28, 3, ['tail lash', 'claw jab'], 10]], ['maul', 'stomp', 'gore']),
  undertow: fav(BRUTE, [[22, 3, ['maul']], [20, 3, ['stomp', 'swipe']]], ['claw jab', 'gore']),
};
export const styleOf = (d) => STRINGS[d.id] || (d.plan === 'robot' ? BOXER : d.plan === 'beast' ? BEAST : BRUTE);

/** What a fighter can be up to, and for how long. The brain moves between these; see combat/ai.js. */
export const MOODS = { press: [1.8, 3.6], stalk: [1.8, 3.6], bait: [1.6, 3.2], rush: [1.4, 2.4], flank: [1.6, 3], zone: [2, 3.6], rest: [1.2, 2], retreat: [0.9, 1.7] };
//                press stalk bait rush flank zone rest retreat
const M = (...w) => Object.fromEntries(Object.keys(MOODS).map((k, i) => [k, w[i]]));
const TEMPER = {
  meridian: M(3, 2, 2, 1.5, 1.5, 2, 0.6, 1), cantor: M(2.5, 3, 1.5, 0.5, 0.3, 3, 1.2, 0.3), tallow: M(4, 3, 1, 0.8, 0.2, 1.5, 1.6, 0), kestrel: M(1.5, 1, 1.5, 4, 4, 1.5, 0.4, 3), dredge: M(3, 2, 2, 1, 0.5, 2.5, 1.2, 0.5),
  widow: M(1, 3, 4, 1.5, 3, 2.5, 0.5, 2), quarry: M(4, 3, 1, 2, 0.3, 0.5, 1.5, 0), volt: M(1, 2, 2, 0.6, 1, 5, 0.6, 3), glasswing: M(1.5, 1, 4, 2.5, 4, 2, 0.8, 2), thursday: M(5, 1.5, 2, 2, 0.8, 1.5, 1.6, 0.4),
  harrowmaw: M(2.5, 3, 1.5, 2, 2, 1.5, 1.4, 0.8), cinderback: M(3, 3, 0.8, 0.3, 0, 3, 1.8, 0), mirelung: M(1.5, 2.5, 2.5, 0.6, 1, 4, 0.8, 2), thornmother: M(1.5, 3.5, 2, 0.6, 0.6, 4, 1.2, 1), skyrend: M(1, 1.5, 1.5, 4.5, 3.5, 1.5, 0.8, 3.5), gloamjaw: M(1.5, 4, 3.5, 2.5, 2.5, 1.5, 0.3, 1.5),
  bellhorn: M(3, 1.5, 0.5, 4, 0.8, 1, 2, 0.6), silkgrave: M(1.5, 2, 2, 2.5, 4, 2.5, 0.4, 2), frostgullet: M(3.5, 1.5, 1, 2.5, 1, 2, 2.2, 0.6), hydravine: M(3.5, 2.5, 2.5, 1, 0.8, 1.5, 1, 1), voltgill: M(2, 1, 2.5, 3.5, 3, 2, 0.6, 2.5), undertow: M(4, 3, 0.5, 0.3, 0, 3, 1.8, 0),
};
export const temperOf = (d) => TEMPER[d.id] || TEMPER.meridian;
