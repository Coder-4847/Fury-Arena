// One rule per power type. Numbers live in data/powers.js. No rendering in here.
import { clamp, wrapAngle } from '../core/math.js';
import { POWERS } from '../data/powers.js';

const TAU = Math.PI * 2, near = (F, c) => F.dist(c), dir = (y) => ({ x: Math.sin(y), y: 0, z: Math.cos(y) });
const open = (f) => !f.out && !f.safe && !f.hidden;

/** Status effects a power can leave behind. */
function afflict(F, f, p) {
  if (p.burn) f.ail.burn = Math.max(f.ail.burn, p.burn); if (p.soft) f.ail.soft = p.soft; if (p.root) { f.ail.root = p.root; F.emit('rooted', f, p); } if (p.blind) { if (!(f.ail.blind > 0)) F.emit('blinded', f, p); f.ail.blind = Math.max(f.ail.blind, p.blind); }
}
/** A power connects: blocking, guard damage, launch or stun, then whatever it leaves behind. */
export function land(F, c, p, { dmg = p.dmg, yaw = F.bearing(c), kind = 'power', quiet = false } = {}) {
  const f = c.foe, g = f.blocking && F.faces(f, c), hurt = dmg * c.tune.damage * c.mod('dmg') * (g ? 0.35 : 1); F.wound(f, hurt, { aim: 'chest', strong: dmg >= 45, yaw }); F.hurt(c, f, hurt, quiet ? 'burn' : kind); if (f.state === 'ko') return;
  if (g) { f.guard = Math.max(0, f.guard - (p.guard || dmg * 0.5)); F.stun(f, 0.35, yaw, 26); f.blocking = false; return; }
  afflict(F, f, p); if (f.mod('armor') > 1) return;
  if (p.launch) F.launch(f, p.launch[0], p.launch[1], yaw); else if (p.stun) F.stun(f, p.stun, yaw, 14); else if (dmg >= 14) F.stun(f, 0.32, yaw, 12, true);
}

const RUN = {
  tether(F, c, p, dt, fwd) {
    const f = c.foe;
    if (c.t < p.fire) c.faceRate = 3.5; else if (!c.landed) {
      c.landed = true; c.stage = 'fire'; const ok = near(F, c) < p.range && F.offAngle(c) < 0.5 && open(f) && F.sees(c); c.hooked = ok;
      if (ok) { F.hurt(c, f, p.dmg * c.tune.damage, null); if (f.state !== 'ko' && f.state !== 'thrown') { F.drop(f); f.to('pulled'); f.drag = p.slowpull ? 0.55 : 1; } } F.emit('tether', c, ok);
    }
    if (c.hooked && f.state === 'pulled') c.t = Math.min(c.t, p.fire + 0.3); if (c.t > p.end || (c.hooked && f.state === 'stun' && c.t > p.fire + 0.2)) c.to('idle');
  },
  beam(F, c, p, dt) {
    const f = c.foe, B = c.body, k = B.k || 1; c.faceRate = c.t < p.fire ? 2.4 : 0.55; if (c.t >= p.fire && c.stage === 'wind') { c.stage = 'fire'; F.emit('beam', c, true); }
    if (c.stage === 'fire') {
      const wall = F.world.ray({ x: B.pos.x, y: B.pos.y + 52 * k, z: B.pos.z }, dir(B.yaw), p.range), dist = near(F, c), off = wrapAngle(F.bearing(c) - B.yaw), hit = !f.hidden && !(f.state === 'down' || f.state === 'ko') && Math.abs(off) < 1.2 && Math.abs(Math.sin(off)) * dist < 13 && dist < wall && f.body.pos.y < 45;
      c.beamLen = hit ? Math.max(8, dist - f.body.extent(wrapAngle(F.bearing(c) + Math.PI - f.body.yaw)) * 0.8) : wall; c.beamHit = hit; c.beamWall = !hit && wall < p.range;
      if ((c.tick -= dt) <= 0) { c.tick = 0.1; if (hit) { const g = f.blocking && F.faces(f, c), d = p.dmg * c.tune.damage * c.mod('dmg') * (g ? 0.35 : 1); F.wound(f, d, { aim: 'chest', strong: Math.random() < 0.12 }); F.hurt(c, f, d, 'burn'); if (g) f.guard = Math.max(0, f.guard - 3); else if (!f.out && f.state !== 'power' && f.state !== 'ko' && f.mod('armor') <= 1) F.stun(f, 0.22, B.yaw, 9, true); } }
      if (c.t > p.stop) { c.stage = 'end'; c.beamLen = 0; F.emit('beam', c, false); }
    } if (c.t > p.end) c.to('idle');
  },
  nova(F, c, p, dt, fwd) {
    const f = c.foe, B = c.body;
    if (c.t < p.fire) { c.faceRate = 2; const go = p.fire - 0.5; if (p.close && c.t > go) { fwd(clamp((F.gap(c) - 14) / 0.5, 0, 80)); if (p.hop && !c.hopped) { c.hopped = true; B.hop(p.hop); } } }
    else if (!c.landed) { c.landed = true; c.hopped = false; c.stage = 'end'; F.emit('nova', c, p); if (F.gap(c) < p.range * (c.body.k > 1.3 ? 1.2 : 1) && f.body.pos.y < B.pos.y + (p.ground ? 6 : 26) && open(f)) land(F, c, p); }
    if (c.t > p.end) c.to('idle');
  },
  cone(F, c, p, dt) {
    const f = c.foe; c.faceRate = c.t < p.fire ? 2.4 : 0.8; if (c.t >= p.fire && c.stage === 'wind') { c.stage = 'fire'; c.tick = 0; F.emit('cone', c, p); }
    if (c.stage === 'fire') {
      const hit = F.gap(c) < p.range && F.offAngle(c) < p.arc && open(f) && F.sees(c);
      if (p.pulse) { if (!c.landed) { c.landed = true; if (hit) land(F, c, p); } }
      else if ((c.tick -= dt) <= 0) {
        c.tick = 0.1; if (hit) {
          const y = F.bearing(c), g = f.blocking && F.faces(f, c), d = p.dmg * c.tune.damage * (g ? 0.4 : 1); F.hurt(c, f, d, 'burn'); afflict(F, f, p); if (p.shove && f.state !== 'ko') f.body.shove(Math.sin(y) * p.shove * (g ? 0.5 : 1), Math.cos(y) * p.shove * (g ? 0.5 : 1));
          if (p.chill && !g && f.state !== 'ko') { f.ail.chill += p.chill; if (f.ail.chill >= 1) { f.ail.chill = 0; F.stun(f, 1.5, y, 0); f.ail.frozen = 1.5; F.emit('frozen', f); } }
        }
      } if (c.t > p.stop) { c.stage = 'end'; F.emit('coneEnd', c, p); }
    } if (c.t > p.end) c.to('idle');
  },
  charge(F, c, p, dt, fwd) {
    const f = c.foe, B = c.body;
    if (c.stage === 'wind') { c.faceRate = 3; if (c.t > p.fire) { c.stage = 'go'; c.t = 0; c.hits = 0; F.emit('charge', c, p); } }
    else if (c.stage === 'go') {
      c.faceRate = 1.1; fwd(p.speed); const g = F.gap(c), many = p.hits || 1;
      if (g < 9 && F.offAngle(c) < 1 && open(f) && !f.body.dashing && Math.abs(f.body.pos.y - B.pos.y) < 30 && (c.tick -= dt) <= 0) { c.tick = 0.16; c.hits++; const last = c.hits >= many; land(F, c, last ? p : { ...p, launch: null, stun: 0.3 }, { dmg: p.dmg }); F.emit('gored', c, f, p); if (last) { c.stage = 'end'; c.t = 0; } }
      if (c.t > p.max || B.wall > 16) { c.stage = 'end'; c.t = 0; }
    } else if (c.t > p.end) c.to('idle');
  },
  dive(F, c, p, dt) {
    const f = c.foe, B = c.body;
    if (c.stage === 'wind') { c.faceRate = 4; if (c.t > p.fire) { c.stage = 'air'; c.t = 0; B.hop(p.hop); F.emit('leap', c, p); } }
    else if (c.stage === 'air') {
      c.faceRate = 3; const left = Math.max(0.12, p.hop / 29 - c.t), y = F.bearing(c), d = Math.min(p.reach, Math.max(0, F.gap(c) - 2)), v = clamp(d / left, 0, 135); c.root = { x: Math.sin(y) * v, z: Math.cos(y) * v };
      if ((B.grounded && c.t > 0.2) || (c.t > 0.5 && F.gap(c) < 5 && B.pos.y - f.body.pos.y < 34)) { c.stage = 'end'; c.t = 0; F.emit('nova', c, p); if (F.gap(c) < p.range && open(f) && !f.body.dashing) land(F, c, p); } if (c.t > 3) c.to('idle');
    } else if (c.t > p.end) c.to('idle');
  },
  hold(F, c, p, dt, fwd) {
    const f = c.foe, B = c.body;
    if (c.stage === 'wind') { c.faceRate = 3; const g = clamp(F.gap(c) - 2, 0, p.lunge); if (c.t < p.fire) fwd(g / Math.max(0.1, p.fire - c.t) * 0.8); else if (F.gap(c) < p.reach && F.offAngle(c) < 0.9 && f.body.grounded && open(f) && f.body.pos.y - B.pos.y < 6) { F.drop(f); f.to('held'); f.body.seize?.(); c.stage = 'hold'; c.t = 0; F.emit('grabbed', c, f); } else { c.stage = 'end'; c.t = 0; } }
    else if (c.stage === 'hold') {
      if (f.state !== 'held') { c.to('idle'); return; } if (c.t > 0.3 && !c.hopped) { c.hopped = true; B.hop(p.hop); F.emit('leap', c, p); } f.body.carry(B, clamp(c.t / 0.6));
      const drop = p.drop ? c.t > 0.3 + p.hop / 58 : c.t > 0.6 && B.grounded; if (drop || c.t > 4) { c.hopped = false; f.body.release?.(); F.launch(f, p.launch[0], p.launch[1], B.yaw); if (p.drop) f.throwDmg = p.dmg * c.tune.damage; else { F.wound(f, p.dmg, { aim: 'head', strong: true }); F.hurt(c, f, p.dmg * c.tune.damage, 'power'); F.emit('nova', c, { ...p, range: 40 }); } F.emit('thrown', c, f); c.stage = 'end'; c.t = 0; }
    } else if (c.t > p.end && B.grounded) c.to('idle');
  },
  burrow(F, c, p, dt) {
    const f = c.foe, y = F.bearing(c);
    if (c.stage === 'wind') { c.faceRate = 2; if (c.t > p.dive) { c.stage = 'under'; c.t = 0; c.hidden = true; F.emit('dive', c); } }
    else if (c.stage === 'under') { c.faceRate = 6; c.root = { x: Math.sin(y) * p.speed, z: Math.cos(y) * p.speed }; if (F.dist(c) < 26 || c.t > p.max) { c.stage = 'tell'; c.t = 0; F.emit('tell', c); } }
    else if (c.stage === 'tell') { if (c.t > p.tell) { c.stage = 'up'; c.t = 0; c.hidden = false; F.emit('erupt', c); if (F.dist(c) < p.range + 22 && f.body.pos.y < 9 && !f.out && !f.safe) { F.wound(f, p.dmg, { aim: 'gut', strong: true }); F.hurt(c, f, p.dmg * c.tune.damage, 'power'); if (f.state !== 'ko') F.launch(f, 26, 27, y); } } }
    else if (c.t > p.end) c.to('idle'); if (c.power && c.t < p.max + 1) c.dur = 99;
  },
  wave(F, c, p) {
    const B = c.body; if (c.t < p.fire) c.faceRate = c.t < p.fire * 0.7 ? 2.6 : 0;
    else if (c.stage === 'wind') { c.stage = 'fire'; const n = p.lanes || 1; for (let i = 0; i < n; i++) { const yaw = B.yaw + (i - (n - 1) / 2) * 0.3; F.waves.push({ c, p, x: B.pos.x, z: B.pos.z, yaw, d: 30, hit: false, end: F.world.ray({ x: B.pos.x, y: 5, z: B.pos.z }, dir(yaw), p.range) }); } F.emit('wave', c, p); }
    if (c.t > p.end) c.to('idle');
  },
  zone(F, c, p) {
    const f = c.foe, B = c.body; c.faceRate = c.t < p.fire ? 2.5 : 0;
    if (!c.landed && c.t >= p.fire) {
      c.landed = true; c.stage = 'fire'; let x = B.pos.x, z = B.pos.z; const y = F.bearing(c), d = F.dist(c), want = p.at === 'self' ? 0 : p.at === 'foe' ? (d < p.range ? d : p.range) : Math.min(p.range, d); x += Math.sin(y) * want; z += Math.cos(y) * want;
      const Z = { c, p, x, z, r: p.r, t: 0, life: p.delay ? p.delay + 0.1 : p.last, tick: 0 }; F.zones.push(Z); F.emit('zone', Z);
    } if (c.t > p.end) c.to('idle');
  },
  buff(F, c, p) {
    if (!c.landed && c.t >= p.fire) { c.landed = true; c.stage = 'fire'; c.buffs[c.power] = p.last; if (p.heal) c.hp = Math.min(c.maxHp, c.hp + p.heal); if (p.decoys) c.decoys = p.decoys; if (p.mend) F.mend(c); F.emit('buff', c, c.power, p); } if (c.t > p.end) c.to('idle');
  },
  bolt(F, c, p, dt) {
    c.faceRate = c.t < p.fire ? 2.8 : 0.5; const n = p.n || 1, due = Math.min(n, Math.floor((c.t - p.fire) / (p.gap || 1)) + 1);
    while (c.t >= p.fire && (c.shot || 0) < due) { c.stage = 'fire'; const i = c.shot = (c.shot || 0) + 1; shoot(F, c, p, i - 1, n); } if (c.t > p.end && (c.shot || 0) >= n) c.to('idle');
  },
};

function shoot(F, c, p, i, n) {
  const B = c.body, f = c.foe, k = B.k || 1, near0 = !f.hidden && F.offAngle(c) < 1, y0 = near0 ? F.bearing(c) : B.yaw, d = near0 ? F.dist(c) : 110, u = n > 1 ? i / (n - 1) - 0.5 : 0;
  const o = c.muzzle?.(c.power, i) || { x: B.pos.x + Math.sin(B.yaw) * 14, y: B.pos.y + 54 * k, z: B.pos.z + Math.cos(B.yaw) * 14 }, s = { c, p, id: ++F.serial, x: o.x, y: o.y, z: o.z, t: 0, life: p.life || 3.2, drop: 0 };
  if (p.lob) { const r = F.rand, a = r() * TAU, off = i ? p.spread * Math.sqrt(r()) : p.spread * 0.2, tx = B.pos.x + Math.sin(y0) * d + Math.sin(a) * off, tz = B.pos.z + Math.cos(y0) * d + Math.cos(a) * off, D = Math.hypot(tx - o.x, tz - o.z), T = Math.max(0.55, D / p.speed); s.drop = 60; s.vx = (tx - o.x) / T; s.vz = (tz - o.z) / T; s.vy = ((near0 ? f.body.pos.y : 0) + 22 - o.y) / T + 30 * T; }
  else { const a = y0 + u * (p.spread || 0) * (p.fan || p.home ? 1 : 2), v = p.speed, ty = near0 ? f.body.pos.y + 38 : 38, T = Math.max(0.2, d / v); s.vx = Math.sin(a) * v; s.vz = Math.cos(a) * v; s.vy = p.loft ? p.loft : clamp((ty - o.y) / T, -60, 60); }
  F.shots.push(s); F.emit('bolt', s, i);
}

/** Everything that lives on after the fighter who made it has moved on. */
export function runField(F, dt) {
  for (const s of F.shots) {
    const { c, p } = s, f = c.foe; s.t += dt;
    if (p.home && !f.hidden && s.t > 0.18 && !(f.mod('hide') > 1)) { const tx = f.body.pos.x - s.x, ty = f.body.pos.y + 38 - s.y, tz = f.body.pos.z - s.z, d = Math.hypot(tx, ty, tz) || 1, k = Math.min(1, p.home * dt * (s.t > 0.4 ? 2 : 1)), v = Math.hypot(s.vx, s.vy, s.vz) || 1; s.vx += (tx / d * v - s.vx) * k; s.vy += (ty / d * v - s.vy) * k * 1.6; s.vz += (tz / d * v - s.vz) * k; const w = p.speed / (Math.hypot(s.vx, s.vy, s.vz) || 1), m = 1 + (w - 1) * Math.min(1, dt * 4); s.vx *= m; s.vy *= m; s.vz *= m; }
    s.vy -= s.drop * dt; const v = Math.hypot(s.vx, s.vy, s.vz) || 1, step = v * dt, wall = F.world.ray({ x: s.x, y: s.y, z: s.z }, { x: s.vx / v, y: s.vy / v, z: s.vz / v }, step + 1); s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    const dx = f.body.pos.x - s.x, dz = f.body.pos.z - s.z, big = f.body.extent(wrapAngle(Math.atan2(-dx, -dz) - f.body.yaw)), dy = s.y - f.body.pos.y;
    if (!s.passed && Math.hypot(dx, dz) < big * 0.72 + p.size && dy > -4 && dy < (f.body.big ? 62 : 80) * (f.body.k || 1)) {
      if (open(f) && f.body.dashing) { s.passed = true; F.emit('dodge', c, f); } else if (open(f)) { s.dead = true; if (f.decoys > 0) { f.decoys--; F.emit('decoy', f); } else land(F, c, p, { yaw: Math.atan2(s.vx, s.vz) }); F.emit('boltHit', s, f); }
    }
    if (!s.dead && (wall < step + 0.5 || s.y <= 0.5 || s.t > s.life)) { s.dead = true; F.emit('boltEnd', s, wall < step + 0.5); }
  }
  for (const w of F.waves) {
    const { c, p } = w, f = c.foe, s = Math.sin(w.yaw), k = Math.cos(w.yaw), was = w.d; w.d += p.speed * dt; F.emit('furrow', c, w.x + s * w.d, w.z + k * w.d, w);
    const dx = f.body.pos.x - w.x, dz = f.body.pos.z - w.z, along = dx * s + dz * k, off = Math.abs(dx * k - dz * s); if (!w.hit && along > was - 12 && along < w.d + 8 && off < p.width && f.body.pos.y < 5 && f.body.grounded && !f.out && !f.safe && !f.hidden) { w.hit = true; for (const o of F.waves) if (o.c === c) o.hit = true; F.wound(f, p.dmg, { aim: 'shin', strong: true }); F.hurt(c, f, p.dmg * c.tune.damage, 'power'); if (f.state !== 'ko') { if (p.launch) F.launch(f, p.launch[0], p.launch[1], w.yaw); else F.stun(f, p.stun, w.yaw, 12); } }
    if (w.d > w.end) w.dead = true;
  }
  for (const z of F.zones) {
    const { c, p } = z, f = c.foe; z.t += dt; const dx = z.x - f.body.pos.x, dz = z.z - f.body.pos.z, d = Math.hypot(dx, dz), inside = d < z.r + 6 && f.body.pos.y < 12 && !f.hidden && f.state !== 'ko';
    if (p.delay) { if (!z.blown && z.t >= p.delay) { z.blown = true; F.emit('zoneBurst', z); if (inside && open(f) && !f.body.dashing) land(F, c, p, { dmg: p.burst, yaw: p.at === 'foe' ? F.bearing(c) : Math.atan2(-dx, -dz) }); } }
    else if (inside) { if (p.slow) f.ail.slow = 0.25; if (p.blind && !(f.ail.blind > 0.3)) afflict(F, f, p); if (p.pull && !f.out && d > 6) f.body.shove(dx / d * p.pull * dt * 6, dz / d * p.pull * dt * 6); if ((z.tick -= dt) <= 0) { z.tick = 0.25; F.hurt(c, f, p.dps * 0.25 * c.tune.damage, 'burn'); } }
    if (z.t > z.life) { z.dead = true; F.emit('zoneEnd', z); }
  }
  for (const k of ['shots', 'waves', 'zones']) if (F[k].some((o) => o.dead)) F[k] = F[k].filter((o) => !o.dead);
}
export const runPower = (F, c, dt, fwd) => { const p = POWERS[c.power]; fwd(0); c.faceRate = 0; RUN[p.type](F, c, p, dt, fwd); };
