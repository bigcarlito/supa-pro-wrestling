// The character builder page: sliders and buttons around one Character.
import * as THREE from 'three';
import { Character, loadCharacters, clean } from './character.js';
import { GEAR } from './gear.js';
import { HAIR, BEARDS } from './hair.js';
import { Rig } from '../anim/pose.js';
import { SOLO } from '../anim/clips.js';
import { loadMotions } from '../anim/motion.js';

const $ = (s) => document.querySelector(s), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BUILDS = { Skinny: [.35, 0, .04], Athlete: [.5, .48, .08], Bodybuilder: [.55, 1, 0], 'Big belly': [.4, .1, 1], Giant: [1, .85, .55] };
const FACES = { tough: 'Tough', pain: 'Pain', shock: 'Shock', glee: 'Glee', rage: 'Rage', out: 'Knocked out' };
// clip, then the faces to pull and when
const MOVES = { Flex: ['tauntFlex', [0, 'glee']], Roar: ['tauntRoar', [0, 'rage']], Punch: ['haymaker', [0, 'effort'], [.28, 'rage']], Superkick: ['superkick', [0, 'effort'], [.25, 'rage']], 'Take a hit': ['hitHead', [0, 'pain']], 'Gut shot': ['hitGut', [0, 'shock'], [.22, 'pain']], Dizzy: ['groggy', [0, 'out']], Celebrate: ['victory', [0, 'glee']], 'Belly bounce': ['rest', [0, 'glee']], 'Fighting stance': ['idle', [0, 'tough']], Dance: ['m_groove', [0, 'glee']], Backflip: ['m_backflip', [0, 'effort'], [1.4, 'glee']], 'Spin jump': ['m_spinjump', [0, 'effort'], [1.8, 'glee']], Cheer: ['m_cheer3', [0, 'glee']], 'Phone call': ['m_call', [0, 'glee']] };
const HEADS = { Rugged: { euro: .6, square: .5 }, Sharp: { euro: 1 }, Bold: { afro: 1, square: .3 }, Smooth: { asia: 1 }, Round: { round: 1, afro: .2 }, Bruiser: { euro: .7, nose: 1, square: .9 } };
const COLORS = { skin: ['Skin', ['#e8b894', '#d69a74', '#b87850', '#865236', '#5c3623']], hairColor: ['Hair', ['#d8b04a', '#6a4024', '#1c1418', '#b8401c', '#b4b0ac']], eyes: ['Eyes', ['#3f7fb0', '#4c8a5a', '#6a4426', '#33231c', '#8a9298']], trunks: ['Trunks', ['#c81d2a', '#1c56d8', '#17131a', '#6a22b8', '#1f9a58']] };

const store = { get() { try { return JSON.parse(localStorage.getItem('spw-builder-2')); } catch { return null; } }, set(v) { try { localStorage.setItem('spw-builder-2', JSON.stringify(v)); } catch { /* fine without */ } } };
const START = { height: .55, muscle: .85, fat: .12, hair: 'flattop', hairColor: '#d8b04a', beard: 'stubble', gear: ['bands', 'belt'] };
let spec, ch, rig, face = 'glee', clip = 'rest', t = 0, plan = null, yaw = .28, spin = 0, close = 0, zoom = 0, dirty = false, hop = 0;

const r = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 40);
const key = new THREE.DirectionalLight(0xfff2dd, 2.7); key.position.set(-2.2, 5, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.2, bottom: -1.8, near: 1, far: 12 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02;
const fill = new THREE.DirectionalLight(0xffc890, .8); fill.position.set(3, 1.5, 3); scene.add(key, fill, new THREE.HemisphereLight(0xfff4dc, 0x6a5a90, 1.0));
const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .12, 72), [new THREE.MeshLambertMaterial({ color: '#d81e2c' }), new THREE.MeshLambertMaterial({ color: '#2a66e6' }), new THREE.MeshLambertMaterial({ color: '#111' })]); disc.position.y = -.06; disc.receiveShadow = true; scene.add(disc);

function size() { const b = $('#stage').getBoundingClientRect(); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(b.width, b.height, false); cam.aspect = b.width / Math.max(1, b.height); cam.updateProjectionMatrix(); }
const ht = (s) => { const i = Math.round(64 + s.height * 20); return `${Math.floor(i / 12)}'${i % 12}"`; }, wt = (s) => Math.round((130 + 150 * s.muscle + 210 * s.fat) * (.82 + .36 * s.height));
function show() {
  $('#height').value = Math.round(spec.height * 100); $('#muscle').value = Math.round(spec.muscle * 100); $('#fat').value = Math.round(spec.fat * 100); $('#cut').value = $('#cut-out').textContent = Math.round(spec.cut * 100); $('#height-out').textContent = ht(spec); $('#muscle-out').textContent = Math.round(spec.muscle * 100); $('#fat-out').textContent = `${Math.round(spec.fat * 100)}, about ${wt(spec)} lb`;
  const on = (box, f) => { for (const b of document.querySelectorAll(box + ' button')) b.setAttribute('aria-pressed', !!f(b.dataset)); };
  on('#builds', (d) => { const q = BUILDS[d.k]; return ['height', 'muscle', 'fat'].every((k, i) => Math.abs(spec[k] - q[i]) < .006); }); on('#faces', (d) => d.k === face); on('#gear', (d) => spec.gear.includes(d.k)); on('#hair', (d) => spec.hair === d.k); on('#beard', (d) => spec.beard === d.k); on('#heads', (d) => Object.keys({ ...HEADS[d.k], ...spec.face }).every((k) => k === 'old' || (HEADS[d.k][k] || 0) === (spec.face[k] || 0))); $('#age').value = Math.round((spec.face.old || 0) * 100); $('#age-out').textContent = Math.round(22 + 48 * (spec.face.old || 0)); on('#colors', (d) => spec[d.c] === d.k); on('#view', () => 0); $(close ? '#cam-face' : '#cam-body').setAttribute('aria-pressed', 'true');
}
let todo = {}; // slider moves pile up here and are applied once a frame
function change(o) { Object.assign(spec, o); Object.assign(todo, o); dirty = true; show(); store.set({ spec, face }); }
function pull(f) { face = f; ch.express(f); show(); store.set({ spec, face }); }
function play(name) { const [c, ...faces] = MOVES[name]; if (!SOLO[c]) return; clip = c; t = 0; plan = faces.slice(); rig.fade(.12); hop = name === 'Belly bounce' ? .0001 : 0; if (hop && !close) yaw = .75; }

function chips(box, map, go) { const el = $(box); for (const k in map) { const b = document.createElement('button'); b.type = 'button'; b.textContent = map[k].label || (Array.isArray(map[k]) ? k : map[k]); b.dataset.k = k; b.addEventListener('click', () => go(k)); el.append(b); } }
chips('#builds', BUILDS, (k) => { const [height, muscle, fat] = BUILDS[k]; change({ height, muscle, fat }); });
chips('#faces', FACES, (k) => { plan = null; pull(k); }); chips('#gear', GEAR, (k) => change({ gear: spec.gear.includes(k) ? spec.gear.filter((x) => x !== k) : [...spec.gear, k] }));
chips('#moves', MOVES, play); chips('#hair', HAIR, (hair) => change({ hair })); chips('#beard', BEARDS, (beard) => change({ beard })); chips('#heads', Object.fromEntries(Object.keys(HEADS).map((k) => [k, k])), (k) => change({ face: { ...HEADS[k], old: spec.face.old || 0 } }));
$('#age').addEventListener('input', (e) => change({ face: { ...spec.face, old: e.target.value / 100 } }));
for (const c in COLORS) { const [label, list] = COLORS[c], row = document.createElement('div'); row.className = 'sw'; row.append(Object.assign(document.createElement('span'), { textContent: label })); list.forEach((h, i) => { const b = document.createElement('button'), d = document.createElement('i'); b.type = 'button'; b.ariaLabel = `${label} color ${i + 1}`; b.dataset.c = c; b.dataset.k = h; d.style.background = h; b.append(d); b.addEventListener('click', () => change({ [c]: h })); row.append(b); }); $('#colors').append(row); }
for (const k of ['height', 'muscle', 'fat', 'cut']) $('#' + k).addEventListener('input', (e) => change({ [k]: e.target.value / 100 }));
$('#panel').addEventListener('submit', (e) => e.preventDefault()); $('#cam-body').addEventListener('click', () => { close = 0; show(); }); $('#cam-face').addEventListener('click', () => { close = 1; yaw = .2; spin = 0; show(); });
$('#random').addEventListener('click', () => { const any = (a) => a[Math.random() * a.length | 0], v = () => Math.round(Math.random() * 100) / 100; change({ height: v(), muscle: v(), fat: Math.round(Math.random() ** 1.6 * 100) / 100, hair: any(Object.keys(HAIR)), beard: any(Object.keys(BEARDS)), face: { ...HEADS[any(Object.keys(HEADS))], old: Math.round(Math.random() ** 2 * 100) / 100 }, ...Object.fromEntries(Object.entries(COLORS).map(([c, [, l]]) => [c, any(l)])), gear: Object.keys(GEAR).filter(() => Math.random() < .5) }); pull(any(['tough', 'shock', 'glee', 'rage'])); });
$('#copy').addEventListener('click', async () => { const s = JSON.stringify(spec, null, 1); try { await navigator.clipboard.writeText(s); $('#note').textContent = 'Copied. These settings are the whole character.'; } catch { $('#note').textContent = s; } });
{ const el = $('#stage'); let px = null, moved = 0; const ray = new THREE.Raycaster(); el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; px = e.clientX; moved = 0; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', (e) => { if (px == null) return; moved += Math.abs(e.clientX - px); spin = (e.clientX - px) * .010; yaw += spin; px = e.clientX; }); el.addEventListener('pointerup', (e) => { if (px != null && moved < 6 && ch) { const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); ch.poke(ray.ray); } }); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, () => { px = null; }); }

const look = new THREE.Vector3(), H = new THREE.Vector3(); let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (dirty) { dirty = false; const o = todo; todo = {}; ch.set(o); }
  step(dt); r.render(scene, cam);
}
function step(dt) {
  t += dt; const c = SOLO[clip]; if (plan) while (plan.length && t >= plan[0][0]) ch.express(plan.shift()[1]);
  if (clip !== 'rest' && t > (c.loop ? 2.6 : c.dur + .25)) { clip = 'rest'; t = 0; rig.fade(.3); plan = null; ch.express(face); }
  const m = SOLO[clip]; m.sample(still && clip === 'rest' ? 0 : t, rig.ch); rig.feetMode = m.feet; yaw += spin; spin *= .90; ch.root.rotation.y = yaw; rig.apply(dt); rig.ground(0); let lift = 0; if (hop) { hop += dt; const n = hop / .5; if (n >= 4) { hop = 0; ch.express(face); } else lift = .19 * 4 * (n % 1) * (1 - n % 1); } ch.root.position.y = lift; for (const s of ['L', 'R']) ch.setHand(s, m.prop('h' + s, t, clip === 'idle' ? 'fist' : 'open')); ch.secondary(dt);
  zoom += (close - zoom) * (1 - Math.exp(-dt * 7)); ch.boneWorld('head', H); const wide = Math.max(1, .92 / cam.aspect), k = ch.scale, d = (4.6 * (1 - zoom) + 1.45 * k * zoom) * wide; look.set(H.x * zoom, .93 * (1 - zoom) + (H.y + .105 * k) * zoom, H.z * zoom); cam.position.set(look.x, look.y + .18 * (1 - zoom) + .02, look.z + d); cam.lookAt(look);
}
async function start(was) {
  const s = was || store.get(); spec = clean(s?.spec || START); if (FACES[s?.face]) face = s.face; show(); await Promise.all([loadCharacters(), loadMotions()]); await new Promise((q) => setTimeout(q, 30)); ch = new Character(spec); spec = clean(spec); rig = new Rig(ch); scene.add(ch.root); ch.express(face, true); size(); new ResizeObserver(size).observe($('#stage')); $('#wait').remove(); window.builder = { ch, rig, step, render: () => r.render(scene, cam), play, change, pull }; requestAnimationFrame(frame); window.ready = true;
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ spec, face })); start(hot?.data).catch((e) => { console.error(e); $('#wait').textContent = 'The body did not load. Reload the page to try again.'; });
