// City plan as plain data: buildings are grids of 10 m cells from the start, because Phase 3 breaks
// them cell by cell. No renderer code in here, so it can be tested.
import { rng, clamp } from '../core/math.js';
export const PITCH = 140, BLOCK = 92, HALF = 3, CELL = 10, FLOOR = 3.5, TIER = FLOOR * 3, EDGE = PITCH * HALF + BLOCK / 2 + 24, QUAY = EDGE + 26;
export const STYLES = ['glass', 'concrete', 'brick', 'ribbon'];

export function planCity(seed = 20) {
  const r = rng(seed), buildings = [], parks = [];
  for (let bx = -HALF; bx <= HALF; bx++) for (let bz = -HALF; bz <= HALF; bz++) {
    const cx = bx * PITCH, cz = bz * PITCH;
    if (!bx && !bz) continue;                                                                  // central plaza stays open
    if (r.chance(0.09)) { parks.push([cx, cz]); continue; }
    const d = Math.hypot(bx, bz * 0.9), core = clamp(1.25 - d / 4.2);
    // Split an 80 m square into lots, leaving 10 m alleys.
    const lots = r.chance(0.3) ? [[0, 0, 8, 3], [0, 4, 3, 4], [4, 4, 4, 4]] : r.chance(0.5) ? [[0, 0, 3, 3], [4, 0, 4, 3], [0, 4, 4, 4], [5, 4, 3, 4]] : [[0, 0, 4, 8], [5, 0, 3, 3], [5, 4, 3, 4]];
    const flip = r.chance(0.5);
    for (let [ix, iz, nx, nz] of lots) {
      if (flip) [ix, iz, nx, nz] = [iz, ix, nz, nx];
      const style = r.chance(core * 0.8) ? r.pick([0, 0, 3, 1]) : r.pick([1, 2, 2, 3]);
      let ny = Math.round(clamp(r.range(2, 4) + core * r.range(1.5, 9.5), 2, 13)); if (style === 2) ny = Math.min(ny, 5);
      const x = cx - 40 + (ix + nx / 2) * CELL, z = cz - 40 + (iz + nz / 2) * CELL, tiers = [];
      // Tall ones step back as they rise.
      const set1 = ny > 6 && nx > 3 && nz > 3 ? Math.round(ny * r.range(0.55, 0.8)) : 99;
      for (let y = 0; y < ny; y++) tiers.push(y >= set1 ? [nx - 2, nz - 2] : [nx, nz]);
      buildings.push({ id: buildings.length, x, z, nx, nz, ny, style, tiers, seed: r(), tone: r.range(0.72, 1.12), hue: r(), hx: nx * CELL / 2, hz: nz * CELL / 2, top: ny * TIER });
    }
  }
  return { buildings, parks };
}

/** Calls fn for each cell that is visible from outside. */
export function eachShellCell(b, fn) {
  b.tiers.forEach(([nx, nz], y) => {
    const above = b.tiers[y + 1], ax = above ? (nx - above[0]) / 2 : 0, az = above ? (nz - above[1]) / 2 : 0;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const wall = i === 0 || k === 0 || i === nx - 1 || k === nz - 1, open = !above || i < ax || k < az || i >= nx - ax || k >= nz - az;
      if (wall || open) fn(b.x + (i - (nx - 1) / 2) * CELL, y * TIER, b.z + (k - (nz - 1) / 2) * CELL, y, open);
    }
  });
}

/** Solid world queries. Buildings are boxes; you can stand on the roofs. */
export class Solids {
  constructor(buildings) {
    this.cells = new Map(); this.list = buildings;
    for (const b of buildings) for (let x = Math.floor((b.x - b.hx) / 40); x <= Math.floor((b.x + b.hx) / 40); x++) for (let z = Math.floor((b.z - b.hz) / 40); z <= Math.floor((b.z + b.hz) / 40); z++) { const k = x * 1000 + z; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(b); }
  }
  near(x, z, r = 0) {
    const out = new Set(); for (let i = Math.floor((x - r) / 40); i <= Math.floor((x + r) / 40); i++) for (let k = Math.floor((z - r) / 40); k <= Math.floor((z + r) / 40); k++) for (const b of this.cells.get(i * 1000 + k) || []) out.add(b); return out;
  }
  groundAt(x, z, below = Infinity) {
    let y = 0; for (const b of this.near(x, z)) {
      if (Math.abs(x - b.x) > b.hx || Math.abs(z - b.z) > b.hz) continue; if (!b.broken) { if (b.top <= below && b.top > y) y = b.top; continue; }
      const m = b.cols[clamp(Math.floor((z - b.z + b.hz) / CELL), 0, b.nz - 1) * b.nx + clamp(Math.floor((x - b.x + b.hx) / CELL), 0, b.nx - 1)]; for (let t = b.ny; t > 0; t--) if (m >> (t - 1) & 1 && t * TIER <= below) { y = Math.max(y, t * TIER); break; }
    } return y;
  }
  /** Boxes that block a body standing at height y: whole buildings, or the columns left of broken ones. */
  *walls(x, z, r, y = 0) {
    for (const b of this.near(x, z, r)) {
      if (!b.broken) { if (y <= b.top - 4) yield b; continue; } const lo = Math.max(1, Math.floor((y + 4) / TIER)), span = (2 << Math.floor((y + 62) / TIER)) - (1 << lo);
      for (let k = 0; k < b.nz; k++) for (let i = 0; i < b.nx; i++) if (b.cols[k * b.nx + i] & span) yield { x: b.x + (i - (b.nx - 1) / 2) * CELL, z: b.z + (k - (b.nz - 1) / 2) * CELL, hx: CELL / 2, hz: CELL / 2 };
    }
  }
  /** Is there room for a body of radius r here? */
  free(x, z, r) { for (const b of this.walls(x, z, r)) if (Math.hypot(Math.max(0, Math.abs(x - b.x) - b.hx), Math.max(0, Math.abs(z - b.z) - b.hz)) < r) return false; return true; }
  /** Pushes a standing circle out of walls. Returns the speed lost against them. */
  collide(p, r, vel) {
    let hit = 0;
    for (const b of this.walls(p.x, p.z, r, p.y)) {
      const cx = clamp(p.x, b.x - b.hx, b.x + b.hx), cz = clamp(p.z, b.z - b.hz, b.z + b.hz); let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-6) { const px = b.hx - Math.abs(p.x - b.x), pz = b.hz - Math.abs(p.z - b.z); if (px < pz) { dx = Math.sign(p.x - b.x) || 1; dz = 0; d = -px; } else { dx = 0; dz = Math.sign(p.z - b.z) || 1; d = -pz; } } else { dx /= d; dz /= d; }
      p.x += dx * (r - d); p.z += dz * (r - d); const into = -(vel.x * dx + vel.z * dz); if (into > 0) { vel.x += dx * into; vel.z += dz * into; hit = Math.max(hit, into); }
    }
    this.fence(p, vel); return hit;
  }
  fence(p, vel) {
    const lim = EDGE - 6; for (const a of ['x', 'z']) if (Math.abs(p[a]) > lim) { p[a] = Math.sign(p[a]) * lim; vel[a] = 0; }
  }
  /** Distance along a ray to the first wall, or max. */
  ray(o, d, max, pad = 0) {
    let best = max;
    for (const b of this.list) {
      let a = 0, c = best;
      for (const [p, v, lo, hi] of [[o.x, d.x, b.x - b.hx, b.x + b.hx], [o.z, d.z, b.z - b.hz, b.z + b.hz], [o.y, d.y, 0, b.top + pad]]) {
        if (Math.abs(v) < 1e-7) { if (p < lo || p > hi) { a = 1; c = 0; } } else { const t1 = (lo - p) / v, t2 = (hi - p) / v; a = Math.max(a, Math.min(t1, t2)); c = Math.min(c, Math.max(t1, t2)); }
        if (a > c) break;
      }
      if (a > c || (a <= 0 && !b.broken)) continue; if (!b.broken) { best = a; continue; }
      for (let t = Math.max(a, 0.01); t < c; t += 2.5) { const i = Math.floor((o.x + d.x * t - b.x + b.hx) / CELL), k = Math.floor((o.z + d.z * t - b.z + b.hz) / CELL), y = Math.floor(Math.max(0, o.y + d.y * t - pad) / TIER); if (i >= 0 && k >= 0 && i < b.nx && k < b.nz && y < 16 && b.cols[k * b.nx + i] >> y & 1) { best = t; break; } }
    }
    return best;
  }
}
