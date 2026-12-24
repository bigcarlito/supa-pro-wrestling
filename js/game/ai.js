// CPU opponent. Presses the same buttons a player does; skill sets reaction and timing error.
import { emptyPad, DOWNED, wrap } from './fighter.js';
import { gauss, SWEEPS, clamp, COUNT_TIME } from './rules.js';
export class Brain {
  constructor(m, f, level) { this.m = m; this.f = f; this.lv = level; this.wait = .5; this.plan = null; this.strafe = Math.random() < .5 ? 1 : -1; }
  think(dt) {
    const f = this.f, o = f.opp, m = this.m, p = emptyPad(), lv = this.lv, d = f.dist(o); this.wait -= dt; const press = (k) => { p[k] = 1; p.any = 1; };
    if (f.st === 'lock' && m.lock) { const L = m.lock, q = this.lockPlan; if (q) { p.x = q.px; p.z = q.pz; if (L.mt >= q.t && !L.press[f.idx]) { press({ light: 'strike', heavy: 'grapple', finisher: 'special', whip: 'run' }[q.g]); this.lockPlan = null; } } return p; }
    if (f.st === 'pinned' && m.pin) { if (this.kick != null && m.pin.ct >= this.kick) { press('strike'); this.kick = null; } return p; }
    if (f.st === 'down' || f.st === 'groggy') { if (Math.random() < dt * (2 + lv * 6)) press('strike'); return p; }
    if (f.st === 'perch') { if (o.st === 'pinned') return p; if (DOWNED.has(o.st) ? f.t > .35 : f.t > 1.1) press('strike'); return p; }
    if (f.st === 'strike' && f.o.hit && !f.o.heavy) { if (Math.random() < .25 + lv * .55 && f.ct > .2) press('strike'); return p; }
    if (f.st === 'run') { if (f.o.whip) return p; if (d < 1.55 && f.facing(o, .8) && !DOWNED.has(o.st)) press('strike'); else if (DOWNED.has(o.st) && d < 1.4) press('run'); return p; }
    if (f.st !== 'idle') return p;
    // defence: catch strikes and charging opponents
    if (!this.guard && ['strike', 'runstrike'].includes(o.st) && !o.o.done && d < 1.7) { this.guard = 1; if (Math.random() < .04 + lv * .30) { press('grapple'); return p; } }
    if (!['strike', 'runstrike'].includes(o.st)) this.guard = 0;
    if ((o.st === 'run' || o.st === 'whip') && d < 1.35 && o.facing(f, .7) && !this.rg) { this.rg = 1; if (Math.random() < .15 + lv * .6) { press('grapple'); return p; } } if (o.st === 'whip' && this.rg && o.o.bounces >= 1 && d < 1.7 && o.facing(f, .8) && !this.wh) { this.wh = 1; if (Math.random() < .5 + lv * .4) { press('strike'); return p; } } if (o.st === 'whip' && o.o.bounces < 1) return p; if (o.st !== 'run' && o.st !== 'whip') this.rg = this.wh = 0;
    if (o.st === 'perch' || o.st === 'climb') { this.go(p, o, d, 1.3); if (d < 1.8 && Math.random() < dt * (1 + lv * 5)) press('strike'); return p; }
    const c = DOWNED.has(o.st) ? o.chest : o, dd = Math.hypot(c.x - f.x, c.z - f.z);
    if (o.st === 'down') {
      if (this.job !== 'down') { this.job = 'down'; const r = Math.random(), big = o.lastBigT < 5 ? o.lastBig : 'none', canPin = (f.noPin || 0) < m.time, pin = !canPin ? 0 : big === 'finisher' ? 1 : o.hp < 12 ? .85 : o.hp < 30 ? .42 : big !== 'none' && o.hp < 55 ? .20 : .03; const corner = Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => Math.hypot(f.x - x * 2.5, f.z - z * 2.5))); this.act = r < pin ? 'pin' : r < pin + (f.stats.speed - 3) * .07 && corner < 2.7 && o.o.dur - o.t > 1.7 ? 'climb' : r < pin + .5 ? 'stomp' : r < pin + .62 && f.mom.v < 95 ? 'taunt' : 'pickup'; this.wait = .15 + (1 - lv) * .45; }
      if (this.act === 'climb') { const cx = Math.sign(f.x) || 1, cz = Math.sign(f.z) || 1, e = { x: cx * 2.45, z: cz * 2.45 }; const q = Math.hypot(e.x - f.x, e.z - f.z); if (m.corner(f) && q < .7) press('special'); else this.go(p, e, q, .1); return p; }
      if (this.act === 'taunt') { if (d < 1.8 && this.wait > -.6) { this.go(p, { x: f.x * 2 - o.x, z: f.z * 2 - o.z }, 2, 0); return p; } press('special'); this.act = 'pickup'; return p; }
      if (dd > 1.05) this.go(p, c, dd, .6); if (dd < 1.35 && this.wait < 0) { press({ pin: 'special', stomp: 'strike', pickup: 'grapple' }[this.act]); if (this.act === 'stomp') { p.x ||= .01; this.act = Math.random() < .45 ? 'stomp' : o.hp < 24 && (f.noPin || 0) < m.time ? 'pin' : 'pickup'; } this.wait = .25 + (1 - lv) * .5; } return p;
    }
    this.job = null; const hot = f.mom.supa > 0;
    if (o.st === 'getup') { if (d < 1.1) this.go(p, { x: f.x * 2 - o.x, z: f.z * 2 - o.z }, 1, 0); return p; }
    if (d > 3.1 && this.wait < 0 && Math.random() < dt * (.5 + f.stats.speed * .12)) { press('run'); p.x = Math.sin(f.angTo(o)); p.z = Math.cos(f.angTo(o)); this.wait = 1; return p; }
    if (d > 2.6 && f.mom.v > 55 && !hot && Math.random() < dt * .8) { press('special'); return p; }
    if (d > 1.12) { this.go(p, o, d, 1.0); const s = this.strafe * .35; const a = f.angTo(o); p.x += Math.cos(a) * s; p.z -= Math.sin(a) * s; if (Math.random() < dt * .5) this.strafe *= -1; }
    if (d < 1.3 && this.wait < 0) { const wantG = hot ? .92 : o.st === 'groggy' ? .9 : o.st === 'grab' ? .1 : .46 + (f.stats.tech - 5) * .02 + (f.stats.power - 6) * .015; press(Math.random() < wantG ? 'grapple' : 'strike'); this.wait = .16 + (1 - lv) * .75 * Math.random() + (o.st === 'groggy' ? 0 : .10); }
    return p;
  }
  go(p, t, d, stop) { if (d < stop) return; const a = Math.atan2(t.x - this.f.x, t.z - this.f.z); p.x = Math.sin(a); p.z = Math.cos(a); }
  planLock(L) {
    const f = this.f, lv = this.lv, o = L.mv[f.idx], r = Math.random(), hurt = f.opp.hp < 55; const g = o.finisher ? (r < .75 + lv * .2 ? 'finisher' : 'heavy') : r < .10 ? 'whip' : r < .10 + .36 + (hurt ? .10 : 0) + lv * .14 ? 'heavy' : 'light';
    const sd = .088 - lv * .066 + f.tired * .018, pass = Math.random() < .62 + lv * .25 ? 0 : 1; let x = clamp(L.center + gauss() * sd, .02, .98); const t = pass ? SWEEPS[0] + (1 - x) * SWEEPS[1] : x * SWEEPS[0]; const pick = [[0, 0], [0, -1], [0, 1]][(Math.random() * 3) | 0]; this.lockPlan = { g, t, px: pick[0], pz: pick[1] };
  }
  planKick(P) { const lv = this.lv, sd = .150 - lv * .085; const lazy = P.count === 0 && this.f.hp > 60 ? .35 : P.count === 0 ? .55 : 0; this.kick = Math.random() < lazy ? null : clamp(P.center + gauss() * sd, .03, .97) * COUNT_TIME; }
}
export { wrap };
