// Turns match events into sound, particles, camera cuts, graphics and commentary.
import { MOVE_NAMES } from '../game/match.js';
const R = (n) => 1 + ((Math.random() * n) | 0);
export class Broadcast {
  constructor(app, { demo = false, human = [true, false] } = {}) { this.app = app; this.demo = demo; this.human = human; this.best = [null, null]; this.aura = 0; }
  /** SUPA MODE takes over the arena speakers with that wrestler's own theme. */
  theme(f) { if (!this.demo) this.app.audio.music(f ? f.def.id : 'title', { v: f ? .85 : .34, fade: f ? .15 : .8 }); this.themeOf = f; }
  rumble(i, a, ms) { if (!this.human[i] || this.app.input.device[i] !== 'gamepad') return; const g = [...(navigator.getGamepads?.() || [])].filter(Boolean)[this.app.input.two && i ? 1 : 0]; g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * .6 }).catch?.(() => {}); }
  pan(x) { return Math.max(-.6, Math.min(.6, x / 4)); }
  /** Impact on the mat. */
  slam(x, z, p, main = true, y = 0) { const { post, fx, arena, audio, director, tape } = this.app; if (!y) arena.impact(x, z, p * 1.35); fx.dust(x, z, p * 1.35, y); if (p > .6) fx.shock(x, z, p * 1.35, y); if (main && p > 1) post.punch = Math.max(post.punch, .7); director.shake(.42 + p * .42); director.jolt(p * (main ? 1 : .6)); if (main) director.quake(p); if (main && p > .6) arena.pop(p * .8); if (!this.demo) audio.play('slam' + (p > 1.15 ? 3 : p > .8 ? 2 : 1), { v: Math.min(1.1, .5 + p * .45), pan: this.pan(x) }); tape.mark({ k: 'slam', x, y, z, p }); }
  on(t, e) {
    const { app, demo } = this, { fx, arena, audio, director, hud, com, tape, post, match: m } = app, sfx = (n, o) => demo || audio.play(n, o), say = (...a) => (demo ? 0 : com.say(...a));
    switch (t) {
      case 'bell': sfx('bell1'); say('bell', 6, { force: true }); arena.roar(.9); break;
      case 'hit': {
        const { f, by, d, kind, big, pos } = e, power = Math.min(1.5, d / 8); const strong = !['jab', 'kick', 'stomp'].includes(kind); fx.burst(pos, (strong ? .85 : .55) + power * .85, strong ? .2 : .13); fx.sweat(pos, 8 + power * 16, 1.2 + power * .7); if (kind.startsWith('power')) { fx.shock(f.x, f.z, 1.3, f.base); if (!demo) hud.callout(kind === 'powerKick' ? 'POWER KICK!' : 'POWER PUNCH!', { small: true, color: '#ffd23e', side: by.idx ? 'r' : 'l', life: .9 }); sfx('ooh', { v: .6 }); director.jolt(.8); } if (strong && d > 2.5) fx.sparks(pos.x, pos.y, pos.z, 10 + power * 14, '#ffd23e', 2.5, 5); arena.roar(Math.min(1, .28 + d / 22)); if (by?.def.align === 'villain' && d >= 6) arena.boo(.35 + d / 30); tape.mark({ k: 'hit', pos: { ...pos, x: pos.x, y: pos.y, z: pos.z }, p: power }); if (!demo) { hud.dmg(pos, d, d >= 8); this.rumble(f.idx, Math.min(1, .25 + d / 16), 90 + d * 14); }
        if (['jab', 'heavyStrike', 'running', 'dive', 'light', 'heavy', 'finisher', 'stomp', 'ground', 'sweep', 'gutkick', 'kick', 'uppercut', 'powerPunch', 'powerKick'].includes(kind)) sfx(kind === 'heavyStrike' || kind.startsWith('power') ? 'chop' : 'punch' + R(3), { v: strong ? 1 : .75, rate: kind === 'kick' ? .86 : kind === 'jab' ? 1.1 : .95, pan: this.pan(pos.x) }); director.shake(strong ? .40 + power * .35 : .17); if (strong) director.jolt(.35 + power * .5); post.punch = Math.max(post.punch, strong ? .45 + power * .7 : .15);
        if (d >= 8) sfx('ooh', { v: .35 + power * .3, vary: .1 });
        if (e.broken >= 18) say('broken', 4, { chance: .7 }); else if (by && by.mom.streak > 22 && by.mom.streak - d <= 22) say('streak', 4); else if (kind === 'heavyStrike') say('strike', 2, { chance: .3 }); else if (kind === 'running') say('running', 4, { chance: .75 }); if (f.hp < 25 && f.hp + d >= 25) com.then('low', 3, 1.4); break;
      }
      case 'supa': arena.rig.hit(1); sfx('supa'); sfx('pop', { delay: .15 }); fx.sparks(e.f.x, e.f.base + .1, e.f.z, 60, e.f.def.color, 6, 5); fx.shock(e.f.x, e.f.z, 2, e.f.base); if (!demo) hud.callout('SUPA MODE!', { sub: `${e.f.def.short}'S FINISHER IS READY. GRAPPLE AND HIT THE GOLD`, color: '#ffc61a', life: 1.8 }); post.punch = .9; say('supa', 7); this.theme(e.f); break;
      case 'supaEnd': sfx('bad', { v: .4 }); this.theme(null); break;
      case 'slam': this.slam(e.x, e.z, e.p, e.main, e.y); if (e.main && e.p > .8) this.app.arena.rig.hit(e.M.finisher ? 1.2 : e.p * .45); if (e.main && e.M.finisher) { fx.sparks(e.x, e.y + .1, e.z, 90, e.M.a.def.color, 7, 6); post.punch = 1.1; } break;
      case 'thud': this.slam(e.x, e.z, e.p * .9, true, e.y); break;
      case 'finisher': sfx('pop', { v: 1 }); arena.roar(1); com.then('finisher', 8, 1.1); break;
      case 'move': {
        const M = e; if (M.id === 'shove') { director.set({ k: 'hard' }, false); break; } const heavy = M.grade === 'heavy' || M.finisher, bg = M.id === 'whip';
        if (!bg) { director.set(heavy ? { k: 'move', M, style: M.finisher ? 'orbit' : M.clip.cam || 'side' } : { k: 'hard', zoom: .84 }, M.finisher); if (!demo) hud.banner(M.a, M.name, M.finisher, M.finisher ? 'FINISHER!' : null); } else director.set({ k: 'hard' }, false);
        if (M.finisher) { sfx('supa', { v: .6, rate: 1.2 }); say('fin_' + M.a.def.id, 9, { force: true }); } else if (M.worth < 1) { say('again', 5, { chance: .85 }); } else if (!(M.grade === 'counter' || M.id === 'backdrop')) say('mv_' + M.id, 4, { chance: heavy ? .9 : .55 });
        this.from = tape.t - .35; break;
      }
      case 'moveEnd': { const M = e; director.set({ k: 'hard' }, false); if (M.id === 'shove' || M.id === 'whip' || M.over) break; this.keep(M.a.idx, M.finisher ? 3 : M.grade === 'heavy' ? 2 : 1, this.from, tape.t + .1, M.name, M.v.idx); if (!M.finisher && M.worth === 1) say(M.grade === 'heavy' ? 'heavy' : 'light', 3, { chance: M.grade === 'heavy' ? .75 : .35 }); break; }
      case 'miss': case 'whiff': sfx('whoosh1', { v: .4 }); break;
      case 'swing': sfx('whoosh1', { v: e.heavy ? .4 : .22, rate: e.heavy ? .85 : 1.15 }); break;
      case 'crash': sfx('ooh', { v: .9 }); if (!demo) hud.callout('NOBODY HOME!', { side: e.f.idx ? 'r' : 'l', small: true, color: '#ff8a8a' }); say('crash', 6); break;
      case 'reversal': sfx('perfect', { v: .8 }); sfx('pop', { v: .8 }); if (!demo) hud.callout('REVERSAL!', { sub: e.name, color: '#7fd0ff', side: e.f.idx ? 'r' : 'l', small: true }); say('reversal', 6); break;
      case 'overTop': arena.pop(1); sfx('rope'); sfx('whoosh2'); sfx('pop', { v: .9 }); arena.roar(1); director.shake(.35); if (!demo) hud.callout('OVER THE TOP!', { color: '#ffd23e', life: 1.2 }); say('over', 7); this.keepOver = { at: tape.t + 1.3, from: tape.t - .6, by: e.by }; this.nag = false; break;
      case 'climbOut': sfx('rope', { v: .6 }); say('outside', 4, { chance: .7 }); this.nag = false; break;
      case 'step': sfx('slam1', { v: .35, rate: 1.5, pan: this.pan(e.f.x) }); break;
      case 'rollIn': sfx('whoosh1', { v: .5 }); if (e.late >= 15) { sfx('pop'); arena.roar(1); if (!demo) hud.callout('BEAT THE COUNT!', { small: true, color: '#9dff6a', life: 1.2 }); say('beatcount', 7); } else if (e.thrown) { sfx('grab'); if (!demo) hud.callout('BACK IN THE RING!', { small: true, life: .9 }); } break;
      case 'smash': this.slam(e.x, e.z, .9, true, e.f.base); sfx('chop', { rate: .6 }); sfx('ooh', { v: .9 }); fx.sparks(e.x, e.f.base + .8, e.z, 30, '#cfd8ff', 3, 4); arena.roar(.85); if (!demo) hud.over.querySelectorAll('.call').forEach((n) => n.remove()); if (!demo) hud.callout(`INTO THE ${e.what}!`, { small: true, color: '#ffd23e', life: 1.1 }); say('smash', 6); break;
      case 'table': { const f = e.f; arena.rig.hit(1); this.slam(e.x, e.z, f ? 1.5 : 1, true, -1.1); sfx('chop', { rate: .45, v: 1.1 }); sfx('slam2', { rate: 1.5, v: .8, delay: .05 }); sfx('punch1', { rate: .5, v: .8, delay: .12 }); fx.sparks(e.x, -.4, e.z, 46, '#ffce8a', 5, 5); fx.sparks(e.x, -.2, e.z + .5, 20, '#7fd0ff', 3, 4); arena.roar(1); if (!f) { if (!demo) hud.callout('THERE GOES THE TABLE!', { small: true, color: '#ffd23e', life: 1.1 }); break; }
        arena.pop(1.3); sfx('pop', { delay: .1 }); sfx('ooh', { v: 1 }); director.quake(1.5); post.punch = 1.1; if (!demo) { hud.over.querySelectorAll('.call').forEach((n) => n.remove()); hud.callout('THROUGH THE TABLE!', { color: '#ffd23e', life: 1.7 }); } say('table', 9, { force: true }); this.keepTable = { at: tape.t + 1.2, from: tape.t - 1.5, by: f.opp }; break; }
      case 'intoTable': director.shake(.3); sfx('whoosh2'); break;
      case 'liftSteps': sfx('grab'); sfx('chop', { rate: .5, v: .35, delay: .15 }); arena.roar(.75); sfx('ooh', { v: .6, delay: .2 }); say('steel', 5, { chance: .8 }); break;
      case 'throwSteps': sfx('whoosh2'); arena.roar(.6); break;
      case 'clang': sfx('chop', { rate: .48, v: Math.min(1, .3 + e.p * .6), pan: this.pan(e.x) }); sfx('bell1', { rate: 2.3, v: .10 + e.p * .14, pan: this.pan(e.x) }); fx.sparks(e.x, e.y, e.z, 6 + e.p * 26, '#dfe8ff', 3, 4); director.shake(.12 + e.p * .4); if (e.f) { arena.pop(1); sfx('ooh', { v: .9 }); director.jolt(1); if (!demo) hud.callout(e.f.st === 'groggy' ? 'STEEL BEATS A BLOCK!' : 'HIT WITH THE STEPS!', { small: true, color: '#cfe0ff', life: 1.2 }); say('steelhit', 7); this.keepTable = { at: tape.t + 1, from: tape.t - 1, by: e.f.opp, name: 'THE STEEL STEPS' }; } break;
      case 'noPin': if (this.human[e.f.idx]) { sfx('bad', { v: .5, vary: 0 }); if (!demo) hud.callout('NO PINS OUTSIDE!', { small: true, life: .9 }); } break;
      case 'outCount': { arena.roar(Math.min(.95, .25 + e.n * .035)); if (demo) break; audio.say(`oc_${e.n - 1}`, { v: e.n >= 15 ? 1.15 : .85 }); if (e.n >= 15) sfx('tick', { v: .8, rate: 1 + (e.n - 15) * .08 }); if (e.n === 1) hud.callout('THE COUNT IS ON!', { small: true, color: '#ffc61a', life: 1 }); if (e.n === 14) com.then('latecount', 6, .1); break; }
      case 'countOut': { sfx('bell3', { vary: 0 }); arena.roar(1); if (demo) break; hud.lockEnd(); hud.callout(e.w ? 'COUNTED OUT!' : 'DOUBLE COUNT-OUT!', { small: !e.w, sub: e.w ? `${e.w.def.name} WINS` : 'NOBODY WINS', color: '#ffc61a', life: 2 }); audio.say('oc_19', { v: 1.15 }); sfx(e.w ? 'pop' : 'boo'); com.then(e.w ? 'countout' : 'doublecount', 9, .9, { force: true }); break; }
      case 'dodge': sfx('whoosh1', { v: .5, rate: 1.3 }); break;
      case 'block': sfx('punch1', { v: .4, rate: .62, pan: this.pan(e.pos.x) }); fx.burst(e.pos, .42, .10); director.shake(.16); if (!demo) this.rumble(e.f.idx, .3, 60); break;
      case 'parry': sfx('perfect', { v: .8 }); sfx('punch2', { v: .6, rate: .7 }); fx.burst(e.pos, .9, .16); fx.sparks(e.pos.x, e.pos.y, e.pos.z, 22, '#9fe0ff', 3, 3); arena.roar(.6); if (!demo) hud.callout('PARRY!', { small: true, color: '#7fd0ff', side: e.f.idx ? 'r' : 'l' }); say('reversal', 5, { chance: .6 }); break;
      case 'guardBreak': sfx('chop'); sfx('ooh', { v: .7 }); fx.burst(e.pos, 1, .2); director.shake(.55); director.jolt(.6); if (!demo) hud.callout('GUARD BROKEN!', { small: true, color: '#ff8a5a', side: e.by.idx ? 'r' : 'l' }); break;
      case 'evade': arena.roar(.45); if (!demo) hud.callout('DODGED!', { small: true, color: '#7fd0ff', side: e.f.idx ? 'r' : 'l', life: .8 }); break;
      case 'corner': sfx('slam1', { v: .7, rate: 1.25, pan: this.pan(e.x) }); sfx('rope', { v: .9 }); sfx('ooh', { v: .5 }); director.shake(.6); if (!demo) hud.callout('INTO THE CORNER!', { small: true, side: e.f.idx ? 'l' : 'r', life: .9 }); break;
      case 'splash': if (!demo) hud.banner(e.f, e.name, false); sfx('pop', { v: .7 }); director.shake(.75); director.jolt(1); arena.roar(.8); break;
      case 'knockoff': sfx('pop'); if (!demo) hud.callout('KNOCKED DOWN!', { small: true, side: e.f.idx ? 'r' : 'l' }); say('crash', 6); break;
      case 'rope': sfx('rope', { v: .7, pan: this.pan(e.f.x) }); break;
      case 'combo': if (!demo) hud.combo(e.f, e.n); arena.roar(Math.min(1, .3 + e.n * .08)); break;
      case 'counterHit': if (!demo) hud.callout('COUNTER!', { small: true, color: '#7fd0ff', side: e.f.idx ? 'r' : 'l', life: .8 }); break;
      case 'lockup': sfx('grab'); director.set({ k: 'hard', zoom: .94, up: app.input.two ? .72 : .5 }, false); if (!demo) { hud.lockStart(m.lock); say('lockup', 2, { chance: .3 }); } break;
      case 'charge': if (demo) break; sfx('tick', { v: e.n > 2 ? .9 : .5, rate: e.n > 2 ? 1.9 : 1.3 }); if (e.n > 2) { const q = e.f.w.boneWorld(e.f.hb === 2 ? 'shinR' : 'foreR'); fx.sparks(q.x, q.y, q.z, 26, '#ffd23e', 2.4, 3); this.rumble(e.f.idx, .35, 90); } break;
      case 'push': if (demo || !this.human[e.f.idx]) break; hud.upPress(e.f, e.key, e.ok); if (e.ok) sfx('tick', { v: .45, rate: 1 + e.u * .9 }); else sfx('bad', { v: .22, vary: 0 }); break;
      case 'noGrip': if (!demo) hud.noGrip(e.f); if (this.human[e.f.idx]) sfx('bad', { v: .5, vary: 0 }); break;
      case 'gripBack': if (this.human[e.f.idx]) sfx('good', { v: .45, vary: 0 }); break;
      case 'throwBlocked': if (!demo) hud.callout('THROW BLOCKED!', { small: true, color: '#7fd0ff', side: e.f.idx ? 'r' : 'l', life: .8 }); break;
      case 'early': if (!demo && this.human[e.f.idx]) hud.early(); break;
      case 'go': sfx('tick', { v: .9, rate: 1.5 }); if (!demo) hud.go(); break;
      case 'sweep': sfx('tick', { v: .5 }); break;
      case 'press': if (!demo) { hud.lockPress(e.f, e.r); if (this.human[e.f.idx]) sfx(e.r.perfect ? 'perfect' : e.r.hit ? 'good' : 'bad', { v: .8, vary: 0 }); else sfx('tick', { v: .7, rate: 1.4 }); } break;
      case 'denied': if (this.human[e.f.idx]) sfx('bad', { v: .35 }); break;
      case 'resolve': { if (demo) break; hud.verdict(e.w); if (e.w >= 0 && this.human[0] !== this.human[1]) sfx(this.human[e.w] ? 'tier' : 'bad', { v: .9, vary: 0 }); if (e.w < 0) { hud.callout('STALEMATE!', { small: true, life: .9 }); say('stalemate', 3, { chance: .7 }); } else if (e.press[e.w].perfect) { hud.callout('PERFECT!', { small: true, color: '#ffe27a', side: e.w ? 'r' : 'l', life: .9 }); fx.sparks(m.f[e.w].x, m.f[e.w].base + 1.2, m.f[e.w].z, 24, '#ffe27a', 3, 4); say('perfect', 5, { chance: .8 }); } break; }
      case 'answer': arena.roar(.45); if (!demo) hud.callout('ANSWERED!', { small: true, color: '#9dff6a', side: e.f.idx ? 'r' : 'l', life: .7 }); break;
      case 'floored': sfx('pop', { v: .6 }); arena.roar(.75); director.shake(.45); if (!demo) hud.callout('DOWN GOES ' + e.f.def.short + '!', { small: true, color: '#ffd23e', side: e.by.idx ? 'r' : 'l', life: 1 }); break;
      case 'groggy': sfx('ooh', { v: .6 }); arena.roar(.6); if (!demo) hud.callout('GROGGY!', { small: true, color: '#ffe27a', side: e.f.idx ? 'r' : 'l', life: 1.1 }); say('groggy', 3, { chance: .6 }); break;
      case 'secondWind': sfx('supa', { v: .5, rate: .9 }); sfx('pop'); if (!demo) hud.callout('SECOND WIND!', { small: true, color: '#9dff6a', side: e.f.idx ? 'r' : 'l' }); say('wind', 7); break;
      case 'taunt': if (e.f.def.align === 'villain') arena.boo(1); sfx(e.f.def.align === 'villain' ? 'boo' : 'pop', { v: .8 }); say('taunt', 3, { chance: .7 }); break;
      case 'climb': say('climb', 5); break;
      case 'perch': sfx('ooh', { v: .6 }); arena.pop?.(.6); break;
      case 'dive': { const o = e.f.o; sfx('whoosh2'); arena.hype = 1; arena.flashRate = 40; this.flash = .8; director.set({ k: 'dive', f: e.f, x0: o.x0, z0: o.z0, tx: o.tx, tz: o.tz }); this.dive = { from: tape.t - .8, at: tape.t + 1.7, f: e.f, name: e.name }; if (!demo) hud.banner(e.f, e.name, false); com.then('dive', 5, .55); break; }
      case 'pin': director.set({ k: 'pin', P: e }); if (!demo) { hud.pinStart(e); say('pin', 5, { chance: .8 }); } this.pinT = tape.t - .3; break;
      case 'kickPress': if (!demo) { hud.pinPress(e.P, e.ok); if (this.human[e.P.v.idx]) sfx(e.ok ? 'perfect' : 'bad', { v: .7, vary: 0 }); } break;
      case 'count': sfx('count'); director.shake(.18); if (demo) break; hud.count(e.n === 3 ? '3!' : e.n); audio.say(`count${e.n}_0`, { v: 1.1 }); sfx(['one', 'two', 'three'][e.n - 1], { v: .7, vary: .02 }); arena.roar(.35 + e.n * .22); arena.hush(.75); break;
      case 'kickout': { arena.hush(0); if (e.n >= 2) arena.pop(1.1); if (demo) { director.set({ k: 'hard' }, false); break; } const P = e.P, n = hud.pinEl; if (n) { hud.pinEl = null; hud.temps = hud.temps.filter((q) => q.node !== n); hud.temps.push({ node: n, t: .4 }); } if (e.n >= 1) hud.callout('KICK OUT!', { small: e.n < 2, color: '#9dff6a', life: 1 }); sfx(e.n >= 2 ? 'pop' : 'ooh', { v: e.n >= 2 ? 1 : .5 }); say(e.n >= 2 ? 'kick2' : 'kick1', 7, { chance: e.n ? 1 : .5 }); this.back = .55; void P; break; }
      case 'three': { arena.rig.hit(1.1); arena.hush(0); arena.pop(1.2); if (demo) break; hud.pinEnd(); hud.callout('PINFALL!', { sub: `${e.w.def.name} WINS`, color: '#ffc61a', life: 2 }); sfx('bell3', { delay: .25, vary: 0 }); sfx('pop'); arena.roar(1); com.then('three', 9, .7, { force: true }); this.keep(e.w.idx, this.best[e.w.idx] ? 0 : 1, this.pinT, tape.t, 'THE PINFALL', e.P.v.idx); break; }
    }
  }
  /** Tell the lighting desk what the match looks like right now. */
  light(arena, m) {
    const M = m.move, P = m.pin, S = m.phase === 'live' && m.f.find((f) => f.mom.supa > 0), on = (k, a, b, col) => { const p = a.w.boneWorld('hips'), x = p.x, y = p.y, z = p.z, q = b.w.boneWorld('hips'); arena.cue = { k, col, at: { x: (x + q.x) / 2, y: Math.max(-1, (y + q.y) / 2 - .5), z: (z + q.z) / 2 } }; };
    if (M?.finisher) on('finisher', M.a, M.v, M.a.def.color); else if (P) on('pin', P.a, P.v); else arena.cue = S ? { k: 'supa', col: S.def.color } : null;
  }
  keep(i, p, from, to, name, vic) { if (this.best[i] && p < this.best[i].p) return; this.app.tape.save(from, to, { name, by: i, vic }); this.best[i] = { p, clip: this.app.tape.clip }; }
  update(dt) {
    const { app } = this, m = app.match; if (m) m.f.forEach((f, i) => app.fx.dizzy(i, f.w.boneWorld('head'), f.st === 'groggy' && !this.demo, dt)); if (this.flash > 0 && (this.flash -= dt) <= 0) app.arena.flashRate = 1; if (this.back > 0 && (this.back -= dt) <= 0 && !m.move && !m.lock) app.director.set({ k: 'hard' });
    if (this.dive && app.tape.t > this.dive.at) { const d = this.dive; this.dive = null; if (!m.move && !m.lock && !m.pin) app.director.set({ k: 'hard' }, false); if (d.f.opp.sinceHit < 2.2) this.keep(d.f.idx, 2, d.from, app.tape.t, d.name, d.f.opp.idx); }
    if (this.keepTable && app.tape.t > this.keepTable.at) { const d = this.keepTable; this.keepTable = null; this.keep(d.by.idx, d.name ? 2 : 3, d.from, app.tape.t, d.name || 'THROUGH THE TABLE', d.by.opp.idx); }
    if (this.keepOver && app.tape.t > this.keepOver.at) { const d = this.keepOver; this.keepOver = null; this.keep(d.by.idx, 2, d.from, app.tape.t, 'OVER THE TOP ROPE', d.by.opp.idx); }
    if (m.phase === 'live' && !this.demo && !this.nag && !m.count.on && m.count.away > 3.6) { this.nag = true; app.com.say('slowref', 5, { chance: .8 }); } app.arena.wide(m.f.some((f) => f.out)); this.light(app.arena, m);
    if (this.themeOf && this.themeOf.mom.supa <= 0 && !m.move && m.phase === 'live') this.theme(null);
    for (const f of m.f) { const s = Math.min(1, .25 + m.clock / 150 + (100 - f.hp) / 130); for (const q of f.w.mats) q.userData.u.uSweat.value = s; }
    for (const f of m.f) if (f.mom.supa > 0 && f.w.root.visible && Math.random() < dt * 34) app.fx.aura(f.w.boneWorld('chest'), Math.random() < .5 ? f.def.color : '#ffd23e');
    if (m.phase === 'live') app.arena.hypeTarget = .22 + Math.max(...m.f.map((f) => (f.mom.supa > 0 ? .5 : f.mom.tier * .1))) + (1 - Math.min(m.f[0].hp, m.f[1].hp) / 100) * .25; void MOVE_NAMES;
  }
}
