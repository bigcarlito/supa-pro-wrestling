// Keeps the last few seconds of every bone on tape for slow-motion replays.
import * as THREE from 'three';
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), RATE = 1 / 40, KEEP = 11;
export class Tape {
  constructor() { this.fr = []; this.ev = []; this.t = 0; this.acc = 0; this.clip = null; }
  who(m) { return [m.f[0].w, m.f[1].w, m.ref.w]; }
  record(dt, m) {
    this.t += dt; this.acc += dt; if (this.acc < RATE) return; this.acc %= RATE; const d = this.who(m).map((w) => { const a = new Float32Array(7 + w.bones.length * 4 + 3); w.root.position.toArray(a, 0); w.root.quaternion.toArray(a, 3); w.bones[0].position.toArray(a, 7); w.bones.forEach((b, i) => b.quaternion.toArray(a, 10 + i * 4)); return { a, face: w.showing ?? w.face, L: w.hands.L.cur, R: w.hands.R.cur }; }); this.fr.push({ t: this.t, d, g: m.gear.snap() }); while (this.fr.length && this.fr[0].t < this.t - KEEP) this.fr.shift();
  }
  mark(e) { this.ev.push({ t: this.t, ...e }); while (this.ev.length && this.ev[0].t < this.t - KEEP) this.ev.shift(); }
  /** Save the stretch around the biggest moment so far. */
  save(from, to, info) { const fr = this.fr.filter((f) => f.t >= from - .05 && f.t <= to + .05); if (fr.length > 8) this.clip = { fr, ev: this.ev.filter((e) => e.t >= from && e.t <= to), from: fr[0].t, to: fr[fr.length - 1].t, ...info }; }
  play(m, t) {
    const dt = Math.max(0, Math.min(.05, t - (this.at ?? t))); this.at = t;
    const C = this.clip, fr = C.fr; let i = 0; while (i < fr.length - 2 && fr[i + 1].t < t) i++; const A = fr[i], Z = fr[i + 1] || A, u = Math.max(0, Math.min(1, (t - A.t) / (Z.t - A.t || 1)));
    m.gear.show(A.g.map((v, i) => (i || v >= 0 ? v + (Z.g[i] - v) * u : v)));
    this.who(m).forEach((w, k) => { const a = A.d[k].a, z = Z.d[k].a, L = (j) => a[j] + (z[j] - a[j]) * u, S = (j) => q0.fromArray(a, j).slerp(q1.fromArray(z, j), u); w.root.position.set(L(0), L(1), L(2)); w.root.quaternion.copy(S(3)); w.bones[0].position.set(L(7), L(8), L(9)); w.bones.forEach((b, i) => b.quaternion.copy(S(10 + i * 4))); w.setFace(A.d[k].face); w.setHand('L', A.d[k].L); w.setHand('R', A.d[k].R); w.root.updateMatrixWorld(true); if (w.talk) { w.mood = null; w.secondary(dt); } });
  }
}
