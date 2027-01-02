// One wrestler in the ring: state, movement, animation playback.
import { make } from '../model/make.js';
import { Rig } from '../anim/pose.js';
import { SOLO, MOVES } from '../anim/clips.js';
import { Momentum, Grip, Repeats, clamp, FLOOR, STRIP, BLOCKS, keepOut, sideOf } from './rules.js';
import { RING } from '../world/arena.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const turn = (from, to, max) => { const d = wrap(to - from); return from + Math.max(-max, Math.min(max, d)); };
export const LIMIT = 2.52;
export const emptyPad = () => ({ x: 0, z: 0, strike: 0, grapple: 0, run: 0, special: 0, held: 0, guard: 0, guardHit: 0, any: 0 });

export const CAN_ACT = new Set(['idle', 'run']);
export const DOWNED = new Set(['down', 'pinned']);

export class Fighter {
  constructor(def, idx) {
    this.def = def; this.idx = idx; this.w = make(def); this.rig = new Rig(this.w); this.stats = def.stats; this.scale = def.scale;
    this.x = idx ? 1.1 : -1.1; this.z = 0; this.y = 0; this.yaw = idx ? -Math.PI / 2 : Math.PI / 2; this.vx = 0; this.vz = 0; this.phase = 0; this.pad = emptyPad();
    this.reset(); this.setState('idle');
  }
  /** Height of whatever they are standing on: the mat, or the arena floor. */
  get base() { return this.out ? FLOOR : 0; }
  reset() { this.hp = 100; this.out = false; this.mom = new Momentum(this.stats.hype); this.grip = new Grip(); this.repeats = new Repeats(); this.hb = 0; this.ht = 0; this.daze = 0; this.dazeT = 9; this.rest = 0; this.reply = 0; this.combo = 0; this.comboT = 0; this.sinceHit = 9; this.falls = 0; this.guardV = 100; this.guardAt = -9; this.blockT = 9; this.lastBig = 'none'; this.lastBigT = 9; this.wind = true; this.vy = 0; this.hits = 0; this.buf = null; this.counterT = 0; this.tally = { damage: 0, moves: 0, strikes: 0, reversals: 0, finishers: 0, biggest: 0, biggestName: '—', lockWins: 0, perfects: 0 }; }
  /** Seconds left on the mat if they don't fight it. */
  get downLeft() { return this.st === 'down' ? (this.o.dur || 0) - this.t - (this.o.push || 0) : 0; }
  get standing() { return !['down', 'getup', 'pinned', 'pin', 'move', 'dive', 'perch', 'climb', 'fall', 'air', 'exit', 'enter'].includes(this.st); }
  get speed() { return (2.15 + this.stats.speed * .15) * this.mom.boost.speed * (.82 + .18 * clamp(this.hp / 60)); }
  get runSpeed() { return (4.6 + this.stats.speed * .22) * this.mom.boost.speed; }
  get tired() { return 1 - clamp(this.hp / 70); }
  setState(s, o = {}) { if (s !== 'idle' && s !== 'hit') this.buf = null; this.prev = this.st; this.st = s; this.t = 0; this.o = o; }
  play(name, { fade = .1, speed = 1 } = {}) { this.clip = typeof name === 'string' ? SOLO[name] : name; this.clipName = name; this.ct = 0; this.cs = speed; this.rig.fade(fade); }
  /** How far away someone is. The ring apron counts as out of reach. */
  dist(o) { return Math.hypot(o.x - this.x, o.z - this.z) + (this.out === o.out ? 0 : 4); }
  angTo(o) { return Math.atan2(o.x - this.x, o.z - this.z); }
  facing(o, tol = 1.1) { return Math.abs(wrap(this.angTo(o) - this.yaw)) < tol; }
  /** Direction the head points when lying down. */
  get headDir() { const s = this.downType === 'prone' ? 1 : -1; return [Math.sin(this.yaw) * s, Math.cos(this.yaw) * s]; }
  get chest() { const h = this.headDir, k = .30 * this.scale; return { x: this.x + h[0] * k, z: this.z + h[1] * k }; }
  clampRing(lim = LIMIT) { if (this.out) { const k = keepOut(this.x, this.z); this.x = k.x; this.z = k.z; return k.hit; } const px = this.x, pz = this.z; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); return px !== this.x || pz !== this.z; }
  /** Fold a clip's root travel into the fighter's world position. */
  bake(c, anchor, kx = 1) { const k = this.scale * kx, s = Math.sin(anchor.yaw), q = Math.cos(anchor.yaw), lx = c[0] * k, lz = c[2] * k; this.x = anchor.x + lx * q + lz * s; this.z = anchor.z - lx * s + lz * q; this.yaw = wrap(anchor.yaw + c[4] * D); }

  // ---------------------------------------------------------------- pose
  animate(dt) {
    const r = this.rig, c = r.ch; r.feetMode = 'anchor'; r.kx = r.ky = 1; r.flail = 0;
    this.w.root.position.set(this.x, this.y, this.z); this.w.root.rotation.y = this.yaw;
    if (this.clip) {
      this.ct += dt * this.cs; r.feetMode = this.clip.feet; this.clip.sample(this.ct, c);
      const p = this.clip; for (const h of ['L', 'R']) this.w.setHand(h, p.prop('h' + h, p.loop ? 0 : this.ct, 'open')); this.w.setFace(p.prop('face', p.loop ? 0 : this.ct, 0));
    } else this.gait(dt, c);
    r.apply(dt); r.ground(this.y);
  }
  /** Fists up when it matters, arms down when it doesn't: `easy` is where they are headed, `calm` how far along. */
  relax(dt, c, busy) {
    const to = this.easy && !busy ? 1 : 0; this.calm = clamp((this.calm ?? 0) + Math.sign(to - (this.calm ?? 0)) * dt * (to ? 2.2 : 5)); if (this.calm < .01) return; const u = this.calm, k = u * u * (3 - 2 * u), r = (this.rc ||= new Float32Array(c.length));
    SOLO.rest.sample(this.t + this.idx * 3.1, r); for (let i = 0; i < c.length; i++) c[i] += (r[i] - c[i]) * k;
  }
  /** Procedural footwork for walking, circling and running. */
  gait(dt, c) {
    const wind = this.st === 'charge', up = this.st === 'guard' || wind; if (wind) { SOLO[this.hb === 2 ? 'chargeK' : 'chargeP'].sample(this.ht, c); if (this.ht > .5) { c[9] += Math.sin(this.t * 60) * 1.6; c[5] += Math.sin(this.t * 47) * 1.2; } } else SOLO[up ? 'guard' : this.st === 'carry' ? 'carry' : 'idle'].sample(this.t + this.idx * .7, c); for (const h of ['L', 'R']) this.w.setHand(h, up ? 'fist' : this.st === 'carry' ? 'grip' : 'open'); if (this.st === 'dodge') { c[1] -= .13 * Math.sin(Math.min(1, this.t / this.o.dur) * Math.PI); c[3] += 10; } this.w.setFace(this.st === 'run' || up ? 1 : this.hp < 25 ? 2 : 0);
    const sp = Math.hypot(this.vx, this.vz) / this.scale; this.relax(dt, c, up || this.st === 'dodge' || this.st === 'carry' || this.st === 'run'); this.gs = (this.gs ?? 0) + (Math.min(1, sp / 1.2) - (this.gs ?? 0)) * Math.min(1, dt * 12); const g = this.gs; if (g < .02) return;
    const run = up || this.st === 'dodge' ? 0 : clamp((sp - 2.6) / 1.4), stride = .30 + sp * .11 + run * .22, ux = this.vx / (sp * this.scale + 1e-4), uz = this.vz / (sp * this.scale + 1e-4), s = Math.sin(this.yaw), q = Math.cos(this.yaw), lx = ux * q - uz * s, lz = ux * s + uz * q;
    this.phase = (this.phase + dt * sp / (stride * 2.1)) % 1; if (this.stepSide !== (this.phase < .5)) { this.stepSide = this.phase < .5; if (run > .5) this.onStep?.(1); }
    for (const [i, off, sg] of [[35, 0, 1], [41, .5, -1]]) {
      const ph = (this.phase + off) % 1; let k, lift = 0; if (ph < .55) k = 1 - 2 * (ph / .55); else { const u = (ph - .55) / .45; k = -1 + 2 * (u * u * (3 - 2 * u)); lift = Math.sin(u * Math.PI) * (.09 + run * .22); }
      const bx = c[i] * (1 - run * .6), bz = c[i + 2] * (1 - g * .7) * (1 - run); c[i] = c[i] + (bx + lx * k * stride - c[i]) * g; c[i + 2] = c[i + 2] + (bz + lz * k * stride - c[i + 2]) * g; c[i + 1] = .08 + lift * g; c[i + 5] = (lift ? 28 * run + 10 : 0) * g;
      const sw = Math.sin((ph + .25) * TAU), a = i === 35 ? 20 : 15; // arms counter-swing
      if (this.calm > .01) c[a] += sw * 20 * this.calm * g * (1 - run) * Math.sign(lz || 1);
      if (run > .02) { c[a] += (sw * 58 + 6 - c[a]) * run; c[a + 1] += (16 - c[a + 1]) * run; c[a + 3] += (92 - c[a + 3]) * run; }
    }
    c[1] += (-.02 + Math.abs(Math.sin(this.phase * TAU)) * .035) * g + run * .02; c[3] += run * 8 + lz * 4 * g; c[5] -= lx * 6 * g * (1 - run); c[4] += Math.sin(this.phase * TAU) * 7 * run; c[10] -= Math.sin(this.phase * TAU) * 16 * run;
  }
  integrate(dt) { this.x += this.vx * dt; this.z += this.vz * dt; }
  dispose() { this.w.dispose(); }
}

/** Farthest points each move reaches, so pairs are nudged away from the ropes. */
export function fitAnchor(clip, anchor, sc, out) {
  if (out) { // on the floor: turn to run along the strip, where there is room, and keep off the ring and the barricade
    const [nx, nz] = sideOf(anchor.x, anchor.z), sg = Math.sin(anchor.yaw) * nz + Math.cos(anchor.yaw) * nx >= 0 ? 1 : -1, yaw = Math.atan2(nz * sg, nx * sg); let lo = 0, hi = 0, r0 = 0, r1 = 0; if (clip) for (const cl of [clip.a, clip.v]) for (const k of cl.keys) { const q = k.c[1] < .4 ? .8 : .3; lo = Math.min(lo, k.c[2] * sc - q); hi = Math.max(hi, k.c[2] * sc + q); const w = k.c[0] * sc * sg * (nx ? 1 : -1); r0 = Math.min(r0, w); r1 = Math.max(r1, w); }
    const t = anchor.x * nz + anchor.z * nx, r = anchor.x * nx + anchor.z * nz, A = sg > 0 ? lo : -hi, B = sg > 0 ? hi : -lo, T = clamp(t, -STRIP.out - A, STRIP.out - B), table = nx < 0 && BLOCKS.some(([n]) => n === 'ANNOUNCE TABLE') && T + B > -2.2 && T + A < 1, steps = nz !== 0 && T + A < -1.9 && T + B > -4.1, R = clamp(r, steps ? 5.15 : table ? 4.3 : 4.35 - r0, table ? 4.7 : steps ? 5.45 : 5.45 - r1);
    return { x: nx * R + nz * T, y: FLOOR, z: nz * R + nx * T, yaw };
  }
  const a = { ...anchor }, s = Math.sin(a.yaw), c = Math.cos(a.yaw); let dx = 0, dz = 0;
  for (const cl of [clip.a, clip.v]) for (const k of cl.keys) { const y = k.c[1], reach = y < .4 ? .55 : .1, lx = k.c[0] * sc, lz = k.c[2] * sc, x = a.x + lx * c + lz * s, z = a.z - lx * s + lz * c, L = 2.62 - reach * .5; if (x > L) dx = Math.min(dx, L - x); if (x < -L) dx = Math.max(dx, -L - x); if (z > L) dz = Math.min(dz, L - z); if (z < -L) dz = Math.max(dz, -L - z); }
  a.x += dx; a.z += dz; return a;
}
export { SOLO, MOVES, RING };
