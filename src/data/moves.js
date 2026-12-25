// Strike vocabulary. Phase 2 gives each of these its animation, timing and hit volumes.
export const BASE_STRIKES = ['jab', 'cross', 'hook', 'uppercut', 'body blow', 'overhead slam', 'elbow', 'shoulder charge', 'backhand'];
export const KICK_STRIKES = ['front kick', 'roundhouse', 'low sweep', 'axe kick', 'flying knee'];
export const HEAVY_STRIKES = ['double-fist hammer', 'ground pound', 'bear hug', 'headbutt'];
export const KAIJU_STRIKES = ['claw rake', 'bite', 'tail whip', 'ram', 'body slam'];

/** Which strikes a fighter may use. Kicks belong to frames that can balance on one leg. */
export function strikesFor(f, classes) {
  if (f.kind === 'kaiju') return [...KAIJU_STRIKES, ...(f.strikes || [])];
  return [...BASE_STRIKES, ...(classes[f.class].kicks ? KICK_STRIKES : HEAVY_STRIKES), ...(f.strikes || [])];
}
