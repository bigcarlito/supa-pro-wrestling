// Keyboard, gamepads and touch, folded into two player pads plus menu presses.
const ONE = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyJ: 'strike', KeyZ: 'strike', KeyK: 'kick', KeyX: 'kick', KeyL: 'grapple', KeyC: 'grapple', KeyO: 'run', ShiftLeft: 'run', ShiftRight: 'run', KeyI: 'special', KeyV: 'special', KeyH: 'guard', KeyU: 'guard', KeyB: 'guard' };
const TWO = [{ KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyF: 'strike', KeyG: 'kick', KeyH: 'grapple', KeyR: 'run', KeyT: 'special', Space: 'guard' }, { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyJ: 'strike', KeyK: 'kick', KeyL: 'grapple', KeyO: 'run', KeyI: 'special', KeyU: 'guard' }];
const BTN = ['strike', 'kick', 'grapple', 'run', 'special'], GP = [[2], [3], [0], [5, 7], [1]], GUARD = [4, 6];
export const LABELS = { one: { strike: 'J', kick: 'K', grapple: 'L', run: 'O', special: 'I', guard: 'H', move: 'WASD' }, p1: { strike: 'F', kick: 'G', grapple: 'H', run: 'R', special: 'T', guard: 'SPACE', move: 'WASD' }, p2: { strike: 'J', kick: 'K', grapple: 'L', run: 'O', special: 'I', guard: 'U', move: 'ARROWS' }, gamepad: { strike: 'X', kick: 'Y', grapple: 'A', run: 'RB', special: 'B', guard: 'LB', move: 'STICK' }, touch: { strike: 'PUNCH', kick: 'KICK', grapple: 'GRAB', run: 'RUN', special: 'STAR', guard: 'BLOCK', move: 'STICK' } };
/** Punch and kick share one pad field: 1 is a punch, 2 a kick, so anything that only asks 'did they strike?' still can. */
const HELD = { strike: 1, kick: 2 }; // which of them is still down, as bits
const hit = (p, a) => { if (a === 'kick') p.strike = 2; else p[a] = 1; p.any = 1; };
export class Input {
  constructor() {
    this.two = false; this.down = new Set(); this.hits = new Set(); this.touch = { x: 0, z: 0, hits: new Set(), held: 0, guard: false, on: false }; this.prevGp = {}; this.device = ['keyboard', 'keyboard']; this.menu = {}; this.anyKey = false;
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^Arrow|Space|Tab/.test(e.code)) e.preventDefault(); if (!e.repeat) { this.hits.add(e.code); this.device[0] = this.device[1] = 'keyboard'; this.anyKey = true; } this.down.add(e.code); });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear());
  }
  labels(i) { const d = this.device[i]; return d === 'gamepad' ? LABELS.gamepad : d === 'touch' ? LABELS.touch : this.two ? LABELS[i ? 'p2' : 'p1'] : LABELS.one; }
  poll() {
    const maps = this.two ? TWO : [ONE, null], pads = [0, 1].map(() => ({ x: 0, z: 0, strike: 0, held: 0, grapple: 0, run: 0, special: 0, guard: 0, guardHit: 0, any: 0 })), menu = { l: 0, r: 0, u: 0, d: 0, ok: 0, back: 0, start: 0, p: [{}, {}] };
    maps.forEach((m, i) => { if (!m) return; const p = pads[i]; for (const k in m) { const a = m[k]; if (this.down.has(k)) { if (a === 'l') p.x = -1; else if (a === 'r') p.x = 1; else if (a === 'u') p.z = -1; else if (a === 'd') p.z = 1; else if (a === 'guard') p.guard = 1; else p.held |= HELD[a] || 0; } if (this.hits.has(k)) { if (BTN.includes(a)) { hit(p, a); menu.p[i][a === 'run' ? 'back' : 'ok'] = 1; } else if (a === 'guard') { p.guardHit = p.any = 1; if (k === 'Space') menu.p[i].ok = 1; } else menu.p[i][a] = 1; } } });
    for (const k of ['Enter', 'Space']) if (this.hits.has(k)) menu.p[0].ok = 1; if (this.hits.has('Escape')) menu.back = menu.start = 1; if (this.hits.has('KeyP')) menu.start = 1; if (this.hits.has('Backspace')) menu.back = 1;
    const gps = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter((g) => g && g.connected);
    gps.slice(0, 2).forEach((g, n) => { const i = this.two && gps.length === 1 ? 1 : this.two ? n : 0, p = pads[i], pv = this.prevGp[g.index] || {}, b = (k) => !!g.buttons[k]?.pressed, now = {}; let x = g.axes[0] || 0, z = g.axes[1] || 0; if (Math.hypot(x, z) < .28) x = z = 0; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) z = -1; if (b(13)) z = 1; if (x || z) { p.x = x; p.z = z; this.device[i] = 'gamepad'; }
      now.guard = GUARD.some(b); if (now.guard) { p.guard = 1; if (!pv.guard) { p.guardHit = p.any = 1; this.device[i] = 'gamepad'; } }
      BTN.forEach((a, k) => { now[a] = GP[k].some(b); if (now[a]) p.held |= HELD[a] || 0; if (now[a] && !pv[a]) { hit(p, a); this.device[i] = 'gamepad'; this.anyKey = true; menu.p[i][a === 'run' || a === 'special' ? 'back' : 'ok'] = 1; } }); for (const [k, v] of [['l', x < -.5], ['r', x > .5], ['u', z < -.5], ['d', z > .5]]) { now[k] = v; if (v && !pv[k]) menu.p[i][k] = 1; } now.start = b(9); if (now.start && !pv.start) { menu.start = 1; menu.p[i].ok = 1; } this.prevGp[g.index] = now; });
    const t = this.touch; if (t.on) { const p = pads[0]; if (t.x || t.z) { p.x = t.x; p.z = t.z; } for (const a of t.hits) { hit(p, a); this.device[0] = 'touch'; } t.hits.clear(); p.held |= t.held; if (t.guard) { p.guard = 1; if (!t.was) p.guardHit = p.any = 1; } t.was = t.guard; }
    for (const i of [0, 1]) for (const k in menu.p[i]) if (k in menu) menu[k] ||= menu.p[i][k]; const l = (p) => { const m = Math.hypot(p.x, p.z); if (m > 1) { p.x /= m; p.z /= m; } }; pads.forEach(l);
    this.hits.clear(); this.pads = pads; this.menu = menu; return this;
  }
  /** On-screen stick and buttons for phones and tablets. */
  buildTouch(root) {
    const el = document.createElement('div'); el.id = 'touch'; el.innerHTML = '<div class="stick"><i></i></div><div class="tb"><button data-a="guard">BLOCK</button><button data-a="special">STAR</button><button data-a="run">RUN</button><button data-a="strike">PUNCH</button><button data-a="kick">KICK</button><button data-a="grapple">GRAB</button></div>'; root.append(el); const s = el.querySelector('.stick'), n = s.firstChild, t = this.touch; let id = null;
    const mv = (e) => { const r = s.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, z = (e.clientY - r.top - R) / R; const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } n.style.transform = `translate(${x * 60}%,${z * 60}%)`; const dead = m < .25; t.x = dead ? 0 : x; t.z = dead ? 0 : z; };
    s.addEventListener('pointerdown', (e) => { id = e.pointerId; s.setPointerCapture(id); mv(e); e.preventDefault(); }); s.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); }); const up = () => { id = null; t.x = t.z = 0; n.style.transform = ''; }; s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    const gb = el.querySelector('[data-a=guard]'), off = () => { t.guard = false; gb.classList.remove('on'); }; gb.addEventListener('pointerdown', (e) => { gb.setPointerCapture(e.pointerId); t.guard = true; gb.classList.add('on'); e.preventDefault(); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) gb.addEventListener(k, off);
    el.querySelectorAll('button:not([data-a=guard])').forEach((b) => b.addEventListener('pointerdown', (e) => { const h = HELD[b.dataset.a]; t.hits.add(b.dataset.a); b.classList.add('on'); if (h) { t.held |= h; b.setPointerCapture(e.pointerId); } else setTimeout(() => b.classList.remove('on'), 120); e.preventDefault(); }));
    for (const b of el.querySelectorAll('[data-a=strike],[data-a=kick]')) for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, () => { t.held &= ~HELD[b.dataset.a]; b.classList.remove('on'); }); this.touchEl = el;
    if (matchMedia('(pointer: coarse)').matches) { t.on = true; this.device = ['touch', 'touch']; document.documentElement.classList.add('is-touch'); }
  }
}
