// Canvas-painted artwork: logo, ring mat, aprons, crowd and signs.
import * as THREE from 'three';
export const PAL = { gold: '#ffc61a', red: '#e01f2d', blue: '#1746d1', sky: '#38a0ff', ink: '#0a0714', white: '#ffffff', purple: '#4a1a86' };
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const tex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; Object.assign(t, o); return t; };

function chrome(c, y0, y1, kind = 'blue') {
  const g = c.createLinearGradient(0, y0, 0, y1), s = kind === 'gold'
    ? [[0, '#fff9d6'], [.28, '#ffd23e'], [.49, '#ff9d12'], [.5, '#7a2c04'], [.58, '#c25a08'], [.8, '#ffc93a'], [1, '#fff3b0']]
    : [[0, '#ffffff'], [.22, '#a9d8ff'], [.47, '#2a6ae8'], [.5, '#0c1d6b'], [.56, '#1c3fae'], [.78, '#8fd0ff'], [1, '#ffffff']];
  s.forEach(([o, k]) => g.addColorStop(o, k)); return g;
}
/** Chrome block lettering with stacked outlines and a hard extrusion. */
export function chromeText(c, str, x, y, size, { kind = 'blue', font = 'Dela Gothic One', squeeze = 1, skew = -.14, depth = .09, big = [], align = 'center', fit = 0 } = {}) {
  if (fit) { let m = 0; [...str].forEach((ch, i) => { const s = big.includes(i) ? size * 1.36 : size; c.font = `${s}px "${font}", Impact, sans-serif`; m += c.measureText(ch).width + size * .012; }); squeeze = Math.min(squeeze, fit / m); }
  c.save(); c.translate(x, y); c.transform(1, 0, skew, 1, 0, 0); c.scale(squeeze, 1); c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  const setF = (s) => { c.font = `${s}px "${font}", Impact, sans-serif`; }; const parts = []; let w = 0;
  [...str].forEach((ch, i) => { const s = big.includes(i) ? size * 1.36 : size; setF(s); const a = c.measureText(ch).width; parts.push([ch, w, s]); w += a + size * .012; });
  const x0 = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
  const pass = (fn) => parts.forEach(([ch, px, s]) => { setF(s); fn(ch, x0 + px, s === size ? 0 : size * .10, s); });
  const n = Math.max(3, Math.round(size * depth));
  for (let i = n; i > 0; i--) pass((ch, px, oy) => { c.strokeStyle = i > n * .75 ? '#05030c' : kind === 'gold' ? '#5a1206' : '#0a1450'; c.lineWidth = size * .13; c.strokeText(ch, px + i * .55, oy + i); });
  pass((ch, px, oy) => { c.strokeStyle = '#05030c'; c.lineWidth = size * .15; c.strokeText(ch, px, oy); });
  pass((ch, px, oy) => { c.strokeStyle = kind === 'gold' ? '#fff0b8' : '#ffd23e'; c.lineWidth = size * .085; c.strokeText(ch, px, oy); });
  pass((ch, px, oy) => { c.strokeStyle = '#0a0720'; c.lineWidth = size * .04; c.strokeText(ch, px, oy); });
  pass((ch, px, oy, s) => { c.fillStyle = chrome(c, oy - s * .76, oy + s * .02, kind); c.fillText(ch, px, oy); });
  c.restore(); return w * squeeze;
}
export function star(c, x, y, r, col, inner = .42, n = 5, rot = -Math.PI / 2) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * inner : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
/** SPW badge: a gold star crest. */
export function badge(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  star(c, 0, 0, 1.12, '#05030c', .60); star(c, 0, 0, 1.0, '#ffc61a', .60); star(c, 0, 0, .86, '#b8101f', .62); star(c, 0, 0, .78, '#e01f2d', .62);
  c.restore(); c.save(); c.translate(x, y + s * .16); chromeText(c, 'SPW', 0, s * .10, s * .60, { kind: 'blue', skew: -.12, depth: .08, squeeze: .92 }); c.restore();
}
export function logoCanvas(w = 1400, h = 620) {
  const [k, c] = cv(w, h); const u = w / 1400; c.scale(u, u);
  star(c, 700, 196, 215, '#05030c', .5); star(c, 700, 196, 198, '#ffc61a', .5); star(c, 700, 196, 170, '#b8101f', .5); star(c, 700, 196, 155, '#e01f2d', .5);
  chromeText(c, 'SUPA PRO', 690, 268, 190, { big: [0, 5], kind: 'blue', fit: 1130 });
  chromeText(c, 'WRESTLING', 690, 462, 190, { big: [0], kind: 'gold', fit: 1230 });
  c.save(); c.transform(1, 0, -.14, 1, 80, 0); const g = c.createLinearGradient(250, 0, 1150, 0); g.addColorStop(0, '#e01f2d00'); g.addColorStop(.12, '#e01f2d'); g.addColorStop(.5, '#ffc61a'); g.addColorStop(.88, '#1746d1'); g.addColorStop(1, '#1746d100'); c.fillStyle = '#05030c'; c.fillRect(270, 506, 880, 22); c.fillStyle = g; c.fillRect(270, 510, 880, 13); c.restore();
  return k;
}
export function matTexture() {
  const S = 2048, [k, c] = cv(S, S); const g = c.createRadialGradient(S / 2, S / 2, 80, S / 2, S / 2, S * .72); g.addColorStop(0, '#5aa9ff'); g.addColorStop(.45, '#2f74ee'); g.addColorStop(1, '#1a46c4'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  // canvas weave, seams and the scuffs of a long card
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '8,20,90'},${Math.random() * .045})`; c.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 26, 1.5); }
  c.strokeStyle = 'rgba(10,25,110,.30)'; c.lineWidth = 3; for (const y of [S * .25, S * .5, S * .75]) { c.beginPath(); c.moveTo(0, y); c.lineTo(S, y); c.stroke(); }
  for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(20,30,90,${.05 + Math.random() * .08})`; c.lineWidth = 3 + Math.random() * 7; const x = Math.random() * S, y = Math.random() * S, a = Math.random() * 6; c.beginPath(); c.arc(x, y, 20 + Math.random() * 60, a, a + .8); c.stroke(); }
  c.strokeStyle = '#ffc61a'; c.lineWidth = 16; c.strokeRect(58, 58, S - 116, S - 116); c.strokeStyle = '#e01f2d'; c.lineWidth = 7; c.strokeRect(82, 82, S - 164, S - 164);
  c.globalAlpha = .96; const L = logoCanvas(1400, 620); c.drawImage(L, S / 2 - 640, S / 2 - 300, 1280, 567); c.globalAlpha = 1;
  for (const [x, y] of [[280, 280], [S - 280, 280], [280, S - 280], [S - 280, S - 280]]) { star(c, x, y, 116, 'rgba(10,30,130,.45)'); star(c, x, y, 84, 'rgba(120,190,255,.40)'); }
  return tex(k);
}
export function apronTexture() {
  const W = 2048, H = 340, [k, c] = cv(W, H); c.fillStyle = '#ffc61a'; c.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 32) { const g = c.createLinearGradient(x, 0, x + 32, 0); g.addColorStop(0, 'rgba(120,50,0,.50)'); g.addColorStop(.3, 'rgba(255,240,150,.35)'); g.addColorStop(.62, 'rgba(255,190,20,0)'); g.addColorStop(1, 'rgba(120,50,0,.42)'); c.fillStyle = g; c.fillRect(x, 0, 32, H); }
  c.fillStyle = '#0c0818'; c.fillRect(W * .27, 0, W * .46, H); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * .5})`; c.fillRect(W * .27 + Math.random() * W * .46, Math.random() * H, 2, 2); }
  c.drawImage(logoCanvas(), W * .5 - 350, 12, 700, 310);
  for (const x of [W * .135, W * .865]) badge(c, x, H * .5, 128);
  c.fillStyle = '#e01f2d'; c.fillRect(0, 0, W, 16); c.fillStyle = '#fff'; c.fillRect(0, 16, W, 6);
  return tex(k);
}
const pick = (a) => a[(Math.random() * a.length) | 0];
/** Pixel-art spectators: 16 people, two frames (watching / arms up). */
export function crowdAtlas() {
  const cw = 28, ch = 40, [k, c] = cv(cw * 16, ch * 2); const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const skins = ['#f2b98c', '#d99a68', '#a86a40', '#7a4a2c', '#ffd0a8', '#c98256'], shirts = ['#e01f2d', '#ffc61a', '#2a8cff', '#ffffff', '#19c48a', '#ff6ab0', '#8a4bff', '#ff7a1a', '#30344a', '#c8d0e0'], hairs = ['#1a1218', '#4a2a16', '#8a5424', '#d8a848', '#c04a20', '#3a3a48', '#dcdce0'];
  for (let i = 0; i < 16; i++) {
    const s = skins[(i * 5) % 6], t = shirts[(i * 7) % 10], h = hairs[(i * 3) % 7], x = i * cw, long = i % 3 === 0, cap = i % 5 === 2, foam = i === 7 || i === 13;
    for (let f = 0; f < 2; f++) {
      const y = f * ch + (f ? 6 : 8);
      px(x + 9, y + 10, 10, 3, s); px(x + 5, y + 13, 18, 20, t); px(x + 5, y + 13, 3, 20, 'rgba(0,0,0,.28)'); px(x + 19, y + 13, 4, 20, 'rgba(0,0,0,.18)'); if (i % 4 === 1) px(x + 11, y + 17, 6, 5, i % 8 === 1 ? '#ffc61a' : '#e01f2d'); if (i % 4 === 3) for (let q = 0; q < 4; q++) px(x + 5, y + 15 + q * 4, 18, 2, 'rgba(255,255,255,.55)');
      if (long) px(x + 7, y + 1, 14, 14, h); px(x + 9, y + 1, 10, 10, s); px(x + 9, y + 1, 2, 10, 'rgba(0,0,0,.18)'); px(x + 8, y - 1, 12, 4, cap ? t : h); if (cap) px(x + 7, y + 2, 14, 1, '#111'); px(x + 8, y, 2, 6, h); px(x + 18, y, 2, 6, h);
      px(x + 11, y + 5, 2, 1, '#160c10'); px(x + 15, y + 5, 2, 1, '#160c10'); if (i % 6 === 4) px(x + 10, y + 4, 8, 2, '#111'); px(x + 12, y + 8, 4, f ? 2 : 1, f ? '#5a1010' : '#8a3a30');
      if (f) { px(x + 2, y - 5, 4, 19, t); px(x + 22, y - 5, 4, 19, t); px(x + 2, y - 8, 4, 4, s); px(x + 22, y - 8, 4, 4, s); if (foam) { px(x + 20, y - 14 < f * ch ? f * ch : y - 14, 7, 9, '#ffc61a'); } } else { px(x + 3, y + 14, 3, 12, t); px(x + 22, y + 14, 3, 12, t); px(x + 8, y + 23, 4, 3, s); px(x + 16, y + 23, 4, 3, s); }
    }
  }
  return tex(k, { magFilter: THREE.NearestFilter, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 1 });
}
export const SIGNS = ['STEELE #1', 'KODIAK ATE\nMY LUNCH', 'HI MOM!', 'ZAP HIM!', 'I DIG\nGRAVES', '24K = FAKE', 'VIVA\nCOMETA', 'VAL HALLA\nAWAITS', 'STORM\nWARNING', 'SUPA!!!', 'I SKIPPED\nSCHOOL', 'BONK!', 'MARRY ME\nGIDEON', 'DOWN IN\nFRONT', 'ROW 12\nRULES', 'OUCH!'];
export function signAtlas() {
  const W = 128, H = 80, [k, c] = cv(W * 4, H * 4), bg = ['#fff', '#ffe95a', '#ff8ac4', '#9be8ff', '#fff', '#c4ff8a'], fg = ['#e01f2d', '#14141c', '#1746d1', '#a0129a'];
  SIGNS.forEach((s, i) => { const x = (i % 4) * W, y = (i >> 2) * H; c.fillStyle = bg[i % 6]; c.fillRect(x, y, W, H); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, W - 4, H - 4); c.fillStyle = fg[(i * 3) % 4]; c.textAlign = 'center'; c.textBaseline = 'middle'; const l = s.split('\n'); let f = l.length > 1 ? 34 : 44; c.font = `${f}px Anton, Impact`; const m = Math.max(...l.map((q) => c.measureText(q).width)); if (m > W - 14) f *= (W - 14) / m; c.font = `${f}px Anton, Impact`; l.forEach((q, j) => c.fillText(q, x + W / 2, y + H / 2 + (j - (l.length - 1) / 2) * f * 1.02 + 2)); });
  return tex(k);
}
