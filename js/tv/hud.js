// Broadcast graphics: nameplates, timing meter, callouts, captions, lower thirds, wipes.
import { TIERS } from '../game/rules.js';
import { SPEAKERS } from '../data/commentary.js';
const $ = (s, r = document) => r.querySelector(s);
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const G = ['whip', 'light', 'heavy', 'finisher'], KEY = { whip: 'run', light: 'strike', heavy: 'grapple', finisher: 'special' }, CAP = { whip: 'WHIP', light: 'QUICK', heavy: 'POWER', finisher: 'FINISHER' };
export const copyCanvas = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };
export class Hud {
  constructor(app) { this.app = app; this.hud = $('#hud'); this.over = $('#over'); this.cap = $('#cap'); this.bug = $('#bug'); this.w = $('#wipe'); this.capT = 0; this.now = 0; this.temps = []; }
  add(node, life) { this.over.append(node); if (life) this.temps.push({ node, t: life }); return node; }
  clear() { this.over.replaceChildren(); this.temps = []; this.meter = this.pinEl = this.low = this.hint = null; }
  setup(m, human) {
    this.m = m; this.human = human; this.clear(); this.hud.replaceChildren(); this.p = m.f.map((f, i) => {
      const d = f.def, e = el(`<div class="plate ${i ? 'b' : 'a'}" style="--c:${d.color};--c2:${d.color2}"><div class="hp"><s></s><i></i></div><div class="mo"><i></i></div><div class="gr"><i></i><b></b></div><div class="gl ink">GRAPPLE</div><div class="gd"><i></i></div><div class="dz"><i></i><span class="ink">DAZED</span></div><div class="tier ink"></div><div class="un ink"></div><div class="face"></div><div class="nm ink">${i && human[i] ? '<u>P2</u>' : ''}${i && !human[i] ? '<u>CPU</u>' : ''}${d.name}${!i ? '<u>P1</u>' : ''}</div></div>`); $('.face', e).append(copyCanvas(this.app.portraits[d.id])); this.hud.append(e);
      return { e, hp: $('.hp', e), i: $('.hp i', e), s: $('.hp s', e), mo: $('.mo i', e), gr: $('.gr', e), gri: $('.gr i', e), gl: $('.gl', e), gn: -1, gd: $('.gd', e), gi: $('.gd i', e), g: 1, dz: $('.dz', e), di: $('.dz i', e), dv: 0, tier: $('.tier', e), un: $('.un', e), lag: 1, v: 0, u: 0, k: '' };
    });
    this.clk = el(`<div class="clock"><b class="ink">0:00</b><span>${m.title ? 'TITLE MATCH' : 'ONE FALL'}</span></div>`); this.hud.append(this.clk); this.hint = null; this.sec = -1;
  }
  show(on) { this.hud.hidden = !on; this.bug.hidden = !on; document.documentElement.classList.toggle('playing', on); if (!on) { this.lockEnd(); this.pinEnd(); this.hint?.remove(); this.hint = null; } }
  update(dt) {
    this.now += dt; for (const t of this.temps) if ((t.t -= dt) <= 0) { t.node.remove(); t.dead = 1; } this.temps = this.temps.filter((t) => !t.dead);
    if (this.capT > 0 && (this.capT -= dt) <= 0) this.uncaption(); if (this.hud.hidden || !this.m) return; const m = this.m;
    m.f.forEach((f, i) => {
      const p = this.p[i], h = f.hp / 100; p.i.style.transform = `scaleX(${h.toFixed(4)})`; p.lag = h > p.lag ? h : f.sinceHit > .55 ? Math.max(h, p.lag - dt * .5) : p.lag; p.s.style.transform = `scaleX(${p.lag.toFixed(4)})`; const c = h < .25 ? 'hp low' : h < .55 ? 'hp mid' : 'hp'; if (p.hp.className !== c) p.hp.className = c;
      const supa = f.mom.supa > 0, v = supa ? f.mom.supa / 13 : f.mom.v / 100; p.v += (v - p.v) * Math.min(1, dt * 10); p.mo.style.transform = `scaleX(${p.v.toFixed(4)})`; const k = supa ? 'SUPA MODE ' + Math.ceil(f.mom.supa) : TIERS[f.mom.tier].name; if (k !== p.k) { p.k = k; p.tier.textContent = k; p.e.classList.toggle('supa', supa); }
      const rv = f.grip.v / 100 + (f.grip.spent ? 2 : 0); if (rv !== p.gn) { p.gn = rv; p.gri.style.transform = `scaleX(${(f.grip.v / 100).toFixed(3)})`; p.e.classList.toggle('spent', f.grip.spent); }
      const gv = f.guardV / 100; if (gv !== p.g) { p.g = gv; p.gi.style.transform = `scaleX(${gv.toFixed(3)})`; p.gd.classList.toggle('on', gv < .995); p.gd.classList.toggle('low', gv < .35); }
      const dv = f.st === 'groggy' ? 1 : Math.min(1, f.daze / 100); if (dv !== p.dv) { p.dv = dv; p.di.style.transform = `scaleX(${dv.toFixed(3)})`; p.dz.classList.toggle('on', dv > .02); p.dz.classList.toggle('hot', dv > .66); }
      const s = Math.round(f.mom.streak); if (s !== p.u) { p.u = s; p.un.classList.toggle('on', s >= 8); if (s >= 8) p.un.innerHTML = `<b>${s}</b> UNANSWERED`; }
    });
    const s = Math.floor(m.clock); if (s !== this.sec) { this.sec = s; this.clk.firstChild.textContent = `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; }
    this.hints(m); this.lockTick(); this.pinTick();
  }
  // ---------------------------------------------------------------- contextual button help
  hints(m) {
    if (this.app.input.two || !this.human[0] || m.phase !== 'live' || m.lock || m.pin || m.move || !this.app.opts.hints) { if (this.hint) { this.hint.remove(); this.hint = null; this.hk = ''; } return; }
    const f = m.f[0], o = f.opp, L = this.app.input.labels(0), d = f.dist(o); let a = [];
    if (f.st === 'down') a = [[L.strike, 'MASH TO GET UP!', 1]]; else if (f.st === 'hit' || (f.reply > m.time && f.st === 'idle')) a = [[L.strike, 'HIT BACK!', 1], [L.guard, 'BLOCK']]; else if (f.st === 'groggy') a = [[L.strike, 'MASH TO SHAKE IT OFF!', 1]]; else if (f.st === 'corner') a = [[L.strike, 'MASH TO GET OUT!', 1]]; else if (f.st === 'perch') a = [[L.special, 'LEAP!', 1]];
    else if (f.st === 'charge') a = f.ht > .1 ? [[f.hb === 2 ? L.kick : L.strike, f.o.lv > 2 ? 'RELEASE!' : 'HOLD FOR FULL POWER', 1]] : []; else if (f.st === 'idle' || f.st === 'run') { if (o.st === 'down' && d < 1.65) a = [[L.special, 'PIN', 1], [L.strike, 'HIT THE MAT'], [L.grapple, 'PICK UP']]; else if (f.st === 'run') a = [[L.strike, 'RUNNING SMASH', 1], [L.kick, 'RUNNING KICK', 1]]; else if (o.st === 'corner') a = d > 1.7 ? [[L.run, 'CHARGE!', 1], [L.strike, 'THEN STRIKE']] : [[L.strike, 'WORK THEM OVER', 1], [L.grapple, 'GRAPPLE'], [L.special, 'TAUNT']]; else if (o.st === 'guard' && f.grip.spent) a = [['HOLD ' + L.strike, 'A FULL HOLD BREAKS THE BLOCK', 1]]; else if (o.st === 'guard') a = [[L.grapple, 'GRAB BEATS A BLOCK', 1]]; else if (f.combo >= 3 && f.comboT > 0) a = [[L.strike, 'BIG PUNCH', 1], [L.kick, 'BIG KICK', 1]]; else if (m.corner(f)) a = [[L.special, 'CLIMB THE TURNBUCKLE', 1], [L.grapple, 'GRAPPLE']]; else if (o.st === 'groggy' && !f.grip.spent) a = [['HOLD ' + L.strike, 'KNOCK THEM DOWN!', 1], [L.grapple, 'GRAPPLE NOW!', 1]]; else a = [[L.strike, 'PUNCH'], [L.kick, 'KICK'], ['HOLD', 'HIT HARDER'], ...(f.grip.spent ? [] : [[L.grapple, 'GRAPPLE']]), [L.guard, 'BLOCK'], [L.run, 'RUN'], ...(f.grip.spent ? [] : [['BACK + ' + L.grapple, 'ROPE THROW']])]; }
    const k = a.map((x) => x.join()).join('|'); if (k === this.hk) return; this.hk = k; this.hint?.remove(); this.hint = null; if (a.length) { this.hint = el(`<div class="hints">${a.map(([b, t, h]) => `<span class="ink ${h ? 'hot' : ''}"><kbd>${b}</kbd>${t}</span>`).join('')}</div>`); this.over.append(this.hint); }
  }
  // ---------------------------------------------------------------- lock-up meter
  lockStart(L) {
    this.lockEnd(); const m = this.m, hu = this.human, even = hu[0] && hu[1], me = this.me = hu[0] ? 0 : 1; const names = m.f.map((f) => f.def.short), ch = (i) => G.slice(0).map((g) => `<div class="chip k-${g}" data-g="${g}"><kbd>${this.app.input.labels(i)[KEY[g]]}</kbd><span></span></div>`).join('');
    const e = this.meter = el(`<div class="meter lock wait ${even ? 'even' : ''}"><div class="ttl ink"><span>${names[0]}</span><em>${L.groggy ? L.groggy.def.short + ' IS HURT!' : L.behind ? L.behind.def.short + ' IS CAUGHT!' : 'LOCK-UP!'}</em><span>${names[1]}</span></div><div class="track"><div class="lane a"></div><div class="lane b"></div><div class="mark a"></div><div class="mark b"></div><div class="ready ink">GET READY...</div></div>${hu[0] ? `<div class="chips c0">${ch(0)}</div>` : ''}${even ? `<div class="chips c1">${ch(1)}</div>` : ''}${this.app.opts.hints && !even ? '<div class="tip ink">Get ready, then press once. Closest to the center line wins. Hold a direction to switch moves.</div>' : ''}</div>`); this.add(e);
    this.lanes = [$('.lane.a', e), $('.lane.b', e)]; this.zn = [{}, {}]; m.f.forEach((f, i) => G.forEach((g) => { const z = document.createElement('div'); z.className = 'z ' + g; this.lanes[i].append(z); this.zn[i][g] = z; })); this.marks = [$('.mark.a', e), $('.mark.b', e)]; for (const l of this.lanes) { const c = el('<div class="ctr"></div>'); c.style.left = L.center * 100 + '%'; l.append(c); } this.track = $('.track', e); this.tw = this.track.clientWidth; this.zk = ['', '']; this.lockTick();
  }
  lockTick() {
    const L = this.m?.lock; if (!L || !this.meter) return; const x = L.mt < 0 ? 0 : Math.max(0, Math.min(1, L.m?.x ?? 0)); this.marks.forEach((k, i) => { k.style.transform = `translateX(${(x * this.tw).toFixed(1)}px)`; k.hidden = !!L.press[i]; }); // a press leaves that wrestler's marker where it stopped
    this.m.f.forEach((f, i) => { const o = L.mv[i]; if (!o) return; const k = G.map((g) => (o[g] ? o[g].id + o[g].half.toFixed(3) : '-')).join(); if (k === this.zk[i]) return; this.zk[i] = k; for (const g of G) { const z = this.zn[i][g]; if (!o[g]) { z.hidden = true; continue; } z.hidden = false; z.style.left = (L.center - o[g].half) * 100 + '%'; z.style.width = o[g].half * 200 + '%'; } const c = $('.c' + i, this.meter); if (c) for (const b of c.children) { const g = b.dataset.g, q = o[g]; b.classList.toggle('off', !q); b.lastChild.textContent = q ? this.app.moveName(f.def, q.id) : 'NEEDS SUPA MODE'; } });
  }
  lockPress(f, r) { if (!this.meter) return; this.marks[f.idx].hidden = true; const i = f.idx, t = r.perfect ? 'PERFECT!' : !r.hit ? 'MISSED!' : r.timing > 80 ? 'GREAT!' : r.timing > 60 ? 'GOOD' : 'OK'; const p = el(`<div class="pin${i + 1} ${r.x > .7 ? 'lft' : ''}" data-t="${t}"></div>`); p.style.left = r.x * 100 + '%'; this.track.append(p); const c = $(`.c${i} [data-g="${r.grade}"]`, this.meter); c?.classList.add('used'); }
  /** Nothing left to grapple with: shake the empty meter. */
  noGrip(f) { const p = this.p[f.idx]; for (const n of [p.gr, p.gl]) { n.classList.remove('no'); void n.offsetWidth; n.classList.add('no'); } }
  /** The marker is moving: presses count from here. */
  go() { this.meter?.classList.remove('wait'); }
  early() { const r = this.meter && $('.ready', this.meter); if (!r) return; r.textContent = 'WAIT FOR IT...'; r.classList.remove('no'); void r.offsetWidth; r.classList.add('no'); }
  lockEnd() { this.meter?.remove(); this.meter = null; }
  /** Light up the winner's bar in its colour and let the other go dark. */
  verdict(w) { const n = this.meter; if (!n) return; this.meter = null; n.classList.remove('wait'); n.classList.add('done', w < 0 ? 'none' : w ? 'winb' : 'wina'); this.temps = this.temps.filter((q) => q.node !== n); this.temps.push({ node: n, t: w < 0 ? .4 : .95 }); }
  // ---------------------------------------------------------------- pin meter
  pinStart(P) { this.pinEnd(); const mine = this.human[P.v.idx], L = this.app.input.labels(P.v.idx); this.pinEl = this.add(el(`<div class="meter kick ${mine ? '' : 'foe'}"><div class="ttl ink"><em>${mine ? 'KICK OUT!' : P.v.def.short + ' TRIES TO KICK OUT'}</em>${mine ? `<span><kbd>${L.grapple}</kbd> IN THE GREEN</span>` : ''}</div><div class="track"><div class="z"></div><div class="mark"></div></div></div>`)); this.pz = $('.z', this.pinEl); this.pm = $('.mark', this.pinEl); this.pw = $('.track', this.pinEl).clientWidth; this.pk = -1; }
  pinTick() { const P = this.m?.pin; if (!P || !this.pinEl) return; if (P.count !== this.pk) { this.pk = P.count; this.pz.style.left = (P.center - P.half) * 100 + '%'; this.pz.style.width = P.half * 200 + '%'; this.pinEl.querySelectorAll('.pin1').forEach((n) => n.remove()); } this.pm.style.transform = `translateX(${(Math.max(0, Math.min(1, P.x || 0)) * (P.ct < 0 ? 0 : 1) * this.pw).toFixed(1)}px)`; }
  pinPress(P, ok) { if (!this.pinEl) return; const n = el(`<div class="pin1 ${P.x > .7 ? 'lft' : ''}" style="height:100%" data-t="${ok ? 'OUT!' : 'MISSED!'}"></div>`); n.style.left = P.x * 100 + '%'; $('.track', this.pinEl).append(n); }
  pinEnd() { this.pinEl?.remove(); this.pinEl = null; }
  count(n) { this.add(el(`<div class="count">${n}</div>`), .9); }
  // ---------------------------------------------------------------- callouts
  callout(t, { sub = '', color = '#fff', side = '', small = false, life = 1.15 } = {}) { this.over.querySelectorAll(`.call${side ? '.' + side : ':not(.l):not(.r)'}`).forEach((n) => n.remove()); this.add(el(`<div class="call ${side} ${small ? 'sm' : ''}" style="--k:${color};--d:${life - .25}s"><b>${t}</b>${sub ? `<br><span>${sub}</span>` : ''}</div>`), life); }
  combo(f, n) { const k = f.idx ? 'r' : 'l'; this.over.querySelectorAll('.combo.' + k).forEach((q) => q.remove()); this.add(el(`<div class="combo ink ${k}" style="--k:${f.def.color}"><b>${n}</b> HITS!</div>`), .95); }
  banner(f, name, fin, sub) { this.over.querySelectorAll('.banner').forEach((n) => n.remove()); this.add(el(`<div class="banner ${f.idx ? 'r' : ''} ${fin ? 'fin' : ''}" style="--c:${f.def.color}"><i></i><p><small>${sub || f.def.name}</small><b>${name}</b></p></div>`), 1.95); }
  dmg(pos, d, big) { const v = this.app.project(pos); if (!v) return; const n = el(`<div class="dmg ink ${big ? 'big' : ''}">${Math.round(d)}</div>`); n.style.left = v[0] + 'px'; n.style.top = v[1] + 'px'; this.add(n, .7); }
  lower(def, sub) { this.lowerOff(true); this.low = this.add(el(`<div class="lower" style="--c:${def.color};--c2:${def.color2}"><b class="ink">${def.name || def.title}</b><br><span>${sub}</span></div>`)); }
  lowerOff(now) { if (!this.low) return; const n = this.low; this.low = null; if (now) return n.remove(); n.classList.add('gone'); this.temps.push({ node: n, t: .3 }); }
  tag(t, blink) { this.tagEl?.remove(); this.tagEl = t ? this.add(el(`<div class="tag ${blink ? 'blink' : ''}">${t}</div>`)) : null; }
  skip(on) { this.skipEl?.remove(); this.skipEl = on ? this.add(el(`<div class="skip ink"><kbd>${this.app.input.device[0] === 'touch' ? 'TAP' : this.app.input.labels(0).grapple}</kbd>SKIP</div>`)) : null; }
  letter(on) { document.documentElement.classList.toggle('letter', on); }
  caption(who, text, t) { const col = { buck: '#ffc61a', mouth: '#ff7ac0', ring: '#7fd0ff', ref: '#ffffff' }[who]; this.cap.firstChild.textContent = SPEAKERS[who] || this.app.byId[who]?.name || ''; this.cap.firstChild.style.setProperty('--k', col || this.app.byId[who]?.color || '#fff'); this.cap.lastChild.textContent = text; this.cap.hidden = false; document.documentElement.classList.add('has-cap'); this.capT = t; }
  uncaption() { this.cap.hidden = true; this.capT = 0; document.documentElement.classList.remove('has-cap'); }
  /** Full-screen stinger; runs `mid` while the picture is covered. */
  wipe(mid) { const w = this.w; w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); this.app.audio.play('whoosh2', { v: .8 }); clearTimeout(this.wt); this.wt = setTimeout(() => w.classList.remove('go'), 820); this.midAt = .39; this.mid = mid; }
  wipeTick(dt) { if (this.mid && (this.midAt -= dt) <= 0) { const f = this.mid; this.mid = null; f(); } }
}
