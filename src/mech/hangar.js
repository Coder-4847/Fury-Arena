// Which blueprint belongs to which fighter, plus the enemy paint used when two of the same machine meet.
import { buildMeridian } from './meridian.js';
import { buildCantor, buildTallow, buildDredge, buildQuarry } from './heavies.js';
import { buildKestrel, buildWidow, buildVolt, buildGlasswing, buildThursday } from './strikers.js';
export const BLUEPRINTS = { meridian: buildMeridian, cantor: buildCantor, tallow: buildTallow, kestrel: buildKestrel, dredge: buildDredge, widow: buildWidow, quarry: buildQuarry, volt: buildVolt, glasswing: buildGlasswing, thursday: buildThursday };
export const RIVAL = { armor: '#3d454d', accent: '#8f1f2c', dark: '#14171a', core: '#ff3d2e', eye: '#ff6a4a', ring: '#ff5a3a' };
