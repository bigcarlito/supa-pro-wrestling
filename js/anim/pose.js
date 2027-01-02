// Pose = 47 scalar channels. Clips interpolate channels with monotone cubics so motion
// flows through keys, then poses are applied to bones with foot/hand IK on top.
import * as THREE from 'three';
import { B, BONES, hipHeight } from '../model/skeleton.js';

export const NCH = 47;
const MAP = { p: 0, r: 3, sp: 6, ch: 9, hd: 12, aL: 15, eL: 18, wL: 19, aR: 20, eR: 23, wR: 24, lL: 25, kL: 28, nL: 29, lR: 30, kR: 33, nR: 34, fL: 35, iL: 39, qL: 40, fR: 41, iR: 45, qR: 46 };
const NEUTRAL = new Float32Array(NCH); NEUTRAL[1] = .98; NEUTRAL[39] = NEUTRAL[45] = 1;
NEUTRAL.set([.13, .08, 0, 8], 35); NEUTRAL.set([-.13, .08, 0, 8], 41);
export function toChannels(obj, base = NEUTRAL) {
  const o = Float32Array.from(base);
  for (const k in obj) { const i = MAP[k]; if (i === undefined) continue; const v = obj[k]; if (typeof v === 'number') o[i] = v; else for (let j = 0; j < v.length; j++) if (v[j] !== null) o[i + j] = v[j]; }
  return o;
}
/** Swap left and right. */
export function mirrorPose(o) {
  const m = { ...o }, sw = (a, b) => { const t = m[a]; if (m[b] === undefined) delete m[a]; else m[a] = m[b]; if (t === undefined) delete m[b]; else m[b] = t; };
  for (const [a, b] of [['aL', 'aR'], ['eL', 'eR'], ['wL', 'wR'], ['lL', 'lR'], ['kL', 'kR'], ['nL', 'nR'], ['fL', 'fR'], ['iL', 'iR'], ['qL', 'qR'], ['hL', 'hR']]) sw(a, b);
  for (const f of ['fL', 'fR']) if (m[f]) m[f] = [m[f][0] === null ? null : -m[f][0], ...m[f].slice(1)];
  if (m.p) m.p = [-m.p[0], m.p[1], m.p[2]]; for (const k of ['r', 'sp', 'ch', 'hd']) if (m[k]) m[k] = [m[k][0], -(m[k][1] || 0), -(m[k][2] || 0)];
  return m;
}

export class Clip {
  /** keys: [time, pose, flags?]; flags: hit (slam into this key), hold (seconds), lin */
  constructor(keys, { feet = 'anchor', loop = false } = {}) {
    const ks = []; for (const [t, pose, fl = {}] of keys) { ks.push({ t, c: toChannels(pose), pose, fl }); if (fl.hold) ks.push({ t: t + fl.hold, c: toChannels(pose), pose, fl: {} }); }
    this.keys = ks; this.dur = ks[ks.length - 1].t; this.feet = feet; this.loop = loop;
    const n = ks.length; this.T = ks.map((k) => k.t);
    this.mi = ks.map(() => new Float32Array(NCH)); this.mo = ks.map(() => new Float32Array(NCH));
    for (let c = 0; c < NCH; c++) {
      const d = []; for (let i = 0; i < n - 1; i++) d.push((ks[i + 1].c[c] - ks[i].c[c]) / Math.max(1e-4, ks[i + 1].t - ks[i].t));
      for (let i = 0; i < n; i++) {
        let m = 0; const a = d[i - 1], b = d[i];
        if (i > 0 && i < n - 1 && a * b > 0) { const h0 = ks[i].t - ks[i - 1].t, h1 = ks[i + 1].t - ks[i].t, w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m = (w1 + w2) / (w1 / a + w2 / b); }
        let mi = m, mo = m;
        if (ks[i].fl.hit && i > 0) { mi = a * 2.1; mo = 0; }
        if (ks[i].fl.lin) { mi = a ?? b; mo = b ?? a; }
        this.mi[i][c] = mi; this.mo[i][c] = mo;
      }
    }
  }
  sample(t, out) { out.motion = null;
    const { T, keys } = this, n = T.length; if (this.loop) t = ((t % this.dur) + this.dur) % this.dur;
    if (t <= T[0]) { out.set(keys[0].c); return 0; } if (t >= T[n - 1]) { out.set(keys[n - 1].c); return n - 1; }
    let i = 0; while (t >= T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u, a = keys[i].c, b = keys[i + 1].c, m0 = this.mo[i], m1 = this.mi[i + 1];
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    for (let c = 0; c < NCH; c++) out[c] = h00 * a[c] + h10 * h * m0[c] + h01 * b[c] + h11 * h * m1[c];
    return i;
  }
  /** Last explicitly-set discrete property (hand shape, face) at or before t. */
  prop(name, t, def) { let v = def; for (const k of this.keys) { if (k.t > t + 1e-4) break; if (k.pose[name] !== undefined) v = k.pose[name]; } return v; }
}

const D = Math.PI / 180;
const _x = new THREE.Vector3(1, 0, 0), _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), qW = new THREE.Quaternion();
const vA = new THREE.Vector3(), vT = new THREE.Vector3(), vD = new THREE.Vector3(), vP = new THREE.Vector3(), vM = new THREE.Vector3(), vN = new THREE.Vector3(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vS = new THREE.Vector3();
const mR = new THREE.Matrix4();
const eul = (q, a, b, c) => q.setFromAxisAngle(_y, b * D).multiply(q3.setFromAxisAngle(_x, a * D)).multiply(q3.setFromAxisAngle(_z, c * D));
const limb = (q, f, o, t, s) => q.setFromAxisAngle(_x, -f * D).multiply(q3.setFromAxisAngle(_z, s * o * D)).multiply(q3.setFromAxisAngle(_y, -s * t * D));

function basis(q, dir, fwd) { // -Y along dir, +Z toward fwd
  vY.copy(dir).negate(); vN.copy(fwd).addScaledVector(vY, -fwd.dot(vY)).normalize(); vX.crossVectors(vY, vN); mR.makeBasis(vX, vY, vN); return q.setFromRotationMatrix(mR);
}
/** Two-bone IK in world space. `sign` +1 bends toward the pole (knee), -1 away from it (elbow). */
export function twoBone(bones, iA, iB, l1, l2, target, pole, weight, sign) {
  const A = bones[iA], Bn = bones[iB]; vA.setFromMatrixPosition(A.matrixWorld);
  vD.subVectors(target, vA); let d = vD.length(); if (d < 1e-4) return; vD.divideScalar(d); const max = (l1 + l2) * .9995; d = Math.min(Math.max(d, Math.abs(l1 - l2) + .01), max);
  vP.copy(pole).addScaledVector(vD, -pole.dot(vD)); if (vP.lengthSq() < 1e-6) vP.set(0, 0, 1).addScaledVector(vD, -vD.z); vP.normalize();
  const ca = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sa = Math.sqrt(1 - ca * ca);
  const d1 = vM.copy(vD).multiplyScalar(ca).addScaledVector(vP, sa).clone();
  const mid = d1.clone().multiplyScalar(l1).add(vA), tgt = vA.clone().addScaledVector(vD, d), d2 = tgt.sub(mid).normalize(), fw = vP.clone().multiplyScalar(sign);
  A.parent.getWorldQuaternion(q2); basis(qW, d1, fw); const wa = qW.clone(); q1.copy(q2).invert().multiply(wa);
  if (weight >= .999) A.quaternion.copy(q1); else A.quaternion.slerp(q1, weight);
  basis(qW, d2, fw); q1.copy(wa).invert().multiply(qW);
  if (weight >= .999) Bn.quaternion.copy(q1); else Bn.quaternion.slerp(q1, weight);
  A.updateWorldMatrix(false, true);
}

/** Drives one Wrestler from channel poses, with crossfades, springs and floor contact. */
export class Rig {
  constructor(w) {
    this.w = w; this.b = w.bones; this.ch = new Float32Array(NCH); this.from = BONES.map(() => new THREE.Quaternion()); this.fromHip = new THREE.Vector3(); this.fromRoot = new THREE.Vector3(); this.fromYaw = 0;
    this.blend = 1; this.blendT = 0; this.blendDur = 0; this.feetMode = 'anchor'; this.kx = 1; this.ky = 1; this.floor = 0;
    this.flinch = [0, 0, 0]; this.flinchV = [0, 0, 0]; this.wob = 0; this.time = Math.random() * 10; this.flail = 0; this.headLook = null; this.look = new THREE.Vector2();
  }
  /** Begin a crossfade from whatever is on screen now. */
  fade(dur) { this.w.root.updateMatrixWorld(true); this.b.forEach((b, i) => this.from[i].copy(b.quaternion)); this.fromHip.setFromMatrixPosition(this.b[0].matrixWorld); this.b[0].getWorldQuaternion(this.from[0]); this.blendT = 0; this.blendDur = dur; }
  /** Let a crossfade travel with a moving body, so a run never drags at the start. */
  carry(x, z) { this.fromHip.x += x; this.fromHip.z += z; }
  hit(pitch, yaw, roll) { this.flinchV[0] += pitch * 14; this.flinchV[1] += yaw * 14; this.flinchV[2] += roll * 14; }
  apply(dt) {
    const { w, b, ch: c } = this, s = w.scale; this.time += dt;
    for (let i = 0; i < 3; i++) { this.flinchV[i] += (-this.flinch[i] * 190 - this.flinchV[i] * 15) * dt; this.flinch[i] += this.flinchV[i] * dt; }
    const F = this.flinch, t = this.time, fl = this.flail, n = (k, a) => fl ? Math.sin(t * (11 + k * 1.7) + k * 2.1) * a * fl : 0, br = Math.sin(t * 2.2) * 1.2 * (1 - fl);
    const hips = b[0]; if (c.motion) return this.recorded(dt, br);
    hips.position.set(c[0] * this.kx, hipHeight(c[1], w.shape.dim) * this.ky, c[2] * this.kx); eul(hips.quaternion, c[3], c[4], c[5]);
    eul(b[B.spine].quaternion, c[6] + F[0] * .4 + br * .4, c[7] + F[1] * .4, c[8] + F[2] * .4 + n(5, 6));
    eul(b[B.chest].quaternion, c[9] + F[0] * .6 - br, c[10] + F[1] * .6, c[11] + F[2] * .6);
    const lk = this.look; if (this.headLook) { lk.x += (this.headLook.x - lk.x) * Math.min(1, dt * 8); lk.y += (this.headLook.y - lk.y) * Math.min(1, dt * 8); } else lk.multiplyScalar(Math.max(0, 1 - dt * 8));
    const hx = c[12] + F[0] * 1.1 + lk.x + n(3, 8), hy = c[13] + F[1] * 1.5 + lk.y, hz = c[14] + F[2] * 1.4 + n(2, 6);
    eul(b[B.neck].quaternion, hx * .4, hy * .4, hz * .4); eul(b[B.head].quaternion, hx * .6, hy * .6, hz * .6);
    for (const [cl, ar, fo, ha, i, sg] of [[5, 6, 7, 8, 15, 1], [9, 10, 11, 12, 20, -1]]) {
      const f = c[i] + n(i, 16), o = c[i + 1] + n(i + 1, 16), raise = Math.max(0, Math.max(o, Math.abs(f) * Math.min(1, Math.abs(f) / 120)) - 40) * .22;
      eul(b[cl].quaternion, 0, sg * Math.max(-12, Math.min(16, -(f - 30) * .13)), sg * Math.min(32, raise));
      limb(b[ar].quaternion, f, o, c[i + 2], sg); b[ar].quaternion.premultiply(q1.copy(b[cl].quaternion).invert()); b[fo].quaternion.setFromAxisAngle(_x, -Math.max(2, c[i + 3] + n(i + 2, 14)) * D); b[ha].quaternion.setFromAxisAngle(_z, -sg * c[i + 4] * D);
    }
    for (const [th, sh, ft, i, sg] of [[13, 14, 15, 25, 1], [16, 17, 18, 30, -1]]) { limb(b[th].quaternion, c[i] + n(i, 9), c[i + 1], -c[i + 2], sg); b[sh].quaternion.setFromAxisAngle(_x, Math.max(1, c[i + 3] + n(i + 1, 12)) * D); b[ft].quaternion.setFromAxisAngle(_x, c[i + 4] * D); }
    w.root.updateMatrixWorld(true);
    // foot IK
    for (const [th, sh, ft, i, sg] of [[13, 14, 15, 35, 1], [16, 17, 18, 41, -1]]) {
      const wgt = c[i + 4]; if (wgt < .01) continue; let x = c[i], y = c[i + 1], z = c[i + 2], yaw = c[i + 3] * sg;
      if (this.feetMode === 'root') { const a = c[4] * D, X = x * Math.cos(a) + z * Math.sin(a), Z = -x * Math.sin(a) + z * Math.cos(a); x = X + c[0] * this.kx; z = Z + c[2] * this.kx; yaw += c[4]; } else { x *= this.kx; z *= this.kx; }
      vT.set(x, y, z).applyMatrix4(w.rig.matrixWorld); w.rig.getWorldQuaternion(qW);
      const target = vT.clone(), footQ = qW.clone().multiply(q1.setFromAxisAngle(_y, yaw * D)); const pole = vS.set(sg * .12, .0, 1).applyQuaternion(footQ).clone(); footQ.multiply(q1.setFromAxisAngle(_x, c[i + 5] * D));
      twoBone(b, th, sh, this.w.shape.dim.thigh * s, this.w.shape.dim.shin * s, target, pole, wgt, 1);
      b[sh].getWorldQuaternion(q2); q1.copy(q2).invert().multiply(footQ); b[ft].quaternion.slerp(q1, wgt); b[ft].updateMatrixWorld(true);
    }
    this.cross(dt);
  }
  /** A recorded motion, with breath, flinches and the head's own look on top, standing at the right height for these legs. */
  recorded(dt, br) {
    const { w, b, ch: c, flinch: F } = this, dim = w.shape.dim, leg = dim.thigh + dim.shin, s = w.scale, high = c.motion.pose(c.mt, b, leg);
    b[B.spine].quaternion.multiply(eul(q1, F[0] * .4 + br * .4, F[1] * .4, F[2] * .4)); b[B.chest].quaternion.multiply(eul(q1, F[0] * .6 - br, F[1] * .6, F[2] * .6)); b[B.head].quaternion.multiply(eul(q1, F[0] * 1.1, F[1] * 1.5, F[2] * 1.4));
    b[0].position.y = dim.hipY; w.root.updateMatrixWorld(true); let low = 9;
    const y0 = w.root.matrixWorld.elements[13];
    for (const i of [B.footL, B.footR]) { const e = b[i].matrixWorld.elements; for (const z of [-.05, .15]) low = Math.min(low, e[13] + (-dim.ankle * e[5] + z * e[9]) - y0); }
    b[0].position.y += high * leg - low / s; w.root.updateMatrixWorld(true); this.cross(dt);
  }
  /** Blend from the pose that was on screen when this clip began. */
  cross(dt) {
    const { w, b } = this, hips = b[0];
    if (this.blendT < this.blendDur) {
      this.blendT += dt; let u = Math.min(1, this.blendT / this.blendDur); u = u * u * (3 - 2 * u);
      for (let i = 1; i < b.length; i++) b[i].quaternion.copy(q1.copy(this.from[i]).slerp(b[i].quaternion, u));
      const wp = vA.setFromMatrixPosition(hips.matrixWorld).clone(); hips.getWorldQuaternion(q2); q1.copy(this.from[0]).slerp(q2, u); w.rig.getWorldQuaternion(q3); hips.quaternion.copy(q3.invert().multiply(q1));
      wp.lerp(this.fromHip, 1 - u); hips.position.copy(w.rig.worldToLocal(wp)); w.root.updateMatrixWorld(true);
    }
  }
  /** Pull a hand to a world point. */
  reach(n, target, weight, pole) {
    const L = n === 'L', s = this.w.scale, chQ = this.b[B.chest].getWorldQuaternion(q2);
    const pl = pole ? pole.clone() : new THREE.Vector3(L ? .55 : -.55, -.7, -.45).applyQuaternion(chQ);
    twoBone(this.b, L ? 6 : 10, L ? 7 : 11, this.w.shape.dim.upper * s, (this.w.shape.dim.fore + .05) * s, target, pl, weight, -1);
  }
  /** Keep hands, feet, head and knees above the canvas. */
  ground(floorY) {
    const b = this.b, w = this.w, s = w.scale; let push = 0;
    for (const [i, r] of [[0, .10 * this.w.shape.hips[2]], [2, .10 * this.w.shape.chest[2]], [4, .07], [14, .05 * this.w.shape.shinL[2]], [17, .05 * this.w.shape.shinL[2]]]) { const y = b[i].matrixWorld.elements[13]; push = Math.max(push, floorY + r * s - y); }
    if (w.front > .16) { const e = b[1].matrixWorld.elements, face = Math.max(0, -e[9] / s); if (face > .2) push = Math.max(push, floorY + w.front * .66 * face * s - e[13]); } // on top of a big belly
    if (push > .001) { b[0].position.y += push / s; this.w.root.updateMatrixWorld(true); }
    for (const [n, i] of [['L', 8], ['R', 12]]) { const e = b[i].matrixWorld.elements; const tipY = e[13] - e[5] * .10; const low = Math.min(e[13], tipY); if (low < floorY + .035 * s) { vT.set(e[12], e[13] + (floorY + .035 * s - low), e[14]); this.reach(n, vT.clone(), 1, new THREE.Vector3(0, .8, 0).add(new THREE.Vector3(n === 'L' ? .4 : -.4, 0, -.2).applyQuaternion(b[2].getWorldQuaternion(q2)))); } }
    for (const [th, sh, ft, sg] of [[13, 14, 15, 1], [16, 17, 18, -1]]) { const e = b[ft].matrixWorld.elements; const toe = e[13] - e[5] * .07 * s + Math.min(0, e[9]) * .15 * s, low = Math.min(e[13] - .05 * s, toe); if (low < floorY - .004) { vT.set(e[12], e[13] + (floorY - low), e[14]); const pole = new THREE.Vector3(sg * .1, 0, 1).applyQuaternion(b[th].getWorldQuaternion(q2)); b[ft].getWorldQuaternion(q3); const keep = q3.clone(); twoBone(b, th, sh, this.w.shape.dim.thigh * s, this.w.shape.dim.shin * s, vT.clone(), pole, 1, 1); b[sh].getWorldQuaternion(q2); b[ft].quaternion.copy(q2.invert().multiply(keep)); b[ft].updateMatrixWorld(true); } }
  }
}
