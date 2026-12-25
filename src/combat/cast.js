// Turns a fighter id into a body standing in the world.
import { ROBOTS } from '../data/robots.js';
import { KAIJU } from '../data/kaiju.js';
import { Mech } from '../mech/mech.js';
import { BLUEPRINTS, RIVAL } from '../mech/hangar.js';
import { DEN } from '../kaiju/den.js';
export const FIGHTERS = Object.fromEntries([...ROBOTS, ...KAIJU].map((d) => [d.id, d]));
export function makeBody(id, world, events, rival = false) {
  const data = rival ? { ...FIGHTERS[id], name: 'Rogue ' + FIGHTERS[id].name } : FIGHTERS[id];
  if (DEN[id]) { const [Body, build] = DEN[id]; return { data, body: new Body(build(), data, world, events) }; }
  return { data, body: new Mech(BLUEPRINTS[id](rival ? RIVAL : undefined), data, world, events) };
}
