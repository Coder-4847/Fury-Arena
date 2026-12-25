// How each computer fighter likes to fight: [longest useful gap, weight, strikes in order].
const BOXER = [[15, 5, ['jab', 'cross', 'hook', 'uppercut']], [16, 3, ['jab', 'jab', 'body blow', 'uppercut']], [16, 2, ['body blow', 'elbow']], [22, 1.3, ['overhead slam']], [44, 2, ['shoulder charge']], [16, 1.2, ['backhand', 'cross']]];
const KICKER = [[18, 2, ['front kick', 'roundhouse']], [18, 1.2, ['low sweep']], [18, 1, ['roundhouse', 'axe kick']], [40, 1.6, ['flying knee']]];
const HEAVY = [[15, 3, ['jab', 'cross', 'body blow']], [15, 2, ['hook', 'uppercut']], [20, 3, ['double hammer']], [18, 2, ['headbutt', 'body blow']], [26, 1.6, ['ground pound']], [44, 2, ['shoulder charge']], [16, 1.2, ['backhand', 'cross']]];
const BEAST = [[20, 4, ['claw rake', 'claw rake back']], [30, 3, ['bite']], [28, 2, ['claw rake', 'plough toss']], [30, 1.3, ['tail whip']], [26, 1.4, ['body slam']], [80, 2.4, ['ram']], [20, 1.4, ['claw rake', 'claw rake back', 'bite']]];
const BRUTE = [[20, 4, ['swipe', 'back swipe']], [18, 2, ['swipe', 'back swipe', 'maul']], [30, 2.4, ['lunging bite']], [22, 2, ['maul']], [18, 1.4, ['stomp']], [26, 1.4, ['tail lash']], [52, 1.8, ['gore']]];
const APE = [[20, 3, ['swipe', 'back swipe', 'double hammer']], [20, 3, ['double hammer']], [26, 2, ['ground pound']], [18, 2, ['hook', 'uppercut']], [60, 2, ['pounce']], [18, 1.2, ['headbutt']]];
const BIRD = [[34, 3, ['talon']], [20, 3, ['swipe', 'back swipe']], [30, 2, ['lunging bite']], [62, 2.4, ['pounce']], [26, 1.2, ['tail lash']]];
const STYLE = {
  robot: { light: [...KICKER, ...KICKER, ...BOXER], medium: [...BOXER, ...KICKER], heavy: HEAVY, super: HEAVY }, beast: BEAST, brute: BRUTE,
  frostgullet: APE, skyrend: BIRD, thursday: [...BOXER, ...BOXER, ...KICKER], bellhorn: [...BEAST, [90, 4, ['ram']], [28, 2, ['plough toss']]], gloamjaw: [...BEAST, [32, 5, ['bite']]], hydravine: [...BEAST, [32, 6, ['bite', 'bite']]],
};
export const styleOf = (d) => STYLE[d.id] || (d.plan === 'robot' ? STYLE.robot[d.class] : STYLE[d.plan]);
