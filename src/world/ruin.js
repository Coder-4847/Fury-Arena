// How buildings break. Pure rules, no rendering: cells take damage, storeys carry load, and whatever
// loses its support leaves the building as one rigid piece that topples or drops and grinds itself up.
import { rng, clamp } from '../core/math.js';
import { CELL, TIER } from './layout.js';

/** Neighbour offsets [i, y, k] with the bit that marks that side as torn open. */
export const SIDES = [[-1, 0, 0, 1], [1, 0, 0, 2], [0, 0, -1, 4], [0, 0, 1, 8], [0, 1, 0, 16], [0, -1, 0, 32]];
const TOUGH = [0.85, 1.3, 1, 1.1, 0.55, 0.6, 1.7, 0.9], FALL = 30, REACH = 2, MAX_PIECES = 12;

export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (x, y, z, a) => { const s = Math.sin(a / 2), l = Math.hypot(x, y, z) || 1; return [x / l * s, y / l * s, z / l * s, Math.cos(a / 2)]; };
export const qrot = (q, x, y, z) => { const tx = 2 * (q[1] * z - q[2] * y), ty = 2 * (q[2] * x - q[0] * z), tz = 2 * (q[0] * y - q[1] * x); return { x: x + q[3] * tx + q[1] * tz - q[2] * ty, y: y + q[3] * ty + q[2] * tx - q[0] * tz, z: z + q[3] * tz + q[0] * ty - q[1] * tx }; };
const qnorm = (q) => { const l = Math.hypot(...q); return q.map((v) => v / l); };

export class Ruins {
  /** on: cell(b, i) looks different now · gone(b, i, pos, vel) · piece(p) · end(p) · creak(b) · levelled(b) · bury(body, n, p) · struck(p, body) · burst(p, pos) */
  constructor(solids, on = {}, seed = 9) { this.solids = solids; this.on = on; this.r = rng(seed); this.pieces = []; this.dirty = new Set(); this.version = 0; this.fallen = 0; this.next = 2; for (const b of solids.list) this.init(b); }
  emit(n, ...a) { this.on[n]?.(...a); }
  init(b) {
    const n = b.nx * b.nz * b.ny; b.hp = new Float32Array(n); b.own = new Int16Array(n); b.was = new Uint8Array(n); b.cols = new Uint16Array(b.nx * b.nz); b.count0 = Array(b.ny).fill(0); b.standing = 0; b.broken = false; b.doom = null; b.down = false;
    b.tiers.forEach(([tx, tz], y) => { const ox = (b.nx - tx) / 2, oz = (b.nz - tz) / 2; for (let k = oz; k < oz + tz; k++) for (let i = ox; i < ox + tx; i++) { const c = this.id(b, i, y, k); b.hp[c] = b.own[c] = b.was[c] = 1; b.cols[k * b.nx + i] |= 1 << y; b.count0[y]++; b.standing++; } });
    b.total = b.standing; b.load0 = b.count0.map((c, y) => b.count0.slice(y + 1).reduce((s, v) => s + v, 0) / c);
  }
  id(b, i, y, k) { return (y * b.nz + k) * b.nx + i; }
  at(b, c) { const i = c % b.nx, r = Math.floor(c / b.nx), k = r % b.nz, y = Math.floor(r / b.nz); return { i, k, y, x: b.x + (i - (b.nx - 1) / 2) * CELL, z: b.z + (k - (b.nz - 1) / 2) * CELL, h: (y + 0.5) * TIER }; }
  /** Neighbour id if the building ever had a cell there, else -1. */
  beside(b, c, s) { const p = this.at(b, c), i = p.i + s[0], y = p.y + s[1], k = p.k + s[2]; if (i < 0 || k < 0 || y < 0 || i >= b.nx || k >= b.nz || y >= b.ny) return -1; const j = this.id(b, i, y, k); return b.was[j] ? j : -1; }
  /** Bits for every side where a neighbour used to be. */
  torn(b, c) { let m = 0; for (const s of SIDES) { const j = this.beside(b, c, s); if (j >= 0 && b.own[j] !== b.own[c]) m |= s[3]; } return m; }
  /** The standing cell containing a point. */
  cellAt(x, y, z) {
    if (y < 0) return null; for (const b of this.solids.cells.get(Math.floor(x / 40) * 1000 + Math.floor(z / 40)) || []) { const i = Math.floor((x - b.x + b.hx) / CELL), k = Math.floor((z - b.z + b.hz) / CELL), t = Math.floor(y / TIER); if (i >= 0 && k >= 0 && i < b.nx && k < b.nz && t < b.ny && b.cols[k * b.nx + i] >> t & 1) return { b, c: this.id(b, i, t, k) }; } return null;
  }

  damage(b, c, dmg, vel = null) {
    if (b.own[c] !== 1) return false; b.broken = true; this.dirty.add(b); b.hp[c] -= dmg / TOUGH[b.style]; if (b.hp[c] > 0) { this.emit('cell', b, c); return false; } this.remove(b, c, vel); return true;
  }
  remove(b, c, vel, at = null) {
    const p = this.at(b, c), stood = b.own[c] === 1; b.own[c] = 0; b.hp[c] = 0; if (stood) { b.cols[p.k * b.nx + p.i] &= ~(1 << p.y); b.standing--; this.version++; this.dirty.add(b); if (!b.down && b.standing < b.total * 0.4) { b.down = true; this.fallen++; this.emit('levelled', b); } }
    this.emit('gone', b, c, at || { x: p.x, y: p.h, z: p.z }, vel || { x: 0, y: 0, z: 0 }); this.around(b, c);
  }
  around(b, c) { for (const s of SIDES) { const j = this.beside(b, c, s); if (j >= 0 && b.own[j]) this.emit('cell', b, j); } }
  /** Damages every cell within r of a point, less toward the edge. Returns how many broke. */
  blast(p, r, dmg, vel = null) {
    let n = 0; for (const b of this.solids.near(p.x, p.z, r)) for (let c = 0; c < b.own.length; c++) { if (b.own[c] !== 1) continue; const q = this.at(b, c), d = Math.hypot(Math.max(0, Math.abs(q.x - p.x) - CELL / 2), Math.max(0, Math.abs(q.h - p.y) - TIER / 2), Math.max(0, Math.abs(q.z - p.z) - CELL / 2)); if (d < r && this.damage(b, c, dmg * (1 - 0.55 * d / r), vel)) n++; } return n;
  }
  /** A body driving into walls breaks a tunnel its own size. Returns cells broken. */
  plough(p, dir, radius, height, speed) {
    const fx = p.x + dir.x * (radius + 1.5), fz = p.z + dir.z * (radius + 1.5), lo = Math.floor((p.y + 2) / TIER), hi = Math.floor((p.y + height) / TIER), span = (2 << hi) - (1 << lo); let hit = false, n = 0;
    for (const b of this.solids.near(fx, fz, 6)) for (let k = 0; k < b.nz && !hit; k++) for (let i = 0; i < b.nx; i++) if (b.cols[k * b.nx + i] & span) { const q = this.at(b, k * b.nx + i); if (Math.abs(q.x - fx) < 9 && Math.abs(q.z - fz) < 9) { hit = true; break; } } if (!hit) return 0;
    const cx = p.x + dir.x * 7, cz = p.z + dir.z * 7, vel = { x: dir.x * speed * 0.55, y: 5, z: dir.z * speed * 0.55 };
    for (const b of this.solids.near(cx, cz, radius + 2)) for (let c = 0; c < b.own.length; c++) { if (b.own[c] !== 1) continue; const q = this.at(b, c); if (q.y < lo || q.y > hi) continue; const d = Math.hypot(Math.max(0, Math.abs(q.x - cx) - CELL / 2), Math.max(0, Math.abs(q.z - cz) - CELL / 2)); if (d < radius && this.damage(b, c, 9, vel)) n++; } return n;
  }
  /** Breaks the storey a body is standing on or landing on. */
  floor(p, radius, dmg) { let n = 0, any = false; const t = Math.round(p.y / TIER) - 1; if (t < 0) return 0; for (const b of this.solids.near(p.x, p.z, radius)) for (let k = 0; k < b.nz; k++) for (let i = 0; i < b.nx; i++) if (t < b.ny && b.cols[k * b.nx + i] >> t & 1) { const q = this.at(b, k * b.nx + i); if (Math.hypot(Math.max(0, Math.abs(q.x - p.x) - CELL / 2), Math.max(0, Math.abs(q.z - p.z) - CELL / 2)) < radius) { any = true; if (this.damage(b, this.id(b, i, t, k), dmg, { x: 0, y: -16, z: 0 })) n++; } } return any ? n || -1 : 0; }

  /** Finds what no longer stands: cells with no path to the ground, then storeys carrying too much. */
  solve(b) {
    const cost = new Uint8Array(b.own.length).fill(255), rows = Array.from({ length: REACH + 1 }, () => []); for (let c = 0; c < b.nx * b.nz; c++) if (b.own[c] === 1) { cost[c] = 0; rows[0].push(c); }
    for (let d = 0; d <= REACH; d++) for (let h = 0; h < rows[d].length; h++) { const c = rows[d][h]; if (cost[c] !== d) continue; for (const s of SIDES) { const j = this.beside(b, c, s); if (j < 0 || b.own[j] !== 1) continue; const e = d + (s[1] === 1 ? 0 : 1); if (e <= REACH && e < cost[j]) { cost[j] = e; rows[e].push(j); } } }
    const seen = new Set(); let fell = false;
    for (let c = 0; c < cost.length; c++) { if (b.own[c] !== 1 || cost[c] < 255 || seen.has(c)) continue; const g = [c]; seen.add(c); for (let h = 0; h < g.length; h++) for (const s of SIDES) { const j = this.beside(b, g[h], s); if (j >= 0 && b.own[j] === 1 && cost[j] === 255 && !seen.has(j)) { seen.add(j); g.push(j); } } this.piece(b, g); fell = true; }
    if (fell || b.doom) return; const y = this.weak(b); if (y >= 0) { b.doom = { y, t: 0.35 + this.r() * 0.45 }; this.emit('creak', b); }
  }
  /** Lowest storey carrying more than it can take, or -1. */
  weak(b) {
    let above = b.standing; for (let y = 0; y < b.ny; y++) {
      let n = 0, sup = 0, sx = 0, sz = 0; for (let c = y * b.nx * b.nz; c < (y + 1) * b.nx * b.nz; c++) if (b.own[c] === 1) { const p = this.at(b, c), w = b.hp[c]; n++; sup += w; sx += p.x * w; sz += p.z * w; } above -= n; if (above <= 0) return -1; if (!sup) continue;
      const m = this.mean(b, y + 1), off = Math.hypot(m.x - sx / sup, m.z - sz / sup) / Math.min(b.hx, b.hz); if (above / sup * (1 + 2 * off) > 2.2 * Math.max(0.8, b.load0[y])) return y;
    } return -1;
  }
  mean(b, from) { let x = 0, z = 0, n = 0; for (let c = from * b.nx * b.nz; c < b.own.length; c++) if (b.own[c] === 1) { const p = this.at(b, c); x += p.x; z += p.z; n++; } return { x: x / n, z: z / n }; }
  /** A storey gives way: everything above leans toward the side that lost its footing, or drops straight. */
  collapse(b, y) {
    const row = [], up = []; for (let c = y * b.nx * b.nz; c < b.own.length; c++) if (b.own[c] === 1) (c < (y + 1) * b.nx * b.nz ? row : up).push(c); if (!up.length || !row.length) return;
    let sx = 0, sz = 0; for (const c of row) { const p = this.at(b, c); sx += p.x / row.length; sz += p.z / row.length; } const m = this.mean(b, y + 1); let dx = m.x - sx, dz = m.z - sz; const off = Math.hypot(dx, dz);
    if (off > 1.6 && up.length > row.length * 1.5) { dx /= off; dz /= off; for (const c of row) { const p = this.at(b, c); if ((p.x - sx) * dx + (p.z - sz) * dz > 3) this.remove(b, c, { x: dx * 14, y: 4, z: dz * 14 }); } this.piece(b, up, { hinge: { x: sx + dx * 3, y: (y + 1) * TIER, z: sz + dz * 3 }, dir: { x: dx, z: dz } }); }
    else { for (const c of row) { const p = this.at(b, c); this.remove(b, c, { x: (p.x - b.x) * 0.9, y: 3, z: (p.z - b.z) * 0.9 }); } this.piece(b, up); }
  }
  /** Cuts cells out of a building as one rigid piece. */
  piece(b, ids, o = {}) {
    if (!o.held && this.pieces.length >= MAX_PIECES) { for (const c of ids) this.remove(b, c, { x: 0, y: -8, z: 0 }); return null; }
    const com = { x: 0, y: 0, z: 0 }; let lo = 1e9, hi = 0; for (const c of ids) { const p = this.at(b, c); com.x += p.x / ids.length; com.y += p.h / ids.length; com.z += p.z / ids.length; lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }
    const id = this.next = this.next > 30000 ? 2 : this.next + 1, s = () => (this.r() - 0.5) * 0.14, P = { id, b, cells: new Set(ids), size: ids.length, com, p: { ...com }, v: { x: 0, y: 0, z: 0 }, q: [0, 0, 0, 1], w: { x: s(), y: 0, z: s() }, t: 0, tall: (hi - lo + 1) * TIER, a: 0, va: 0.05, ...o };
    for (const c of ids) { const p = this.at(b, c); b.own[c] = id; b.cols[p.k * b.nx + p.i] &= ~(1 << p.y); b.standing--; } this.version++; b.broken = true; this.dirty.add(b); if (!b.down && b.standing < b.total * 0.4) { b.down = true; this.fallen++; this.emit('levelled', b); }
    for (const c of ids) { this.emit('cell', b, c); this.around(b, c); } this.pieces.push(P); this.emit('piece', P); return P;
  }
  place(P, c) { const a = this.at(P.b, c), o = qrot(P.q, a.x - P.com.x, a.h - P.com.y, a.z - P.com.z); o.x += P.p.x; o.y += P.p.y; o.z += P.p.z; return o; }
  crush(P, c, at, vel) { P.cells.delete(c); this.remove(P.b, c, vel, at); }
  shatter(P, vel = P.v) { this.emit('burst', P, P.p); for (const c of [...P.cells]) this.crush(P, c, this.place(P, c), { x: vel.x * 0.5, y: vel.y * 0.3, z: vel.z * 0.5 }); this.done(P); }
  done(P) { P.dead = true; const i = this.pieces.indexOf(P); if (i >= 0) this.pieces.splice(i, 1); this.emit('end', P); }

  /** bodies: [{ pos, radius, tall, hidden }] get hit by whatever lands on them. */
  update(dt, bodies = []) {
    for (const m of bodies) if (m.grounded && !m.under) this.trample(m);
    for (const b of [...this.dirty]) { if (b.doom) { if ((b.doom.t -= dt) <= 0) { const { y } = b.doom; b.doom = null; this.collapse(b, y); } } else { this.dirty.delete(b); this.solve(b); if (b.doom) this.dirty.add(b); } }
    for (const P of [...this.pieces]) if (!P.held && !P.dead) this.fly(P, dt, bodies);
  }
  /** Knee-high stumps do not stop a giant; they just get flattened. */
  trample(m) { for (const b of this.solids.near(m.pos.x, m.pos.z, m.radius)) if (b.broken) for (let j = 0; j < b.cols.length; j++) if (b.cols[j] && b.cols[j] < 2) { const q = this.at(b, j); if (Math.hypot(q.x - m.pos.x, q.z - m.pos.z) < m.radius + 2 && m.pos.y < 3) this.damage(b, j, 9, { x: 0, y: 6, z: 0 }); } }
  fly(P, dt, bodies) {
    P.t += dt; if (P.hinge) {
      // Tipping over the edge that still holds.
      P.va += Math.sin(P.a + 0.08) * 34 / Math.max(20, P.tall) * dt; P.a += P.va * dt; const h = P.hinge; P.q = qaxis(P.dir.z, 0, -P.dir.x, P.a); const o = qrot(P.q, P.com.x - h.x, P.com.y - h.y, P.com.z - h.z); P.p = { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z };
      if (P.a > 0.5) { P.hinge = null; P.w = { x: P.dir.z * P.va, y: 0, z: -P.dir.x * P.va }; P.v = { x: P.dir.x * P.va * o.y, y: -P.va * Math.hypot(o.x, o.z), z: P.dir.z * P.va * o.y }; } else if (P.a < 0.12) return;
    } else { P.v.y -= FALL * dt; P.p.x += P.v.x * dt; P.p.y += P.v.y * dt; P.p.z += P.v.z * dt; const w = Math.hypot(P.w.x, P.w.y, P.w.z); if (w > 1e-4) P.q = qnorm(qmul(qaxis(P.w.x, P.w.y, P.w.z, w * dt), P.q)); }
    const under = new Map(); let n = 0; const mates = P.t < 0.12 ? P.b : null;
    for (const c of P.cells) {
      const o = this.place(P, c); if (P.thrown) for (const m of bodies) if (m !== P.thrown && !m.hidden && Math.hypot(m.pos.x - o.x, m.pos.z - o.z) < m.radius + 9 && o.y > m.pos.y - 4 && o.y < m.pos.y + m.tall + 6) { this.emit('struck', P, m); this.shatter(P); return; }
      let stop = o.y < 4.6; if (!stop) { const s = this.cellAt(o.x, o.y - 3.5, o.z); if (s && s.b !== mates) { stop = true; if (P.thrown) { this.blast(P.p, 17, 1.7, { x: P.v.x * 0.5, y: 4, z: P.v.z * 0.5 }); this.shatter(P); return; } this.damage(s.b, s.c, 0.62, { x: P.v.x * 0.4, y: -6, z: P.v.z * 0.4 }); } }
      if (!stop && !P.thrown) for (const m of bodies) if (m !== P.from && !m.hidden && Math.hypot(m.pos.x - o.x, m.pos.z - o.z) < m.radius + 4 && o.y > m.pos.y && o.y < m.pos.y + m.tall) { stop = true; under.set(m, (under.get(m) || 0) + 1); }
      if (stop) { if (P.thrown) { this.shatter(P); return; } n++; this.crush(P, c, o, { x: P.v.x * 0.55, y: Math.abs(P.v.y) * 0.25, z: P.v.z * 0.55 }); }
    }
    for (const [m, k] of under) this.emit('bury', m, k, P); if (n) { const k = 1 - 0.5 * n / (P.cells.size + n); P.v.y *= k; P.v.x *= k; P.v.z *= k; P.w.x *= k; P.w.z *= k; if (P.hinge) P.va *= k; } if (P.cells.size && (P.cells.size < 3 && n || P.t > 16)) this.shatter(P); else if (!P.cells.size) this.done(P);
  }

  /** What a giant could rip loose in front of it: a whole small building, or a bite out of a bigger one. */
  graspable(p, yaw, radius = 13) {
    let best = null, near = radius + 13; const fx = Math.sin(yaw), fz = Math.cos(yaw); if (p.y > 6) return null;
    for (const b of this.solids.near(p.x, p.z, near)) { const light = b.style === 4 || b.style === 5 || b.nx * b.nz === 1; if (b.standing < (light ? 2 : 5) || b.doom) continue; for (let k = 0; k < b.nz; k++) for (let i = 0; i < b.nx; i++) { if (!(b.cols[k * b.nx + i] & (light ? 15 : 14))) continue; const q = this.at(b, k * b.nx + i), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(Math.max(0, Math.abs(dx) - 5), Math.max(0, Math.abs(dz) - 5)); if (d < near && dx * fx + dz * fz > 0.6 * Math.hypot(dx, dz)) { near = d; best = { b, i, k, dx, dz }; } } } if (!best) return null;
    const { b } = best, ids = []; if (b.standing <= 48 && b.ny <= 4 || b.nx * b.nz === 1) { for (let c = 0; c < b.own.length; c++) if (b.own[c] === 1) ids.push(c); }
    else { const si = Math.abs(best.dx) > Math.abs(best.dz) ? Math.sign(best.dx) : best.i > 0 ? -1 : 1, sk = Math.abs(best.dz) >= Math.abs(best.dx) ? Math.sign(best.dz) : best.k > 0 ? -1 : 1, y0 = clamp(b.ny - 4, 0, 2); for (let y = y0; y < y0 + 4; y++) for (const i of [best.i, best.i + si]) for (const k of [best.k, best.k + sk]) if (i >= 0 && k >= 0 && i < b.nx && k < b.nz && y < b.ny) { const c = this.id(b, i, y, k); if (b.own[c] === 1) ids.push(c); } }
    return ids.length >= (b.style > 3 || b.nx * b.nz === 1 ? 2 : 5) ? { b, ids } : null;
  }
  rip(p, yaw, radius) { const g = this.graspable(p, yaw, radius); return g ? this.piece(g.b, g.ids, { held: true }) : null; }
  letGo(P, v = null, by = null) { if (P.dead) return; P.held = false; P.t = 0; P.from = v ? null : by; P.v = v || { x: 0, y: 0, z: 0 }; P.w = v ? { x: v.z * 0.02, y: 0, z: -v.x * 0.02 } : { x: 0.2, y: 0, z: 0.1 }; if (v) P.thrown = by; }
  restore() { const list = this.solids.list.filter((b) => b.broken); this.pieces = []; this.dirty.clear(); for (const b of list) this.init(b); this.fallen = 0; this.version++; return list; }
}
