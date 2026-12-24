import * as THREE from 'three';
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
export const DIM = { hipY: 0.98, upper: 0.29, fore: 0.26, thigh: 0.43, shin: 0.42, ankle: 0.08 };
const D2R = Math.PI / 180;

/** Neutral stance: every bone axis-aligned, arms at sides, facing +Z. Left is +X. */
export function buildSkeleton(shoulder = 1) {
  const off = {
    hips: [0, DIM.hipY, 0], spine: [0, 0.11, 0], chest: [0, 0.18, 0], neck: [0, 0.27, -0.012], head: [0, 0.085, 0.018],
    clavL: [0.05, 0.215, 0], armL: [0.165 * shoulder, -0.012, 0], foreL: [0, -DIM.upper, 0], handL: [0, -DIM.fore, 0],
    clavR: [-0.05, 0.215, 0], armR: [-0.165 * shoulder, -0.012, 0], foreR: [0, -DIM.upper, 0], handR: [0, -DIM.fore, 0],
    thighL: [0.1, -0.05, 0], shinL: [0, -DIM.thigh, 0], footL: [0, -DIM.shin, 0], thighR: [-0.1, -0.05, 0], shinR: [0, -DIM.thigh, 0], footR: [0, -DIM.shin, 0],
  };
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
