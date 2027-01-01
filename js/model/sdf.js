// Small signed-distance-field sculpting kit.
// Muscles are ellipsoids / round cones blended with a smooth minimum, then the
// surface is extracted once (surface nets) into an ordinary skinned mesh.
import * as THREE from 'three';

const ELL = 0, CONE = 1, BOX = 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
const D2R = Math.PI / 180;

export class Sdf {
  constructor() { this.prims = []; this.mat = new THREE.Matrix4(); this.bone = 0; this.k = 0.03; this.mod = null; }

  /** Following primitives are given in this bone's local frame. */
  at(boneIndex, matrix) { this.bone = boneIndex; this.mat = matrix || new THREE.Matrix4(); return this; }

  _push(t, c, rot, a, r1, r2, k, cut) {
    _v.set(c[0], c[1], c[2]).applyMatrix4(this.mat);
    _q.setFromRotationMatrix(this.mat);
    if (rot) _q.multiply(_q2.setFromEuler(_e.set(rot[0] * D2R, rot[1] * D2R, rot[2] * D2R)));
    _q.invert();
    _m.makeRotationFromQuaternion(_q);
    const e = _m.elements;
    this.prims.push({
      t, cut: !!cut, bone: this.bone, k: k ?? this.k, cx: _v.x, cy: _v.y, cz: _v.z,
      m0: e[0], m1: e[4], m2: e[8], m3: e[1], m4: e[5], m5: e[9], m6: e[2], m7: e[6], m8: e[10],
      a: a[0], b: a[1], c: a[2], r1, r2,
      ia: 1 / (a[0] || 1), ib: 1 / (a[1] || 1), ic: 1 / (a[2] || 1),
    });
    return this;
  }
  ell(c, r, rot, k) { return this._push(ELL, c, rot, r, 0, 0, k); }
  cutEll(c, r, rot, k) { return this._push(ELL, c, rot, r, 0, 0, k, true); }
  box(c, half, round, rot, k) { return this._push(BOX, c, rot, half, round, 0, k); }
  cutBox(c, half, round, rot, k) { return this._push(BOX, c, rot, half, round, 0, k, true); }
  /** Round cone from a to b. */
  cone(a, b, r1, r2, k) {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    return this._push(CONE, a, [e.x / D2R, e.y / D2R, e.z / D2R], [len, 0, 0], r1, r2, k);
  }
  /** Same primitive on both sides of x = 0; `boneL`/`boneR` may differ. */
  both(fn) { fn(1); fn(-1); return this; }
}

function evalPrim(p, x, y, z) {
  const dx = x - p.cx, dy = y - p.cy, dz = z - p.cz;
  const lx = p.m0 * dx + p.m1 * dy + p.m2 * dz;
  const ly = p.m3 * dx + p.m4 * dy + p.m5 * dz;
  const lz = p.m6 * dx + p.m7 * dy + p.m8 * dz;
  if (p.t === ELL) {
    const a = lx * p.ia, b = ly * p.ib, c = lz * p.ic;
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const a2 = a * p.ia, b2 = b * p.ib, c2 = c * p.ic;
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
    return k1 < 1e-9 ? -Math.min(p.a, p.b, p.c) : k0 * (k0 - 1) / k1;
  }
  if (p.t === CONE) {
    const h = p.a, r1 = p.r1, r2 = p.r2;
    const qx = Math.sqrt(lx * lx + lz * lz), qy = ly;
    const b = (r1 - r2) / h, a = Math.sqrt(Math.max(0, 1 - b * b));
    const k = -b * qx + a * qy;
    if (k < 0) return Math.sqrt(qx * qx + qy * qy) - r1;
    if (k > a * h) { const w = qy - h; return Math.sqrt(qx * qx + w * w) - r2; }
    return qx * a + qy * b - r1;
  }
  const qx = Math.abs(lx) - p.a + p.r1, qy = Math.abs(ly) - p.b + p.r1, qz = Math.abs(lz) - p.c + p.r1;
  const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
  return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - p.r1;
}

function evalList(list, n, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < n; i++) {
    const p = list[i], e = evalPrim(p, x, y, z), k = p.k;
    if (p.cut) {
      const h = Math.max(k - Math.abs(-e - d), 0) / k;
      d = Math.max(d, -e) + h * h * k * 0.25;
    } else {
      const h = Math.max(k - Math.abs(e - d), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
  }
  return d;
}

/**
 * Extract a mesh. Returns a BufferGeometry with position, normal, ao, and when
 * `skin` is given, skinIndex/skinWeight derived from distance to each bone's muscles.
 */
export function meshSdf(sdf, min, max, cell, { skin = false, sigma = 0.026, ao = true } = {}) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const B = 6, bx = Math.ceil(nx / B), by = Math.ceil(ny / B), bz = Math.ceil(nz / B);
  const grid = new Float32Array(nx * ny * nz).fill(1);
  const lists = new Array(bx * by * bz);
  const prims = sdf.prims, R = cell * B * 0.5 * Math.sqrt(3) + cell * 1.5;
  const ds = new Float32Array(prims.length);
  const mod = sdf.mod;
  let kmax = 0; for (const p of prims) if (!p.cut) kmax = Math.max(kmax, p.k);
  const slack = kmax + (mod ? sdf.modRange || 0.03 : 0);
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const cx = min[0] + (i + 0.5) * B * cell, cy = min[1] + (j + 0.5) * B * cell, cz = min[2] + (k + 0.5) * B * cell;
    let dm = 1e3;
    for (let q = 0; q < prims.length; q++) { const e = evalPrim(prims[q], cx, cy, cz); ds[q] = e; if (!prims[q].cut && e < dm) dm = e; }
    const bi = i + bx * (j + by * k);
    if (dm > R * 1.6 + slack) { lists[bi] = null; continue; }
    const list = [];
    for (let q = 0; q < prims.length; q++) if (ds[q] < (prims[q].cut ? R * 1.6 + prims[q].k : dm + 3.0 * R + slack)) list.push(prims[q]);
    lists[bi] = list;
    const x1 = Math.min(nx, (i + 1) * B), y1 = Math.min(ny, (j + 1) * B), z1 = Math.min(nz, (k + 1) * B);
    for (let z = k * B; z < z1; z++) for (let y = j * B; y < y1; y++) for (let x = i * B; x < x1; x++) {
      const wx = min[0] + x * cell, wy = min[1] + y * cell, wz = min[2] + z * cell;
      let d = evalList(list, list.length, wx, wy, wz);
      if (mod) d = mod(wx, wy, wz, d);
      grid[x + nx * (y + ny * z)] = d;
    }
  }
  const listAt = (x, y, z) => {
    const i = Math.min(bx - 1, Math.max(0, ((x - min[0]) / cell / B) | 0)), j = Math.min(by - 1, Math.max(0, ((y - min[1]) / cell / B) | 0)), k = Math.min(bz - 1, Math.max(0, ((z - min[2]) / cell / B) | 0));
    return lists[i + bx * (j + by * k)] || prims;
  };
  const D = (l, x, y, z) => { const d = evalList(l, l.length, x, y, z); return mod ? mod(x, y, z, d) : d; };

  // --- surface nets
  const pos = [], idx = [], vid = new Int32Array(nx * ny * nz).fill(-1);
  const sx = 1, sy = nx, sz = nx * ny;
  const corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z);
    let mask = 0;
    for (let c = 0; c < 8; c++) if (grid[o + corner[c]] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (let e = 0; e < 12; e++) {
      const a = edges[e][0], b = edges[e][1];
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const da = grid[o + corner[a]], db = grid[o + corner[b]], t = da / (da - db);
      const ax = a & 1, ay = (a >> 1) & 1, az = (a >> 2) & 1;
      px += ax + ((b & 1) - ax) * t; py += ay + (((b >> 1) & 1) - ay) * t; pz += az + (((b >> 2) & 1) - az) * t; n++;
    }
    vid[o] = pos.length / 3;
    pos.push(min[0] + (x + px / n) * cell, min[1] + (y + py / n) * cell, min[2] + (z + pz / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z), s = grid[o] < 0;
    if (s !== grid[o + sx] < 0) quad(vid[o - sy - sz], vid[o - sz], vid[o], vid[o - sy], !s);
    if (s !== grid[o + sy] < 0) quad(vid[o - sx - sz], vid[o - sx], vid[o], vid[o - sz], !s);
    if (s !== grid[o + sz] < 0) quad(vid[o - sx - sy], vid[o - sy], vid[o], vid[o - sx], !s);
  }

  // --- project to the true surface, gradient normals, creases, weights
  const nv = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(nv * 3), A = new Float32Array(nv);
  const h = cell * 0.35;
  const si = skin ? new Uint16Array(nv * 4) : null, sw = skin ? new Float32Array(nv * 4) : null;
  const bd = new Float32Array(32);
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    const l = listAt(x, y, z);
    let gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      gx = D(l, x + h, y, z) - D(l, x - h, y, z); gy = D(l, x, y + h, z) - D(l, x, y - h, z); gz = D(l, x, y, z + h) - D(l, x, y, z - h);
      const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      if (it === 0) { const d = Math.max(-cell * 0.6, Math.min(cell * 0.6, D(l, x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 3] = gx; N[v * 3 + 1] = gy; N[v * 3 + 2] = gz;
    if (ao) {
      let o = 0;
      for (const [r, w] of [[0.012, 14], [0.03, 8], [0.06, 4]]) o += Math.max(0, r - D(l, x + gx * r, y + gy * r, z + gz * r)) * w;
      A[v] = Math.max(0.25, 1 - o * 1.35);
    } else A[v] = 1;
    if (skin) {
      bd.fill(1e3);
      for (const p of l) if (!p.cut) { const e = evalPrim(p, x, y, z); if (e < bd[p.bone]) bd[p.bone] = e; }
      let sum = 0;
      for (let c = 0; c < 4; c++) {
        let best = 0, bv = 1e3;
        for (let b = 0; b < 32; b++) if (bd[b] < bv) { bv = bd[b]; best = b; }
        const w = bv > 900 ? 0 : Math.exp(-bv / sigma);
        si[v * 4 + c] = best; sw[v * 4 + c] = w; sum += w; bd[best] = 1e3;
      }
      for (let c = 0; c < 4; c++) sw[v * 4 + c] /= sum || 1;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('ao', new THREE.BufferAttribute(A, 1));
  if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
  g.setIndex(idx);
  return g;
}

/** The distance function of a sculpt: field(x, y, z) for anywhere, or near(x, y, z, reach) for a cheap version that only holds around that point. */
export function fieldOf(sdf) {
  const P = sdf.prims, all = (x, y, z) => evalList(P, P.length, x, y, z);
  all.near = (x, y, z, reach) => { const d = P.map((p) => evalPrim(p, x, y, z)), m = Math.min(...d.filter((_, i) => !P[i].cut)), l = P.filter((p, i) => d[i] < (p.cut ? reach : Math.max(m, 0) + reach * 2) + p.k); return (a, b, c) => evalList(l, l.length, a, b, c); };
  return all;
}
