// The announcers' table, in pieces that can come apart, and the two sets of steel steps.
import * as THREE from 'three';
import { RING } from './arena.js';
import { toon } from '../model/toon.js';
import { shiny, steelSheet, woodGrain, mirrored } from './surface.js';

const lam = (o) => new THREE.MeshLambertMaterial(o), E = new THREE.Euler(), rnd = (a, b) => a + Math.random() * (b - a);
export class Furniture {
  constructor(parent, face) {
    // riveted steel: every face has its own sheet, and the tops have tread
    const metal = (w, h, tread) => toon({ color: '#9aa6c6', ao: false, spec: .15, shade: [.30, .28, .46], ...steelSheet(w, h, tread), shine: [tread ? .50 : .62, .6, 1.7, .55] }), top = metal(.95, .45, true), edge = toon({ color: '#b4c0e0', ao: false, spec: .2, shine: [.6, .5, 1.2, .6] }), faces = {}; for (const h of [.75, .38]) { const f = metal(.95, h), e = metal(.45, h); faces[h] = [e, e, top, f, f, f]; }
    this.steps = [0, 1].map(() => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; for (const [h, z] of [[.75, -.225], [.38, .225]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.95, h, .45), faces[h]); b.position.set(0, h / 2 - .375, z); b.castShadow = b.receiveShadow = true; g.add(b); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.97, .022, .022), edge); l.position.set(0, h - .375 - .008, z + s * .222); g.add(l); } } parent.add(g); return g; });
    const t = this.table = new THREE.Group(); t.position.set(-5.85, RING.floor, .6); t.rotation.y = Math.PI / 2; parent.add(t); this.parts = [];
    const grain = woodGrain([1, 1]), wood = shiny(lam({ color: '#4a3568', normalMap: grain }), { k: .06, edge: .5, blur: 2 }), raw = lam({ color: '#d9a566', normalMap: grain }), dark = shiny(lam({ color: '#120d24' }), { k: .03, edge: .4, blur: 2.4 }), front = shiny(lam({ map: face }), { k: .03, edge: .4, blur: 2.4 });
    /** A piece: where it stands, and where it ends up after flying `h` high. */
    const part = (mesh, p0, p1, r1, h = .4, hidden = false) => { mesh.castShadow = true; t.add(mesh); this.parts.push({ mesh, p0: new THREE.Vector3(...p0), p1: new THREE.Vector3(...p1), q1: new THREE.Quaternion().setFromEuler(E.set(...r1)), h, hidden, d: rnd(.42, .7) }); };
    const box = (x, y, z, m) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m);
    for (const s of [-1, 1]) {
      part(box(1.15, .05, .76, [raw, raw, wood, wood, wood, wood]), [s * .575, .755, 0], [s * .60, .20, rnd(-.06, .06)], [rnd(-.06, .06), 0, s * .30], .12);
      const f = box(1.15, .73, .04, [raw, raw, raw, raw, front, dark]), uv = f.geometry.attributes.uv; for (let i = 16; i < 20; i++) uv.setX(i, uv.getX(i) / 2 + (s > 0 ? .5 : 0)); part(f, [s * .575, .365, .36], [s * .70, .05, .80 + s * .07], [-Math.PI / 2 + .06, 0, s * .22], .3);
      part(box(1.15, .73, .04, dark), [s * .575, .365, -.36], [s * .66, .16, -.36], [1.15, 0, s * -.15], .15); part(box(.04, .73, .68, dark), [s * 1.13, .365, 0], [s * 1.46, .04, .08], [0, s * .3, s * 1.5], .2);
      const mon = new THREE.Group(), sc = new THREE.Mesh(new THREE.PlaneGeometry(.3, .22), this.glow ||= new THREE.MeshBasicMaterial({ color: '#59b0ff' })); mon.add(box(.36, .28, .3, lam({ color: '#20222e' })), sc); sc.position.z = -.155; sc.rotation.y = Math.PI; part(mon, [s * .55, .92, 0], [s * rnd(.95, 1.25), .15, rnd(.62, .95)], [s * 1.5, rnd(0, 3), 0], .75);
    }
    for (let i = 0; i < 12; i++) part(box(rnd(.12, .42), .03, rnd(.03, .08), raw), [rnd(-.7, .7), .7, rnd(-.2, .2)], [rnd(-1.5, 1.5), .03 + Math.random() * .03, rnd(-.3, 1.25)], [0, rnd(0, 6), rnd(-.1, .1)], rnd(.5, 1.1), true);
    this.steps.forEach(mirrored); mirrored(t); this.now = null;
  }
  /** One moment: seconds since the table broke (below zero while it stands), then x, y, z, yaw and pitch for each set of steps. */
  pose(a) {
    this.steps.forEach((g, i) => { const k = 1 + i * 5; g.position.set(a[k], a[k + 1], a[k + 2]); g.rotation.set(a[k + 4], a[k + 3], 0); });
    const t = a[0] < 0 ? -1 : Math.min(a[0], 1); if (t === this.now) return; this.now = t; this.glow.color.set(t < 0 ? '#59b0ff' : Math.random() < .5 && t < .9 ? '#dff2ff' : '#0c1220');
    for (const p of this.parts) { const u = t < 0 ? 0 : Math.min(1, t / p.d), e = 1 - (1 - u) * (1 - u); p.mesh.visible = !p.hidden || t >= 0; p.mesh.position.lerpVectors(p.p0, p.p1, e); p.mesh.position.y += 4 * p.h * u * (1 - u); p.mesh.quaternion.identity().slerp(p.q1, e); }
  }
}
