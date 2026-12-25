// Which body belongs to which kaiju.
import { Beast } from './beast.js';
import { Brute } from './brute.js';
import { buildHarrowmaw } from './harrowmaw.js';
import { buildThornmother, buildGloamjaw, buildBellhorn, buildSilkgrave, buildHydravine, Hydra } from './beasts.js';
import { buildCinderback, buildMirelung, buildSkyrend, buildFrostgullet, buildVoltgill, buildUndertow } from './brutes.js';
export const DEN = { harrowmaw: [Beast, buildHarrowmaw], thornmother: [Beast, buildThornmother], gloamjaw: [Beast, buildGloamjaw], bellhorn: [Beast, buildBellhorn], silkgrave: [Beast, buildSilkgrave], hydravine: [Hydra, buildHydravine], cinderback: [Brute, buildCinderback], mirelung: [Brute, buildMirelung], skyrend: [Brute, buildSkyrend], frostgullet: [Brute, buildFrostgullet], voltgill: [Brute, buildVoltgill], undertow: [Brute, buildUndertow] };
