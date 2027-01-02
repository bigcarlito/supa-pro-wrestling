// Things to wear. Nothing here knows how big the body is: cloth and straps are cut from the skin itself and pushed outward,
// and hard pieces are pinned to a spot on it, so everything fits whatever the sliders say.
import * as THREE from 'three';
import { toon, inkMaterial } from '../model/toon.js';
import { B } from '../model/skeleton.js';
import { Soup, col, ride, normals, clamp, step } from './mesh.js';

/** A strap around part of the body. `where` gives how far inside the strap a skin point is, for each of its edges; below 0 is outside. */
export class Strap {
  constructor(ch, { where, thick = .012, color = '#222', mat = {}, lip = .35 }) {
    const s = ch.body, n = s.n, ok = new Int8Array(n), D = []; for (let v = 0; v < n; v++) { const d = where(v); ok[v] = d ? 1 : 0; D.push(d); } this.ch = ch; this.thick = thick; this.pts = []; const pts = this.pts, out = [], seen = new Map();
    const same = (c) => { const k = c.map(([i, w]) => i + ':' + w.toFixed(4)).sort().join(); if (!seen.has(k)) { seen.set(k, pts.length); pts.push({ c, lift: 1 }); } return seen.get(k); };
    const val = (c, e) => c.reduce((a, [i, w]) => a + D[i][e] * w, 0), lerp = (a, b, t) => { const m = new Map(); for (const [i, w] of a) m.set(i, w * (1 - t)); for (const [i, w] of b) m.set(i, (m.get(i) || 0) + w * t); return [...m].filter((x) => x[1] > 1e-5); };
    for (let t = 0; t < s.idx.length; t += 3) { const T = [s.idx[t], s.idx[t + 1], s.idx[t + 2]]; if (!T.every((v) => ok[v])) continue; let P = T.map((v) => [[v, 1]]); for (let e = 0; e < D[T[0]].length && P.length; e++) { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = val(a, e), y = val(b, e); if (x >= 0) Q.push(a); if (x >= 0 !== y >= 0) Q.push(lerp(a, b, x / (x - y))); } P = Q; } const I = P.map(same); for (let i = 2; i < I.length; i++) if (I[0] !== I[i - 1] && I[i] !== I[i - 1] && I[0] !== I[i]) out.push(I[0], I[i - 1], I[i]); }
    // close the cut edges down to the skin
    const edge = new Map(); for (let t = 0; t < out.length; t += 3) for (let e = 0; e < 3; e++) { const a = out[t + e], b = out[t + (e + 1) % 3]; edge.set(a + '_' + b, [a, b]); } const low = new Map(), dip = (a, l) => { const k = a + '/' + l; if (!low.has(k)) { low.set(k, pts.length); pts.push({ c: pts[a].c, lift: l }); } return low.get(k); };
    for (const [k, [a, b]] of edge) if (!edge.has(b + '_' + a)) { pts[a].lift = pts[b].lift = 1 - lip * .5; const c = dip(a, 1 - lip), d = dip(b, 1 - lip), x = dip(a, -.5), y = dip(b, -.5); out.push(a, c, b, b, c, d, c, x, d, d, x, y); }
    const N = pts.length, g = this.geo = new THREE.BufferGeometry(), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4); pts.forEach((p, i) => skinOf(ch, p.c, si, sw, i)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(out);
    this.mesh = ch.skinned(g, toon({ color, ao: false, spec: .2, ...mat })); this.objects = [this.mesh];
  }
  fit() { const { pos, nor } = this.ch, A = this.geo.attributes.position.array, q = [0, 0, 0], m = [0, 0, 0]; this.pts.forEach((p, i) => { ride(p.c, pos, q); ride(p.c, nor, m); for (let k = 0; k < 3; k++) A[i * 3 + k] = q[k] + m[k] * this.thick * p.lift; }); normals(A, this.geo.index.array, this.geo.attributes.normal.array); this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; }
}
/** Take on the hold of the skin under it. */
function skinOf(ch, c, si, sw, i) { const m = new Map(); for (const [v, w] of c) for (let k = 0; k < 4; k++) { const b = ch.si[v * 4 + k]; m.set(b, (m.get(b) || 0) + ch.sw[v * 4 + k] * w); } const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, x) => a + x[1], 0) || 1; top.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w / s; }); }

/** Carry a hard piece along with the skin at a pin, as the body bends. `rest` is where it sits on the unposed body. */
const S4 = new THREE.Matrix4(), I4 = new THREE.Matrix4();
function onSkin(ch, pin, rest, out) {
  const e = out.elements.fill(0), si = new Uint16Array(4), sw = new Float32Array(4); skinOf(ch, pin, si, sw, 0);
  for (let k = 0; k < 4; k++) { if (!sw[k]) continue; S4.multiplyMatrices(ch.skel.bones[si[k]].matrixWorld, ch.skel.boneInverses[si[k]]); for (let i = 0; i < 16; i++) e[i] += S4.elements[i] * sw[k]; }
  out.multiply(ch.bindAt).multiply(rest).premultiply(I4.copy(ch.rig.matrixWorld).invert()); out.decompose(P3, Q4, V3); out.compose(P3, Q4, ONE);
}
const P3 = new THREE.Vector3(), Q4 = new THREE.Quaternion(), V3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

const main = (s, v) => { let k = 0; for (let i = 1; i < 4; i++) if (s.weight[v * 4 + i] > s.weight[v * 4 + k]) k = i; return s.bone[v * 4 + k]; };
// Places on the body are given on the plain model, in decimetres: feet at 0, knees 4.5, crotch 7.5, navel 9, shoulders 12.5, top of the head 15.8.
const TORSO = new Set(['hips', 'spine', 'chest', 'thighL', 'thighR'].map((n) => B[n])), ARM = { L: [[3.05, 10.98, .22], [4.12, 9.95, 1.32]], R: [[-3.05, 10.98, .22], [-4.12, 9.95, 1.32]] };
/** Skin around a forearm, between two distances from the elbow (0) to the wrist (1). */
const cuff = (ch, side, a, b) => { const [p, q] = ARM[side], d = q.map((v, i) => v - p[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, own = new Set([B['fore' + side], B['hand' + side]]), R = ch.body.rest; return (v) => { if (!own.has(main(ch.body, v))) return null; const t = d.reduce((s, x, i) => s + (R[v * 3 + i] - p[i]) * x, 0) / l; return t < a - .2 || t > b + .2 ? null : [t - a, b - t]; }; };
/** Skin around a leg between two heights. */
const leg = (ch, side, y0, y1) => { const own = new Set(['thigh', 'shin', 'foot'].map((n) => B[n + side])), R = ch.body.rest; return (v) => { const y = R[v * 3 + 1]; return !own.has(main(ch.body, v)) || y < y0 - .4 || y > y1 + .4 ? null : [y - y0, y1 - y]; }; };
/** The waistband dips in front to sit under a belly. */
const waist = (ch, z) => 9.28 - .80 * step(.25, 1, ch.spec.fat) * step(-.3, .9, z), ring = (ch, y0, y1, dip = 0) => (v) => { const R = ch.body.rest, y = R[v * 3 + 1] + dip * step(-.3, .9, R[v * 3 + 2]); return !TORSO.has(main(ch.body, v)) || y < y0 - .5 || y > y1 + .5 ? null : [y - y0, y1 - y]; };
const briefs = (ch, lo, hi) => (v) => { const R = ch.body.rest, x = Math.abs(R[v * 3]), y = R[v * 3 + 1], z = R[v * 3 + 2]; if (!TORSO.has(main(ch.body, v)) || y < 6.6 || y > 10) return null; const cut = y - (7.28 + .60 * x - .10 * step(.2, -.5, z)); return [waist(ch, z) - y - hi, cut - lo]; };

const EYE = { x: .034, y: .0895 }; // what the sunglasses were drawn for
function inked(geo, mat, w = .9) { const m = new THREE.Mesh(geo, mat); m.add(new THREE.Mesh(geo, inkMaterial(0x0a0610, w))); return m; }
const starGeo = (r, d = .010) => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .44 : r; i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 }); };

export const GEAR = {
  shades: { label: 'Sunglasses', make(ch, o) {
    const g = new THREE.Group(), sh = new THREE.Shape(), rim = toon({ color: o.color || '#ffc61a', ao: false, spec: .8 }), k = document.createElement('canvas'); k.width = k.height = 64; const c = k.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#0c0716'); gr.addColorStop(.55, '#3a1a5a'); gr.addColorStop(1, '#ff5a9a'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.moveTo(12, 8); c.lineTo(24, 8); c.lineTo(12, 40); c.lineTo(4, 40); c.fill();
    const map = new THREE.CanvasTexture(k); map.colorSpace = THREE.SRGBColorSpace; const glass = toon({ map, ao: false, spec: .9, side: THREE.DoubleSide }); const P = [[-.026, .013], [.018, .015], [.026, .008], [.021, -.014], [.004, -.021], [-.018, -.014], [-.027, .002]].map((p) => new THREE.Vector3(p[0], p[1], 0)), cv = new THREE.CatmullRomCurve3(P, true); cv.getPoints(40).forEach((p, i) => (i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y)));
    for (const s of [1, -1]) { const e = new THREE.Group(), lens = new THREE.ShapeGeometry(sh), uv = lens.attributes.uv, lp = lens.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, lp.getX(i) / .056 + .5, lp.getY(i) / .040 + .55); e.add(new THREE.Mesh(lens, glass), inked(new THREE.TubeGeometry(cv, 44, .0028, 7, true), rim, .8)); e.scale.x = -s; e.position.set(s * (EYE.x + .0005), EYE.y - .001, .1165); e.rotation.y = s * .24; g.add(e);
      const a = new THREE.CatmullRomCurve3([[.060, .010, .108], [.083, .010, .085], [.0945, .004, .020], [.0955, -.004, -.018], [.092, -.020, -.030]].map((p) => new THREE.Vector3(s * p[0], EYE.y + p[1], p[2]))); g.add(inked(new THREE.TubeGeometry(a, 20, .0026, 6), rim, .8)); }
    const br = new THREE.CatmullRomCurve3([[-.011, .008, .1205], [0, .0125, .1255], [.011, .008, .1205]].map((p) => new THREE.Vector3(p[0], EYE.y + p[1], p[2]))); g.add(inked(new THREE.TubeGeometry(br, 10, .0026, 6), rim, .8)); ch.head.add(g); return [{ objects: [g], fit() { const [a, b] = ch.made.eyes, k = (a.x - b.x) / 2 / EYE.x; g.scale.set(k * 1.04, k * 1.04, k * 1.0); g.position.set(0, (a.y + b.y) / 2 - EYE.y * k * 1.04 - .002, (a.z + b.z) / 2 + .030 - .1165 * k); } }];
  } },
  bands: { label: 'Wristbands', make(ch, o) { const c = o.color || '#ff2fa8'; return ['L', 'R'].flatMap((b) => [new Strap(ch, { where: cuff(ch, b, .62, .97), thick: .007, color: c, lip: .5 }), new Strap(ch, { where: cuff(ch, b, .75, .85), thick: .009, color: o.color2 || '#fff6fb', lip: .3 })]); } },
  belt: { label: 'Title belt', make(ch) {
    const strap = new Strap(ch, { where: ring(ch, 8.95, 9.72), thick: .012, color: '#4a1f2a', mat: { spec: .5 } }), gold = toon({ color: '#ffc93a', ao: false, spec: .9, shade: [.48, .28, .16], rimCol: [1, .95, .7] }), red = toon({ color: '#d81e2c', ao: false, spec: .9 }), pieces = [];
    const plate = (x, r, big) => { const g = new THREE.Group(), disc = (q, d, m, z, n = 36) => { const geo = new THREE.CylinderGeometry(q, q * 1.07, d, n); geo.rotateX(Math.PI / 2); geo.translate(0, 0, z); g.add(inked(geo, m, .8)); }; disc(r, .016, gold, .006, big ? 10 : 24); disc(r * .78, .006, red, .016); disc(r * .64, .005, gold, .019); if (big) { const st = inked(starGeo(r * .52), red, .6); st.position.z = .021; g.add(st); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * 6.283, b = new THREE.Mesh(new THREE.SphereGeometry(.0062, 10, 8), toon({ color: '#eaf6ff', ao: false, spec: 1 })); b.position.set(Math.cos(a) * r * .89, Math.sin(a) * r * .89, .016); g.add(b); } } else { const st = inked(starGeo(r * .42, .006), red, .6); st.position.z = .020; g.add(st); } ch.rig.add(g); g.matrixAutoUpdate = false; pieces.push({ g, rest: new THREE.Matrix4(), pin: ch.body.pin(x * 7.6, 9.33 - x * x * 3, 1, (v) => TORSO.has(main(ch.body, v))) }); };
    plate(0, .082, true); plate(.098, .043, false); plate(-.098, .043, false); plate(.158, .034, false); plate(-.158, .034, false);
    return [strap, { objects: pieces.map((p) => p.g), fit() { const out = .012 + .016 * ch.spec.muscle * (1 - ch.spec.fat), q = [0, 0, 0], m = [0, 0, 0], n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), x = new THREE.Vector3(); for (const p of pieces) { ride(p.pin, ch.pos, q); ride(p.pin, ch.nor, m); n.fromArray(m); n.y = Math.max(n.y * .7, -.3); n.normalize(); x.crossVectors(up, n).normalize(); const y = new THREE.Vector3().crossVectors(n, x); M.makeBasis(x, y, n).setPosition(q[0] + n.x * out, q[1] + n.y * out, q[2] + n.z * out); p.rest.copy(M); } this.ride(); }, ride() { for (const p of pieces) onSkin(ch, p.pin, p.rest, p.g.matrix); } }];
  } },
  boa: { label: 'Feather boa', make(ch, o) {
    // laid over the shoulders, hanging down both sides of the chest
    const s = ch.body, torso = new Set(['hips', 'spine', 'chest', 'neck', 'clavL', 'clavR', 'thighL', 'thighR'].map((n) => B[n])), near = (p) => { const R = s.rest; let b = 0, d = 9; for (let v = 0; v < s.n; v++) { if (!torso.has(main(s, v))) continue; const e = (R[v * 3] - p[0]) ** 2 + (R[v * 3 + 1] - p[1]) ** 2 + (R[v * 3 + 2] - p[2]) ** 2; if (e < d) { d = e; b = v; } } return [[b, 1]]; };
    const side = [[.66, 8.5, 1], [.74, 9.4, 1], [.78, 10.2, 1], [.82, 11.0, 1], [.84, 11.8, 1], [.82, 12.5, 1]].map(([x, y, d]) => [x, y, d]), pins = (q) => [...side.map(([x, y, d]) => s.pin(x * q, y, d, (v) => torso.has(main(s, v)))), near([q * .80, 13.0, .15]), near([q * .66, 13.1, -.35])], path = [...pins(1), near([0, 13.25, -.5]), ...pins(-1).reverse()], M = path.length;
    const cols = (o.colors || ['#ff2fa8', '#c31fd0', '#7a2be0', '#18c4cc']).map(col), S = new Soup(), F = []; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const N = 110, per = 15; for (let i = 0; i < N; i++) for (let k = 0; k < per; k++) { const a = k / per * 6.283 + rnd() * .6, len = (.046 + rnd() * .030) * (i < 3 || i > N - 4 ? .75 : 1), t = clamp((i + rnd() - .5) / (N - 1)), c = cols[Math.min(cols.length - 1, (rnd() * .55 + .5 * (Math.sin(i * .32) * .5 + .5)) * cols.length | 0)], tip = c.clone().lerp(new THREE.Color('#fff'), .18); const i0 = S.n; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) S.add(0, 0, 0, r ? tip : c); for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) S.quad(i0 + r * 4 + q, i0 + r * 4 + (q + 1) % 4, i0 + r * 4 + 4 + (q + 1) % 4, i0 + r * 4 + 4 + q); S.quad(i0 + 8, i0 + 9, i0 + 10, i0 + 11); F.push({ t, a, len, w: .0105 + rnd() * .005, lean: (rnd() - .5) * 1.1, drop: rnd() }); }
    const g = new THREE.BufferGeometry(), n = S.n, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), P = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(S.i);
    F.forEach((f, j) => { const u = f.t * (M - 1), i = Math.min(M - 2, u | 0), w = u - i, c = [...path[i].map(([v, x]) => [v, x * (1 - w)]), ...path[i + 1].map(([v, x]) => [v, x * w])]; for (let q = 0; q < 12; q++) skinOf(ch, c, si, sw, j * 12 + q); });
    const mat = toon({ ao: false, spec: .06, side: THREE.DoubleSide, rim: .3 }); mat.vertexColors = true; const mesh = ch.skinned(g, mat); if (mesh.userData.line) mesh.userData.line.material.userData.w.value = .45;
    return [{ objects: [mesh], fit() {
      const q = [0, 0, 0], m = [0, 0, 0], V = path.map((p) => { ride(p, ch.pos, q); ride(p, ch.nor, m); const l = Math.hypot(...m) || 1; return new THREE.Vector3(q[0] + m[0] / l * .030, q[1] + m[1] / l * .030, q[2] + m[2] / l * .030); }), cv = new THREE.CatmullRomCurve3(V, false, 'centripetal'), c = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3();
      F.forEach((f, j) => { cv.getPoint(f.t, c); cv.getTangent(f.t, T); X.set(0, .2, 1).cross(T).normalize(); Y.crossVectors(T, X); D.copy(X).multiplyScalar(Math.cos(f.a)).addScaledVector(Y, Math.sin(f.a)).addScaledVector(T, f.lean); D.y -= .25 + f.drop * .25; D.normalize(); E.crossVectors(D, T).normalize(); H.crossVectors(D, E); const o = j * 36; for (let r = 0; r < 3; r++) { const w = f.w * [.55, 1, .30][r], d = f.len * [.12, .58, 1][r], dy = -f.len * .22 * r * r / 4; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, x = Math.cos(a) * w, y = Math.sin(a) * w * .6, i = o + (r * 4 + k) * 3; P[i] = c.x + E.x * x + H.x * y + D.x * d; P[i + 1] = c.y + E.y * x + H.y * y + D.y * d + dy; P[i + 2] = c.z + E.z * x + H.z * y + D.z * d; } } });
      normals(P, g.index.array, g.attributes.normal.array); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    } }];
  } },
};

/** True for skin that no one can see under the trunks. */
export const covered = (ch) => { const f = briefs(ch, 0, 0); return (v) => { const d = f(v); return !!d && Math.min(...d) > .12; }; };
/** What everyone wears: trunks, kneepads and boots. */
export function OUTFIT(ch) {
  const S = ch.spec, cloth = { spec: .05, soft: .1, rim: 0 }, list = [new Strap(ch, { where: briefs(ch, 0, 0), thick: .006, color: S.trunks, mat: cloth, lip: .6 }), new Strap(ch, { where: (() => { const f = briefs(ch, 0, 0); return (v) => { const d = f(v); return d && [d[0], .30 - d[0], d[1]]; }; })(), thick: .0085, color: S.trim, mat: cloth, lip: .6 })];
  for (const s of ['L', 'R']) list.push(new Strap(ch, { where: leg(ch, s, 3.95, 5.15), thick: .012, color: S.trunks, mat: cloth, lip: .5 }), new Strap(ch, { where: leg(ch, s, .75, 3.15), thick: .010, color: S.boots, mat: { spec: .35, soft: .1 }, lip: .5 }), new Strap(ch, { where: leg(ch, s, 2.92, 3.25), thick: .0135, color: S.trim, mat: cloth, lip: .5 }), new Boot(ch, s));
  return list;
}
/** A shoe around the foot: cross-sections from heel to toe, as wide and tall as the foot is there. */
class Boot {
  constructor(ch, side) {
    const R = ch.body.rest, sg = side === 'L' ? 1 : -1; this.ch = ch; this.cuts = 12; this.ring = 20; this.slice = [...Array(this.cuts)].map((_, i) => { const z = -.43 + i / (this.cuts - 1) * 2.34, a = []; for (let v = 0; v < ch.body.n; v++) if (R[v * 3] * sg > 0 && R[v * 3 + 1] < 1.15 && Math.abs(R[v * 3 + 2] - z) < .17) a.push(v); return a; });
    const K = this.ring, C = this.cuts, upper = new THREE.BufferGeometry(), n = K * C + 2, ix = []; for (let i = 0; i < C - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; ix.push(a, b, a + K, b, b + K, a + K); } for (let k = 0; k < K; k++) { ix.push(n - 2, (k + 1) % K, k, n - 1, (C - 1) * K + k, (C - 1) * K + (k + 1) % K); }
    const cols = new Float32Array(n * 3), body = col(ch.spec.boots), sole = col('#4a4448'); for (let i = 0; i < n; i++) (i < K * C && Math.sin(i % K / K * 6.283) < -.62 ? sole : body).toArray(cols, i * 3); const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = B['foot' + side]; sw[i * 4] = 1; }
    for (const [k, a, s] of [['position', new Float32Array(n * 3), 3], ['normal', new Float32Array(n * 3), 3], ['color', cols, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) upper.setAttribute(k, new THREE.BufferAttribute(a, s)); upper.setIndex(ix); this.geo = upper; const mat = toon({ ao: false, spec: .35, soft: .1 }); mat.vertexColors = true; this.mesh = ch.skinned(upper, mat); this.objects = [this.mesh];
  }
  fit() {
    const { pos } = this.ch, K = this.ring, C = this.cuts, P = this.geo.attributes.position.array, pad = .010; let S = this.slice.map((a) => { let x0 = 9, x1 = -9, y1 = -9, y0 = 9, z = 0; for (const v of a) { x0 = Math.min(x0, pos[v * 3]); x1 = Math.max(x1, pos[v * 3]); y0 = Math.min(y0, pos[v * 3 + 1]); y1 = Math.max(y1, pos[v * 3 + 1]); z += pos[v * 3 + 2] / a.length; } return [(x0 + x1) / 2, (x1 - x0) / 2 + pad, y0 - .008, y1 + pad, z]; }); const low = Math.min(...S.map((s) => s[2]));
    S = S.map((s, i) => s.map((v, c) => (c === 2 ? low : c === 4 ? v : (v * 2 + S[Math.max(0, i - 1)][c] + S[Math.min(C - 1, i + 1)][c]) / 4))); S[0][4] -= .012; S[C - 1][4] += .014; S[0][1] *= .78; S[C - 1][1] *= .74; S[C - 1][3] = low + (S[C - 1][3] - low) * .85; S[C - 2][3] += .004;
    const mid = [0, C - 1].map((i) => S[i]); S.forEach(([x, w, y0, y1, z], i) => { for (let k = 0; k < K; k++) { const a = k / K * 6.283, c = Math.cos(a), s = Math.sin(a), e = s < 0 ? .45 : .85, o = (i * K + k) * 3, h = (y1 - y0) / 2; P[o] = x + Math.sign(c) * Math.abs(c) ** e * w; P[o + 1] = y0 + h + Math.sign(s) * Math.abs(s) ** e * h; P[o + 2] = z; } }); mid.forEach((s, i) => { P[(K * C + i) * 3] = s[0]; P[(K * C + i) * 3 + 1] = (s[2] + s[3]) / 2; P[(K * C + i) * 3 + 2] = s[4] + (i ? .008 : -.006); });
    normals(P, this.geo.index.array, this.geo.attributes.normal.array); this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
