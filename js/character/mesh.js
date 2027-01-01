// Small mesh helpers shared by the body, the face and the gear.
import * as THREE from 'three';

export const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function normals(P, idx, N = new Float32Array(P.length)) {
  N.fill(0); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
}
/** One baked sculpt: the same mesh in four extremes. `blend` gives any body between them. */
export class Sculpt {
  constructor(d) {
    const un = (s) => { const q = new Uint16Array(bytes(s)), P = new Float32Array(q.length); for (let i = 0; i < q.length; i++) P[i] = d.lo[i % 3] + q[i] / 65535 * d.size[i % 3]; return P; };
    this.n = d.n; this.idx = new Uint16Array(bytes(d.tri)); this.rest = un(d.rest); this.pos = d.corners.map((c) => un(c.pos)); this.ao = d.corners.map((c) => new Uint8Array(bytes(c.ao)));
    if (d.bone) { this.bone = Uint16Array.from(new Uint8Array(bytes(d.bone))); this.weight = Float32Array.from(new Uint8Array(bytes(d.weight)), (w) => w / 255); for (let i = 0; i < this.weight.length; i += 4) { const s = this.weight[i] + this.weight[i + 1] + this.weight[i + 2] + this.weight[i + 3] || 1; for (let k = 0; k < 4; k++) this.weight[i + k] /= s; } }
  }
  blend(m, f, P, A) { const w = [(1 - m) * (1 - f), m * (1 - f), (1 - m) * f, m * f], [a, b, c, d] = this.pos; for (let i = 0; i < P.length; i++) P[i] = a[i] * w[0] + b[i] * w[1] + c[i] * w[2] + d[i] * w[3]; if (A) { const [p, q, r, s] = this.ao; for (let i = 0; i < A.length; i++) A[i] = (p[i] * w[0] + q[i] * w[1] + r[i] * w[2] + s[i] * w[3]) / 255; } }
  /** Find the skin in front of (x, y), seen along `axis` from side `dir`. The answer sticks to that spot on any body. */
  pin(x, y, dir = 1, ok = null) {
    const R = this.rest, I = this.idx; let best = null, bz = -1e9;
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (ok && !ok(I[t])) continue; const d = (R[b + 1] - R[c + 1]) * (R[a] - R[c]) + (R[c] - R[b]) * (R[a + 1] - R[c + 1]); if (Math.abs(d) < 1e-12) continue; const u = ((R[b + 1] - R[c + 1]) * (x - R[c]) + (R[c] - R[b]) * (y - R[c + 1])) / d, v = ((R[c + 1] - R[a + 1]) * (x - R[c]) + (R[a] - R[c]) * (y - R[c + 1])) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const z = (u * R[a + 2] + v * R[b + 2] + w * R[c + 2]) * dir; if (z > bz) { bz = z; best = [[I[t], u], [I[t + 1], v], [I[t + 2], w]]; } }
    return best;
  }
}
/** Weighted sum of mesh points, for anything that rides on the skin. */
export function ride(pin, A, out, s = 3) { for (let c = 0; c < s; c++) { let v = 0; for (const [i, w] of pin) v += A[i * s + c] * w; out[c] = v; } return out; }
export class Soup {
  constructor() { this.p = []; this.c = []; this.i = []; }
  get n() { return this.p.length / 3; }
  add(x, y, z, col) { this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}
export const col = (h) => new THREE.Color(h);
