// Procedural textures, painted once at boot.
import * as THREE from 'three';
import { rng, clamp } from '../core/math.js';

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function tex(c, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

/** Tileable armour plating: panel seams, rivets, vents, streaks. Returns albedo, normal and roughness maps. */
export function panelMaps(size = 1024, seed = 7) {
  const r = rng(seed), [hc, h] = canvas(size), [ac, a] = canvas(size), [rc, ro] = canvas(size);
  h.fillStyle = '#808080'; h.fillRect(0, 0, size, size); a.fillStyle = '#e4e4e4'; a.fillRect(0, 0, size, size); ro.fillStyle = 'rgb(0,125,0)'; ro.fillRect(0, 0, size, size);
  const cells = [], split = (x, y, w, hh, d) => {
    if (d <= 0 || (d < 3 && r.chance(0.22)) || Math.min(w, hh) < 74) { cells.push([x, y, w, hh]); return; }
    const k = Math.round(r.range(0.3, 0.7) * 16) / 16;
    if (w > hh * r.range(0.7, 1.3)) { split(x, y, w * k, hh, d - 1); split(x + w * k, y, w * (1 - k), hh, d - 1); } else { split(x, y, w, hh * k, d - 1); split(x, y + hh * k, w, hh * (1 - k), d - 1); }
  };
  split(0, 0, size, size, 6);
  for (const [x, y, w, hh] of cells) {
    const v = r.int(-11, 9), g = 228 + v; a.fillStyle = `rgb(${g},${g},${g})`; a.fillRect(x, y, w, hh);
    const q = 118 + r.int(-22, 26); ro.fillStyle = `rgb(0,${q},0)`; ro.fillRect(x, y, w, hh);
    const lift = r.int(-9, 9); h.fillStyle = `rgb(${128 + lift},${128 + lift},${128 + lift})`; h.fillRect(x, y, w, hh);
    h.strokeStyle = '#1c1c1c'; h.lineWidth = 3.5; h.strokeRect(x, y, w, hh);
    a.strokeStyle = 'rgba(20,20,22,.62)'; a.lineWidth = 2.5; a.strokeRect(x, y, w, hh);
    const kind = r();
    if (kind < 0.42) {                                               // rivet rows
      for (let i = 12; i < w - 8; i += 17) for (const yy of [y + 10, y + hh - 10]) { h.fillStyle = '#cfcfcf'; h.beginPath(); h.arc(x + i, yy, 2.6, 0, 7); h.fill(); a.fillStyle = 'rgba(30,30,30,.3)'; a.beginPath(); a.arc(x + i, yy + 1, 3, 0, 7); a.fill(); }
    } else if (kind < 0.56 && w > 60 && hh > 60) {                   // louvre vent
      const m = 18; for (let yy = y + m; yy < y + hh - m; yy += 11) { h.fillStyle = '#151515'; h.fillRect(x + m, yy, w - m * 2, 5); a.fillStyle = 'rgba(12,12,14,.75)'; a.fillRect(x + m, yy, w - m * 2, 5); }
    } else if (kind < 0.68 && w > 60 && hh > 60) {                   // raised access hatch
      h.fillStyle = '#a8a8a8'; h.fillRect(x + w * 0.22, y + hh * 0.22, w * 0.56, hh * 0.56); a.strokeStyle = 'rgba(25,25,28,.5)'; a.strokeRect(x + w * 0.22, y + hh * 0.22, w * 0.56, hh * 0.56);
    }
  }
  for (let i = 0; i < 260; i++) {                                    // rain streaks and scratches
    const x = r() * size, y = r() * size, l = r.range(20, 170), g = a.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, `rgba(34,28,22,${r.range(0.08, 0.26)})`); g.addColorStop(1, 'rgba(34,28,22,0)'); a.fillStyle = g; a.fillRect(x, y, r.range(1, 6), l);
  }
  a.lineCap = 'round';
  for (let i = 0; i < 130; i++) { const x = r() * size, y = r() * size, t = r() * 7, l = r.range(5, 46); a.strokeStyle = `rgba(${r.chance(0.5) ? '255,255,255' : '40,36,34'},${r.range(0.15, 0.5)})`; a.lineWidth = r.range(0.6, 1.8); a.beginPath(); a.moveTo(x, y); a.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); a.stroke(); }
  return { map: tex(ac, true), roughnessMap: tex(rc, false), normalMap: normalFrom(h, size, 1.7) };
}

function normalFrom(ctx, size, strength) {
  const s = ctx.getImageData(0, 0, size, size).data, [c, o] = canvas(size), img = o.createImageData(size, size), d = img.data, m = size - 1;
  const at = (x, y) => s[(((y & m) * size) + (x & m)) * 4] / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (dx * l * 0.5 + 0.5) * 255; d[i + 1] = (dy * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  o.putImageData(img, 0, 0); return tex(c, false);
}

export function softPuff() {
  const [c, x] = canvas(128), r = rng(3);
  for (let i = 0; i < 46; i++) { const a = r() * 7, d = r() * 34, s = r.range(12, 30), px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  return tex(c, false, false);
}
export function glowDot() {
  const [c, x] = canvas(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c, false, false);
}
/** Crushed asphalt: a dark pit with cracks running out of it. */
export function crackDecal() {
  const n = 512, [c, x] = canvas(n), r = rng(19), m = n / 2; x.lineCap = 'round';
  const g = x.createRadialGradient(m, m, 0, m, m, m * 0.62); g.addColorStop(0, 'rgba(5,5,6,.85)'); g.addColorStop(0.7, 'rgba(8,8,9,.45)'); g.addColorStop(1, 'rgba(8,8,9,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
  const crack = (px, py, a, w, len) => { x.lineWidth = w; x.strokeStyle = `rgba(3,3,4,${clamp(0.4 + w / 8)})`; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < len; i++) { a += r.range(-0.42, 0.42); px += Math.cos(a) * 15; py += Math.sin(a) * 15; x.lineTo(px, py); if (r.chance(0.17) && w > 1.4) { x.stroke(); crack(px, py, a + r.range(-1, 1), w * 0.55, len - i); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); } } x.stroke(); };
  for (let i = 0; i < 13; i++) crack(m, m, i / 13 * 6.283 + r.range(-0.2, 0.2), r.range(2.5, 6), r.int(8, 14));
  return tex(c, true, false);
}

/** Spilled kaiju blood: a ragged pool with thrown droplets. */
export function splatDecal() {
  const n = 256, [c, x] = canvas(n), r = rng(31), m = n / 2; x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, d = 54 + Math.sin(a * 3 + 1) * 13 + Math.sin(a * 7) * 11 + Math.sin(a * 13) * 5; x.lineTo(m + Math.cos(a) * d, m + Math.sin(a) * d); } x.fill();
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = r.range(52, 116), s = r.range(1.5, 8) * (1.25 - d / 130); x.beginPath(); x.ellipse(m + Math.cos(a) * d, m + Math.sin(a) * d, s * 2.1, s, a, 0, 7); x.fill(); } return tex(c, false, false);
}

/** Sheet of invented shop and billboard signs. */
export const SIGN_COLS = 4, SIGN_ROWS = 6;
export function signAtlas() {
  const W = 1024, H = 1024, [c, x] = canvas(W, H), cw = W / SIGN_COLS, ch = H / SIGN_ROWS;
  const signs = [['NIGHT NOODLE', '#ff5a3c', '#1b0706'], ['HARBOUR 9', '#4fd8ff', '#04141c'], ['MOTH CINEMA', '#ffd45e', '#241503'], ['OKTO TEA', '#7dffb0', '#03170d'], ['BRASS & CO', '#ffb072', '#200e04'], ['SEAWALL FM', '#ff7ac2', '#1f0616'],
    ['LUCKY PRAWN', '#ff6b57', '#fff0dc'], ['TIDE BANK', '#dff4ff', '#0c3f66'], ['RAMEN 24H', '#fff3c9', '#a3170f'], ['VOLTA CELLS', '#0b0b0b', '#ffd21f'], ['SHELTER  >>', '#ffffff', '#08703d'], ['KINO', '#ff4040', '#0a0a0a'],
    ['PEARL HOTEL', '#ffe0f0', '#38112a'], ['DRY DOCK BAR', '#7fe7ff', '#071b26'], ['MAMA LIN', '#ffd9a0', '#5c1410'], ['ARCADE', '#c08bff', '#100620'], ['24 PHARMACY', '#5affa0', '#031b10'], ['GULL PIZZA', '#ff4a2a', '#ffe9c0'],
    ['EVAC ROUTE B', '#ffb300', '#141414'], ['SODA MOON', '#ffffff', '#c22a55'], ['HEX RECORDS', '#ff9e3d', '#0d0d18'], ['UMBRELLA?', '#111', '#f1f1ea'], ['GLASS EEL', '#9affea', '#052422'], ['LAST TRAIN', '#fff', '#2446b8']];
  signs.forEach(([t, fg, bg], i) => {
    const px = (i % SIGN_COLS) * cw, py = Math.floor(i / SIGN_COLS) * ch;
    x.fillStyle = bg; x.fillRect(px, py, cw, ch); x.strokeStyle = fg; x.lineWidth = 7; x.strokeRect(px + 11, py + 11, cw - 22, ch - 22);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 74; do { x.font = `900 ${s}px "Big Shoulders Display", Impact, sans-serif`; s -= 2; } while (x.measureText(t).width > cw - 46);
    x.fillText(t, px + cw / 2, py + ch / 2 + 4);
  });
  return tex(c, true, false);
}
