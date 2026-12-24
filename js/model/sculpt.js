// Sculpts bodies, heads, hands and hair from muscle-shaped primitives.
import * as THREE from 'three';
import { Sdf, meshSdf } from './sdf.js';
import { B, buildSkeleton, setBind } from './skeleton.js';

export function sculptBody(o, cell = 0.0165) {
  const { girth: g = 1, belly = 0, shoulder = 1, waist = 1, hip = 1, fem = 0, pecs = 1, legs = 1, pads = {}, boots = {}, mod } = o;
  const bones = buildSkeleton(shoulder), root = new THREE.Object3D(); root.add(bones[0]); setBind(bones); root.updateMatrixWorld(true);
  const s = new Sdf(), at = (n) => s.at(B[n], bones[B[n]].matrixWorld);
  s.k = 0.03;
  // pelvis
  at('hips').ell([0, 0, 0], [.158 * hip * Math.sqrt(g), .115, .108 * g]).ell([0, -.10, .012], [.07, .06, .07]);
  for (const x of [1, -1]) s.ell([x * .078 * hip, -.050, -.052], [.084 * hip, .092, .070 * g], null, .03);
  // waist + belly
  at('spine').ell([0, .03, 0], [.142 * waist * g, .15, .098 * g]);
  if (belly) s.ell([0, .055, .030 + belly * .22], [.150 + belly * .62, .175 + belly * .62, .110 + belly * .62], [6, 0, 0], .085);
  else if (!fem) for (const x of [1, -1]) for (let i = 0; i < 3; i++) s.ell([x * .034, .085 - i * .06, .083 * g], [.034, .029, .02], null, .012);
  for (const x of [1, -1]) s.ell([x * .112 * waist * g, .035, .012], [.045, .105, .072], [0, 0, x * -8], .025);
  // ribcage, pecs, lats, traps
  at('chest').ell([0, .06, -.002], [.172 * g, .17, .118 * g]);
  const sh = shoulder;
  for (const x of [1, -1]) {
    if (fem) { s.ell([x * .078, .085, .085], [.078, .066, .056], [10, x * 10, 0], .034); }
    else { // a broad slab from collarbone to armpit, square along the bottom
      s.ell([x * .086 * sh, .128, .066 * g], [.120 * sh, .088, .050 * pecs * g], [-10, x * 16, x * 20], .034).cone([x * .10 * sh, .150, .052 * g], [x * .185 * sh, .165, .012], .044 * g, .040 * g, .034);
      s.ell([x * .100 * sh, .078, .080 * g], [.080 * sh, .036 * pecs, .032 * pecs * g], [4, x * 20, x * 10], .026);
    }
    s.ell([x * .150 * sh * g, .045, -.032], [.055 * g, .15, .070 * g], [0, 0, x * -13], .02);
    s.ell([x * .082 * sh, .13, -.078 * g], [.088, .11, .045], [0, 0, x * 12], .02);
    if (belly > .1) s.ell([x * .075, .06, .1], [.08, .07, .06], null, .03);
  }
  at('neck').cone([0, -.03, 0], [0, .10, .014], (fem ? .054 : .072) * Math.sqrt(g), (fem ? .050 : .068) * Math.sqrt(g), .035);
  for (const [cl, ar, fo, th, si, ft, x] of [['clavL', 'armL', 'foreL', 'thighL', 'shinL', 'footL', 1], ['clavR', 'armR', 'foreR', 'thighR', 'shinR', 'footR', -1]]) {
    const u = fem ? .84 : 1;
    at(cl).cone([-x * .022, .072, -.024], [x * .128 * sh, .022, -.012], .054 * g * u, .048 * g * u, .035);
    at(ar).ell([x * .008, -.028, 0], [.076 * g * u, .094 * g * u, .078 * g * u], [0, 0, x * -8], .028);
    s.cone([0, -.02, 0], [0, -.29, 0], .048 * g * u, .040 * g * u, .02);
    s.ell([x * .004, -.158, .024 * g], [.045 * g * u, .080, .043 * g * u], null, .012).ell([x * .010, -.145, -.026 * g], [.046 * g * u, .094, .044 * g * u], null, .014);
    at(fo).cone([0, 0, 0], [0, -.265, 0], .042 * g * u, .031 * g * u, .02).ell([x * .010, -.075, .006], [.046 * g * u, .088, .046 * g * u], null, .016);
    if (pads.elbow) s.ell([0, .0, -.006], [.056 * g, .058, .058 * g], null, .006);
    if (pads.wrist) s.cone([0, -.205, 0], [0, -.255, 0], .041 * g, .038 * g, .006);
    at(th).cone([0, .0, 0], [0, -.42, 0], .104 * legs * hip, .060 * legs, .025);
    s.ell([x * .022, -.17, .026], [.080 * legs, .175, .074 * legs], [0, 0, x * 5], .02).ell([-x * .025, -.29, .032], [.036 * legs, .075, .035 * legs], null, .014).ell([x * .038, -.29, .026], [.034 * legs, .08, .036 * legs], null, .014);
    s.ell([0, -.21, -.034], [.074 * legs, .155, .064 * legs], null, .02);
    at(si).cone([0, .0, 0], [0, -.42, 0], .057 * legs, .045, .02).ell([0, .006, .034], [.038, .042, .028], null, .014);
    s.ell([x * .012, -.115, -.030], [.049 * legs, .1, .054 * legs], null, .016).ell([-x * .014, -.13, -.026], [.043 * legs, .1, .052 * legs], null, .016);
    if (pads.knee) s.ell([0, .012, .016], [.066 * legs, .074, .062 * legs], null, .006);
    const top = boots.top ?? -.13, br = boots.r ?? 1;
    s.cone([0, top, -.006], [0, -.40, 0], .064 * legs * br, .053 * br, .012);
    if (boots.cuff) s.ell([0, top - .005, -.006], [.082 * br, .034, .082 * br], null, .008);
    at(ft).cone([0, .0, -.018], [0, -.028, .125], .053 * br, .042 * br, .02).ell([0, -.03, -.03], [.046 * br, .05, .05], null, .01).box([0, -.066, .05], [.047 * br, .014, .13], .012, null, .006);
  }
  s.mod = mod || null; s.modRange = .03;
  const geo = meshSdf(s, [-.86, -.03, -.36], [.86, 1.69, .44], cell, { skin: true });
  return geo;
}

export function sculptHead(o, cell = 0.0072) {
  const { jaw = 1, nose = 1, fem = 0, mask = 0, cheek = 1, brow = 1, ears = 1 } = o;
  const s = new Sdf(); s.at(0); s.k = .02;
  s.ell([0, .125, -.012], [.080, .096, .098]).ell([0, .055, .022], [.066, .088, .072]);
  s.ell([0, .0, .034], [.058 * jaw, .038, .054], null, .022).ell([0, -.026, .068], [.028 * jaw, .021, .024], null, .018);
  s.ell([0, .108, .074], [.056, .013 * brow, .021 * brow], null, .014);
  for (const x of [1, -1]) {
    s.ell([x * .043, .052, .062], [.022, .018 * cheek, .022], null, .018);
    s._push(0, [x * .033, .082, .103], null, [.019, .0125, .016], 0, 0, .014, true);
    if (ears && !mask) s.ell([x * .083, .068, -.008], [.010, .029, .019], [0, x * 18, 0], .006);
  }
  s.cone([0, .092, .086], [0, .044, .102 + .008 * nose], .0088 * nose, .0135 * nose, .010);
  for (const x of [1, -1]) s.ell([x * .011 * nose, .038, .096], [.009 * nose, .008, .011], null, .006);
  s.ell([0, .006, .086], [.026, .007, .011], null, .008).ell([0, -.010, .084], [.022, .0075, .012], null, .008);
  if (mask) s.mod = (x, y, z, d) => d - .003;
  return meshSdf(s, [-.13, -.075, -.14], [.13, .245, .15], cell);
}

export function sculptHand(kind, side, cell = 0.0066) {
  const s = new Sdf(), x = side; s.at(0); s.k = .008;
  s.cone([0, .015, 0], [0, -.02, 0], .029, .030, .012);
  if (kind === 'fist') {
    s.box([-x * .010, -.066, .002], [.033, .038, .044], .022, null, .012);
    for (let i = 0; i < 4; i++) s.cone([x * .012, -.088, -.030 + i * .021], [-x * .034, -.092, -.030 + i * .021], .0125, .0115, .005).cone([-x * .034, -.092, -.030 + i * .021], [-x * .034, -.058, -.030 + i * .021], .0115, .010, .005);
    s.cone([-x * .012, -.034, .040], [-x * .040, -.068, .030], .014, .012, .006);
  } else {
    const curl = kind === 'grip' ? 1 : .22;
    s.box([0, -.052, 0], [.017, .046, .042], .015, null, .012);
    for (let i = 0; i < 4; i++) {
      const z = -.031 + i * .0205, l = [.030, .036, .038, .034][i], sp = (i - 1.5) * .003 * (1 - curl);
      const a = [0, -.094, z], b = [-x * .02 * curl, -.094 - l * (1 - .25 * curl), z + sp], e = [-x * (.02 + .034) * curl, -.094 - l * (1 - .25 * curl) - l * .9 * (1 - .8 * curl), z + sp * 2];
      s.cone(a, b, .0118, .0108, .004).cone(b, e, .0108, .0092, .004);
    }
    s.cone([-x * .004, -.026, .036], [-x * .018, -.062, .062], .0150, .0120, .008).cone([-x * .018, -.062, .062], [-x * (.022 + .012 * curl), -.092, .066 - .012 * curl], .0120, .0098, .004);
  }
  return meshSdf(s, [-.07, -.19, -.066], [.07, .05, .10], cell);
}

const noise = (x, y, z) => Math.sin(x * 157 + Math.sin(z * 90) * 2) * Math.sin(y * 71 + x * 60) * Math.sin(z * 143 + y * 50);
/** Hair pieces: { cap, tail } in head space. The tail swings from the nape. */
export function sculptHair(kind, o = {}) {
  const s = new Sdf(); s.at(0); s.k = .012; let tail = null;
  const cap = (r = 1, back = 0) => { s.ell([0, .137, -.022 - back], [.088 * r, .094 * r, .101 * r]); };
  const cutFace = (y = .115, z = .078) => { s._push(2, [0, y - .1, z + .06], null, [.074, .1, .075], .03, 0, .012, true); };
  const locks = (n, len, r, wav, spread = 1) => {
    const t = new Sdf(); t.at(0); t.k = .012;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1, a = u * 1.25 * spread, x0 = Math.sin(a) * .078, z0 = -Math.cos(a) * .072 + .066, L = len * (1 - Math.abs(u) * .18) * (i % 2 ? 1 : .9);
      let p = [x0, .02, z0];
      for (let k = 1; k <= 4; k++) { const f = k / 4, q = [x0 * (1 + f * .28) + Math.sin(i * 2.4 + k * 2) * wav, .02 - L * f, z0 - .012 * f + Math.cos(i * 1.7 + k * 2.2) * wav]; t.cone(p, q, r * (1.05 - .55 * (f - .25)), r * (1.05 - .55 * f), .010); p = q; }
    }
    return meshSdf(t, [-.19, -len - .05, -.13], [.19, .07, .16], .0095);
  };
  switch (kind) {
    case 'flattop': cap(.99); s.box([0, .218, -.012], [.076, .036, .086], .016, [-3, 0, 0], .014); cutFace(.118); break;
    case 'mullet': cap(1.02); s.ell([0, .222, .035], [.066, .028, .052]).ell([.035, .205, .06], [.034, .028, .03]).ell([-.035, .205, .06], [.034, .028, .03]); cutFace(.128); tail = locks(9, .17, .023, .008); break;
    case 'long': cap(1.03); for (const x of [1, -1]) s.cone([x * .03, .215, .05], [x * .083, .06, .035], .022, .020, .014).cone([x * .083, .06, .035], [x * .09, -.05, .025], .020, .015, .01); cutFace(.135, .072); tail = locks(10, .27, .024, .006); break;
    case 'curls': cap(1.02); for (let i = 0; i < 34; i++) { const a = i * 2.399, h = 1 - i / 38, r = Math.sqrt(1 - Math.pow(h * 1.1 - .25, 2) * .9) || .4; const x = Math.cos(a) * r * .088, z = Math.sin(a) * r * .096 - .022; if (z > .05 && h < .62) continue; s.ell([x, .075 + h * .155, z], [.027, .025, .027], null, .008); } cutFace(.125, .074); tail = locks(9, .15, .026, .013); break;
    case 'mohawk': for (let i = 0; i < 9; i++) { const a = -.95 + i * .36, cy = .125 + Math.cos(a) * .10, cz = -.012 - Math.sin(a) * .10, l = .10 + Math.sin((i + .6) / 9 * 3) * .055; s.cone([0, cy, cz], [Math.sin(i * 2.1) * .010, cy + Math.cos(a) * l, cz - Math.sin(a) * l], .034, .009, .014); } tail = locks(5, .24, .022, .01, .35); break;
    case 'topknot': cap(1.0); s.ell([0, .232, -.055], [.03, .024, .03]).cone([0, .245, -.062], [0, .272, -.10], .026, .020, .01); cutFace(.125, .070); break;
    case 'braids': cap(1.025); s.cone([-.07, .188, .035], [0, .212, .062], .017, .019, .008).cone([.07, .188, .035], [0, .212, .062], .017, .019, .008); cutFace(.13, .073); break;
    case 'shaggy': cap(1.04); for (let i = 0; i < 26; i++) { const a = i * 2.399, r = .055 + (i % 5) * .012, x = Math.cos(a) * r, z = Math.sin(a) * r - .02; if (z > .055) continue; s.cone([x * .9, .205, z * .9], [x * 1.28, .10 - (i % 4) * .028, z * 1.32 - .012], .034, .011, .012); } cutFace(.13, .074); tail = locks(9, .12, .027, .012); break;
    case 'short': cap(.985); cutFace(.12, .07); break;
    default: return {};
  }
  s.mod = (x, y, z, d) => d - .0028 * Math.sin(x * 210 + z * 60 + Math.sin(y * 30) * 2);
  return { cap: meshSdf(s, [-.17, -.12, -.24], [.17, .36, .17], .0082), tail };
}
export function sculptBeard(kind) {
  const s = new Sdf(); s.at(0); s.k = .016;
  if (kind === 'full') { s.ell([0, -.012, .05], [.066, .046, .052]).ell([0, -.055, .066], [.046, .05, .036]).ell([0, .014, .096], [.036, .009, .014], null, .008); for (const x of [1, -1]) s.cone([x * .066, .055, .02], [x * .05, -.02, .045], .015, .024, .014).cone([x * .02, -.07, .066], [x * .012, -.125, .07], .026, .010, .012); s._push(0, [0, -.005, .118], null, [.022, .009, .03], 0, 0, .008, true); }
  else if (kind === 'horseshoe') { s.cone([-.026, .013, .097], [.026, .013, .097], .0085, .0085, .006); for (const x of [1, -1]) s.cone([x * .026, .012, .096], [x * .035, -.034, .080], .0085, .0075, .006); }
  else if (kind === 'goatee') { s.ell([0, -.034, .086], [.022, .022, .016]).cone([0, -.045, .088], [0, -.075, .092], .013, .005, .008); }
  s.mod = (x, y, z, d) => d - .002 * Math.sin(x * 260 + Math.sin(y * 40) * 2);
  return meshSdf(s, [-.11, -.15, -.02], [.11, .09, .15], .0068);
}
export function furMod(regions, amp = .016) {
  return (x, y, z, d) => { let a = 0; for (const r of regions) a = Math.max(a, r(x, y, z)); return a > 0 && d < .06 ? d - a * (amp * .55 + amp * noise(x, y, z)) : d; };
}
export function sculptLumps(list, bounds, cell = .008, mod) { const s = new Sdf(); s.at(0); s.k = .012; list(s); s.mod = mod; return meshSdf(s, bounds[0], bounds[1], cell); }
