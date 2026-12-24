// Paints each wrestler's skin, gear and face onto projection textures.
// Coordinates are metres in the bind pose, so art lines up with the sculpt.
import * as THREE from 'three';
import { BASE as DIM, BIND } from './skeleton.js';

export const BODY_BOUNDS = [-0.86, -0.02, 1.72, 1.72];
export const HEAD_BOUNDS = [-0.145, -0.075, 0.29, 0.34];
const BODY_W = 1024, BODY_H = 1024, HT = 512;

export function mixHex(a, b, t) {
  const p = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const rgba = (h, a) => { h = h.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };

export class Pen {
  constructor(ctx, ox, oy, w, h, bounds, back) {
    this.c = ctx; this.back = back; this.w = w; this.h = h; this.b = bounds;
    this.sx = w / bounds[2]; this.sy = h / bounds[3];
    this.base = [this.sx, 0, 0, -this.sy, ox - bounds[0] * this.sx, oy + (bounds[1] + bounds[3]) * this.sy];
    ctx.save(); ctx.beginPath(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.rect(ox, oy, w, h); ctx.clip();
    ctx.setTransform(...this.base); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  end() { this.c.restore(); }
  fill(col) { const b = this.b; this.c.fillStyle = col; this.c.fillRect(b[0], b[1], b[2], b[3]); }
  poly(pts, col) { const c = this.c; c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); return this; }
  line(pts, col, w) { const c = this.c; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? (p.length === 4 ? c.quadraticCurveTo(p[0], p[1], p[2], p[3]) : c.lineTo(p[0], p[1])) : c.moveTo(p[0], p[1])); c.stroke(); return this; }
  curve(pts, col) { const c = this.c; c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? (p.length === 4 ? c.quadraticCurveTo(p[0], p[1], p[2], p[3]) : c.lineTo(p[0], p[1])) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); return this; }
  ell(x, y, rx, ry, col, rot = 0) { const c = this.c; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); return this; }
  soft(x, y, rx, ry, col, a, rot = 0) {
    const c = this.c; c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.55)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); return this;
  }
  star(x, y, r, col, n = 5, inner = 0.42, rot = Math.PI / 2) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * inner : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return this.poly(p, col); }
  bolt(x, y, s, col, flip = 1) { return this.poly([[-.1, 1], [.5, 1], [.15, .25], [.55, .25], [-.35, -1], [-.05, -.1], [-.5, -.1]].map((p) => [x + p[0] * s * flip, y + p[1] * s]), col); }
  text(str, x, y, h, col, font = 'Anton', stroke) {
    const c = this.c; c.save(); c.translate(x, y); const f = h / 100; c.scale(this.back ? -f : f, -f);
    c.font = `100px ${font}, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 16; c.strokeText(str, 0, 0); }
    c.fillStyle = col; c.fillText(str, 0, 0); c.restore(); return this;
  }
  /** Run `fn(pen, side)` in the local frame of a limb. side = +1 for the wrestler's left. */
  limb(name, fn) {
    const S = this.shoulder || 1;
    for (const s of [1, -1]) {
      const c = this.c; c.save();
      if (name === 'arm' || name === 'fore') { c.translate(s * (0.05 + 0.165 * S), 1.473); c.rotate(s * BIND.arm); if (name === 'fore') c.translate(0, -DIM.upper); }
      else { c.translate(s * 0.1, 0.93); c.rotate(s * BIND.thigh); if (name === 'shin') c.translate(0, -DIM.thigh); }
      fn(this, s); c.restore();
    }
    return this;
  }
  band(y0, y1, col, w = 0.17) { this.c.fillStyle = col; this.c.fillRect(-w, y1, 2 * w, y0 - y1); return this; }
}

/** Anatomy pass: muscle blush, creases and highlights, the way sprite artists cheat it. */
function anatomy(p, L) {
  const d = mixHex(L.skin, L.skinLine || '#5a1c14', 0.62), h = mixHex(L.skin, '#fff2d8', 0.55), back = p.back, m = L.def ?? 1;
  const ln = (pts, w = 0.007, a = 0.55) => p.line(pts, rgba(d, a * m), w);
  if (!back) {
    for (const s of [1, -1]) {
      p.soft(s * .085, 1.425, .12, .07, h, .34); p.soft(s * .135, 1.318, .06, .022, d, .30 * m);
      ln([[s * .085, 1.312], [s * .150, 1.314, s * .186, 1.372]], .006, .42);
      ln([[s * .03, 1.485], [s * .12, 1.50, s * .19, 1.515]], .006, .4);
      p.ell(s * .122, 1.347, .0095, .0075, mixHex(d, '#6a2a22', .4)); 
      ln([[s * .115, 1.10], [s * .135, 1.02, s * .09, .955]], .008);
      ln([[s * .13, 1.29], [s * .118, 1.18, s * .115, 1.10]], .006, .35);
      for (let i = 0; i < 3; i++) { ln([[s * .152, 1.285 - i * .036], [s * .135, 1.262 - i * .036, s * .122, 1.268 - i * .036]], .006, .4); }
    }
    ln([[0, 1.44], [0, 1.335]], .006, .38); ln([[0, 1.29], [0, 1.02]], .006, .5);
    if (!L.belly || L.belly < .05) for (const y of [1.255, 1.195, 1.135]) { ln([[-.068, y], [0, y - .014, .068, y]], .007, .55); for (const s of [1, -1]) p.soft(s * .036, y - .028, .03, .022, h, .32); }
    p.ell(0, 1.075, .008, .011, d);
  } else {
    ln([[0, 1.53], [0, 1.02]], .010, .7);
    for (const s of [1, -1]) {
      ln([[s * .03, 1.33], [s * .10, 1.30, s * .15, 1.42]], .008); ln([[s * .02, 1.25], [s * .10, 1.14, s * .165, 1.30]], .007, .45);
      ln([[s * .02, 1.52], [s * .1, 1.5, s * .18, 1.48]], .006, .35);
      p.soft(s * .095, 1.38, .07, .06, h, .32); p.soft(s * .05, 1.1, .035, .09, h, .22); p.soft(s * .12, 1.2, .05, .08, h, .2);
    }
  }
  p.limb('arm', (q, s) => {
    q.soft(s * .0, -.02, .06, .055, h, .4); q.soft(s * .005, -.165, .035, .06, h, back ? .25 : .45);
    ln([[-.055, -.075], [0, -.115, .055, -.07]], .007, .5); if (!back) ln([[s * .036, -.10], [s * .044, -.18, s * .026, -.235]], .006, .4); else ln([[-.005, -.12], [-.005, -.21]], .006, .45);
    ln([[-.03, -.268], [0, -.282, .03, -.268]], .006, .5);
  });
  p.limb('fore', (q) => { q.soft(0, -.07, .035, .06, h, .3); ln([[.012, -.04], [.0, -.12, .008, -.19]], .005, .32); });
  p.limb('thigh', (q, s) => { q.soft(s * .02, -.2, .05, .13, h, .28); if (!back) { ln([[-s * .012, -.13], [s * .01, -.26, -s * .012, -.35]], .007, .45); ln([[-s * .045, -.31], [-s * .02, -.375, s * .01, -.365]], .006, .4); } else ln([[0, -.16], [s * .012, -.3, 0, -.38]], .007, .4); });
  p.limb('shin', (q) => { q.soft(0, -.13, .04, .09, h, .25); if (back) ln([[0, -.05], [0, -.2]], .006, .4); });
  if (L.hairy && !back) { const c = p.c; c.strokeStyle = rgba(L.hairy, .5); c.lineWidth = .003; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()), x = Math.cos(a) * r * .13, y = 1.35 + Math.sin(a) * r * .12 - Math.abs(x) * .15; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - .5) * .016, y - .014); c.stroke(); } }
}

export function paintBody(L, shoulder) {
  const cv = document.createElement('canvas'); cv.width = BODY_W * 2; cv.height = BODY_H; const c = cv.getContext('2d');
  for (const back of [false, true]) {
    const p = new Pen(c, back ? BODY_W : 0, 0, BODY_W, BODY_H, BODY_BOUNDS, back); p.shoulder = shoulder;
    p.skin = L.skin; p.fill(L.skin); if (L.anatomy !== false) anatomy(p, L);
    L.gear(p, back); p.end();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, bounds: BODY_BOUNDS, front: [0, 0, .5, 1], back: [.5, 0, .5, 1] };
}

// ------------------------------------------------------------------ faces
export const FACE = { neutral: 0, effort: 1, pain: 2, yell: 3 };
function face(p, L, ex) {
  const F = L.face, line = '#1a0c10', d = mixHex(L.skin, '#5a1c14', .55), h = mixHex(L.skin, '#fff2d8', .5);
  p.fill(L.skin);
  if (!F.mask) {
    p.soft(0, .125, .07, .035, h, .4); p.soft(0, -.03, .03, .02, h, .3);
    for (const s of [1, -1]) { p.soft(s * .055, .04, .022, .03, d, .45); p.soft(s * .045, .058, .024, .016, h, .35); p.soft(s * .05, .055, .024, .018, '#d0402c', F.blush ?? .18); }
  }
  F.under?.(p, ex);
  const ey = .082, browY = F.browY ?? .112;
  for (const s of [1, -1]) {
    const x = s * (F.eyeX ?? .034);
    if (F.socket) p.soft(x, ey, .034, .03, F.socket, .95).soft(x, ey, .028, .024, F.socket, .9);
    else p.soft(x, ey + .004, .028, .018, d, .55);
    if (ex === 2) { p.line([[x - .02, ey + .006], [x, ey - .008, x + .02, ey + .006]], line, .008); p.line([[x - .016, ey - .008], [x + .016, ey - .008]], d, .004); }
    else {
      const open = ex === 3 ? .0135 : ex === 1 ? .0085 : .0105, w = .0205;
      p.curve([[x - w, ey], [x, ey + open * 2, x + w, ey], [x, ey - open * 1.5, x - w, ey]], F.white || '#fdfaf0');
      p.ell(x - s * .002, ey + .001, .0088, open * .98, F.iris || '#2a5aa8'); p.ell(x - s * .002, ey + .001, .0046, open * .6, '#07060a'); p.ell(x - s * .002 + .003, ey + .005, .0024, .0024, '#fff');
      p.line([[x - w - .002, ey - .001], [x, ey + open * 2.1, x + w + .003, ey]], line, F.lash ? .0075 : .0058);
      if (F.lash) p.line([[x + s * w, ey + .002], [x + s * (w + .009), ey + .01]], line, .0045);
      p.line([[x - w * .8, ey - open * .7], [x, ey - open * 1.3, x + w * .8, ey - open * .7]], rgba(line, .5), .003);
    }
    // brows: inner end drops for effort/anger, lifts for pain
    const inD = ex === 1 ? -.012 : ex === 2 ? .012 : ex === 3 ? -.004 : (F.angry ?? -.005), up = ex === 3 ? .008 : 0;
    if (!F.noBrow) p.line([[x - s * .024, browY + inD + up], [x + s * .004, browY + .010 + up, x + s * .027, browY - .001 + up]], F.brow || line, F.browW ?? .0105);
  }
  if (!F.mask) { p.line([[-.017, .028], [-.012, .022], [0, .019, .012, .022], [.017, .028]], rgba(d, .9), .0045); p.line([[.012, .075], [.016, .045, .019, .033]], rgba(d, .45), .004); p.ell(-.007, .0245, .0035, .0022, line).ell(.007, .0245, .0035, .0022, line); }
  F.beardPaint?.(p, ex);
  // mouth
  const my = F.mouthY ?? -.006, lip = F.lip || mixHex(L.skin, '#8a2a24', .55);
  if (ex === 0) { p.line([[-.026, my - .001], [0, my + (F.smirk ? -.009 : .004), .026, my + (F.smirk ? .007 : -.003)]], line, .005); p.line([[-.013, my - .011], [0, my - .014, .013, my - .011]], lip, .006); }
  else if (ex === 1) { p.curve([[-.032, my + .009], [0, my + .013, .032, my + .009], [.034, my - .012], [0, my - .017, -.034, my - .012]], line); p.curve([[-.028, my + .006], [0, my + .01, .028, my + .006], [.029, my - .009], [0, my - .013, -.029, my - .009]], '#fbf7ea'); p.line([[-.029, my - .002], [.029, my - .002]], line, .0028); for (const x of [-.018, -.009, 0, .009, .018]) p.line([[x, my + .008], [x, my - .011]], line, .002); }
  else { const o = ex === 3 ? .024 : .019; p.ell(0, my - .006, .028, o, line); p.ell(0, my - .006 - o * .45, .019, o * .42, '#c23a40'); p.curve([[-.021, my - .006 + o * .55], [0, my - .006 + o * 1.05, .021, my - .006 + o * .55], [0, my - .006 + o * .35, -.021, my - .006 + o * .55]], '#fbf7ea'); }
  F.over?.(p, ex);
}
export function paintHead(L) {
  const cv = document.createElement('canvas'); cv.width = HT * 4; cv.height = HT * 2; const c = cv.getContext('2d');
  for (let i = 0; i < 4; i++) { const p = new Pen(c, HT * i, 0, HT, HT, HEAD_BOUNDS, false); face(p, L, i); p.end(); }
  const p = new Pen(c, 0, HT, HT, HT, HEAD_BOUNDS, true); p.fill(L.skin); L.face.backPaint?.(p); p.end();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, bounds: HEAD_BOUNDS, front: [0, .5, .25, .5], back: [0, 0, .25, .5] };
}
