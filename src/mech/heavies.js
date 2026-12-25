// The big frames: Iron Cantor, Tallow King, Dredge Mother, Quarry Saint.
import { Forge, plate, box, cyl, torus, ball, lathe, hose, PI, HALF } from './forge.js';

/** IRON CANTOR: a walking bell tower. The torso is the bell, the back is a rank of organ pipes. */
export function buildCantor(pal) {
  const F = new Forge({ ankle: 6.6, thigh: 17.5, shin: 17.5, hipX: 8.4, stance: 12, clavX: 11.5, clavY: 13.5, shoulder: 9, upperArm: 14, foreArm: 15.5, neckY: 19, hand: 1.18 }, { armor: '#5f8577', accent: '#c29a45', dark: '#2a2b30', core: '#ffcf70', eye: '#ffe6a0', ring: '#ffc456', ...pal }), A = (...a) => F.A(...a);
  F.hips({ w: 14, d: 9 });
  // the bell
  A('chest', 'armor', lathe([[0, 19], [4.6, 18.6], [7.6, 16.6], [8.8, 13], [9.4, 8], [10.6, 3.6], [12.8, 0], [14.6, -2], [14.2, -2.9], [12, -2.2], [10, 0.6]], 40, 0.12), [0, 0, 0], [0, 0, 0], [1, 1, 0.84]);
  for (const [y, r, m] of [[-1.7, 14.5, 'accent'], [0.4, 12.9, 'steel'], [4, 10.8, 'accent'], [12.6, 9.2, 'accent'], [15.8, 8.4, 'steel']]) A('chest', m, torus(r, 0.48, 44), [0, y, 0], [HALF, 0, 0], [1, 0.84, 1]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; A('chest', i % 2 ? 'accent' : 'dark', plate([[-0.9, 2], [0.9, 2], [1.2, -1.6], [0, -2.6], [-1.2, -1.6]], 0.6, 0.15), [Math.sin(a) * 9.9, 8.2, Math.cos(a) * 8.4], [0.1, a, 0]); }
  A('chest', 'dark', ball(3.4), [0, -4.2, 0]); A('chest', 'steel', cyl(0.9, 1.3, 7, 12), [0, -0.8, 0]); A('chest', 'ring', torus(11.6, 0.26, 44), [0, -2.6, 0], [HALF, 0, 0], [1, 0.84, 1]);
  // speaking arch: three lancet windows with the reactor behind
  for (const x of [-3.6, 0, 3.6]) { const h = x ? 6 : 8.4; A('chest', 'dark', plate([[-1.5, 0], [1.5, 0], [1.5, h * 0.68], [0, h], [-1.5, h * 0.68]], 1.6, 0.2), [x, 5, 7.7 - Math.abs(x) * 0.16], [0, x * 0.09, 0]); A('chest', 'core', plate([[-0.9, 0.5], [0.9, 0.5], [0.9, h * 0.64], [0, h * 0.88], [-0.9, h * 0.64]], 0.5, 0.1), [x, 5, 8.5 - Math.abs(x) * 0.16], [0, x * 0.09, 0]); for (let i = 1; i < 4; i++) A('chest', 'steel', box(2.2, 0.26, 0.4, 0.05), [x, 5 + i * h * 0.19, 8.85 - Math.abs(x) * 0.16], [0, x * 0.09, 0]); }
  // organ pipes, tallest in the middle
  for (let i = -5; i <= 5; i++) { const q = Math.abs(i), h = 31 - q * 3.4, x = i * 2.5, z = -9.6 + q * 0.5; A('chest', q % 2 ? 'accent' : 'steel', cyl(1.12, 1.12, h, 16), [x, 3 + h / 2, z]); A('chest', 'dark', cyl(0.84, 0.84, 0.3, 16), [x, 3.05 + h, z]); A('chest', 'accent', torus(1.2, 0.2, 16), [x, 2 + h, z], [HALF, 0, 0]); A('chest', 'dark', box(1.1, 1.6, 0.8, 0.1), [x, 8.4, z + 0.8], [0.4, 0, 0]); A('chest', 'accent', lathe([[0.4, -3], [1.2, 0], [1.1, 0.1]], 14), [x, 3, z]); }
  A('chest', 'armor', box(28, 2.2, 4, 0.5), [0, 12, -9.8]); A('chest', 'armor', box(24, 2.6, 5, 0.6), [0, 2.4, -9]); A('chest', 'dark', box(18, 9, 5, 0.6), [0, 6, -7]);
  F.both((s) => {
    F.arm(s, { upper: 'drum', fore: 'drum', w: 6.6, fw: 8, ball: 4.2 }); F.leg(s, { thigh: 'drum', shin: 'slab', w: 8.8, sw: 9.4, foot: 'block' });
    A('clav' + s, 'armor', lathe([[0, 6.6], [3, 6], [4.8, 3.8], [5.6, 0], [7, -3.2], [6.7, -4], [5.4, -2.6]], 30, 0.15), [9, 0.6, 0]); for (const [y, r] of [[-3.4, 6.9], [0.2, 5.7], [4, 4.6]]) A('clav' + s, 'accent', torus(r, 0.34, 30), [9, 0.6 + y, 0], [HALF, 0, 0]); A('clav' + s, 'accent', ball(1.1), [9, 7.8, 0]); A('clav' + s, 'steel', cyl(0.4, 0.4, 2, 8), [9, 7, 0]);
    A('fore' + s, 'ring', torus(4.6, 0.24, 30), [0, -13.4, 0], [HALF, 0, 0]); A('chest', 'rubber', hose([[4, 1, -7], [9, -1, -7], [12, 4, -4], [12, 11, -2]], 0.5)); A('hips', 'accent', lathe([[0.4, 2.4], [1.5, 1.6], [2.4, -1.4], [2.1, -1.6]], 18), [6.4, -4.4, 6]);
  });
  F.neck(); A('head', 'armor', lathe([[0, 9.4], [1.2, 9], [3.4, 6.4], [4.4, 2.4], [5.6, -0.6], [5.2, -1.2]], 26, 0.2), [0, 0.6, -0.4], [0, 0, 0], [0.92, 1, 1]); A('head', 'dark', box(5.4, 4.8, 3, 0.5), [0, 2.2, 2.6]); A('head', 'accent', torus(5.2, 0.4, 26), [0, 0.1, -0.4], [HALF, 0, 0], [0.92, 1, 1]);
  for (let i = -2; i <= 2; i++) A('head', 'steel', box(0.36, 2.4, 0.5, 0.08), [i * 0.92, 0.9, 4.2]); A('head', 'eye', box(4.4, 0.5, 0.4, 0.08), [0, 3.5, 4.05]); A('head', 'armor', plate([[-2.9, 1.6], [2.9, 1.6], [2.2, -0.2], [-2.2, -0.2]], 1, 0.2), [0, 4.2, 4.1], [0.3, 0, 0]); A('head', 'accent', plate([[-0.6, 0], [0.6, 0], [0.5, 5], [0, 7], [-0.5, 5]], 1.1, 0.2), [0, 7, 1.4], [-0.35, 0, 0]);
  F.lamps(11, 16.8, 5); F.jet(8, 1.6, -8.8, 1.1); return F.done();
}

/** TALLOW KING: a blast furnace with a crown of burning stacks and forearms like ladles. */
export function buildTallow(pal) {
  const F = new Forge({ ankle: 6.4, thigh: 14.5, shin: 14.5, hipX: 9.6, stance: 13.5, waist: 4.4, belly: 5, clavX: 13, clavY: 15.5, shoulder: 10, upperArm: 16, foreArm: 18.5, neckY: 19, neckZ: 5, hand: 1.6 }, { armor: '#4b4442', accent: '#d8c79c', dark: '#1f1c1d', core: '#ff5a16', eye: '#ffb14a', ring: '#ff7a2a', ...pal }), A = (...a) => F.A(...a);
  F.hips({ w: 17, d: 11, style: 'rivet' });
  // furnace belly: a fat drum on its side with a barred firebox door
  A('chest', 'armor', lathe([[3, 21], [9, 20], [13, 15.5], [14.6, 9], [13.6, 3], [10, -1.6], [6, -2.4]], 40, 0.1), [0, 0, 0], [0, 0, 0], [1, 1, 0.82]); for (const [y, r] of [[18.4, 10.8], [13.4, 13.9], [6, 14.5], [0.8, 12.1]]) { A('chest', 'dark', torus(r, 0.75, 44), [0, y, 0], [HALF, 0, 0], [1, 0.82, 1]); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; A('chest', 'steel', ball(0.34, 0, 8), [Math.sin(a) * (r + 0.6), y, Math.cos(a) * (r + 0.6) * 0.82]); } }
  A('chest', 'dark', cyl(6.4, 6.4, 2, 30), [0, 8.4, 11.2], [HALF, 0, 0]); A('chest', 'core', cyl(5.2, 5.2, 0.5, 30), [0, 8.4, 12.2], [HALF, 0, 0]); A('chest', 'accent', torus(6.1, 0.75, 34), [0, 8.4, 12.3]); for (let i = -3; i <= 3; i++) A('chest', 'frame', box(0.72, 2 * Math.sqrt(29 - (i * 1.5) ** 2), 0.8, 0.12), [i * 1.5, 8.4, 12.9]); A('chest', 'frame', box(11, 0.9, 0.9, 0.12), [0, 8.4, 13.2]); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; A('chest', 'steel', cyl(0.5, 0.5, 0.6, 6), [Math.sin(a) * 6.9, 8.4 + Math.cos(a) * 6.9, 12.2], [HALF, 0, 0]); }
  // poured tallow, set hard over the rim
  for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2 + 0.1, l = 3 + (i * 7 % 5) * 1.3; A('chest', 'accent', lathe([[0, 0.6], [1.3, 0], [1.2, -l * 0.7], [1.5, -l], [0, -l - 1.3]], 10), [Math.sin(a) * 10.6, 18.6, Math.cos(a) * 8.7], [Math.cos(a) * -0.35, 0, Math.sin(a) * 0.35]); }
  // stacks
  for (const [x, z, h, r] of [[0, -9, 20, 2.3], [5.8, -8, 15, 1.9], [-5.8, -8, 15, 1.9], [10.4, -5, 10, 1.5], [-10.4, -5, 10, 1.5]]) { A('chest', 'dark', cyl(r * 0.92, r * 1.15, h, 20), [x, 16 + h / 2, z], [-0.1, 0, -x * 0.012]); for (const t of [0.35, 0.7, 0.98]) A('chest', t > 0.9 ? 'accent' : 'armor', torus(r * 1.08, 0.42, 20), [x + x * 0.012 * h * t, 16 + h * t, z - h * t * 0.1], [HALF, 0, 0]); A('chest', 'core', cyl(r * 0.7, r * 0.7, 0.3, 16), [x + x * 0.012 * h, 16.1 + h, z - h * 0.1]); }
  F.both((s) => {
    F.arm(s, { upper: 'rivet', fore: 'rivet', w: 8, fw: 11.5, ball: 5.2, foreOpt: { top: 0.8, tip: 1.12 } }); F.leg(s, { thigh: 'rivet', shin: 'rivet', w: 10.4, sw: 11, foot: 'block' });
    A('clav' + s, 'armor', lathe([[0, 6.4], [4, 5.8], [7, 3], [8, -1.4], [7.4, -2.4]], 30, 0.15), [9, 1, 0]); A('clav' + s, 'dark', torus(7.8, 0.7, 32), [9, -0.6, 0], [HALF, 0, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; A('clav' + s, 'steel', ball(0.36, 0, 8), [9 + Math.sin(a) * 7.2, 2, Math.cos(a) * 7.2]); } for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, l = 2 + (i * 5 % 4); A('clav' + s, 'accent', lathe([[0, 0.5], [1.1, 0], [1, -l], [0, -l - 1]], 9), [9 + Math.sin(a) * 5, 5.4, Math.cos(a) * 5], [Math.cos(a) * -0.6, 0, Math.sin(a) * 0.6]); }
    // ladle forearm: glowing seams between the plates
    for (const y of [-6.4, -10.4, -14.2]) A('fore' + s, 'core', torus(5.5 + -y * 0.045, 0.3, 26), [0, y, 0], [HALF, 0, 0]); A('fore' + s, 'dark', torus(6.4, 1, 26), [0, -16.8, 0], [HALF, 0, 0]); A('chest', 'rubber', hose([[6, 1, -9], [12, 2, -9], [15, 9, -6], [14, 15, -3]], 0.8));
  });
  F.neck(); A('head', 'dark', box(7, 5.6, 6.4, 0.8, { tx: 0.85 }), [0, 2, 0]); A('head', 'armor', plate([[-3.6, 2.6], [3.6, 2.6], [3.9, -0.6], [2.4, -3.4], [-2.4, -3.4], [-3.9, -0.6]], 1.6, 0.4), [0, 1.8, 3.2]); for (const x of [1.75, -1.75]) A('head', 'eye', box(1.8, 0.7, 0.4, 0.1), [x, 3, 4.1], [0, 0, x > 0 ? 0.2 : -0.2]); for (let i = 0; i < 4; i++) A('head', 'core', box(0.5, 1.8, 0.4, 0.06), [-1.5 + i, 0, 4]);
  A('head', 'accent', torus(4.5, 0.8, 30), [0, 5.2, 0], [HALF, 0, 0]); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, h = i ? 4.2 + (i % 2) * 1.8 : 6.6; A('head', 'accent', cyl(0.75, 0.95, h, 12), [Math.sin(a) * 4.4, 5.2 + h / 2, Math.cos(a) * 4.4]); A('head', 'core', lathe([[0, 2.2], [0.35, 1], [0.6, 0.2], [0, 0]], 8), [Math.sin(a) * 4.4, 5.3 + h, Math.cos(a) * 4.4]); }
  F.lamps(12, 19, 6); F.jet(8, 2.4, -9.4, 1.2); return F.done({ stacks: [[0, 37, -11], [5.8, 32, -10], [-5.8, 32, -10]] });
}

/** DREDGE MOTHER: harbour salvage plant on legs. Lattice arms, a tower crane over one shoulder, a cab for a head. */
export function buildDredge(pal) {
  const F = new Forge({ ankle: 6.4, thigh: 16, shin: 16, hipX: 8.6, stance: 12.5, clavX: 11.5, clavY: 12.5, shoulder: 9.5, upperArm: 15, foreArm: 18, neckY: 15.5, neckZ: 3.5, hand: 1.35 }, { armor: '#c08e2e', accent: '#3d6f6a', dark: '#2b2724', core: '#ffae42', eye: '#fff0c0', ring: '#ffb347', ...pal }), A = (...a) => F.A(...a);
  F.hips({ w: 15, d: 10, style: 'rivet' });
  A('chest', 'dark', box(20, 15, 12, 0.8), [0, 7, -0.6]); A('chest', 'armor', box(22, 5, 13.4, 0.7, { tx: 0.9 }), [0, 13, -0.4]); A('chest', 'accent', box(16, 5.4, 13, 0.6, { tx: 1.2 }), [0, 2.2, 0]);
  // excavator bucket for a breastplate
  A('chest', 'armor', plate([[-9, 5.4], [9, 5.4], [8.2, -3.6], [-8.2, -3.6]], 3.2, 0.6), [0, 7.2, 6.8], [-0.12, 0, 0]); for (let i = -3; i <= 3; i++) A('chest', 'steel', plate([[-0.9, 1.4], [0.9, 1.4], [0.55, -2.4], [-0.55, -2.4]], 1.5, 0.25), [i * 2.45, 2.6, 8.4], [-0.35, 0, 0]); for (let i = 0; i < 7; i++) A('chest', i % 2 ? 'dark' : 'accent', box(1.7, 2, 0.5, 0.08), [-7.2 + i * 2.4, 11.4, 8.4], [-0.12, 0, 0.5]); A('chest', 'core', box(6.4, 1.3, 0.5, 0.1), [0, 7.6, 8.7], [-0.12, 0, 0]); for (let i = 0; i < 5; i++) A('chest', 'steel', box(0.4, 1.9, 0.6, 0.08), [-2.6 + i * 1.3, 7.6, 8.95], [-0.12, 0, 0]);
  // engine deck, cable drums and the crane
  A('chest', 'accent', box(15, 10, 7, 0.6), [0, 6.6, -9]); F.vents('chest', 0, 10.4, -12.8, 12, 6, [-0.5, 0, 0], 1.4); for (const x of [-4.4, 4.4]) { A('chest', 'dark', cyl(2.6, 2.6, 5.6, 22), [x, 14.4, -9.6], [0, 0, HALF]); for (const e of [-2.8, 2.8]) A('chest', 'armor', cyl(3.3, 3.3, 0.5, 24), [x + e, 14.4, -9.6], [0, 0, HALF]); for (let i = 0; i < 6; i++) A('chest', 'steel', torus(2.72, 0.24, 22), [x - 1.9 + i * 0.76, 14.4, -9.6], [0, HALF, 0]); }
  { const L = 40, sx = 7.5, bx = (t) => [sx + t * 7, 15 + t * 30, -9 - t * 5]; for (const [ox, oz] of [[1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) A('chest', 'armor', hose([0, 0.5, 1].map((t) => { const p = bx(t), q = 1 - t * 0.55; return [p[0] + ox * q, p[1], p[2] + oz * q]; }), 0.42, 8)); for (let i = 0; i < 12; i++) { const p = bx((i + 0.5) / 12), q = 2.9 * (1 - i / 12 * 0.55); for (const z of [1, -1]) A('chest', 'accent', box(q * 1.25, 0.36, 0.36, 0.06), [p[0], p[1], p[2] + z * q * 0.46], [0, 0, i % 2 ? 0.75 : -0.75]); for (const x of [1, -1]) A('chest', 'accent', box(0.36, 0.36, q * 1.25, 0.06), [p[0] + x * q * 0.46, p[1], p[2]], [i % 2 ? 0.75 : -0.75, 0, 0]); }
    const tip = bx(1); A('chest', 'dark', cyl(1.7, 1.7, 1, 18), [tip[0], tip[1] + 0.6, tip[2]], [0, 0, HALF]); A('chest', 'steel', cyl(0.16, 0.16, 15, 6), [tip[0] + 0.4, tip[1] - 7, tip[2] - 1.4]); A('chest', 'dark', ball(4.1, 0.25, 26), [tip[0] + 0.4, tip[1] - 17.4, tip[2] - 1.4]); A('chest', 'accent', torus(4.12, 0.36, 26), [tip[0] + 0.4, tip[1] - 17.4, tip[2] - 1.4], [HALF, 0, 0]); A('chest', 'steel', hose([[4.4, 17, -9.6], [9, 32, -12], tip], 0.18, 10)); A('chest', 'lamp', ball(0.5, 0, 10), [tip[0], tip[1] + 2, tip[2]]); }
  F.both((s, k) => {
    F.arm(s, { upper: 'truss', fore: k > 0 ? 'truss' : 'rivet', w: 7.4, fw: k > 0 ? 8.4 : 9.4, ball: 4.4 }); F.leg(s, { thigh: 'rivet', shin: 'truss', w: 9, sw: 9.6, foot: 'block', knee: 'accent' });
    A('clav' + s, k > 0 ? 'accent' : 'armor', box(12, 7.6, 11.6, 0.8, { tx: 0.8, tz: 0.85 }), [8.6, 1.6, 0]); A('clav' + s, 'dark', box(12.6, 1.2, 12.2, 0.25), [8.6, -1.8, 0]); F.rivets('clav' + s, 4, 0.4, 13.4, 0.4, 6.1, 7, 0.32); F.rivets('clav' + s, 4, 0.4, 13.4, 0.4, -6.1, 7, 0.32); for (let i = 0; i < 4; i++) A('clav' + s, 'dark', box(1.3, 3.4, 0.4, 0.06), [5 + i * 2.6, 3, 5.8], [-0.12, 0, 0.5]);
    // caterpillar tread wrapped round each shin
    for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, ry = 7.6, rz = 3.4; A('shin' + s, 'rubber', box(3.4, 1, 2.4, 0.16), [6.1, -8.6 + Math.sin(a) * ry, Math.cos(a) * rz], [-Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rz), 0, 0]); } for (const y of [-3.6, -8.6, -13.6]) A('shin' + s, 'steel', cyl(2.1, 2.1, 2.6, 18), [6, y, 0], [0, 0, HALF]);
    if (k > 0) { for (const a of [0, 2.1, 4.2]) A('handL', 'armor', plate([[-1.2, 0], [1.4, 0], [3.4, -5], [2.2, -9], [0.6, -6]], 2.2, 0.35), [Math.sin(a) * 2.4, -2, Math.cos(a) * 2.4], [0, a - HALF, 0]); A('foreL', 'accent', cyl(5, 5, 2, 24), [0, -16, 0]); }
  });
  F.neck(); A('head', 'armor', box(8.4, 7.4, 8, 0.7, { tx: 0.92, tz: 0.8 }), [0, 3, 0.4]); A('head', 'dark', box(7, 4, 1, 0.3), [0, 3.8, 4.1], [-0.1, 0, 0]); for (const x of [-1.75, 1.75]) A('head', 'eye', box(2.9, 2.6, 0.4, 0.12), [x, 4, 4.5], [-0.1, 0, 0]); for (const x of [-4.2, 4.2]) A('head', 'eye', box(0.4, 2.2, 3, 0.1), [x, 4, 1]); A('head', 'accent', box(9.4, 1, 9.6, 0.3), [0, 7.2, 0.8]); A('head', 'dark', plate([[-3, 1], [3, 1], [2.4, -1.4], [-2.4, -1.4]], 1.2, 0.2), [0, 0.2, 4.4]); for (const x of [-2.6, 0, 2.6]) A('head', 'lamp', cyl(0.7, 0.7, 0.5, 12), [x, 8.2, 4.2], [HALF, 0, 0]); A('head', 'steel', cyl(0.14, 0.14, 7, 6), [-3.6, 10.8, -2.4]);
  F.lamps(10, 15, 7.2); F.jet(8.4, 1.6, -10.4, 1.15); return F.done();
}

/** QUARRY SAINT: cut stone and gilt. A saw blade for a halo, drill cores on the forearms. */
export function buildQuarry(pal) {
  const F = new Forge({ ankle: 6.8, thigh: 15.5, shin: 15, hipX: 9.4, stance: 13.5, clavX: 13, clavY: 14.5, shoulder: 9.5, upperArm: 15, foreArm: 16.5, neckY: 17.5, neckZ: 3.4, hand: 1.5 }, { armor: '#a29b8c', accent: '#b98a2f', dark: '#35322f', core: '#ffd36b', eye: '#fff3c8', ring: '#ffd98a', ...pal }), A = (...a) => F.A(...a);
  F.hips({ w: 17, d: 11 });
  // stacked ashlar blocks, each course set back from the last
  A('chest', 'dark', box(22, 17, 12, 0.8), [0, 7.6, -0.4]); for (let r = 0; r < 4; r++) { const w = [14, 19, 23.5, 25][r], y = 1 + r * 4.6, n = [3, 4, 4, 5][r]; for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + 0.5) / n; if (r > 0 && r < 3 && Math.abs(x) < 3.4) continue; A('chest', 'armor', box(w / n * 0.94, 4.3, 5, 0.55), [x, y, 5.2 + r * 0.6 - Math.abs(x) * 0.1], [0, x * 0.022, 0]); A('chest', 'armor', box(w / n * 0.94, 4.3, 4, 0.55), [x, y, -6.4]); } }
  // cross-shaped stained window
  A('chest', 'dark', box(5, 12, 2, 0.3), [0, 7.8, 5.8]); A('chest', 'accent', box(10.4, 3.6, 1.6, 0.3), [0, 9.6, 7.6]); A('chest', 'accent', box(3.8, 12.4, 1.6, 0.3), [0, 7.8, 7.6]); A('chest', 'core', box(9, 2.2, 0.6, 0.1), [0, 9.6, 8.5]); A('chest', 'core', box(2.4, 11, 0.6, 0.1), [0, 7.8, 8.5]); for (const [x, y] of [[-3, 9.6], [3, 9.6], [0, 4.6], [0, 7], [0, 12]]) A('chest', 'dark', box(x ? 0.3 : 2.5, x ? 2.3 : 0.3, 0.3, 0.05), [x, y, 8.9]);
  // halo
  { const C = [0, 23, -6.4], R = 12.5; A('chest', 'steel', cyl(R, R, 0.9, 60, 0.4), C, [HALF, 0, 0]); A('chest', 'accent', torus(R * 0.82, 0.7, 60), [C[0], C[1], C[2] + 0.5]); A('chest', 'ring', torus(R * 0.68, 0.24, 60), [C[0], C[1], C[2] + 0.7]); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; A('chest', i % 2 ? 'steel' : 'accent', plate([[-1.5, 0], [1.4, 0], [1.9, 3.2], [0.4, 2]], 0.9, 0.15), [C[0] + Math.sin(a) * (R - 0.4), C[1] + Math.cos(a) * (R - 0.4), C[2]], [0, 0, -a]); if (i % 3 === 0) A('chest', 'accent', box(0.7, R * 0.6, 0.6, 0.1), [C[0] + Math.sin(a) * R * 0.46, C[1] + Math.cos(a) * R * 0.46, C[2] + 0.5], [0, 0, -a]); } A('chest', 'frame', cyl(2.2, 2.2, 5, 18), [0, 20, -6.4]); }
  A('chest', 'dark', cyl(5, 5, 11, 26), [0, 8, -9.4]); for (const y of [4, 8, 12]) A('chest', 'accent', torus(5.05, 0.5, 26), [0, y, -9.4], [HALF, 0, 0]);
  const drill = (bone, x, y, z, L, r, rot) => { A(bone, 'dark', cyl(r * 1.1, r * 1.1, L * 0.3, 18), [x, y + L * 0.12, z], rot); A(bone, 'steel', cyl(r * 0.9, 0.2, L, 18, 0.5), [x, y - L * 0.5, z], rot); for (let i = 0; i < 6; i++) A(bone, 'accent', torus(r * 0.92 * (1 - i / 6.6), 0.26, 16, PI * 1.6), [x, y - L * (0.05 + i * 0.145), z], [HALF, 0.22, i]); };
  F.both((s) => {
    F.arm(s, { upper: 'slab', fore: 'slab', w: 8.4, fw: 10.8, ball: 5 }); F.leg(s, { thigh: 'slab', shin: 'slab', w: 10.4, sw: 11, foot: 'block', knee: 'accent' });
    for (let i = 0; i < 3; i++) A('clav' + s, 'armor', box(15 - i * 2.6, 3.4, 14 - i * 2.4, 0.6), [8.6 - i * 0.4, -0.8 + i * 3.5, 0]); A('clav' + s, 'accent', box(12.4, 0.8, 11.8, 0.2), [8.4, 1.1, 0]); A('clav' + s, 'accent', plate([[-1.8, -2.4], [1.8, -2.4], [1.8, 1], [0, 3.4], [-1.8, 1]], 0.8, 0.2), [8.4, 3.6, 6], [-0.16, 0, 0]);
    drill('fore' + s, 7.4, -9, 0, 14, 2.6, [0, 0, 0]); A('fore' + s, 'dark', box(4, 5, 5, 0.4), [6, -6, 0]); A('fore' + s, 'accent', box(11.6, 1.4, 12, 0.3), [0, -13.8, 0]); drill('chest', 8, 27, -11, 11, 1.7, [PI, 0, 0]);
    A('hips', 'accent', plate([[-1.6, 0], [1.6, 0], [1.6, -9], [0, -11], [-1.6, -9]], 0.6, 0.15), [4.6, -2, 7.4], [-0.05, 0, 0]);
  });
  F.neck(); A('head', 'armor', plate([[-3.8, -2], [-4.4, 4], [-2.6, 8.4], [0, 10.4], [2.6, 8.4], [4.4, 4], [3.8, -2]], 7.4, 0.9), [0, 0.6, -0.4]); A('head', 'dark', plate([[-2.7, -1.6], [-3, 3.6], [-1.6, 6.8], [0, 8], [1.6, 6.8], [3, 3.6], [2.7, -1.6]], 1.4, 0.4), [0, 0.6, 3.1]); A('head', 'accent', plate([[-3.6, 3.6], [-2, 7.6], [0, 9.2], [2, 7.6], [3.6, 3.6], [2.7, 3.6], [1.5, 6.6], [0, 7.8], [-1.5, 6.6], [-2.7, 3.6]], 1, 0.12), [0, 1, 3.7]); A('head', 'eye', box(4, 0.5, 0.4, 0.08), [0, 3.9, 3.95]); A('head', 'eye', box(0.5, 2.6, 0.4, 0.08), [0, 2.6, 3.95]); A('head', 'armor', plate([[-1.9, 1], [1.9, 1], [1.4, -2.4], [-1.4, -2.4]], 1.3, 0.3), [0, 0.4, 3.9]);
  F.lamps(12, 18.6, 7); F.jet(9, 1.8, -9, 1.2); return F.done();
}
