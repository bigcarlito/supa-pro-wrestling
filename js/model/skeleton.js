import * as THREE from 'three';
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
/** Proportions the body is sculpted and painted in. */
export const BASE = { hipY: 0.98, upper: 0.29, fore: 0.26, thigh: 0.43, shin: 0.42, ankle: 0.08 };
/** How much each part is shortened to turn that figure into a stocky wrestler. Shared by all, so every hold still lines up. */
const LEN = { hips: .94, spine: .92, chest: .94, neck: .58, clav: .94, arm: .89, fore: .88, thigh: .79, shin: .77, foot: 1 };
const dims = (L) => { const d = { upper: BASE.upper * L.arm, fore: BASE.fore * L.fore, thigh: BASE.thigh * L.thigh, shin: BASE.shin * L.shin, ankle: BASE.ankle }; d.hipY = d.ankle + d.shin + d.thigh + .05 * L.hips; return d; };
export const DIM = dims(LEN);
const PART = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: '', clavL: 'clav', armL: 'arm', foreL: 'fore', handL: '', clavR: 'clav', armR: 'arm', foreR: 'fore', handR: '', thighL: 'thigh', shinL: 'shin', footL: 'foot', thighR: 'thigh', shinR: 'shin', footR: 'foot' };
/** Per-bone [width, length, depth] for a build: bulk overall, then chest, waist, arms and legs on top of it. `len` replaces some of the lengths above, and the lengths that come of it are in `dim`. */
export function shapeOf({ bulk = 1.12, chest = 1, waist = 1, arms = 1, legs = 1, len = null } = {}) {
  const L = { ...LEN, ...len };
  const w = { hips: [bulk * waist * 1.0, bulk * waist * 1.04], spine: [bulk * waist * 1.20, bulk * waist * 1.24], chest: [bulk * chest * 1.05, bulk * chest * 1.18], neck: [bulk * 1.20, bulk * 1.14], clav: [bulk * chest * 1.05, bulk * chest * 1.13], arm: [bulk * arms * 1.14, bulk * arms * 1.14], fore: [bulk * arms * 1.10, bulk * arms * 1.10], thigh: [bulk * legs * 1.14, bulk * legs * 1.13], shin: [bulk * legs * 1.11, bulk * legs * 1.10], foot: [1 + (bulk * legs - 1) * .7, 1 + (bulk * legs - 1) * .4] };
  return { ...Object.fromEntries(BONES.map((n) => { const p = PART[n]; return [n, p ? [w[p][0], L[p], w[p][1]] : [1, 1, 1]]; })), dim: dims(L) };
}
/** Pose hip heights are authored for the sculpted figure. Bring them down to these legs, and lifts down to these shoulders. */
export const hipHeight = (y, DIM) => (y < .13 ? y : y < BASE.hipY ? .13 + (y - .13) * (DIM.hipY - .13) / (BASE.hipY - .13) : DIM.hipY + (y - BASE.hipY) * .93);
const D2R = Math.PI / 180;

/** Neutral stance: every bone axis-aligned, arms at sides, facing +Z. Left is +X. */
export function buildSkeleton(shoulder = 1, shape = null) {
  const off = {
    hips: [0, BASE.hipY, 0], spine: [0, 0.11, 0], chest: [0, 0.18, 0], neck: [0, 0.27, -0.012], head: [0, 0.085, 0.018],
    clavL: [0.05, 0.215, 0], armL: [0.165 * shoulder, -0.012, 0], foreL: [0, -BASE.upper, 0], handL: [0, -BASE.fore, 0],
    clavR: [-0.05, 0.215, 0], armR: [-0.165 * shoulder, -0.012, 0], foreR: [0, -BASE.upper, 0], handR: [0, -BASE.fore, 0],
    thighL: [0.1, -0.05, 0], shinL: [0, -BASE.thigh, 0], footL: [0, -BASE.shin, 0], thighR: [-0.1, -0.05, 0], shinR: [0, -BASE.thigh, 0], footR: [0, -BASE.shin, 0],
  };
  if (shape) { for (const n in PARENT) off[n] = off[n].map((v, i) => v * shape[PARENT[n]][i]); off.hips[1] = shape.dim.hipY; }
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

// ------------------------------------------------------------------ joints
// Averaging two bones that are far apart in angle pinches the skin flat. Every joint that bends far gets
// a halfway bone, and the skin around it hangs on that instead. [child, bones on the body side of the joint]
const JOINTS = [['armL', ['clavL', 'chest']], ['armR', ['clavR', 'chest']], ['foreL', ['armL']], ['foreR', ['armR']], ['thighL', ['hips', 'spine']], ['thighR', ['hips', 'spine']], ['shinL', ['thighL']], ['shinR', ['thighR']]];
// Raising an arm forwards also rolls it half a turn. These share that roll out along the upper arm, from none at the shoulder.
const TWIST = ['armL', 'armR'], STEPS = 3;
/** Spread each bone's hold on the skin over its neighbours, so a joint bends over a hand's width instead of a crease. */
function spread(I, W, tri, rounds) {
  const n = I.length / 4, N = BONES.length; let a = new Float32Array(n * N), b = new Float32Array(n * N); const deg = new Uint16Array(n); for (let v = 0; v < n * 4; v++) a[(v >> 2) * N + I[v]] += W[v];
  for (let i = 0; i < tri.length; i++) deg[tri[i]] += 2;
  for (let r = 0; r < rounds; r++) {
    b.fill(0); for (let i = 0; i < tri.length; i += 3) for (let e = 0; e < 3; e++) { const p = tri[i + e] * N, q = tri[i + (e + 1) % 3] * N; for (let k = 0; k < N; k++) { b[p + k] += a[q + k]; b[q + k] += a[p + k]; } }
    for (let v = 0; v < n; v++) for (let k = 0, o = v * N, d = .6 / (deg[v] || 1); k < N; k++) b[o + k] = a[o + k] * .4 + b[o + k] * d; [a, b] = [b, a];
  }
  return a;
}
/** Hand the blended skin at each joint to its halfway bone. Runs last, once the mesh is in its final proportions. */
export function softenJoints(geo, shoulder, shape, rounds = 10) {
  const I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, N = BONES.length, J = JOINTS.length, w = new Float32Array(N + J + TWIST.length * STEPS), P = geo.attributes.position.array, S = spread(I, W, geo.index.array, rounds), js = JOINTS.map(([c, ps]) => [B[c], ps.map((p) => B[p])]);
  const rest = buildSkeleton(shoulder, shape), top = new THREE.Object3D(); top.add(rest[0]); setBind(rest); top.updateMatrixWorld(true); const inv = TWIST.map((n) => rest[B[n]].matrixWorld.clone().invert().elements);
  for (let v = 0; v < I.length; v += 4) {
    w.fill(0); for (let k = 0; k < N; k++) w[k] = S[v / 4 * N + k];
    js.forEach(([c, ps], j) => { let p = 0; for (const b of ps) p += w[b]; const sum = p + w[c]; if (p < .004 || w[c] < .004) return; const t = w[c] / sum, near = Math.max(0, 1 - 2 * t) * sum / p; w[N + j] = (1 - Math.abs(2 * t - 1)) * sum; w[c] = Math.max(0, 2 * t - 1) * sum; for (const b of ps) w[b] *= near; });
    TWIST.forEach((n, i) => { const a = w[B[n]]; if (a < .004) return; const q = v / 4 * 3, m = inv[i], y = m[1] * P[q] + m[5] * P[q + 1] + m[9] * P[q + 2] + m[13], u = Math.max(0, Math.min(1, (-y / shape.dim.upper - .12) / .78)) * STEPS, o = N + J + i * STEPS; w[B[n]] = 0; for (let k = 0; k <= STEPS; k++) w[k < STEPS ? o + k : B[n]] += a * Math.max(0, 1 - Math.abs(u - k)); });
    let sum = 0; for (let k = 0; k < 4; k++) { let b = 0; for (let i = 1; i < w.length; i++) if (w[i] > w[b]) b = i; I[v + k] = b; sum += W[v + k] = w[b]; w[b] = 0; } for (let k = 0; k < 4; k++) W[v + k] /= sum || 1;
  }
  return geo;
}
const jP = new THREE.Vector3(), jS = new THREE.Vector3(), jC = new THREE.Vector3(), dn = new THREE.Vector3(), dh = new THREE.Vector3(), jq = new THREE.Quaternion(), qh = new THREE.Quaternion(), qa = new THREE.Quaternion(), qr = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;
const extra = (name) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.name = name; return b; }, near = (a, c) => a - TAU * Math.round((a - c) / TAU);
/** One bending joint and the bones that share it out. `via` is a direction the limb swings through; only its opposite, which no limb can reach, is undefined. */
class Joint {
  constructor(bone, via, mid) {
    this.bone = bone; this.via = via && via.normalize(); this.mid = mid; this.half = [extra(bone.name + 'Half')];
    if (!via) return; if (TWIST.includes(bone.name)) for (let k = 0; k < STEPS; k++) this.half.push(extra(bone.name + 'Twist' + k));
    this.from = new THREE.Vector3(0, -1, 0).applyQuaternion(bone.quaternion); this.base = new THREE.Quaternion().setFromUnitVectors(this.from, this.via).multiply(bone.quaternion);
  }
  aim(d, out) { return out.setFromUnitVectors(this.via, d).multiply(this.base); }
  put(k, q) { this.half[k].matrixWorld.compose(jC, qh.copy(jq).multiply(q), jS); }
  update() {
    const { bone, half } = this, c = bone.quaternion; bone.parent.matrixWorld.decompose(jP, jq, jS); jC.setFromMatrixPosition(bone.matrixWorld);
    if (!this.via) return this.put(0, qa.setFromAxisAngle(X, near(2 * Math.atan2(c.x, c.w), this.mid) / 2)); // knees and elbows are hinges
    dn.set(0, -1, 0).applyQuaternion(c); qr.copy(this.aim(dn, qa)).invert().multiply(c);
    const x = near(2 * Math.atan2(qr.y, qr.w), this.mid) - this.mid, r = this.mid + x * (1 - (x / Math.PI) ** 6); // fades where left and right are equally far, so it never snaps
    for (let k = 1; k < half.length; k++) this.put(k, qr.setFromAxisAngle(Y, r * (k - 1) / STEPS).premultiply(qa));
    dh.copy(this.from).add(dn).addScaledVector(this.via, .8 * Math.max(0, -this.from.dot(dn))).normalize(); this.aim(dh, qa); if (half.length === 1) qa.multiply(qr.setFromAxisAngle(Y, r / 2)); this.put(0, qa);
  }
}
export class JointSkeleton extends THREE.Skeleton {
  /** `bones` must be in the bind pose with up-to-date world matrices. */
  constructor(bones, soft = null) {
    const js = JOINTS.map(([c]) => { const s = c.endsWith('L') ? 1 : -1; return new Joint(bones[B[c]], c.startsWith('arm') ? new THREE.Vector3(s * .75, .35, .55) : c.startsWith('thigh') ? new THREE.Vector3(s * .15, -.35, .92) : null, { arm: s * 1.3, fore: -1.4, shin: 1.4 }[c.slice(0, -1)] ?? 0); });
    for (const j of js) j.update(); super([...bones, ...js.map((j) => j.half[0]), ...TWIST.flatMap((n) => js.find((j) => j.bone.name === n).half.slice(1)), ...(soft ? soft.bones : [])]); this.joints = js; this.soft = soft;
  }
  update() { if (this.joints) for (const j of this.joints) j.update(); this.soft?.place(this); super.update(); }
}
