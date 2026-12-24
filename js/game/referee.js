// The official: keeps his distance, dives in for the count, raises the winner's hand.
import { Wrestler } from '../model/wrestler.js';
import { Rig } from '../anim/pose.js';
import { REFEREE } from '../data/roster.js';
import { SOLO, turn } from './fighter.js';
export class Referee {
  constructor(scene, match) { this.m = match; this.w = new Wrestler(REFEREE); this.rig = new Rig(this.w); scene.add(this.w.root); this.x = 0; this.z = -1.9; this.yaw = 0; this.st = 'idle'; this.t = 0; this.ph = 0; this.sp = 0; }
  call(what, o) { if (what === 'pin') { const s = Math.sin(o.yaw), q = Math.cos(o.yaw), lx = 2.05, lz = .75; this.x = Math.max(-2.6, Math.min(2.6, o.x + lx * q + lz * s)); this.z = Math.max(-2.6, Math.min(2.6, o.z - lx * s + lz * q)); this.yaw = o.yaw + Math.PI + .95; } this.t = 0; this.st = what; this.o = o; this.rig.fade(what === 'pin' ? .22 : .18); }
  slap() { this.slapT = 0; }
  update(dt) {
    const m = this.m, r = this.rig, c = r.ch; this.t += dt; r.feetMode = 'anchor'; r.headLook = null; const [a, b] = m.f, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let tx = this.x, tz = this.z, clip = null, ct = 0, sp = 2.1;
    if (this.st === 'pin') { const A = this.o, s = Math.sin(A.yaw), q = Math.cos(A.yaw), lx = 1.22, lz = .62; tx = A.x + lx * q + lz * s; tz = A.z - lx * s + lz * q; sp = 5.5; const d = Math.hypot(tx - this.x, tz - this.z); if (d < .35 || this.t > .7) { this.x += (tx - this.x) * Math.min(1, dt * 10); this.z += (tz - this.z) * Math.min(1, dt * 10); this.yaw = turn(this.yaw, A.yaw + Math.PI + .95, dt * 14); this.dn = (this.dn || 0) + dt; const P = m.pin; if (this.dn < .3) { clip = SOLO.refDown; ct = this.dn; } else { clip = SOLO.refCount; ct = P && P.ct > 0 ? (P.ct > .85 ? (P.ct - .85) / .15 * .12 : .12 + Math.min(.38, P.ct * .5)) : .5; if (P && P.count === 0 && P.ct < .85) ct = .5; if (!P || P.count >= 3) ct = .2; } tx = this.x; tz = this.z; } }
    else { this.dn = 0; if (this.st === 'two' || this.st === 'up') { clip = this.st === 'two' ? SOLO.refTwo : null; ct = this.t; if (this.t > 1.2) this.st = 'idle'; } else if (this.st === 'raise') { const w = this.o; tx = w.x + .62; tz = w.z - .06; sp = 2.6; } else if (this.st === 'wave') { clip = SOLO.refWave; ct = this.t % 1.2; } else { const dx = this.x - mx, dz = this.z - mz, d = Math.hypot(dx, dz) || 1; if (d < 1.75 || d > 2.7) { tx = mx + dx / d * 2.2; tz = mz + dz / d * 2.2; if (tz > 1.2) tz = -1.6; } const L = 2.3; if (Math.abs(tx) > L || Math.abs(tz) > L) { tx = Math.max(-L, Math.min(L, tx)); tz = Math.max(-L, Math.min(L, tz)); if (Math.hypot(tx - mx, tz - mz) < 1.3) { tx = mx - Math.sign(mx || 1) * 2; } } this.yaw = turn(this.yaw, Math.atan2(mx - this.x, mz - this.z), dt * 5); } }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz), v = Math.min(sp, d * 3.5); if (d > .04) { this.x += dx / d * v * dt; this.z += dz / d * v * dt; } this.sp += ((d > .04 ? v : 0) - this.sp) * Math.min(1, dt * 8);
    this.w.root.position.set(this.x, 0, this.z); this.w.root.rotation.y = this.st === 'raise' && d < .3 ? (this.yaw = turn(this.yaw, 0, dt * 6)) : this.yaw;
    if (clip) clip.sample(ct, c); else { SOLO.refIdle.sample(this.t, c); this.ph += dt * this.sp / 1.1; const g = Math.min(1, this.sp), lx = d > .04 ? (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) / d : 0, lz = d > .04 ? (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d : 0; for (const [i, o] of [[35, 0], [41, .5]]) { const p = (this.ph + o) % 1, k = p < .55 ? 1 - 2 * p / .55 : -1 + 2 * ((p - .55) / .45); c[i] += lx * k * .28 * g; c[i + 2] += lz * k * .28 * g; c[i + 1] += (p > .55 ? Math.sin((p - .55) / .45 * Math.PI) * .10 : 0) * g; } }
    this.w.setFace(clip === SOLO.refCount ? 3 : 0); r.apply(dt); if (this.st === 'raise' && d < .4) { const h = this.o.w.boneWorld('handR'); r.reach('L', h, Math.min(1, this.t * 2)); } r.ground(0);
  }
  dispose() { this.w.dispose(); }
}
