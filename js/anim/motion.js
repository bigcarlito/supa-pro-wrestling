// Recorded motions (from tools/import_motion.py), played on any body. They stand in for a Clip:
// sampling marks the channels with the motion, and the Rig then turns the bones from it directly.
import * as THREE from 'three';
import { toChannels } from './pose.js';
import { SOLO } from './clips.js';
import { P } from './poses.js';
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer, qa = new THREE.Quaternion(), qb = new THREE.Quaternion();

export class Motion {
  constructor(d, { from = 0, to = d.dur, loop = false, face = 3, travel = false, speed = 1.1 } = {}) {
    this.q = new Int16Array(bytes(d.q)); this.m = new Float32Array(bytes(d.m)); this.n = d.n; this.rate = (d.n - 1) / d.dur; this.from = from; this.dur = Math.min(to, d.dur) - from; this.loop = loop; this.face = face; this.feet = 'anchor'; this.hands = d.hands; this.travel = travel; this.speed = speed;
    this.m = this.m.slice(); const o = Math.round(from * this.rate) * 3; if (o) { const a = this.m[o], b = this.m[o + 2]; for (let i = 0; i < this.n; i++) { this.m[i * 3] -= a; this.m[i * 3 + 2] -= b; } }
    this.stand = toChannels(P.stand); this.keys = [{ t: 0, c: this.stand }, { t: this.dur, c: this.stand }];
  }
  at(t) { t = this.loop ? ((t % this.dur) + this.dur) % this.dur : Math.max(0, Math.min(this.dur, t)); return (this.from + t) * this.rate; }
  sample(t, out) { out.set(this.stand); out.motion = this; out.mt = t; return 0; }
  /** Turn the bones to time t. Leaves the hips at their sideways travel, returns how high the lowest foot should be, in leg lengths. */
  pose(t, bones, leg) {
    const f = this.at(t), i = Math.min(this.n - 2, Math.floor(f)), u = f - i, q = this.q, m = this.m, o = i * 76;
    for (let b = 0; b < 19; b++) { qa.fromArray(q, o + b * 4); qb.fromArray(q, o + 76 + b * 4); bones[b].quaternion.copy(qa.normalize().slerp(qb.normalize(), u)); }
    const L = (k) => m[i * 3 + k] + (m[i * 3 + 3 + k] - m[i * 3 + k]) * u, go = this.travel ? 0 : leg;
    bones[0].position.x = L(0) * go; bones[0].position.z = L(2) * go; return L(1);
  }
  /** Ground covered so far, in leg lengths, for motions that go somewhere. */
  reach(t) { const f = this.at(t), i = Math.min(this.n - 2, Math.floor(f)), u = f - i, m = this.m; return [0, 2].map((k) => m[i * 3 + k] + (m[i * 3 + 3 + k] - m[i * 3 + k]) * u); }
  /** How far off the mat the lowest foot is, in leg lengths. */
  air(t) { return this.m[Math.round(this.at(t)) * 3 + 1]; }
  prop(name, t, def) { if (name === 'face') return this.face; const h = this.hands[name[1]]; if (!h) return def; const s = this.at(t) / this.rate; let v = def; for (const [k, w] of h) { if (k > s) break; v = w; } return v; }
}

/** Every recorded motion and how it plays. `from` and `to` trim it, `of` reuses one under another name. */
const CUTS = {
  spinjump: { travel: true, from: .35, to: 2.75, speed: 1.2 }, backflip: { speed: 1.15 }, kicks: { travel: true, face: 1, speed: 1.2 }, elbow: { face: 1, speed: 1.2 },
  cheer1: {}, cheer2: {}, cheer3: {}, groove: { to: 9.6 }, agree: { face: 0 }, call: {},
};
/** What each wrestler does on the taunt button, in turn. Anything in SOLO can go here. */
const SHOW_OFF = {
  steele: ['m_cheer3', 'tauntFlex', 'm_elbow'], voltage: ['tauntRoar', 'm_spinjump', 'm_cheer3'], graves: ['tauntThroat', 'm_call', 'm_cheer1'], kodiak: ['tauntRoar', 'm_elbow', 'm_cheer1'], gideon: ['tauntPreen', 'm_groove', 'm_cheer2'], cometa: ['m_backflip', 'm_spinjump', 'm_cheer3'],
  arashi: ['m_kicks', 'm_elbow', 'tauntThroat'], val: ['m_cheer1', 'm_kicks', 'tauntFlex'], jax: ['tauntRoar', 'm_backflip', 'm_cheer1'], dash: ['m_groove', 'm_backflip', 'm_cheer2'], frankie: ['m_groove', 'm_cheer2', 'm_spinjump'], brisket: ['m_cheer1', 'm_groove', 'm_backflip'],
};
/** What they do when nothing is happening. */
export const WAITING = ['m_agree', 'm_cheer2', 'm_call', 'm_cheer1'];
export const showOffs = (id) => { const l = (SHOW_OFF[id] || []).filter((n) => SOLO[n]); return l.length ? l : ['tauntFlex']; };
export const entranceOf = (id) => showOffs(id).find((n) => !SOLO[n].travel);
/** Fetch the motions and add them to SOLO as m_<name>. Without the file everyone keeps the built-in taunts. */
export async function loadMotions(url = 'models/motions.json') {
  try { const r = await fetch(url); if (!r.ok) throw r.status; const D = await r.json(); for (const k in CUTS) { const c = CUTS[k]; if (D[c.of || k]) SOLO['m_' + k] = new Motion(D[c.of || k], c); } } catch (e) { console.warn('motions not loaded', e); }
}
