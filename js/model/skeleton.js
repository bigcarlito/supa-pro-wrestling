import * as THREE from 'three';
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
/** Proportions the body is sculpted and painted in. */
export const BASE = { hipY: 0.98, upper: 0.29, fore: 0.26, thigh: 0.43, shin: 0.42, ankle: 0.08 };
/** How much each part is shortened to turn that figure into a stocky wrestler. Shared by all, so every hold still lines up. */
const LEN = { hips: .95, spine: .94, chest: .94, neck: .62, clav: .94, arm: .91, fore: .90, thigh: .83, shin: .80, foot: 1 };
export const DIM = { upper: BASE.upper * LEN.arm, fore: BASE.fore * LEN.fore, thigh: BASE.thigh * LEN.thigh, shin: BASE.shin * LEN.shin, ankle: BASE.ankle };
DIM.hipY = DIM.ankle + DIM.shin + DIM.thigh + .05 * LEN.hips;
const PART = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: '', clavL: 'clav', armL: 'arm', foreL: 'fore', handL: '', clavR: 'clav', armR: 'arm', foreR: 'fore', handR: '', thighL: 'thigh', shinL: 'shin', footL: 'foot', thighR: 'thigh', shinR: 'shin', footR: 'foot' };
/** Per-bone [width, length, depth] for a build: bulk overall, then chest, waist, arms and legs on top of it. */
export function shapeOf({ bulk = 1.12, chest = 1, waist = 1, arms = 1, legs = 1 } = {}) {
  const w = { hips: [bulk * waist * .95, bulk * waist * .98], spine: [bulk * waist * 1.12, bulk * waist * 1.14], chest: [bulk * chest, bulk * chest * 1.10], neck: [bulk * 1.10, bulk * 1.06], clav: [bulk * chest, bulk * chest * 1.06], arm: [bulk * arms * 1.04, bulk * arms * 1.04], fore: [bulk * arms * 1.02, bulk * arms * 1.02], thigh: [bulk * legs * 1.06, bulk * legs * 1.04], shin: [bulk * legs * 1.04, bulk * legs * 1.02], foot: [1 + (bulk * legs - 1) * .7, 1 + (bulk * legs - 1) * .4] };
  return Object.fromEntries(BONES.map((n) => { const p = PART[n]; return [n, p ? [w[p][0], LEN[p], w[p][1]] : [1, 1, 1]]; }));
}
/** Pose hip heights are authored for the sculpted figure. Bring them down to these legs, and lifts down to these shoulders. */
export const hipHeight = (y) => (y < .13 ? y : y < BASE.hipY ? .13 + (y - .13) * (DIM.hipY - .13) / (BASE.hipY - .13) : DIM.hipY + (y - BASE.hipY) * .93);
const D2R = Math.PI / 180;

/** Neutral stance: every bone axis-aligned, arms at sides, facing +Z. Left is +X. */
export function buildSkeleton(shoulder = 1, shape = null) {
  const off = {
    hips: [0, BASE.hipY, 0], spine: [0, 0.11, 0], chest: [0, 0.18, 0], neck: [0, 0.27, -0.012], head: [0, 0.085, 0.018],
    clavL: [0.05, 0.215, 0], armL: [0.165 * shoulder, -0.012, 0], foreL: [0, -BASE.upper, 0], handL: [0, -BASE.fore, 0],
    clavR: [-0.05, 0.215, 0], armR: [-0.165 * shoulder, -0.012, 0], foreR: [0, -BASE.upper, 0], handR: [0, -BASE.fore, 0],
    thighL: [0.1, -0.05, 0], shinL: [0, -BASE.thigh, 0], footL: [0, -BASE.shin, 0], thighR: [-0.1, -0.05, 0], shinR: [0, -BASE.thigh, 0], footR: [0, -BASE.shin, 0],
  };
  if (shape) { for (const n in PARENT) off[n] = off[n].map((v, i) => v * shape[PARENT[n]][i]); off.hips[1] = DIM.hipY; }
  const bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(off[n]); return b; });
  for (const n in PARENT) bones[B[PARENT[n]]].add(bones[B[n]]);
  return bones;
}
export const BIND = { arm: 45 * D2R, thigh: 7 * D2R };
export function setBind(bones) {
  for (const b of bones) b.quaternion.identity();
  bones[B.armL].rotation.set(0, 0, BIND.arm); bones[B.armR].rotation.set(0, 0, -BIND.arm);
  bones[B.thighL].rotation.set(0, 0, BIND.thigh); bones[B.thighR].rotation.set(0, 0, -BIND.thigh);
}

/** Re-proportion a sculpted body: every vertex follows its bones as they are shortened and thickened. Keeps the sculpt position in `rest` for the paint. */
export function reshape(geo, shoulder, shape) {
  const bind = (sh) => { const b = buildSkeleton(shoulder, sh), o = new THREE.Object3D(); o.add(b[0]); setBind(b); o.updateMatrixWorld(true); return b.map((x) => x.matrixWorld); };
  const from = bind(null), to = bind(shape), M = [], N = [], q = new THREE.Quaternion(), qi = new THREE.Quaternion(), S = new THREE.Vector3(), r = new THREE.Matrix4();
  BONES.forEach((n, i) => {
    S.fromArray(shape[n]); M.push(new THREE.Matrix4().multiplyMatrices(to[i], new THREE.Matrix4().makeScale(S.x, S.y, S.z)).multiply(from[i].clone().invert()).elements);
    q.setFromRotationMatrix(from[i]); qi.copy(q).invert(); r.makeRotationFromQuaternion(q).multiply(new THREE.Matrix4().makeScale(1 / S.x, 1 / S.y, 1 / S.z)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(qi)); N.push(r.elements.slice());
  });
  const P = geo.attributes.position.array, Q = geo.attributes.normal.array, I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, n = P.length / 3; geo.setAttribute('rest', new THREE.BufferAttribute(P.slice(), 3));
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = Q[v * 3], b = Q[v * 3 + 1], c = Q[v * 3 + 2]; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) { const w = W[v * 4 + k]; if (!w) continue; const m = M[I[v * 4 + k]], t = N[I[v * 4 + k]]; px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); nx += w * (t[0] * a + t[4] * b + t[8] * c); ny += w * (t[1] * a + t[5] * b + t[9] * c); nz += w * (t[2] * a + t[6] * b + t[10] * c); }
    const l = Math.hypot(nx, ny, nz) || 1; P[v * 3] = px; P[v * 3 + 1] = py; P[v * 3 + 2] = pz; Q[v * 3] = nx / l; Q[v * 3 + 1] = ny / l; Q[v * 3 + 2] = nz / l;
  }
  return geo;
}
