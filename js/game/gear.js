// The furniture at ringside: an announcers' table that breaks, and steel steps to pick up and throw.
import { clamp, FLOOR, setBlocks, keepOut } from './rules.js';
import { DOWNED, wrap } from './fighter.js';

const TOP = .78, GRAV = 12, TAU = Math.PI * 2; // height of the table, gravity
const TABLE = { x: -5.85, z: .6, x0: -6.35, x1: -5.38, z0: -.75, z1: 1.95 };
const HOLDING = new Set(['lift', 'carry', 'heave']), HITTABLE = new Set(['idle', 'run', 'whip', 'charge', 'guard', 'dodge', 'strike', 'runstrike', 'hit', 'groggy', 'grab', 'taunt', 'throw', 'lift', 'carry', 'heave', 'down']);
const inTable = (x, z) => x > TABLE.x0 && x < TABLE.x1 && z > TABLE.z0 && z < TABLE.z1;
export const REACH = 1.4;

export class Gear {
  constructor(m) {
    this.m = m; this.table = -1; // seconds since it broke, or -1 while it stands
    this.steps = [-1, 1].map((s) => ({ name: 'STEEL STEPS', i: s < 0 ? 0 : 1, x: s * 3, y: FLOOR + .375, z: -s * 3.975, yaw: s < 0 ? 0 : Math.PI, pitch: 0, vx: 0, vy: 0, vz: 0, spin: 0, st: 'set', by: null }));
    this.block(); this.show();
  }
  /** What still stands in the way of walking. */
  block() { setBlocks(this.table < 0 && !this.doomed, this.steps.map((s) => s.st === 'set')); }
  get standing() { return this.table < 0 && !this.doomed; }

  // ---------------------------------------------------------------- the table
  nearTable(p) { return this.standing && p.x < -3.7 && Math.abs(p.z - TABLE.z) < 2.2; }
  /** Where to do a move so that it ends on the table, or null if it is out of reach or the move does not slam anyone. */
  aim(clip, anchor, a) {
    if (!a.out || !clip?.v || !clip.hits || !this.nearTable(anchor) || !['supine', 'prone'].includes(clip.end) || !clip.hits.length) return null;
    const c = clip.v.keys[clip.v.keys.length - 1].c, lx = c[0] * a.scale, lz = c[2] * a.scale, sg = lz < 0 ? 1 : -1; // facing the table, or with their back to it
    const x = clamp(TABLE.x + Math.abs(lz), -5.2, -4.2), hit = clip.hits.reduce((b, h) => (h[1] > b[1] ? h : b))[0];
    return { end: x, hit, x: sg > 0 ? -4.1 : Math.max(x, -4.6), y: FLOOR, z: clamp(anchor.z, -.1, 1.3) + lx * sg, yaw: sg * Math.PI / 2 };
  }
  /** Someone is on their way into it, so it no longer stops them. */
  doom() { this.doomed = true; this.block(); }
  crash(f, x = TABLE.x, z = TABLE.z) {
    if (this.table >= 0) return; const m = this.m; this.table = 0; this.block(); m.emit('table', { f, x, z });
    if (!f) return; f.wreck = true; m.stats.moves++; f.opp.tally.moves++; m.hurt(f, f.opp, 'table', { name: 'THROUGH THE TABLE', big: true, pos: { x, y: FLOOR + .7, z } }); m.hitstop(.16); m.slowmo(.55, .4);
  }

  // ---------------------------------------------------------------- the steps
  /** Steel in the air, heading for this wrestler. */
  incoming(f) { return this.steps.find((s) => s.st === 'air' && !s.safe && s.by === f.opp && s.vx * (f.x - s.x) + s.vz * (f.z - s.z) > 0); }
  /** The steps this wrestler could pick up right now: in reach, and nobody closer to deal with first. */
  reach(f) {
    if (!f.out || this.steps.some((s) => s.by === f && s.st === 'held')) return null; const o = f.opp, d = f.dist(o); if (!DOWNED.has(o.st) && d < 1.5) return null;
    const s = this.steps.filter((q) => q.st === 'set' || q.st === 'loose').map((q) => [Math.hypot(q.x - f.x, q.z - f.z), q]).sort((a, b) => a[0] - b[0])[0]; return s && s[0] < REACH && !(DOWNED.has(o.st) && d < 1.6 && d < s[0]) ? s[1] : null;
  }
  lift(f, s) { f.setState('lift', { s }); f.yaw = Math.atan2(s.x - f.x, s.z - f.z); f.play('liftSteps', { fade: .08, speed: .95 + f.stats.power * .04 }); f.vx = f.vz = 0; f.combo = f.hits = 0; s.by = f; s.st = 'held'; s.from = { ...s }; this.block(); this.m.emit('liftSteps', { f }); }
  held(f) { return this.steps.find((s) => s.by === f && s.st === 'held'); }
  /** Let go without throwing. */
  drop(f, push = 0) { const s = this.held(f); if (!s) return; Object.assign(s, { st: 'air', vx: Math.sin(f.yaw) * push, vz: Math.cos(f.yaw) * push, vy: .4, spin: 0, safe: true, by: null }); }
  /** Heave them at the other wrestler if they are anywhere in front, otherwise straight ahead. */
  release(f) {
    const s = this.held(f), o = f.opp; if (!s) return; const down = DOWNED.has(o.st), c = down ? o.chest : o, aimed = o.out && Math.abs(wrap(f.angTo(o) - f.yaw)) < 1.2, d = aimed ? clamp(Math.hypot(c.x - s.x, c.z - s.z), .6, 5.2) : 3, T = .24 + d * .085, a = aimed ? Math.atan2(c.x - s.x, c.z - s.z) : f.yaw, lead = aimed && !down ? .6 : 0;
    Object.assign(s, { st: 'air', by: f, safe: false, vx: Math.sin(a) * d / T + o.vx * lead, vz: Math.cos(a) * d / T + o.vz * lead, vy: (FLOOR + (down ? .35 : 1.05) - s.y + .5 * GRAV * T * T) / T, spin: 7 }); this.m.emit('throwSteps', { f });
  }
  strike(s, o) {
    const m = this.m, f = s.by; s.safe = true; const a = Math.atan2(s.vx, s.vz), blocked = o.st === 'guard', down = o.st === 'down', at = { x: o.x, y: down ? o.y + .3 : o.y + 1.15, z: o.z };
    m.hurt(o, f, 'steel', { scale: blocked ? .45 : down ? .8 : 1, name: 'STEEL STEPS', big: true, pos: at }); m.emit('clang', { ...at, p: 1.2, f: o }); m.hitstop(.14); if (f) { f.tally.moves++; f.grip.add(10); } m.stats.moves++;
    if (down) { o.o.dur = (o.o.dur || 0) + .9; o.rig.hit(18, 0, 0); } else if (blocked) { o.guardV = 0; m.groggy(o, 1.5); } else { o.yaw = wrap(a + Math.PI); m.knock(o, 'fallBack'); o.vx = Math.sin(a) * 2.6; o.vz = Math.cos(a) * 2.6; }
    s.vx *= -.22; s.vz *= -.22; s.vy = 1.7; s.spin = -3;
  }
  fly(s, dt) {
    const m = this.m; s.vy -= GRAV * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.pitch += s.spin * dt;
    if (this.table < 0 && inTable(s.x, s.z) && s.y < FLOOR + TOP + .35) { this.crash(null, s.x, s.z); s.vx *= .3; s.vz *= .3; }
    const k = keepOut(s.x, s.z); if (k.hit && !(k.hit === 'ANNOUNCE TABLE')) { const v = Math.hypot(s.vx, s.vz); if (Math.abs(k.x - s.x) > 1e-6) s.vx *= -.3; if (Math.abs(k.z - s.z) > 1e-6) s.vz *= -.3; s.x = k.x; s.z = k.z; if (v > 2) m.emit('clang', { x: s.x, y: s.y, z: s.z, p: .7 }); }
    if (!s.safe) for (const o of m.f) if (o !== s.by && o.out && HITTABLE.has(o.st) && !m.dodging(o)) { const c = o.st === 'down' ? o.chest : o; if (Math.hypot(c.x - s.x, c.z - s.z) < .62 && s.y - o.y < (o.st === 'down' ? .7 : 2.1 * o.scale)) { this.strike(s, o); break; } }
    if (s.y > FLOOR + .4 || s.vy > 0) return; s.y = FLOOR + .4; if (s.vy < -2) { m.emit('clang', { x: s.x, y: FLOOR + .1, z: s.z, p: Math.min(1, -s.vy * .14) }); s.vy *= -.28; s.vx *= .5; s.vz *= .5; s.spin *= .4; return; }
    s.st = 'loose'; s.by = null; s.vx = s.vy = s.vz = s.spin = 0; s.rest = Math.round(s.pitch / (Math.PI / 2)) * Math.PI / 2;
  }
  tick(dt) {
    const m = this.m;
    if (this.table < 0) { const M = m.move; for (const f of M ? [M.v, M.a] : m.f) if (f.out && ['air', 'move', 'fall', 'dive'].includes(f.st) && !(M && M.t < (M.to.hit ?? 0) - .12)) { const q = f.w.boneWorld('hips'); if (inTable(q.x, q.z) && q.y < FLOOR + (f.st === 'fall' ? .68 : TOP + .2)) { this.crash(f, q.x, q.z); break; } } } else this.table += dt;
    for (const s of this.steps) {
      if (s.st === 'held') {
        const f = s.by; if (!HOLDING.has(f.st)) { this.drop(f, .6); s.safe = true; continue; }
        const l = f.w.boneWorld('handL'), x = l.x, y = l.y, z = l.z, r = f.w.boneWorld('handR'), u = f.st === 'lift' ? clamp((f.ct - .2) / .22) : 1, k = u * u * (3 - 2 * u), F = s.from, t = { x: (x + r.x) / 2, y: (y + r.y) / 2 + .42, z: (z + r.z) / 2 };
        s.x = F.x + (t.x - F.x) * k; s.y = F.y + (t.y - F.y) * k; s.z = F.z + (t.z - F.z) * k; s.yaw = F.yaw + wrap(f.yaw + Math.PI - F.yaw) * k; s.pitch = F.pitch % TAU * (1 - k); if (k >= 1) s.from = { ...s };
      } else if (s.st === 'air') this.fly(s, dt);
      else if (s.st === 'loose') {
        const e = Math.min(1, dt * 14), side = Math.abs(Math.sin(s.rest)) > .5; s.pitch += (s.rest - s.pitch) * e; s.y += (FLOOR + (side ? .45 : .375) - s.y) * e;
        for (const f of m.f) if (f.out && ['idle', 'run', 'guard', 'groggy', 'dodge', 'carry', 'charge'].includes(f.st)) { const dx = f.x - s.x, dz = f.z - s.z, d = Math.hypot(dx, dz) || .01, R = .62; if (d < R) { const q = (R - d) * Math.min(1, dt * 12); f.x += (dx / d + dz / d * .8) * q; f.z += (dz / d - dx / d * .8) * q; f.clampRing(); } } // walk round them
      }
    }
    this.show();
  }
  // ---------------------------------------------------------------- picture
  snap() { return [this.table, ...this.steps.flatMap((s) => [s.x, s.y, s.z, s.yaw, s.pitch])]; }
  show(a = this.snap()) { this.m.arena.furniture.pose(a); }
}
