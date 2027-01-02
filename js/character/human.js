// The shared body: a MakeHuman person in four extremes (tools/bake_human.py), refitted to the game's skeleton for any build.
import * as THREE from 'three';
import { bytes, clamp, normals, step } from './mesh.js';
import { B, buildSkeleton, setBind, shapeOf, softenJoints } from '../model/skeleton.js';
import { fit } from '../model/imported.js';
import { soften } from './jiggle.js';

/** One size for everything that has no set length: how many game metres a decimetre of the model is. */
export const GIRTH = .1085, HEAD = 1.0;
/** A person's proportions: longer legs, a shorter trunk and shorter arms than the game's stocky wrestlers, with the shoulders at the same height. */
const LENGTHS = { hips: .84, spine: .80, chest: .80, arm: .855, fore: .755, thigh: .87, shin: .93 };
const wide = (J) => J.LeftArm[0] * GIRTH * 1.07; // where the shoulders should sit

export class Human {
  constructor(d, cut) {
    const size = d.hi.map((h, c) => h - d.lo[c]), un = (s) => { const q = new Uint16Array(bytes(s)), P = new Float32Array(q.length); for (let i = 0; i < q.length; i++) P[i] = d.lo[i % 3] + q[i] / 65535 * size[i % 3]; return P; }, u8 = (s) => new Uint8Array(bytes(s)), u16 = (s) => new Uint16Array(bytes(s));
    this.d = d; this.all = d.n; this.n = d.skin; this.idx = u16(d.tri); this.rest = un(d.rest); this.corner = d.corners.map((c) => un(c.pos)); this.joints = d.corners.map((c) => c.joints);
    this.bone = Uint16Array.from(u8(d.bone)); this.weight = Float32Array.from(u16(d.weight), (w) => w / 65535); this.lip = u8(d.lip); this.inside = u8(d.inside); this.gum = u8(d.gum);
    const sp = (o) => Object.fromEntries(Object.entries(o).map(([k, m]) => [k, { i: u16(m.i), p: Float32Array.from(new Int16Array(bytes(m.p)), (v) => v / 8000) }])); this.moves = { ...sp(d.face), ...sp(d.handShapes) }; this.looks = sp(d.looks);
    this.eye = { r: d.eye.r, L: u16(d.eye.L), R: u16(d.eye.R) }; const mean = [0, 0, 0]; for (const v of this.eye.L) for (let c = 0; c < 3; c++) mean[c] += this.rest[v * 3 + c] / this.eye.L.length; this.eye.off = d.eye.c.map((v, c) => v - mean[c]);
    this.parts = Object.fromEntries(Object.entries(d.parts).map(([k, p]) => [k, { v: u16(p.v), uv: new Float32Array(bytes(p.uv)), tri: u16(p.tri) }]));
    // joints are softened once, on an average body
    const f = this.build(.45, .35, {}), g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(f.pos.slice(0, n * 3), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(this.bone.slice(), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(this.weight.slice(), 4)); g.setIndex(new THREE.BufferAttribute(this.idx, 1)); softenJoints(g, f.shoulder, f.shape, 3); this.si = g.attributes.skinIndex.array; this.sw = g.attributes.skinWeight.array; soften(this); this.paper(cut);
  }
  /** Where the skin sits on the muscle picture. Points that sit at two places are listed again after the rest: `twin` says whose copies they are. */
  paper(cut) {
    const n = this.n, uv = new Uint16Array(bytes(cut.uv)), dup = this.twin = new Uint16Array(bytes(cut.dup)), at = new Uint32Array(bytes(cut.corner)), to = new Uint16Array(bytes(cut.to)), more = (a, s) => { const o = new a.constructor((n + dup.length) * s); o.set(a.subarray(0, n * s)); return this.copy(o, s); };
    this.uv = Float32Array.from(uv, (v) => v / 65535); this.face3 = this.idx.slice(); const h = new Uint8Array(bytes(cut.dent)), N = normals(this.corner[1].slice(0, n * 3), this.idx); this.dent = N.map((v, i) => v * h[i / 3 | 0] / 255 * .12); at.forEach((i, k) => { this.face3[i] = to[k]; }); this.siAll = more(this.si, 4); this.swAll = more(this.sw, 4);
  }
  /** Bring the copies in line with the points they are copies of. */
  copy(a, s) { const n = this.n, D = this.twin; for (let i = 0; i < D.length; i++) for (let c = 0; c < s; c++) a[(n + i) * s + c] = a[D[i] * s + c]; return a; }
  /** Any body: its points and joints in the game's bind pose, and every face and hand move measured on it. */
  build(m, f, looks) {
    const w = [(1 - m) * (1 - f), m * (1 - f), (1 - m) * f, m * f], [a, b, c, e] = this.corner, N = this.all, P = new Float32Array(N * 3); for (let i = 0; i < P.length; i++) P[i] = a[i] * w[0] + b[i] * w[1] + c[i] * w[2] + e[i] * w[3];
    for (const k in looks) { const L = this.looks[k], q = looks[k]; if (!L || !q) continue; L.i.forEach((v, i) => { for (let c = 0; c < 3; c++) P[v * 3 + c] += L.p[i * 3 + c] * q; }); }
    const cut = m ** 2 * (1 - step(.1, .7, f)) * 1.5; if (cut > .01 && this.dent) for (let i = 0; i < this.dent.length; i++) P[i] -= this.dent[i] * cut;
    const J = {}; for (const k in this.joints[0]) J[k] = [0, 1, 2].map((c) => this.joints.reduce((s, j, i) => s + j[k][c] * w[i], 0));
    const shape = shapeOf({ bulk: 1, chest: 1, waist: 1, len: LENGTHS }), flat = buildSkeleton(1, shape), clav = flat[B.clavL].position.x, arm = flat[B.armL].position.x, shoulder = (wide(J) - clav) / arm;
    const M = fit(J, this.d.hands, shoulder, shape, HEAD, GIRTH), pos = new Float32Array(N * 3), E = M.map((x) => x.elements), head = B.head, n = this.n, I = this.bone, W = this.weight;
    for (let v = 0; v < N; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; for (let k = 0; k < (v < n ? 4 : 1); k++) { const q = v < n ? W[v * 4 + k] : 1; if (!q) continue; const t = E[v < n ? I[v * 4 + k] : head]; for (let c = 0; c < 3; c++) pos[v * 3 + c] += q * (t[c] * x + t[4 + c] * y + t[8 + c] * z + t[12 + c]); } }
    const moves = {}; for (const key in this.moves) { const { i, p } = this.moves[key], o = new Float32Array(p.length); i.forEach((v, e) => { const x = p[e * 3], y = p[e * 3 + 1], z = p[e * 3 + 2]; for (let k = 0; k < (v < n ? 4 : 1); k++) { const q = v < n ? W[v * 4 + k] : 1; if (!q) continue; const t = E[v < n ? I[v * 4 + k] : head]; for (let c = 0; c < 3; c++) o[e * 3 + c] += q * (t[c] * x + t[4 + c] * y + t[8 + c] * z); } }); moves[key] = { i, p: o }; }
    const eyes = ['L', 'R'].map((s) => { const c = new THREE.Vector3(); for (const v of this.eye[s]) c.add(new THREE.Vector3(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])); c.divideScalar(this.eye[s].length); c.x += this.eye.off[0] * (s === 'L' ? 1 : -1); c.y += this.eye.off[1]; c.z += this.eye.off[2]; return c.applyMatrix4(M[head]); });
    return { pos, moves, eyes, eyeR: this.eye.r * GIRTH * HEAD, shape, shoulder, M };
  }
  /** Find the skin in front of (x, y) on the plain body, in the model's decimetres. The answer sticks to that spot on any body. */
  pin(x, y, dir = 1, ok = null) {
    const R = this.rest, I = this.idx; let best = null, bz = -1e9;
    for (let t = 0; t < I.length; t += 3) { if (ok && !ok(I[t])) continue; const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, d = (R[b + 1] - R[c + 1]) * (R[a] - R[c]) + (R[c] - R[b]) * (R[a + 1] - R[c + 1]); if (Math.abs(d) < 1e-9) continue; const u = ((R[b + 1] - R[c + 1]) * (x - R[c]) + (R[c] - R[b]) * (y - R[c + 1])) / d, v = ((R[c + 1] - R[a + 1]) * (x - R[c]) + (R[a] - R[c]) * (y - R[c + 1])) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const z = (u * R[a + 2] + v * R[b + 2] + w * R[c + 2]) * dir; if (z > bz) { bz = z; best = [[I[t], u], [I[t + 1], v], [I[t + 2], w]]; } }
    return best;
  }
  /** How deep in a crease each point sits, 0 to 1, so the lines between muscles read from across the ring. */
  creases(P, N) {
    const n = this.n, I = this.idx; let a = new Float32Array(n), s = new Float32Array(n * 3), deg = (this.deg ||= (() => { const d = new Uint8Array(n); for (const i of I) d[i] += 2; return d; })()); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const p = I[t + e] * 3, q = I[t + (e + 1) % 3] * 3; for (let c = 0; c < 3; c++) { s[p + c] += P[q + c]; s[q + c] += P[p + c]; } }
    for (let v = 0; v < n; v++) { let d = 0; for (let c = 0; c < 3; c++) d += (s[v * 3 + c] / deg[v] - P[v * 3 + c]) * N[v * 3 + c]; a[v] = d; }
    for (let r = 0; r < 3; r++) { const b = new Float32Array(n); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const p = I[t + e], q = I[t + (e + 1) % 3]; b[p] += a[q]; b[q] += a[p]; } for (let v = 0; v < n; v++) a[v] = a[v] * .4 + b[v] / deg[v] * .6; }
    for (let v = 0; v < n; v++) { const y = this.rest[v * 3 + 1], chest = step(11.9, 12.3, y) * step(.1, .5, this.rest[v * 3 + 2]) * (1 - step(1.5, 2, Math.abs(this.rest[v * 3]))); a[v] = y > 13.4 ? 0 : clamp(a[v] / .0016, 0, .8) * (1 - chest); } return a; // the top of the chest stays clear: a shadow there makes it look sunken
  }
  /** Skin colour at every point: lips, flushed cheeks and nose, the shadow of a shave, a cropped scalp. */
  tint({ skin, hairColor, beard = .3, scalp = 0, lips = null }) {
    const C = new THREE.Color(skin), n = this.n, out = new Float32Array(n * 3), R = this.rest, hue = {}; C.getHSL(hue); const dark = 1 - clamp((hue.l - .15) / .5), mixc = (a, b, t) => a.clone().lerp(b, t), red = mixc(C, new THREE.Color('#b8402f'), .5), lip = lips ? new THREE.Color(lips) : mixc(C, new THREE.Color(dark > .6 ? '#5a2a2c' : '#a8453f'), .52), hair = new THREE.Color(hairColor).lerp(new THREE.Color('#20181a'), .45), deep = new THREE.Color('#5a1418'), nip = mixc(C, new THREE.Color('#5c2a20'), .5), c = new THREE.Color(), G = (x, y, z, a, b, d, r) => Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2) / r / r);
    for (let v = 0; v < n; v++) {
      const x = Math.abs(R[v * 3]), y = R[v * 3 + 1], z = R[v * 3 + 2]; c.copy(C);
      if (y > 13.2 && x < 1) {
        c.lerp(red, clamp(.55 * G(x, y, z, .42, 14.35, 1.2, .22) + .5 * G(x, y, z, 0, 14.42, 1.6, .16) + .6 * G(x, y, z, .78, 14.5, .4, .25)));
        const jawline = step(14.45, 14.2, y) * step(.25, .75, z) * (1 - G(x, y, 0, 0, 14.09, 0, .10)) + .8 * G(x * .6, y, z, 0, 14.24, 1.5, .075); if (beard) c.lerp(hair, clamp(jawline) * beard * (1 - this.lip[v] / 255) * step(13.35, 13.6, y));
        if (scalp) c.lerp(hair, scalp * onScalp(x, y, z)); c.lerp(lip, this.lip[v] / 255 * .9); c.lerp(deep, this.inside[v] / 255);
      } else c.lerp(nip, clamp(1.6 * G(x, y, z, .70, 11.62, 1.1, .085)));
      c.toArray(out, v * 3);
    }
    return out;
  }
}
/** 1 where hair grows on the head, 0 on the face, ears and neck. */
export const onScalp = (x, y, z) => {
  x = Math.abs(x); if (x > .74 && y < 15.02 && z > -.05 && z < .68) return 0; // ears
  const line = z > .30 ? 14.72 + .50 * step(.30, 1.05, z) + .12 * step(.15, .45, x) * step(.7, 1.1, z) : 14.72 - .72 * step(.30, -.15, z); return step(-.05, .11, y - line);
};
