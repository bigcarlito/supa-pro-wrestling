// The building: ring, ropes, crowd, stage, screen and lights. Mat surface is y = 0.
import * as THREE from 'three';
import { matTexture, apronTexture, signAtlas, logoCanvas, cv, tex, badge, star } from './art.js';
import { toon } from '../model/toon.js';
import { Furniture } from './furniture.js';
import { Rig } from './rig.js';
import { shiny, ropeTwist, canvasWeave, folds, padded, floorTiles, brushed, PLANES, mirrored } from './surface.js';
import { pools, soft, MAX_POOLS } from './shade.js';

export const RING = { half: 2.82, ropes: 3.02, post: 3.18, floor: -1.12, heights: [.50, .88, 1.26] };
const lam = (o) => new THREE.MeshLambertMaterial(o);

const SHIRTS = ['#e01f2d', '#ffc61a', '#2a7cf0', '#f2f2f2', '#16b47e', '#ff5aa8', '#7d44f0', '#ff7a1a', '#2a2d40', '#b9c2d6', '#0fa3b8', '#8a1a2c'], SKINS = ['#ffffff', '#ffffff', '#ffffff', '#f6e0d2', '#e2bfae', '#cfa695']; // skins multiply the painted one
// one entry per fan in models/fans.webp: how common, how big (kids stand on their seats in the front row)
const FANS = [[5, 1], [5, 1], [5, 1], [5, 1], [6, 1], [6, 1], [4, .8], [4, .84], [2, 1.05], [4, 1], [2, .95], [3, .92], [3, .88], [4, 1], [4, .95], [4, 1]];

function ropeMaterial(color, u, twist) {
  const m = lam({ color, emissive: color, emissiveIntensity: .14, emissiveMap: twist.map, map: twist.map, normalMap: twist.normalMap });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform vec3 uPush;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float L = ${RING.ropes.toFixed(2)}; float x = position.x; float t = x < uPush.x ? (x + L) / (uPush.x + L) : (L - x) / (L - uPush.x);
    t = clamp(t, 0.0, 1.0); transformed.z += uPush.y * (t * t * (3.0 - 2.0 * t) * .45 + t * .55); transformed.y += uPush.z * t;`); };
  m.customProgramCacheKey = () => 'rope'; return shiny(m, { k: .07, edge: .25, blur: 3.2 });
}

export class Arena {
  constructor(scene, { crowd = 3400 } = {}) {
    this.scene = scene; const g = this.g = new THREE.Group(); scene.add(g); this.t = 0; this.hype = .25; this.hypeTarget = .25; this.mode = 'match';
    scene.background = new THREE.Color('#05030f'); scene.fog = new THREE.Fog('#0a0624', 15, 46);
    this.ring(); this.floor(); this.crowd(crowd); this.stage(); this.lights();
  }
  ring() {
    const g = this.g, R = RING, S = 3.42;
    this.dent = { value: new THREE.Vector4(0, 0, 0, 0) }; this.glow = { value: 0 };
    { const b = new THREE.Mesh(new THREE.BoxGeometry(S * 2, .8, S * 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); b.position.y = -.62; b.castShadow = true; g.add(b); } // never seen, only its shadow on the floor
    const mat = lam({ map: matTexture(), normalMap: canvasWeave([5, 5]) }); mat.onBeforeCompile = (s) => { s.uniforms.uDent = this.dent; s.uniforms.uGlowK = this.glow; s.fragmentShader = 'uniform float uGlowK; varying vec2 vAt;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float rr = length(vAt); outgoingLight *= mix(1.0, mix(.72, .38, uGlowK), smoothstep(.6, 4.6, rr));\n#include <opaque_fragment>'); s.vertexShader = 'uniform vec4 uDent; varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xy; float dr = distance(position.xy, vec2(uDent.x, -uDent.y)); transformed.z -= uDent.z * exp(-dr * dr * 1.1) + uDent.w * sin(dr * 7.0) * exp(-dr * .9);'); };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2, 56, 56), mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
    const at = apronTexture(), cloth = shiny(lam({ map: at, normalMap: folds([2, 1]) }), { k: .03, edge: .2, blur: 4.5 }); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, 1.10), cloth); const a = i * Math.PI / 2; p.position.set(Math.sin(a) * S, -.57, Math.cos(a) * S); p.rotation.y = a; g.add(mirrored(p)); const lip = new THREE.Mesh(new THREE.BoxGeometry(S * 2 + .06, .07, .07), lam({ color: '#0f2c9a' })); lip.position.set(Math.sin(a) * S, -.02, Math.cos(a) * S); lip.rotation.y = a; g.add(lip); }
    // posts & pads
    const steel = toon({ color: '#aab4cc', ao: false, spec: .4, normalMap: brushed([2, 8]), shine: [.55, .5, 1.6, .65] }), vinyl = padded(.17, .27), padC = ['#e01f2d', '#f4f6ff', '#1746d1'];
    this.corners = []; const ring = g;
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const g = new THREE.Group(); g.userData = { x: x * R.post, z: z * R.post }; ring.add(g); this.corners.push(g); g.userData.post = 1; const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 2.65, 16), steel); p.position.set(x * R.post, .22, z * R.post); p.castShadow = true; g.add(p); const cap = new THREE.Mesh(new THREE.SphereGeometry(.095, 16, 10), toon({ color: '#ffc61a', ao: false, spec: .4, shine: [.75, .5, .6, .8] })); cap.position.set(x * R.post, 1.56, z * R.post); g.add(cap);
      R.heights.forEach((h, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.17, .27, .11), toon({ color: padC[2 - i], ao: false, spec: .1, normalMap: vinyl, shine: [.07, .4, 2.6, 0] })); b.position.set(x * (R.ropes - .08), h, z * (R.ropes - .08)); b.rotation.y = Math.atan2(x, z); b.castShadow = true; g.add(b); const st = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .26, 6), steel); st.position.set(x * (R.ropes + .05), h, z * (R.ropes + .05)); st.rotation.set(Math.PI / 2, 0, -Math.atan2(x, z) * 1, 'YXZ'); st.rotation.order = 'YXZ'; st.rotation.set(Math.PI / 2, Math.atan2(x, z), 0); g.add(st); });
    }
    this.corners.forEach(mirrored);
    // ropes: four sides, each with its own spring
    this.ropes = []; const twist = ropeTwist(R.ropes * 2 - .1, .033); const caster = new THREE.CylinderGeometry(.029, .029, R.ropes * 2 - .1, 5, 1).rotateZ(Math.PI / 2), unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // plain tubes cast the ropes' shadows, which is far quicker with several lights
    
    for (let i = 0; i < 4; i++) {
      const u = { uPush: { value: new THREE.Vector3(0, 0, 0) } }, side = new THREE.Group(); side.rotation.y = i * Math.PI / 2;
      R.heights.forEach((h, j) => { const r = new THREE.Mesh(twist.geo, ropeMaterial(padC[2 - j], u, twist)); r.position.set(0, h, R.ropes); r.frustumCulled = false; side.add(mirrored(r)); const c = new THREE.Mesh(caster, unseen); c.position.copy(r.position); c.castShadow = true; side.add(c); });
      g.add(side); this.ropes.push({ u, side, v: 0, x: 0, target: 0, p: 0 });
    }
    // The ring never moves, so everything in it that casts a shadow is drawn as one piece. With several lights that saves hundreds of draws a frame.
    const pos = [], p = new THREE.Vector3(), done = []; g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || !o.castShadow) return; o.castShadow = false; if (o.material === unseen) done.push(o); const q = o.geometry.toNonIndexed().attributes.position; for (let i = 0; i < q.count; i++) { p.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld); pos.push(p.x, p.y, p.z); } }); for (const o of done) o.removeFromParent();
    const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const c = new THREE.Mesh(all, unseen); c.castShadow = true; g.add(c);
  }
  /** Fade the ropes between a close camera and the action. */
  clearRopes(cam, dt, far = 5.5, post = 2.1, look = null) { this.camZ = cam.z; for (const w of this.walls) w.visible = cam.x * w.userData.nx + cam.z * w.userData.nz < 6.3; const lk = look && [look.z, look.x, -look.z, -look.x]; this.front.visible = cam.z < 3; for (const k of this.corners) k.visible = Math.hypot(cam.x - k.userData.x, cam.z - k.userData.z) > post; const c = [cam.z, cam.x, -cam.z, -cam.x]; this.ropes.forEach((r, i) => { const want = (c[i] > RING.ropes - .25 && c[i] < far) || (lk && c[i] < RING.ropes && lk[i] > RING.ropes + .2) ? 0 : 1; r.a = (r.a ?? 1) + (want - (r.a ?? 1)) * Math.min(1, dt * 11); if (Math.abs(want - r.a) < .02) r.a = want; if (r.a === r.sa) return; r.sa = r.a; for (const m of r.side.children) { m.visible = r.a > .02; m.material.transparent = r.a < 1; m.material.opacity = r.a; } }); }
  /** World-space rope contact: pushes the nearest side outward. */
  pushRope(x, z, amt) { const ax = Math.abs(x), az = Math.abs(z), i = az > ax ? (z > 0 ? 0 : 2) : (x > 0 ? 1 : 3), r = this.ropes[i]; r.p = Math.max(-2.7, Math.min(2.7, i === 0 ? x : i === 2 ? -x : i === 1 ? -z : z)); r.target = amt; r.hold = .06; }
  floor() {
    const [k, c] = cv(1024, 1024); c.fillStyle = '#14142a'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() * 60 | 0},${Math.random() * 120 | 0},${Math.random() * .05})`; c.fillRect(Math.random() * 1024, Math.random() * 1024, 8, 8); }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), shiny(lam({ map: tex(k, { wrapS: 1000, wrapT: 1000 }) }), { k: .05, edge: .5, blur: 2.4, plane: PLANES.floor })); f.rotation.x = -Math.PI / 2; f.position.y = RING.floor - .03; f.receiveShadow = true; this.g.add(f);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 12.8), shiny(lam({ color: '#1d2a6a', normalMap: floorTiles([8, 8]) }), { k: .045, edge: .55, blur: 2.8, plane: PLANES.floor })); pad.rotation.x = -Math.PI / 2; pad.position.y = RING.floor; pad.receiveShadow = true; this.g.add(pad);
    // barricades (open at the aisle)
    const steel = toon({ color: '#8f9ab8', ao: false, spec: .4, shine: [.5, .5, 1.6, .6] }), puff = padded(3.2, .85, 512), [bk, bc] = cv(512, 128); bc.fillStyle = '#0c0a20'; bc.fillRect(0, 0, 512, 128); bc.fillStyle = '#e01f2d'; bc.fillRect(0, 0, 512, 10); bc.fillStyle = '#ffc61a'; bc.font = '700 italic 74px "Barlow Condensed"'; bc.textAlign = 'center'; bc.fillText('SUPA PRO WRESTLING', 256, 90, 480); const bt = tex(bk);
    this.walls = []; const wall = (x, z, w, a, nx = 0, nz = 0) => { const q = new THREE.Group(); q.userData = { nx, nz }; this.g.add(q); this.walls.push(q); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, .85), (this.wallMat ||= shiny(lam({ map: bt, normalMap: puff, side: THREE.DoubleSide }), { k: .035, edge: .35, blur: 3 }))); b.position.set(x, RING.floor + .5, z); b.rotation.y = a; q.add(b); const r = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, w, 6), steel); r.rotation.set(0, a, Math.PI / 2, 'YXZ'); r.position.set(x, RING.floor + .95, z); q.add(r); };
    for (let i = 0; i < 4; i++) { const p = -4.8 + i * 3.2; wall(-6.4, p, 3.2, Math.PI / 2, -1); wall(6.4, p, 3.2, -Math.PI / 2, 1); wall(p, 6.4, 3.2, Math.PI, 0, 1); if (i === 0 || i === 3) wall(p, -6.4, 3.2, 0, 0, -1); } for (const s of [-1, 1]) { wall(s * 2.45, -6.4, 1.5, 0, 0, -1); const uv = this.walls[this.walls.length - 1].children[0].geometry.attributes.uv; for (let j = 0; j < 4; j++) uv.setX(j, .03 + uv.getX(j) * .47); } // the corner pieces by the aisle say SUPA PRO
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) wall(s * 1.75, -7.85 - i * 2.9, 2.9, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    // the announcers' table and the steel steps
    const [tk, tc] = cv(512, 160); tc.fillStyle = '#0a0718'; tc.fillRect(0, 0, 512, 160); badge(tc, 256, 78, 62); tc.fillStyle = '#e01f2d'; tc.fillRect(0, 0, 512, 12); this.furniture = new Furniture(this.g, tex(tk));
    // aisle carpet
    const ca = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 14), lam({ color: '#3b1466', emissive: '#1a0838' })); ca.rotation.x = -Math.PI / 2; ca.position.set(0, RING.floor + .006, -12.6); ca.receiveShadow = true; this.g.add(ca);
    const strip = new THREE.MeshBasicMaterial({ color: '#ff3a8a' }); this.strips = strip; for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, .04, 14), strip); m.position.set(s * 1.62, RING.floor + .03, -12.6); this.g.add(m); }
  }
  crowd(n) {
    const signs = signAtlas(), sheets = 4, H = 1.36, W = H * 224 / 216, LEG = .36; // LEG: how far the jeans run on below the picture
    const atlas = new THREE.TextureLoader().load('models/fans.webp', () => this.fansIn(), undefined, () => this.fansIn()); this.ready = new Promise((ok) => (this.fansIn = ok)); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 1;
    const geo = new THREE.PlaneGeometry(W, H + LEG); geo.translate(0, (H - LEG) / 2, 0);
    const u = this.cu = { uT: { value: 0 }, uHype: { value: .3 }, uBoo: { value: 0 }, uPop: { value: 9 }, uPopK: { value: 0 }, uEdge: { value: 0 }, uWave: { value: 99 }, uMap: { value: atlas }, uTint: { value: new THREE.Color(.92, .90, 1.12) }, uDim: { value: 1 }, ...pools };
    // Every fan is one flat picture that faces the camera. Who they are (aData: fan, temperament, light, seat angle) and the mood in the building decide which of four poses they are in and how they move.
    const m = new THREE.ShaderMaterial({ uniforms: { ...u, fogColor: { value: scene_fog(this.scene).color }, fogNear: { value: 15 }, fogFar: { value: 46 } }, vertexShader: `
      attribute vec4 aData; attribute vec3 aShirt, aSkin; varying vec2 vUv, vCell; varying vec3 vShirt, vSkin; varying float vShade, vD, vX; varying vec3 vGlow; uniform vec4 uPool[${MAX_POOLS}]; uniform vec3 uPoolCol[${MAX_POOLS}]; uniform float uT, uHype, uBoo, uPop, uPopK, uEdge, uWave;
      float h1(float x){ return fract(sin(x * 91.7) * 4375.5); }
      void main(){ float ph = aData.y, a = h1(ph + 1.0), b = h1(ph + 2.0), c = h1(ph + 3.0), T = uT + ph * 50.0;
        float calm = step(.80, a) * (1.0 - step(.82, uHype));                                   // the ones who stay in their seat until it really kicks off
        float up = step(ph, uHype * 1.12 - .14) * (1.0 - calm);                                  // on their feet and cheering
        float beat = sin(T * (4.5 + 3.5 * b));
        float clap = step(.45 - uHype * .75, sin(T * (.22 + .3 * c) + a * 6.3)) * step(.25, c);   // polite applause comes and goes
        float pose = clap;
        pose = mix(pose, b < .45 ? 2.0 : b < .75 ? (sin(T * 2.1) > -.1 ? 2.0 : 1.0) : (beat > -.2 ? 2.0 : 0.0), up); // arms up, or up and clapping, or pumping fists
        float boo = step(c, uBoo * .9) ; pose = mix(pose, 3.0, boo); up *= 1.0 - boo;
        float w = abs(mod(aData.w - uWave + 3.14159, 6.28318) - 3.14159); w = uWave < 50.0 ? smoothstep(.42, .05, w) * (1.0 - calm) : 0.0; if (w > .3) pose = 2.0; // the wave
        float edge = uEdge * step(.15, a) * (1.0 - up); if (edge > .5 && boo < .5) pose = b < .25 ? 1.0 : 0.0;
        float jump = abs(sin(T * (3.4 + 2.2 * b))) * up * (.05 + .17 * uHype) * (.5 + a);
        float pt = max(0.0, uPop - b * .16); jump += uPopK * exp(-pt * 3.2) * abs(sin(pt * 7.5)) * .34 * (.4 + a) * (1.0 - calm);
        float stand = (up * .20 + w * .30 + edge * .16 + boo * .08) - calm * .16;
        float clapNow = step(.5, pose) * step(pose, 1.5), booNow = step(2.5, pose);
        vec2 p = position.xy * instanceMatrix[0][0] * (.90 + .20 * h1(ph + 4.0)); float hi = clamp(position.y / ${H.toFixed(2)}, 0.0, 1.0);
        p.x *= 1.0 + clapNow * .05 * sin(T * 17.0) * smoothstep(.2, .4, hi) * smoothstep(.75, .5, hi) * 2.0;
        p.y += clapNow * .012 * sin(T * 17.0) + booNow * .035 * abs(sin(T * 6.5)) + .008 * sin(T * 1.9) * hi;
        p.x += hi * (sin(T * (.7 + .5 * b)) * .035 + up * sin(T * (2.3 + b)) * .07 + booNow * sin(T * 3.2) * .03);
        p.y *= 1.0 - .05 * up * max(0.0, -beat) * hi;
        float flip = h1(ph + 5.0) > .5 ? 1.0 : -1.0;
        vCell = vec2(floor(pose + .5) + 4.0 * floor(aData.x / 4.0 + .01), 3.0 - mod(aData.x, 4.0)); vUv = vec2(uv.x, position.y / ${H.toFixed(2)}); if (flip < 0.0) vUv.x = 1.0 - vUv.x; vX = abs(position.x);
        vec4 s = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - s.xyz));
        vGlow = vec3(0.0); for (int i = 0; i < ${MAX_POOLS}; i++) { float q = distance(s.xyz + vec3(0.0, .6, 0.0), uPool[i].xyz) / uPool[i].w; vGlow += uPoolCol[i] * exp(-q * q * 1.6); } vShade = aData.z; vShirt = aShirt; vSkin = aSkin;
        vec4 mv = viewMatrix * vec4(s.xyz + r * p.x + vec3(0.0, p.y + jump + stand, 0.0), 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint, fogColor; uniform float fogNear, fogFar, uDim; varying vec2 vUv, vCell; varying vec3 vShirt, vSkin; varying float vShade, vD, vX; varying vec3 vGlow;
      void main(){ vec2 q = vec2(clamp(vUv.x, .01, .99), clamp(vUv.y, .012, .99)); float legs = smoothstep(.0, -.2, vUv.y); if (vUv.y < .012 && vX > .30) discard;
        vec2 g = vec2(${(4 * sheets).toFixed(1)}, 8.0), at = (floor(vCell + .01) + q) / g; vec4 t = texture2D(uMap, at + vec2(0.0, .5)); if (t.a < mix(.5, .32, smoothstep(6.0, 16.0, vD))) discard;
        vec3 k = texture2D(uMap, at).rgb, c = t.rgb; c = mix(c, vShirt * k.g * 1.9, k.r); c *= mix(vec3(1.0), vSkin, k.b); c *= 1.0 - .75 * legs;
        c *= vShade * (uTint * uDim + vGlow); c = mix(c, fogColor, smoothstep(fogNear, fogFar, vD) * .9); gl_FragColor = vec4(c, 1.0); }` });
    const seats = [], front = [], M = new THREE.Matrix4(), R = Math.random, bag = FANS.flatMap(([n], i) => Array(n).fill(i)), recent = []; // nobody sits right by their twin
    const pick = () => { let k; do k = bag[R() * bag.length | 0]; while (recent.includes(k)); recent.push(k); if (recent.length > 4) recent.shift(); return k; };
    // `front` sits where the TV camera stands, so it is only shown from the other side
    for (let row = 0; row < 24; row++) { const d = 7.3 + row * .92, y = row < 4 ? RING.floor + row * .04 : RING.floor + (row - 3) * .46, step = .70; for (let side = 0; side < 4; side++) for (let q = -d + (row % 2) * .35; q < d; q += step) { let x = side % 2 ? (side === 1 ? d : -d) : q, z = side % 2 ? q : (side === 0 ? d : -d); if (z < 0 && Math.abs(x) < 3.2) continue; if (z < -15.5 && Math.abs(x) < 9.5) continue; const k = pick(), up = row ? 0 : .2 + (1 - FANS[k][1]) * 1.1; (z > 6 && row < 12 && Math.abs(x) < 7 && row > 0 ? front : seats).push([x + (R() - .5) * .16, y + up, z + (R() - .5) * .16, d, k]); } }
    seats.sort((a, b) => a[3] - b[3] + (R() - .5) * 9); const N = Math.min(n, seats.length), col = new THREE.Color();
    const fill = (g, seats, N) => { const im = new THREE.InstancedMesh(g, m, N), data = new Float32Array(N * 4), shirt = new Float32Array(N * 3), skin = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { const s = seats[i]; const z = FANS[s[4]][1]; M.makeScale(z, z, z).setPosition(s[0], s[1], s[2]); im.setMatrixAt(i, M); data.set([s[4], R(), Math.max(.16, .92 - (s[3] - 7.3) * .040) * (.8 + R() * .3), Math.atan2(s[0], s[2])], i * 4); col.set(SHIRTS[R() * SHIRTS.length | 0]).toArray(shirt, i * 3); col.set(SKINS[R() * SKINS.length | 0]).toArray(skin, i * 3); }
      for (const [k, v, w] of [['aData', data, 4], ['aShirt', shirt, 3], ['aSkin', skin, 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, w)); im.frustumCulled = false; this.g.add(im); return im; };
    this.im = fill(geo, seats, N); this.front = fill(geo.clone(), front, front.length); this.front.visible = false;
    // risers
    const rm = lam({ color: '#0c0820' }); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(64, 22), rm); p.rotation.order = 'YXZ'; const a = i * Math.PI / 2; p.rotation.set(-Math.PI / 2 + .463, a, 0); p.position.set(Math.sin(a) * 20.6, RING.floor + 4.55, Math.cos(a) * 20.6); if (i === 2) { p.visible = false; } this.g.add(p); }
    // signs
    this.signs = []; for (let i = 0; i < 34; i++) { const s = seats[(Math.random() * 900) | 0]; const q = new THREE.PlaneGeometry(.95, .58), ux = (i % 4) / 4, uy = 1 - ((i >> 2) % 4 + 1) / 4; const uv = q.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, ux + uv.getX(j) / 4, uy + uv.getY(j) / 4); const mm = new THREE.Mesh(q, this.signMat ||= lam({ map: signs, emissive: '#ffffff', emissiveMap: signs, emissiveIntensity: .22, side: THREE.DoubleSide })); mm.position.set(s[0], s[1] + 1.70, s[2]); mm.lookAt(0, 1, 0); mm.userData = { y: s[1] + 1.64, ph: Math.random() * 9 }; this.g.add(mm); this.signs.push(mm); }
    // flash bulbs
    const fn = 90, fp = new Float32Array(fn * 3); this.fa = new Float32Array(fn); for (let i = 0; i < fn; i++) { const s = seats[(Math.random() * seats.length) | 0]; fp.set([s[0], s[1] + 1.2, s[2]], i * 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('a', new THREE.BufferAttribute(this.fa, 1)); this.flashes = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float v; void main(){ v = a; vec4 m = modelViewMatrix * vec4(position,1.0); gl_PointSize = 260.0 * a / -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float v; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); float s = max(0.0, 1.0 - d) + max(0.0, 1.0 - abs(p.x * p.y) * 40.0) * max(0.0, 1.0 - d) ; gl_FragColor = vec4(vec3(.85,.92,1.0) * s * v * 2.0, s * v); }' })); this.flashes.frustumCulled = false; this.g.add(this.flashes); this.flashRate = 1;
  }
  stage() {
    const g = new THREE.Group(); g.position.set(0, RING.floor, -20.2); this.g.add(g);
    const dark = lam({ color: '#120a2a' }), deck = new THREE.Mesh(new THREE.BoxGeometry(17, .5, 4), lam({ color: '#241046' })); deck.position.y = .25; deck.receiveShadow = true; g.add(deck);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), dark); back.position.set(0, 8, -2.4); g.add(back);
    // chrome gateway
    const ch = toon({ color: '#b9c8f0', ao: false, spec: .5, shade: [.2, .2, .5], shine: [.6, .4, 1, .7] }), gold = toon({ color: '#ffc61a', ao: false, spec: .5, shade: [.5, .25, .15], shine: [.6, .4, 1, .7] });
    for (const s of [1, -1]) { for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.5 - i * .9, .5), i % 2 ? gold : ch); p.position.set(s * (2.3 + i * .85), (4.5 - i * .9) / 2 + .4, -.6 - i * .2); p.rotation.z = -s * .10; g.add(p); } }
    // big screen
    const [k, c] = cv(1024, 512); this.screen = { k, c, tex: tex(k) }; const sc = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 4.6), new THREE.MeshBasicMaterial({ map: this.screen.tex, fog: false, color: '#c8c8c8' })); sc.position.set(0, 7.1, -1.2); g.add(sc); const fr = new THREE.Mesh(new THREE.BoxGeometry(9.7, 5.1, .3), ch); fr.position.set(0, 7.1, -1.42); g.add(fr);
    for (const s of [1, -1]) { const [bk, bc] = cv(256, 512); const gr = bc.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#e01f2d'); gr.addColorStop(1, '#5a0a3a'); bc.fillStyle = gr; bc.fillRect(0, 0, 256, 512); star(bc, 128, 160, 100, '#ffc61a'); bc.fillStyle = '#fff'; bc.font = '150px "Dela Gothic One"'; bc.textAlign = 'center'; bc.save(); bc.translate(128, 380); bc.scale(.62, 1); bc.fillText('SPW', 0, 0); bc.restore(); const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), new THREE.MeshBasicMaterial({ map: tex(bk), color: '#8a8a8a' })); b.position.set(s * 7.4, 5.4, -1.3); g.add(b); }
    const [pk, pc] = cv(256, 256), pg = pc.createRadialGradient(128, 190, 8, 128, 170, 170); pg.addColorStop(0, '#ffffff'); pg.addColorStop(.35, '#b8b8b8'); pg.addColorStop(1, '#141414'); pc.fillStyle = pg; pc.fillRect(0, 0, 256, 256); pc.globalAlpha = .35; pc.translate(128, 190); for (let i = 0; i < 20; i++) { pc.rotate(Math.PI / 10); pc.fillStyle = i % 2 ? '#fff' : '#000'; pc.beginPath(); pc.moveTo(0, 0); pc.lineTo(300, -16); pc.lineTo(300, 16); pc.fill(); } this.portal = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.0), new THREE.MeshBasicMaterial({ map: tex(pk), color: '#6a3aff', transparent: true, opacity: .8 })); this.portal.position.set(0, 2.5, -2.2); g.add(this.portal);
    this.showLogo();
  }
  showLogo() { const { k, c, tex: t } = this.screen, g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#0a0a3c'); g.addColorStop(.6, '#1a3ad0'); g.addColorStop(1, '#6ab8ff'); c.fillStyle = g; c.fillRect(0, 0, 1024, 512); c.globalAlpha = .25; for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? '#fff' : '#38a0ff'; c.save(); c.translate(512, 256); c.rotate(i * Math.PI / 9); c.fillRect(0, -10, 900, 26); c.restore(); } c.globalAlpha = 1; c.drawImage(logoCanvas(), 100, 72, 824, 365); t.needsUpdate = true; }
  showName(def, sub) { const { c, tex: t } = this.screen, g = c.createLinearGradient(0, 0, 1024, 512); g.addColorStop(0, def.color2); g.addColorStop(1, '#0a0718'); c.fillStyle = g; c.fillRect(0, 0, 1024, 512); c.globalAlpha = .5; for (let i = 0; i < 9; i++) { c.fillStyle = def.color; c.beginPath(); c.moveTo(i * 150 - 200, 512); c.lineTo(i * 150 - 140, 512); c.lineTo(i * 150 + 120, 0); c.lineTo(i * 150 + 60, 0); c.fill(); } c.globalAlpha = 1; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = '#0a0714'; c.lineWidth = 22; c.lineJoin = 'round'; c.font = '190px "Dela Gothic One"'; c.strokeText(def.short, 512, 300, 940); c.fillText(def.short, 512, 300, 940); c.font = 'italic 800 64px "Barlow Condensed"'; c.lineWidth = 12; c.strokeText((sub || def.nick || '').toUpperCase(), 512, 410, 940); c.fillStyle = def.color; c.fillText((sub || def.nick || '').toUpperCase(), 512, 410, 940); t.needsUpdate = true; }
  lights() {
    const s = this.scene; this.hemi = new THREE.HemisphereLight('#c4d6ff', '#2c4bb8', .95); s.add(this.hemi);
    // the ring lights: the same strength from every side, so nobody has one dark shadow but several faint ones. 4 or 6 are on, see `detail`.
    this.keys = [...Array(6)].map(() => { const k = new THREE.DirectionalLight('#fff1d8', .7); k.shadow.bias = -.0006; k.shadow.normalBias = .03; s.add(k, k.target); return k; });
    this.fill = new THREE.DirectionalLight('#7fb0ff', .75); this.fill.position.set(4, 3, 4); s.add(this.fill);
    this.rimA = new THREE.DirectionalLight('#ff4aa8', .55); this.rimA.position.set(-6, 4, -7); s.add(this.rimA); this.rimB = new THREE.DirectionalLight('#38d0ff', .55); this.rimB.position.set(6, 4, -7); s.add(this.rimB);
    this.rig = new Rig(this.g, s, pools); this.detail(1);
    this.spot = new THREE.SpotLight('#ffffff', 0, 40, .16, .5, 0); this.spot.position.set(0, 13, 6); s.add(this.spot, this.spot.target);
  }
  /** Shadows are sharpest over the ring, so they only stretch to the floor when someone is down there. */
  wide(on) { if (on === !!this.isWide) return; this.isWide = on; this.aim(); }
  /** Size every ring light's shadow to what is being fought on: the ring, or the ring and the floor around it. */
  aim() { const v = this.isWide ? 7.2 : 4.4; for (const k of this.keys) { Object.assign(k.shadow.camera, { left: -v, right: v, top: v, bottom: -v, near: 2, far: 20 }); k.shadow.camera.updateProjectionMatrix(); soft(k, this.softness); k.shadow.needsUpdate = true; } }
  /** 0: light and quick. 1: soft shadows and coloured spotlights. 2: the same with finer shadows. */
  detail(n, one = false) {
    this.softness = n ? .026 : 0; this.rig.detail(n > 0); const N = this.lamps = one ? 1 : n > 1 ? 6 : 4, q = n > 1 || one ? 2048 : 1024;
    this.keys.forEach((k, i) => { const a = (i + .5) / N * Math.PI * 2 + .22; k.visible = i < N; k.userData.floorOnly = i % 2 === 1; k.shadow.autoUpdate = i % 2 === 0; k.castShadow = i < N; one ? k.position.set(-4.3, 9, 1.9) : k.position.set(Math.sin(a) * 6.3, 9, Math.cos(a) * 6.3); const m = k.shadow; if (m.mapSize.x !== q) { m.mapSize.set(q, q); m.map?.dispose(); m.map = null; } }); this.aim();
  }
  /** mode: match | entrance | dark | celebrate */
  setMode(m, color) { this.mode = m; this.cue = null; this.accent = new THREE.Color(color || '#ff3a8a'); }
  impact(x, z, p) { this.dent.value.set(x, z, .085 * p, 0); this.dv = .5 * p; for (const r of this.ropes) r.v += (Math.random() - .3) * 1.1 * p; }
  roar(v) { this.hype = Math.min(1, Math.max(this.hype, v)); }
  /** The crowd turns on someone. */
  boo(v) { this.booed = Math.min(1, Math.max(this.booed || 0, v)); }
  /** Out of their seats, all at once. */
  pop(k) { const u = this.cu; if (u.uPop.value > .5 || k > u.uPopK.value) { u.uPop.value = 0; u.uPopK.value = Math.min(1.2, k); } }
  /** Leaning in, holding their breath, for a near fall. */
  hush(t) { this.edge = t; }
  update(dt) {
    this.t += dt; const t = this.t, m = this.mode, ent = m === 'entrance', cel = m === 'celebrate';
    this.hype += (this.hypeTarget - this.hype) * Math.min(1, dt * .55); this.cu.uT.value = t; this.cu.uHype.value = this.hype;
    { const u = this.cu; this.booed = Math.max(0, (this.booed || 0) - dt * .42); u.uBoo.value = Math.min(1, this.booed * 1.4); u.uPop.value += dt; this.edge = Math.max(0, (this.edge || 0) - dt); u.uEdge.value += ((this.edge > 0 ? 1 : 0) - u.uEdge.value) * Math.min(1, dt * 9);
      if (this.wave == null) { this.lull = (this.lull ?? 14) - dt * (this.hype < .55 ? 1 : .3); if (this.lull < 0 && m === 'match') this.wave = 0; } else if ((this.wave += dt * 1.7) > Math.PI * 4) { this.wave = null; this.lull = 30 + Math.random() * 30; } u.uWave.value = this.wave == null ? 99 : this.wave % (Math.PI * 2); }
    const L = (o, k, v, r = 3) => { o[k] += (v - o[k]) * Math.min(1, dt * r); };
    this.turn = !this.turn; this.keys.forEach((k, i) => { if (i % 2 && (i >> 1) % 2 === +this.turn) k.shadow.needsUpdate = true; }); // every other light only shades the floor, and takes turns
    const cue = m === 'match' ? this.cue : null, K = this.rig.update(dt, cue ? cue.k : m, cue ? cue.col && (this.cc ||= new THREE.Color()).set(cue.col) : m === 'match' ? null : this.accent, cue?.at); this.hemi.intensity = K.hemi; for (const k of this.keys) k.intensity = K.key * 1.08 / this.lamps * (1 + K.flare * .12); this.fill.intensity = K.fill; this.cu.uDim.value = K.house * (1 + K.flare * .5); L(this.spot, 'intensity', ent ? 3.4 : 0, 5); this.glow.value += ((cue && cue.k !== 'supa' ? 1 : 0) - this.glow.value) * Math.min(1, dt * 5);
    const ac = this.accent || this.strips.color; if (ent || cel) { this.rimA.color.lerp(ac, dt * 3); this.strips.color.lerp(ac, dt * 3); this.portal.material.color.lerp(ac, dt * 3); L(this.rimA, 'intensity', 1.4); } else { this.rimA.color.lerp(_pink, dt * 2); L(this.rimA, 'intensity', .55); }
    this.portal.material.opacity = .55 + Math.sin(t * 6) * .18;
    const d = this.dent.value; d.z *= Math.exp(-dt * 9); this.dv = (this.dv || 0) * Math.exp(-dt * 5); d.w = Math.sin(t * 42) * .035 * this.dv;
    for (const r of this.ropes) { if (r.hold > 0) { r.hold -= dt; r.v = (r.target - r.x) * 22; } else { r.v += (-r.x * 420 - r.v * 6.5) * dt; } r.x += r.v * dt; r.x = Math.max(-.4, Math.min(.75, r.x)); r.u.uPush.value.set(r.p, r.x, Math.sin(t * 50) * r.v * .004); }
    for (const s of this.signs) s.visible = !(this.camZ > 6.5 && s.position.z > 6.5); for (const s of this.signs) s.position.y = s.userData.y + Math.abs(Math.sin(t * 3 + s.userData.ph)) * .22 * (.3 + this.hype);
    let rate = (this.flashRate * (.6 + this.hype * 9) + (ent ? 14 : 0)) * dt; while (rate > 0) { if (Math.random() < rate) this.fa[(Math.random() * this.fa.length) | 0] = .7 + Math.random() * .5; rate -= 1; } for (let i = 0; i < this.fa.length; i++) this.fa[i] *= Math.exp(-dt * 13); this.flashes.geometry.attributes.a.needsUpdate = true;
  }
}
const _pink = new THREE.Color('#ff4aa8'); const scene_fog = (s) => s.fog;
