// What things are made of: bump maps drawn from height, and reflections of our own arena.
import * as THREE from 'three';
import { cv, tex } from './art.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, fr = (v) => v - Math.floor(v);

// ---------------------------------------------------------------- reflections
/** The arena as seen from the middle of the ring, and how strongly it shows (0 on the lightest quality setting). */
export const env = { uEnv: { value: null }, uEnvK: { value: 0 }, uKeyDir: { value: V(-.42, .88, .19).normalize() }, uKeyK: { value: 1 } };
/** `vec3 mirror(normal, view, how blurred)`: the reflection, bent to fit a room about the size of ours, plus the glint of the main light. */
export const MIRROR = /* glsl */`
uniform samplerCube uEnv; uniform float uEnvK, uKeyK; uniform vec3 uKeyDir;
vec3 mirror(vec3 n, vec3 vp, float blur){
  vec3 R = (vec4(reflect(normalize(-vp), n), 0.0) * viewMatrix).xyz, P = cameraPosition + (vec4(-vp, 0.0) * viewMatrix).xyz - vec3(0.0, 1.5, 0.0);
  float b = dot(P, R), c = dot(P, P) - 196.0, t = -b + sqrt(max(b * b - c, 0.0)); vec3 D = P + R * t;
  vec3 e = uEnvK > 0.0 ? textureLod(uEnv, D, blur).rgb * uEnvK : vec3(.10, .10, .16);
  float g = max(dot(normalize(R), uKeyDir), 0.0), s = exp2(8.5 - blur * 1.25);
  return min(e, vec3(3.0)) + vec3(1.0, .94, .82) * pow(g, s) * (1.6 / (1.0 + blur * .55)) * uKeyK;
}
`;
/**
 * Give a plain material a shine. k: strength face-on. edge: extra at a glancing angle. blur: 0 is a mirror, 6 is only a glow. metal: how much the reflection takes the colour of the thing and replaces its paint. plane: one of PLANES, for a floor that also mirrors whoever stands on it.
 */
export function shiny(m, { k = .1, edge = .4, blur = 3, metal = 0, plane = null } = {}) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), had = Object.hasOwn(m, 'onBeforeCompile'), u = m.userData.shine = { uSh: { value: new THREE.Vector4(k, edge, blur, metal) } };
  m.onBeforeCompile = (s, r) => {
    if (had) old.call(m, s, r); Object.assign(s.uniforms, env, u, plane && { ...planar, uPlanK: plane.k });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSh;\n' + MIRROR + (plane ? 'uniform sampler2D uPlan; uniform mat4 uPlanM; uniform float uPlanK;\n' : '')).replace('#include <opaque_fragment>', `{ float q = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); vec3 rf = mirror(normal, vViewPosition, uSh.z);${plane ? ` if (uPlanK > 0.0) { vec3 wp = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, wn = (vec4(normal, 0.0) * viewMatrix).xyz; vec4 c = uPlanM * vec4(wp, 1.0); vec2 p = c.xy / c.w + wn.xz * (uPlanK > .3 ? .05 : .012); vec4 a = textureLod(uPlan, p, 1.0) * .4 + textureLod(uPlan, p, 2.5) * .6; rf *= 1.0 - a.a * .8; outgoingLight = mix(outgoingLight, a.rgb / max(a.a, .001), clamp(a.a * uPlanK * (.55 + 1.1 * q), 0.0, .8)); }` : ''} outgoingLight = mix(outgoingLight, outgoingLight * .45, uSh.w) + rf * mix(vec3(1.0), diffuseColor.rgb * 1.5, uSh.w) * (uSh.x + uSh.y * q); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'shiny' + (plane ? 'P' : '') + (had ? old.toString().length + (key ? key() : '') : ''); return m;
}

/** The two floors that mirror people: the ring and the ground around it. Only the one being fought on is drawn. */
export const PLANES = { mat: { y: 0, k: { value: 0 }, full: .24 }, floor: { y: -1.12, k: { value: 0 }, full: .42 } };
const planar = { uPlan: { value: null }, uPlanM: { value: new THREE.Matrix4() } }, LAYER = 3, BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), pl = new THREE.Plane(), v4 = new THREE.Vector4(), q4 = new THREE.Vector4(), black = new THREE.Color(0, 0, 0), keep = new THREE.Color();
/** Let something be seen in the floor. */
export const mirrored = (o) => { o.traverse((c) => { if (!c.userData.noMirror) c.layers.enable(LAYER); }); return o; };

/** Keeps the picture of the arena up to date, a side at a time so it is never noticed. */
export class Mirror {
  constructor(r, scene) { this.r = r; this.scene = scene; this.n = 0; this.every = 0; }
  detail(n) {
    this.every = n > 1 ? 1 : n ? 4 : 0; const size = n > 1 ? 256 : 128; if (!n) { env.uEnvK.value = 0; return; }
    if (this.rt?.width !== size) { this.rt?.dispose(); this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cc = new THREE.CubeCamera(.3, 60, this.rt); this.cc.position.set(0, 1.5, 0); this.cc.coordinateSystem = this.r.coordinateSystem; this.cc.updateCoordinateSystem(); this.cc.updateMatrixWorld(true); this.fresh = true; }
    env.uEnvK.value = 1.15;
  }
  /** Draw the people (and whatever else is `mirrored`) upside down for the floor under them. */
  floor(cam, which, people) {
    for (const k in PLANES) PLANES[k].k.value = this.every && k === which ? PLANES[k].full : 0; if (!this.every || cam.position.y < PLANES[which].y + .05) { PLANES[which].k.value = 0; return; }
    const r = this.r, y = PLANES[which].y, c = this.vc ||= new THREE.PerspectiveCamera(), size = r.getDrawingBufferSize(this.sz ||= new THREE.Vector2()), w = Math.max(2, size.x >> 1), h = Math.max(2, size.y >> 1); this.pt ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); if (this.pt.width !== w || this.pt.height !== h) this.pt.setSize(w, h);
    for (const o of people) if (!o.userData.mir) { o.userData.mir = 1; mirrored(o); } if (!this.lit) { this.lit = true; this.scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); }); }
    cam.updateMatrixWorld(); const d = V(0, 0, -1).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion), p = cam.position; c.position.set(p.x, 2 * y - p.y, p.z); c.up.set(up.x, -up.y, up.z); c.lookAt(p.x + d.x, 2 * y - p.y - d.y, p.z + d.z); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.layers.set(LAYER);
    planar.uPlanM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    pl.set(V(0, 1, 0), -y - .004).applyMatrix4(c.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = c.projectionMatrix.elements; q4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(q4)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; // cut away everything under the floor
    const to = r.getRenderTarget(), bg = this.scene.background, auto = r.shadowMap.autoUpdate, al = r.getClearAlpha(); r.getClearColor(keep); this.scene.background = null; r.shadowMap.autoUpdate = false; planar.uPlan.value = null; r.setClearColor(black, 0); r.setRenderTarget(this.pt); r.clear(); r.render(this.scene, c); planar.uPlan.value = this.pt.texture; r.setClearColor(keep, al); this.scene.background = bg; r.shadowMap.autoUpdate = auto; r.setRenderTarget(to);
  }
  update(hide = []) {
    if (!this.every || (!this.fresh && ++this.n % this.every)) return; const r = this.r, was = hide.map((o) => o.visible), auto = r.shadowMap.autoUpdate, to = r.getRenderTarget(); hide.forEach((o) => (o.visible = false)); r.shadowMap.autoUpdate = false; env.uEnv.value = null; // nothing may look at the picture while it is being drawn
    for (const i of this.fresh ? [0, 1, 2, 3, 4, 5] : [(this.face = ((this.face ?? 0) + 1) % 6)]) { r.setRenderTarget(this.rt, i); r.render(this.scene, this.cc.children[i]); }
    this.fresh = false; env.uEnv.value = this.rt.texture; r.shadowMap.autoUpdate = auto; hide.forEach((o, i) => (o.visible = was[i])); r.setRenderTarget(to);
  }
}

// ---------------------------------------------------------------- bump maps
/** Turn a height function h(u, v), 0 to 1, into a normal map. `deep` is how steep it looks. Edges wrap unless told otherwise. */
export function bumps(w, h, fn, deep = 2, o = {}) {
  const H = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = fn((x + .5) / w, (y + .5) / h);
  const [k, c] = cv(w, h), im = c.createImageData(w, h), d = im.data, wrap = o.wrap !== false, at = (x, y) => (wrap ? H[((y + h) % h) * w + (x + w) % w] : H[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * deep * w / 128, ny = (at(x, y + 1) - at(x, y - 1)) * deep * w / 128, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4; d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; }
  c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(k); t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.repeat) t.repeat.set(...o.repeat); t.userData.H = H; return t;
}
const noise = (() => { const g = Float32Array.from({ length: 4096 }, () => Math.random()); return (x, y, p = 64) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (i, j) => g[(((j % p + p) % p) % 64) * 64 + ((i % p + p) % p) % 64]; return (q(X, Y) * (1 - s) + q(X + 1, Y) * s) * (1 - t) + (q(X, Y + 1) * (1 - s) + q(X + 1, Y + 1) * s) * t; }; })();

/** A sheet of steel `w` by `h` metres: a folded rim with rivets along it, and raised tread in the middle if it is walked on. Returns paint and bumps that belong together. */
export function steelSheet(w, h, tread = false) {
  const S = 420, W = Math.round(w * S), Hh = Math.round(h * S), m = .050, gap = .105, nx = Math.max(2, Math.round((w - 2 * m) / gap)), ny = Math.max(2, Math.round((h - 2 * m) / gap));
  const fn = (u, v) => {
    const x = u * w, y = v * h, ex = Math.min(x, w - x), ey = Math.min(y, h - y), e = Math.min(ex, ey); let z = .25 * step(0, .008, e) - .16 * (step(.094, .100, e) - 0);
    const dx = ex < .1 ? m : null, gx = m + Math.round((x - m) / (w - 2 * m) * nx) / nx * (w - 2 * m), gy = m + Math.round((y - m) / (h - 2 * m) * ny) / ny * (h - 2 * m); let q = 9; if (ey < .1) q = Math.hypot(x - gx, ey - m); if (dx != null) q = Math.min(q, Math.hypot(ex - dx, y - gy)); if (q < .019) z += .62 * Math.sqrt(1 - (q / .019) ** 2); else if (q < .026) z -= .10 * (1 - (q - .019) / .007);
    if (tread && e > .11) { const p = .062, a = x / p, b = y / p, i = Math.floor(a), j = Math.floor(b), f = (i + j) & 1, r = f ? 1 : -1, lx = (a - i - .5), ly = (b - j - .5), s = (lx + ly * r) * .7071, t = (lx * r - ly) * .7071, k = (s / .50) ** 2 + (t / .15) ** 2; if (k < 1) z += .42 * Math.min(1, (1 - k) * 1.8); }
    return z + noise(x * 26, y * 190) * .020;
  };
  const normalMap = bumps(W, Hh, fn, 3.4, { wrap: false }), H = normalMap.userData.H, [k, c] = cv(W, Hh), im = c.createImageData(W, Hh), d = im.data;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = y * W + x, z = H[i], lo = H[clamp(y + 3, 0, Hh - 1) * W + x], e = Math.min(x, y, W - x, Hh - y) / S, g = .80 + (noise(x * .012, y * .010) - .5) * .22 + (noise(x * .07, y * .9) - .5) * .09 + clamp((z - lo) * .45, -.34, .22) - .20 * (1 - step(0, .02, e)); d[i * 4] = 255 * clamp(g); d[i * 4 + 1] = 255 * clamp(g * 1.0); d[i * 4 + 2] = 255 * clamp(g * 1.02); d[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0); c.lineWidth = 1; for (let i = 0; i < 26 * w * h * 4; i++) { const x = Math.random() * W, y = Math.random() * Hh, a = Math.random() * 6.3, l = 8 + Math.random() * 46; c.strokeStyle = Math.random() < .6 ? 'rgba(255,255,255,.28)' : 'rgba(10,12,30,.30)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .4); c.stroke(); } // dents and scrapes of a long career
  return { map: tex(k), normalMap };
}
/** A rope of three strands, really twisted together: the strands are in the shape, the yarns that make them up are in the bump map. Runs along x, `r` is the radius at the fattest. */
export function ropeTwist(len, r) {
  const N = 3, lay = .20, R = 15, L = Math.round(len / .0145), pos = [], nor = [], uv = [], idx = [], turn = (x) => x / lay * Math.PI * 2;
  // three round strands side by side: how far out is the surface at this angle?
  const sr = r * .56, sc = r - sr, out = (a) => { const q = ((a % (Math.PI * 2 / N)) + Math.PI * 2 / N) % (Math.PI * 2 / N) - Math.PI / N, d = sc * Math.sin(q); return sc * Math.cos(q) + Math.sqrt(Math.max(0, sr * sr - d * d)); };
  const at = (x, a) => { const k = out(a - turn(x)); return V(x, Math.cos(a) * k, Math.sin(a) * k); };
  for (let i = 0; i <= L; i++) for (let j = 0; j <= R; j++) { const x = (i / L - .5) * len, a = j / R * Math.PI * 2 + turn(x), p = at(x, a), e = .0012, t = at(x + e, a).sub(at(x - e, a)), b = at(x, a + .05).sub(at(x, a - .05)), n = b.cross(t).normalize(); if (n.y * p.y + n.z * p.z < 0) n.negate(); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(j / R, x / lay); } // the mesh turns with the strands, so the grooves stay sharp
  for (let i = 0; i < L; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const yarn = (u, v) => Math.abs(Math.sin(Math.PI * (u * 24 + v * 9))), normalMap = bumps(256, 256, (u, v) => Math.pow(yarn(u, v), .6) * .11 + noise(u * 60, v * 60, 60) * .03, 1.6), [k, c] = cv(192, 64), im = c.createImageData(192, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 192; x++) { const u = (x + .5) / 192, q = Math.abs(fr(u * N) - .5) * 2, g = clamp(1 - .62 * step(.25, 1, 1 - q) + (yarn(u, y / 64) - .6) * .14), i = (y * 192 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255 * g; im.data[i + 3] = 255; }
  c.putImageData(im, 0, 0); return { geo, map: tex(k, { wrapS: 1000, wrapT: 1000 }), normalMap };
}
/** Stretched canvas: threads over and under, with slow ripples. One tile. */
export const canvasWeave = (repeat) => bumps(512, 512, (u, v) => { const n = 64, a = u * n, b = v * n, o = (Math.floor(a) + Math.floor(b)) & 1; return (o ? Math.sin(Math.PI * fr(a)) * .8 + .2 * Math.sin(Math.PI * fr(b)) : Math.sin(Math.PI * fr(b)) * .8 + .2 * Math.sin(Math.PI * fr(a))) * .085 + noise(u * 5, v * 5, 5) * 2.0 + noise(u * 16, v * 3, 16 * 4) * .0; }, .85, { repeat });
/** Cloth hanging in folds. */
export const folds = (repeat) => bumps(512, 128, (u, v) => { const w = u + .012 * Math.sin(v * 5 + u * 12.566); return (.5 + .5 * Math.sin(w * 6.2832 * 9 + 1.4 * Math.sin(w * 6.2832 * 2))) * (.45 + .55 * v) * .55 + noise(u * 40, v * 14, 40) * .05; }, 1.5, { repeat });
/** Padded vinyl with a seam and stitches round the edge. */
export const padded = (w, h, px = 256) => bumps(px, Math.round(px * h / w), (u, v) => { const x = u * w, y = v * h, e = Math.min(x, w - x, y, h - y), m = Math.min(w, h), s = m * .11, puff = Math.sqrt(clamp(e / (m * .30))); let z = puff * .75 - .30 * Math.exp(-(((e - s) / (m * .018)) ** 2)); const a = (Math.abs(y - h / 2) > Math.abs(x - w / 2) * h / w ? x : y) / (m * .07); if (Math.abs(e - s) < m * .016 && fr(a) < .6) z += .22; return z + noise(x / m * 9, y / m * 9) * .05; }, 1.5, { wrap: false });
/** Foam floor tiles with a pebbled skin. */
export const floorTiles = (repeat) => bumps(512, 512, (u, v) => { const e = Math.min(u, v, 1 - u, 1 - v); return .55 * step(0, .012, e) + noise(u * 96, v * 96, 64) * .10 + noise(u * 7, v * 7, 7) * .07; }, 1.4, { repeat });
export const brushed = (repeat) => bumps(256, 64, (u, v) => noise(u * 64, v * 2, 64) * .10 + noise(u * 9, v * 2, 9) * .08, 1.2, { repeat });
export const woodGrain = (repeat) => bumps(512, 256, (u, v) => { const y = v * 14 + noise(u * 4, v * 6, 4) * 2.2; return Math.pow(Math.abs(Math.sin(y * Math.PI)), .4) * .16 + noise(u * 12, v * 128, 12) * .10; }, 1.3, { repeat });
