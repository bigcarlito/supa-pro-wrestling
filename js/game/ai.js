// CPU opponent. Presses the same buttons a player does; skill sets reaction and timing error.
import { emptyPad, DOWNED, wrap } from './fighter.js';
import { gauss, SWEEPS, clamp, COUNT_TIME, TRIP, LONG, FULL, GRIP } from './rules.js';
export class Brain {
  constructor(m, f, level) { this.m = m; this.f = f; this.lv = level; this.wait = .5; this.plan = null; this.strafe = Math.random() < .5 ? 1 : -1; this.kicky = ['superkick', 'spinkick'].includes(f.def.moves.heavyStrike) ? .6 : .35; }
  /** Decide, then keep a strike button down for as long as this one was meant to be held. */
  think(dt) { const p = this.decide(dt), f = this.f; if (p.strike) { this.hb = p.strike; this.hd = this.big || 0; this.big = 0; } else if (this.hd > 0 && ['charge', 'strike'].includes(f.st)) this.hd -= dt; else this.hd = 0; if (this.hd > 0) p.held = this.hb; return p; }
  decide(dt) {
    const f = this.f, o = f.opp, m = this.m, p = emptyPad(), lv = this.lv, d = f.dist(o); this.wait -= dt; this.hold = (this.hold || 0) - dt; const press = (k, v = 1) => { p[k] = v; p.any = 1; }, hit = () => press('strike', Math.random() < this.kicky ? 2 : 1);
    if (f.st === 'lock' && m.lock) { const L = m.lock, q = this.lockPlan; if (q) { p.x = q.px; p.z = q.pz; if (L.mt >= q.t && !L.press[f.idx]) { press({ light: 'strike', heavy: 'grapple', finisher: 'special', whip: 'run' }[q.g]); this.lockPlan = null; } } return p; }
    if (f.st === 'pinned' && m.pin) { if (this.kick != null && m.pin.ct >= this.kick) { press('strike'); this.kick = null; } return p; }
    if (f.st === 'down' || f.st === 'groggy' || f.st === 'corner') { if (Math.random() < dt * (2 + lv * 6)) press('strike'); return p; }
    if (f.st === 'perch') { if (o.st === 'pinned') return p; if (DOWNED.has(o.st) ? f.t > .35 : f.t > 1.1) press('strike'); return p; }
    if (f.st === 'hit') { if (this.hg == null) { this.hg = Math.random() < .15 + lv * .2; this.wait = f.o.dur + .03 + (1 - lv) * .35 * Math.random(); } if (this.hg) { p.guard = 1; this.hold = .25 + Math.random() * .3; } return p; } this.hg = null;
    // landed one: their turn now, so cover up or wait for the answer
    if (m.time < f.rest) { if (this.rk !== f.rest) { this.rk = f.rest; const open = ['groggy', 'corner', 'fall'].includes(o.st); if (!open && Math.random() < .15 + lv * .45) this.hold = f.rest - m.time + .1 + Math.random() * .35; this.wait = f.rest - m.time + (open ? .02 : .04) + (1 - lv) * .5 * Math.random(); } if (this.hold > 0) p.guard = 1; return p; }
    if (f.st === 'guard') { if (['strike', 'runstrike'].includes(o.st) && !o.o.done && Math.random() < lv) this.hold = Math.max(this.hold, .22); p.guard = this.hold > 0 ? 1 : 0; if (o.st === 'grab' && Math.random() < lv * .4) press('strike'); if (o.st === 'groggy') p.guard = 0; if (f.counterT > m.time && Math.random() < dt * (2 + lv * 9)) hit(); return p; }
    if (f.st === 'run') { if (f.o.whip) return p; if (d < 1.55 && f.facing(o, .8) && !DOWNED.has(o.st)) hit(); else if (DOWNED.has(o.st) && d < 1.4) press('run'); return p; }
    if (f.st === 'charge') { if (d > 1.15) this.go(p, o, d, 1); return p; } if (f.st !== 'idle') return p; const grip = !f.grip.spent, wind = () => { const r = Math.random(), slow = ['groggy', 'corner', 'hit'].includes(o.st) || d > 1.5; this.big = r < (slow ? .30 : .06 + lv * .05) ? FULL + .06 : r < (slow ? .70 : .30) ? LONG + .06 : 0; };
    if (o.st === 'charge' && d < 1.5 && !this.cg && o.ht > .22) { this.cg = 1; const r = Math.random(); if (r < .15 + lv * .5) { hit(); return p; } if (r < .25 + lv * .7) { const a = f.angTo(o) + Math.PI / 2 * this.strafe; p.x = Math.sin(a); p.z = Math.cos(a); p.guard = p.guardHit = 1; return p; } } if (o.st !== 'charge') this.cg = 0;
    // defence: catch strikes and charging opponents
    if (!this.guard && ['strike', 'runstrike'].includes(o.st) && !o.o.done && d < 1.9) {
      this.guard = 1; const r = Math.random(), c = .03 + lv * .16, b = c + .10 + lv * .42 * Math.min(1, f.guardV / 60), s = b + lv * .10; if (r < c) { press('grapple'); return p; }
      if (r < b) { this.hold = .30 + Math.random() * .35; p.guard = p.guardHit = 1; return p; } if (r < s) { const a = f.angTo(o) + Math.PI / 2 * this.strafe; p.x = Math.sin(a); p.z = Math.cos(a); p.guard = p.guardHit = 1; return p; }
    }
    if (o.st === 'grab' && !this.gg && d < 2) { this.gg = 1; if (Math.random() < .1 + lv * .5) { if (o.o.whip && Math.random() < .6) { this.hold = .3; p.guard = p.guardHit = 1; } else press('strike'); return p; } } if (o.st !== 'grab') this.gg = 0;
    if (!['strike', 'runstrike'].includes(o.st)) this.guard = 0;
    if ((o.st === 'run' || o.st === 'whip') && d < 1.35 && o.facing(f, .7) && !this.rg) { this.rg = 1; if (Math.random() < .15 + lv * .6) { press('grapple'); return p; } } if (o.st === 'whip' && this.rg && o.o.bounces >= 1 && d < 1.7 && o.facing(f, .8) && !this.wh) { this.wh = 1; if (Math.random() < .5 + lv * .4) { press('strike'); return p; } } if (o.st === 'whip') { if (this.wb !== o.o.bounces) { this.wb = o.o.bounces; this.wh = this.rg = 0; } return p; } if (o.st !== 'run' && o.st !== 'whip') this.rg = this.wh = 0;
    if (o.st === 'perch' || o.st === 'climb') { this.go(p, o, d, 1.3); if (d < 1.8 && Math.random() < dt * (1 + lv * 5)) press('strike'); return p; }
    const c = DOWNED.has(o.st) ? o.chest : o, dd = Math.hypot(c.x - f.x, c.z - f.z);
    if (o.st === 'down') {
      if (this.job !== 'down') { this.job = 'down'; const r = Math.random(), big = o.lastBigT < 5 ? o.lastBig : 'none', canPin = (f.noPin || 0) < m.time, pin = !canPin ? 0 : big === 'finisher' ? 1 : o.hp < 12 ? .85 : o.hp < 30 ? .42 : big !== 'none' && o.hp < 55 ? .20 : .03; const corner = Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => Math.hypot(f.x - x * 2.5, f.z - z * 2.5))); this.act = r < pin ? 'pin' : r < pin + (f.stats.speed - 3) * .07 && corner < 2.7 && o.o.dur - o.t > 1.7 ? 'climb' : r < pin + .5 ? 'stomp' : r < pin + .62 && f.mom.v < 95 ? 'taunt' : 'pickup'; this.wait = .15 + (1 - lv) * .45; }
      if (this.act === 'pickup' && (!grip || Math.random() < .35)) this.act = 'stomp';
      if (this.act === 'climb') { const cx = Math.sign(f.x) || 1, cz = Math.sign(f.z) || 1, e = { x: cx * 2.45, z: cz * 2.45 }; const q = Math.hypot(e.x - f.x, e.z - f.z); if (m.corner(f) && q < .7) press('special'); else this.go(p, e, q, .1); return p; }
      if (this.act === 'taunt') { if (d < 1.8 && this.wait > -.6) { this.go(p, { x: f.x * 2 - o.x, z: f.z * 2 - o.z }, 2, 0); return p; } press('special'); this.act = 'pickup'; return p; }
      if (dd > 1.05) this.go(p, c, dd, .6); if (dd < 1.35 && this.wait < 0) { press({ pin: 'special', stomp: 'strike', pickup: 'grapple' }[this.act]); if (this.act === 'stomp') { this.big = Math.random() < .45 ? (o.o.dur - o.t > 1.4 ? FULL : LONG) + .06 : 0; this.act = Math.random() < .45 ? 'stomp' : o.hp < 24 && (f.noPin || 0) < m.time ? 'pin' : grip && Math.random() < .55 ? 'pickup' : 'stomp'; } this.wait = .25 + (1 - lv) * .5; } return p;
    }
    this.job = null; const hot = f.mom.supa > 0;
    // they are hung up in the corner: charge if there is room, otherwise work them over
    if (o.st === 'corner') { if (d > 1.7) { if (this.wait < 0) { press('run'); p.x = Math.sin(f.angTo(o)); p.z = Math.cos(f.angTo(o)); this.wait = .5; } } else if (d > 1.1) this.go(p, o, d, 1); else if (this.wait < 0) { if (grip && Math.random() < .2) press('grapple'); else { wind(); hit(); } this.wait = .06 + (1 - lv) * .3; } return p; }
    if (o.st === 'getup') { if (d < 1.1) this.go(p, { x: f.x * 2 - o.x, z: f.z * 2 - o.z }, 1, 0); return p; }
    if (d > 3.1 && this.wait < 0 && Math.random() < dt * (.5 + f.stats.speed * .12)) { press('run'); p.x = Math.sin(f.angTo(o)); p.z = Math.cos(f.angTo(o)); this.wait = 1; return p; }
    if (d > 2.6 && f.mom.v > 55 && !hot && Math.random() < dt * .8) { press('special'); return p; }
    if (d > 1.12) { this.go(p, o, d, 1.0); const s = this.strafe * .35; const a = f.angTo(o); p.x += Math.cos(a) * s; p.z -= Math.sin(a) * s; if (Math.random() < dt * .5) this.strafe *= -1; }
    if (d < 1.3 && this.wait < 0) { const wantG = !grip ? 0 : hot ? .85 : o.st === 'groggy' ? .40 : o.st === 'grab' ? .05 : o.st === 'guard' ? .3 + lv * .3 : .05 + (f.stats.tech - 5) * .01 + (f.stats.power - 6) * .008; if (Math.random() < wantG) press('grapple'); else { if (o.daze > TRIP + 5 && o.st === 'idle' && Math.random() < .2) { const a = f.angTo(o) + Math.PI; p.x = Math.sin(a); p.z = Math.cos(a); press('strike', 2); } else if (!grip || Math.random() > .03 + lv * .03) { wind(); hit(); } else { press('grapple'); const a = f.angTo(o) + Math.PI; p.x = Math.sin(a); p.z = Math.cos(a); } } this.wait = .10 + (1 - lv) * .45 * Math.random() + (o.st === 'groggy' ? 0 : .06); }
    return p;
  }
  go(p, t, d, stop) { if (d < stop) return; const a = Math.atan2(t.x - this.f.x, t.z - this.f.z); p.x = Math.sin(a); p.z = Math.cos(a); }
  planLock(L) {
    const f = this.f, lv = this.lv, o = L.mv[f.idx], r = Math.random(), hurt = f.opp.hp < 55; const g = o.finisher ? (r < .75 + lv * .2 ? 'finisher' : 'heavy') : r < .15 ? 'whip' : r < .15 + .34 + (hurt ? .10 : 0) + lv * .14 ? 'heavy' : 'light';
    const cs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [x * 2.4 - L.anchor.x, z * 2.4 - L.anchor.z]).filter((c) => Math.hypot(...c) > 2), aim = g === 'whip' && Math.random() < .35 + lv * .5 ? cs[(Math.random() * cs.length) | 0] : null;
    const sd = .112 - lv * .078 + f.tired * .02, x = clamp(L.center + gauss() * sd, .02, .98), t = x * SWEEPS[0]; const pick = [[0, 0], [0, -1], [0, 1]][(Math.random() * 3) | 0]; const n = aim && Math.hypot(...aim); this.lockPlan = { g, t, px: aim ? aim[0] / n : pick[0], pz: aim ? aim[1] / n : pick[1] };
  }
  planKick(P) { const lv = this.lv, sd = .150 - lv * .085; const lazy = P.count === 0 && this.f.hp > 60 ? .35 : P.count === 0 ? .55 : 0; this.kick = Math.random() < lazy ? null : clamp(P.center + gauss() * sd, .03, .97) * COUNT_TIME; }
}
export { wrap };
