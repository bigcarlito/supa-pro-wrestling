// The official: keeps his distance, dives in for the count, raises the winner's hand.
import { Wrestler } from '../model/wrestler.js';
import { Rig } from '../anim/pose.js';
import { REFEREE } from '../data/roster.js';
import { SOLO, turn } from './fighter.js';
import { sideOf } from './rules.js';
export class Referee {
  constructor(scene, match) { this.m = match; this.w = new Wrestler(REFEREE); this.rig = new Rig(this.w); scene.add(this.w.root); this.x = 0; this.z = -1.9; this.yaw = 0; this.st = 'idle'; this.t = 0; this.ph = 0; this.sp = 0; }
  call(what, o) { if (what === 'pin') { const s = Math.sin(o.yaw), q = Math.cos(o.yaw), lx = 2.05, lz = .75; this.x = Math.max(-2.6, Math.min(2.6, o.x + lx * q + lz * s)); this.z = Math.max(-2.6, Math.min(2.6, o.z - lx * s + lz * q)); this.yaw = o.yaw + Math.PI + .95; } this.t = 0; this.st = what; this.o = o; this.rig.fade(what === 'pin' ? .22 : .18); }
  slap() { this.slapT = 0; }
  /** For a camera that circles the ring: the best place to stand on the far side of the pair, reached by walking round them. Returns [x, z, hurry]. */
  behind(ang, mx, mz, gap) {
    const L = 2.45, R = 1.95, lim = (v) => Math.max(-L, Math.min(L, v)), sx = Math.sin(ang), sz = Math.cos(ang), at = (h) => [lim(mx + Math.sin(h) * R), lim(mz + Math.cos(h) * R)];
    const cost = (x, z) => { const dx = x - mx, dz = z - mz, u = dx * sx + dz * sz, v = Math.abs(dx * sz - dz * sx), d = Math.hypot(dx, dz); return Math.max(0, u + .7) * 2 + (u > -.4 && v < gap / 2 + .8 ? 5 : 0) + Math.max(0, 1.35 - d) * 4 + Math.max(0, d - 2.7) * 2; };
    const here = Math.atan2(this.x - mx, this.z - mz), now = cost(this.x, this.z); if (now < .3) return [this.x, this.z, 0]; let best = here, bc = 1e9;
    for (let i = 0; i < 24; i++) { const h = here + (i - 12) / 12 * Math.PI, c = cost(...at(h)) + Math.abs(h - here) * .25; if (c < bc) { bc = c; best = h; } }
    if (bc > now - .1) return [this.x, this.z, 0]; const s = Math.max(-.8, Math.min(.8, best - here)); return [...at(here + s), Math.min(1, now / 3)];
  }
  update(dt) {
    const m = this.m, r = this.rig, c = r.ch; this.t += dt; r.feetMode = 'anchor'; r.headLook = null; const [a, b] = m.f, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let tx = this.x, tz = this.z, clip = null, ct = 0, sp = 2.1;
    if (this.st === 'pin') { const A = this.o, s = Math.sin(A.yaw), q = Math.cos(A.yaw), lx = 1.22, lz = .62; tx = A.x + lx * q + lz * s; tz = A.z - lx * s + lz * q; sp = 5.5; const d = Math.hypot(tx - this.x, tz - this.z); if (d < .35 || this.t > .7) { this.x += (tx - this.x) * Math.min(1, dt * 10); this.z += (tz - this.z) * Math.min(1, dt * 10); this.yaw = turn(this.yaw, A.yaw + Math.PI + .95, dt * 14); this.dn = (this.dn || 0) + dt; const P = m.pin; if (this.dn < .3) { clip = SOLO.refDown; ct = this.dn; } else { clip = SOLO.refCount; ct = P && P.ct > 0 ? (P.ct > .85 ? (P.ct - .85) / .15 * .12 : .12 + Math.min(.38, P.ct * .5)) : .5; if (P && P.count === 0 && P.ct < .85) ct = .5; if (!P || P.count >= 3) ct = .2; } tx = this.x; tz = this.z; } }
    else if (this.st === 'idle' && m.phase === 'live' && (a.out || b.out)) { // somebody is on the floor: wander over, and lean out to count once he gets round to it
      const n = m.count.n, q = a.out && b.out ? (n[1] > n[0] ? b : a) : a.out ? a : b, other = q.opp, [nx, nz] = sideOf(q.x, q.z), on = m.count.on, R = on ? 2.15 : .9, q0 = nx ? q.z : q.x, s = Math.max(-2, Math.min(2, q0 - 1.5 * (this.hand = q0 > .4 ? 1 : q0 < -.4 ? -1 : this.hand || 1))); this.dn = 0; tx = nx ? nx * R : s; tz = nz ? nz * R : s; if (!other.out && Math.hypot(other.x - tx, other.z - tz) < 1.1) { const g = (nx ? other.z : other.x) > s ? -1.1 : 1.1; if (nx) tz = Math.max(-2.2, Math.min(2.2, tz + g)); else tx = Math.max(-2.2, Math.min(2.2, tx + g)); }
      sp = on ? 2.6 : 1.2; this.yaw = turn(this.yaw, Math.atan2(q.x - this.x, q.z - this.z), dt * 6); if (on) { clip = SOLO.refTen; ct = m.count.t; }
    }
    else { this.dn = 0; if (this.st === 'two' || this.st === 'up') { clip = this.st === 'two' ? SOLO.refTwo : null; ct = this.t; if (this.t > 1.2) this.st = 'idle'; } else if (this.st === 'raise') { const w = this.o; tx = w.x + .62 + (w.scale - 1) * .5 + (w.def.look.belly || 0) * .6; tz = w.z + .08; sp = 2.6; } else if (this.st === 'watch') { const w = this.o; tx = w.x + 1.55; tz = w.z - 1.0; this.yaw = turn(this.yaw, Math.atan2(w.x - this.x, w.z - this.z), dt * 5); } else if (this.st === 'wave') { clip = SOLO.refWave; ct = this.t % 1.2; } else if (m.camAng != null) { const [x, z, hurry] = this.behind(m.camAng, mx, mz, Math.hypot(a.x - b.x, a.z - b.z)); tx = x; tz = z; sp = 2.1 + hurry * 2.6; this.yaw = turn(this.yaw, Math.atan2(mx - this.x, mz - this.z), dt * 6); } else { const dx = this.x - mx, dz = this.z - mz, d = Math.hypot(dx, dz) || 1; if (d < 1.75 || d > 2.7) { tx = mx + dx / d * 2.2; tz = mz + dz / d * 2.2; if (tz > 1.2) tz = -1.6; } if (m.lock && m.view) { const [vx, vz] = m.view, k = Math.sign(dx * vz - dz * vx) || 1; if ((dx * vx + dz * vz) / d > .35) { tx = mx + vz * k * 2.2; tz = mz - vx * k * 2.2; } } const L = 2.3; if (Math.abs(tx) > L || Math.abs(tz) > L) { tx = Math.max(-L, Math.min(L, tx)); tz = Math.max(-L, Math.min(L, tz)); if (Math.hypot(tx - mx, tz - mz) < 1.3) { tx = mx - Math.sign(mx || 1) * 2; } } this.yaw = turn(this.yaw, Math.atan2(mx - this.x, mz - this.z), dt * 5); } }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz), v = Math.min(sp, d * 3.5); if (d > .04) { this.x += dx / d * v * dt; this.z += dz / d * v * dt; } this.sp += ((d > .04 ? v : 0) - this.sp) * Math.min(1, dt * 8);
    this.w.root.position.set(this.x, 0, this.z); this.w.root.rotation.y = this.st === 'raise' && d < .3 ? (this.yaw = turn(this.yaw, 0, dt * 6)) : this.yaw;
    if (clip) clip.sample(ct, c); else { SOLO.refIdle.sample(this.t, c); this.ph += dt * this.sp / 1.1; const g = Math.min(1, this.sp), lx = d > .04 ? (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) / d : 0, lz = d > .04 ? (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d : 0; for (const [i, o] of [[35, 0], [41, .5]]) { const p = (this.ph + o) % 1, k = p < .55 ? 1 - 2 * p / .55 : -1 + 2 * ((p - .55) / .45); c[i] += lx * k * .28 * g; c[i + 2] += lz * k * .28 * g; c[i + 1] += (p > .55 ? Math.sin((p - .55) / .45 * Math.PI) * .10 : 0) * g; } }
    this.w.setFace(clip === SOLO.refCount ? 3 : 0); r.apply(dt); if (this.st === 'raise' && d < .4) { const h = this.o.w.boneWorld('foreL', undefined, [0, -.17, 0]); r.reach('R', h, Math.min(1, this.t * 2)); } r.ground(0);
  }
  dispose() { this.w.dispose(); }
}
