// The lighting rig: moving heads over the ring, over the crowd and on the stage, with beams you can see in the haze.
import * as THREE from 'three';
import { RING } from './arena.js';
import { MAX_POOLS } from './shade.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c), DOWN = V(0, -1, 0);
const HOUSE = ['#ffd9a0', '#58b4ff', '#ff5fb4', '#ffe2b0', '#58b4ff', '#ff5fb4'].map(C), WHITE = C('#fff4de'), GOLD = C('#ffc61a');
/** How each look is lit. house: how much of the crowd you can see. hemi, key, fill: the main lights. beam: haze beams. spot: coloured light landing in the ring. speed and wide: how the heads move. */
const LOOKS = {
  match: { house: .42, hemi: .58, key: 2.95, fill: .62, beam: .34, spot: .8, sweep: .95, speed: .30, wide: 1 },
  supa: { house: .40, hemi: .62, key: 2.15, fill: .6, beam: .42, spot: 2.1, sweep: 1.3, speed: 1.15, wide: 1 },
  pin: { house: .26, hemi: .60, key: 2.35, fill: .55, beam: .30, spot: .9, sweep: .0, speed: .15, wide: .12 },
  finisher: { house: .17, hemi: .46, key: 2.0, fill: .45, beam: .55, spot: 2.3, sweep: .25, speed: .5, wide: .10 },
  entrance: { house: .26, hemi: .30, key: .5, fill: .32, beam: .55, spot: .9, sweep: 1.5, speed: 1.0, wide: 1 },
  celebrate: { house: .50, hemi: .74, key: 2.3, fill: .7, beam: .50, spot: 1.6, sweep: 1.5, speed: 1.0, wide: 1 },
  dark: { house: .2, hemi: .2, key: .3, fill: .3, beam: .2, spot: .2, sweep: .2, speed: .2, wide: 1 },
};
const beamMat = (u) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float y, vD; varying vec3 n, v, w; void main(){ y = -position.y; vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; vec4 m = viewMatrix * q; vD = -m.z; v = -m.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
  fragmentShader: `uniform vec3 c; uniform float o, t, far; varying float y, vD; varying vec3 n, v, w;
    float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){ float s = clamp(1.0 - y, 0.0, 1.0), e = abs(dot(normalize(n), normalize(v))), f = e * e * (.35 + .65 * e);
      float haze = .55 + .9 * ns(w * .55 + vec3(t * .10, -t * .05, t * .07));
      float a = o * f * (.25 + .75 * s) * s * haze * smoothstep(1.2, 5.5, vD) * mix(1.0, smoothstep(${RING.floor.toFixed(2)}, 1.2, w.y), far);
      a += o * .9 * exp(-y * 22.0) * f; gl_FragColor = vec4(c * min(a, .9), 1.0); }` });

export class Rig {
  constructor(parent, scene, pools) {
    this.t = 0; this.heads = []; this.pools = pools; this.flare = 0; this.now = { ...LOOKS.match }; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1;
    const g = this.g = new THREE.Group(); parent.add(g); const metal = new THREE.MeshLambertMaterial({ color: '#454d6a' }), can = new THREE.CylinderGeometry(.13, .21, .42, 12), cone = new THREE.CylinderGeometry(.012, 1, 1, 28, 1, true); cone.translate(0, -.5, 0);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(9.4, .28, .28), metal), a = i * Math.PI / 2; b.position.set(Math.sin(a) * 4.6, 6.6, Math.cos(a) * 4.6); b.rotation.y = a; g.add(b); }
    /** set: ring heads light the mat, house heads sweep the crowd, stage heads stand on the floor and point up. */
    const head = (set, x, y, z, len, r, i) => {
      const u = { c: { value: C('#ffffff') }, o: { value: .1 }, t: { value: 0 }, far: { value: set === 'ring' ? 1 : 0 } }, m = new THREE.Mesh(cone, beamMat(u)); m.scale.set(r, len, r); m.position.set(x, y, z); m.frustumCulled = false; g.add(m);
      const k = new THREE.Mesh(can, metal), b = new THREE.Mesh(new THREE.CircleGeometry(.17, 16), new THREE.MeshBasicMaterial({ fog: false })); b.rotation.x = Math.PI / 2; b.position.y = -.215; k.add(b); k.position.set(x, y, z); g.add(k);
      this.heads.push({ set, i, m, k, b, u, len, at: V(x, y, z), aim: V(x * .3, 0, z * .3), ph: i * 1.7 + (set === 'house' ? 3 : 0), col: C('#ffffff') });
    };
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; head('ring', Math.sin(a) * 4.9, 6.45, Math.cos(a) * 4.9, 9.2, 1.05, i); }
    for (let i = 0; i < 6; i++) { const a = Math.PI + (i - 2.5) * .62; head('house', Math.sin(a) * 9.4, 8.6, Math.cos(a) * 9.4, 15, 1.5, i); }
    for (let i = 0; i < 4; i++) head('stage', [-6.9, -4.9, 4.9, 6.9][i], RING.floor + .7, -18.6, 15, 1.25, i);
    // the light itself, for everything the beams land on
    this.spots = [0, 1, 2, 3].map((i) => { const s = new THREE.SpotLight('#ffffff', 0, 30, .27, .95, 0), h = this.heads[i * 2]; s.position.copy(h.at); scene.add(s, s.target); return s; });
  }
  /** Number of real coloured lights: none on the lightest setting. */
  detail(on) { for (const s of this.spots) s.visible = on; }
  /** The whole rig blinks with a big impact. */
  hit(p) { this.flare = Math.max(this.flare, Math.min(1.2, p) * this.calm); }
  /**
   * look: name in LOOKS. col: that wrestler's colour, or null for the house colours. at: what to point at, if anything.
   * Returns the eased levels so the arena can set its main lights.
   */
  update(dt, look, col, at) {
    const n = this.now, to = LOOKS[look] || LOOKS.match, e = 1 - Math.exp(-dt * (look === 'finisher' || look === 'pin' ? 6 : 3)); for (const k in to) n[k] += (to[k] - n[k]) * e; this.t += dt * n.speed * this.calm; this.ht = (this.ht || 0) + dt; this.flare *= Math.exp(-dt * 5); const t = this.t, F = this.flare, cx = at ? at.x : 0, cz = at ? at.z : 0, cy = at ? at.y : 0; let pool = 0;
    for (const h of this.heads) {
      const { i, ph, set } = h, w = _v;
      if (set === 'ring') { const r = 2.3 * n.wide; w.set(cx * (1 - n.wide * .5) + Math.sin(t * 1.3 + ph * 2.1) * r, cy, cz * (1 - n.wide * .5) + Math.cos(t * 1.05 + ph * 1.3) * r); }
      else if (set === 'house') { const a = Math.atan2(h.at.x, h.at.z) + Math.sin(t * .8 + ph) * .75, r = 10.6 + Math.sin(t * .63 + ph * 2) * 2.6; w.set(Math.sin(a) * r, RING.floor + Math.max(0, (r - 7.3) / .92 - 3) * .46 + .9, Math.cos(a) * r); if (n.wide < .5 && i % 2) w.set(cx, cy + .4, cz); }
      else w.set(h.at.x + Math.sin(t * 1.2 + ph) * 7 * (i < 2 ? 1 : -1), 12, h.at.z + 6 + Math.cos(t * .9 + ph) * 4);
      h.aim.lerp(w, 1 - Math.exp(-dt * 5)); _d.copy(h.aim).sub(h.at); const L = _d.length(); _d.divideScalar(L || 1); h.m.quaternion.setFromUnitVectors(DOWN, _d); h.k.quaternion.copy(h.m.quaternion); h.m.scale.y = set === 'stage' ? h.len : L * 1.06; const r = set === 'ring' ? .62 + n.wide * .45 : 1.35; h.m.scale.x = h.m.scale.z = r;
      const c = col ? (i % 3 === 1 ? (look === 'finisher' ? WHITE : GOLD) : col) : look === 'pin' ? WHITE : HOUSE[(i + (set === 'house' ? 1 : 0)) % 6]; h.col.lerp(c, 1 - Math.exp(-dt * 4)); h.u.c.value.copy(h.col); h.u.t.value = this.ht;
      const lv = set === 'ring' ? n.beam : set === 'house' ? n.beam * .8 : look === 'match' || look === 'pin' ? n.beam * .45 : n.beam * .9; h.u.o.value = lv * (1 + F * 1.2); h.b.material.color.copy(h.col).multiplyScalar(1.3 + lv * 2 + F * 2);
      if (set === 'house' && pool < MAX_POOLS) { const p = this.pools.uPool.value[pool], q = this.pools.uPoolCol.value[pool++]; p.set(h.aim.x, h.aim.y, h.aim.z, 2.5); q.copy(h.col).multiplyScalar((n.sweep + F * 1.4) * (n.wide < .5 && i % 2 ? 0 : 1)); }
    }
    this.spots.forEach((s, j) => { const h = this.heads[j * 2]; s.target.position.copy(h.aim); s.color.copy(h.col); s.intensity = n.spot * (1 + F * .8); s.angle = .13 + n.wide * .12; });
    n.flare = F; return n;
  }
}
const _v = V(), _d = V();
