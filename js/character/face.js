// A head that can act: lips that part, a jaw that drops, lids that close, brows that move. Every control is a small push on the skin,
// so they mix freely: { jaw: .5, smile: 1 } is a laugh.
import * as THREE from 'three';
import { toon, inkMaterial } from '../model/toon.js';
import { Pen, HEAD_BOUNDS, mixHex } from '../model/paint.js';
import { MOUTH, EYE, slit } from './shapes.js';
import { normals, step, clamp, ride, Soup, col } from './mesh.js';

const G = (x, y, cx, cy, rx, ry = rx) => Math.exp(-(((x - cx) / rx) ** 2) - (((y - cy) / ry) ** 2));
const open = (x) => Math.sqrt(Math.max(0, 1 - (x / MOUTH.w) ** 2)), HINGE = [.046, -.004], JAW = .40, cj = Math.cos(JAW) - 1, sj = Math.sin(JAW);
/** u: 1 for the upper lip's side of the mouth, 0 for the lower lip's, between for the inside. */
const jawed = (x, y, z, u) => { const out = step(.014, -.040, y), o = open(x), f = step(-.045, .012, z); return (out + ((1 - u) - out) * o * step(.030, .060, z)) * f; };
export const CONTROLS = {
  jaw: (x, y, z, u) => { const k = jawed(x, y, z, u), a = y - HINGE[0], b = z - HINGE[1]; return [0, (a * cj - b * sj) * k, (b * cj + a * sj) * k * .8]; },
  lipUp: (x, y, z, u) => { const k = u * G(x, y, 0, MOUTH.y + .004, .030, .020) * step(.02, .06, z); return [0, .0125 * k, .002 * k]; },
  lipDown: (x, y, z, u) => { const k = (1 - u) * G(x, y, 0, MOUTH.y - .004, .028, .018) * step(.02, .06, z); return [0, -.0120 * k, .001 * k]; },
  smile: (x, y, z) => { const s = Math.sign(x), a = Math.abs(x), f = step(0, .05, z), k = G(a, y, MOUTH.w, MOUTH.y, .019, .020) * f, c = G(a, y, .047, .030, .020, .018) * f; return [s * (.0120 * k + .003 * c), .0190 * k + .006 * c, -.0050 * k + .0075 * c]; },
  frown: (x, y, z) => { const s = Math.sign(x), a = Math.abs(x), f = step(0, .05, z), k = G(a, y, MOUTH.w, MOUTH.y, .018, .020) * f, c = G(a, y, 0, -.032, .020, .014) * f; return [s * .0030 * k, -.0125 * k + .004 * c, .003 * c]; },
  wide: (x, y, z) => { const k = G(Math.abs(x), y, MOUTH.w, MOUTH.y, .022, .024) * step(0, .05, z); return [Math.sign(x) * .0130 * k, 0, -.006 * k]; },
  pucker: (x, y, z) => { const k = G(x, y, 0, MOUTH.y, .040, .022) * step(0, .05, z); return [-x * .42 * k, 0, .007 * k]; },
  browUp: (x, y, z) => { const a = Math.abs(x), k = G(a, y, .034, .116, .034, .020) * step(0, .05, z); return [0, .0150 * k, 0]; },
  browIn: (x, y, z) => { const a = Math.abs(x), k = G(a, y, .010, .114, .018, .018) * step(0, .05, z); return [0, .0145 * k, .001 * k]; },
  browDown: (x, y, z) => { const a = Math.abs(x), k = G(a, y, .014, .112, .024, .020) * step(0, .05, z); return [-Math.sign(x) * .0035 * k, -.0150 * k, .0045 * k]; },
  cheek: (x, y, z) => { const a = Math.abs(x), k = G(a, y, .038, .052, .020, .013) * step(0, .05, z); return [0, .0085 * k, .0050 * k]; },
  sneer: (x, y, z) => { const a = Math.abs(x), k = G(a, y, .015, .040, .013, .015) * step(.03, .07, z); return [Math.sign(x) * .0025 * k, .0065 * k, .001 * k]; },
};
const KEYS = Object.keys(CONTROLS);
/** lid and under: how open the eyes are, 1 is relaxed. tilt: lids slant in anger, or the other way in sorrow. iris: size. look: where the eyes point. */
const EYES = { lid: 1, lidR: null, under: 1, tilt: 0, iris: 1, lookX: 0, lookY: 0 };
export const EXPRESSIONS = {
  tough: { browDown: .45, frown: .25, lid: .86, tilt: .35 },
  effort: { browDown: .95, lipUp: .75, lipDown: .9, wide: .55, jaw: .10, cheek: .6, sneer: .5, lid: .66, under: .75, tilt: .7 },
  pain: { browDown: 1.15, browIn: .25, lipUp: 1.25, lipDown: 1.2, wide: 1.0, jaw: .26, cheek: 1.7, sneer: 1.5, lid: .12, lidR: .40, under: -.35, tilt: .75 },
  shock: { browUp: 1.25, browIn: .35, jaw: 1.05, pucker: .75, lid: 1.55, under: 1.4, iris: .70 },
  glee: { smile: 1.35, wide: .55, jaw: .80, lipUp: .55, cheek: 1.0, browUp: .95, lid: .92, under: .30, tilt: -.25 },
  rage: { browDown: 1.35, jaw: .95, lipUp: 1.1, lipDown: .9, wide: .65, sneer: 1.3, cheek: .35, lid: .92, under: .95, tilt: 1, iris: .82 },
  out: { browIn: .5, browUp: .3, jaw: .42, frown: .5, lid: .12, lidR: -.1, under: .7, tilt: -.3, lookY: .7, lookX: .2 },
};

function paint(L) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d'), d = mixHex(L.skin, '#5a1c14', .55), h = mixHex(L.skin, '#fff2d8', .5), red = mixHex(L.skin, '#d0402c', .6);
  for (const back of [false, true]) {
    const p = new Pen(c, back ? 512 : 0, 0, 512, 512, HEAD_BOUNDS, back); p.fill(L.skin);
    if (!back) {
      p.soft(0, .135, .060, .030, h, .35).soft(0, .048, .022, .020, red, .30).soft(0, -.045, .024, .014, h, .3);
      if (L.stubble) { p.soft(0, -.030, .085, .050, L.stubble, .34).soft(0, .016, .040, .012, L.stubble, .30); }
      for (const s of [1, -1]) { p.soft(s * .052, .045, .024, .020, red, .24).soft(s * .046, .060, .022, .010, h, .35); p.soft(s * EYE.x, EYE.y, .034, .027, d, .55); p.line([[s * .021, .034], [s * .036, .020, s * .040, .000]], `${d}88`, .0032); p.line([[s * .006, .122], [s * .008, .130, s * .007, .137]], `${d}55`, .0026); }
    }
    p.end();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, bounds: HEAD_BOUNDS, front: [0, 0, .5, 1], back: [.5, 0, .5, 1] };
}
function eyeTexture(iris) { const k = document.createElement('canvas'); k.width = k.height = 256; const c = k.getContext('2d'), disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(128, 128, r, 0, 7); c.fill(); }; c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 256, 256); disc(74, '#120c14'); disc(66, iris); const g = c.createRadialGradient(128, 150, 8, 128, 128, 66); g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(0,0,0,.30)'); disc(66, g); disc(34, '#08060c'); c.fillStyle = '#fff'; c.beginPath(); c.arc(106, 100, 15, 0, 7); c.fill(); c.beginPath(); c.arc(150, 152, 6, 0, 7); c.fill(); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.center.set(.5, .5); return t; }

export class Face {
  constructor(sculpt, look, { ink = true } = {}) {
    this.s = sculpt; this.look = look; this.g = new THREE.Group(); this.mats = []; const mk = (o) => { const m = toon(o); this.mats.push(m); return m; };
    const n = sculpt.n, R = sculpt.rest, I = sculpt.idx; this.P = new Float32Array(n * 3); this.up = new Float32Array(n); for (let v = 0; v < n; v++) this.up[v] = R[v * 3 + 1] > slit(R[v * 3]) ? 1 : 0;
    // part the lips: drop the triangles that bridge them
    const keep = []; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], x = (R[a * 3] + R[b * 3] + R[c * 3]) / 3, z = R[a * 3 + 2]; if (z > .055 && Math.abs(x) < MOUTH.w - .0015 && (this.up[a] !== this.up[b] || this.up[b] !== this.up[c])) continue; keep.push(a, b, c); } this.tri = Uint16Array.from(keep);
    const geo = this.geo = new THREE.BufferGeometry(), at = (k, a, s) => geo.setAttribute(k, new THREE.BufferAttribute(a, s)); at('position', this.P, 3); at('normal', new Float32Array(n * 3), 3); at('ao', new Float32Array(n), 1); at('rest', R, 3); geo.setIndex(new THREE.BufferAttribute(this.tri, 1));
    this.skin = new THREE.Mesh(geo, mk({ proj: paint(look), spec: .20, rest: true })); this.parts = new THREE.Mesh(new THREE.BufferGeometry(), mk({ spec: .25, ao: false, side: THREE.DoubleSide })); this.parts.material.vertexColors = true; this.g.add(this.skin, this.parts);
    this.morph(geo, n, (v, o) => [R[v * 3], R[v * 3 + 1], R[v * 3 + 2], this.up[v]]); this.build(); this.skin.updateMorphTargets(); this.parts.updateMorphTargets(); this.w = this.skin.morphTargetInfluences; this.parts.morphTargetInfluences = this.w;
    if (ink) for (const m of [this.skin]) { const o = new THREE.Mesh(m.geometry, inkMaterial(0x0a0610, .9)); o.morphTargetInfluences = this.w; o.userData.ink = 1; this.g.add(o); }
    // eyes: a ball, and two lids that roll over it
    this.eyes = [1, -1].map((s) => {
      const g = new THREE.Group(), r = EYE.r, ball = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mk({ color: '#fbf6ea', ao: false, spec: .0, rim: 0, shade: [.62, .55, .68] })), disc = new THREE.SphereGeometry(r * 1.012, 28, 10, 0, 6.284, 0, .78); disc.rotateX(Math.PI / 2); { const p = disc.attributes.position, uv = disc.attributes.uv, q = Math.sin(.78) * r * 1.012; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / q / 2, .5 + p.getY(i) / q / 2); }
      const iris = new THREE.Mesh(disc, mk({ map: eyeTexture(look.iris || '#2a5aa8'), ao: false, rim: 0, spec: 0, shade: [.62, .55, .68] })); g.add(ball, iris);
      const lidMat = mk({ color: mixHex(look.skin, '#7a3020', .16), ao: false, spec: .12, side: THREE.DoubleSide }), line = new THREE.MeshBasicMaterial({ color: '#1a0c10' });
      const lid = (k) => { const L = new THREE.Group(), R1 = r * (k > 0 ? 1.11 : 1.08), m = new THREE.Mesh(new THREE.SphereGeometry(R1, 28, 12, 0, 6.284, k > 0 ? 0 : Math.PI / 2, Math.PI / 2), lidMat); L.add(m); const e = new THREE.Mesh(new THREE.TorusGeometry(R1, k > 0 ? .00135 : .0007, 6, 32, Math.PI), line); e.rotation.x = Math.PI / 2; L.add(e); const t = new THREE.Group(); t.add(L); g.add(t); return { t, L }; };
      g.position.set(s * EYE.x, EYE.y, EYE.z); this.g.add(g); return { s, g, iris, top: lid(1), low: lid(-1) };
    });
    this.cur = { ...Object.fromEntries(KEYS.map((k) => [k, 0])), ...EYES, lidR: 1 }; this.to = { ...this.cur }; this.blink = 2; this.t = 0; this.set('tough', true);
  }
  /** Every control becomes a morph target: what it does to each point. */
  morph(geo, n, at) { geo.morphTargetsRelative = true; geo.morphAttributes.position = KEYS.map(() => new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.morphAttributes.normal = KEYS.map(() => new THREE.BufferAttribute(new Float32Array(n * 3), 3)); KEYS.forEach((k, j) => { const A = geo.morphAttributes.position[j].array, f = CONTROLS[k]; for (let v = 0; v < n; v++) { const d = f(...at(v)); A[v * 3] = d[0]; A[v * 3 + 1] = d[1]; A[v * 3 + 2] = d[2]; } }); }
  reshade(geo) { const P = geo.attributes.position.array, I = geo.index.array, N = geo.attributes.normal.array, Q = new Float32Array(P.length), M = new Float32Array(P.length); normals(P, I, N); geo.morphAttributes.position.forEach((a, j) => { const D = a.array, O = geo.morphAttributes.normal[j].array; for (let i = 0; i < P.length; i++) Q[i] = P[i] + D[i]; normals(Q, I, M); for (let i = 0; i < P.length; i++) O[i] = M[i] - N[i]; }); }
  shape(m, f) { this.s.blend(m, f, this.P, this.geo.attributes.ao.array); this.refresh(this.geo); this.reshade(this.geo); this.place(); }
  refresh(geo) { for (const k in geo.attributes) geo.attributes[k].needsUpdate = true; geo.dispose(); } // morphs live in a texture that is only rebuilt from scratch
  /** Lips, teeth, tongue, the inside of the mouth and the brows. Each point rides on a spot of skin. */
  build() {
    const s = this.s, S = new Soup(), ridges = [], L = this.look, lip = col(L.lip || mixHex(L.skin, '#9a2a2c', .48)), dark = col('#3a0a14'), gum = col('#8a2230'), white = col('#fff8ea'), tng = col('#d8505c'), brow = col(L.brow || '#3a2416'), pins = new Map();
    const pin = (x, y) => { const k = x.toFixed(5) + y.toFixed(5); if (!pins.has(k)) pins.set(k, s.pin(x, y)); return pins.get(k); };
    // v: where it rides (rest x, y), push off the skin, and which side of the mouth it follows
    const put = (x, y, ox, oy, oz, u, c, cy = y) => { const i = S.add(0, 0, 0, c); ridges.push({ pin: pin(x, y), x, y: cy, ox, oy, oz, u }); return i; };
    const tube = (pts, c, ring = 8, flip = 1) => { let was = null; for (const [x, y, rx, ry, oz, u, oy = 0] of pts) { const now = []; for (let k = 0; k < ring; k++) { const a = k / ring * 6.2832; now.push(put(x, y, 0, oy + Math.sin(a) * ry, oz + Math.cos(a) * rx, u, c)); } if (was) for (let k = 0; k < ring; k++) { const q = (k + 1) % ring; flip > 0 ? S.quad(was[k], now[k], now[q], was[q]) : S.quad(was[k], was[q], now[q], now[k]); } was = now; } };
    const N = 26, W = MOUTH.w, across = (fn) => [...Array(N + 1)].map((_, i) => { const t = i / N * 2 - 1, x = Math.sin(t * Math.PI / 2) * W; return fn(x, Math.abs(x) / W); });
    tube(across((x, a) => { const k = Math.sqrt(Math.max(0, 1 - a * a)); return [x, slit(x), .0016 + .0040 * k, .0014 + (.0034 - .0010 * G(x, 0, 0, 0, .004)) * k, -.0006, 1, .0026 * k]; }), lip); // upper lip, with a dip in the middle
    tube(across((x, a) => { const k = Math.sqrt(Math.max(0, 1 - a * a)); return [x, slit(x), .0016 + .0050 * k, .0014 + .0042 * k, -.0006, 0, -.0032 * k]; }), lip);
    { const V = 8; let was = null; for (let i = 0; i <= N; i++) { const x = Math.sin((i / N * 2 - 1) * Math.PI / 2) * W, now = []; for (let j = 0; j <= V; j++) { const v = j / V, b = Math.sin(v * Math.PI); now.push(put(x, slit(x), -x * .1 * b, .004 * Math.cos(v * Math.PI) * b, -.002 - .036 * b * (1 - .5 * (x / W) ** 2), 1 - v, b > .8 ? dark : gum)); } if (was) for (let j = 0; j < V; j++) S.quad(was[j], was[j + 1], now[j + 1], now[j]); was = now; } }
    const teeth = (y0, y1, oz, u, w, cnt) => { for (let i = 0; i < cnt; i++) { const a = (i / cnt * 2 - 1) * w, b = ((i + 1) / cnt * 2 - 1) * w, g = (b - a) * .03, xs = [a + g, (a + b) / 2, b - g], top = [], bot = [], back = []; for (const x of xs) { const e = x === xs[1] ? .0009 : 0, zz = oz - (x / w) ** 2 * .007; top.push(put(x, slit(x), 0, y0, zz + e, u, white)); bot.push(put(x, slit(x), 0, y1, zz + e, u, white)); back.push(put(x, slit(x), 0, y1, zz - .004, u, white)); } for (let k = 0; k < 2; k++) { S.quad(top[k], bot[k], bot[k + 1], top[k + 1]); S.quad(bot[k], back[k], back[k + 1], bot[k + 1]); } } };
    teeth(.012, -.0095, -.0080, 1, W * .88, 9); teeth(-.0070, .0040, -.0125, 0, W * .78, 7);
    { const R = 9, K = 7, m = []; for (let j = 0; j <= R; j++) { m.push([]); for (let i = 0; i <= K; i++) { const a = i / K * Math.PI, d = j / R; m[j].push(put(0, slit(0), Math.cos(a) * .0165 * (1 - .25 * d), -.0115 + Math.sin(a) * .0070 * (1 - d * .2), -.034 + .024 * Math.sin(d * 1.57), 0, tng)); } } for (let j = 0; j < R; j++) for (let i = 0; i < K; i++) S.quad(m[j][i], m[j + 1][i], m[j + 1][i + 1], m[j][i + 1]); }
    for (const sd of [1, -1]) { const B = [[.0105, .1085], [.020, .1120], [.031, .1160], [.043, .1172], [.053, .1135], [.0605, .1065]].map((p) => new THREE.Vector3(p[0], p[1], 0)), cv = new THREE.CatmullRomCurve3(B), k = L.browW || 1; tube([...Array(15)].map((_, i) => { const t = i / 14, p = cv.getPoint(t), w = Math.sin(Math.min(1, t * 2.2 + .25) * 1.57) * (1 - t ** 3 * .75); return [sd * p.x, p.y, .0042 * w * k, .0062 * w * k, .0008, 1]; }), brow, 7, sd); }
    const g = this.parts.geometry, n = S.n; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 3)); g.setIndex(S.i); this.rides = ridges; const q = [0, 0, 0]; for (const r of ridges) { ride(r.pin, s.rest, q); r.z = q[2]; } this.morph(g, n, (v) => { const r = ridges[v]; return [r.x, r.y, r.z, r.u]; });
  }
  place() { const g = this.parts.geometry, A = g.attributes.position.array, q = [0, 0, 0]; this.rides.forEach((r, i) => { ride(r.pin, this.P, q); A[i * 3] = q[0] + r.ox; A[i * 3 + 1] = q[1] + r.oy; A[i * 3 + 2] = q[2] + r.oz; }); this.refresh(g); this.reshade(g); }
  /** An expression by name, or your own mix of controls. */
  set(e, now = false, amount = 1) { const x = typeof e === 'string' ? EXPRESSIONS[e] : e; for (const k of KEYS) this.to[k] = (x[k] || 0) * amount; for (const k in EYES) this.to[k] = x[k] ?? EYES[k]; this.to.lidR = x.lidR ?? this.to.lid; if (now) Object.assign(this.cur, this.to); this.name = typeof e === 'string' ? e : null; if (now) this.update(0); }
  update(dt) {
    const k = 1 - Math.exp(-dt * 15), c = this.cur; for (const q in c) c[q] += (this.to[q] - c[q]) * k; this.t += dt; this.blink -= dt; if (this.blink < -.16) this.blink = 1.6 + Math.random() * 3.4; const shut = this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0;
    KEYS.forEach((q, i) => { this.w[i] = c[q]; }); const wob = Math.sin(this.t * 31) * .018 * clamp(c.sneer); this.w[0] += wob;
    for (const e of this.eyes) { const l = e.s > 0 ? c.lid : c.lidR, o = l - (l + .1) * shut; e.top.L.rotation.x = -(-.20 + .62 * o); e.low.L.rotation.x = .16 + .42 * c.under * (1 - shut * .4); e.top.t.rotation.z = e.s * .34 * c.tilt * clamp(o * 2); e.iris.material.map.repeat.setScalar(1 / c.iris); e.iris.rotation.set(-c.lookY * .5, c.lookX * .5 - e.s * .03, 0); }
  }
}
