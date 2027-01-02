// CPU opponent. Presses the same buttons a player does; skill sets reaction and timing error.
import { emptyPad, DOWNED, wrap } from './fighter.js';
import { gauss, SWEEPS, clamp, COUNT_TIME, cpuPushes, climbTime, POSE, splashDodge, TRIP, LONG, FULL, GRIP, STRIP, sideOf, keepOut, wayRound } from './rules.js';
export class Brain {
  constructor(m, f, level) { this.m = m; this.f = f; this.lv = level; this.wait = .5; this.plan = null; this.strafe = Math.random() < .5 ? 1 : -1; this.kicky = ['superkick', 'spinkick'].includes(f.def.moves.heavyStrike) ? .6 : .35; }
  /** Decide, then keep a strike button down for as long as this one was meant to be held. */
  think(dt) { const p = this.decide(dt), f = this.f; if (p.strike) { this.hb = p.strike; this.hd = this.big || 0; this.big = 0; } else if (this.hd > 0 && ['charge', 'strike'].includes(f.st)) this.hd -= dt; else this.hd = 0; if (this.hd > 0) p.held = this.hb; return p; }
  decide(dt) {
    const f = this.f, o = f.opp, m = this.m, p = emptyPad(), lv = this.lv, d = f.dist(o); this.wait -= dt; this.hold = (this.hold || 0) - dt; const press = (k, v = 1) => { p[k] = v; p.any = 1; }, hit = () => press('strike', Math.random() < this.kicky ? 2 : 1);
    if (f.st === 'lock' && m.lock) { const L = m.lock, q = this.lockPlan; if (q) { p.x = q.px; p.z = q.pz; if (L.mt >= q.t && !L.press[f.idx]) { press({ light: 'strike', heavy: 'grapple', finisher: 'special', whip: 'run' }[q.g]); this.lockPlan = null; } } return p; }
    if (f.st === 'pinned' && m.pin) { if (this.kick != null && m.pin.ct >= this.kick) { press('strike'); this.kick = null; } return p; }
    if (f.st === 'down') { if (Math.random() < dt * cpuPushes(lv, f.mom.heart)) press(f.o.key === 'strike' ? 'grapple' : 'strike'); return p; }
    if (f.st === 'groggy' || f.st === 'corner') { if (Math.random() < dt * (2 + lv * 6)) press('strike'); return p; }
    if (f.st === 'perch') { if (o.st === 'pinned') return p; if (f.t > POSE + (DOWNED.has(o.st) ? 0 : .5)) press('strike'); return p; }
    if (f.st === 'hit') { if (this.hg == null) { this.hg = Math.random() < .15 + lv * .2; this.wait = f.o.dur + .03 + (1 - lv) * .35 * Math.random(); } if (this.hg) { p.guard = 1; this.hold = .25 + Math.random() * .3; } return p; } this.hg = null;
    // somebody is flying at them: notice it, step out from under, and dive clear at the last moment if that was not enough
    if (o.st !== 'dive') this.fly = null; else if (!o.o.done && ['idle', 'guard', 'run', 'dodge'].includes(f.st)) {
      const D = o.o, left = D.dur - o.t, F = this.fly ||= { see: Math.random() < splashDodge(lv), at: .08 + (1 - lv) * .22 * Math.random() }; F.at -= dt; if (!F.see || F.at > 0) return p;
      const ux = (D.tx - D.x0), uz = (D.tz - D.z0), n = Math.hypot(ux, uz) || 1, off = Math.hypot(f.x - D.tx, f.z - D.tz); if (off > 1.45) return p;
      F.side ||= Math.sign(-uz * (f.x - D.tx) + ux * (f.z - D.tz)) * (off > .35 ? 1 : 0) || (f.out ? this.strafe : Math.sign(uz * f.x - ux * f.z) || this.strafe); p.x = -uz / n * F.side; p.z = ux / n * F.side; if (left < .24 && off < 1.15) p.guard = p.guardHit = p.any = 1; return p;
    }
    // landed one: their turn now, so cover up or wait for the answer
    if (m.time < f.rest) { if (this.rk !== f.rest) { this.rk = f.rest; const open = ['groggy', 'corner', 'fall'].includes(o.st); if (!open && Math.random() < .15 + lv * .45) this.hold = f.rest - m.time + .1 + Math.random() * .35; this.wait = f.rest - m.time + (open ? .02 : .04) + (1 - lv) * .5 * Math.random(); } if (this.hold > 0) p.guard = 1; return p; }
    if (f.st === 'guard') { if (['strike', 'runstrike'].includes(o.st) && !o.o.done && Math.random() < lv) this.hold = Math.max(this.hold, .22); p.guard = this.hold > 0 ? 1 : 0; if (o.st === 'grab' && Math.random() < lv * .4) press('strike'); if (o.st === 'groggy') p.guard = 0; if (f.counterT > m.time && Math.random() < dt * (2 + lv * 9)) hit(); return p; }
    if (f.st === 'run') { if (f.o.whip) return p; if (d < 1.55 && f.facing(o, .8) && !DOWNED.has(o.st)) hit(); else if (DOWNED.has(o.st) && d < 1.4) press('run'); return p; }
    if (f.st === 'carry') return this.lug(p, press, d, dt);
    if (f.out && f.st === 'idle') { const s = m.gear.incoming(f); if (!s) this.duck = 0; else if (!this.duck) { this.duck = 1; if (Math.random() < .08 + lv * .45) { const a = f.angTo(s) + Math.PI / 2 * this.strafe; p.x = Math.sin(a); p.z = Math.cos(a); p.guard = p.guardHit = 1; return p; } } }
    if (f.st === 'charge') { if (d > 1.15) this.go(p, o, d, 1); return p; } if (f.st !== 'idle') return p; if (f.out !== o.out) { this.job = null; return this.across(p, press, dt); } this.plan2 = this.away = null; if (!f.out) this.bail = null; else if (this.brawl(p, press, d)) return p; const grip = !f.grip.spent, wind = () => { const r = Math.random(), slow = ['groggy', 'corner', 'hit'].includes(o.st) || d > 1.5; this.big = r < (slow ? .30 : .06 + lv * .05) ? FULL + .06 : r < (slow ? .70 : .30) ? LONG + .06 : 0; };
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
      if (f.out && this.job !== 'down') { this.job = 'down'; const r = Math.random(); this.act = r < .22 + m.count.top * .03 ? 'leave' : r < .7 ? 'stomp' : 'pickup'; this.wait = .15 + (1 - lv) * .45; }
      if (this.act === 'leave') return this.goIn(p, press); if (this.job !== 'down') { this.job = 'down'; const r = Math.random(), big = o.lastBigT < 5 ? o.lastBig : 'none', canPin = (f.noPin || 0) < m.time, pin = !canPin ? 0 : big === 'finisher' ? 1 : o.hp < 12 ? .85 : o.hp < 30 ? .42 : big !== 'none' && o.hp < 55 ? .20 : .03; const corner = Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => Math.hypot(f.x - x * 2.5, f.z - z * 2.5))); this.act = r < pin ? 'pin' : r < pin + .18 + f.stats.speed * .035 && this.canSplash(corner) ? 'climb' : r < pin + .5 ? 'stomp' : r < pin + .62 && f.mom.v < 95 ? 'taunt' : 'pickup'; this.wait = .15 + (1 - lv) * .45; }
      if (this.act === 'pickup' && (!grip || Math.random() < .35)) this.act = 'stomp';
      if (this.act === 'climb' && !this.canSplash(0)) this.act = 'stomp'; if (this.act === 'climb') { const cx = Math.sign(f.x) || 1, cz = Math.sign(f.z) || 1, e = { x: cx * 2.45, z: cz * 2.45 }; const q = Math.hypot(e.x - f.x, e.z - f.z); if (m.corner(f) && q < .7) press('special'); else this.go(p, e, q, .1); return p; }
      if (this.act === 'taunt') { if (d < 1.8 && this.wait > -.6) { this.go(p, { x: f.x * 2 - o.x, z: f.z * 2 - o.z }, 2, 0); return p; } press('special'); this.act = 'pickup'; return p; }
      if (dd > 1.05) this.go(p, c, dd, .6); if (dd < 1.35 && this.wait < 0) { press({ pin: 'special', stomp: 'strike', pickup: 'grapple' }[this.act]); if (this.act === 'stomp') { this.big = Math.random() < .45 ? (o.downLeft > 1.4 ? FULL : LONG) + .06 : 0; this.act = Math.random() < .45 ? 'stomp' : o.hp < 24 && !f.out && (f.noPin || 0) < m.time ? 'pin' : grip && Math.random() < .55 ? 'pickup' : 'stomp'; } this.wait = .25 + (1 - lv) * .5; } return p;
    }
    this.job = null; const hot = f.mom.supa > 0;
    // they are hung up in the corner: charge if there is room, otherwise work them over
    if (o.st === 'corner') { if (d > 1.7) { if (this.wait < 0) { press('run'); p.x = Math.sin(f.angTo(o)); p.z = Math.cos(f.angTo(o)); this.wait = .5; } } else if (d > 1.1) this.go(p, o, d, 1); else if (this.wait < 0) { if (grip && Math.random() < .2) press('grapple'); else { wind(); hit(); } this.wait = .06 + (1 - lv) * .3; } return p; }
    if (o.st === 'getup' || o.st === 'enter' || o.st === 'exit') { if (d < 1.1) this.go(p, { x: f.x * 2 - o.x, z: f.z * 2 - o.z }, 1, 0); return p; }
    // hurt and by the ropes: slip out for a breather and make the other one come and get them
    if (!f.out && f.hp < 45 && m.count.trips < 4 && d > 1.5 && (this.rest || 0) < m.time && Math.max(Math.abs(f.x), Math.abs(f.z)) > 1.7 && !m.corner(f)) { const [nx, nz] = sideOf(f.x, f.z); this.rest = m.time + .25; if (this.breath ?? (this.breath = Math.random() < (f.def.align === 'villain' ? .6 : .25))) { p.x = nx; p.z = nz; this.rest = 0; if (m.atRopes({ ...f, x: f.x, z: f.z, out: false, pad: p, opp: o })) { press('special'); this.breath = false; } return p; } }
    if (d > 3.1 && this.wait < 0 && Math.random() < dt * (.5 + f.stats.speed * .12)) { press('run'); p.x = Math.sin(f.angTo(o)); p.z = Math.cos(f.angTo(o)); this.wait = 1; return p; }
    if (d > 2.6 && !f.out && f.mom.v > 55 && !hot && Math.random() < dt * .8) { press('special'); return p; }
    if (d > 1.12) { this.go(p, o, d, 1.0); const s = this.strafe * .35; const a = f.angTo(o); p.x += Math.cos(a) * s; p.z -= Math.sin(a) * s; if (Math.random() < dt * .5) this.strafe *= -1; }
    if (d < 1.3 && this.wait < 0) { const back = f.angTo(o) + Math.PI, edge = grip && !['guard', 'strike'].includes(o.st) && (f.out ? m.count.top > 8 && keepOut(f.x + Math.sin(back), f.z + Math.cos(back)).hit : m.byRopes(f, back, .8) && m.byRopes(o, back, 2.2)); if (edge && Math.random() < .28 + lv * .2) { p.x = Math.sin(back); p.z = Math.cos(back); press('grapple'); this.wait = .5; return p; } const wantG = !grip ? 0 : hot ? .85 : o.st === 'groggy' ? .40 : o.st === 'grab' ? .05 : o.st === 'guard' ? .3 + lv * .3 : .05 + (f.stats.tech - 5) * .01 + (f.stats.power - 6) * .008; if (Math.random() < wantG) press('grapple'); else { if (o.daze > TRIP + 5 && o.st === 'idle' && Math.random() < .2) { const a = f.angTo(o) + Math.PI; p.x = Math.sin(a); p.z = Math.cos(a); press('strike', 2); } else if (!grip || Math.random() > .03 + lv * .03) { wind(); hit(); } else { press('grapple'); const a = f.angTo(o) + Math.PI; p.x = Math.sin(a); p.z = Math.cos(a); } } this.wait = .10 + (1 - lv) * .45 * Math.random() + (o.st === 'groggy' ? 0 : .06); }
    return p;
  }
  // ---------------------------------------------------------------- outside the ring
  /** Head for the apron and slide back in. */
  goIn(p, press) {
    const f = this.f, n = sideOf(f.x, f.z), g = this.m.gate(f, n), k = n[0] ? { x: n[0] * STRIP.in, z: g } : { x: g, z: n[1] * STRIP.in }; if (this.m.nearRing(f)) { press('special'); return p; } this.go(p, k, 9, 0); return p;
  }
  /** Would they still be on the mat after the walk to the corner, the climb and the showing off? */
  canSplash(walk) { const f = this.f; return f.opp.downLeft * .92 > walk / 2.2 + climbTime(f.def.wt, f.stats.speed) + POSE; }
  /** One of them is in the ring and the other is not. */
  across(p, press, dt) {
    const f = this.f, o = f.opp, m = this.m, lv = this.lv, n = m.count.n[f.idx]; if (f.out) { this.away ??= .3 + (1 - lv) * 1.4 * Math.random() + Math.random() * 1.6; this.away -= dt; return this.away < 0 || n > 11 ? this.goIn(p, press) : p; }
    const hurt = ['down', 'groggy', 'air'].includes(o.st), posts = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => ({ x: x * 2.45, z: z * 2.45, d: Math.hypot(x * 2.96 - o.x, z * 2.96 - o.z) })).sort((a, b) => a.d - b.d)[0];
    if (!this.plan2) { const r = Math.random(); this.p2 = 0; this.plan2 = hurt && posts.d < 3.3 && (o.st !== 'down' || this.canSplash(1)) && r < .3 ? 'dive' : r < .62 ? 'follow' : 'wait'; } this.p2 += dt; if (this.plan2 === 'dive' && (!hurt || posts.d > 3.8)) this.plan2 = 'wait'; if (this.plan2 === 'wait' && this.p2 > 5 && m.count.top < 8 && Math.random() < dt * .25) this.plan2 = 'follow'; if (this.plan2 === 'follow' && m.count.n[o.idx] > 12) this.plan2 = 'wait';
    if (this.plan2 === 'dive') { const q = Math.hypot(posts.x - f.x, posts.z - f.z); if (m.corner(f) && q < .7) press('special'); else this.go(p, posts, q, .1); return p; }
    const [nx, nz] = sideOf(o.x, o.z); if (this.plan2 === 'follow') { const t = clamp(nx ? o.z : o.x, -1.2, 1.2), e = { x: nx ? nx * 2.6 : t, z: nz ? nz * 2.6 : t }; this.go(p, e, 9, 0); if (Math.max(Math.abs(f.x), Math.abs(f.z)) > 2.45 && !m.corner(f) && Math.hypot(e.x - f.x, e.z - f.z) < .6 && this.p2 > .8) { p.x = nx; p.z = nz; press('special'); } return p; }
    const q = Math.hypot(f.x, f.z); if (q > .8) this.go(p, { x: 0, z: 0 }, q, .7); else if (this.p2 > 1.2 && Math.random() < dt * .3) press('special'); return p;
  }
  /** Both on the floor. True when this decides the turn: getting in before the count, or finding a way round the ring. */
  /** Carrying the steps: get close enough to throw them, and don't hang about. */
  lug(p, press, d, dt) {
    const f = this.f, o = f.opp; this.lugT = (this.lugT ?? .25 + Math.random() * .5 + (1 - this.lv) * .5) - dt; this.fetch = null; const ready = this.lugT < 0 && f.facing(o, .5) && !(o.st === 'down' && Math.random() < .5 && this.lugT > -.6); // give them a moment to get up
    if (!o.out || this.m.count.n[f.idx] >= 16) { press('guard'); this.lugT = null; } else if ((ready && d < 3.4) || this.lugT < -2.2) { press('strike'); this.lugT = null; } else if (d > 2) { const [x, z] = wayRound(f.x, f.z, o.x, o.z); this.go(p, { x, z }, 9, 0); } return p;
  }
  /** Sometimes the steps look like a good idea. */
  steel(p, press, d, n) {
    const f = this.f, o = f.opp, m = this.m, G = m.gear; if (m.time > (this.nextLook || 0)) { this.nextLook = m.time + 1.6; const hurt = ['down', 'groggy'].includes(o.st); this.fetch = n < 12 && (hurt || d > 2.4) && Math.random() < (hurt ? .42 : .25) ? G.steps.filter((s) => s.st === 'set' || s.st === 'loose').sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0] : null; if (this.fetch && Math.hypot(this.fetch.x - f.x, this.fetch.z - f.z) > 4.5) this.fetch = null; this.until = m.time + 3; }
    const s = this.fetch; if (!s) return false; if (m.time > this.until || !(s.st === 'set' || s.st === 'loose') || (d < 1.5 && !['down', 'groggy'].includes(o.st))) { this.fetch = null; return false; } this.nextLook = m.time + 1.6;
    if (G.reach(f) === s) { press('grapple'); return true; } const k = keepOut(s.x, s.z), [x, z] = wayRound(f.x, f.z, k.x, k.z); this.go(p, { x, z }, 9, 0); return true;
  }
  brawl(p, press, d) {
    const f = this.f, o = f.opp, n = this.m.count.n[f.idx]; this.bail ??= 7 + Math.random() * 9; if (n >= 17 || (n >= this.bail && (d > 1.7 || ['down', 'groggy'].includes(o.st)))) { this.goIn(p, press); return true; }
    if (this.steel(p, press, d, n)) return true; const [x, z] = wayRound(f.x, f.z, o.x, o.z); if (Math.hypot(x - o.x, z - o.z) < .01) return false; this.go(p, { x, z }, 9, 0); return true;
  }
  go(p, t, d, stop) { if (d < stop) return; if (this.f.out) { const k = keepOut(t.x, t.z), w = wayRound(this.f.x, this.f.z, k.x, k.z); t = { x: w[0], z: w[1] }; } const a = Math.atan2(t.x - this.f.x, t.z - this.f.z); p.x = Math.sin(a); p.z = Math.cos(a); }
  planLock(L) {
    const f = this.f, lv = this.lv, o = L.mv[f.idx], r = Math.random(), hurt = f.opp.hp < 55; const g = o.finisher ? (r < .75 + lv * .2 ? 'finisher' : 'heavy') : r < .15 ? 'whip' : r < .15 + .34 + (hurt ? .10 : 0) + lv * .14 ? 'heavy' : 'light';
    const cs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [x * 2.4 - L.anchor.x, z * 2.4 - L.anchor.z]).filter((c) => Math.hypot(...c) > 2), nn = sideOf(f.x, f.z), aim = f.out ? (g === 'whip' ? (Math.random() < .5 ? nn : nn.map((v) => -v)) : null) : g === 'whip' && Math.random() < .35 + lv * .5 ? cs[(Math.random() * cs.length) | 0] : null;
    const sd = .112 - lv * .078 + f.tired * .02, x = clamp(L.center + gauss() * sd, .02, .98), t = x * SWEEPS[0]; const all = [[0, 0], [0, -1], [0, 1]], ids = f.def.moves[g], fresh = Array.isArray(ids) ? all.filter((_, i) => f.repeats.worth(ids[i]) === 1) : all, pick = fresh[(Math.random() * fresh.length) | 0] || all[0]; // never so often that it wears out
    const n = aim && Math.hypot(...aim); this.lockPlan = { g, t, px: aim ? aim[0] / n : pick[0], pz: aim ? aim[1] / n : pick[1] };
  }
  planKick(P) { const lv = this.lv, sd = .150 - lv * .085; const lazy = P.count === 0 && this.f.hp > 60 ? .35 : P.count === 0 ? .55 : 0; this.kick = Math.random() < lazy ? null : clamp(P.center + gauss() * sd, .03, .97) * COUNT_TIME; }
}
export { wrap };
