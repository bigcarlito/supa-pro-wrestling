// Soft flesh. Each part is an extra bone that hangs off the body on a spring, so the skin, and anything worn on it, wobbles by itself.
import * as THREE from 'three';
import { BONES, B, JointSkeleton, buildSkeleton, setBind } from '../model/skeleton.js';
import { clamp, step } from './mesh.js';

const hill = (v) => step(1, 0, v), side = (s) => (x) => step(-.05, .25, x * s);
/** at: middle of the part on the plain body, in decimetres. root: where it hangs from. on: how firmly each bit of skin goes with it. hz and damp: the spring. gain: how loose it is for a build. */
export const PARTS = {
  gut: { at: [0, 9.9, 1.2], root: [0, 10.0, -.4], of: { hips: .35, spine: .45, chest: .2 }, hz: 2.5, damp: .11, max: .12, on: (x, y, z) => .72 * hill(Math.hypot(x / 1.75, (y - 9.85) / 2.1)) * step(-.5, .7, z), gain: (m, f) => f ** 1.2 },
  low: { at: [0, 8.9, 1.2], root: [0, 9.6, -.3], of: { hips: .6, spine: .4 }, hz: 3.3, damp: .09, max: .10, on: (x, y, z) => .55 * hill(Math.hypot(x / 1.5, (y - 8.85) / 1.05)) * step(-.2, .7, z), gain: (m, f) => f ** 1.3 },
  pecL: { at: [.68, 11.7, 1.0], root: [.6, 12.0, .1], of: { chest: 1 }, hz: 4.2, damp: .14, max: .045, on: (x, y, z) => .6 * hill(Math.hypot((x - .68) / .95, (y - 11.65) / .85)) * step(.2, .8, z), gain: (m, f) => .8 * f + .18 * m },
  seatL: { at: [.62, 8.1, -.7], root: [.5, 8.5, .1], of: { hips: .8, thighL: .2 }, hz: 3.8, damp: .14, max: .035, on: (x, y, z) => .5 * hill(Math.hypot((x - .6) / .9, (y - 8.15) / .95)) * step(.1, -.5, z), gain: (m, f) => .7 * f + .12 * m },
};
for (const k of ['pec', 'seat']) { const p = PARTS[k + 'L']; PARTS[k + 'R'] = { ...p, at: [-p.at[0], p.at[1], p.at[2]], root: [-p.root[0], p.root[1], p.root[2]], of: Object.fromEntries(Object.entries(p.of).map(([b, w]) => [b.replace(/L$/, 'R'), w])), on: (x, y, z) => p.on(-x, y, z) }; }
for (const k of ['pecL', 'pecR', 'seatL', 'seatR']) { const on = PARTS[k].on, f = side(k.endsWith('L') ? 1 : -1); PARTS[k].on = (x, y, z) => on(x, y, z) * f(x); }
const KEYS = Object.keys(PARTS), TRUNK = new Set(['hips', 'spine', 'chest', 'clavL', 'clavR', 'thighL', 'thighR'].map((n) => B[n]));

/** Hand some of the trunk's skin over to the soft parts. */
export function soften(human) {
  const b = buildSkeleton(1); setBind(b); b[0].updateMatrixWorld(true); const first = new JointSkeleton(b).bones.length, { si, sw, rest, n } = human;
  for (let v = 0; v < n; v++) {
    const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2]; if (y < 7 || y > 13) continue; let trunk = 0; for (let k = 0; k < 4; k++) if (TRUNK.has(human.bone[v * 4 + k])) trunk += human.weight[v * 4 + k]; if (trunk < .05) continue;
    const add = KEYS.map((k, i) => [first + i, PARTS[k].on(x, y, z) * trunk]).filter((q) => q[1] > .004), all = add.reduce((s, q) => s + q[1], 0); if (!all) continue; const cap = Math.min(1, .88 / all), left = 1 - all * cap;
    const w = [0, 1, 2, 3].map((k) => [si[v * 4 + k], sw[v * 4 + k] * left]).concat(add.map(([i, q]) => [i, q * cap])).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = w.reduce((s, q) => s + q[1], 0); w.forEach(([i, q], k) => { si[v * 4 + k] = i; sw[v * 4 + k] = q / sum; });
  }
}

const M = new THREE.Matrix4(), A = new THREE.Vector3(), R = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
export class Jiggle {
  constructor() { this.parts = KEYS.map((k) => ({ ...PARTS[k], key: k, home: new THREE.Vector3(), pivot: new THREE.Vector3(), off: new THREE.Vector3(), vel: new THREE.Vector3(), was: null, loose: 0 })); this.fresh(); }
  /** New bones, for a skeleton about to be bound. Their bind pose is the world itself. */
  fresh() { this.bones = this.parts.map((p) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; b.name = p.key; return b; }); return this; }
  /** A new build. `put` takes a spot on the plain body to where it is on this one, in the bind pose. */
  fit(put, m, f) { for (const p of this.parts) { put(p.at, p.home); put(p.root, p.pivot); p.loose = clamp(p.gain(m, f), 0, 1.2); p.was = null; p.off.set(0, 0, 0); p.vel.set(0, 0, 0); } }
  /** Where the body alone would carry a part: the middle way between the bones it hangs on. */
  carry(skel, p, at, rot) { at.set(0, 0, 0); let sum = 0; for (const n in p.of) { const i = B[n], w = p.of[n]; M.multiplyMatrices(skel.bones[i].matrixWorld, skel.boneInverses[i]); at.addScaledVector(A.copy(p.home).applyMatrix4(M), w); M.decompose(A, Q, S); sum += w; if (rot) { if (sum === w) rot.copy(Q); else rot.slerp(Q, w / sum); } } return at; }
  /** Swing the springs. Call once a frame, after the body has been posed. */
  step(skel, dt) {
    if (!(dt > 0)) return; for (const p of this.parts) {
      this.carry(skel, p, T); if (!p.was) { p.was = T.clone(); p.speed = new THREE.Vector3(); continue; } const v = D.subVectors(T, p.was).divideScalar(dt); if (v.length() > 14) { p.was.copy(T); continue; } // a jump to somewhere else, not a move
      // in the body's own frame the flesh is thrown the opposite way to every change of speed
      const kick = E.subVectors(v, p.speed); p.vel.addScaledVector(kick, -.48); p.speed.copy(v); p.was.copy(T); const w = p.hz * 6.283, n = Math.ceil(dt * 120), h = dt / n; for (let i = 0; i < n; i++) { p.vel.addScaledVector(p.off, -w * w * h).multiplyScalar(Math.exp(-2 * p.damp * w * h)); p.off.addScaledVector(p.vel, h); } const l = p.off.length(); if (l > .3) { p.off.multiplyScalar(.3 / l); p.vel.multiplyScalar(.5); }
    }
  }
  /** The part a line of sight touches first, within reach of its middle. */
  nearest(ray, reach) { let best = null, far = 1e9; for (const p of this.parts) if (p.was && ray.distanceToPoint(p.was) < reach) { const d = ray.distanceToPoint(p.was) + ray.origin.distanceTo(p.was) * .6; if (d < far) { far = d; best = p; } } return best; }
  /** Put the bones where the springs are. The skeleton calls this whenever it is drawn. */
  place(skel) {
    this.parts.forEach((p, i) => {
      this.carry(skel, p, T, Q2); const l = p.off.length(), lim = p.max * p.loose; D.copy(p.off).multiplyScalar(l > 1e-6 ? Math.tanh(l * p.loose / (lim || 1)) * lim / l : 0);
      // it swings round its root, and stretches or squashes along the way
      R.subVectors(p.home, p.pivot).applyQuaternion(Q2); const arm = R.length() || 1, root = A.subVectors(T, R), to = E.addVectors(R, D), k = clamp(to.length() / arm, .75, 1.3); Q.setFromUnitVectors(R.divideScalar(arm), to.normalize()); Q.multiply(Q2); S.setScalar(1 + (k - 1) * .5);
      this.bones[i].matrixWorld.compose(root, Q, S).multiply(M.makeTranslation(-p.pivot.x, -p.pivot.y, -p.pivot.z));
    });
  }
}
