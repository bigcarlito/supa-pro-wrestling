// A character from the builder, ready to wrestle: the same handles as a Wrestler, with moods on top.
import { Character, loadCharacters, clean } from './character.js';
import { GEAR } from './gear.js';
import { clamp } from './mesh.js';

export { loadCharacters };
/** What the clips ask for by number. */
const FACES = ['tough', 'effort', 'pain', 'rage'];
/** Gear that comes off when the bell rings. */
const ENTRANCE = new Set(['boa', 'shades', 'belt']);
const spare = new Map(); // finished wrestlers waiting for their next match: making one takes a moment

export class Built extends Character {
  constructor(def, o) {
    super({ ...def.built, gear: (def.built.gear || []).filter((k) => !ENTRANCE.has(k)) }, o); this.attire = (def.built.gear || []).filter((k) => k !== 'belt' && ENTRANCE.has(k)); this.hands = { L: { cur: 'open' }, R: { cur: 'open' } }; this.mood = null; this.worn2 = {};
    // how far the belly stands out, for lying on it, lying across it, and keeping a polite distance
    const P = this.made.pos, R = this.human.rest; let z = 0; for (let v = 0; v < this.human.n; v++) if (R[v * 3 + 1] > 8.8 && R[v * 3 + 1] < 10.8 && Math.abs(R[v * 3]) < 1) z = Math.max(z, P[v * 3 + 2]); this.front = z;
    def.look = { ...def.look, shoulder: this.made.shoulder, belly: Math.max(0, z - .16) * .8 }; def.scale = this.scale; this.def = def;
  }
  /** Put gear on or off without rebuilding it each time. */
  show(k, on) {
    if (on && !this.worn[k]) { this.wear(k, true); this.worn2[k] = true; } if (!this.worn[k] || this.worn2[k] === on) return; this.worn2[k] = on;
    for (const p of this.worn[k]) for (const q of p.objects) for (const x of [q, q.userData.line]) if (x) x.visible = on;
  }
  setAttire(on) { for (const k of this.attire) if (GEAR[k]) this.show(k, on); }
  setBelt(on) { this.show('belt', !!on); }
  setHand(n, k) { this.hands[n].cur = k; super.setHand(n, k); }
  /** A number from a clip, or the name of an expression. A mood, while there is one, wins over the clip. */
  setFace(i) { this.asked = typeof i === 'string' ? i : FACES[i] || 'tough'; this.pull(); }
  setMood(m) { this.mood = m; this.pull(); }
  pull() { const e = this.mood || this.asked; if (e === this.showing) return; this.showing = e; this.express(e); }
  /** Mouth movement for interviews; open runs from 0 to 1. */
  talk(open) { this.showing = null; this.express({ jaw: .08 + .42 * open, smile: .35, lipUp: .35 * open, lipDown: .3 * open, wide: .25 * (1 - open), browUp: .5 * open, browDown: .35, slit: .15 }); }
  /** Back to the locker room, until the next match. */
  dispose() { super.dispose(); this.mood = null; this.setAttire(false); this.setBelt(false); this.setGlow(null, 0); this.setFlash(0); this.root.visible = true; const l = spare.get(this.def.id) || []; if (!l.includes(this)) l.push(this); spare.set(this.def.id, l); }
}
export const build = (def) => spare.get(def.id)?.pop() || new Built(def);

/** How someone in a match feels about it, or null to go with the clip. */
export function moodOf(f, m) {
  if (f.st === 'win') return 'glee'; if (f.st === 'ko') return 'out'; const M = m.move;
  if (M && M.v === f) return M.hits > 0 ? 'pain' : M.t > .25 ? 'shock' : null;
  if (f.st === 'air') return 'shock'; if (f.st === 'hit' || f.st === 'fall') return 'pain'; if (f.st === 'groggy') return 'out';
  if (f.st === 'down') return f.sinceHit < .9 ? 'pain' : clamp(f.hp / 100) < .45 ? 'out' : 'pain'; if (f.st === 'taunt') return 'glee'; return null;
}
