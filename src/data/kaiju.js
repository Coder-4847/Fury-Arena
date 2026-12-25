// Original creatures. Same stat budget as the machines; built in Phases 2 and 4.
const S = (armor, power, speed, reach, energy) => ({ armor, power, speed, reach, energy });
export const KAIJU = [
  { id: 'harrowmaw', name: 'Harrowmaw', class: 'heavy', height: 68, mass: 2800, stats: S(8, 8, 5, 5, 4), body: 'Plough-jawed quadruped', powers: ['Burrow charge', 'Furrow quake'], built: true },
  { id: 'cinderback', name: 'Cinderback', class: 'super', height: 80, mass: 3500, stats: S(9, 8, 2, 4, 7), body: 'Volcano-shelled brute', powers: ['Lava vents', 'Ash cloud'] },
  { id: 'mirelung', name: 'Mirelung', class: 'medium', height: 72, mass: 2200, stats: S(5, 5, 5, 8, 7), body: 'Bloated swamp stalker', powers: ['Acid spit', 'Gas bladder'] },
  { id: 'thornmother', name: 'Thornmother', class: 'heavy', height: 76, mass: 2700, stats: S(7, 5, 4, 7, 7), body: 'Bramble-hided matriarch', powers: ['Brood pods', 'Quill volley'] },
  { id: 'skyrend', name: 'Skyrend', class: 'light', height: 64, mass: 1300, stats: S(3, 6, 10, 6, 5), body: 'Four-winged diver', powers: ['Snatch and drop', 'Gale beat'] },
  { id: 'gloamjaw', name: 'Gloamjaw', class: 'medium', height: 70, mass: 2050, stats: S(5, 7, 7, 6, 5), body: 'Eyeless deep-sea ambusher', powers: ['Lure light', 'Blackout ink'] },
  { id: 'bellhorn', name: 'Bellhorn', class: 'heavy', height: 74, mass: 2950, stats: S(8, 8, 4, 4, 6), body: 'Ram-skulled bull', powers: ['Concussion horn', 'Stampede'] },
  { id: 'silkgrave', name: 'Silkgrave', class: 'medium', height: 58, mass: 1850, stats: S(4, 5, 8, 8, 5), body: 'Ten-legged weaver', powers: ['Web street', 'Building trap'] },
  { id: 'frostgullet', name: 'Frostgullet', class: 'heavy', height: 77, mass: 2750, stats: S(7, 6, 4, 5, 8), body: 'Glacier-throated ape', powers: ['Freeze breath', 'Ice gauntlets'] },
  { id: 'hydravine', name: 'Hydravine', class: 'medium', height: 73, mass: 2100, stats: S(4, 6, 5, 9, 6), body: 'Three-necked root beast', powers: ['Split bite', 'Regrow head'] },
  { id: 'voltgill', name: 'Voltgill', class: 'light', height: 60, mass: 1550, stats: S(4, 5, 8, 5, 8), body: 'Electric eel on legs', powers: ['Discharge', 'Grid surge'] },
  { id: 'undertow', name: 'The Undertow', class: 'super', height: 118, mass: 6100, stats: S(10, 8, 2, 7, 3), boss: true, body: 'Harbour-sized leviathan', powers: ['Tidal arm', 'Whirlpool', 'Barnacle armor'] },
].map((k) => ({ kind: 'kaiju', ...k }));
