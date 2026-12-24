// Picks what the booth says and when. Bigger moments talk over smaller ones.
import { SCRIPT } from '../data/commentary.js';
export class Commentary {
  constructor(app) { this.app = app; this.until = 0; this.p = 0; this.t = 0; this.last = {}; this.quiet = 0; }
  reset() { this.until = this.p = 0; this.q = null; this.app.audio.hush(); this.app.hud.uncaption(); }
  /** p: priority 1-9. Returns seconds the line will take, or 0 when dropped. */
  say(tag, p = 5, { chance = 1, i = -1, gap = .15, force = false } = {}) {
    const L = SCRIPT[tag]; if (!L || this.mute) return 0; if (!force && Math.random() > chance) return 0; if (this.t < this.until + gap && !force && p <= this.p) return 0;
    let n = i; if (n < 0) { do n = (Math.random() * L.length) | 0; while (L.length > 1 && n === this.last[tag]); } this.last[tag] = n; const [who, text] = L[n], key = `${tag}_${n}`, A = this.app.audio; A.hush(); const len = A.len(key) || 1.1 + text.length * .055; A.say(key, { v: who === 'mouth' ? .95 : 1 });
    if (who !== 'ref') this.app.hud.caption(who, text, len + .35); this.until = this.t + len; this.p = p; return len;
  }
  then(tag, p, delay = .2, o) { this.q = { tag, p, at: this.t + delay, o }; }
  update(dt) { this.t += dt; if (this.q && this.t >= this.q.at) { const q = this.q; this.q = null; this.say(q.tag, q.p, q.o); } if (this.t > this.until) this.p = 0; }
}
