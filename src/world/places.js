// The four arenas as plain data: where things stand and how the land lies. No renderer code, so it can be tested.
import { rng, clamp } from '../core/math.js';
import { planCity, PITCH, BLOCK, HALF, CELL, TIER, EDGE } from './layout.js';

/** Facade styles beyond the four city ones. */
export const HOUSE = 4, BARN = 5, ROCK = 6, TUBE = 7;
export const PLACES = {
  city: { label: 'Harbour city', line: 'Towers, neon and traffic', weather: 'storm', grid: true, code: 0, snow: 0 },
  suburbs: { label: 'Quiet suburbs', line: 'Houses, pools and one very unlucky school', weather: 'gold', grid: true, code: 1, snow: 0 },
  mountains: { label: 'Mountain pass', line: 'Rock spires, pines and a frozen lake', weather: 'snow', grid: false, code: 2, snow: 0.85 },
  countryside: { label: 'Open countryside', line: 'Farms, cattle and wind turbines', weather: 'noon', grid: false, code: 3, snow: 0 },
};

const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), k = Math.floor(z), f = x - i, g = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, k), b = hash(i + 1, k), c = hash(i, k + 1), d = hash(i + 1, k + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
/** Height of the land outside the arena. Inside it is always flat, because giants need somewhere to stand. */
export function landAt(place, x, z) {
  const d = Math.max(Math.abs(x), Math.abs(z)) - EDGE - 14; if (d <= 0 || place === 'city') return 0;
  if (place === 'mountains') { const ridge = (s) => 1 - Math.abs(noise(x / s + 3.7, z / s + 9.1) * 2 - 1), k = clamp(d / 420); return k * k * (3 - 2 * k) * (110 + 330 * ridge(420) ** 2) + clamp(d / 90) * (ridge(150) * 62 + ridge(60) * 24); }
  const k = clamp(d / 340), n = noise(x / 330 + 1.3, z / 330 + 5.2) * 0.7 + noise(x / 120, z / 120) * 0.3; return k * k * (3 - 2 * k) * n * (place === 'suburbs' ? 105 : 78);
}

export function planPlace(id, seed = 20) {
  if (id === 'city' || !PLACES[id]) return { ...planCity(seed), id: 'city', trees: [], extra: [], roads: Array.from({ length: HALF * 2 + 2 }, (_, i) => i - HALF - 1) };
  const r = rng(seed + 7 * PLACES[id].code), P = { id, buildings: [], parks: [], trees: [], extra: [], spots: null, roads: [0] };
  /** ridge: which way a pitched roof runs. slim: drawn narrower than the cell it fills. */
  const add = (x, z, nx, nz, ny, style, o = {}) => { const tiers = o.tiers || Array.from({ length: ny }, () => [nx, nz]), b = { id: P.buildings.length, x, z, nx, nz, ny: tiers.length, style, tiers, seed: r(), tone: r.range(0.8, 1.12), hue: r(), hx: nx * CELL / 2, hz: nz * CELL / 2, top: tiers.length * TIER, ridge: 'x', slim: 1, ...o }; P.buildings.push(b); return b; };
  const clash = (x, z, hx, hz, gap) => P.buildings.some((b) => Math.abs(b.x - x) < b.hx + hx + gap && Math.abs(b.z - z) < b.hz + hz + gap), road = (x, hx, gap = 17) => Math.abs(x - PITCH / 2) < hx + gap, tree = (x, z, s) => { if (!clash(x, z, 1, 1, 1.5)) P.trees.push([x, 0, z, s]); };
  ({ suburbs, mountains, countryside })[id](P, { r, add, clash, road, tree }); return P;
}

function suburbs(P, { r, add, tree }) {
  P.roads = Array.from({ length: HALF * 2 + 2 }, (_, i) => i - HALF - 1); const special = { '1,0': 'school', '-1,1': 'shops', '0,-2': 'flats', '2,2': 'flats', '-2,-1': 'church', '1,-2': 'tower', '-2,2': 'tower', '-1,-1': 'flats', '3,-1': 'shops' };
  for (let bx = -HALF; bx <= HALF; bx++) for (let bz = -HALF; bz <= HALF; bz++) {
    if (!bx && !bz) continue; const cx = bx * PITCH, cz = bz * PITCH, kind = special[`${bx},${bz}`];
    if (kind === 'school') { add(cx - 5, cz - 20, 7, 2, 2, 2); add(cx + 25, cz + 15, 2, 5, 2, 2); add(cx - 25, cz + 20, 3, 3, 2, 3); P.extra.push(['goal', cx - 5, cz + 32, 0]); for (let i = 0; i < 12; i++) tree(cx + r.range(-40, 40), cz + r.pick([-40, 40]), r.range(1.2, 1.9)); continue; }
    if (kind === 'shops') { add(cx, cz - 25, 8, 2, 1, 3); add(cx - 30, cz + 20, 2, 3, 1, 1); add(cx + 25, cz + 20, 3, 2, 2, 2); continue; }
    if (kind === 'flats') { add(cx - 25, cz - 20, 3, 3, r.int(4, 6), 2); add(cx + 20, cz - 20, 3, 3, r.int(3, 5), 1); add(cx, cz + 25, 6, 2, 3, 2); for (let i = 0; i < 9; i++) tree(cx + r.range(-42, 42), cz + r.range(0, 10), r.range(1.1, 1.8)); continue; }
    if (kind === 'church') { add(cx, cz, 2, 4, 2, 2, { ridge: 'z' }); add(cx, cz - 30, 1, 1, 4, 1); for (let i = 0; i < 16; i++) tree(cx + r.range(-42, 42), cz + r.range(-42, 42), r.range(1.2, 2.2)); continue; }
    if (kind === 'tower') { const b = add(cx, cz, 1, 1, 5, TUBE, { slim: 0.42, tone: 1.2 }); P.extra.push(['tank', cx, b.top, cz, b]); for (let i = 0; i < 26; i++) tree(cx + r.range(-42, 42), cz + r.range(-42, 42), r.range(1.2, 2.2)); continue; }
    const side = r.chance(0.5); for (const s of [-1, 1]) for (const o of [-31, 0, 31]) {
      if (r.chance(0.06)) { tree(cx + o, cz + s * 28, 2.3); continue; } const u = o + r.range(-2, 2), v = s * r.range(26, 29), at = (a, b) => side ? [cx + a, cz + b] : [cx + b, cz + a], hue = r();
      const [x, z] = at(u - 3, v), b = side ? add(x, z, 2, 1, 1, HOUSE, { ridge: 'x', hue }) : add(x, z, 1, 2, 1, HOUSE, { ridge: 'z', hue }); if (r.chance(0.55)) { const [gx, gz] = at(u - 8, v - s * 10); add(gx, gz, 1, 1, 1, HOUSE, { ridge: side ? 'z' : 'x', hue, seed: b.seed, tone: b.tone }); }
      P.extra.push(['chimney', x + (side ? 5 : 1.6), z + (side ? 1.6 : 5), b]); const [dx, dz] = at(u + 12, s * 47); P.extra.push(['drive', dx, dz, side ? 0 : 1]);
      if (r.chance(0.34)) { const [px, pz] = at(u + 4, s * r.range(7, 10)); P.extra.push(['pool', px, pz, side ? 0 : 1]); } else if (r.chance(0.4)) { const [px, pz] = at(u + r.range(-6, 6), s * 8); P.extra.push(['swing', px, pz, r() * 3]); }
      for (let i = r.int(1, 3); i--;) { const [tx, tz] = at(u + r.range(-14, 14), s * r.range(3, 42)); tree(tx, tz, r.range(0.9, 1.9)); }
    }
    for (const o of [-15.5, 15.5]) for (const s of [-1, 1]) P.extra.push(['fence', side ? cx + o : cx + s * 9, side ? cz + s * 9 : cz + o, side ? 1 : 0, 17]); P.extra.push(['fence', cx, cz, side ? 0 : 1, 84]);
  }
  // Nobody plants a tree in a pool or on the drive.
  const keep = P.extra.filter((e) => e[0] === 'pool' || e[0] === 'drive'); P.trees = P.trees.filter(([x, , z]) => !keep.some(([k, px, pz, t]) => { const [w, d] = k === 'pool' ? [9, 7] : [4, 15]; return Math.abs(x - px) < (t ? d : w) && Math.abs(z - pz) < (t ? w : d); }));
  for (const s of [-1, 1]) P.extra.push(['goal', 0, s * 36, s < 0 ? Math.PI : 0]);
}

function mountains(P, { r, add, clash, road, tree }) {
  // Village first, then rock wherever there is room.
  P.spots = [[-210, -200, 60], [0, 130, 50], [240, 150, 40], [-120, 40, 60]];
  for (let i = 0, t = 0; i < 17 && t < 300; t++) { const a = r() * 6.28, d = r.range(14, 82), x = -210 + Math.cos(a) * d, z = -200 + Math.sin(a) * d, s = r.chance(0.5); if (clash(x, z, s ? 10 : 5, s ? 5 : 10, 7)) continue; add(x, z, s ? 2 : 1, s ? 1 : 2, r.chance(0.3) ? 2 : 1, HOUSE, { ridge: s ? 'x' : 'z', tone: 0.6, hue: 0.05 }); i++; }
  add(-210, -200, 1, 1, 3, 1); for (const [x, z] of [[230, 160], [-95, 215]]) { add(x, z, 4, 4, 2, 1); P.extra.push(['dome', x, 2 * TIER, z, P.buildings.at(-1)]); }
  for (const x of [-420, -270, -120, 30, 180, 330, 440]) { if (clash(x, 330, 5, 5, 6)) continue; const b = add(x, 330, 1, 1, 4, TUBE, { slim: 0.32, tone: 0.8 }); P.extra.push(['lift', x, b.top, 330, b]); }
  const rock = (x, z, nx, nz, ny) => { const tiers = []; let a = nx, b = nz; for (let y = 0; y < ny; y++) { if (y > 1 && y > ny * 0.35 && a > 2 && b > 2 && r.chance(0.4)) { a -= a > 3 ? 2 : 1; b -= b > 3 ? 2 : 1; } tiers.push([Math.max(1, a), Math.max(1, b)]); } add(x, z, nx, nz, ny, ROCK, { tiers, tone: r.range(0.8, 1.15) }); };
  // A few landmarks round the lake, close enough to be thrown through.
  for (const [x, z, a, b, h] of [[-105, -60, 3, 3, 8], [112, 78, 3, 3, 10], [-80, 105, 4, 3, 5], [115, -115, 4, 4, 6], [-20, -135, 5, 3, 4]]) rock(x, z, a, b, h);
  for (let i = 0, t = 0; i < 64 && t < 900; t++) { const x = r.range(-430, 430), z = r.range(-430, 430), tall = r.chance(0.45), nx = tall ? r.int(2, 3) : r.int(3, 6), nz = tall ? r.int(2, 3) : r.int(3, 6); if (Math.hypot(x, z) < 135 || road(x, nx * 5) || Math.hypot(x + 210, z + 200) < 120 || clash(x, z, nx * 5, nz * 5, 27)) continue; rock(x, z, nx, nz, tall ? r.int(5, 11) : r.int(2, 5)); i++; }
  for (let i = 0; i < 900; i++) { const x = r.range(-470, 470), z = r.range(-470, 470); if (Math.hypot(x, z) < 82 || road(x, 0, 14) || noise(x / 90, z / 90) < 0.42) continue; tree(x, z, r.range(1.1, 2.5)); }
}

function countryside(P, { r, add, clash, road, tree }) {
  P.spots = [[-140, 130, 70], [210, -190, 50], [230, 200, 60], [-240, -230, 50]];
  // A village with a church, then farmsteads out in the fields.
  add(-140, 130, 2, 3, 1, HOUSE, { ridge: 'z', tone: 0.9, hue: 0.4 }); add(-140, 160, 1, 1, 4, 1);
  for (let i = 0, t = 0; i < 16 && t < 400; t++) { const a = r() * 6.28, d = r.range(36, 92), x = -140 + Math.cos(a) * d, z = 130 + Math.sin(a) * d, s = r.chance(0.5); if (Math.hypot(x, z) < 90 || clash(x, z, s ? 10 : 5, s ? 5 : 10, 9)) continue; const n = r.chance(0.3) ? 3 : 2; add(x, z, s ? n : 1, s ? 1 : n, 1, HOUSE, { ridge: s ? 'x' : 'z' }); P.extra.push(['chimney', x + (s ? 4 : 1.6), z + (s ? 1.6 : 4), P.buildings.at(-1)]); i++; }
  for (const [x, z] of [[210, -190], [230, 200], [-240, -230], [-330, 330], [360, -350], [140, 360], [-20, -300]]) {
    const f = r.chance(0.5), b = f ? add(x, z, 4, 2, 2, BARN, { ridge: 'x' }) : add(x, z, 2, 4, 2, BARN, { ridge: 'z' }); add(x - 38, z + 22, 2, 1, 1, HOUSE, { ridge: 'x' }); add(x + 34, z - 16, 1, 1, 3, TUBE, { slim: 0.92, tone: 0.7 }); P.extra.push(['cap', x + 34, 3 * TIER, z - 16, P.buildings.at(-1), 4.7]); if (r.chance(0.6)) { add(x + 34, z - 2, 1, 1, 2, TUBE, { slim: 0.92, tone: 0.75 }); P.extra.push(['cap', x + 34, 2 * TIER, z - 2, P.buildings.at(-1), 4.7]); }
    if (r.chance(0.6)) add(x - 34, z - 26, 3, 1, 1, BARN, { ridge: 'x' }); for (let i = 0; i < 9; i++) tree(x + r.range(-60, 60), z + r.range(-55, 55), r.range(1.2, 2.4)); void b;
  }
  for (const [x, z] of [[118, 100], [-112, -96], [-20, 235], [140, -70], [290, 30], [330, 110], [-300, 40], [-370, -60], [-380, 160], [30, 420], [280, -300], [-120, -400]]) { if (clash(x, z, 5, 5, 6)) continue; const b = add(x, z, 1, 1, 8, TUBE, { slim: 0.4, tone: 1.3 }); P.extra.push(['turbine', x, b.top, z, b, r() * 6]); }
  // Hedges and tree lines follow the field boundaries.
  for (let k = -HALF - 1; k <= HALF; k++) for (let j = -HALF; j <= HALF; j++) for (const flip of [0, 1]) { if (!flip && k === 0 || flip && k === -1 || r.chance(0.3)) continue; const e = k * PITCH + PITCH / 2; for (let o = -64; o <= 64; o += 8) if (r.chance(0.5)) { const a = j * PITCH + o + r.range(-2, 2), x = flip ? a : e, z = flip ? e : a; if (Math.hypot(x, z) > 60 && !road(x, 0, 14)) tree(x, z, r.range(0.8, 1.9)); } }
  for (let i = 0; i < 230; i++) { const x = r.range(-450, 450), z = r.range(-450, 450), h = hash(Math.floor(x / PITCH + 0.5) + 2.3, Math.floor(z / PITCH + 0.5) + 7.7); if (h > 0.34 || road(x, 0, 14) || Math.hypot(x, z) < 45 || clash(x, z, 2, 2, 2)) continue; P.extra.push(['bale', x, z, r() * 3]); }
}
