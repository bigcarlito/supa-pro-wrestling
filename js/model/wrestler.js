// Assembles a playable character: skinned body, swappable faces and hands, hair, gear.
import * as THREE from 'three';
import { BONES, B, buildSkeleton, setBind, shapeOf, reshape, softenJoints, JointSkeleton } from './skeleton.js';
import { sculptBody, sculptHead, sculptHand, sculptHair, sculptBeard, furMod } from './sculpt.js';
import { paintBody, paintHead, mixHex } from './paint.js';
import { toon, inkMaterial } from './toon.js';
import { buildImported, hasModel, HAND_SHAPES } from './imported.js';

const geoCache = new Map(), handCache = {};
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);
const hexv = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

function lineDist(x, y, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); }

function assetsFor(def) {
  if (geoCache.has(def.id)) return geoCache.get(def.id);
  const L = def.look, sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (def.model && hasModel(def.model)) { const shape = shapeOf(L.build), a = { shape, model: buildImported(def.model, L.shoulder ?? 1, shape, def.modelFit) }; geoCache.set(def.id, a); return a; }
  let mod = null;
  if (L.fur === 1) mod = furMod([(x, y) => Math.abs(x) < .45 ? sm(.42, .39, y) * sm(.10, .14, y) : 0, (x, y, z) => { const e = z > 0 ? lineDist(x, y, -.13, 1.21, .14, 1.55) : lineDist(x, y, -.13, 1.21, .14, 1.55); return y > 1.17 && y < 1.6 ? sm(.055, .03, e) * .0 : 0; }]);
  if (L.fur === 2) mod = furMod([(x, y) => Math.abs(x) < .45 ? sm(.425, .40, y) * sm(.325, .345, y) : 0], .013);
  const shape = shapeOf(L.build), a = {
    shape, body: softenJoints(reshape(sculptBody({ ...L, mod }), L.shoulder ?? 1, shape), L.shoulder ?? 1, shape), head: sculptHead({ ...(L.head || {}), }), hair: sculptHair(L.hair.kind), beard: L.beard ? sculptBeard(L.beard.kind) : null,
    bodyTex: paintBody(L, L.shoulder ?? 1), headTex: paintHead(L),
  };
  geoCache.set(def.id, a); return a;
}
const handGeo = (k, s) => (handCache[k + s] ||= sculptHand(k, s));

/** Free-swinging thing (hair, tassel, braid): a damped pendulum that follows its bone. */
class Dangle {
  constructor(obj, parent, len, { stiff = 0, rest = DOWN, damp = .90, limit = 1.2, back = false } = {}) { Object.assign(this, { obj, parent, len, stiff, rest: rest.clone(), damp, limit, back }); this.tip = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.init = false; }
  update(dt) {
    const o = this.obj; this.parent.updateWorldMatrix(true, false);
    const a = _v.copy(o.position).applyMatrix4(this.parent.matrixWorld);
    this.parent.getWorldQuaternion(_q); const rest = _v2.copy(this.rest).applyQuaternion(_q);
    if (!this.init || this.tip.distanceTo(a) > 2) { this.tip.copy(a).addScaledVector(rest, this.len); this.prev.copy(this.tip); this.init = true; }
    const n = Math.max(1, Math.min(4, Math.round(dt * 120))), h = dt / n;
    for (let i = 0; i < n; i++) {
      const vx = (this.tip.x - this.prev.x) * this.damp, vy = (this.tip.y - this.prev.y) * this.damp, vz = (this.tip.z - this.prev.z) * this.damp;
      this.prev.copy(this.tip);
      this.tip.x += vx + (a.x + rest.x * this.len - this.tip.x) * this.stiff; this.tip.y += vy - 9.8 * h * h * 1.6 + (a.y + rest.y * this.len - this.tip.y) * this.stiff; this.tip.z += vz + (a.z + rest.z * this.len - this.tip.z) * this.stiff;
      if (this.tip.y < .02) this.tip.y = .02;
      const d = _m.elements; const dx = this.tip.x - a.x, dy = this.tip.y - a.y, dz = this.tip.z - a.z, l = this.len / (Math.hypot(dx, dy, dz) || 1);
      this.tip.set(a.x + dx * l, a.y + dy * l, a.z + dz * l);
    }
    const dir = new THREE.Vector3().subVectors(this.tip, a).normalize().applyQuaternion(_q.invert());
    if (this.back && dir.z > -.05) { dir.z = -.05; dir.normalize(); }
    _q2.setFromUnitVectors(this.rest, dir);
    const ang = 2 * Math.acos(Math.min(1, Math.abs(_q2.w))); if (ang > this.limit) _q2.slerp(new THREE.Quaternion(), 1 - this.limit / ang);
    o.quaternion.copy(_q2);
  }
}

class Cape {
  constructor(w, { color, lining, len }) {
    this.w = w; this.nx = 9; this.ny = 11; const n = this.nx * this.ny; this.len = len;
    this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.init = false;
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const idx = []; for (let j = 0; j < this.ny - 1; j++) for (let i = 0; i < this.nx - 1; i++) { const a = i + j * this.nx; idx.push(a, a + this.nx, a + 1, a + 1, a + this.nx, a + this.nx + 1); } g.setIndex(idx);
    this.group = new THREE.Group();
    const A = new THREE.Mesh(g, toon({ color, side: THREE.FrontSide, ao: false, spec: .12 })), C = new THREE.Mesh(g, toon({ color: lining, side: THREE.BackSide, ao: false, spec: .12 }));
    for (const m of [A, C]) { m.frustumCulled = false; m.castShadow = true; this.group.add(m); }
  }
  pin(i, out) { const u = i / (this.nx - 1) * 2 - 1, a = u * 1.5; return out.set(Math.sin(a) * .20 * (this.w.def.look.shoulder || 1), .262 - Math.abs(u) * .035, -Math.cos(a) * .125 - .005).multiply(_v2.fromArray(this.w.shape.chest)).applyMatrix4(this.w.bones[B.chest].matrixWorld); }
  update(dt) {
    const { nx, ny, p, o } = this, s = this.w.scale, seg = this.len * s * 1.12 / (ny - 1);
    if (!this.init) { for (let i = 0; i < nx; i++) { this.pin(i, _v); for (let j = 0; j < ny; j++) { const k = (i + j * nx) * 3; p[k] = o[k] = _v.x; p[k + 1] = o[k + 1] = _v.y - j * seg; p[k + 2] = o[k + 2] = _v.z; } } this.init = true; }
    const steps = 3, h = Math.min(dt, .04) / steps, base = this.w.root.position.y;
    const spheres = [['chest', 0, .07, 0, .19], ['hips', 0, .0, 0, .185], ['spine', 0, 0, 0, .165], ['thighL', 0, -.18, 0, .115], ['thighR', 0, -.18, 0, .115], ['shinL', 0, -.1, 0, .09], ['shinR', 0, -.1, 0, .09], ['armL', 0, -.05, 0, .09], ['armR', 0, -.05, 0, .09]].map(([b, x, y, z, r]) => { const c = new THREE.Vector3(x, y, z).applyMatrix4(this.w.bones[B[b]].matrixWorld); return [c.x, c.y, c.z, r * s * 1.08 * this.w.shape[b][2]]; });
    for (let st = 0; st < steps; st++) {
      for (let k = nx * 3; k < p.length; k += 3) { for (let c = 0; c < 3; c++) { const v = (p[k + c] - o[k + c]) * .985; o[k + c] = p[k + c]; p[k + c] += v; } p[k + 1] -= 9.8 * h * h; }
      for (let i = 0; i < nx; i++) { this.pin(i, _v); p[i * 3] = _v.x; p[i * 3 + 1] = _v.y; p[i * 3 + 2] = _v.z; }
      const link = (a, b, L, fixA) => { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-6, f = (d - L) / d * (fixA ? 1 : .5); if (!fixA) { p[a] += x * f; p[a + 1] += y * f; p[a + 2] += z * f; } p[b] -= x * f; p[b + 1] -= y * f; p[b + 2] -= z * f; };
      for (let it = 0; it < 4; it++) {
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = (i + j * nx) * 3; if (j < ny - 1) link(a, a + nx * 3, seg, j === 0); if (i < nx - 1 && j > 0) link(a, a + 3, (.052 + j * .0085) * s, false); }
        for (let k = nx * 3; k < p.length; k += 3) { for (const q of spheres) { const x = p[k] - q[0], y = p[k + 1] - q[1], z = p[k + 2] - q[2], d = Math.hypot(x, y, z); if (d < q[3]) { const f = q[3] / (d || 1e-6); p[k] = q[0] + x * f; p[k + 1] = q[1] + y * f; p[k + 2] = q[2] + z * f; } } if (p[k + 1] < base + .015) p[k + 1] = base + .015; }
      }
    }
    this.geo.attributes.position.array.set(p); this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

export function buildBelt() {
  const g = new THREE.Group(), strap = toon({ color: '#1a1220', ao: false }), gold = toon({ color: '#ffc93a', ao: false, spec: .5, shade: [.45, .28, .18], shine: [.7, .5, 1, .7] }), red = toon({ color: '#d81e2c', ao: false, spec: .6 });
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.176, .182, .085, 40, 1, true), strap); strap.side = THREE.DoubleSide; s.scale.z = .74; g.add(s);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.092, .098, .022, 32), gold); plate.rotation.x = Math.PI / 2; plate.position.z = .142; g.add(plate);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(.062, .062, .028, 32), red); inner.rotation.x = Math.PI / 2; inner.position.z = .144; g.add(inner);
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .022 : .052; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false }), gold); star.position.z = .155; g.add(star);
  for (const x of [1, -1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .044, .016, 20), gold); p.position.set(x * .118, 0, .112); p.rotation.set(Math.PI / 2, 0, -x * .75, 'YXZ'); g.add(p); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}

/** The belt laid open, for holding overhead. */
export function buildOpenBelt() {
  const g = new THREE.Group(), strap = toon({ color: '#c2202e', ao: false, spec: .3, shade: [.4, .1, .2] }), gold = toon({ color: '#ffc93a', ao: false, spec: .5, shade: [.45, .28, .18], shine: [.7, .5, 1, .7] }), red = toon({ color: '#d81e2c', ao: false, spec: .6 });
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); o.add(new THREE.Mesh(geo, inkMaterial(0x0a0610, 1))); return o; }, disc = (r, h) => new THREE.CylinderGeometry(r, r * 1.05, h, 32);
  for (const s of [1, -1]) { add(new THREE.BoxGeometry(.20, .088, .012), strap, s * .10, -.004, 0, 0, -s * .10); add(new THREE.BoxGeometry(.20, .082, .012), strap, s * .285, -.046, -.004, 0, -s * .36); add(disc(.045, .016), gold, s * .185, -.018, .014, Math.PI / 2); add(disc(.036, .016), gold, s * .30, -.056, .010, Math.PI / 2); }
  add(disc(.105, .022), gold, 0, 0, .014, Math.PI / 2); add(disc(.074, .03), red, 0, 0, .016, Math.PI / 2);
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .026 : .062; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false }), gold); star.position.z = .030; g.add(star); return g;
}

export class Wrestler {
  constructor(def, { ink = true } = {}) {
    this.def = def; const L = def.look, a = assetsFor(def); this.scale = def.scale; this.assets = a; this.shape = a.shape; this.mats = [];
    this.root = new THREE.Group(); this.root.name = def.id;
    const rig = this.rig = new THREE.Group(); rig.scale.setScalar(def.scale); this.root.add(rig);
    this.bones = buildSkeleton(L.shoulder ?? 1, a.shape); rig.add(this.bones[0]); setBind(this.bones); rig.updateMatrixWorld(true);
    const skel = new JointSkeleton(this.bones);
    const mk = (o) => { const m = toon(o); this.mats.push(m); return m; };
    const skinSpec = .20, addInk = (mesh, geo, w = 1) => { if (!ink) return; const m = new THREE.Mesh(geo, inkMaterial(0x0a0610, w)); mesh.add(m); };
    this.dangles = [];
    if (a.model) return this.dressModel(a.model, rig, skel, ink);
    // body
    const body = this.body = new THREE.SkinnedMesh(a.body, mk({ proj: a.bodyTex, spec: skinSpec, rest: true }));
    rig.add(body); body.bind(skel, new THREE.Matrix4().copy(rig.matrixWorld)); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
    if (ink) { const o = new THREE.SkinnedMesh(a.body, inkMaterial(0x0a0610, 1)); rig.add(o); o.bind(skel, body.bindMatrix); o.frustumCulled = false; this.inkBody = o; }
    // head
    const H = this.headGroup = new THREE.Group(); H.scale.setScalar((L.headScale ?? 1) * 1.04); this.bones[B.head].add(H);
    const head = new THREE.Mesh(a.head, this.headMat = mk({ proj: a.headTex, spec: skinSpec })); H.add(head); addInk(head, a.head, .8);
    const hairShade = [.30, .20, .38];
    if (a.hair.cap) { const m = new THREE.Mesh(a.hair.cap, mk({ color: L.hair.color, spec: .16, shade: hairShade })); H.add(m); addInk(m, a.hair.cap, .9); this.hairCap = m; }
    if (a.hair.tail) { const m = new THREE.Mesh(a.hair.tail, mk({ color: L.hair.tail || L.hair.color, spec: .16, shade: hairShade })); m.position.set(0, .05, -.075); H.add(m); addInk(m, a.hair.tail, .9); this.dangles.push(new Dangle(m, H, .25, { stiff: .05, rest: new THREE.Vector3(0, -1, -.12).normalize(), limit: 1.5, back: true })); }
    if (a.beard) { const m = new THREE.Mesh(a.beard, mk({ color: L.beard.color, spec: .1, shade: hairShade })); H.add(m); addInk(m, a.beard, .7); }
    // hands
    this.hands = {};
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const g = new THREE.Group(); g.scale.setScalar(Math.sqrt(L.girth ?? 1) * 1.02 * (1 + (a.shape.foreL[0] - 1) * .75)); this.bones[B['hand' + n]].add(g); const set = {}, mat = mk({ color: L.glove || L.skin, spec: L.glove ? .1 : skinSpec });
      for (const k of ['open', 'fist', 'grip']) { const geo = handGeo(k, s), m = new THREE.Mesh(geo, mat); addInk(m, geo, .8); m.visible = k === 'open'; g.add(m); set[k] = m; }
      this.hands[n] = { set, cur: 'open' };
    }
    // signature gear
    if (L.tassels) for (const n of ['L', 'R']) for (let i = 0; i < 6; i++) { const len = .15 + (i % 3) * .035, geo = new THREE.CylinderGeometry(.0085, .004, len, 5); geo.translate(0, -len / 2, 0); const m = new THREE.Mesh(geo, mk({ color: L.tassels[i % 3], ao: false })); const an = i / 6 * 6.28; m.position.set(Math.cos(an) * .046, -.108, Math.sin(an) * .046).multiply(new THREE.Vector3(...a.shape.armL)); this.bones[B['arm' + n]].add(m); this.dangles.push(new Dangle(m, this.bones[B['arm' + n]], len, { limit: 2.6, damp: .93 })); }
    if (L.braids) for (const x of [1, -1]) { const g = new THREE.Group(), mat = mk({ color: L.braids, spec: .15, shade: hairShade, ao: false }); for (let i = 0; i < 8; i++) { const geo = new THREE.SphereGeometry(.0245 - i * .0014, 10, 8); const m = new THREE.Mesh(geo, mat); m.scale.set(1, 1.05, .85); m.position.set((i % 2 ? 1 : -1) * .005, -.028 * i, 0); g.add(m); if (ink) m.add(new THREE.Mesh(geo, inkMaterial(0x0a0610, .8))); } const b = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .02, 10), mk({ color: '#e0a040', ao: false, spec: .5 })); b.position.y = -.21; g.add(b); g.position.set(x * .078, .055, -.005); H.add(g); this.dangles.push(new Dangle(g, H, .24, { stiff: .06, rest: new THREE.Vector3(x * .22, -1, .18).normalize(), limit: 1.3 })); }
    this.entrance = new THREE.Group(); H.add(this.entrance); this.entrance.visible = false;
    if (L.hat) { const mat = mk({ color: '#191722', ao: false, spec: .08 }), pts = [[0, .115], [.07, .118], [.092, .10], [.097, .01], [.12, .004], [.21, -.004], [.215, -.012], [.12, -.008], [.09, 0]].map((p) => new THREE.Vector2(p[0], p[1])); mat.side = THREE.DoubleSide; const g = new THREE.LatheGeometry(pts, 40), m = new THREE.Mesh(g, mat); m.position.set(0, .172, -.012); m.rotation.x = .10; const band = new THREE.Mesh(new THREE.CylinderGeometry(.0985, .1005, .024, 32), mk({ color: '#9be04a', ao: false })); band.position.y = .022; m.add(band); this.entrance.add(m); }
    if (L.shades) { const mat = mk({ color: L.shades, ao: false, spec: .8 }), dark = mk({ color: '#1a1020', ao: false, spec: .9 }); for (const x of [1, -1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.026, .005, 8, 20), mat), l = new THREE.Mesh(new THREE.CircleGeometry(.026, 20), dark); r.position.set(x * .034, .082, .108); l.position.copy(r.position); const t = new THREE.Mesh(new THREE.BoxGeometry(.004, .006, .11), mat); t.position.set(x * .078, .088, .05); this.entrance.add(r, l, t); } const br = new THREE.Mesh(new THREE.BoxGeometry(.018, .005, .005), mat); br.position.set(0, .086, .112); this.entrance.add(br); }
    this.root.traverse((o) => { if (o.isMesh && o !== this.inkBody && o.material.side !== THREE.BackSide) { o.castShadow = true; o.receiveShadow = true; } });
    this.setFace(0);
  }
  /** One imported mesh with its own gear and face, on the same bones. Hands change shape instead of being swapped. */
  dressModel({ geo, map, normalMap }, rig, skel, ink) {
    const m = toon({ map, normalMap, spec: .20, ao: false, soft: .14 }); m.normalScale.set(.6, .6); this.mats.push(m); this.headMat = null; this.entrance = new THREE.Group(); this.hands = { L: { cur: 'open' }, R: { cur: 'open' } };
    const body = this.body = new THREE.SkinnedMesh(geo, m); rig.add(body); body.bind(skel, new THREE.Matrix4().copy(rig.matrixWorld)); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
    if (ink) { const o = this.inkBody = new THREE.SkinnedMesh(geo, inkMaterial(0x0a0610, 1)); rig.add(o); o.bind(skel, body.bindMatrix); o.frustumCulled = false; o.morphTargetInfluences = body.morphTargetInfluences; }
  }
  setAttire(on) {
    this.entrance.visible = on;
    if (this.def.look.cape) { if (on && !this.cape) { this.cape = new Cape(this, this.def.look.cape); } if (this.cape) { if (on) { this.cape.init = false; this.root.parent?.add(this.cape.group); } else this.cape.group.removeFromParent(); this.capeOn = on; } }
  }
  setBelt(on) { if (this.assets.model) return; if (on && !this.belt) { this.belt = buildBelt(); const [bx, , bz] = this.shape.hips, k = 1.02 * (this.def.look.waist ?? 1) * Math.max(1, (this.def.look.belly || 0) * 3.4 + 1); this.belt.position.y = .055; this.belt.scale.set(k * bx, k * 1.05, k * bz); this.bones[B.hips].add(this.belt); } if (this.belt) this.belt.visible = on; }
  setFace(i) { if (this.face === i) return; this.face = i; if (this.headMat) this.headMat.userData.u.uFront.value.x = i * .25; }
  setHand(n, k) { const h = this.hands[n]; if (h.cur === k) return; if (!h.set) { h.cur = k; HAND_SHAPES.forEach((s, i) => { if (s.endsWith(n)) this.body.morphTargetInfluences[i] = s === k + n ? 1 : 0; }); return; } h.set[h.cur].visible = false; h.set[k].visible = true; h.cur = k; }
  setGlow(color, amt) { for (const m of this.mats) { if (color) m.userData.u.uGlow.value.set(color); m.userData.u.uGlowAmt.value = amt; } }
  setFlash(v) { for (const m of this.mats) m.userData.u.uFlash.value = v; }
  secondary(dt) { for (const d of this.dangles) d.update(dt); if (this.capeOn && this.cape) this.cape.update(dt); }
  boneWorld(name, out = new THREE.Vector3(), off) { const b = this.bones[B[name]]; const s = this.shape[name]; return off ? out.set(off[0] * s[0], off[1] * s[1], off[2] * s[2]).applyMatrix4(b.matrixWorld) : out.setFromMatrixPosition(b.matrixWorld); }
  dispose() { this.root.removeFromParent(); this.cape?.group.removeFromParent(); }
}
export const preload = (def) => assetsFor(def);
