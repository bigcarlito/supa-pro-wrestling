// Developer contact sheets for checking sculpts and moves. Not used by the game.
import * as THREE from 'three';
import { ROSTER, byId, REFEREE } from '../js/data/roster.js';
import { Wrestler } from '../js/model/wrestler.js';
import { make } from '../js/model/make.js';
import { loadModel } from '../js/model/imported.js';
await Promise.all(ROSTER.filter((d) => d.model).map((d) => loadModel(d.model, '../models/')));
await Promise.all(['Anton', 'Bowlby One', 'Dela Gothic One', 'Racing Sans One'].map((f) => document.fonts.load(`40px "${f}"`)));
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d7fb8');
const key = new THREE.DirectionalLight(0xfff2dd, 2.6); key.position.set(-1.5, 6, 3.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; scene.add(key);
const fill = new THREE.DirectionalLight(0x8fb4ff, .7); fill.position.set(3, 2, 2); scene.add(fill); scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x4a5a90, .9));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshLambertMaterial({ color: '#3f6fd0' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
scene.add(new THREE.GridHelper(14, 28, 0x224488, 0x3561b8));
export function grid(cols, rows, w, h, fn) { r.setSize(cols * w, rows * h, true); r.setScissorTest(true); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const cam = fn(i + j * cols); if (!cam) continue; cam.aspect = w / h; cam.updateProjectionMatrix(); r.setViewport(i * w, (rows - 1 - j) * h, w, h); r.setScissor(i * w, (rows - 1 - j) * h, w, h); r.render(scene, cam); } }
const cam = (p, t, fov = 30) => { const c = new THREE.PerspectiveCamera(fov, 1, .05, 100); c.position.set(...p); c.lookAt(...t); return c; };
window.lab = {
  THREE, scene, grid, cam, ROSTER, byId, REFEREE, Wrestler,
  roster(ids, view = 'front', w = 300, h = 520) {
    const list = ids.map((i) => make(i === 'ref' ? REFEREE : byId[i])); let cur = null;
    const views = { front: [[0, 1.15, 5.2], [0, 1.0, 0]], back: [[0, 1.15, -5.2], [0, 1.0, 0]], three: [[2.6, 1.5, 4.2], [0, 1.0, 0]], face: [[.25, 1.78, 1.6], [0, 1.72, 0], 18], side: [[5.2, 1.15, 0], [0, 1, 0]] };
    const vs = [].concat(view); const t0 = performance.now();
    grid(ids.length, vs.length, w, h, (n) => { cur?.root.removeFromParent(); cur = list[n % ids.length]; scene.add(cur.root); cur.root.updateMatrixWorld(true); for (let i = 0; i < 40; i++) cur.secondary(1 / 60); const v = views[vs[(n / ids.length) | 0]]; const y = cur.scale; return cam([v[0][0], v[0][1] * y, v[0][2]], [v[1][0], v[1][1] * y, v[1][2]], v[2]); });
    cur.root.removeFromParent(); return performance.now() - t0;
  },
};

import { Rig } from '../js/anim/pose.js'; import { MOVES, SOLO, LOCKUP, PIN } from '../js/anim/clips.js'; import { posePair } from '../js/anim/pair.js';
const cache = {}; const W = (i, n = 0) => (cache[i + n] ||= make(i === 'ref' ? REFEREE : byId[i]));
Object.assign(window.lab, { MOVES, SOLO,
  moves(names, a = 'steele', b = 'graves', cols = 8, w = 200, h = 170, camP = [3.6, 1.5, 3.0], look = [0, .9, .2]) {
    const wa = W(a), wb = W(b, 1), A = new Rig(wa), V = new Rig(wb); scene.add(wa.root, wb.root); const c = cam(camP, look, 34);
    grid(cols, names.length, w, h, (n) => { const m = names[(n / cols) | 0] === 'LOCKUP' ? LOCKUP : MOVES[names[(n / cols) | 0]], d = Math.max(m.a.dur, m.v.dur), t = (n % cols) / (cols - 1) * d * .98; posePair(m, t, A, V, { x: 0, y: 0, z: 0, yaw: 0 }, .016); wa.secondary(.016); wb.secondary(.016); return c; });
    wa.root.removeFromParent(); wb.root.removeFromParent();
  },
  /** One row per wrestler, one column per 'clip@seconds'. */
  poses(ids, list, w = 300, h = 380, camP = [0, 1.1, 3.6], look = [0, .85, 0]) {
    const c = cam(camP, look, 34), rigs = ids.map((id) => new Rig(W(id))), n0 = list.length;
    grid(n0, ids.length, w, h, (n) => { const A = rigs[(n / n0) | 0], wa = A.w, [k, t] = list[n % n0].split('@'), m = SOLO[k]; for (const q of rigs) q.w.root.removeFromParent(); scene.add(wa.root); m.sample(+t || 0, A.ch); A.feetMode = m.feet; A.apply(.016); A.ground(0); for (const s of ['L', 'R']) wa.setHand(s, m.prop('h' + s, +t || 0, 'open')); wa.setFace(m.prop('face', +t || 0, 0)); wa.secondary(.016); return c; });
    for (const q of rigs) q.w.root.removeFromParent(); return document.querySelector('canvas').toDataURL('image/png');
  },
  solos(names, a = 'steele', cols = 8, w = 150, h = 170, camP = [3.0, 1.4, 3.2], look = [0, .95, 0]) {
    const wa = W(a), A = new Rig(wa); scene.add(wa.root); const c = cam(camP, look, 34);
    grid(cols, names.length, w, h, (n) => { const m = SOLO[names[(n / cols) | 0]], t = (n % cols) / (cols - 1) * m.dur * .999; m.sample(t, A.ch); A.feetMode = m.feet; A.apply(.016); A.ground(0); for (const s of ['L', 'R']) wa.setHand(s, m.prop('h' + s, t, 'open')); wa.setFace(m.prop('face', t, 0)); wa.secondary(.016); return c; });
    wa.root.removeFromParent();
  },
});
window.ready = true;
Object.assign(window.lab, {
  async arena(cp, look, fov = 32, w = 1280, h = 720, { a = 'steele', b = 'voltage', move = 'LOCKUP', t = .3, style = 'hd', mode, hype = .35, x = 0, z = 0 } = {}) {
    const { Arena } = await import('../js/world/arena.js'), { Post } = await import('../js/world/post.js');
    const s = new THREE.Scene(), ar = new Arena(s), post = new Post(r); r.setSize(w, h, true); r.setScissorTest(false); r.setViewport(0, 0, w, h); post.size(w, h); post.style = style; if (mode) ar.setMode(mode, '#19e6d2'); ar.hype = ar.hypeTarget = hype;
    const wa = W(a), wb = W(b, 1), A = new Rig(wa), V = new Rig(wb); s.add(wa.root, wb.root); posePair(move === 'LOCKUP' ? LOCKUP : MOVES[move], t, A, V, { x, y: 0, z, yaw: 1.2 }, .016); for (let i = 0; i < 90; i++) ar.update(1 / 30); wa.secondary(.016); wb.secondary(.016);
    const c = new THREE.PerspectiveCamera(fov, w / h, .1, 90); c.position.set(...cp); c.lookAt(...look); post.render(s, c, .016); return r.info.render;
  },
});
import { Match } from '../js/game/match.js';
window.lab.sim = (a, b, lv = .5, seed = 1, max = 600, log = false) => {
  let s = seed * 7919 + 13; const R = Math.random; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const sc = new THREE.Scene(), ar = { pushRope() {}, roar() {}, impact() {} }, ev = {}, out = []; const m = new Match({ scene: sc, arena: ar, defs: [byId[a], byId[b]], ctrl: ['cpu', 'cpu'], level: lv, emit(t, d) { ev[t] = (ev[t] || 0) + 1; if (log && !['swing', 'thud', 'sweep', 'press'].includes(t)) out.push(m.clock.toFixed(1) + ' ' + t + ' ' + (d.name || d.n || '') + (d.f ? d.f.def.id : '') + ' ' + m.f.map((f) => f.hp.toFixed(0) + '/' + f.mom.v.toFixed(0) + (f.mom.supa > 0 ? '*' : '')).join(' ')); } });
  m.f.forEach((f) => { f.w.secondary = () => {}; }); m.ref.w.secondary = () => {}; m.start(); let i = 0, stuck = 0, last = ''; const states = {}; for (; i < max * 60 && m.phase !== 'over'; i++) { m.update(1 / 60); const k = m.f.map((f) => f.st).join(); states[m.f[0].st] = (states[m.f[0].st] || 0) + 1; if (k === last) stuck++; else stuck = 0; last = k; if (stuck > 900) { out.push('STUCK ' + k); break; } for (const f of m.f) if (!isFinite(f.x + f.z + f.hp)) { out.push('NaN ' + k); i = 1e9; break; } }
  Math.random = R; m.dispose(); return { t: +m.clock.toFixed(0), w: m.winner?.def.id, hp: m.f.map((f) => +f.hp.toFixed(0)), ev, stats: m.stats, dmg: m.f.map((f) => +f.tally.damage.toFixed(0)), out, st: log ? states : undefined };
};
