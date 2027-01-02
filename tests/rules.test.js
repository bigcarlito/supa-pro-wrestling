import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/game/rules.js';
import { Momentum, TIERS, SUPA_TIME, GRADES, marker, SWEEPS, scorePress, settled, resolveLockup, zoneHalf, kickoutHalf, damage, starRating, fatigue, blockHit, comboEnder, pickStrike, pickBack, pressLevel, LONG, FULL, Grip, GRIP, pickRunStrike, STRING, deliberate, READY, CALM, aimWhip, PARRY } from '../js/game/rules.js';
const press = (o) => scorePress({ center: .5, half: zoneHalf(o.grade), ...o });

test('unanswered damage snowballs momentum', () => { const a = new Momentum(), first = (a.dealt(6), a.v); a.dealt(6); assert.ok(a.v - first > first, 'second hit is worth more than the first'); assert.equal(a.streak, 12); });
test('taking damage breaks the streak and cuts momentum', () => { const m = new Momentum(); m.dealt(20); m.dealt(10); const v = m.v; const lost = m.taken(12); assert.equal(m.streak, 0); assert.equal(lost, 30); assert.ok(m.v < v * .4); });
test('trading blows builds much less than a clean run', () => { const clean = new Momentum(), trade = new Momentum(); for (let i = 0; i < 6; i++) { clean.dealt(6); trade.dealt(6); trade.taken(6); } assert.ok(clean.v > trade.v * 2); });
test('SUPA MODE ignites once, is temporary, and expires', () => { const m = new Momentum(); let lit = 0; for (let i = 0; i < 30 && !lit; i++) lit += m.dealt(8) ? 1 : 0; assert.equal(lit, 1); assert.equal(m.tier, 4); let out = false; for (let t = 0; t < SUPA_TIME + 1; t += .1) out = m.tick(.1) || out; assert.ok(out); assert.ok(m.tier < 4); });
test('boosts fade when the pressure stops', () => { const m = new Momentum(); m.dealt(20); const v = m.v; for (let i = 0; i < 100; i++) m.tick(.1); assert.ok(m.v < v); });
test('every tier boosts more than the last', () => { for (let i = 1; i < 5; i++) for (const k of ['speed', 'damage', 'zone', 'edge']) assert.ok(TIERS[i][k] > TIERS[i - 1][k]); });
test('harder moves have smaller zones', () => { assert.ok(zoneHalf('whip') > zoneHalf('light') && zoneHalf('light') > zoneHalf('heavy') && zoneHalf('heavy') > zoneHalf('finisher')); });
test('momentum widens the zone, fatigue narrows it', () => { assert.ok(zoneHalf('heavy', { zone: 1.5 }) > zoneHalf('heavy')); assert.ok(zoneHalf('heavy', { tired: 1 }) < zoneHalf('heavy')); });
test('closest press wins at equal difficulty', () => { assert.equal(resolveLockup(press({ grade: 'light', x: .51 }), press({ grade: 'light', x: .56 })), 0); assert.equal(resolveLockup(press({ grade: 'heavy', x: .55 }), press({ grade: 'heavy', x: .50 })), 1); });
test('missing your own zone loses even to a sloppy light move', () => { const a = press({ grade: 'finisher', x: .58 }), b = press({ grade: 'light', x: .60 }); assert.equal(a.hit, false); assert.equal(resolveLockup(a, b), 1); });
test('nobody hits: stalemate', () => { assert.equal(resolveLockup(null, press({ grade: 'heavy', x: .9 })), -1); assert.equal(resolveLockup(null, null), -1); });
test('the marker crosses once, in under a second, then expires', () => { assert.equal(marker(0).x, 0); assert.ok(Math.abs(marker(SWEEPS[0] - 1e-6).x - 1) < 1e-3); assert.equal(marker(SWEEPS[0] + .01).pass, -1); assert.ok(SWEEPS.reduce((a, b) => a + b) < 1); });
test('kick-outs: easy when fresh, a sliver after a finisher', () => { const fresh = kickoutHalf({ hp: 90, count: 0 }), hurt = kickoutHalf({ hp: 20, count: 2, after: 'heavy' }), done = kickoutHalf({ hp: 5, count: 2, after: 'finisher' }); assert.ok(fresh > .3 && hurt < .16 && done < .04 && done >= .016); });
test('power hurts more, stamina absorbs, momentum multiplies', () => { const p = { power: 10, stamina: 5 }, q = { power: 3, stamina: 5 }, tank = { power: 5, stamina: 10 }; assert.ok(damage('heavy', p, q) > damage('heavy', q, q)); assert.ok(damage('heavy', p, tank) < damage('heavy', p, q)); assert.ok(damage('heavy', p, q, 1.38) > damage('heavy', p, q) * 1.3); });
test('in SUPA MODE any slam that lands in the gold is the finisher', () => { assert.equal(R.upgrade('heavy', .52, .5, .05), 'finisher'); assert.equal(R.upgrade('light', .46, .5, .05), 'finisher'); assert.equal(R.upgrade('heavy', .58, .5, .05), 'heavy'); assert.equal(R.upgrade('whip', .5, .5, .05), 'whip'); assert.equal(R.upgrade('heavy', .5, .5, undefined), 'heavy'); });
test('the same grapple move is worth less from the third time in a row, and a new one brings it back', () => { const r = new R.Repeats(), a = [1, 2, 3, 4, 5, 6, 7].map(() => r.use('suplex')); assert.deepEqual(a.slice(0, 2), [1, 1]); for (let i = 2; i < 6; i++) assert.ok(a[i] < a[i - 1]); assert.ok(a[6] > 0 && a[6] === a[5]); assert.equal(r.use('bodyslam'), 1); assert.equal(r.use('suplex'), 1); });
test('star rating stays on the scale', () => { assert.equal(starRating({ time: 5, moves: 0, nearFalls: 0, leadChanges: 0, finishers: 0, reversals: 0 }), 1); assert.equal(starRating({ time: 200, moves: 40, nearFalls: 9, leadChanges: 9, finishers: 4, reversals: 9 }), 5); });

test('long matches wear both wrestlers down, short ones are untouched', () => {
  assert.equal(fatigue(30), 1); assert.ok(fatigue(130) > 1.2); assert.ok(fatigue(999) <= 1.8);
});

test('a late block parries, an early one costs guard, too many break it', () => {
  assert.equal(blockHit({ kind: 'jab', guard: 50, since: PARRY / 2 }).result, 'parry'); const b = blockHit({ kind: 'jab', guard: 100, since: 1 }); assert.equal(b.result, 'block'); assert.ok(b.guard < 100 && b.chip > 0 && b.chip < .3);
  assert.ok(blockHit({ kind: 'running', guard: 100, since: 1 }).guard < b.guard, 'big hits cost more'); let g = 100, n = 0; for (; n < 20; n++) { const r = blockHit({ kind: 'heavyStrike', guard: g, since: 1 }); if (r.result === 'break') break; g = r.guard; } assert.ok(n >= 2 && n <= 3);
});
test('the stick picks the combo ender', () => { assert.equal(comboEnder(null), 'big'); assert.equal(comboEnder(.2), 'big'); assert.equal(comboEnder(-Math.PI), 'sweep'); assert.equal(comboEnder(Math.PI / 2), 'gutkick'); assert.equal(comboEnder(-Math.PI / 2), 'gutkick'); });
test('a strike is as big as its press was long', () => {
  assert.deepEqual([0, .1, LONG, .4, FULL, 2].map(pressLevel), [1, 1, 2, 2, 3, 3]);
  const pick = (o) => pickStrike({ button: 1, signature: 'haymaker', ...o }); for (const button of [1, 2]) { for (let n = 0; n < STRING; n++) assert.equal(pick({ button, n }).strong, false); assert.ok(pick({ button, n: STRING }).strong, 'three taps earn a strong one'); const q = pick({ button, level: 2 }), r = pick({ button, level: 3 }); assert.ok(q.strong && !q.power && r.power && q.id !== r.id); assert.ok(damage(r.kind, { power: 6 }, { stamina: 6 }) > 1.6 * damage(q.kind, { power: 6 }, { stamina: 6 })); assert.equal(blockHit({ kind: r.kind, guard: 100, since: 1 }).result, 'break'); assert.equal(blockHit({ kind: q.kind, guard: 100, since: 1 }).result, 'block'); }
  assert.equal(pick({ level: 2, signature: 'doubleaxe' }).id, 'doubleaxe'); assert.equal(pick({ button: 2, level: 3, signature: 'spinkick' }).id, 'spinkick');
});
test('back plus a button is its own move', () => { const b = (o) => pickBack({ button: 1, rel: Math.PI, ...o })?.id; assert.equal(b({}), undefined, 'back and punch is an ordinary punch'); assert.equal(b({ chained: true }), 'uppercut'); assert.equal(b({ button: 2 }), 'sweep'); assert.equal(b({ rel: null }), undefined); assert.equal(b({ rel: 0 }), undefined); });
test('grappling runs dry and locks until the meter is half full', () => { const g = new Grip(); assert.ok(g.use(GRIP.lock)); assert.ok(g.use(GRIP.lock)); assert.ok(g.spent); assert.equal(g.use(GRIP.throw), false); assert.equal(g.add(GRIP.ready - 1), false); assert.equal(g.use(1), false); assert.equal(g.add(1), true); assert.ok(g.use(GRIP.lock)); });
test('throws hit the ropes square on, and only a held diagonal finds the buckles', () => {
  for (let a = -Math.PI; a <= Math.PI; a += .07) for (const [x, z] of [[0, 0], [2, -2], [-1.4, .6]]) { const q = aimWhip(x, z, a), k = q.a / (Math.PI / 2); assert.ok(Math.abs(k - Math.round(k)) < 1e-9 && !q.corner); const h = aimWhip(x, z, a, true), j = h.a / (Math.PI / 2); assert.ok(h.corner || Math.abs(j - Math.round(j)) < 1e-9); }
  const q = aimWhip(0, 0, Math.PI / 4, true); assert.deepEqual(q.corner, { cx: 1, cz: 1 }); assert.ok(Math.abs(q.a - Math.PI / 4) < 1e-6); assert.deepEqual(aimWhip(1, 1, -Math.PI * .75, true).corner, { cx: -1, cz: -1 }); assert.equal(aimWhip(0, 0, .3, true).corner, null, 'nearly straight is straight'); assert.equal(aimWhip(2.4, 2.4, Math.PI / 4, true).corner, null, 'no room to run');
});

test('mashing into a grapple does not count as a press', () => {
  assert.equal(deliberate(-READY / 2), false, 'nothing counts before the marker moves'); let last = -9, n = 0; for (let t = -READY; t < .85; t += .13) { if (deliberate(t, last)) n++; last = t; } assert.equal(n, 0, 'steady mashing never registers'); assert.ok(deliberate(.4, .4 - CALM - .01)); assert.ok(deliberate(.4));
});

test('punch and kick are different attacks at a run', () => {
  for (const signature of ['clothesline', 'shoulderblock', 'bigboot', 'dropkick']) { const a = pickRunStrike({ button: 1, signature }), b = pickRunStrike({ button: 2, signature }); assert.notEqual(a, b); assert.ok([a, b].includes(signature)); assert.ok(['clothesline', 'shoulderblock'].includes(a) && ['bigboot', 'dropkick'].includes(b)); }
});

test('only distance decides, whatever the move', () => { assert.equal(resolveLockup(press({ grade: 'heavy', x: .53 }), press({ grade: 'light', x: .55 })), 0); assert.equal(resolveLockup(press({ grade: 'finisher', x: .52 }), press({ grade: 'whip', x: .51 })), 1); });
test('being caught or hurt shrinks the zone, technique widens it', () => { assert.ok(zoneHalf('light', { hold: .62 }) < zoneHalf('light')); assert.ok(zoneHalf('light', { tech: 9 }) > zoneHalf('light')); });
test('the hold settles as soon as nobody can get closer', () => { const a = press({ grade: 'light', x: .45 }); assert.equal(settled(a, null, .5, .5), false); assert.equal(settled(a, null, .56, .5), true); assert.equal(settled(null, press({ grade: 'light', x: .1 }), .9, .5), false, 'a miss leaves the door open'); });

test('side-on camera: never turns more than a quarter, and swapping places needs no turn', () => {
  assert.ok(Math.abs(R.profileTurn(0, 2, 0)) < 1e-9); assert.ok(Math.abs(R.profileTurn(0, -2, 0)) < 1e-9);
  for (let a = -7; a < 7; a += .37) for (let b = 0; b < 6.3; b += .41) { const t = R.profileTurn(a, Math.cos(b), Math.sin(b)); assert.ok(Math.abs(t) <= Math.PI / 2 + 1e-9); const g = a + t; assert.ok(Math.abs(Math.sin(g) * Math.cos(b) + Math.cos(g) * Math.sin(b)) < 1e-9, 'camera looks square at the pair'); }
});
test('side-on camera: the stick follows the screen and throws stay square to the ropes', () => {
  const p = R.screenPad({ x: 1, z: 0, strike: 1 }, 0, 2, 0); assert.ok(Math.abs(p.x - 1) < 1e-9 && Math.abs(p.z) < 1e-9); assert.equal(p.strike, 1); assert.equal(p.sx, 1);
  const q = R.screenPad({ x: 0, z: -1 }, Math.PI / 2, 0, -2); assert.ok(Math.abs(q.x + 1) < 1e-9, 'up walks away from the camera');
  const r = R.screenPad({ x: 1, z: 0 }, .5, Math.cos(.3), -Math.sin(.3)); assert.ok(Math.abs(Math.atan2(r.x, r.z) - (Math.PI / 2 + .3)) < 1e-9, 'right heads straight for the opponent');
  for (let a = -4; a < 4; a += .23) { const s = R.screenPad({ x: 1, z: 0 }, a, Math.cos(a), -Math.sin(a)).aim / (Math.PI / 2); assert.ok(Math.abs(s - Math.round(s)) < 1e-9); }
});
test('trading blows: a fresh wrestler who is hit acts first, a dazed one is beaten to it', () => {
  for (const k of ['tap', 'strong', 'power']) { const T = R.TRADE[k]; assert.ok(T.rest - R.stunFor(k, 13) >= .14, k + ' leaves time to swing back'); assert.ok(R.stunFor(k, 95) > T.rest, k + ' beats a badly dazed wrestler'); assert.ok(T.stun < T.rest, k + ' can always be blocked next time'); }
  assert.ok(R.TRADE.power.rest > R.TRADE.strong.rest && R.TRADE.strong.rest > R.TRADE.tap.rest, 'bigger swings leave you open longer');
});
test('daze: several taps or a couple of big ones, then groggy, then down', () => {
  const need = (kind) => { let d = 0, n = 0; while (d < 100) { d += R.dazeFrom(kind); n++; } return n; }; assert.ok(need('jab') >= 6); assert.ok(need('heavyStrike') === 4); assert.equal(need('powerPunch'), 2);
  assert.equal(R.reaction({ kind: 'powerPunch', daze: 60 }), 'reel', 'nobody leaves their feet from a standing punch'); assert.equal(R.reaction({ kind: 'jab', daze: 101 }), 'groggy');
  assert.equal(R.reaction({ kind: 'jab', daze: 0, groggy: true, taken: 0 }), 'groggy'); assert.equal(R.reaction({ kind: 'jab', daze: 0, groggy: true, taken: 2 }), 'drop'); assert.equal(R.reaction({ kind: 'heavyStrike', daze: 0, groggy: true }), 'drop');
  assert.equal(R.reaction({ kind: 'sweep', daze: 10 }), 'reel'); assert.equal(R.reaction({ kind: 'sweep', daze: 60 }), 'drop'); assert.ok(R.dazeFrom('jab', { hp: 10 }) > R.dazeFrom('jab'));
});
test('the floor: nobody ends up inside the ring, the steps, the table or the crowd', () => {
  const L = R.STRIP, bad = (x, z) => (Math.abs(x) < L.in - 1e-9 && Math.abs(z) < L.in - 1e-9) || Math.max(Math.abs(x), Math.abs(z)) > L.out + 1e-9 || R.BLOCKS.some(([, a, b, c, d]) => x > a + 1e-9 && x < b - 1e-9 && z > c + 1e-9 && z < d - 1e-9);
  for (let x = -7; x <= 7; x += .23) for (let z = -7; z <= 7; z += .23) { const k = R.keepOut(x, z); assert.ok(!bad(k.x, k.z), `${x},${z}`); } assert.equal(R.keepOut(0, 3.5).hit, 'RING'); assert.equal(R.keepOut(6.4, 0).hit, 'BARRICADE'); assert.equal(R.keepOut(0, 4.8).hit, null);
});
test('the way round the ring gets there from anywhere', () => {
  for (let i = 0; i < 150; i++) { const at = () => { const a = Math.random() * 7, k = R.keepOut(Math.cos(a) * 5.2, Math.sin(a) * 5.2); return [k.x, k.z]; }, t = at(); let [x, z] = at(), n = 0; while (Math.hypot(x - t[0], z - t[1]) > .3 && n++ < 400) { const [a, b] = R.wayRound(x, z, ...t), d = Math.hypot(a - x, b - z) || 1, k = R.keepOut(x + (a - x) / d * .12, z + (b - z) / d * .12); x = k.x; z = k.z; } assert.ok(n < 400, `stuck at ${x},${z} on the way to ${t}`); }
});
test('the count: a slow start, then one a second to twenty', () => {
  const run = (out, r) => { const c = new R.RingCount(r); let t = 0, first = 0; for (;;) { const e = c.tick(1 / 60, out(t, c)); t += 1 / 60; if (e?.start) first = t; if (e?.out || t > 90) return { t, first, e, c }; } };
  const q = run(() => [true, false], () => .5); assert.ok(q.first > 5 && q.first < 8, 'he takes his time'); assert.ok(Math.abs(q.t - q.first - 19) < .1); assert.deepEqual(q.e.out, [true, false]);
  let n = 0; for (let i = 0; i < 2000; i++) { const c = new R.RingCount(); c.trips = 1; if (c.delay() > 3.5) n++; } assert.ok(n > 1600 && n < 1850, 'usually slow, not always');
  assert.deepEqual(run((t) => [true, t > 15], () => .5).e.out, [true, false], 'leaving late never costs you their seconds'); assert.deepEqual(run(() => [true, true], () => .5).e.out, [true, true]);
  const back = run((t, c) => [c.top < 10 && t < 40, false], () => .5); assert.ok(!back.e, 'getting back in stops it'); assert.equal(back.c.top, 0);
});
test('the count waits for a move to finish before the last number', () => { const c = new R.RingCount(() => 0); for (let i = 0; i < 3000; i++) assert.ok(!c.tick(1 / 60, [true, true], true)?.out); assert.equal(c.top, 19); let e; for (let i = 0; i < 90 && !e?.out; i++) e = c.tick(1 / 60, [true, false]) ?? e; assert.deepEqual(e.out, [true, false]); });
test('whips next to the ropes go over them, unless steered back into the ring', () => {
  const E = Math.PI / 2, o = (fx, fz, ox, oz, a, held) => R.overSide({ x: fx, z: fz }, { x: ox, z: oz }, a, held);
  assert.deepEqual(o(2.6, 0, 1.6, 0, E, true), [1, 0], 'back to the ropes'); assert.deepEqual(o(1.6, 0, 2.5, 0, E, true), [1, 0], 'they are on the ropes'); assert.deepEqual(o(2.5, .5, 2.5, -.5, 0, true), [1, 0], 'side by side along the ropes');
  assert.equal(o(1.6, 0, 2.5, 0, -E, true), null, 'held back into the ring'); assert.deepEqual(o(1.6, 0, 2.5, 0, -E, false), [1, 0]); for (const a of [0, E, -E, 3]) for (const h of [true, false]) assert.equal(o(-.5, 0, .5, 0, a, h), null, 'mid-ring is an ordinary whip');
});

test('broken and carried-off furniture stops blocking the way, and comes back for the next match', () => {
  assert.equal(R.BLOCKS.length, 3); assert.equal(R.keepOut(-5.9, .6).hit, 'ANNOUNCE TABLE'); assert.equal(R.keepOut(-3, 4).hit, 'STEEL STEPS');
  R.setBlocks(false, [false, true]); assert.notEqual(R.keepOut(-5.9, .6).hit, 'ANNOUNCE TABLE'); assert.notEqual(R.keepOut(-3, 4.3).hit, 'STEEL STEPS'); assert.equal(R.keepOut(3, -4).hit, 'STEEL STEPS');
  const [x, z] = R.wayRound(-5, 4.5, 5, 4.5); assert.ok(Number.isFinite(x) && Number.isFinite(z));
  R.setBlocks(); assert.equal(R.BLOCKS.length, 3); assert.equal(R.keepOut(-5.9, .6).hit, 'ANNOUNCE TABLE');
});

test('the more hurt, the longer on the mat, and only switching buttons gets you up faster', () => {
  const a = R.downTime(100), b = R.downTime(50), c = R.downTime(5); assert.ok(a < 1 && b > a * 2 && c > b * 1.7, [a, b, c].join());
  const d = { dur: 4 }; assert.equal(R.pushUp(d, ['strike']), 'ok'); d.gap = 0; assert.equal(R.pushUp(d, ['strike']), 'same'); assert.equal(d.push, R.PUSH); assert.equal(R.pushUp(d, ['strike', 'kick']), 'ok'); assert.equal(R.pushUp(d, ['grapple']), null, 'too close together'); assert.equal(d.push, R.PUSH * 2); assert.equal(R.pushUp(d, []), null);
  assert.ok(R.upness(1, d) > 1 / 4); assert.equal(R.upness(9, d), 1);
});
test('top rope: the small and quick make it on a slammed opponent a quarter hurt, the huge only on one who is nearly done', () => {
  const need = (lb, sp, walk) => R.climbTime(lb, sp) + R.POSE + walk, mat = (hp) => (R.downTime(hp) + R.slamTime('heavy', hp)) / (1 + R.cpuPushes(.5, 0) * R.PUSH); // on the mat against an average computer wrestler with no momentum
  assert.ok(mat(75) > need(196, 10, .5), 'cometa'); assert.ok(mat(90) < need(196, 10, .5), 'not on a fresh one'); for (const [lb, sp] of [[468, 4], [447, 4]]) { assert.ok(mat(35) < need(lb, sp, .6)); assert.ok(mat(15) > need(lb, sp, .6)); }
  const hit = (lb, power) => R.damage('dive', { power }, { stamina: 7 }, 1, R.splashScale(lb, power)); assert.ok(Math.abs(hit(468, 10) / hit(196, 5) - 468 / 196) < 1e-9, 'damage goes by weight');
});
test('a computer wrestler with momentum fights to their feet faster', () => { let p = 0; for (const m of [0, 25, 50, 75, 100]) { const r = R.cpuPushes(.5, m); assert.ok(r > p); p = r; } assert.ok(R.cpuPushes(.5, 100) > 3 * R.cpuPushes(.5, 0));  const q = new Momentum(); q.v = 80; q.taken(14); assert.ok(q.v < 40 && q.heart === 80, 'a big hit does not take the fight out at once'); for (let i = 0; i < 300; i++) q.tick(.1); assert.ok(q.heart < 10); });
