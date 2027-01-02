// A rigged model from tools/import_model.py, refitted to the game's skeleton so every hold and strike still lines up.
import * as THREE from 'three';
import { BONES, B, buildSkeleton, setBind, softenJoints } from './skeleton.js';

const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const V = (a) => new THREE.Vector3(...a), files = new Map();
export const HAND_SHAPES = ['fistL', 'gripL', 'fistR', 'gripR'];

/** Fetch a model's files ahead of time. If anything is missing the wrestler keeps the sculpted body. */
export async function loadModel(name, dir = 'models/') {
  try {
    const tex = async (f, srgb) => { const t = await new THREE.TextureLoader().loadAsync(f); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const [data, map, normalMap] = await Promise.all([fetch(`${dir}${name}.json`).then((r) => { if (!r.ok) throw r.status; return r.json(); }), tex(`${dir}${name}.jpg`, true), tex(`${dir}${name}-n.jpg`, false)]);
    files.set(name, { data, map, normalMap });
  } catch (e) { console.warn('model', name, 'not loaded', e); }
}
export const hasModel = (name) => files.has(name);

/** Where each of the game's bones sits in the model, and the turn and stretch that takes the model there. */
export function fit(J, hands, shoulder, shape, head, girth = 0) {
  const DIM = shape.dim, bones = buildSkeleton(shoulder, shape), top = new THREE.Object3D(); top.add(bones[0]); setBind(bones); top.updateMatrixWorld(true);
  const at = (n) => new THREE.Vector3().setFromMatrixPosition(bones[B[n]].matrixWorld), j = (n) => V(J[n]);
  // one scale for girth, from the legs: the model's ankle joint may sit high, so slide it down the shin to the game's ankle height
  const k = girth || DIM.hipY / j('Hips').y, M = new Array(BONES.length), ty = (at('neck').y - at('hips').y) / (j('Neck').y - j('Hips').y);
  const put = (n, from, turn, sx, sy, sz) => { M[B[n]] = new THREE.Matrix4().makeTranslation(...at(n).toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn.to)).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn.from.clone().invert())).multiply(new THREE.Matrix4().makeTranslation(...from.clone().negate().toArray())); };
  const id = { to: new THREE.Quaternion(), from: new THREE.Quaternion() }, down = new THREE.Vector3(0, -1, 0), hy = at('hips').y, sy = j('Hips').y;
  /** A limb: down its own length in both skeletons. */
  const limb = (n, a, b, len) => { const d = b.clone().sub(a), q = bones[B[n]].getWorldQuaternion(new THREE.Quaternion()), dir = down.clone().applyQuaternion(q); put(n, a, { to: q, from: new THREE.Quaternion().setFromUnitVectors(dir, d.clone().normalize()).multiply(q) }, k, len / d.length(), k); };
  const zs = j('Hips').z; for (const n of ['hips', 'spine', 'chest']) put(n, new THREE.Vector3(0, sy + (at(n).y - hy) / ty, zs), id, k, ty, k);
  put('neck', j('Neck').setX(0), id, k, ty, k); put('head', j('Head').setX(0), id, k * head, k * head, k * head);
  for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) {
    const sh = j(S + 'Arm'), el = j(S + 'ForeArm'), wr = j(S + 'Hand'), th = j(S + 'UpLeg'), kn = j(S + 'Leg'), an = j(S + 'Foot');
    const cg = at('arm' + s), ck = new THREE.Vector3(Math.abs(cg.x / sh.x), ty, k); put('clav' + s, sh.clone().sub(cg.clone().sub(at('clav' + s)).divide(ck)), id, ck.x, ck.y, ck.z);
    limb('arm' + s, sh, el, DIM.upper); limb('fore' + s, el, wr, DIM.fore);
    // hand: fingers down, thumb side forward
    const [f, a] = hands[s].map(V), y = f.clone().negate(), x = new THREE.Vector3().crossVectors(y, a), from = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, a)); put('hand' + s, wr, { to: bones[B['hand' + s]].getWorldQuaternion(new THREE.Quaternion()), from }, k, k, k);
    const low = DIM.ankle / k, foot = an.y > low ? kn.clone().lerp(an, (kn.y - low) / (kn.y - an.y)) : an; limb('thigh' + s, th, kn, DIM.thigh); limb('shin' + s, kn, foot, DIM.shin);
    const q = bones[B['foot' + s]].getWorldQuaternion(new THREE.Quaternion()); put('foot' + s, foot, { to: q, from: new THREE.Quaternion() }, k, k, k);
  }
  return M;
}

export function buildImported(name, shoulder, shape, { head = 1 } = {}) {
  const { data: D, map, normalMap } = files.get(name), n = D.n, q = new Uint16Array(bytes(D.pos)), qn = new Int16Array(bytes(D.nor)), I = new Uint8Array(bytes(D.bone)), qw = new Uint16Array(bytes(D.weight)), tri = new Uint16Array(bytes(D.tri)), M = fit(D.joints, D.hands, shoulder, shape, head);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), W = Float32Array.from(qw, (w) => w / 65535), lin = M.map((m) => new THREE.Matrix3().setFromMatrix4(m)), nm = M.map((m) => new THREE.Matrix3().getNormalMatrix(m)), p = new THREE.Vector3(), o = new THREE.Vector3(), t = new THREE.Vector3(), src = new Float32Array(n * 3);
  const mix = (v, set, x, out) => { out.set(0, 0, 0); for (let i = 0; i < 4; i++) { const w = W[v * 4 + i]; if (w) out.addScaledVector(set[I[v * 4 + i]].elements.length === 16 ? t.copy(x).applyMatrix4(set[I[v * 4 + i]]) : t.copy(x).applyMatrix3(set[I[v * 4 + i]]), w); } return out; };
  // normals go through the stretch of each bone at a common length, so none outweighs another
  for (const m of nm) m.multiplyScalar(1 / Math.cbrt(Math.abs(m.determinant())));
  for (let v = 0; v < n; v++) { for (let c = 0; c < 3; c++) src[v * 3 + c] = D.lo[c] + q[v * 3 + c] / 65535 * (D.hi[c] - D.lo[c]); mix(v, M, p.fromArray(src, v * 3), o).toArray(P, v * 3); mix(v, nm, p.set(qn[v * 3], qn[v * 3 + 1], qn[v * 3 + 2]), o).normalize().toArray(N, v * 3); }
  // the texture splits the mesh into islands: soften the joints on the joined-up surface, or the seams would open
  const key = new Map(), weld = new Uint32Array(n), first = []; for (let v = 0; v < n; v++) { const s = q[v * 3] + ',' + q[v * 3 + 1] + ',' + q[v * 3 + 2]; let i = key.get(s); if (i === undefined) { key.set(s, i = first.length); first.push(v); } weld[v] = i; }
  const J = new THREE.BufferGeometry(), pick = (a, s, T) => { const r = new T(first.length * s); first.forEach((v, i) => { for (let c = 0; c < s; c++) r[i * s + c] = a[v * s + c]; }); return r; };
  J.setAttribute('position', new THREE.BufferAttribute(pick(P, 3, Float32Array), 3)); J.setAttribute('skinIndex', new THREE.BufferAttribute(pick(I, 4, Uint16Array), 4)); J.setAttribute('skinWeight', new THREE.BufferAttribute(pick(W, 4, Float32Array), 4)); J.setIndex(Array.from(tri, (v) => weld[v])); softenJoints(J, shoulder, shape, 3);
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let v = 0; v < n; v++) for (let c = 0; c < 4; c++) { si[v * 4 + c] = J.attributes.skinIndex.array[weld[v] * 4 + c]; sw[v * 4 + c] = J.attributes.skinWeight.array[weld[v] * 4 + c]; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(D.uv)), 2)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.setIndex(new THREE.BufferAttribute(tri, 1));
  G.morphTargetsRelative = true; G.morphAttributes.position = []; G.morphAttributes.normal = [];
  for (const s of HAND_SHAPES) { const m = D.morphs[s], i = new Uint16Array(bytes(m.i)), dp = new Float32Array(bytes(m.p)), dn = new Int16Array(bytes(m.n)), a = new Float32Array(n * 3), b = new Float32Array(n * 3); i.forEach((v, e) => { mix(v, lin, p.fromArray(dp, e * 3), o).toArray(a, v * 3); mix(v, nm, p.set(dn[e * 3] / 16000, dn[e * 3 + 1] / 16000, dn[e * 3 + 2] / 16000), o).toArray(b, v * 3); }); G.morphAttributes.position.push(new THREE.BufferAttribute(a, 3)); G.morphAttributes.normal.push(new THREE.BufferAttribute(b, 3)); }
  return { geo: G, map, normalMap };
}
