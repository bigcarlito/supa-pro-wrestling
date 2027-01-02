// Match flow: who may do what, what connects, who gets the move, and the three-count.
import { moodOf } from '../character/built.js';
import { Fighter, wrap, turn, LIMIT, CAN_ACT, DOWNED, fitAnchor, SOLO, MOVES, RING, emptyPad } from './fighter.js';
import { overTop, TOSS, LOCKUP, PIN } from '../anim/clips.js';
import { posePair } from '../anim/pair.js';
import { blockHit, pickStrike, pickBack, comboEnder, pressLevel, HOLD_MAX, GRIP, pickRunStrike, STRING, aimWhip, marker, scorePress, upgrade, resolveLockup, settled, HURT, CAUGHT, zoneHalf, damage, kickoutHalf, fatigue, COUNT_TIME, clamp, DMG, TRADE, DAZE_HOLD, DAZE_FADE, DAZE_ANSWER, dazeFrom, stunFor, reaction, SWEEPS, READY, deliberate, FLOOR, STRIP, keepOut, sideOf, RingCount, HARD, overSide, downTime, pushUp, upness, slamTime, climbTime, splashScale, heft, POSE } from './rules.js';
import { Brain } from './ai.js';
import { casuals, onSpot } from '../anim/motion.js';
import { Referee } from './referee.js';
import { Gear } from './gear.js';

export const MOVE_NAMES = { bodyslam: 'BODY SLAM', armdrag: 'ARM DRAG', hiptoss: 'HIP TOSS', kneelift: 'KNEE LIFTS', headbutt: 'HEADBUTT', suplex: 'VERTICAL SUPLEX', backbreaker: 'BACKBREAKER', powerbomb: 'POWERBOMB', piledriver: 'PILEDRIVER', ddt: 'DDT', germansuplex: 'GERMAN SUPLEX', powerslam: 'POWERSLAM', gorillapress: 'GORILLA PRESS', chokeslam: 'CHOKESLAM', cutter: 'LEAPING CUTTER', airplane: 'AIRPLANE SPIN', whip: 'IRISH WHIP', backdrop: 'BACK BODY DROP', haymaker: 'HAYMAKER', doubleaxe: 'DOUBLE AXE HANDLE', throatthrust: 'THROAT THRUST', superkick: 'SUPERKICK', hookR: 'HOOK', uppercut: 'UPPERCUT', kickR: 'KICK', kickL: 'KICK', roundhouse: 'ROUNDHOUSE KICK', spinkick: 'SPIN KICK', stomp: 'STOMP', stompbig: 'STOMP', elbowdrop: 'ELBOW DROP', legdrop: 'LEG DROP', splash: 'BIG SPLASH', clothesline: 'CLOTHESLINE', shoulderblock: 'SHOULDER BLOCK', bigboot: 'BIG BOOT', dropkick: 'DROPKICK', divingelbow: 'DIVING ELBOW', divingsplash: 'TOP-ROPE SPLASH', moonsault: 'MOONSAULT', sweep: 'LEG SWEEP', gutkick: 'GUT KICK' };
export const moveName = (def, id) => (id === def.moves.finisher ? def.moves.finisherName : MOVE_NAMES[id]);
const HIT_T = { jabL: .14, jabR: .16, haymaker: .30, doubleaxe: .33, throatthrust: .27, superkick: .25, spinkick: .30, sweep: .26, gutkick: .22, hookR: .16, uppercut: .24, kickR: .17, kickL: .17, roundhouse: .27, stomp: .24, elbowdrop: .62, legdrop: .62, splash: .62, clothesline: .24, shoulderblock: .20, bigboot: .24, dropkick: .26 };
const GROUND = { elbowdrop: [.58, .10], legdrop: [.98, 0], splash: [.72, 0], stomp: [.55, 0] };
const TEMPO = 1.2, QUICK = 1.6, STRONG = 1.35, BUFFER = .3, GRAV = 12; // how fast throws and strikes play, how long an early press is remembered, how hard launched bodies fall
/** Celebrating: seconds before the crowd pays, when it has paid in full, the rate after that, the most it pays (both as shares of full), how long they are committed, and how long someone stands idle before doing it unasked. */
const SHOW = { start: .62, full: 1.25, after: .28, most: 2.4, stuck: .9, wait: 5 };
const READS = new Set(['carry', 'idle', 'run', 'guard', 'dodge', 'strike', 'runstrike']);
const SPEED = { bodyslam: 1.12, suplex: 1.08, piledriver: 1.12, germansuplex: 1.08, gorillapress: 1.05, airplane: 1.08 };

/** The buttons that went down this frame, by name. */
const pressed = (p) => [p.strike && (p.strike === 2 ? 'kick' : 'strike'), p.grapple && 'grapple', p.run && 'run', p.special && 'special', p.guardHit && 'guard'].filter(Boolean);
export class Match {
  constructor({ scene, arena, defs, ctrl = ['p1', 'cpu'], level = .4, emit = () => {}, title = false }) {
    this.scene = scene; this.arena = arena; this.emit = emit; this.level = level; this.title = title; this.f = defs.map((d, i) => new Fighter(d, i)); this.f[0].opp = this.f[1]; this.f[1].opp = this.f[0];
    for (const f of this.f) scene.add(f.w.root); this.brains = ctrl.map((c, i) => (c === 'cpu' ? new Brain(this, this.f[i], level) : null)); this.ctrl = ctrl;
    this.ref = new Referee(scene, this); this.phase = 'pre'; this.time = 0; this.clock = 0; this.scaleT = 1; this.freeze = 0; this.slow = 0; this.slowK = 1; this.leader = -1;
    this.stats = { nearFalls: 0, leadChanges: 0, moves: 0 }; this.pads = [emptyPad(), emptyPad()]; this.count = new RingCount(); this.gear = new Gear(this);
  }
  start() { this.phase = 'live'; this.emit('bell', { n: 1 }); }
  hitstop(t) { this.freeze = Math.max(this.freeze, t); }
  slowmo(t, k) { this.slow = t; this.slowK = k; }

  update(real, pads) {
    let dt = Math.min(real, .05); this.real = dt;
    if (this.freeze > 0) { this.freeze -= dt; dt *= .02; } else if (this.slow > 0) { this.slow -= dt; dt *= this.slowK; }
    this.dt = dt; this.time += dt; if (this.phase === 'live') this.clock += dt;
    this.f.forEach((f, i) => { const live = this.phase === 'live'; f.pad = !live ? emptyPad() : this.brains[i] ? this.brains[i].think(dt) : pads?.[i] || emptyPad(); });
    if (this.lock) this.updateLock(dt); if (this.move) this.updateMove(dt); if (this.pin) this.updatePin(dt);
    for (const f of this.f) this.updateFighter(f, dt); this.gear.tick(dt); this.separate(); if (this.phase === 'live') this.tally(dt);
    for (const f of this.f) { f.sinceHit += dt; f.lastBigT += dt; f.comboT -= dt; if (f.comboT <= 0) f.combo = f.hits = 0; f.dazeT += dt; if (f.dazeT > DAZE_HOLD && f.st !== 'lock') f.daze = Math.max(0, f.daze - dt * DAZE_FADE); f.blockT += dt; if (f.blockT > 1) f.guardV = Math.min(100, f.guardV + dt * (f.st === 'guard' ? 7 : 20)); if (this.phase === 'live' && !this.lock && !this.move && !this.pin && f.grip.add(dt * GRIP.regen)) this.emit('gripBack', { f }); if (f.sinceHit > 4 && f.hp > 0 && this.phase === 'live' && this.clock < 80) f.hp = Math.min(100, f.hp + dt * .7); if (this.phase === 'live' && !this.move && f.mom.tick(dt)) this.emit('supaEnd', { f }); }
    // pose
    if (this.move) posePair(this.move.clip, this.move.t, this.move.a.rig, this.move.v.rig, this.move.anchor, dt, this.move.loose); else if (this.lock) posePair(LOCKUP, this.lock.t, this.lock.a.rig, this.lock.v.rig, this.lock.anchor, dt);
    else if (this.pin) this.posePin(dt); for (const f of this.f) if (!['move', 'lock', 'pin', 'pinned'].includes(f.st)) f.animate(dt);
    this.ref.update(dt); for (const f of this.f) { f.w.secondary(dt); this.glow(f); this.look(f); f.w.setMood?.(moodOf(f, this)); } this.ref.w.secondary(dt);
  }
  glow(f) { const s = f.mom.supa > 0, tier = f.mom.tier, w = f.st === 'charge' ? f.o.lv - 1 : 0; f.glowA = (f.glowA || 0) + ((w ? w * .3 + Math.sin(this.time * 30) * .1 * w : s ? .42 + Math.sin(this.time * 9) * .16 : tier === 3 ? .12 : 0) - (f.glowA || 0)) * .12; f.w.setGlow(w > 1 ? '#ffd23e' : w ? '#ffffff' : f.def.color, f.glowA); f.flash = Math.max(0, (f.flash || 0) - this.real * 7); f.w.setFlash(f.flash * .42); }
  look(f) { f.rig.headLook = (CAN_ACT.has(f.st) || f.st === 'guard' || f.st === 'charge' || f.st === 'dodge') && f.dist(f.opp) < 5 ? { x: DOWNED.has(f.opp.st) ? 26 : 0, y: clamp(wrap(f.angTo(f.opp) - f.yaw) * 57.3, -60, 60) } : null; }

  // ---------------------------------------------------------------- damage
  hurt(f, by, kind, { scale = 1, name, big = false, pos, quiet } = {}) {
    const boost = by ? by.mom.boost.damage : 1, d = (by ? damage(kind, by.stats, f.stats, boost, scale) : DMG[kind] * scale) * fatigue(this.clock);
    f.hp = Math.max(0, f.hp - d); f.sinceHit = 0; f.flash = 1; f.lastBig = kind === 'finisher' ? 'finisher' : big ? (kind === 'dive' ? 'dive' : 'heavy') : f.lastBigT > 3 ? 'none' : f.lastBig; if (big || kind === 'finisher') f.lastBigT = 0;
    const broken = f.mom.taken(d); let lit = false;
    if (by) { by.tally.damage += d; if (d > by.tally.biggest) { by.tally.biggest = d; by.tally.biggestName = name || MOVE_NAMES[kind] || by.tally.biggestName; } if (kind !== 'finisher') lit = by.mom.dealt(d); const lead = this.f[0].hp > this.f[1].hp ? 0 : 1; if (Math.abs(this.f[0].hp - this.f[1].hp) > 4 && lead !== this.leader) { if (this.leader >= 0) this.stats.leadChanges++; this.leader = lead; } }
    if (!quiet) this.emit('hit', { f, by, d, kind, name, big, broken, pos: pos || f.w.boneWorld('chest') });
    if (lit) { by.grip.add(100); this.emit('supa', { f: by }); this.arena.roar(1); }
    return d;
  }
  knock(f, clip, by, push = 0) { f.setState('fall', { clip }); f.play(clip, { fade: .05, speed: 1.2 }); f.vx = f.vz = 0; if (by) { f.yaw = f.angTo(by); f.vx = Math.sin(by.yaw) * push; f.vz = Math.cos(by.yaw) * push; } }
  /** Knock someone clean off their feet. Only a running attack does this, and nothing can hit them on the way down. */
  launch(f, by, { up = 2.8, push = 4 } = {}) { const n = this.byRopes(f, by.yaw, 1.15); if (n) return this.overTop(f, by, n); f.setState('air'); f.play('launched', { fade: .05 }); f.vy = up; f.yaw = f.angTo(by); f.vx = Math.sin(by.yaw) * push; f.vz = Math.cos(by.yaw) * push; f.daze = 0; }
  airborne(f, dt) {
    f.vy -= GRAV * dt; f.y += f.vy * dt; f.integrate(dt);
    if (f.o.over) { if (f.o.over < 2 && Math.abs(f.x * f.o.nx + f.z * f.o.nz) > RING.ropes - .25) { f.o.over = 2; this.arena.pushRope(f.x, f.z, .4); this.emit('rope', { f }); } }
    else if (f.out) { if (!f.o.table) f.clampRing(); } else if (f.clampRing(2.6)) { this.arena.pushRope(f.x, f.z, .34); if (!f.o.rope) { f.o.rope = 1; this.emit('rope', { f }); } if (Math.abs(f.x) > 2.59) f.vx *= -.35; if (Math.abs(f.z) > 2.59) f.vz *= -.35; }
    if (f.y > f.base || f.vy > 0) return; f.y = f.base; const p = Math.min(1.35, .45 - f.vy * .14); this.emit('thud', { f, y: f.base, x: f.x, z: f.z, p: f.o.bounced ? p * .6 : p });
    if (f.o.table) this.gear.crash(f, f.x, f.z); if (f.o.over) { f.o.over = 0; f.clampRing(); this.hurt(f, f.opp, 'crash', { scale: .8 * HARD * (f.o.worth ?? 1), name: 'OVER THE TOP ROPE', big: true, pos: { x: f.x, y: f.y + .4, z: f.z } }); this.hitstop(.12); }
    else if (!f.o.bounced) this.splat(f);
    if (!f.o.bounced) { f.o.bounced = 1; f.vy = 2.1; f.vx *= .5; f.vz *= .5; } else this.toDown(f, f.o.prone ? 'prone' : 'supine');
  }
  /** Out on their feet: wobbling, wide open, and unable to do anything but shake it off. */
  groggy(f, t = 2.3) { f.setState('groggy', { dur: t, hits: 0 }); f.play('groggy', { fade: .16 }); f.daze = 0; f.vx = f.vz = 0; f.combo = f.hits = 0; this.emit('groggy', { f }); }
  toDown(f, type, extra = 0, slam) { f.downType = type; f.setState('down', { dur: downTime(f.hp, extra * .8 + slamTime(slam, f.hp) + (f.stats.stamina < 5 ? .2 : 0) + (f.wreck ? 1.3 : 0)), push: 0, stomps: 0 }); f.wreck = false; f.play(type === 'prone' ? 'prone' : 'supine', { fade: .16 }); f.vx = f.vz = 0; f.clampRing(2.5); }
  getUp(f) { const kip = f.downType === 'supine' && f.hp > 45 && f.stats.speed >= 7; f.setState('getup', {}); f.play(kip ? 'kipup' : f.downType === 'prone' ? 'getupFront' : 'getupBack', { fade: .10, speed: 1.55 }); if (f.wind && f.hp < 26) { f.wind = false; f.mom.streak = 0; f.mom.add(38); f.hp = Math.min(100, f.hp + 8); this.emit('secondWind', { f }); this.arena.roar(.95); } }

  // ---------------------------------------------------------------- per-fighter state machine
  updateFighter(f, dt) {
    f.t += dt; const p = f.pad, o = f.opp, c = f.clip; if (this.time < f.settle) p.special = p.run = p.grapple = p.guardHit = 0; // the tail of hammering buttons to get up is not a move
    if (p.grapple) f.lastGrapple = this.time; if (p.strike) { f.hb = p.strike; f.ht = 0; f.holding = true; } if (f.holding) { if (p.held & f.hb) f.ht += this.real; else f.holding = false; } // how long the last strike press lasted
    if (p.strike || p.grapple || p.run || p.special) f.buf = { strike: p.strike, grapple: p.grapple, run: p.run, special: p.special, t: this.time }; else if (f.buf && READS.has(f.st)) { if (this.time - f.buf.t < BUFFER) for (const k of ['strike', 'grapple', 'run', 'special']) p[k] ||= f.buf[k]; else f.buf = null; }
    f.easy = this.phase !== 'live' || (f.sinceHit > 1 && (o.st === 'down' || f.dist(o) > 2.7 || f.still > 2.5));
    switch (f.st) {
      case 'idle': this.killTime(f, dt); return this.control(f, dt);
      case 'run': return this.running(f, dt);
      case 'whip': return this.whipped(f, dt);
      case 'charge': return this.charging(f, dt);
      case 'guard': return this.guarding(f, dt);
      case 'dodge': { const u = f.t / f.o.dur, v = 5.4 * (1 - u * u) * (.8 + f.stats.speed * .03); f.vx = Math.sin(f.o.a) * v; f.vz = Math.cos(f.o.a) * v; f.integrate(dt); f.clampRing(2.6); f.yaw = turn(f.yaw, f.angTo(o), dt * 12); if (u > .62 && (p.strike || p.grapple)) { this.idle(f, .08); return this.control(f, dt); } if (u >= 1) { f.vx = f.vz = 0; this.idle(f, .12); } return; }
      case 'corner': f.o.dur -= p.any ? .10 : 0; f.yaw = turn(f.yaw, Math.atan2(-f.o.cx, -f.o.cz), dt * 10); if (f.t > f.o.dur) { f.safe = this.time + .25; this.idle(f, .25); } return;
      case 'strike': case 'runstrike': return this.striking(f, dt);
      case 'air': return this.airborne(f, dt);
      case 'hit': if (f.t >= f.o.cover && p.guard) return this.guardUp(f); if (f.t >= f.o.dur) this.idle(f, .1); else { f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= 1 - dt * 7; f.vz *= 1 - dt * 7; f.clampRing(); } return;
      case 'groggy': { const w = Math.sin(f.t * 2.9 + f.idx) * .34 * dt; f.x += Math.cos(f.yaw) * w; f.z -= Math.sin(f.yaw) * w; f.clampRing(); } f.o.dur -= p.any ? .09 : 0; if (f.t > f.o.dur) this.idle(f, .25); return;
      case 'grab': { f.x += Math.sin(f.yaw) * dt * (f.t < .2 ? (f.o.whip ? 4.4 : 3.2) : .2); f.z += Math.cos(f.yaw) * dt * (f.t < .2 ? (f.o.whip ? 4.4 : 3.2) : .2); f.clampRing(); if (f.t > .06 && f.t < .23 && !f.o.done) this.tryGrab(f); if (f.st === 'grab' && f.t > .36) this.idle(f, .12); return; }
      case 'fall': f.integrate(dt); f.vx *= 1 - dt * 4; f.vz *= 1 - dt * 4; f.clampRing(); if (f.ct >= c.dur) { f.bake(c.keys[c.keys.length - 1].c, f); this.toDown(f, f.o.clip === 'fallBack' ? 'supine' : 'prone'); } else if (!f.o.thud && f.ct > c.dur * .52) { f.o.thud = 1; const q = f.w.boneWorld('hips'); this.emit('thud', { f, y: f.base, x: q.x, z: q.z, p: .7 }); this.splat(f); } return;
      case 'down': f.o.gap = (f.o.gap || 0) - this.real; if (p.any && this.phase === 'live') { const r = pushUp(f.o, pressed(p)); if (r) this.emit('push', { f, ok: r === 'ok', key: f.o.key, u: upness(f.t, f.o) }); } if (upness(f.t, f.o) >= 1 && this.phase !== 'over' && !(o.st === 'dive')) this.getUp(f); return;
      case 'getup': if (p.any) f.mash = this.time; if (f.ct >= c.dur) { if (this.time - (f.mash ?? -9) < .25) f.settle = this.time + .25; f.bake(c.keys[c.keys.length - 1].c, f); f.clip = null; this.idle(f, .12); if (f.out) f.clampRing(); f.safe = this.time + .35; } return;
      case 'win': if (f.again) { this.faceCamera(f, dt * 1.2); if (f.ct >= c.dur) f.play(f.again, { fade: .3 }); } return;
      case 'taunt': return this.showingOff(f, dt);
      case 'climb': { const u = clamp(f.t / f.o.T), h = .5 + .45 * heft(f.def.wt); f.ct = c.dur * (u - h * Math.sin(u * 6 * Math.PI) / (6 * Math.PI)); } if (f.t >= f.o.T) { // up in three heaves, the heavier the more they stop between them
        f.x = f.o.cx * 2.96; f.z = f.o.cz * 2.96; f.yaw = wrap(f.yaw + Math.PI); f.y = 1.23; f.setState('perch'); f.play(f.showT = f.showT === 'topPoint' ? 'topArms' : 'topPoint', { fade: .14, speed: SOLO.topArms.dur / POSE }); this.emit('perch', { f }); this.arena.roar(.8); } else { const u = clamp(f.t / .3); f.x += (f.o.cx * 2.60 - f.x) * u * .3; f.z += (f.o.cz * 2.60 - f.z) * u * .3; f.yaw = turn(f.yaw, f.o.a, dt * 12); f.y = (1.23 - 1.23 * f.scale) * clamp(f.ct / c.dur); } return;
      case 'perch': f.yaw = turn(f.yaw, f.angTo(o), dt * 5); if (p.strike || p.special || p.grapple) f.o.go = 1; if (f.t >= POSE) { if (f.o.go || f.t > POSE + 2.5) return this.dive(f); if (f.clipName !== 'perch') f.play('perch', { fade: .2 }); } return;
      case 'dive': return this.diving(f, dt);
      case 'throw': { const u = 1 - clamp(f.t / .16), e = 1 - u * u; f.x = f.o.x + f.o.mx * e; f.z = f.o.z + f.o.mz * e; f.clampRing(); if (f.t > .14) f.yaw = turn(f.yaw, f.angTo(o), dt * 9); if (f.ct >= c.dur) this.idle(f, .12); return; }
      case 'exit': return this.exiting(f);
      case 'enter': return this.entering(f);
      case 'bounce': return;
      case 'lift': if (f.ct >= c.dur) { f.clip = null; f.setState('carry'); f.rig.fade(.1); } return;
      case 'carry': return this.carrying(f, dt);
      case 'heave': if (!f.o.done && f.ct >= .2) { f.o.done = 1; this.gear.release(f); } if (f.ct >= c.dur) this.idle(f, .12); return;
    }
  }
  /** Walking about with the steel steps overhead. */
  carrying(f, dt) {
    const p = f.pad, o = f.opp, m = Math.hypot(p.x, p.z), k = f.speed * .68 * (m > 1 ? 1 / m : 1); f.vx += (p.x * k - f.vx) * Math.min(1, dt * 12); f.vz += (p.z * k - f.vz) * Math.min(1, dt * 12); f.integrate(dt); f.clampRing();
    f.yaw = turn(f.yaw, o.out ? f.angTo(o) : m > .2 ? Math.atan2(p.x, p.z) : f.yaw, dt * 9);
    if (p.strike || p.grapple) { f.setState('heave'); f.play('heaveSteps', { fade: .06, speed: 1.1 }); f.vx = f.vz = 0; return; }
    if (p.guard || (p.special && !this.nearRing(f))) { this.gear.drop(f, .9); return this.idle(f, .15); } if (p.special) { this.gear.drop(f, 0); return this.rollIn(f); }
  }
  /** Still recovering from a blow they landed. The other wrestler has the turn. */
  resting(f, early = 0) { return this.time < f.rest - early; }
  idle(f, fade = .14) { f.clip = null; f.setState('idle'); f.rig.fade(fade); f.y = f.base; }
  control(f, dt) {
    const p = f.pad, o = f.opp, d = f.dist(o), m = Math.hypot(p.x, p.z), k = f.speed * (m > 1 ? 1 / m : 1);
    f.vx += (p.x * k - f.vx) * Math.min(1, dt * 20); f.vz += (p.z * k - f.vz) * Math.min(1, dt * 20); f.integrate(dt);
    if (f.clampRing(2.66) && !f.out) this.arena.pushRope(f.x, f.z, .10 * Math.min(1, m));
    if (p.guardHit && m > .35 && this.time > (f.dodgeAt || 0) && !this.resting(f, TRADE.guard)) return this.dodge(f, Math.atan2(p.x, p.z)); if (p.guard && !this.resting(f, TRADE.guard)) return this.guardUp(f);
    const near = d < 3.4 || m < .2; f.yaw = turn(f.yaw, near ? f.angTo(o) : Math.atan2(p.x, p.z), dt * (near ? 14 : 15)); if (this.resting(f)) return;
    if (p.run && m > .1) return this.startRun(f, Math.atan2(p.x, p.z)); if (p.run) return this.startRun(f, d > 1.2 ? f.angTo(o) : f.yaw);
    if (p.strike) return this.strike(f); if (p.grapple) return this.grapple(f); if (p.special) return this.special(f);
  }
  // ---------------------------------------------------------------- defence
  guardUp(f) { f.setState('guard'); f.clip = null; f.rig.fade(.07); f.guardAt = f.pad.guardHit ? this.time : this.time - 1; } // only a fresh press can parry, not a button held down through a hit
  guarding(f, dt) {
    const p = f.pad, o = f.opp, m = Math.min(1, Math.hypot(p.x, p.z)), k = f.speed * .42; f.vx += (p.x * k - f.vx) * Math.min(1, dt * 9); f.vz += (p.z * k - f.vz) * Math.min(1, dt * 9); f.integrate(dt); f.clampRing(); f.yaw = turn(f.yaw, f.angTo(o), dt * 9); void m;
    if (!this.resting(f)) { if (p.strike) { this.idle(f, .06); return this.strike(f); } if (p.grapple) { this.idle(f, .06); return this.grapple(f); } } if (!p.guard && f.t > .14) this.idle(f, .12);
  }
  /** A quick step out of the way. Nothing connects while it lasts. */
  dodge(f, a) { f.setState('dodge', { a, dur: .34 }); f.clip = null; f.rig.fade(.05); f.dodgeAt = this.time + .85; this.emit('dodge', { f }); }
  dodging(f) { return f.st === 'dodge' && f.t < .28; }
  /** A strike meets a raised guard. Returns true if it was dealt with. */
  blocked(f, o, kind, pos) {
    if (o.st !== 'guard' || !o.facing(f, 1.5)) return false; const r = blockHit({ kind, guard: o.guardV, since: this.time - o.guardAt }), push = kind.startsWith('power') ? 4 : kind === 'running' ? 3.2 : kind === 'jab' ? .9 : 1.8; o.guardV = r.guard; o.blockT = 0; f.combo = 0;
    if (r.result === 'parry') { o.tally.reversals++; const lit = o.mom.add(10); this.hitstop(.12); f.yaw = f.angTo(o); o.counterT = this.time + 1; this.groggy(f, 1); f.rig.hit(-34, 0, 0); this.emit('parry', { f: o, v: f, pos }); if (lit) this.emit('supa', { f: o }); return true; }
    const d = damage(kind, f.stats, o.stats, f.mom.boost.damage, r.chip) * fatigue(this.clock); o.hp = Math.max(1, o.hp - d); o.sinceHit = 0; o.vx = Math.sin(f.yaw) * push; o.vz = Math.cos(f.yaw) * push; o.rig.hit(-12, (Math.random() - .5) * 18, 0); this.hitstop(.05); f.cs *= .62; f.rig.hit(-10, 0, 0); f.vx = f.vz = 0; o.counterT = this.time + .7; o.rest = 0; f.rest = this.time + (kind === 'jab' || kind === 'kick' ? .38 : .58);
    if (r.result === 'break') { this.emit('guardBreak', { f: o, by: f, pos }); this.groggy(o, 2); } else this.emit('block', { f: o, by: f, kind, pos }); return true;
  }
  // ---------------------------------------------------------------- the corner
  toCorner(f, { cx, cz }) {
    const by = f.opp; f.x = cx * 2.28; f.z = cz * 2.28; f.vx = f.vz = 0; f.yaw = Math.atan2(-cx, -cz); f.setState('corner', { cx, cz, dur: 2.1 + (1 - f.hp / 100) * .9, hits: 0 }); f.play('cornered', { fade: .08 }); f.rig.hit(20, 0, 0); this.hurt(f, by, 'corner', { name: 'TURNBUCKLE', quiet: false }); this.hitstop(.06); this.arena.pushRope(cx * 2.75, cz * 2.2, .2); this.arena.pushRope(cx * 2.2, cz * 2.75, .2); this.emit('corner', { f, x: f.x, z: f.z });
  }
  startRun(f, a) { f.setState('run', { a, bounces: 0 }); f.rig.fade(.12); f.clip = null; }
  running(f, dt) {
    const p = f.pad, sp = f.runSpeed, o = f.opp; if (f.out) return this.runOutside(f, dt); f.yaw = turn(f.yaw, f.o.a, dt * 16); const u = f.o.hot ? Math.min(1, .6 + f.t * 4) : Math.min(1, f.t / .18);
    if (f.o.rope > 0) { f.o.rope -= dt; const e = f.o.rope / .30; f.vx = f.vz = 0; const w = 2.66 + Math.sin(clamp(1 - e) * Math.PI) * .34; if (f.o.ax) f.x = f.o.ax * w; else f.z = f.o.az * w; this.arena.pushRope(f.x, f.z, Math.max(.05, w - 2.62 + .06)); if (f.o.rope <= 0) { f.o.a = f.o.a2; f.o.back = f.t; if (++f.o.bounces > 2) return this.idle(f); } return; }
    if (f.o.corner) { const { cx, cz } = f.o.corner, tx = cx * 2.28, tz = cz * 2.28; f.o.a = Math.atan2(tx - f.x, tz - f.z); if (Math.hypot(tx - f.x, tz - f.z) < Math.max(.22, sp * dt * 1.3) || f.t > 2) return this.toCorner(f, f.o.corner); }
    f.vx = Math.sin(f.o.a) * sp * u; f.vz = Math.cos(f.o.a) * sp * u; f.integrate(dt); f.rig.carry(f.vx * dt, f.vz * dt); if (f.o.corner) return;
    if (Math.abs(f.x) > 2.62 || Math.abs(f.z) > 2.62) { const ax = Math.abs(f.x) > 2.62 ? Math.sign(f.x) : 0; f.o.ax = ax; f.o.az = ax ? 0 : Math.sign(f.z); f.clampRing(2.66); f.o.rope = .30; const tgt = DOWNED.has(o.st) || f.o.whip ? Math.atan2(-f.x, -f.z) : f.angTo(o); const nx = -f.o.ax, nz = -f.o.az; let a = tgt; if (Math.sin(a) * nx + Math.cos(a) * nz < .35) a = Math.atan2(nx, nz); if (f.o.whip) a = Math.atan2(nx, nz); // straight back the way they came
      f.o.a2 = a; f.yaw = f.o.a2; this.emit('rope', { f }); return; }
    if (f.o.whip) { if (f.t > 6 || (f.o.bounces >= 2 && f.t - f.o.back > .4)) return this.idle(f); return this.runContact(f); } // no stopping until they have hit both sides
    if (p.strike) return this.runStrike(f); if (p.grapple) return this.grapple(f); if (p.run && f.t > .2) return this.idle(f, .2); if ((p.x || p.z) && f.t > .25) { const want = Math.atan2(p.x, p.z); if (Math.abs(wrap(want - f.o.a)) < 1.2) f.o.a = turn(f.o.a, want, dt * 2.2); }
  }
  runContact(f) { const o = f.opp; if (f.dist(o) < 1.25 && o.st === 'idle' && f.o.bounces >= 1) { if (this.time - (o.lastGrapple ?? -9) < .30) return this.backdrop(o, f); } }
  whipped(f, dt) { return this.running(f, dt); }
  backdrop(o, f) { this.emit('reversal', { f: o, v: f, name: 'BACK BODY DROP', kind: 'backdrop' }); o.tally.reversals++; this.startMove(o, f, 'backdrop', 'backdrop'); }

  relTo(f) { const p = f.pad; return Math.hypot(p.x, p.z) > .35 ? wrap(Math.atan2(p.x, p.z) - f.angTo(f.opp)) : null; }
  /** A strike button went down. A sweep or a combo uppercut fires at once; anything else winds up and comes out on release. */
  strike(f) {
    const o = f.opp, chained = f.combo > 0 && f.comboT > 0, q = DOWNED.has(o.st) || o.st === 'perch' || (o.st === 'corner' && f.hb === 2) ? null : pickBack({ button: f.hb, rel: this.relTo(f), chained });
    if (q) { f.holding = false; return this.swing(f, q); }
    if (f.holding) f.ht = Math.min(f.ht, .1); f.setState('charge', { lv: 1 }); f.clip = null; f.rig.fade(.05); f.vx *= .3; f.vz *= .3; if (!f.holding) this.release(f);
  }
  charging(f, dt) {
    const p = f.pad, k = f.speed * .30; f.vx += (p.x * k - f.vx) * Math.min(1, dt * 12); f.vz += (p.z * k - f.vz) * Math.min(1, dt * 12); f.integrate(dt); f.clampRing(); f.yaw = turn(f.yaw, f.angTo(f.opp), dt * 12);
    if (p.guard) return this.guardUp(f); if (p.grapple) return this.grapple(f); const lv = pressLevel(f.ht); if (lv > f.o.lv) { f.o.lv = lv; this.emit('charge', { f, n: lv }); } if (!f.holding || f.ht > HOLD_MAX) this.release(f);
  }
  /** Let go: the longer it was held, the bigger it is. */
  release(f) {
    const o = f.opp, d = f.dist(o), lv = pressLevel(f.ht); f.holding = false; f.vx = f.vz = 0;
    if (DOWNED.has(o.st) && d < 1.75) { const c = o.chest, id = lv > 1 ? f.def.moves.ground : 'stomp', cl = id === 'stompbig' ? 'stomp' : id; f.setState('strike', { id: cl, ground: true, aim: Math.atan2(c.x - f.x, c.z - f.z), big: lv > 1, power: lv > 2 }); f.play(cl, { fade: .1, speed: cl === 'stomp' ? 1.5 : 1.35 }); return; }
    if (o.st === 'perch' && d < 1.9) { f.setState('strike', { id: 'jabR' }); f.play('jabR'); return; }
    this.swing(f, pickStrike({ button: f.hb || 1, level: lv, n: f.comboT > 0 ? Math.min(f.combo, STRING) : 0, rel: o.st === 'corner' ? null : this.relTo(f), signature: f.def.moves.heavyStrike }), lv);
  }
  swing(f, q, lv = 1) {
    f.setState('strike', { id: q.id, kind: q.kind, heavy: q.strong, power: q.power }); f.play(q.id, { fade: .045, speed: (q.strong ? STRONG : QUICK) * (1 - TRADE.drag * clamp(f.daze / 100)) }); f.ct = lv > 1 ? HIT_T[q.id] * .5 : q.strong ? 0 : Math.min(.06, f.ht * QUICK); // the wind-up already happened while the button was down
    f.vx = f.vz = 0; this.emit('swing', { f, heavy: q.strong });
  }
  /** Pay the grapple meter for a grab, or refuse. */
  grab(f, cost) { if (f.grip.use(cost)) { if (f.grip.spent) this.emit('gripEmpty', { f }); return true; } f.buf = null; this.emit('noGrip', { f }); return false; }
  /** Lunge for a throw into the ropes. A raised guard shrugs it off and a quick strike beats it to the punch. */
  reach(f) { f.setState('grab', { whip: true }); f.yaw = f.angTo(f.opp); f.play(GRAB, { fade: .05, speed: 1.2 }); f.vx = f.vz = 0; f.combo = 0; this.emit('swing', { f }); }
  throwOff(f) {
    const o = f.opp, p = f.pad; if (o.st === 'guard') { f.setState('hit', { dur: .5, cover: .4 }); f.play('hitGut', { fade: .05 }); f.vx = -Math.sin(f.yaw) * 2.4; f.vz = -Math.cos(f.yaw) * 2.4; o.counterT = this.time + .6; o.blockT = 0; this.hitstop(.05); this.emit('block', { f: o, by: f, kind: 'reach', pos: o.w.boneWorld('foreR') }); this.emit('throwBlocked', { f: o }); return; }
    if (f.o.flip && this.byRopes(f, f.yaw + Math.PI, TOSS.hiptoss.gap)) return this.startMove(f, o, 'hiptoss', 'light');
    this.fling(f, o, Math.hypot(p.x, p.z) > .35 ? p.aim ?? Math.atan2(p.x, p.z) : null);
  }
  /** Send `o` running from right where they stand. By default that is straight past the thrower, who steps out of the lane and hauls them through. */
  fling(f, o, held) {
    const w = aimWhip(o.x, o.z, held ?? o.angTo(f), held != null && !f.out), edge = !f.out && !w.corner && overSide(f, o, held ?? w.a, held != null), dx = Math.sin(w.a), dz = Math.cos(w.a), rx = f.x - o.x, rz = f.z - o.z, off = rx * dz - rz * dx; // off: how far beside the lane the thrower stands
    let side = Math.abs(off) > .15 ? Math.sign(off) : Math.abs(dx) > .5 ? Math.sign(dx) : Math.sign(-f.x * dz) || 1, m = 0;
    if (rx * dx + rz * dz > 0) { const want = .64 * (f.scale + o.scale) / 2 + (f.def.look.belly || 0) + (o.def.look.belly || 0), to = (q) => Math.max(Math.abs(f.x + (q * want - off) * dz), Math.abs(f.z - (q * want - off) * dx)); if (to(side) > LIMIT && to(-side) < to(side)) side = -side; m = side * Math.max(0, want - side * off); }
    const left = side * (dz * Math.cos(f.yaw) + dx * Math.sin(f.yaw)) <= 0; f.setState('throw', { x: f.x, z: f.z, mx: m * dz, mz: -m * dx }); f.y = f.base; f.vx = f.vz = 0; f.play(left ? 'yankL' : 'yankR', { fade: .07, speed: TEMPO });
    if (edge) { this.stats.moves++; f.tally.moves++; return this.overTop(o, f, edge); }
    o.setState('whip', { a: w.a, bounces: 0, whip: true, hot: 1, corner: w.corner }); o.clip = null; o.y = o.base; o.rig.fade(.1); o.gs = 1; o.phase = .1;
    this.stats.moves++; f.tally.moves++; const M = { a: f, v: o, id: 'whip', grade: 'whip', name: moveName(f.def, 'whip') }; this.emit('move', M); this.emit('moveEnd', M);
  }
  runStrike(f) { const id = pickRunStrike({ button: f.pad.strike, signature: f.def.moves.running, big: f.scale > 1.04 }), sp = f.runSpeed; f.setState('runstrike', { id, sp }); f.play(id, { fade: .05, speed: 1.3 }); this.emit('swing', { f, heavy: true }); }
  striking(f, dt) {
    const o = f.opp, id = f.o.id, ht = HIT_T[id], run = f.st === 'runstrike';
    if (run) { const k = f.ct < ht + .05 ? 1 : Math.max(0, 1 - (f.ct - ht) * 3.2); f.x += Math.sin(f.yaw) * f.o.sp * k * dt * .85; f.z += Math.cos(f.yaw) * f.o.sp * k * dt * .85; f.clampRing(); }
    else if (f.o.ground) { const [reach] = GROUND[id], c = o.chest; f.yaw = turn(f.yaw, Math.atan2(c.x - f.x, c.z - f.z), dt * 14); if (f.ct < ht * .8) { const dd = Math.hypot(c.x - f.x, c.z - f.z), e = dd - reach * f.scale; f.x += Math.sin(f.yaw) * e * Math.min(1, dt * 9); f.z += Math.cos(f.yaw) * e * Math.min(1, dt * 9); f.clampRing(2.7); } }
    else if (f.ct < ht) { f.yaw = turn(f.yaw, f.angTo(o), dt * 16); const d = f.dist(o), want = f.o.heavy ? 1.02 : .92; if (d < 2.1 && d > want) { const mv = Math.min(d - want, dt * 7); f.x += Math.sin(f.yaw) * mv; f.z += Math.cos(f.yaw) * mv; } }
    if (!f.o.done && f.ct >= ht) { f.o.done = 1; this.land(f, run); if (!['strike', 'runstrike'].includes(f.st)) return; }
    if (!run && !f.o.ground && f.o.hit && !this.resting(f, TRADE.guard)) { // a strike that lands flows into the next thing, once their turn is up
      const p = f.pad; if (!this.resting(f)) { if (p.strike) return this.strike(f); if (p.grapple) return this.grapple(f); if (p.run) return this.startRun(f, f.angTo(o)); } if (p.guard) return this.guardUp(f);
    }
    const end = f.clip.dur * (f.o.heavy || run || f.o.big ? 1 : .86); if (f.ct >= end) { if (id === 'elbowdrop' || id === 'legdrop' || id === 'splash' || (id === 'dropkick')) { f.bake(f.clip.keys[f.clip.keys.length - 1].c, f); } this.idle(f, .12); }
  }
  /** A blow lands on someone standing. They reel, go groggy or go down, and unless they are helpless the next move is theirs. */
  reel(f, o, { kind, id, size, push, wasGroggy, answer }) {
    const r = reaction({ kind, daze: o.daze, groggy: wasGroggy, taken: o.o.hits || 0 }), a = f.yaw, side = (id === 'jabL' || id === 'kickL' ? -1 : 1) * (size === 'tap' ? 26 : 44), low = kind === 'kick' || kind === 'gutkick' || kind === 'powerKick' || id === 'hookR';
    if (r === 'drop') { o.daze = 0; const n = size === 'power' && this.byRopes(o, f.yaw, .9); if (n) { f.rest = this.time + .35; return this.overTop(o, f, n); } f.rest = this.time + .35; this.emit('floored', { f: o, by: f }); return this.knock(o, 'fallBack', f, kind === 'sweep' ? .6 : size === 'tap' ? 1.6 : 3.6); }
    if (r === 'groggy') { if (wasGroggy) o.o.hits++; else this.groggy(o); o.x += Math.sin(a) * .06; o.z += Math.cos(a) * .06; o.rig.hit(low ? 16 : -24, side, 0); return; }
    const T = TRADE[size]; f.rest = this.time + T.rest; o.rest = 0; o.reply = this.time + TRADE.reply; if (answer) this.emit('answer', { f, v: o });
    o.setState('hit', { dur: stunFor(size, o.daze), cover: T.stun * .8 }); o.play(low ? 'hitGut' : 'hitHead', { fade: .03, speed: (size === 'tap' ? 1.7 : size === 'strong' ? 1.15 : .8) * (1 - .35 * clamp(o.daze / 100)) }); o.vx = Math.sin(a) * push; o.vz = Math.cos(a) * push; o.rig.hit(low ? 16 : -22, side, 0);
  }
  land(f, run) {
    const o = f.opp, d = f.dist(o), id = f.o.id, reach = (run ? 1.45 : f.o.heavy ? 1.45 : 1.28) * (.9 + f.scale * .1);
    if (f.o.ground) { const c = o.chest, dd = Math.hypot(c.x - f.x, c.z - f.z); const q = f.w.boneWorld('hips'); if (f.o.big) this.emit('thud', { f, y: f.base, x: q.x, z: q.z, p: .9 }); if (DOWNED.has(o.st) && dd < 1.55) { this.hurt(o, f, f.o.big ? 'ground' : 'stomp', { name: moveName(f.def, id), scale: (f.o.power ? 1.4 : 1) * (f.out && f.o.big ? HARD : 1), big: f.o.power || (f.out && f.o.big) }); f.tally.strikes++; if (f.grip.add(f.o.big ? GRIP.strong : GRIP.tap)) this.emit('gripBack', { f }); if (o.st === 'down') o.o.dur += (f.o.big ? .55 : .25) / (1 + .5 * o.o.stomps++); o.rig.hit(f.o.big ? 16 : 8, 0, 0); this.hitstop(f.o.big ? .09 : .04); } else if (f.o.big) this.emit('miss', { f }); return; }
    if (o.st === 'perch' && d < 2.0) { o.y = 0; o.yaw = Math.atan2(-o.x, -o.z); o.x *= .72; o.z *= .72; this.hurt(o, f, 'crash', { name: 'KNOCKED OFF THE TOP', big: true }); this.knock(o, 'fallFront'); this.hitstop(.12); this.emit('knockoff', { f, v: o }); return; }
    if (this.dodging(o) && d < reach + .5) { this.emit('evade', { f: o, v: f }); const lit = o.mom.add(6); if (lit) this.emit('supa', { f: o }); f.combo = 0; return; }
    if (d > reach || !f.facing(o, run ? 1.0 : 1.25) || !(o.standing || o.st === 'strike') || o.st === 'getup' || (o.safe || 0) > this.time) { this.emit('whiff', { f }); f.combo = 0; return; }
    const heavy = f.o.heavy || run, kind = run ? 'running' : f.o.kind || 'jab', head = o.w.boneWorld('head');
    if (this.blocked(f, o, kind, o.w.boneWorld('foreR'))) return;
    // a grapple pressed just before impact catches the blow
    if (CAN_ACT.has(o.st) || o.st === 'grab') { if (this.time - (o.lastGrapple ?? -9) < .20 && o.facing(f, 1.3)) { if (run) return this.backdrop(o, f); this.emit('reversal', { f: o, v: f, name: 'CAUGHT IT!', kind: 'catch' }); o.tally.reversals++; return this.startMove(o, f, o.stats.power > 7 ? 'hiptoss' : 'armdrag', 'counter'); } }
    f.o.hit = 1; f.tally.strikes++; if (f.grip.add(heavy ? GRIP.strong : GRIP.tap)) this.emit('gripBack', { f }); f.combo = (f.comboT > 0 ? f.combo : 0) + 1; f.comboT = 1.5; f.hits++; o.combo = o.hits = 0; f.rest = this.time + TRADE.free; const answer = this.time < f.reply; f.reply = 0; if (f.hits > 2) this.emit('combo', { f, n: f.hits }); const ctr = f.counterT > this.time; if (ctr) { f.counterT = 0; this.emit('counterHit', { f, v: o }); }
    const charging = o.st === 'run' || o.st === 'whip', wasGroggy = o.st === 'groggy', armored = o.mom.supa > 0 && !heavy, size = run || f.o.power ? 'power' : heavy ? 'strong' : 'tap';
    if (o.st === 'corner') { // a sitting duck: jabs keep them there, a running shot folds them out of it
      this.hurt(o, f, kind, { scale: run ? 1.5 : 1, name: run ? 'CORNER ' + moveName(f.def, id) : moveName(f.def, id), pos: head, big: run }); f.tally.moves += run ? 1 : 0; if (heavy) f.combo = 0; this.hitstop(run ? .15 : heavy ? .11 : .035); this.arena.pushRope(o.o.cx * 2.75, o.o.cz * 2.2, run ? .25 : .1); o.rig.hit(-12, (Math.random() - .5) * 30, 0); o.o.dur += .10;
      if (run) { this.emit('splash', { f, v: o, name: 'CORNER ' + moveName(f.def, id) }); f.x -= Math.sin(f.yaw) * .35; f.z -= Math.cos(f.yaw) * .35; } if (run || heavy || ++o.o.hits > 5) { o.x *= .86; o.z *= .86; o.yaw = Math.atan2(-o.x, -o.z); this.knock(o, 'fallFront'); } return;
    }
    this.hurt(o, f, kind, { name: moveName(f.def, id), pos: kind === 'sweep' ? o.w.boneWorld('shinL') : kind === 'gutkick' ? o.w.boneWorld('spine') : kind === 'kick' ? o.w.boneWorld('chest') : head, big: run || f.o.power, scale: (ctr ? 1.5 : 1) * (run && charging ? 1.25 : 1) }); if (heavy) f.combo = 0; this.hitstop(f.o.power ? .17 : run ? .14 : heavy ? .11 : .05); o.daze += dazeFrom(kind, { boost: f.mom.boost.damage, hp: o.hp, scale: ctr ? 1.3 : 1 }); o.dazeT = 0; f.daze = Math.max(0, f.daze - DAZE_ANSWER);
    o.yaw = o.angTo(f); const a = f.yaw, push = { tap: 1.2, strong: 3, power: kind === 'powerKick' ? 5.4 : 3.8 }[size];
    if (armored) { o.rig.hit(-6, 6, 0); return; }
    if (o.st === 'strike' || o.st === 'grab' || o.st === 'run' || o.st === 'whip') o.o.done = 1;
    if (!run && !charging) return this.reel(f, o, { kind, id, size, push, wasGroggy, answer });
    if (run && id !== 'shoulderblock' && Math.random() < .3) return this.knock(o, 'flipBack', f, 3.4);
    const boot = run && (id === 'dropkick' || id === 'bigboot');
    this.launch(o, f, { up: boot ? 3.1 : 2.6, push: (boot ? 4.2 : 5) * (f.mom.supa > 0 ? 1.25 : 1) });
  }

  // ---------------------------------------------------------------- the lock-up
  /** Grapple ties up; back and grapple reaches for a throw into the ropes, at half the price. */
  grapple(f) { const st = f.st === 'idle' && this.gear.reach(f); if (st) return this.gear.lift(f, st); const o = f.opp, d = f.dist(o), toss = !DOWNED.has(o.st) && comboEnder(this.relTo(f)) === 'sweep'; if (!this.grab(f, toss ? GRIP.throw : GRIP.lock)) return; if (toss) return this.reach(f); if (o.st === 'down' && d < 1.6) return this.startLock(f, o, { pickup: true }); f.setState('grab', {}); f.yaw = f.angTo(o); f.play(GRAB, { fade: .05, speed: 1.3 }); f.vx = f.vz = 0; }
  tryGrab(f) {
    const o = f.opp; if (f.dist(o) > (f.o.whip ? 1.5 : 1.32) || !f.facing(o, 1.2)) return; f.o.done = 1;
    if (o.st === 'run' || o.st === 'whip') { if (this.time - (f.lastGrapple ?? -9) < .4) return this.backdrop(f, o); }
    if (['idle', 'groggy', 'hit', 'grab', 'taunt', 'run', 'guard', 'charge', 'corner', 'lift', 'carry'].includes(o.st) || (o.st === 'strike' && (o.o.done || o.ct < .06))) f.o.whip ? this.throwOff(f) : this.startLock(f, o, {});
  }
  startLock(a, v, { pickup }) {
    const groggy = pickup || v.st === 'groggy' || v.st === 'corner', behind = v.st === 'hit' || v.st === 'guard', yaw = a.angTo(v), mx = (a.x + v.x) / 2, mz = (a.z + v.z) / 2, k = .465 * a.scale; const anchor = { x: clamp(mx, -2.1, 2.1) - Math.sin(yaw) * k, y: 0, z: clamp(mz, -2.1, 2.1) - Math.cos(yaw) * k, yaw }; let from = null, to = null;
    if (a.out) { to = fitAnchor(LOCKUP_FIT, { x: a.x, z: a.z, yaw }, a.scale, true); from = { x: a.x, y: FLOOR, z: a.z, yaw: to.yaw + wrap(yaw - to.yaw) }; Object.assign(anchor, from); }
    for (const f of [a, v]) { f.setState('lock'); f.clip = null; f.rig.fade(pickup && f === v ? .30 : .12); f.vx = f.vz = 0; f.combo = 0; }
    this.lock = { a, v, anchor, from, to, t: 0, mt: -READY, tap: [-9, -9], center: .44 + Math.random() * .28, press: [null, null], groggy: groggy ? v : null, behind: behind ? v : null, first: a, pass: 0, mv: [null, null] };
    this.emit('lockup', { a, v, groggy, behind }); this.aim(); for (const b of this.brains) b?.planLock(this.lock);
  }
  /** Direction held picks which of the wrestler's moves each button performs. */
  options(f) { const i = f.pick ?? 0, m = f.def.moves, supa = f.mom.supa > 0, z = f.mom.boost.zone, L = this.lock, base = { zone: z, tired: f.tired, tech: f.stats.tech, hold: L.groggy === f ? HURT : L.behind === f ? CAUGHT : 1 }; return { light: { id: m.light[i], worth: f.repeats.worth(m.light[i]), half: zoneHalf('light', { ...base, stat: f.stats.speed }) }, heavy: { id: m.heavy[i], worth: f.repeats.worth(m.heavy[i]), half: zoneHalf('heavy', { ...base, stat: f.stats.power }) }, finisher: supa ? { id: m.finisher, half: zoneHalf('finisher', { ...base, stat: f.stats.tech }) } : null, whip: { id: 'whip', half: zoneHalf('whip', { ...base, stat: f.stats.speed }) } }; }
  aim() { const L = this.lock; for (const f of this.f) { const p = f.pad, x = p.sx ?? p.x, z = p.sz ?? p.z; f.pick = z < -.4 ? 1 : z > .4 ? 2 : Math.abs(x) > .4 ? (x > 0 ? 1 : 2) : 0; L.mv[f.idx] = this.options(f); } }
  updateLock(dt) {
    const L = this.lock; if (L.to) this.slide(L, (L.mt + READY) / .45); L.t += dt * (L.mt < 0 ? .22 : 1 + .5 * Math.sin(L.t * 3)); L.mt += dt; this.aim(); const calm = this.f.map((f) => { const p = f.pad; if (!(p.strike || p.grapple || p.run || p.special)) return true; const ok = deliberate(L.mt, L.tap[f.idx]); L.tap[f.idx] = L.mt; if (!ok && !L.press[f.idx]) this.emit('early', { f }); return ok; });
    if (L.mt < 0) return; if (!L.go) { L.go = 1; this.emit('go', L); } const m = marker(L.mt); L.m = m;
    if (m.pass > L.pass) { L.pass = m.pass; this.emit('sweep', { n: m.pass }); }
    for (const f of this.f) {
      if (L.press[f.idx] || m.pass < 0 || !calm[f.idx]) continue; const p = f.pad, o = L.mv[f.idx]; let g = p.strike ? 'light' : p.grapple ? 'heavy' : p.run ? 'whip' : p.special ? (o.finisher ? 'finisher' : null) : null; if (p.special && !o.finisher) this.emit('denied', { f }); if (!g) continue; g = upgrade(g, m.x, L.center, o.finisher?.half);
      const r = scorePress({ grade: g, x: m.x, center: L.center, half: o[g].half }); if (g === 'whip') r.aim = Math.hypot(p.x, p.z) > .35 ? p.aim ?? Math.atan2(p.x, p.z) : null; r.id = o[g].id; r.x = m.x; r.pass = m.pass; L.press[f.idx] = r; this.emit('press', { f, r });
    }
    if (m.pass < 0 || settled(...L.press, m.x, L.center)) this.resolve();
  }
  resolve() {
    const L = this.lock, w = resolveLockup(L.press[0], L.press[1]); this.lock = null; this.emit('resolve', { w, press: L.press, L }); if (w >= 0) this.hitstop(.2); // a beat to see who got it
    if (w < 0) { this.startMove(L.a, L.v, 'shove', 'none', L.anchor); return; }
    const f = this.f[w], o = f.opp, r = L.press[w]; f.tally.lockWins++; if (r.perfect) { f.tally.perfects++; f.mom.add(6); } let an = L.anchor; if (f !== L.a) { const k = .93 * L.a.scale; an = { x: an.x + Math.sin(an.yaw) * k, y: an.y, z: an.z + Math.cos(an.yaw) * k, yaw: wrap(an.yaw + Math.PI) }; }
    if (r.grade === 'finisher') f.mom.spend(); if (r.grade === 'whip') { const k = .93 * f.scale; f.x = an.x; f.z = an.z; f.yaw = an.yaw; o.x = an.x + Math.sin(an.yaw) * k; o.z = an.z + Math.cos(an.yaw) * k; o.yaw = wrap(an.yaw + Math.PI); return this.fling(f, o, r.aim); }
    this.startMove(f, o, r.id, r.grade, an, r.perfect);
  }

  // ---------------------------------------------------------------- two-man moves
  startMove(a, v, id, grade, anchor, perfect) {
    const clip = MOVES[id]; if (!anchor) { const yaw = a.angTo(v); anchor = { x: a.x, y: a.base, z: a.z, yaw }; }
    const back = TOSS[id], over = back && this.byRopes({ x: anchor.x, z: anchor.z, out: a.out }, anchor.yaw + Math.PI, back.gap), to = over ? { ...anchor, x: clamp(anchor.x, -2.35, 2.35), z: clamp(anchor.z, -2.35, 2.35) } : this.gear.aim(clip, anchor, a) || fitAnchor(clip, anchor, a.scale, a.out); to.yaw = anchor.yaw + wrap(to.yaw - anchor.yaw); for (const f of [a, v]) { f.setState('move', { role: f === a ? 'a' : 'v' }); f.clip = null; f.rig.fade(.14); f.y = f.base; f.vx = f.vz = 0; }
    const worth = grade === 'light' || grade === 'heavy' ? a.repeats.use(id) : 1; // finishers and counters never wear out
    this.move = { a, v, id, grade, worth, clip, t: 0, dur: Math.max(clip.a.dur, clip.v.dur), anchor: { ...anchor }, from: anchor, to, hits: 0, perfect, name: moveName(a.def, id), speed: (SPEED[id] || 1.05) * TEMPO, finisher: grade === 'finisher', over };
    if (!['shove', 'none'].includes(id) && grade !== 'none') { this.stats.moves++; a.tally.moves++; } if (grade === 'finisher') { a.tally.finishers++; } this.emit('move', this.move);
  }
  updateMove(dt) {
    const M = this.move, c = M.clip, prev = M.t; M.t += dt * M.speed; const u = clamp(M.t / .4), s = u * u * (3 - 2 * u); M.anchor.x = M.from.x + (M.to.x - M.from.x) * s; M.anchor.z = M.from.z + (M.to.z - M.from.z) * s; M.anchor.yaw = M.from.yaw + (M.to.yaw - M.from.yaw) * s; if (M.to.hit) { const w = clamp((M.t - .4) / (M.to.hit - .45)); M.anchor.x += (M.to.end - M.to.x) * w * w * (3 - 2 * w); }
    const main = c.hits.reduce((b, h) => (h[1] > (b?.[1] ?? 0) ? h : b), null), y = M.v.rig.ch[1]; if (!M.loose) M.v.rig.flail = M.v.rig.ch[39] < .5 && y > .5 ? .55 : 0;
    if (M.finisher && main && prev < main[0] - .34 && M.t >= main[0] - .34) this.slowmo(.34, .45);
    if (M.over && !M.loose && M.t >= TOSS[M.id].t) { // near enough to the ropes: let go, and out they fly
      const q = M.v.w.boneWorld('hips'), v = M.v; M.loose = true; v.rig.flail = 0; v.x = q.x; v.z = q.z; v.y = q.y - .92 * v.scale; this.overTop(v, M.a, M.over, M.anchor.yaw + Math.PI); v.o.worth = M.worth; this.emit('moveEnd', M);
    }
    while (!M.over && M.hits < c.hits.length && M.t >= c.hits[M.hits][0]) {
      const h = c.hits[M.hits++], isMain = h === main; const q = M.v.w.boneWorld('hips'), slam = M.v.rig.ch[1] < .95, y0 = M.v.base, floored = M.v.out && ['supine', 'prone'].includes(c.end); const kind = M.grade === 'none' ? null : M.grade; const total = c.hits.reduce((n, x) => n + x[1], 0);
      const fx = { x: q.x, y: y0, z: q.z, p: Math.min(1.6, h[1] * (M.finisher ? 1.25 : 1) * (floored ? 1.3 : 1)), main: isMain, M }; if (slam) this.emit('slam', fx); if (kind) this.hurt(M.v, M.a, kind, { scale: M.worth * h[1] / total * (M.perfect ? 1.15 : 1) * (slam && floored ? HARD : 1), name: M.name, big: kind !== 'light', pos: slam ? { x: q.x, y: y0 + .3, z: q.z } : M.v.w.boneWorld('head'), quiet: !isMain && h[1] < .2 });
      if (isMain) { this.hitstop(M.finisher ? .22 : kind === 'heavy' ? .14 : .08); if (M.finisher) this.slowmo(.6, .35); if (M.finisher) this.emit('finisher', M); }
    }
    if (M.t >= M.dur * .985) this.endMove();
  }
  endMove() {
    const M = this.move, { a, v, clip } = M; this.move = null; if (M.loose) { a.bake(clip.a.keys[clip.a.keys.length - 1].c, M.anchor); a.y = a.base; a.clampRing(2.66); this.idle(a, .2); return; } const ka = clip.a.keys, kv = clip.v.keys; const an = M.anchor;
    a.bake(ka[ka.length - 1].c, an); v.bake(kv[kv.length - 1].c, an, a.scale / v.scale); a.y = a.base; v.y = v.base; a.clampRing(2.66); v.clampRing(2.66); a.rig.flail = v.rig.flail = 0; this.idle(a, .2);
    if (clip.end === 'supine' || clip.end === 'prone') this.toDown(v, clip.end, M.id === 'backdrop' ? .3 : 0, M.finisher ? 'finisher' : M.grade); else if (clip.end === 'groggy') this.groggy(v, 1.6);
    else this.idle(v, .2);
    this.emit('moveEnd', M);
  }

  // ---------------------------------------------------------------- pin, taunt, top rope
  corner(f) { if (f.out) return null; const cx = Math.sign(f.x) || 1, cz = Math.sign(f.z) || 1; return Math.hypot(f.x - cx * 2.5, f.z - cz * 2.5) < 1.15 ? { cx, cz } : null; }
  /** A celebration. The crowd pays for it bit by bit, and keeps paying while it goes on. Any button or a fresh push of the stick ends it. */
  showingOff(f, dt) {
    const p = f.pad, c = f.clip, O = f.o, full = 9 + f.stats.hype * 1.5; if (!Math.hypot(p.x, p.z)) O.free = true;
    if (f.t > SHOW.start) { const n = Math.min(full * SHOW.most, O.pay + dt * full * (O.pay < full ? 1 / (SHOW.full - SHOW.start) : SHOW.after)), lit = f.mom.add(n - O.pay); O.pay = n; f.mom.idle = 0; if (!O.said) { O.said = 1; this.emit('taunt', { f }); this.arena.roar(.75); } if (lit) this.emit('supa', { f }); }
    this.faceCamera(f, dt * 8); if (c.travel) this.carryOn(f);
    const o = f.opp, over = f.ct >= c.dur, bored = this.brains[f.idx] ? (f.t > 3.4 || (!DOWNED.has(o.st) && f.dist(o) < 2)) : p.any || p.guard || (O.free && Math.hypot(p.x, p.z) > .3);
    if (over || (bored && f.t > SHOW.stuck && (!c.air || c.air(f.ct) < .08))) { this.idle(f, .18); if (!over) this.control(f, dt); }
  }
  faceCamera(f, max) { const e = this.eye; if (e) f.yaw = turn(f.yaw, Math.atan2(e.x - f.x, e.z - f.z), max); }
  /** Motions that cover ground take the wrestler with them, as far as the ropes. */
  carryOn(f) { const g = f.w.shape.dim, k = (g.thigh + g.shin) * f.scale, r = f.clip.reach(f.ct), a = f.reachAt, x = (r[0] - a[0]) * k, z = (r[1] - a[1]) * k, s = Math.sin(f.yaw), q = Math.cos(f.yaw); f.reachAt = r; f.x += x * q + z * s; f.z += z * q - x * s; f.clampRing(); }
  /** Left alone with nothing pressed for a while, they play to the crowd. Anything at all stops it. */
  killTime(f, dt) {
    const p = f.pad, o = f.opp, busy = p.any || p.guard || p.run || p.strike || p.grapple || p.special || Math.hypot(p.x, p.z) > .1 || f.dist(o) < 1.5 || ['charge', 'strike', 'runstrike', 'run', 'grab'].includes(o.st) || this.phase !== 'live' || f.hp < 20; f.still = busy ? 0 : (f.still || 0) + dt;
    if (f.clip && (busy || f.ct >= f.clip.dur)) { f.clip = null; f.rig.fade(.2); f.still = 0; } else if (!f.clip && f.still > SHOW.wait) { const list = onSpot(f.def); f.waitN = ((f.waitN ?? -1) + 1) % list.length; f.play(list[f.waitN], { fade: .3 }); }
  }
  special(f) {
    const o = f.opp, d = f.dist(o), c = this.corner(f); if (f.out) { if (this.nearRing(f)) return this.rollIn(f); if (o.st === 'down' && d < 1.65) return this.emit('noPin', { f }); } if (o.st === 'down' && d < 1.65) return this.startPin(f, o);
    if (!c && this.canFlip(f)) { if (this.grab(f, GRIP.throw)) { this.reach(f); f.o.flip = true; f.lastGrapple = this.time; } return; }
    const n = !c && this.atRopes(f); if (n) return this.climbOut(f, n);
    if (c) { f.setState('climb', { ...c, a: Math.atan2(c.cx, c.cz), T: climbTime(f.def.wt, f.stats.speed) }); f.play('climb', { fade: .12, speed: 0 }); f.vx = f.vz = 0; this.emit('climb', { f }); return; }
    const list = casuals(f.def), t = list[f.showN = ((f.showN ?? -1) + 1) % list.length]; f.setState('taunt', { pay: 0 }); f.reachAt = [0, 0]; f.play(t, { speed: SOLO[t].speed || 1.3 }); f.vx = f.vz = 0;
  }
  dive(f) {
    const o = f.opp, id = f.def.moves.dive; let tx, tz; if (DOWNED.has(o.st)) ({ x: tx, z: tz } = o.chest); else { tx = o.x; tz = o.z; } const d = Math.hypot(tx - f.x, tz - f.z), max = 3.9; if (d > max) { tx = f.x + (tx - f.x) / d * max; tz = f.z + (tz - f.z) / d * max; }
    const k = o.out ? keepOut(tx, tz) : null, far = k && Math.hypot(k.x - f.x, k.z - f.z) > max + .6; if (k && !far) { tx = k.x; tz = k.z; } else if (k) { tx = f.x * .5; tz = f.z * .5; } const y1 = k && !far ? FLOOR : 0;
    f.yaw = Math.atan2(tx - f.x, tz - f.z); f.setState('dive', { id, y1, x0: f.x, z0: f.z, tx, tz, dur: .62 + d * .06 }); f.play(id, { fade: .08, speed: SOLO[id].dur / (.62 + d * .06) }); this.emit('dive', { f, name: moveName(f.def, id) });
  }
  diving(f, dt) {
    const o = f.opp, D = f.o, u = clamp(f.t / D.dur); f.x = D.x0 + (D.tx - D.x0) * u; f.z = D.z0 + (D.tz - D.z0) * u; f.y = 1.23 + (D.y1 - 1.23) * u + 4 * .62 * u * (1 - u); if (u < 1 || D.done) return; D.done = 1; f.out = D.y1 < 0; f.y = f.base; f.clampRing(2.66);
    const down = DOWNED.has(o.st), t = down ? o.chest : o, dd = Math.hypot(t.x - f.x, t.z - f.z), hit = o.out === f.out && dd < (down ? 1.0 : .95) && !['getup', 'move'].includes(o.st) && !this.dodging(o); this.emit('thud', { f, y: f.base, x: f.x, z: f.z, p: 1.2 });
    if (hit) { this.hurt(o, f, 'dive', { scale: (f.out ? HARD : 1) * splashScale(f.def.wt, f.stats.power), name: moveName(f.def, D.id), big: true, pos: { x: f.x, y: f.y + .5, z: f.z } }); f.tally.moves++; this.stats.moves++; this.hitstop(.14); this.slowmo(.3, .4); if (down) { o.o.dur = (o.o.dur || 0) + 1.6; o.rig.hit(18, 0, 0); } else this.knock(o, 'fallBack', f); f.x -= Math.sin(f.yaw) * .55; f.z -= Math.cos(f.yaw) * .55; f.setState('fall', { clip: 'x', thud: 1 }); f.clip = SOLO.getupFront; f.ct = 0; f.cs = 1.15; f.rig.fade(.22); f.st = 'getup'; }
    else { this.hurt(f, null, 'crash', { scale: f.out ? HARD : 1, name: 'NOBODY HOME', big: true }); this.emit('crash', { f }); this.toDown(f, 'prone', .6); }
  }
  startPin(f, o) {
    const head = o.headDir, ha = Math.atan2(head[0], head[1]), yaw = wrap(ha - Math.PI / 2); // attacker faces +Z, victim's head toward +X
    const anchor = { x: clamp(o.x, -2.1, 2.1), y: 0, z: clamp(o.z, -2.1, 2.1), yaw }; f.setState('pin'); o.setState('pinned'); f.clip = o.clip = null; f.rig.fade(.3); o.rig.fade(.34);
    this.pin = { a: f, v: o, anchor, t: 0, count: 0, ct: -.55, center: .5, pressed: false, after: o.lastBigT < 6 ? o.lastBig : 'none' }; this.nextCount(true); this.emit('pin', this.pin); this.ref.call('pin', anchor);
  }
  nextCount(first) { const P = this.pin; P.center = .32 + Math.random() * .42; P.half = kickoutHalf({ hp: P.v.hp, count: P.count, after: P.after, edge: P.v.mom.boost.edge, falls: P.v.falls }); P.pressed = false; P.result = null; if (!first) P.ct = 0; this.brains[P.v.idx]?.planKick(P); }
  updatePin(dt) {
    const P = this.pin; if (this.phase === 'over') return; P.t += dt; if (P.out) { P.out += dt; if (P.out > .52) this.endPin(); return; } P.ct += dt; const v = P.v, p = v.pad, tap = p.any || p.strike || p.grapple || p.special || p.run, calm = tap && deliberate(P.t, P.tap); if (tap) P.tap = P.t; if (P.ct < 0) return; const x = clamp(P.ct / COUNT_TIME); P.x = x;
    if (!P.pressed && calm) { P.pressed = true; const dist = Math.abs(x - P.center), ok = dist <= P.half; P.result = { ok, x }; this.emit('kickPress', { P, ok }); if (ok) return this.kickout(); }
    if (P.ct >= COUNT_TIME) { P.count++; this.emit('count', { n: P.count, P }); this.hitstop(.02); if (P.count >= 3) return this.finish(P.a, P); this.nextCount(); }
  }
  kickout() { const P = this.pin; P.out = 1e-3; P.v.falls++; if (P.count >= 2) this.stats.nearFalls++; P.v.mom.add(P.count >= 2 ? 12 : 4); P.a.rig.fade(.1); P.v.rig.fade(.08); this.emit('kickout', { P, n: P.count }); this.arena.roar(P.count >= 2 ? 1 : .55); this.ref.call(P.count >= 2 ? 'two' : 'up'); }
  endPin() { const { a, v, anchor } = this.pin; this.pin = null; a.bake(PIN.off.keys[PIN.off.keys.length - 1].c, anchor); v.bake([0, 0, 0, 0, 270], anchor); this.idle(a, .25); a.clampRing(); this.toDown(v, 'supine'); v.o.dur = .8 + (1 - v.hp / 100) * 1.3; v.lastBig = 'none'; a.noPin = this.time + 7; for (const b of this.brains) if (b) b.job = null; }
  posePin(dt) {
    const P = this.pin, A = P.a.rig, V = P.v.rig, set = (r, cl, t, ch) => { r.w.root.position.set(P.anchor.x, 0, P.anchor.z); r.w.root.rotation.y = P.anchor.yaw; r.feetMode = cl?.feet || 'anchor'; r.kx = r.ky = 1; r.flail = 0; if (cl) { cl.sample(t, r.ch); r.w.setFace(cl.prop('face', t, 0)); } };
    if (P.out) { set(A, PIN.off, P.out * .9); set(V, PIN.kick, P.out); } else { set(A, PIN.a, P.t); set(V, PIN_V, P.t); }
    const { shape, def } = P.v.w; P.lift = ((def.look.belly || 0) * .95 + Math.max(0, shape.chest[2] - 1) * .12) * P.v.scale; A.ch[1] += P.lift * clamp((P.t - .08) * 4) * (P.out ? clamp(1 - P.out * 3) : 1); V.apply(dt); A.apply(dt); // lie on top of them, whatever their girth
    if (!P.out && P.t > .2) { const w = clamp((P.t - .2) * 5); A.reach('R', V.w.boneWorld('shinL', undefined, [0, -.05, -.05]), w); A.reach('L', V.w.boneWorld('armR', undefined, [0, -.1, .06]), w); } A.ground(0); V.ground(0);
  }
  // ---------------------------------------------------------------- outside the ring
  /** Is someone close enough to the ropes, going the way `a` points, to go over them? Returns the side as a unit vector. */
  byRopes(f, a, gap) { if (f.out) return null; const s = Math.sin(a), c = Math.cos(a), nx = Math.abs(s) > Math.abs(c) ? Math.sign(s) : 0, nz = nx ? 0 : Math.sign(c); return Math.abs(nx ? s : c) > .7 && 2.66 - (f.x * nx + f.z * nz) < gap ? [nx, nz] : null; }
  /** Leaning on the ropes, or next to them while the other wrestler is outside. */
  atRopes(f) { if (f.out) return null; const [nx, nz] = sideOf(f.x, f.z), p = f.pad; return Math.max(Math.abs(f.x), Math.abs(f.z)) > 2.3 && (p.x * nx + p.z * nz > .35 || f.opp.out) ? [nx, nz] : null; }
  /** Leaning on the ropes with someone on their feet in reach: Star flips them out instead of climbing out. */
  canFlip(f) { const o = f.opp; return !o.out && f.dist(o) < 1.5 && !DOWNED.has(o.st) && o.st !== 'corner' && !!this.atRopes(f); }
  nearRing(f) { return f.out && Math.max(Math.abs(f.x), Math.abs(f.z)) < STRIP.in + .8; }
  /** Over the ropes and down to the floor. `toss`: the way they face when a flip lets go of them in mid air. */
  overTop(f, by, [nx, nz], toss) {
    const vy = toss == null ? 4.7 : Math.max(3.2, Math.sqrt(Math.max(0, 2 * GRAV * (.75 - f.y)))), T = (vy + Math.sqrt(vy * vy + 2 * GRAV * (f.y - FLOOR))) / GRAV, k = keepOut(nx ? nx * 4.7 : clamp(f.x, -2.6, 2.6), nz ? nz * 4.7 : clamp(f.z, -2.6, 2.6)), table = nx < 0 && this.gear.standing && f.z > -.9 && f.z < 2.1; if (table) { k.x = -5.8; k.z = clamp(f.z, -.3, 1.5); this.gear.doom(); } const out = Math.atan2(nx, nz), turn = wrap((toss ?? f.angTo(by)) - out) * 180 / Math.PI; f.yaw = out; f.out = true; f.setState('air', { over: 1, prone: 1, nx, nz, table }); f.play(overTop(turn, toss != null), { fade: toss == null ? .05 : .08 }); f.vy = vy; f.vx = (k.x - f.x) / T; f.vz = (k.z - f.z) / T; f.daze = 0; f.combo = f.hits = 0; this.emit('overTop', { f, by });
  }
  /** Knocked off their feet outside: the floor does damage of its own. */
  splat(f) { if (f.out && !f.wreck && this.phase === 'live') this.hurt(f, f.opp, 'crash', { scale: .25 * HARD, name: 'THE ARENA FLOOR', pos: { x: f.x, y: f.y + .3, z: f.z } }); }
  /** Where to cross the apron: clear of the posts and the steel steps. */
  gate(f, [nx, nz]) { const t = clamp(nx ? f.z : f.x, -2.2, 2.2); return nx ? t : nz > 0 ? Math.max(t, -1.95) : Math.min(t, 1.95); }
  climbOut(f, n) { f.setState('exit', { nx: n[0], nz: n[1], x: f.x, z: f.z, k: this.gate(f, n) }); f.play('ropesOut', { fade: .1 }); f.vx = f.vz = 0; this.emit('climbOut', { f }); }
  exiting(f) {
    const { nx, nz, x, z, k } = f.o, t = f.t, u = clamp(t / .3), r0 = nx ? x * nx : z * nz, t0 = nx ? z : x, e = clamp((t - .62) / .36), r = t < .3 ? r0 + (2.72 - r0) * u : t < .62 ? 2.72 + (t - .3) / .32 * .55 : 3.27 + e * .68, s = t0 + (k - t0) * u;
    f.x = nx ? nx * r : s; f.z = nz ? nz * r : s; f.y = FLOOR * e * e + .35 * e * (1 - e); f.yaw = turn(f.yaw, Math.atan2(nx, nz), this.dt * 14); if (t > .25 && t < .62) this.arena.pushRope(f.x, f.z, .22); if (t > .3 && !f.o.rope) { f.o.rope = 1; this.emit('rope', { f }); }
    if (t >= .98 && !f.out) { f.out = true; f.y = FLOOR; this.emit('step', { f }); } if (f.ct >= f.clip.dur) { this.idle(f, .12); f.clampRing(); f.safe = this.time + .2; }
  }
  /** Back under the bottom rope, on their own or thrown. */
  rollIn(f, thrown = false) { const n = sideOf(f.x, f.z), late = this.count.n[f.idx]; f.setState('enter', { nx: n[0], nz: n[1], x: f.x, z: f.z, k: this.gate(f, n), thrown }); f.out = false; f.play('slideIn', { fade: .08, speed: 1.1 }); f.vx = f.vz = 0; f.combo = f.hits = 0; this.emit('rollIn', { f, thrown, late }); }
  entering(f) {
    const { nx, nz, x, z, k, thrown } = f.o, t = f.ct, u = clamp(t / .2), r0 = nx ? x * nx : z * nz, t0 = nx ? z : x, h = clamp((t - .14) / .2), r = t < .2 ? r0 + (3.75 - r0) * u : t < .4 ? 3.75 - (t - .2) / .2 * .6 : 3.15 - clamp((t - .4) / .38) * 1.15, s = t0 + (k - t0) * u;
    f.x = nx ? nx * r : s; f.z = nz ? nz * r : s; f.y = FLOOR * (1 - h * (2 - h)); f.yaw = turn(f.yaw, Math.atan2(-nx, -nz), this.dt * 18);
    if (t >= f.clip.dur) { f.y = 0; f.downType = 'prone'; if (thrown) this.toDown(f, 'prone', -.3); else { f.setState('getup', {}); f.play('getupFront', { fade: .10, speed: 1.7 }); } }
  }
  runOutside(f, dt) {
    const p = f.pad, sp = f.runSpeed, o = f.opp; f.yaw = turn(f.yaw, f.o.a, dt * 16); const u = f.o.hot ? Math.min(1, .6 + f.t * 4) : Math.min(1, f.t / .18); f.vx = Math.sin(f.o.a) * sp * u; f.vz = Math.cos(f.o.a) * sp * u; f.integrate(dt); f.rig.carry(f.vx * dt, f.vz * dt); const hit = f.clampRing();
    if (f.o.whip) { if (hit === 'RING') return this.rollIn(f, true); if (hit === 'ANNOUNCE TABLE') return this.overTable(f); if (hit) return this.smash(f, hit); if (f.t > 3) this.idle(f); return; }
    if (hit) return this.idle(f, .15); if (p.strike) return this.runStrike(f); if (p.grapple) return this.grapple(f); if (p.run && f.t > .2) return this.idle(f, .2); if ((p.x || p.z) && f.t > .25) { const want = Math.atan2(p.x, p.z); if (Math.abs(wrap(want - f.o.a)) < 1.2) f.o.a = turn(f.o.a, want, dt * 2.2); } void o;
  }
  /** Thrown into something that does not give. */
  /** Whipped into the announcers' table: up, over, and through it. */
  overTable(f) {
    const a = f.o.a, tx = -5.85, tz = clamp(f.z, -.2, 1.4), vy = 3.3, T = 2 * vy / GRAV, out = Math.atan2(tx - f.x, tz - f.z), face = wrap(a - out) * 180 / Math.PI; this.gear.doom(); f.yaw = out; f.setState('air', { table: 1, prone: 1 }); f.play(overTop(face), { fade: .05, speed: 1.25 }); f.vy = vy; f.vx = (tx - f.x) / T; f.vz = (tz - f.z) / T; f.daze = 0; f.combo = f.hits = 0; this.emit('intoTable', { f });
  }
  smash(f, what) { const a = f.o.a; this.hurt(f, f.opp, 'crash', { scale: what === 'BARRICADE' ? .8 : 1.1, name: 'INTO THE ' + what, big: true }); this.hitstop(.12); f.yaw = wrap(a + Math.PI); this.groggy(f, 2); f.rig.hit(24, 0, 0); this.emit('smash', { f, what, x: f.x + Math.sin(a) * .3, z: f.z + Math.cos(a) * .3 }); }
  /** Ease a tie-up from where they met to where there is room for it. */
  slide(L, u) { u = clamp(u); u = u * u * (3 - 2 * u); for (const k of ['x', 'z', 'yaw']) L.anchor[k] = L.from[k] + (L.to[k] - L.from[k]) * u; }
  tally(dt) {
    const ev = this.count.tick(dt, this.f.map((f) => f.out), !!(this.lock || this.move || this.f.some((f) => f.st === 'dive'))); if (!ev) return; if (ev.back != null) return; if (!ev.out) return this.emit('outCount', ev);
    const [a, b] = ev.out; this.phase = 'over'; this.how = a && b ? 'draw' : 'count'; this.winner = a && b ? null : this.f[a ? 1 : 0]; this.emit('countOut', { w: this.winner, loser: this.winner?.opp, n: ev.n }); this.slowmo(.8, .5); this.ref.call('wave');
  }
  finish(w, P) { this.phase = 'over'; this.how = 'pin'; this.winner = w; this.emit('three', { w, P }); this.slowmo(.8, .4); }
  /** Once the replay is over the winner dances. */
  dance() { const w = this.winner, n = w && onSpot(w.def)[0]; if (!n) return; w.play(n, { fade: .01 }); w.again = n; this.ref.call('watch', w); }
  /** Separate the pinned pair after the bell so the winner can celebrate. */
  celebrate(belt) { if (this.pin) { const { a, v, anchor } = this.pin; this.pin = null; a.bake(PIN.off.keys[PIN.off.keys.length - 1].c, anchor); v.bake([0, 0, 0, 0, 270], anchor); v.downType = 'supine'; v.setState('ko'); v.play('supine', { fade: .01 }); a.clampRing(2.2); } const w = this.winner; if (w.out) { w.out = false; w.x = w.z = 0; } const d = Math.hypot(w.x, w.z); if (d > 1.4) { w.x *= 1.4 / d; w.z *= 1.4 / d; } w.yaw = 0; w.y = 0; w.setState('win'); w.play(belt ? 'beltUp' : 'victoryLoop', { fade: .01 }); this.ref.call('raise', w); }
  separate() { const [a, b] = this.f; const ok = (f) => ['idle', 'run', 'strike', 'grab', 'hit', 'groggy', 'taunt', 'guard', 'charge', 'lift', 'carry'].includes(f.st) && !(f.o.ground); if (!ok(a) || !ok(b)) return; const d = a.dist(b), min = .66 * (a.scale + b.scale) / 2 + (a.def.look.belly || 0) + (b.def.look.belly || 0); if (d < min && d > .001) { const e = (min - d) / 2, nx = (b.x - a.x) / d, nz = (b.z - a.z) / d; a.x -= nx * e; a.z -= nz * e; b.x += nx * e; b.z += nz * e; a.clampRing(2.66); b.clampRing(2.66); } }
  dispose() { for (const f of this.f) f.dispose(); this.ref.dispose(); }
}
import { Clip } from '../anim/pose.js'; import { mk } from '../anim/poses.js';
const GRAB = new Clip([[0, mk('stance')], [.12, mk('lock', { p: [0, .86, .12], aL: [84, 34, -10], eL: 14, aR: [84, 34, -10], eR: 14, hL: 'open', hR: 'open', face: 3 })], [.24, mk('lock', { p: [0, .85, .16], aL: [84, 14, 10], eL: 30, aR: [84, 14, 10], eR: 30, hL: 'grip', hR: 'grip' })], [.46, mk('stance')]]);
const LOCKUP_FIT = { a: { keys: [{ c: [0, .9, 0] }] }, v: { keys: [{ c: [0, .9, .95] }] } };
const PIN_V = new Clip([[0, PIN.v], [.5, PIN.v]]);
