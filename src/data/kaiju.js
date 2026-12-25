// Original creatures. Same stat budget as the machines; `plan` is the body underneath: beast walks on four or more legs, brute stands up.
const S = (armor, power, speed, reach, energy) => ({ armor, power, speed, reach, energy });
export const KAIJU = [
  { id: 'harrowmaw', plan: 'beast', name: 'Harrowmaw', class: 'heavy', height: 68, mass: 2800, stats: S(8, 8, 5, 5, 4), body: 'Plough-jawed quadruped', line: 'Turns streets into fields.' },
  { id: 'cinderback', plan: 'brute', name: 'Cinderback', class: 'super', height: 80, mass: 3500, stats: S(9, 8, 2, 4, 7), body: 'Volcano-shelled brute', line: 'The mountain got up and followed the smoke.' },
  { id: 'mirelung', plan: 'brute', name: 'Mirelung', class: 'medium', height: 72, mass: 2200, stats: S(5, 5, 5, 8, 7), body: 'Bloated swamp stalker', line: 'Smells like low tide. Sounds worse.' },
  { id: 'thornmother', plan: 'beast', name: 'Thornmother', class: 'heavy', height: 76, mass: 2700, stats: S(7, 5, 4, 7, 7), body: 'Bramble-hided matriarch', line: 'She is not alone. She is never alone.' },
  { id: 'skyrend', plan: 'brute', name: 'Skyrend', class: 'light', height: 64, mass: 1300, stats: S(3, 6, 10, 6, 5), body: 'Four-winged diver', line: 'You will feel the wind first.' },
  { id: 'gloamjaw', plan: 'beast', name: 'Gloamjaw', class: 'medium', height: 70, mass: 2050, stats: S(5, 7, 7, 6, 5), body: 'Eyeless deep-sea ambusher', line: 'If you can see its light, it can hear you.' },
  { id: 'bellhorn', plan: 'beast', name: 'Bellhorn', class: 'heavy', height: 74, mass: 2950, stats: S(8, 8, 4, 4, 6), body: 'Ram-skulled bull', line: 'It has only ever had one idea.' },
  { id: 'silkgrave', plan: 'beast', name: 'Silkgrave', class: 'medium', height: 58, mass: 1850, stats: S(4, 5, 8, 8, 5), body: 'Ten-legged weaver', line: 'Every street it crosses belongs to it.' },
  { id: 'frostgullet', plan: 'brute', name: 'Frostgullet', class: 'heavy', height: 77, mass: 2750, stats: S(7, 6, 4, 5, 8), body: 'Glacier-throated ape', line: 'Breathes out winter, punches like spring floods.' },
  { id: 'hydravine', plan: 'beast', name: 'Hydravine', class: 'medium', height: 73, mass: 2100, stats: S(4, 6, 5, 9, 6), body: 'Three-necked root beast', line: 'Cut one. See what happens.' },
  { id: 'voltgill', plan: 'brute', name: 'Voltgill', class: 'light', height: 60, mass: 1550, stats: S(4, 5, 8, 5, 8), body: 'Electric eel on legs', line: 'The blackout has teeth.' },
  { id: 'undertow', plan: 'brute', name: 'The Undertow', class: 'super', height: 118, mass: 6100, stats: S(10, 8, 2, 7, 3), boss: true, body: 'Harbour-sized leviathan', line: 'The harbour was not empty.' },
].map((k) => ({ kind: 'kaiju', ...k }));
