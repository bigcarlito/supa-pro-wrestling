// The building: ring, ropes, crowd, stage, screen and lights. Mat surface is y = 0.
import * as THREE from 'three';
import { matTexture, apronTexture, crowdAtlas, signAtlas, logoCanvas, cv, tex, badge, star } from './art.js';
import { toon } from '../model/toon.js';

export const RING = { half: 2.82, ropes: 3.02, post: 3.18, floor: -1.12, heights: [.50, .88, 1.26] };
const lam = (o) => new THREE.MeshLambertMaterial(o);

function ropeMaterial(color, u) {
  const m = lam({ color, emissive: color, emissiveIntensity: .16 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform vec3 uPush;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float L = ${RING.ropes.toFixed(2)}; float x = position.x; float t = x < uPush.x ? (x + L) / (uPush.x + L) : (L - x) / (L - uPush.x);
    t = clamp(t, 0.0, 1.0); transformed.z += uPush.y * (t * t * (3.0 - 2.0 * t) * .45 + t * .55); transformed.y += uPush.z * t;`); };
  m.customProgramCacheKey = () => 'rope'; return m;
}

export class Arena {
  constructor(scene, { crowd = 3400 } = {}) {
    this.scene = scene; const g = this.g = new THREE.Group(); scene.add(g); this.t = 0; this.hype = .25; this.hypeTarget = .25; this.mode = 'match';
    scene.background = new THREE.Color('#05030f'); scene.fog = new THREE.Fog('#0a0624', 15, 46);
    this.ring(); this.floor(); this.crowd(crowd); this.stage(); this.lights();
  }
  ring() {
    const g = this.g, R = RING, S = 3.42;
    this.dent = { value: new THREE.Vector4(0, 0, 0, 0) };
    const mat = lam({ map: matTexture() }); mat.onBeforeCompile = (s) => { s.uniforms.uDent = this.dent; s.vertexShader = 'uniform vec4 uDent;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat dr = distance(position.xy, vec2(uDent.x, -uDent.y)); transformed.z -= uDent.z * exp(-dr * dr * 1.1) + uDent.w * sin(dr * 7.0) * exp(-dr * .9);'); };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2, 56, 56), mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
    const at = apronTexture(); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, 1.10), lam({ map: at })); const a = i * Math.PI / 2; p.position.set(Math.sin(a) * S, -.57, Math.cos(a) * S); p.rotation.y = a; g.add(p); const lip = new THREE.Mesh(new THREE.BoxGeometry(S * 2 + .06, .07, .07), lam({ color: '#0f2c9a' })); lip.position.set(Math.sin(a) * S, -.02, Math.cos(a) * S); lip.rotation.y = a; g.add(lip); }
    // posts & pads
    const steel = toon({ color: '#aab4cc', ao: false, spec: .8 }), padC = ['#e01f2d', '#f4f6ff', '#1746d1'];
    this.corners = []; const ring = g;
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const g = new THREE.Group(); g.userData = { x: x * R.post, z: z * R.post }; ring.add(g); this.corners.push(g); const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 2.65, 16), steel); p.position.set(x * R.post, .22, z * R.post); p.castShadow = true; g.add(p); const cap = new THREE.Mesh(new THREE.SphereGeometry(.095, 16, 10), toon({ color: '#ffc61a', ao: false, spec: .8 })); cap.position.set(x * R.post, 1.56, z * R.post); g.add(cap);
      R.heights.forEach((h, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.17, .27, .11), toon({ color: padC[2 - i], ao: false, spec: .25 })); b.position.set(x * (R.ropes - .08), h, z * (R.ropes - .08)); b.rotation.y = Math.atan2(x, z); b.castShadow = true; g.add(b); const st = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .26, 6), steel); st.position.set(x * (R.ropes + .05), h, z * (R.ropes + .05)); st.rotation.set(Math.PI / 2, 0, -Math.atan2(x, z) * 1, 'YXZ'); st.rotation.order = 'YXZ'; st.rotation.set(Math.PI / 2, Math.atan2(x, z), 0); g.add(st); });
    }
    // ropes: four sides, each with its own spring
    this.ropes = [];
    for (let i = 0; i < 4; i++) {
      const u = { uPush: { value: new THREE.Vector3(0, 0, 0) } }, side = new THREE.Group(); side.rotation.y = i * Math.PI / 2;
      R.heights.forEach((h, j) => { const geo = new THREE.CylinderGeometry(.024, .024, R.ropes * 2 - .1, 7, 40); geo.rotateZ(Math.PI / 2); const r = new THREE.Mesh(geo, ropeMaterial(padC[2 - j], u)); r.position.set(0, h, R.ropes); r.castShadow = true; r.frustumCulled = false; side.add(r); });
      g.add(side); this.ropes.push({ u, side, v: 0, x: 0, target: 0, p: 0 });
    }
    // steel steps
    for (const [x, z, a] of [[-1, 1, Math.PI / 4 * 0], [1, -1, 0]]) { const s = new THREE.Group(); [[.9, .75], [.45, .38]].forEach(([d, h], i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.95, h, .45), steel); b.position.set(0, h / 2, i * .45); s.add(b); }); s.position.set(x * 3.0, R.floor, z * 3.75); s.rotation.y = z > 0 ? 0 : Math.PI; g.add(s); }
  }
  /** Fade the ropes between a close camera and the action. */
  clearRopes(cam, dt, far = 5.5, post = 2.1, look = null) { this.camZ = cam.z; for (const w of this.walls) w.visible = cam.x * w.userData.nx + cam.z * w.userData.nz < 6.3; const lk = look && [look.z, look.x, -look.z, -look.x]; this.front.visible = cam.z < 3; for (const k of this.corners) k.visible = Math.hypot(cam.x - k.userData.x, cam.z - k.userData.z) > post; const c = [cam.z, cam.x, -cam.z, -cam.x]; this.ropes.forEach((r, i) => { const want = (c[i] > RING.ropes - .25 && c[i] < far) || (lk && c[i] < RING.ropes && lk[i] > RING.ropes + .2) ? 0 : 1; r.a = (r.a ?? 1) + (want - (r.a ?? 1)) * Math.min(1, dt * 11); if (Math.abs(want - r.a) < .02) r.a = want; if (r.a === r.sa) return; r.sa = r.a; for (const m of r.side.children) { m.visible = r.a > .02; m.material.transparent = r.a < 1; m.material.opacity = r.a; } }); }
  /** World-space rope contact: pushes the nearest side outward. */
  pushRope(x, z, amt) { const ax = Math.abs(x), az = Math.abs(z), i = az > ax ? (z > 0 ? 0 : 2) : (x > 0 ? 1 : 3), r = this.ropes[i]; r.p = Math.max(-2.7, Math.min(2.7, i === 0 ? x : i === 2 ? -x : i === 1 ? -z : z)); r.target = amt; r.hold = .06; }
  floor() {
    const [k, c] = cv(1024, 1024); c.fillStyle = '#14142a'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() * 60 | 0},${Math.random() * 120 | 0},${Math.random() * .05})`; c.fillRect(Math.random() * 1024, Math.random() * 1024, 8, 8); }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), lam({ map: tex(k, { wrapS: 1000, wrapT: 1000 }) })); f.rotation.x = -Math.PI / 2; f.position.y = RING.floor - .03; f.receiveShadow = true; this.g.add(f);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 12.8), lam({ color: '#1d2a6a' })); pad.rotation.x = -Math.PI / 2; pad.position.y = RING.floor; pad.receiveShadow = true; this.g.add(pad);
    // barricades (open at the aisle)
    const steel = toon({ color: '#8f9ab8', ao: false, spec: .6 }), [bk, bc] = cv(512, 128); bc.fillStyle = '#0c0a20'; bc.fillRect(0, 0, 512, 128); bc.fillStyle = '#e01f2d'; bc.fillRect(0, 0, 512, 10); bc.fillStyle = '#ffc61a'; bc.font = '700 italic 74px "Barlow Condensed"'; bc.textAlign = 'center'; bc.fillText('SUPA PRO WRESTLING', 256, 90, 480); const bt = tex(bk);
    this.walls = []; const wall = (x, z, w, a, nx = 0, nz = 0) => { const q = new THREE.Group(); q.userData = { nx, nz }; this.g.add(q); this.walls.push(q); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, .85), lam({ map: bt, side: THREE.DoubleSide })); b.position.set(x, RING.floor + .5, z); b.rotation.y = a; q.add(b); const r = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, w, 6), steel); r.rotation.set(0, a, Math.PI / 2, 'YXZ'); r.position.set(x, RING.floor + .95, z); q.add(r); };
    for (let i = 0; i < 4; i++) { const p = -4.8 + i * 3.2; wall(-6.4, p, 3.2, Math.PI / 2, -1); wall(6.4, p, 3.2, -Math.PI / 2, 1); wall(p, 6.4, 3.2, Math.PI, 0, 1); if (i === 0 || i === 3) wall(p, -6.4, 3.2, 0, 0, -1); }
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) wall(s * 1.75, -7.85 - i * 2.9, 2.9, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    // broadcast table
    const t = new THREE.Group(); const [tk, tc] = cv(512, 160); tc.fillStyle = '#0a0718'; tc.fillRect(0, 0, 512, 160); badge(tc, 256, 78, 62); tc.fillStyle = '#e01f2d'; tc.fillRect(0, 0, 512, 12); const box = new THREE.Mesh(new THREE.BoxGeometry(2.3, .78, .7), lam({ map: tex(tk) })); box.position.y = .39; t.add(box);
    for (const x of [-.55, .55]) { const mon = new THREE.Mesh(new THREE.BoxGeometry(.36, .28, .3), lam({ color: '#20222e' })); mon.position.set(x, .92, 0); t.add(mon); const sc = new THREE.Mesh(new THREE.PlaneGeometry(.3, .22), new THREE.MeshBasicMaterial({ color: '#59b0ff' })); sc.position.set(x, .92, -.155); sc.rotation.y = Math.PI; t.add(sc); }
    t.position.set(-5.85, RING.floor, .6); t.rotation.y = Math.PI / 2; this.g.add(t);
    // aisle carpet
    const ca = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 14), lam({ color: '#3b1466', emissive: '#1a0838' })); ca.rotation.x = -Math.PI / 2; ca.position.set(0, RING.floor + .006, -12.6); ca.receiveShadow = true; this.g.add(ca);
    const strip = new THREE.MeshBasicMaterial({ color: '#ff3a8a' }); this.strips = strip; for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, .04, 14), strip); m.position.set(s * 1.62, RING.floor + .03, -12.6); this.g.add(m); }
  }
  crowd(n) {
    const atlas = crowdAtlas(), signs = signAtlas(), geo = new THREE.PlaneGeometry(.80, 1.15); geo.translate(0, .48, 0);
    const u = this.cu = { uT: { value: 0 }, uHype: { value: .3 }, uMap: { value: atlas }, uTint: { value: new THREE.Color(.92, .90, 1.12) }, uDim: { value: 1 } };
    const m = new THREE.ShaderMaterial({ uniforms: { ...u, fogColor: { value: scene_fog(this.scene).color }, fogNear: { value: 15 }, fogFar: { value: 46 } }, vertexShader: `
      attribute vec4 aData; varying vec2 vUv; varying float vShade; varying vec3 vCol; varying float vD; uniform float uT, uHype;
      void main(){ float ph = aData.y; float up = step(ph, uHype * 1.05 - .12) ; float fl = step(.25, sin(uT * (5.0 + ph * 4.0) + ph * 40.0)); float f = up * max(fl, step(.8, uHype));
        vUv = vec2((aData.x + uv.x) / 16.0, (1.0 - f) * .5 + uv.y * .5);
        vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 toCam = normalize(cameraPosition - c.xyz); vec3 r = normalize(cross(vec3(0.0,1.0,0.0), toCam));
        float j = abs(sin(uT * (4.0 + ph * 5.0) + ph * 30.0)) * uHype * .20 * step(ph, uHype + .15) + sin(uT * 1.3 + ph * 20.0) * .012;
        vec3 p = c.xyz + r * position.x + vec3(0.0, position.y + j, 0.0); vShade = aData.z; vCol = vec3(.82 + .18 * fract(ph * 7.0), .82 + .18 * fract(ph * 13.0), .86 + .14 * fract(ph * 17.0));
        vec4 mv = viewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint, fogColor; uniform float fogNear, fogFar, uDim; varying vec2 vUv; varying float vShade; varying vec3 vCol; varying float vD;
      void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < .5) discard; vec3 c = t.rgb * vCol * vShade * uTint * uDim; c = mix(c, fogColor, smoothstep(fogNear, fogFar, vD) * .9); gl_FragColor = vec4(c, 1.0); }` });
    const im = this.im = new THREE.InstancedMesh(geo, m, n), data = new Float32Array(n * 4), M = new THREE.Matrix4(), seats = [], front = []; // `front` sits where the TV camera stands, so it is only shown from the other side
    for (let row = 0; row < 24; row++) { const d = 7.3 + row * .92, y = row < 4 ? RING.floor + .0 + row * .04 : RING.floor + (row - 3) * .46, step = .60; for (let side = 0; side < 4; side++) for (let q = -d; q < d; q += step) { let x = side % 2 ? (side === 1 ? d : -d) : q, z = side % 2 ? q : (side === 0 ? d : -d); if (z < 0 && Math.abs(x) < 3.2) continue; if (z < -15.5 && Math.abs(x) < 9.5) continue; if (z > 6 && row < 12 && Math.abs(x) < 7 && row > 0) { front.push([x + (Math.random() - .5) * .2, y, z + (Math.random() - .5) * .2, d]); continue; } seats.push([x + (Math.random() - .5) * .2, y, z + (Math.random() - .5) * .2, d]); } }
    seats.sort((a, b) => a[3] - b[3] + (Math.random() - .5) * 9); const N = Math.min(n, seats.length); im.count = N;
    const fill = (im, data, seats, N) => { for (let i = 0; i < N; i++) { const s = seats[i]; M.makeTranslation(s[0], s[1], s[2]); im.setMatrixAt(i, M); data[i * 4] = Math.random() * 16 | 0; data[i * 4 + 1] = Math.random(); data[i * 4 + 2] = Math.max(.16, .92 - (s[3] - 7.3) * .040) * (.8 + Math.random() * .3); }
      im.geometry.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4)); im.frustumCulled = false; this.g.add(im); };
    fill(im, data, seats, N); this.front = new THREE.InstancedMesh(geo.clone(), m, front.length); fill(this.front, new Float32Array(front.length * 4), front, front.length); this.front.visible = false;
    // risers
    const rm = lam({ color: '#0c0820' }); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(64, 22), rm); p.rotation.order = 'YXZ'; const a = i * Math.PI / 2; p.rotation.set(-Math.PI / 2 + .463, a, 0); p.position.set(Math.sin(a) * 20.6, RING.floor + 4.55, Math.cos(a) * 20.6); if (i === 2) { p.visible = false; } this.g.add(p); }
    // signs
    this.signs = []; for (let i = 0; i < 34; i++) { const s = seats[(Math.random() * 900) | 0]; const q = new THREE.PlaneGeometry(.95, .58), ux = (i % 4) / 4, uy = 1 - ((i >> 2) % 4 + 1) / 4; const uv = q.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, ux + uv.getX(j) / 4, uy + uv.getY(j) / 4); const mm = new THREE.Mesh(q, this.signMat ||= lam({ map: signs, emissive: '#ffffff', emissiveMap: signs, emissiveIntensity: .22, side: THREE.DoubleSide })); mm.position.set(s[0], s[1] + 1.55, s[2]); mm.lookAt(0, 1, 0); mm.userData = { y: s[1] + 1.45, ph: Math.random() * 9 }; this.g.add(mm); this.signs.push(mm); }
    // flash bulbs
    const fn = 90, fp = new Float32Array(fn * 3); this.fa = new Float32Array(fn); for (let i = 0; i < fn; i++) { const s = seats[(Math.random() * seats.length) | 0]; fp.set([s[0], s[1] + 1.2, s[2]], i * 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('a', new THREE.BufferAttribute(this.fa, 1)); this.flashes = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float v; void main(){ v = a; vec4 m = modelViewMatrix * vec4(position,1.0); gl_PointSize = 260.0 * a / -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float v; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); float s = max(0.0, 1.0 - d) + max(0.0, 1.0 - abs(p.x * p.y) * 40.0) * max(0.0, 1.0 - d) ; gl_FragColor = vec4(vec3(.85,.92,1.0) * s * v * 2.0, s * v); }' })); this.flashes.frustumCulled = false; this.g.add(this.flashes); this.flashRate = 1;
  }
  stage() {
    const g = new THREE.Group(); g.position.set(0, RING.floor, -20.2); this.g.add(g);
    const dark = lam({ color: '#120a2a' }), deck = new THREE.Mesh(new THREE.BoxGeometry(17, .5, 4), lam({ color: '#241046' })); deck.position.y = .25; deck.receiveShadow = true; g.add(deck);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), dark); back.position.set(0, 8, -2.4); g.add(back);
    // chrome gateway
    const ch = toon({ color: '#b9c8f0', ao: false, spec: .9, shade: [.2, .2, .5] }), gold = toon({ color: '#ffc61a', ao: false, spec: .9, shade: [.5, .25, .15] });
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
    const k = this.key = new THREE.DirectionalLight('#fff1d8', 2.5); k.position.set(-2.6, 9, 4.2); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 2, far: 18 }); k.shadow.bias = -.0005; k.shadow.normalBias = .025; s.add(k, k.target);
    this.fill = new THREE.DirectionalLight('#7fb0ff', .75); this.fill.position.set(4, 3, 4); s.add(this.fill);
    this.rimA = new THREE.DirectionalLight('#ff4aa8', .55); this.rimA.position.set(-6, 4, -7); s.add(this.rimA); this.rimB = new THREE.DirectionalLight('#38d0ff', .55); this.rimB.position.set(6, 4, -7); s.add(this.rimB);
    this.base = { hemi: .95, key: 2.5, fill: .75 };
    // truss with volumetric beams
    const g = new THREE.Group(); g.position.y = 6.6; this.g.add(g); const tm = lam({ color: '#454d6a' }); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(9.4, .28, .28), tm), a = i * Math.PI / 2; b.position.set(Math.sin(a) * 4.6, 0, Math.cos(a) * 4.6); b.rotation.y = a; g.add(b); }
    // y runs a hair past 1 on antialiased edges, and pow() of a negative is NaN on most GPUs, hence the clamp.
    this.beams = []; const bg = new THREE.CylinderGeometry(.10, 1.25, 7.6, 20, 1, true); bg.translate(0, -3.8, 0);
    const cols = ['#ffd9a0', '#9fd0ff', '#ff9fd0', '#ffd9a0', '#9fd0ff', '#ffd9a0', '#ff9fd0', '#9fd0ff'];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39, x = Math.sin(a) * 4.9, z = Math.cos(a) * 4.9; const m = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(cols[i]) }, o: { value: .10 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float y; varying vec3 n, v; void main(){ y = -position.y / 7.6; vec4 m = modelViewMatrix * vec4(position,1.0); v = normalize(-m.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform vec3 c; uniform float o; varying float y; varying vec3 n, v; void main(){ float f = pow(abs(dot(n, v)), 2.2); gl_FragColor = vec4(c, o * f * pow(clamp(1.0 - y, 0.0, 1.0), 1.3)); }' })); m.position.set(x, 0, z); g.add(m); const can = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, .36, 12), tm); can.position.copy(m.position); g.add(can); const bulb = new THREE.Mesh(new THREE.CircleGeometry(.17, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(cols[i]).multiplyScalar(2.2), fog: false })); bulb.rotation.x = Math.PI / 2; bulb.position.set(x, -.2, z); g.add(bulb); this.beams.push({ m, a, i }); }
    this.spot = new THREE.SpotLight('#ffffff', 0, 40, .16, .5, 0); this.spot.position.set(0, 13, 6); s.add(this.spot, this.spot.target);
  }
  /** Shadows are sharpest over the ring, so they only stretch to the floor when someone is down there. */
  wide(on) { if (on === !!this.isWide) return; this.isWide = on; const c = this.key.shadow.camera, v = on ? 7.2 : 4.6; Object.assign(c, { left: -v, right: v, top: v, bottom: -v, far: on ? 22 : 18 }); c.updateProjectionMatrix(); }
  /** mode: match | entrance | dark | celebrate */
  setMode(m, color) { this.mode = m; this.accent = new THREE.Color(color || '#ff3a8a'); }
  impact(x, z, p) { this.dent.value.set(x, z, .085 * p, 0); this.dv = .5 * p; for (const r of this.ropes) r.v += (Math.random() - .3) * 1.1 * p; }
  roar(v) { this.hype = Math.min(1, Math.max(this.hype, v)); }
  update(dt) {
    this.t += dt; const t = this.t, m = this.mode, ent = m === 'entrance', cel = m === 'celebrate';
    this.hype += (this.hypeTarget - this.hype) * Math.min(1, dt * .55); this.cu.uT.value = t; this.cu.uHype.value = this.hype;
    const L = (o, k, v, r = 3) => { o[k] += (v - o[k]) * Math.min(1, dt * r); };
    L(this.hemi, 'intensity', ent ? .34 : m === 'dark' ? .2 : .95); L(this.key, 'intensity', ent ? .55 : m === 'dark' ? .3 : 2.5); L(this.fill, 'intensity', ent ? .35 : .75); L(this.cu.uDim, 'value', ent ? .34 : .58); L(this.spot, 'intensity', ent ? 3.4 : 0, 5);
    const ac = this.accent || this.strips.color; if (ent || cel) { this.rimA.color.lerp(ac, dt * 3); this.strips.color.lerp(ac, dt * 3); this.portal.material.color.lerp(ac, dt * 3); L(this.rimA, 'intensity', 1.4); } else { this.rimA.color.lerp(_pink, dt * 2); L(this.rimA, 'intensity', .55); }
    this.portal.material.opacity = .55 + Math.sin(t * 6) * .18;
    for (const b of this.beams) { const sw = ent || cel ? .55 : .10, sp = ent || cel ? 1.7 : .35; b.m.rotation.set(Math.cos(b.a) * (.42) + Math.sin(t * sp + b.i) * sw, 0, -Math.sin(b.a) * (.42) + Math.cos(t * sp * .8 + b.i * 2) * sw); b.m.material.uniforms.o.value = ent || cel ? .30 : .13; }
    const d = this.dent.value; d.z *= Math.exp(-dt * 9); this.dv = (this.dv || 0) * Math.exp(-dt * 5); d.w = Math.sin(t * 42) * .035 * this.dv;
    for (const r of this.ropes) { if (r.hold > 0) { r.hold -= dt; r.v = (r.target - r.x) * 22; } else { r.v += (-r.x * 420 - r.v * 6.5) * dt; } r.x += r.v * dt; r.x = Math.max(-.4, Math.min(.75, r.x)); r.u.uPush.value.set(r.p, r.x, Math.sin(t * 50) * r.v * .004); }
    for (const s of this.signs) s.visible = !(this.camZ > 6.5 && s.position.z > 6.5); for (const s of this.signs) s.position.y = s.userData.y + Math.abs(Math.sin(t * 3 + s.userData.ph)) * .22 * (.3 + this.hype);
    let rate = (this.flashRate * (.6 + this.hype * 9) + (ent ? 14 : 0)) * dt; while (rate > 0) { if (Math.random() < rate) this.fa[(Math.random() * this.fa.length) | 0] = .7 + Math.random() * .5; rate -= 1; } for (let i = 0; i < this.fa.length; i++) this.fa[i] *= Math.exp(-dt * 13); this.flashes.geometry.attributes.a.needsUpdate = true;
  }
}
const _pink = new THREE.Color('#ff4aa8'); const scene_fog = (s) => s.fog;
