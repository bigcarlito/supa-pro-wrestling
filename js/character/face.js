// A face that acts. Every control is one of MakeHuman's own face movements, so they mix freely: { jaw: .5, smile: 1 } is a laugh.
import * as THREE from 'three';
import { toon } from '../model/toon.js';
import { clamp, normals } from './mesh.js';
import { GIRTH, HEAD } from './human.js';

export const CONTROLS = ['jaw', 'smile', 'lipUp', 'lipDown', 'frown', 'wide', 'grimace', 'pucker', 'protrude', 'press', 'part', 'evert', 'neck', 'browUp', 'browIn', 'browOut', 'browDown', 'shutL', 'shutR', 'openL', 'openR', 'slit', 'sneer', 'flare'];
/** shut and open can be given once for both eyes. look: where the eyes point. iris: size of the pupils. */
export const EXPRESSIONS = {
  tough: { browDown: .8, press: .5, slit: .25, flare: .3 },
  effort: { browDown: 1.2, grimace: .55, frown: .3, slit: .6, sneer: .7, flare: .8, jaw: .05 },
  pain: { browDown: 1.1, browIn: .8, grimace: .75, lipUp: .8, lipDown: .3, jaw: .28, shutL: .95, shutR: .8, slit: .5, sneer: 1.2 },
  shock: { browUp: 1.5, browIn: .6, browOut: .6, jaw: .85, lipUp: .35, open: 1.25, lookY: .05 },
  glee: { smile: .95, grimace: .45, jaw: .32, browUp: .9, browOut: .5, slit: .2, lipUp: .45 },
  rage: { browDown: 1.6, jaw: .62, lipUp: 1, lipDown: .5, wide: .6, sneer: 1.4, flare: 1, open: .55 },
  out: { jaw: .3, browIn: .5, shutL: .80, shutR: .92, lookY: .7, lookX: .25, evert: .3 },
};
const ZERO = { ...Object.fromEntries(CONTROLS.map((k) => [k, 0])), lookX: 0, lookY: 0, fistL: 0, fistR: 0, gripL: 0, gripR: 0 };
const full = (x) => ({ ...ZERO, ...x, shutL: x.shutL ?? x.shut ?? 0, shutR: x.shutR ?? x.shut ?? 0, openL: x.openL ?? x.open ?? 0, openR: x.openR ?? x.open ?? 0 });

function eyeTexture(iris) {
  const k = document.createElement('canvas'); k.width = k.height = 512; const c = k.getContext('2d'), m = 256, R = 84, disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(m, m, r, 0, 7); c.fill(); }; c.fillStyle = '#efe7df'; c.fillRect(0, 0, 512, 512); let g = c.createRadialGradient(m, m, 120, m, m, 256); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(190,110,100,.40)'); disc(256, g);
  disc(R + 5, 'rgba(30,20,24,.75)'); disc(R, iris); for (let i = 0; i < 130; i++) { const a = i / 130 * 6.283, q = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1; c.strokeStyle = q > .5 ? `rgba(255,240,210,${.10 + q * .22})` : `rgba(0,0,0,${.12 + q * .3})`; c.lineWidth = 3; c.beginPath(); c.moveTo(m + Math.cos(a) * 32, m + Math.sin(a) * 32); c.lineTo(m + Math.cos(a + .05) * (R - 6 - q * 18), m + Math.sin(a + .05) * (R - 6 - q * 18)); c.stroke(); }
  g = c.createRadialGradient(m, m, 30, m, m, R); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); disc(R, g); disc(34, '#060507'); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(m - 30, m - 34, 14, 0, 7); c.fill(); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let browMap = null;
/** The eyebrow picture, needed before any face is made. */
export async function loadFace(url) { browMap ||= await new THREE.TextureLoader().loadAsync(url); browMap.colorSpace = THREE.SRGBColorSpace; }

/** Drives the skin of a Character, and holds what sits in the head: eyes, brows, teeth and tongue. */
export class Face {
  constructor(ch) {
    this.ch = ch; const H = ch.human, mk = (o) => ch.mat({ ao: false, ...o }); this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.parts = [];
    const part = (k, mat, color) => { const p = H.parts[k], n = p.v.length, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); if (color) { const a = new Float32Array(n * 3); p.v.forEach((v, i) => color(v).toArray(a, i * 3)); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); mat.vertexColors = true; } g.setIndex(new THREE.BufferAttribute(p.tri, 1)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.noShadow = true; this.g.add(m); this.parts.push({ m, v: p.v, tri: p.tri }); return m; };
    const white = new THREE.Color('#f4ecdc'), gum = new THREE.Color('#8f3238'); part('teeth', mk({ spec: .3, soft: .05 }), (v) => (H.gum[v] ? gum : white)); part('tongue', mk({ color: '#a8484c', spec: .2, soft: .05 }));
    this.browMat = mk({ map: browMap, transparent: true, side: THREE.DoubleSide, rim: 0 }); this.browMat.depthWrite = false; this.browMat.polygonOffset = true; this.browMat.polygonOffsetFactor = -2; part('brows', this.browMat).renderOrder = 2;
    const ball = new THREE.SphereGeometry(1, 32, 24); { const p = ball.attributes.position, uv = ball.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.acos(clamp(z, -1, 1)) / Math.PI * 1.0, l = Math.hypot(x, y) || 1; uv.setXY(i, .5 + x / l * a, .5 + y / l * a); } }
    this.eyeMat = mk({ map: null, color: '#ffffff', spec: .5, rim: 0, shade: [.50, .40, .42], soft: .05 }); this.eyes = [0, 1].map(() => { const m = new THREE.Mesh(ball, this.eyeMat); m.userData.noShadow = true; this.g.add(m); return m; });
    this.cur = full({}); this.to = full({}); this.blink = 2; this.t = 0; this.hand = { L: 'open', R: 'open' }; this.last = {}; this.out = new Float32Array(H.all * 3); this.look(); this.set('tough', true);
  }
  look() { const s = this.ch.spec; this.browMat.color.set(s.hairColor).lerp(new THREE.Color('#1a1010'), .5); this.eyeMat.map?.dispose(); this.eyeMat.map = eyeTexture(s.eyes); this.eyeMat.needsUpdate = true; }
  /** A new body under it. `put` takes points of the body's rest pose into the head bone's own space. */
  fit(put) { const b = this.ch.made; this.g.matrix.copy(put); this.eyes.forEach((e, i) => { e.position.copy(b.eyes[i]); e.scale.setScalar(b.eyeR); }); this.last = {}; this.apply(); }
  /** An expression by name, or your own mix of controls. */
  set(e, now = false, amount = 1) { const x = full(typeof e === 'string' ? EXPRESSIONS[e] : e); for (const k of CONTROLS) this.to[k] = x[k] * amount; this.to.lookX = x.lookX; this.to.lookY = x.lookY; if (now) Object.assign(this.cur, this.to, this.fists()); this.name = typeof e === 'string' ? e : null; if (now && this.ch.made) this.update(0); }
  fists() { return Object.fromEntries(['L', 'R'].flatMap((s) => [['fist' + s, this.hand[s] === 'fist' ? 1 : 0], ['grip' + s, this.hand[s] === 'grip' ? 1 : 0]])); }
  update(dt) {
    const c = this.cur, k = 1 - Math.exp(-dt * 15); Object.assign(this.to, this.fists()); for (const q in c) { c[q] += (this.to[q] - c[q]) * k; if (Math.abs(this.to[q] - c[q]) < .002) c[q] = this.to[q]; }
    this.t += dt; this.blink -= dt; if (this.blink < -.16) this.blink = 1.8 + Math.random() * 3.6; this.lid = this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0; this.apply();
    this.eyes.forEach((e) => { e.rotation.set(-c.lookY * .5, c.lookX * .5, 0); });
  }
  /** Move the skin, if anything changed since last time. */
  apply() {
    const c = this.cur, lid = this.lid || 0, w = {}; for (const k in c) if (!k.startsWith('look')) w[k] = c[k]; for (const s of ['L', 'R']) { const shut = Math.max(w['shut' + s], lid); w['open' + s] *= 1 - shut; w['shut' + s] = shut; } w.slit *= 1 - Math.max(w.shutL, w.shutR) * .7;
    let same = true; for (const k in w) if (Math.abs(w[k] - (this.last[k] ?? 9)) > 1e-3) { same = false; break; } if (same) return; this.last = w;
    const { ch, out } = this, { pos, moves } = ch.made; out.set(pos); for (const k in w) { const a = w[k], m = moves[k]; if (!m || Math.abs(a) < 1e-4) continue; const { i, p } = m; for (let e = 0; e < i.length; e++) { const v = i[e] * 3, q = e * 3; out[v] += p[q] * a; out[v + 1] += p[q + 1] * a; out[v + 2] += p[q + 2] * a; } }
    ch.reskin(out); for (const { m, v, tri } of this.parts) { const fore = m.material === this.browMat ? .0022 : 0; const A = m.geometry.attributes.position, N = m.geometry.attributes.normal; for (let i = 0; i < v.length; i++) for (let k = 0; k < 3; k++) A.array[i * 3 + k] = out[v[i] * 3 + k] + (k === 2 ? fore : 0); normals(A.array, tri, N.array); A.needsUpdate = N.needsUpdate = true; }
  }
}
