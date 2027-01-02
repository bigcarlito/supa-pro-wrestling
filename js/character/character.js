// A character made from settings instead of a finished model: one shared body, a face that acts, and gear that fits itself.
// It has the same bones and the same methods as the game's wrestlers, so anything that animates them animates this.
import * as THREE from 'three';
import { B, buildSkeleton, setBind, JointSkeleton } from '../model/skeleton.js';
import { toon, inkMaterial } from '../model/toon.js';
import { Human } from './human.js';
import { normals, step } from './mesh.js';
import { Face, loadFace } from './face.js';
import { Jiggle } from './jiggle.js';
import { GEAR, OUTFIT, covered } from './gear.js';
import { HAIR, BEARDS, Shells } from './hair.js';

let human = null, muscles = null;
/** Fetch the shared body once, before making any characters. */
export async function loadCharacters(url = 'models/human.json') { if (!human) { const near = (f) => url.replace(/[^/]*$/, f), [d, cut, tex] = await Promise.all([fetch(url).then((r) => r.json()), fetch(near('muscle.json')).then((r) => r.json()), new THREE.TextureLoader().loadAsync(near('muscle.webp')), loadFace(near('brow.webp'))]); tex.anisotropy = 4; muscles = tex; human = new Human(d, cut); } return human; }
/** height, muscle, fat and cut (how sharply the muscles are drawn) run from 0 to 1. `face` mixes lasting features: euro, afro, asia, old, square, round, nose. This object is the whole character: save it, send it, load it in another game. */
export const DEFAULTS = { name: 'NEW CHALLENGER', height: .5, muscle: .6, fat: .2, cut: .5, face: { euro: .6, square: .5 }, skin: '#d69a74', trunks: '#c81d2a', trim: '#ffc61a', boots: '#17131a', hair: 'crop', beard: 'stubble', hairColor: '#3a2416', eyes: '#3f7fb0', gear: [] };
export const clean = (s) => ({ ...DEFAULTS, ...s, face: { ...(s?.face || DEFAULTS.face) }, gear: [...(s?.gear || [])], hair: HAIR[s?.hair] ? s.hair : DEFAULTS.hair, beard: BEARDS[s?.beard] ? s.beard : DEFAULTS.beard });

/** How sharply the muscles show: more with muscle, and fat covers them up. */
export const definition = (m, f, cut = .5) => ((.12 + .9 * m + 1.1 * m ** 4) * (1 - step(.05, .75, f)) + .12 * m * f) * (cut < .5 ? cut * 2 : 1 + (cut - .5) * 1.2);

export class Character {
  constructor(spec, { ink = true } = {}) {
    if (!human) throw new Error('call loadCharacters() first'); this.human = this.body = human; this.ink = ink; this.spec = clean(spec); this.def = { id: 'built', look: { shoulder: 1 } }; this.mats = []; this.worn = {}; this.outfit = []; this.shells = []; this.dangles = []; this.entrance = new THREE.Group();
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.si = human.si; this.sw = human.sw; const n = human.n, all = n + human.twin.length, g = this.geo = new THREE.BufferGeometry(), P = new Float32Array(all * 3), N = new Float32Array(all * 3); this.pos = P.subarray(0, n * 3); this.nor = N.subarray(0, n * 3);
    for (const [k, a, c] of [['position', P, 3], ['normal', N, 3], ['color', new Float32Array(all * 3), 3], ['uv', human.uv, 2], ['skinIndex', human.siAll, 4], ['skinWeight', human.swAll, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, c));
    this.bones = buildSkeleton(1); this.rig.add(this.bones[0]); setBind(this.bones); this.bones[0].updateMatrixWorld(true); this.soft = new Jiggle(); this.skel = new JointSkeleton(this.bones, this.soft); this.skins = [];
    this.bodyMat = this.mat({ spec: .20, soft: .09, rim: .40, shade: [.36, .25, .30], ao: false, normalMap: muscles, cut: true }); this.bodyMat.vertexColors = true; this.bodyMesh = this.plain(g, this.bodyMat);
    if (ink) { const o = this.inkGeo = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) o.setAttribute(k, g.attributes[k]); this.plain(o, inkMaterial(0x0a0610, .8)); } this.face = new Face(this); this.bones[B.head].add(this.face.g); this.head = this.face.g; this.paint(); this.fit(); this.dress(); this.groom(); for (const k of this.spec.gear) this.wear(k, true);
  }
  mat(o) { const m = toon(o); this.mats.push(m); return m; }
  shadows() { this.root.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide && !o.userData.noShadow) o.castShadow = o.receiveShadow = true; }); }
  plain(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; this.rig.add(m); m.bind(this.skel, this.bindAt || new THREE.Matrix4()); this.skins.push(m); if (mat.userData.u && !this.mats.includes(mat)) this.mats.push(mat); return m; }
  /** A mesh that bends with the body, with its ink outline. */
  skinned(geo, mat) { const m = this.plain(geo, mat); if (this.ink) m.userData.line = this.plain(geo, inkMaterial(0x0a0610, .8)); return m; }
  paint() { const s = this.spec; this.tone = human.tint({ skin: s.skin, hairColor: s.hairColor, beard: s.beard === 'none' ? .05 : s.beard === 'beard' ? .6 : .34, scalp: s.hair === 'bald' ? .06 : .62 }); if (this.made) this.shade(); }
  shade() { const a = this.geo.attributes.color, k = human.creases(this.pos, this.nor), [r, g, b] = [.42, .60, .62]; for (let v = 0; v < k.length; v++) { const t = k[v]; a.array[v * 3] = this.tone[v * 3] * (1 - t * r); a.array[v * 3 + 1] = this.tone[v * 3 + 1] * (1 - t * g); a.array[v * 3 + 2] = this.tone[v * 3 + 2] * (1 - t * b); } human.copy(a.array, 3); a.needsUpdate = true; }
  /** New skin, from the face: the body as it stands right now, expression, fists and all. */
  reskin(P) { this.pos.set(P.subarray(0, this.pos.length)); normals(this.pos, human.idx, this.nor); for (const k of ['position', 'normal']) human.copy(this.geo.attributes[k].array, 3); this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; for (const s of this.shells) s.fit(); }
  /** Rebuild everything that depends on the sliders. Quick enough to call while one is being dragged. */
  fit() {
    const S = this.spec, made = this.made = human.build(S.muscle, S.fat, S.face); this.shape = made.shape; this.def.look.shoulder = made.shoulder; this.scale = this.def.scale = .88 + .28 * S.height;
    // pose aside, stand the bones in the bind pose, and move them to this body's joints
    const keep = this.bones.map((b) => b.quaternion.clone()), hip = this.bones[0].position.clone(), rp = this.root.position.clone(), rq = this.root.quaternion.clone(), to = buildSkeleton(made.shoulder, made.shape); this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.rig.scale.setScalar(this.scale); this.bones.forEach((b, i) => b.position.copy(to[i].position)); setBind(this.bones); this.root.updateMatrixWorld(true);
    this.bindAt = this.rig.matrixWorld.clone(); const old = this.skel; this.skel = new JointSkeleton(this.bones, this.soft.fresh()); old.dispose(); const at = (p, out) => { let best = 9, v = 0; for (let i = 0; i < human.n; i++) { const d = Math.hypot(human.rest[i * 3] - p[0], human.rest[i * 3 + 1] - p[1], human.rest[i * 3 + 2] - p[2]); if (d < best) { best = d; v = i; } } return out.fromArray(made.pos, v * 3).applyMatrix4(this.bindAt); }; this.soft.fit(at, S.muscle, S.fat); for (const o of this.skins) o.bind(this.skel, this.bindAt); this.face.fit(new THREE.Matrix4().copy(this.bones[B.head].matrixWorld).invert().multiply(this.bindAt));
    this.bones.forEach((b, i) => b.quaternion.copy(keep[i])); if (this.fitted) this.bones[0].position.copy(hip); this.fitted = true; this.root.position.copy(rp); this.root.quaternion.copy(rq); this.root.updateMatrixWorld(true);
    this.bodyMat.userData.u.uCut.value = definition(S.muscle, S.fat, S.cut); this.shade(); for (const p of this.outfit) p.fit(); for (const k in this.worn) for (const p of this.worn[k]) p.fit(); const cut = Math.round(S.fat * 8); if (this.outfit.length && cut !== this.cutFor) { this.dress(); for (const k in this.worn) if (GEAR[k].recut) { this.wear(k, false); this.wear(k, true); } }
  }
  /** Draw only the skin that shows: none under the trunks or in the boots, and no ink inside the mouth. */
  bare() {
    const I = human.idx, T = human.face3, hid = covered(this), cache = new Int8Array(human.n).fill(-1), gone = (v) => (cache[v] < 0 ? (cache[v] = human.rest[v * 3 + 1] < 2.2 || hid(v) ? 1 : 0) : cache[v]), skin = [], ink = [];
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (gone(a) && gone(b) && gone(c)) continue; skin.push(T[t], T[t + 1], T[t + 2]); if (![a, b, c].some((v) => human.inside[v] || human.lip[v] > 60)) ink.push(a, b, c); } this.geo.setIndex(skin); this.inkGeo?.setIndex(ink);
  }
  drop(list) { for (const p of list) for (const q of p.objects) for (const x of [q, q.userData.line]) if (x) { x.removeFromParent(); const i = this.skins.indexOf(x); if (i >= 0) this.skins.splice(i, 1); x.traverse((o) => { if (o.material) this.mats = this.mats.filter((m) => m !== o.material); }); x.geometry?.dispose(); } }
  dress() { this.bare(); this.drop(this.outfit); this.cutFor = Math.round(this.spec.fat * 8); this.outfit = OUTFIT(this); for (const p of this.outfit) p.fit(); this.shadows(); }
  groom() { const s = this.spec; this.drop(this.shells); this.shells = [HAIR[s.hair], BEARDS[s.beard]].filter((h) => h?.len).map((h) => new Shells(this, h, s.hairColor)); for (const h of this.shells) h.fit(); }
  /** Change any of the settings: set({ muscle: .9 }). */
  set(o) {
    const S = this.spec, was = { ...S }; Object.assign(S, o); if (o.face) S.face = { ...o.face }; const ch = (...k) => k.some((q) => q in o && S[q] !== was[q]); if (ch('skin', 'hair', 'beard', 'hairColor')) this.paint(); if (ch('hairColor', 'eyes')) this.face.look(); if (ch('hair', 'beard', 'hairColor')) this.groom();
    if (ch('cut')) this.bodyMat.userData.u.uCut.value = definition(S.muscle, S.fat, S.cut); if (o.face || ch('height', 'muscle', 'fat')) this.fit(); if (ch('trunks', 'trim', 'boots')) this.dress(); if (o.gear) { S.gear = was.gear; for (const k in GEAR) this.wear(k, o.gear.includes(k)); S.gear = [...o.gear]; }
  }
  wear(k, on = true, o = {}) {
    if (on === !!this.worn[k] || !GEAR[k]) return; if (on) { this.worn[k] = GEAR[k].make(this, o); for (const p of this.worn[k]) p.fit(); this.shadows(); } else { this.drop(this.worn[k]); delete this.worn[k]; }
    const g = this.spec.gear.filter((x) => x !== k); this.spec.gear = on ? [...g, k] : g;
  }
  express(e, now) { this.face.set(e, now); }
  // the same handles the game's wrestlers have
  setFace(i) { if (this.faceI === i) return; this.faceI = i; this.express(['tough', 'effort', 'pain', 'rage'][i] || 'tough'); }
  setHand(n, k) { this.face.hand[n] = k; }
  setBelt(on) { this.wear('belt', on); } setAttire() {}
  setGlow(color, amt) { for (const m of this.mats) if (m.userData.u) { if (color) m.userData.u.uGlow.value.set(color); m.userData.u.uGlowAmt.value = amt; } }
  setFlash(v) { for (const m of this.mats) if (m.userData.u) m.userData.u.uFlash.value = v; }
  secondary(dt) { this.face.update(dt); this.root.updateMatrixWorld(true); for (const j of this.skel.joints) j.update(); this.soft.step(this.skel, dt); this.soft.place(this.skel); for (const k in this.worn) for (const p of this.worn[k]) p.ride?.(); }
  /** Prod the soft part nearest to a line of sight, if there is one there. */
  poke(ray) { const p = this.soft.nearest(ray, .24 * this.scale); if (p) p.vel.addScaledVector(ray.direction, 2.2); return p?.key; }
  boneWorld(name, out = new THREE.Vector3(), off) { const b = this.bones[B[name]], s = this.shape[name]; return off ? out.set(off[0] * s[0], off[1] * s[1], off[2] * s[2]).applyMatrix4(b.matrixWorld) : out.setFromMatrixPosition(b.matrixWorld); }
  dispose() { this.root.removeFromParent(); }
}
