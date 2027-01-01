// Small mesh helpers shared by the body, the face and the gear.
import * as THREE from 'three';

export const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function normals(P, idx, N = new Float32Array(P.length)) {
  N.fill(0); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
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
