// A character made from settings instead of a finished model: one shared body, a face that acts, and gear that fits itself.
// It has the same bones and the same methods as the game's wrestlers, so anything that animates them animates this.
import * as THREE from 'three';
import { B, buildSkeleton, setBind, shapeOf, reshape, softenJoints, JointSkeleton } from '../model/skeleton.js';
import { sculptHand, sculptHair } from '../model/sculpt.js';
import { paintBody } from '../model/paint.js';
import { toon, inkMaterial } from '../model/toon.js';
import { SHOULDER } from './shapes.js';
import { Sculpt, normals } from './mesh.js';
import { Face } from './face.js';
import { GEAR } from './gear.js';

let base = null; const handGeo = {};
/** Fetch the shared body once, before making any characters. */
export async function loadCharacters(url = 'models/body.json') { if (!base) { const d = await (await fetch(url)).json(); base = { body: new Sculpt(d.body), head: new Sculpt(d.head) }; } return base; }
/** height, muscle and fat run from 0 to 1. This object is the whole character: save it, send it, load it in another game. */
export const DEFAULTS = { name: 'NEW CHALLENGER', height: .5, muscle: .6, fat: .2, skin: '#dc9a66', trunks: '#d81e2c', trim: '#ffc61a', hair: 'mullet', hairColor: '#f0c648', eyes: '#2f7fd0', gear: [] };
export const clean = (s) => ({ ...DEFAULTS, ...s, gear: [...(s?.gear || [])] });

const gearPaint = (L) => (p, back) => { const R = L.trunks, Y = L.trim; p.poly([[-.34, 1.045], [.34, 1.045], [.34, .86], [.215, .865], [.05, .775], [.05, .68], [-.05, .68], [-.05, .775], [-.215, .865], [-.34, .86]], R); p.line([[-.34, .862], [-.215, .866], [-.055, .785]], Y, .014); p.line([[.055, .785], [.215, .866], [.34, .862]], Y, .014); p.band(1.05, 1.02, Y, .36); if (back) p.star(0, .935, .05, Y); p.limb('shin', (q) => { q.band(.085, -.060, R); q.star(0, .012, .040, Y); q.band(-.128, -.6, R); q.band(-.128, -.168, Y); if (!back) for (let i = 0; i < 6; i++) { q.line([[-.020, -.19 - i * .036], [.020, -.205 - i * .036]], '#fff6e0', .006); q.line([[.020, -.19 - i * .036], [-.020, -.205 - i * .036]], '#fff6e0', .006); } q.band(-.478, -.6, '#201018'); }); };

export class Character {
  constructor(spec, { ink = true } = {}) {
    if (!base) throw new Error('call loadCharacters() first'); this.body = base.body; this.ink = ink; this.spec = clean(spec); this.def = { id: 'built', look: { shoulder: SHOULDER } }; this.mats = []; this.worn = {}; this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.dangles = []; this.entrance = new THREE.Group();
    this.shape = shapeOf(); this.bones = buildSkeleton(SHOULDER, this.shape); this.rig.add(this.bones[0]); const s = this.body, n = s.n;
    // joints are softened once, on an average body. The same skin points keep the same hold on any other.
    const avg = new THREE.BufferGeometry(); this.raw = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3) }; s.blend(.5, .4, this.raw.position); avg.setAttribute('position', new THREE.BufferAttribute(this.raw.position.slice(), 3)); avg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.5), 3)); avg.setAttribute('skinIndex', new THREE.BufferAttribute(s.bone.slice(), 4)); avg.setAttribute('skinWeight', new THREE.BufferAttribute(s.weight.slice(), 4)); avg.setIndex(new THREE.BufferAttribute(s.idx, 1)); if (!base.soft) { reshape(avg, SHOULDER, this.shape); softenJoints(avg, SHOULDER, this.shape, 8); base.soft = [avg.attributes.skinIndex.array, avg.attributes.skinWeight.array]; } [this.si, this.sw] = base.soft;
    const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); for (const [k, a, c] of [['position', this.pos, 3], ['normal', this.nor, 3], ['ao', new Float32Array(n), 1], ['rest', s.rest, 3], ['skinIndex', this.si, 4], ['skinWeight', this.sw, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, c)); g.setIndex(new THREE.BufferAttribute(s.idx, 1));
    setBind(this.bones); this.skel = new JointSkeleton(this.bones); this.skins = []; this.paint(); this.bodyMesh = this.skinned(g, this.bodyMat);
    this.head = new THREE.Group(); this.bones[B.head].add(this.head); this.makeHead(); this.hands = {};
    for (const [k, sd] of [['L', 1], ['R', -1]]) { const h = new THREE.Group(), set = {}, mat = this.mat({ color: this.spec.skin, spec: .2 }); this.bones[B['hand' + k]].add(h); for (const q of ['open', 'fist', 'grip']) { const geo = (handGeo[q + k] ||= sculptHand(q, sd)), m = new THREE.Mesh(geo, mat); if (ink) m.add(new THREE.Mesh(geo, inkMaterial(0x0a0610, .8))); m.visible = q === 'open'; h.add(m); set[q] = m; } this.hands[k] = { g: h, set, mat, cur: 'open' }; }
    this.fit(); for (const k of this.spec.gear) this.wear(k, true); this.shadows();
  }
  mat(o) { const m = toon(o); this.mats.push(m); return m; }
  shadows() { this.root.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) o.castShadow = o.receiveShadow = true; }); }
  /** A mesh that bends with the body, with its ink outline. */
  skinned(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat), all = [m]; if (this.ink) { const o = new THREE.SkinnedMesh(geo, inkMaterial(0x0a0610, 1)); m.userData.line = o; all.push(o); } for (const o of all) { o.frustumCulled = false; this.rig.add(o); o.bind(this.skel, this.bindAt || new THREE.Matrix4()); this.skins.push(o); } if (!this.mats.includes(mat)) this.mats.push(mat); return m; }
  paint() {
    const S = this.spec, f = S.fat, L = { skin: S.skin, def: (.45 + .75 * S.muscle) * (1 - .55 * f), belly: f > .42 ? .2 : 0, gear: gearPaint(S) }, t = paintBody(L, SHOULDER);
    if (!this.bodyMat) this.bodyMat = this.mat({ proj: t, spec: .2, rest: true }); else { const u = this.bodyMat.userData.u.uTex; u.value.dispose(); u.value = t.tex; }
  }
  makeHead() {
    const S = this.spec, old = this.face; if (old) { old.g.removeFromParent(); this.hairG?.removeFromParent(); this.mats = this.mats.filter((m) => !old.mats.includes(m)); }
    this.face = new Face(base.head, { skin: S.skin, iris: S.eyes, brow: S.browColor || S.hairColor, stubble: S.stubble }, { ink: this.ink }); this.mats.push(...this.face.mats); this.head.add(this.face.g); if (old) { this.face.cur = old.cur; this.face.to = old.to; this.face.name = old.name; }
    const h = this.hairG = new THREE.Group(), H = S.hair === 'bald' ? {} : sculptHair(S.hair); h.scale.setScalar(1.035); for (const [k, y, z] of [['cap', 0, 0], ['tail', .05, -.075]]) if (H[k]) { const m = new THREE.Mesh(H[k], this.mat({ color: S.hairColor, spec: .16 })); m.position.set(0, y, z); if (this.ink) m.add(new THREE.Mesh(H[k], inkMaterial(0x0a0610, .9))); h.add(m); } this.head.add(h);
  }
  /** Rebuild everything that depends on the sliders. Quick enough to call while one is being dragged. */
  fit() {
    const S = this.spec, m = S.muscle, f = S.fat, s = this.body, shape = this.shape = shapeOf({ bulk: 1.04 + .08 * m + .06 * f, chest: .96 + .13 * m + .03 * f, waist: .98 - .05 * m + .05 * f, arms: 1 + .05 * m, legs: 1 }); this.scale = this.def.scale = .86 + .34 * S.height;
    // pose aside, stand the bones in the bind pose, and move them to this body's joints
    const keep = this.bones.map((b) => b.quaternion.clone()), hip = this.bones[0].position.clone(), rp = this.root.position.clone(), rq = this.root.quaternion.clone(), to = buildSkeleton(SHOULDER, shape); this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.rig.scale.setScalar(this.scale); this.bones.forEach((b, i) => b.position.copy(to[i].position)); setBind(this.bones); this.root.updateMatrixWorld(true);
    const P = this.raw.position, N = this.raw.normal, t = new THREE.BufferGeometry(); s.blend(m, f, P, this.geo.attributes.ao.array); N.fill(.5); t.setAttribute('position', new THREE.BufferAttribute(P, 3)); t.setAttribute('normal', new THREE.BufferAttribute(N, 3)); t.setAttribute('skinIndex', new THREE.BufferAttribute(s.bone, 4)); t.setAttribute('skinWeight', new THREE.BufferAttribute(s.weight, 4)); reshape(t, SHOULDER, shape); this.pos.set(P); normals(this.pos, s.idx, this.nor); for (const k of ['position', 'normal', 'ao']) this.geo.attributes[k].needsUpdate = true;
    this.bindAt = this.rig.matrixWorld.clone(); this.bindHips = new THREE.Matrix4().copy(this.bones[0].matrixWorld).invert().multiply(this.bindAt); const old = this.skel; this.skel = new JointSkeleton(this.bones); old.dispose(); for (const o of this.skins) o.bind(this.skel, this.bindAt);
    this.bones.forEach((b, i) => b.quaternion.copy(keep[i])); if (this.fitted) this.bones[0].position.copy(hip); this.fitted = true; this.root.position.copy(rp); this.root.quaternion.copy(rq); this.root.updateMatrixWorld(true);
    this.head.scale.setScalar(1.10 - .03 * m + .02 * f); this.head.position.set(0, .026 + .006 * m + .006 * f, .016); this.face.shape(m, f); for (const h of Object.values(this.hands)) h.g.scale.setScalar(1.14 + .30 * m + .20 * f); for (const k in this.worn) { if (GEAR[k].cut && GEAR[k].cut(this) !== this.worn[k].cut) { this.wear(k, false); this.wear(k, true); } else for (const p of this.worn[k]) p.fit(); } // some gear is cut for the body, so it is made again when the body changes enough
  }
  /** Change any settings. */
  set(o) {
    const S = this.spec, was = { ...S }; Object.assign(S, o); const ch = (...k) => k.some((q) => S[q] !== was[q]); if (ch('skin', 'trunks', 'trim', 'muscle', 'fat')) this.paint(); if (ch('skin')) for (const h of Object.values(this.hands)) h.mat.color.set(S.skin);
    const head = ch('skin', 'hair', 'hairColor', 'eyes'); if (head) this.makeHead(); if (head || ch('height', 'muscle', 'fat')) this.fit(); if (o.gear) { for (const k in GEAR) this.wear(k, o.gear.includes(k)); S.gear = [...o.gear]; } if (head) this.shadows();
  }
  wear(k, on = true, o = {}) {
    if (on === !!this.worn[k] || !GEAR[k]) return; if (on) { this.worn[k] = GEAR[k].make(this, o); this.worn[k].cut = GEAR[k].cut?.(this); for (const p of this.worn[k]) p.fit(); this.shadows(); } else { for (const p of this.worn[k]) for (const q of p.objects) { const l = q.userData.line; for (const x of [q, l]) if (x) { x.removeFromParent(); const i = this.skins.indexOf(x); if (i >= 0) this.skins.splice(i, 1); } this.mats = this.mats.filter((m) => m !== q.material); } delete this.worn[k]; }
    const g = this.spec.gear.filter((x) => x !== k); this.spec.gear = on ? [...g, k] : g;
  }
  express(e, now) { this.face.set(e, now); }
  // the same handles the game's wrestlers have
  setFace(i) { if (this.faceI === i) return; this.faceI = i; this.express(['tough', 'effort', 'pain', 'rage'][i] || 'tough'); }
  setHand(n, k) { const h = this.hands[n]; if (h.cur === k) return; h.set[h.cur].visible = false; h.set[k].visible = true; h.cur = k; }
  setBelt(on) { this.wear('belt', on); } setAttire() {}
  setGlow(color, amt) { for (const m of this.mats) if (m.userData.u) { if (color) m.userData.u.uGlow.value.set(color); m.userData.u.uGlowAmt.value = amt; } }
  setFlash(v) { for (const m of this.mats) if (m.userData.u) m.userData.u.uFlash.value = v; }
  secondary(dt) { this.face.update(dt); this.root.updateMatrixWorld(true); for (const j of this.skel.joints) j.update(); for (const k in this.worn) for (const p of this.worn[k]) p.ride?.(); }
  boneWorld(name, out = new THREE.Vector3(), off) { const b = this.bones[B[name]], s = this.shape[name]; return off ? out.set(off[0] * s[0], off[1] * s[1], off[2] * s[2]).applyMatrix4(b.matrixWorld) : out.setFromMatrixPosition(b.matrixWorld); }
  dispose() { this.root.removeFromParent(); }
}
