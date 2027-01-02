// The numbers behind the match. Pure functions and small classes, no rendering,
// so balance can be unit-tested (see tests/).
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ momentum
// Deal damage without taking any and it snowballs. Get hit and most of it is gone.
export const TIERS = [
  { at: 0, name: '', speed: 1, damage: 1, zone: 1, edge: 0 },
  { at: 25, name: 'WARMED UP', speed: 1.05, damage: 1.07, zone: 1.10, edge: 3 },
  { at: 50, name: 'ROLLING', speed: 1.10, damage: 1.15, zone: 1.22, edge: 6 },
  { at: 75, name: 'ON FIRE', speed: 1.15, damage: 1.25, zone: 1.36, edge: 10 },
  { at: 100, name: 'SUPA MODE', speed: 1.22, damage: 1.38, zone: 1.55, edge: 16 },
];
export const SUPA_TIME = 13;
export class Momentum {
  constructor(hype = 5) { this.v = 0; this.streak = 0; this.idle = 0; this.supa = 0; this.hype = hype; this.best = 0; this.carry = 0; }
  /** What gets them off the mat: momentum now, or what they had just before they were hit, fading over some seconds. */
  get heart() { return this.supa > 0 ? 100 : Math.max(this.v, this.carry); }
  get tier() { if (this.supa > 0) return 4; let t = 0; for (let i = 1; i < 4; i++) if (this.v >= TIERS[i].at) t = i; return t; }
  get boost() { return TIERS[this.tier]; }
  /** Returns true at the moment SUPA MODE ignites. */
  add(n) { if (this.supa > 0) return false; this.v = clamp(this.v + n, 0, 100); if (this.v >= 100) { this.supa = SUPA_TIME; return true; } return false; }
  dealt(dmg) {
    this.idle = 0; this.streak += dmg; this.best = Math.max(this.best, this.streak);
    const snowball = 1 + Math.min(this.streak, 60) / 60 * 0.9;
    return this.add(dmg * 1.12 * snowball * (0.85 + this.hype * 0.03));
  }
  taken(dmg) {
    const lost = this.streak; this.carry = this.heart; this.streak = 0;
    if (this.supa > 0) { if (dmg >= 6) this.supa = Math.max(0, this.supa - dmg * 0.55); if (this.supa <= 0) this.v = 35; return lost; }
    this.v *= 1 - clamp(dmg / 16, 0.12, 0.72); return lost;
  }
  spend() { this.supa = 0; this.v = 20; }
  /** Boosts are temporary: they drain unless you keep up the pressure. Returns true when SUPA MODE runs out. */
  tick(dt) {
    this.idle += dt; this.carry = Math.max(0, this.carry - dt * 5);
    if (this.supa > 0) { this.supa -= dt; if (this.supa <= 0) { this.supa = 0; this.v = 45; this.idle = 0; return true; } return false; }
    if (this.idle > 4.5) this.v = Math.max(0, this.v - dt * 5.5); return false;
  }
}

// ------------------------------------------------------------------ the timing meter
// One marker crosses the bar once, fast. Each button is a move of rising difficulty with a
// shrinking zone around the same sweet spot. The closest press performs the move.
export const GRADES = {
  whip: { half: 0.190, label: 'WHIP' },
  light: { half: 0.150, label: 'QUICK' },
  heavy: { half: 0.090, label: 'POWER' },
  finisher: { half: 0.056, label: 'FINISHER' },
};
export const SWEEPS = [0.85];
export const READY = 0.75; // slow-motion beat before the marker moves, when presses are ignored
export const CALM = 0.2; // a press this soon after another is leftover mashing, not a timed one
/** Is this a deliberate press? `last` is when the same player last pressed anything. */
export function deliberate(now, last = -9) { return now >= 0 && now - last >= CALM; }
/** Everything but timing works through the size of the zone: momentum and skill widen it, fatigue and being caught or hurt (`hold` below 1) shrink it. */
export const HURT = 0.62, CAUGHT = 0.8;
export function zoneHalf(grade, { zone = 1, tired = 0, stat = 5, tech = 5, hold = 1 } = {}) { return GRADES[grade].half * zone * hold * (1 - 0.18 * tired) * (0.94 + stat * 0.012) * (1 + (tech - 5) * 0.02); }
/** Marker position 0..1 at time t, plus which pass it is on (-1 once the meter has expired). */
export function marker(t) { let i = 0; for (; i < SWEEPS.length; i++) { if (t < SWEEPS[i]) break; t -= SWEEPS[i]; } if (i >= SWEEPS.length) return { x: 1, pass: -1, left: 0 }; const u = t / SWEEPS[i]; return { x: i % 2 ? 1 - u : u, pass: i, left: SWEEPS[i] - t }; }
export function scorePress({ grade, x, center, half }) { const dist = Math.abs(x - center); return { grade, dist, hit: dist <= half, timing: Math.round(100 * clamp(1 - dist / 0.22)), perfect: dist <= half && dist < 0.018 }; }
/** In SUPA MODE a slam or hold that lands in the gold becomes the finisher, whichever button it was. `gold` is the finisher's half-width, or nothing outside SUPA MODE. */
export const upgrade = (grade, x, center, gold) => (gold && (grade === 'light' || grade === 'heavy') && Math.abs(x - center) <= gold ? 'finisher' : grade);
/** a, b are scorePress results or null (never pressed). Closest press inside its own zone wins. Returns 0, 1 or -1 for a stalemate. */
export function resolveLockup(a, b) { if (!a?.hit && !b?.hit) return -1; if (!a?.hit || !b?.hit) return a?.hit ? 0 : 1; return a.dist <= b.dist ? 0 : 1; }
/** Once the marker is further past the centre than the best press so far, nobody can beat it. */
export function settled(a, b, x, center) { if (a && b) return true; const p = a || b; return !!p?.hit && x - center >= p.dist; }

// ------------------------------------------------------------------ defence
// Blocks beat strikes, grabs beat blocks, strikes beat grabs. A block raised at the last instant is a parry.
export const PARRY = 0.17, GUARD_COST = { jab: 10, kick: 13, gutkick: 26, sweep: 26, uppercut: 32, heavyStrike: 34, running: 48, powerPunch: 100, powerKick: 100 }, CHIP = 0.16;
/** One strike landing on a raised guard. `since` is how long ago the guard went up, `guard` what is left of it (0-100). */
export function blockHit({ kind, guard, since }) {
  if (since < PARRY) return { result: 'parry', guard: Math.min(100, guard + 15), chip: 0 };
  const g = guard - (GUARD_COST[kind] ?? 20); return g <= 0 ? { result: 'break', guard: 60, chip: CHIP } : { result: 'block', guard: g, chip: CHIP };
}
// ------------------------------------------------------------------ trading blows
// A fresh wrestler who takes a hit recovers before whoever threw it: hit back, or block and wait for the next one. The more dazed they are the slower they answer, until the attacker beats them to it.
export const TRADE = {
  tap: { stun: .17, rest: .36 }, strong: { stun: .30, rest: .52 }, power: { stun: .50, rest: .72 }, // how long the one hit is stuck, and how long until the attacker can throw another
  slow: .26, // added to the time stuck, at a full daze meter
  drag: .25, // and how much slower their own strikes come out
  free: .20, // rest between blows on someone who cannot answer
  guard: .03, // the attacker gets their guard up this much before they can swing again
  reply: .95, // a hit back inside this long is an answer
};
/** How long a hit keeps someone from hitting back, given how dazed it leaves them. */
export const stunFor = (size, daze) => TRADE[size].stun + TRADE.slow * clamp(daze / 100) ** 1.6;
/** What each clean hit adds to the daze meter. At 100 they are out on their feet. */
export const DAZE = { jab: 13, kick: 15, heavyStrike: 28, uppercut: 36, gutkick: 36, sweep: 16, powerPunch: 56, powerKick: 50, running: 40 };
export const DAZE_HOLD = 1.6, DAZE_FADE = 9, DAZE_ANSWER = 7, TRIP = 45; // seconds before it fades, how fast, how much landing one of your own clears, and how dazed they must be for a sweep to work
export function dazeFrom(kind, { boost = 1, hp = 100, scale = 1 } = {}) { return (DAZE[kind] ?? 15) * scale * (.5 + boost * .5) * (1.35 - .35 * clamp(hp / 100)); }
/** What a clean blow does to someone standing: 'reel' leaves them on their feet and next to act, 'groggy' leaves them open, 'drop' puts them on the mat. */
export function reaction({ kind, daze, groggy = false, taken = 0 }) {
  const weak = kind === 'jab' || kind === 'kick'; if (groggy) return weak && taken < 2 ? 'groggy' : 'drop';
  if (kind === 'sweep' && daze >= TRIP) return 'drop'; return daze >= 100 ? 'groggy' : 'reel';
}
/** A strong strike follows the stick. `rel` is the held direction measured from the opponent, null when centred. */
export function comboEnder(rel) { if (rel == null) return 'big'; const a = Math.abs(rel); return a > 2.2 ? 'sweep' : a > .8 ? 'gutkick' : 'big'; }
const PUNCHES = ['jabR', 'jabL', 'hookR'], KICKS = ['kickR', 'kickL', 'kickR'], BIG_KICKS = ['superkick', 'spinkick'];
export const STRING = 3; // quick hits before the big one
/** A strike is as big as its press was long: 1 a tap, 2 a long press, 3 a full hold and release. */
export const LONG = 0.17, FULL = 0.55, HOLD_MAX = 1.8;
export const pressLevel = (t) => (t >= FULL ? 3 : t >= LONG ? 2 : 1);
/** Back plus a strike can be a move of its own, thrown at once: a leg sweep, or an uppercut mid-combo. */
export function pickBack({ button, rel, chained = false }) {
  if (comboEnder(rel) !== 'sweep') return null; return button === 2 ? { id: 'sweep', kind: 'sweep', strong: true } : chained ? { id: 'uppercut', kind: 'uppercut', strong: true } : null;
}
/** Which strike comes out on release. `button` is 1 for punch and 2 for kick, `n` how many hits the combo already has, `rel` the held direction from the opponent. Three taps in a row earn a strong one for free. */
export function pickStrike({ button, level = 1, n = 0, rel = null, signature }) {
  const kick = button === 2, own = BIG_KICKS.includes(signature);
  if (level === 3) return kick ? { id: own ? signature : 'superkick', kind: 'powerKick', strong: true, power: true } : { id: 'uppercut', kind: 'powerPunch', strong: true, power: true };
  if (level === 1 && n < STRING) return { id: (kick ? KICKS : PUNCHES)[n], kind: kick ? 'kick' : 'jab', strong: false };
  if (kick && comboEnder(rel) === 'gutkick') return { id: 'gutkick', kind: 'gutkick', strong: true };
  return { id: kick ? 'roundhouse' : own ? 'haymaker' : signature, kind: 'heavyStrike', strong: true };
}
// ------------------------------------------------------------------ the grapple meter
// Every grab costs grip. Run dry and there is no grappling until it is half full again. Landing strikes brings it back faster.
export const GRIP = { lock: 50, throw: 25, regen: 4.5, ready: 50, tap: 2, strong: 6 };
export class Grip {
  constructor() { this.v = 100; this.spent = false; }
  /** Pay for a grab. False when there is nothing left to grab with. */
  use(cost) { if (this.spent) return false; this.v = Math.max(0, this.v - cost); if (this.v < 1) { this.v = 0; this.spent = true; } return true; }
  /** Returns true at the moment grappling comes back. */
  add(n) { this.v = Math.min(100, this.v + n); if (this.spent && this.v >= GRIP.ready) { this.spent = false; return true; } return false; }
}

const RUN_PUNCH = ['clothesline', 'shoulderblock'];
/** Punch and kick are different attacks at a run. Everyone keeps their own signature on the button it belongs to. */
export function pickRunStrike({ button, signature, big }) { const kick = button === 2; return RUN_PUNCH.includes(signature) !== kick ? signature : kick ? (big ? 'bigboot' : 'dropkick') : 'clothesline'; }
const TAU = Math.PI * 2, halfTurn = (a) => a - TAU * Math.round(a / TAU);
/** Side-on camera: the turn that puts a pair in profile. Either side of them will do, so it never needs more than a quarter turn, even when they swap places. */
export const profileTurn = (ang, dx, dz) => { const d = halfTurn(Math.atan2(-dz, dx) - ang); return Math.abs(d) > Math.PI / 2 ? d - Math.sign(d) * Math.PI : d; };
/** A stick direction as seen on screen, turned into the ring for a camera standing at `ang`. Left and right lock on to the line through both wrestlers.
 *  `aim` is where a rope throw goes: straight on the stick stays straight in the ring, a diagonal finds a corner. */
export function screenPad(p, ang, dx, dz) {
  const x = p.x, z = p.z, m = Math.hypot(x, z); if (m < .01) return p; let a = Math.atan2(x, z) + ang; const line = Math.atan2(dx, dz);
  if (Math.abs(z) < .3 * m) for (const l of [line, line + Math.PI]) if (Math.abs(halfTurn(l - a)) < .7) { a = l; break; }
  const q = Math.PI / 2, diag = Math.min(Math.abs(x), Math.abs(z)) > .38 * m, aim = halfTurn(diag ? (Math.floor(a / q) + .5) * q : Math.round(a / q) * q);
  return { ...p, x: Math.sin(a) * m, z: Math.cos(a) * m, sx: x, sz: z, aim };
}
/** Where a throw from (x, z) ends up. Ropes are always hit square on: the heading snaps to straight up, down, left or right.
    Only a diagonal the thrower is `held`ing goes for the buckles, when that corner is close enough to its line. */
export function aimWhip(x, z, a, held = false, edge = 2.6, pull = 1.25) {
  const Q = Math.PI / 2, near = Math.round(a / Q) * Q, s = Math.sin(a), c = Math.cos(a);
  if (held && Math.abs(a - near) > Math.PI / 8) {
    const t = Math.min((Math.sign(s) * edge - x) / s, (Math.sign(c) * edge - z) / c), cx = Math.sign(s), cz = Math.sign(c);
    if (t >= 1.3 && Math.hypot(x + s * t - cx * edge, z + c * t - cz * edge) <= pull) return { a: Math.atan2(cx * edge - x, cz * edge - z), corner: { cx, cz } };
  }
  return { a: near, corner: null };
}

// ------------------------------------------------------------------ damage and pins
export const DMG = { jab: 1.9, kick: 2.2, uppercut: 4.6, heavyStrike: 4.8, powerPunch: 8, powerKick: 8.4, sweep: 3, gutkick: 3.4, corner: 3.4, stomp: 1.5, ground: 4.4, running: 5.4, dive: 12, light: 5.6, heavy: 10.4, finisher: 25, backdrop: 8, counter: 6, crash: 6, table: 11, steel: 13 };
export function damage(kind, att, def, boost = 1, scale = 1) { return DMG[kind] * scale * (0.82 + att.power * 0.035) * (1.14 - def.stamina * 0.024) * boost; }
/** Knocked down: seconds on the mat with no help, longer the more hurt they are. */
export function downTime(hp, extra = 0) { const hurt = 1 - clamp(hp / 100); return Math.max(.5, .9 + hurt * 1.7 + hurt * hurt * 2 + extra); }
/** Extra seconds on the mat after being slammed rather than knocked over, in full once they are a quarter hurt. */
export const SLAMMED = { light: 1.2, heavy: 2.6, finisher: 3.2 };
export function slamTime(grade, hp) { return (SLAMMED[grade] || 0) * clamp(.3 + (1 - hp / 100) * 2.8); }
/** The top rope. Seconds to climb it: weight above all, quickness a little. Then POSE seconds playing to the crowd before they can leap. */
export const POSE = 2;
export const heft = (lb) => clamp((lb - 190) / 280);
export function climbTime(lb, speed) { return .6 + heft(lb) * 1.6 + (10 - speed) * .06; }
/** A leap off the top hurts in proportion to what lands on you (pounds), and nothing else about the one leaping but momentum. */
export function splashScale(lb, power) { return lb / 250 / (.82 + power * .035); }
/** How often a computer wrestler who is on their feet sees a leap off the top coming and gets out of the way. */
export const splashDodge = (level) => clamp(.35 + level * .65, 0, .95);
/** Getting up: what a press is worth in seconds, and how close together (seconds) two presses can count. */
export const PUSH = .2, PUSH_GAP = .065;
/** A wrestler on the mat (d is their down state) presses these buttons. Only a different button from the last one counts. */
export function pushUp(d, keys) { const k = keys.find((x) => x !== d.key); if (!k) return keys.length ? 'same' : null; if (d.gap > 0) return null; d.key = k; d.gap = PUSH_GAP; d.push = (d.push || 0) + PUSH; return 'ok'; }
/** How full the get-up meter is, 0 to 1. It fills by itself, faster with good presses. */
export const upness = (t, d) => clamp((t + (d.push || 0)) / Math.max(.01, d.dur));
/** Good presses a second from a computer wrestler: skill helps a little, momentum (0 to 100, or SUPA MODE) a lot. */
export function cpuPushes(level, mom) { return .2 + level * .6 + clamp(mom / 100) * 8; }
/** The same grapple move again and again: full damage twice, then less each time in a row. */
export const WORN = [1, 1, .75, .55, .4, .3];
export class Repeats {
  constructor() { this.id = null; this.n = 0; }
  /** What a move would be worth now, as a share of full damage. */
  worth(id) { return id === this.id ? WORN[Math.min(this.n, WORN.length - 1)] : 1; }
  /** Count a move as used, and say what it was worth. */
  use(id) { const w = this.worth(id); if (id === this.id) this.n++; else { this.id = id; this.n = 1; } return w; }
}
/** Long matches wear both wrestlers down, so nothing drags. */
export const fatigue = (clock) => 1 + clamp((clock - 75) / 110) * 0.8;
export const COUNT_TIME = 1.0;
/** Half-width of the kick-out zone. Healthy wrestlers pop out; after a finisher it is a sliver. */
export function kickoutHalf({ hp, count, after = 'none', edge = 0, falls = 0 }) {
  const big = after === 'finisher' ? 0.36 : after === 'heavy' || after === 'dive' ? 0.74 : 1;
  return clamp((0.060 + 0.35 * Math.pow(clamp(hp / 100), 0.85) + edge * 0.0015) * big * (1 - count * 0.06) * Math.pow(0.93, falls), 0.016, 0.42);
}
export const gauss = (r = Math.random) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.28318 * r());
/** TV-style star rating from how good the match was. */
export function starRating({ time, moves, nearFalls, leadChanges, finishers, reversals }) { const s = 1 + Math.min(1, moves / 16) + Math.min(1, nearFalls * 0.34) + Math.min(0.8, leadChanges * 0.16) + Math.min(0.6, finishers * 0.4) + Math.min(0.4, reversals * 0.12) + (time > 60 && time < 420 ? 0.3 : 0); return Math.round(clamp(s, 0.5, 5) * 4) / 4; }

// ------------------------------------------------------------------ outside the ring
// The ring is a square island. Around it runs a strip of floor with a barricade on the far side.
export const FLOOR = -1.12, STRIP = { in: 3.80, out: 6.0, mid: 4.85 };
/** Things standing on the floor, as boxes that already include room for a body: [name, x0, x1, z0, z1]. */
const STEPS = [['STEEL STEPS', -3.75, -2.25, 3.4, 4.72], ['STEEL STEPS', 2.25, 3.75, -4.72, -3.4]], TABLE = ['ANNOUNCE TABLE', -7, -5.2, -.85, 2.05];
export const BLOCKS = [...STEPS, TABLE];
/** Furniture gets broken and carried off: say what is still in its place. */
export function setBlocks(table = true, steps = [true, true]) { BLOCKS.splice(0, BLOCKS.length, ...STEPS.filter((_, i) => steps[i]), ...(table ? [TABLE] : [])); LINK = links(); }
/** Keep a point on the floor strip. `hit` names whatever it ran into, or is null. */
export function keepOut(x, z) {
  let hit = null; const L = STRIP.out; if (Math.abs(x) > L) { x = Math.sign(x) * L; hit = 'BARRICADE'; } if (Math.abs(z) > L) { z = Math.sign(z) * L; hit = 'BARRICADE'; }
  if (Math.abs(x) < STRIP.in && Math.abs(z) < STRIP.in) { hit = 'RING'; if (Math.abs(x) > Math.abs(z)) x = (Math.sign(x) || 1) * STRIP.in; else z = (Math.sign(z) || 1) * STRIP.in; }
  for (const [n, x0, x1, z0, z1] of BLOCKS) if (x > x0 && x < x1 && z > z0 && z < z1) { hit ||= n; const o = [[x - x0, x0, z], [x1 - x, x1, z], [z - z0, x, z0], [z1 - z, x, z1]].filter(([, a, b]) => Math.max(Math.abs(a), Math.abs(b)) >= STRIP.in && Math.max(Math.abs(a), Math.abs(b)) <= L).sort((a, b) => a[0] - b[0])[0]; if (o) [, x, z] = o; }
  return { x, z, hit };
}
/** Which side of the ring a point is on, as a unit vector pointing away from the ring. */
export const sideOf = (x, z) => (Math.abs(x) > Math.abs(z) ? [Math.sign(x) || 1, 0] : [0, Math.sign(z) || 1]);
/** Can someone walk straight from a to b? `room` asks for that much space beside the way, except close to b itself. */
const clearWay = (ax, az, bx, bz, room = 0) => {
  const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .1); for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, r = Math.min(room, Math.max(0, L * (1 - i / n) - .2) * .7), q = STRIP.in + r - 1e-6; if (Math.abs(x) < q && Math.abs(z) < q) return false; for (const [, x0, x1, z0, z1] of BLOCKS) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return false; } return true;
};
const WAY = [[5.1, 5.1], [5.1, -5.1], [-5.1, -5.1], [-5.1, 5.1], [-3, 5.5], [3, -5.5], [-4.5, .6], [-1.7, 5.2], [1.7, -5.2]], links = () => WAY.map((a) => WAY.map((b) => (a !== b && clearWay(...a, ...b, .1) ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 1e9)));
let LINK = links();
/** The next point to walk to on the way round the ring. Straight there unless something is in between. */
export function wayRound(x, z, tx, tz) {
  if (clearWay(x, z, tx, tz)) return [tx, tz]; const N = WAY.length, next = WAY.map(() => -1), d = WAY.map(([a, b]) => (clearWay(a, b, tx, tz, .16) ? Math.hypot(a - tx, b - tz) : 1e9));
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (LINK[i][j] + d[j] < d[i] - 1e-9) { d[i] = LINK[i][j] + d[j]; next[i] = j; }
  let b = -1, bc = 1e9; WAY.forEach(([a, c], i) => { const q = Math.hypot(a - x, c - z); if (q + d[i] < bc && (q < .15 || clearWay(x, z, a, c))) { bc = q + d[i]; b = i; } }); if (b < 0) return [tx, tz];
  return Math.hypot(WAY[b][0] - x, WAY[b][1] - z) > .15 ? WAY[b] : next[b] < 0 ? [tx, tz] : WAY[next[b]]; // as good as there: head for the one after
}
/** There is no give in the arena floor: anything that lands a body on it does this many times the damage. */
export const HARD = 2;
/** Does a throw go over the ropes? Yes if either of them is up against a side, unless the thrower is holding a direction back into the ring. Returns that side, or null.
 *  `a` is where the throw is heading, `held` whether the thrower is steering it. */
export function overSide(f, o, a, held) {
  const s = Math.sin(a), c = Math.cos(a); let best = null, bs = -9; for (const n of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const go = 2.66 - (o.x * n[0] + o.z * n[1]), near = Math.min(go, 2.66 - (f.x * n[0] + f.z * n[1])), dot = s * n[0] + c * n[1]; if (near < (dot > .7 ? 1 : .7) && go < 2.4 && (!held || dot > -.4) && dot - near > bs) { bs = dot - near; best = n; } } return best;
}
export const COUNT_OUT = 20;
/** The referee's count. Each wrestler has a tally of their own, so leaving late never costs you someone else's seconds.
 *  He is usually in no hurry to start, but he gets less patient every time somebody goes out. */
export class RingCount {
  constructor(r = Math.random) { this.r = r; this.n = [0, 0]; this.was = [false, false]; this.trips = 0; this.t = 0; this.wait = 0; this.on = false; this.away = 0; }
  delay() { const quick = this.r() < .15, s = quick ? 1.5 + this.r() * 1.5 : 4 + this.r() * 5; return Math.max(1.5, s * .88 ** (this.trips - 1)); }
  get top() { return Math.max(...this.n); }
  /** `hold` stops him finishing the count while a move is under way. Returns null or { start }, { n }, { back, n } or { out: [bool, bool] }. */
  tick(dt, out, hold = false) {
    let ev = null; if (!this.was[0] && !this.was[1] && (out[0] || out[1])) { this.trips++; this.t = 0; this.on = false; this.away = 0; this.wait = this.delay(); }
    for (const i of [0, 1]) { if (this.was[i] && !out[i]) { if (this.n[i]) ev = { back: i, n: this.n[i] }; this.n[i] = 0; } this.was[i] = out[i]; }
    if (!out[0] && !out[1]) { this.on = false; return ev; } this.away += dt; if (ev) return ev; this.t += dt;
    if (!this.on) { if (this.t < this.wait) return null; this.on = true; this.t = 1; } if (this.t < 1) return null; if (hold && this.top >= COUNT_OUT - 1) { this.t = 1; return null; } this.t -= 1; for (const i of [0, 1]) if (out[i]) this.n[i]++;
    return this.top >= COUNT_OUT ? { out: this.n.map((n) => n >= COUNT_OUT), n: this.top } : { n: this.top, start: this.top === 1 };
  }
}
