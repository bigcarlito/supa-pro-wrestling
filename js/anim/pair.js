// Plays a two-man clip on a pair of Rigs, including grips between them.
import * as THREE from 'three';
import { B } from '../model/skeleton.js';
const v = new THREE.Vector3();
/** Pose both rigs at time t. `anchor` = {x,z,yaw,y}. */
export function posePair(clip, t, A, V, anchor, dt) {
  const sa = A.w.scale, sv = V.w.scale, k = sa / sv;
  for (const [rig, c, isV] of [[A, clip.a, 0], [V, clip.v, 1]]) {
    rig.w.root.position.set(anchor.x, anchor.y, anchor.z); rig.w.root.rotation.y = anchor.yaw; rig.feetMode = c.feet; c.sample(t, rig.ch);
    if (isV) { const air = Math.min(1, Math.max(0, (rig.ch[1] - .30) / .5)) * (1 - Math.max(rig.ch[39], rig.ch[45])); rig.kx = k; rig.ky = 1 + (k - 1) * air; } else rig.kx = rig.ky = 1;
    if (clip.spin && isV && t > clip.spin.t0 && t < clip.spin.t1) { const u = (t - clip.spin.t0) / (clip.spin.t1 - clip.spin.t0), a = u * Math.PI * 6; rig.ch[0] = Math.sin(a) * -clip.spin.r - Math.cos(a) * .08; rig.ch[2] = Math.cos(a) * -clip.spin.r + Math.sin(a) * .08; }
    rig.apply(dt);
    for (const h of ['L', 'R']) rig.w.setHand(h, c.prop('h' + h, t, 'open')); rig.w.setFace(c.prop('face', t, 0));
  }
  for (const g of clip.grips || []) {
    if (t < g.t0 - .12 || t > g.t1 + .14) continue; const w = Math.min(1, (t - g.t0 + .12) / .12, (g.t1 + .14 - t) / .14);
    const me = g.who === 'v' ? V : A, ot = g.who === 'v' ? A : V;
    v.set(...g.off).applyMatrix4(ot.w.bones[B[g.bone]].matrixWorld); me.reach(g.h, v.clone(), w);
  }
  A.ground(anchor.y); V.ground(anchor.y);
}
