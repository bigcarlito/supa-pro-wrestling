// The broadcast truck: picks shots, keeps the action framed, shakes on impact.
import * as THREE from 'three';
import { profileTurn } from '../game/rules.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Director {
  constructor(cam) { this.cam = cam; this.pos = V(0, 3, 9); this.look = V(0, 1, 0); this.fov = 34; this.shot = { k: 'hard' }; this.t = 0; this.trauma = 0; this.n = 0; this.free = null; this.amount = 1; this.b = 0; this.bv = 0; this.punch = 0; this.q = 0; this.qt = 0; this.side = false; this.o = 0; this.ang = 0; this.av = 0; }
  shake(v) { this.trauma = Math.min(1, this.trauma + v * this.amount); }
  /** A big body hitting the canvas: the whole picture heaves and rolls, harder the bigger the slam, and takes a moment to settle. `p` is the size of the slam, where an ordinary body slam is 1. */
  quake(p) { const v = Math.max(0, Math.min(1.25, (p - .6) * 1.3)) * this.amount; if (v > this.q) { this.q = v; this.qt = 0; } }
  /** One hard bounce: the picture drops, kicks in towards the action and springs back. */
  jolt(v) { v *= this.amount; this.bv = Math.max(-3.2, this.bv - v * 2.2); this.punch = Math.max(this.punch, Math.min(1.3, v)); }
  set(shot, cut = true) { this.shot = shot; this.t = 0; this.snap = cut; }
  /** Absolute shot used by entrances, menus and replays. */
  manual(pos, look, fov = 40, ease = 0) { this.free = { pos: V(...pos), look: V(...look), fov, ease }; if (!ease) { this.pos.copy(this.free.pos); this.look.copy(this.free.look); this.fov = fov; } }
  release(cut = true) { this.free = null; this.set({ k: 'hard' }, cut); }
  /** Side-on mode: swing round the ring so the pair stay in profile, like a 2D fighter. Holds still through throws and when they are too close to tell. */
  track(dt, m) {
    const [a, b] = m.f, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), t = m.move ? 0 : profileTurn(this.ang, dx, dz), off = Math.sign(t) * Math.max(0, Math.abs(t) - .06), w = Math.max(0, Math.min(1, (d - .4) / .6));
    if (this.snap) { this.ang += t; this.av = 0; } this.av += (Math.max(-1.7, Math.min(1.7, off * 4.5)) * w - this.av) * (1 - Math.exp(-dt * 8)); this.ang += this.av * dt;
  }
  /** Is this shot the side-on view? Finishers, pins and celebrations keep their own cameras. */
  get profile() { const s = this.shot; return this.side && !this.free && (s.k === 'hard' || s.k === 'lock' || s.k === 'dive' || (s.k === 'move' && !s.M.finisher)); }
  update(dt, m) {
    this.t += dt; const p = V(0, 0, 0), l = V(0, 0, 0); let fov = 34, ease = 5; const as = this.cam.aspect, wide = as < 1.45 ? 1.45 / as : 1;
    if (this.free) { p.copy(this.free.pos); l.copy(this.free.look); fov = this.free.fov; ease = this.free.ease || 99; }
    else if (m) {
      const [a, b] = m.f, A = a.w.boneWorld('hips'), Bp = b.w.boneWorld('hips'), mx = (A.x + Bp.x) / 2, mz = (A.z + Bp.z) / 2, my = (A.y + Bp.y) / 2, spread = Math.hypot(A.x - Bp.x, (A.z - Bp.z) * .8), s = this.shot, k = s.k;
      const isOut = a.out || b.out, floor = isOut && (k === 'move' ? a.out : k === 'dive' ? s.f.o.y1 < 0 || s.f.out : true); this.o = this.snap ? +isOut : this.o + (isOut - this.o) * (1 - Math.exp(-dt * 5)); const o = this.o; // how far the picture has moved from the ring to the floor outside it
      if (this.side) this.track(dt, m); m.camAng = this.profile ? this.ang : null;
      if (this.profile) {
        fov = 33; ease = 9; const gap = Math.hypot(b.x - a.x, b.z - a.z), d = Math.max(4.9, (gap / 2 + 1.0) / (Math.tan(fov * Math.PI / 360) * as)) * (k === 'move' ? .94 : s.zoom ? (1 + s.zoom) / 2 : 1), hi = Math.max(0, Math.max(A.y, Bp.y) - 1.2), sx = Math.sin(this.ang), sz = Math.cos(this.ang);
        p.set(mx + sx * d, 1.12 + d * .10 + hi * .35 + (s.up || 0), mz + sz * d); l.set(mx, .98 + hi * .40 + (s.up || 0), mz); if (o > .01) { const D = d + .5 * o; p.set(mx + sx * D, p.y + (2.75 - p.y + (s.up || 0) * .6) * o, mz + sz * D); l.y += (my - .2 + (s.up || 0) * .7 - l.y) * o; }
      }
      else if (floor && (k === 'hard' || k === 'lock' || k === 'move' || k === 'dive')) { // from above the ring or the front row, always looking the same way so the stick keeps its meaning
        const sp = Math.hypot(A.x - Bp.x, (A.z - Bp.z) * .8, A.y - Bp.y), d = (5.3 + Math.max(0, sp - 1.2) * .95) * Math.pow(wide, .85) * (k === 'move' ? .86 : s.zoom || 1); p.set(mx * .84, 2.35 + d * .12 + (s.up || 0) * .8 + (a.out !== b.out && mz < 0 ? Math.min(2.2, -mz * 1.1) : mz < -2 ? .5 : 0), mz + d); l.set(mx * .97, my - .25 + (s.up || 0) * .8, mz - .1); ease = 5; fov = 35;
      }
      else if (k === 'hard') { const top = a.st === 'perch' || b.st === 'perch' || a.st === 'climb' || b.st === 'climb' ? .9 : 0, d = top + (5.35 + Math.max(0, spread - 1.2) * .92) * Math.pow(wide, .85) * (s.zoom || 1); p.set(mx * .62, 2.05 + d * .115 + Math.max(0, Math.max(A.y, Bp.y) - 1.3) * .4, mz * .45 + d); l.set(mx * .86, .92 + top * .5 + (my - .9) * .35, mz * .5 - .25); if (s.up) { p.y += s.up; l.y += s.up; } ease = 6; fov = 35; }
      else if (k === 'lock') {
        // Side-on to the pair, so neither hides the other, with player 1 on the left to match the meter unless that means shooting from the entrance side.
        const d = 4.35 * wide, ax = Bp.x - A.x, az = Bp.z - A.z, n = Math.hypot(ax, az) || 1; let sx = -az / n, sz = ax / n; if (sz < -.3) { sx = -sx; sz = -sz; }
        const w = Math.sin(this.t * .35) * .11; p.set(mx + (sx + sz * w) * d, 1.45, mz + (sz - sx * w) * d); l.set(mx, .72, mz); fov = 32; ease = 5; m.view = [sx, sz];
      }
      else if (k === 'move') {
        const an = s.M.anchor, cx = (A.x + Bp.x) / 2, cz = (A.z + Bp.z) / 2, y = Math.max(.75, Math.min(1.6, my + .1)); const f = [Math.sin(an.yaw), Math.cos(an.yaw)]; let side = [f[1], -f[0]]; if (side[1] < 0) side = [-side[0], -side[1]]; if (Math.abs(side[1]) < .2) side[1] = .2; const u = this.t; let ang = 0, d = 4.3, h = 1.25;
        switch (s.style) { case 'side': d = 4.2 - u * .28; h = 1.15; ang = .15; break; case 'low': d = 3.9 - u * .15; h = .38; ang = .5 - u * .06; break; case 'orbit': d = 4.4; h = 1.0 + u * .16; ang = -.65 + u * .42; break; case 'track': d = 4.4; h = .95; ang = .55 - u * .18; break; case 'close': d = 3.3 - u * .1; h = 1.35; ang = .35; break; case 'top': d = 2.3; h = 3.9; ang = .1; break; case 'face': { const H = s.M.a.w.boneWorld('head'); const q = [f[0] * .75 + side[0] * .8, f[1] * .75 + side[1] * .8]; p.set(H.x + q[0] * 1.25, H.y + .02, H.z + q[1] * 1.25); l.copy(H); fov = 36; ease = 14; } break; default: d = 4.6; h = 1.4; ang = 0; }
        if (s.style !== 'face') { const c = Math.cos(ang), n = Math.sin(ang), dx = side[0] * c - side[1] * n, dz = side[0] * n + side[1] * c; d *= wide; p.set(cx + dx * d, h + Math.max(0, y - 1.1) * .5, cz + dz * d); l.set(cx, y, cz); fov = 36; ease = 7; }
      }
      else if (k === 'pin') { const an = s.P.anchor, f = [Math.sin(an.yaw), Math.cos(an.yaw)], sx = [f[1], -f[0]]; const dz = 1, u = this.t; const sd = -.55 + u * .10; p.set(an.x + f[0] * 2.75 * dz * wide + sx[0] * sd, .84 + (s.P.lift || 0) * 2.4 + u * .02, an.z + f[1] * 2.75 * dz * wide + sx[1] * sd); l.set(an.x + sx[0] * .36, .30, an.z + sx[1] * .36); fov = 37; ease = 6; }
      else if (k === 'dive') { const f = s.f, ax = s.tx, az = s.tz, dx = ax - s.x0, dz = az - s.z0, n = Math.hypot(dx, dz) || 1; let sx = -dz / n, sz = dx / n; if (sz < 0) { sx = -sx; sz = -sz; } p.set(Math.max(-3.7, Math.min(3.7, ax + sx * 3.0 + dx / n * 1.4)), .62, Math.max(-3.7, Math.min(3.9, az + sz * 3.0 + dz / n * 1.4))); const H = f.w.boneWorld('chest'); l.set(H.x * .5 + ax * .5, Math.max(.6, (H.y + .1) * .5), H.z * .5 + az * .5); fov = 54; ease = 9; if (!s.placed) { s.placed = p.clone(); } p.copy(s.placed); }
      else if (k === 'win') { const w = m.winner, u = this.t; const a2 = -.5 + u * .16; p.set(w.x + Math.sin(a2) * 3.3 * wide, 1.05 + u * .05, w.z + Math.cos(a2) * 3.3 * wide); l.set(w.x + .1, 1.06 * w.scale, w.z); if (s.off) { l.x -= Math.cos(a2) * s.off; l.z += Math.sin(a2) * s.off; } fov = 38; ease = 4; }
    }
    if (this.snap) { this.pos.copy(p); this.look.copy(l); this.fov = fov; this.snap = false; } else { const e = 1 - Math.exp(-dt * ease); this.pos.lerp(p, e); this.look.lerp(l, e); this.fov += (fov - this.fov) * e; }
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    for (let h = Math.min(dt, .05), i = 0; i < 2; i++) { this.bv += (-this.b * 520 - this.bv * 17) * h / 2; this.b += this.bv * h / 2; } this.punch *= Math.exp(-dt * 9); const zoom = this.fov * (1 - this.punch * .075); const q = this.trauma * this.trauma; this.n += dt * 42; const n = (i) => Math.sin(this.n * (1 + i * .31) + i * 9) * Math.sin(this.n * .57 + i * 3);
    this.q *= Math.exp(-dt * 3); this.qt += dt; const Q = this.q, T = this.qt, hx = Math.sin(T * 47 + 1) * Q * .20, hy = -Math.cos(T * 39) * Q * .36;
    this.cam.position.set(this.pos.x + n(1) * q * .26 + hx, this.pos.y + n(2) * q * .32 + this.b + hy, this.pos.z + n(3) * q * .10); this.cam.lookAt(this.look.x + n(4) * q * .13, this.look.y + n(5) * q * .16 + this.b * 1.5 + hy * 1.5, this.look.z); this.cam.rotation.z += n(6) * q * .045 + Math.sin(T * 33) * Q * .05; if (Math.abs(this.cam.fov - zoom) > .01) { this.cam.fov = zoom; this.cam.updateProjectionMatrix(); }
  }
}
