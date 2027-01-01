// The body and head every built character is made from, as sculpts that change smoothly with muscle and fat.
// Only used by tools/bake_character.mjs, which turns them into models/body.json.
import * as THREE from 'three';
import { Sdf } from '../model/sdf.js';
import { B, buildSkeleton, setBind } from '../model/skeleton.js';

const mix = (a, b, t) => a + (b - a) * t;
export const SHOULDER = 1.12;
export const BODY_BOX = [[-.95, -.03, -.50], [.95, 1.69, .62]], HEAD_BOX = [[-.15, -.10, -.15], [.15, .245, .16]];

/** m: muscle, f: fat, each 0 to 1. Deliberately past what a real body can do. */
export function bodySculpt(m, f) {
  const bones = buildSkeleton(SHOULDER), root = new THREE.Object3D(); root.add(bones[0]); setBind(bones); root.updateMatrixWorld(true);
  const s = new Sdf(), at = (n) => s.at(B[n], bones[B[n]].matrixWorld), sh = SHOULDER, cut = m * (1 - .75 * f); // cut: how sharply the muscles stand apart
  const arm = .80 + .62 * m + .40 * f, chest = .86 + .26 * m + .26 * f, waist = .88 + .06 * m + .36 * f, leg = .84 + .36 * m + .36 * f, k = mix(.030, .014, cut); s.k = .03;
  // pelvis, seat
  at('hips').ell([0, 0, 0], [.150 * (.94 + .06 * m + .34 * f), .115, .102 * (.95 + .42 * f)]).ell([0, -.085, -.004], [.066, .055, .056]);
  for (const x of [1, -1]) s.ell([x * .078, -.050, -.046 - .012 * m - .03 * f], [.082 * (1 + .30 * f), .092 * (1 + .1 * f), .066 * (1 + .25 * m + .5 * f)], null, .026);
  // waist, belly, love handles
  at('spine').ell([0, .03, 0], [.138 * waist, .15, .096 * waist]);
  s.ell([0, mix(.06, .048, f), .02 + .10 * f], [mix(.10, .255, f), mix(.10, .196, f), mix(.06, .225, f) * (1 - .10 * m)], [6, 0, 0], mix(.03, .075, f));
  for (const x of [1, -1]) {
    for (let i = 0; i < 4; i++) s.ell([x * .036, .112 - i * .056, mix(.080, .084, m)], [.036, .029, mix(.008, .034, cut)], null, .010); // the six-pack, which fat swallows
    s.ell([x * .108 * waist, .035, .012], [.042 + .012 * m, .105, .070], [0, 0, x * -8], .022);
    s.ell([x * .135, -.050, -.005], [mix(.02, .105, f), mix(.03, .070, f), mix(.04, .125, f)], null, mix(.02, .05, f));
  }
  // ribs, pecs, lats, traps
  at('chest').ell([0, .05, -.004], [.168 * chest, .17, .114 * chest]);
  for (const x of [1, -1]) {
    const pc = .78 + .62 * m + .30 * f, sag = .045 * f * (1 - .5 * m);
    s.ell([x * .088 * sh, .122 - sag, .062 * chest], [.116 * sh, .084 + .012 * m, .050 * pc], [-10 + 14 * f, x * 16, x * 20], k).cone([x * .10 * sh, .150, .048 * chest], [x * .185 * sh, .165, .012], .042 * chest, .040 * chest, .034);
    s.ell([x * .100 * sh, .074 - sag * 1.3, .078 * chest], [.080 * sh, .036 * pc, .034 * pc], [4, x * 20, x * 10], mix(.026, .016, cut));
    s.ell([x * (.140 + .030 * m) * sh, .035, -.030], [.048 + .030 * m + .02 * f, .155, .062 + .018 * m + .02 * f], [0, 0, x * (-13 - 7 * m)], .02); // lats: the V
    s.ell([x * .082 * sh, .12, -.074 * chest], [.086, .11, .042 + .014 * m], [0, 0, x * 12], .02);
    s.ell([x * .055, .005, -.088 * chest], [.040, .12, .020 + .018 * m], null, .016);
    for (let i = 0; i < 3; i++) s.ell([x * (.118 * chest - i * .005), -.015 - i * .036, .060 * chest - i * .004], [.028, .016, mix(.006, .022, cut)], [0, x * 40, x * 20], .014);
  }
  at('neck').cone([0, -.03, -.004], [0, .050, -.002], .062 + .022 * m + .020 * f, .060 + .016 * m + .018 * f, .035);
  for (const [cl, ar, fo, th, si, ft, x] of [['clavL', 'armL', 'foreL', 'thighL', 'shinL', 'footL', 1], ['clavR', 'armR', 'foreR', 'thighR', 'shinR', 'footR', -1]]) {
    at(cl).cone([-x * .022, .066 + .022 * m, -.024], [x * .128 * sh, .020 + .012 * m, -.012], .046 + .026 * m + .014 * f, .044 + .012 * m + .008 * f, .035);
    at(ar).ell([x * .012, -.030, .0], [.070 * arm, .088 + .030 * m + .014 * f, .074 * arm], [0, 0, x * -8], mix(.028, .015, cut));
    s.cone([0, -.02, 0], [0, -.29, 0], .046 * arm, .039 * (arm * .6 + .4), .02);
    s.ell([x * .004, -.160, .022 * arm], [.043 * arm, .070 + .012 * m, mix(.036, .050, m) * arm], null, mix(.016, .009, cut)).ell([x * .010, -.145, -.026 * arm], [.045 * arm, .094, .044 * arm], null, mix(.018, .010, cut));
    at(fo).cone([0, 0, 0], [0, -.265, 0], .040 * (.35 + .65 * arm), .031 * (.55 + .45 * arm), .02).ell([x * .012, -.072, .006], [.044 * arm, .086, .046 * arm], null, .016);
    at(th).cone([0, 0, 0], [0, -.42, 0], .102 * leg, .058 * (.3 + .7 * leg), .025);
    s.ell([x * .024, -.17, .026], [.078 * leg, .175, .074 * leg], [0, 0, x * 5], mix(.022, .014, cut)).ell([-x * .027, -.295, .034], [.035 * leg, .070, .036 * leg], null, mix(.016, .009, cut)).ell([x * .040, -.285, .028], [.034 * leg, .08, .037 * leg], null, mix(.016, .009, cut));
    s.ell([0, -.21, -.034], [.072 * leg, .155, .064 * leg], null, .02);
    at(si).cone([0, 0, 0], [0, -.42, 0], .055 * (.3 + .7 * leg), .045, .02).ell([0, .006, .034], [.040, .044, .030], null, .012);
    s.ell([x * .014, -.112, -.030], [.046 * leg, .095, .054 * leg], null, .014).ell([-x * .016, -.128, -.026], [.041 * leg, .095, .052 * leg], null, .014);
    s.cone([0, -.15, -.006], [0, -.40, 0], .066 * (.45 + .55 * leg), .054, .012).ell([0, -.150, -.006], [.072 * (.45 + .55 * leg), .020, .074 * (.45 + .55 * leg)], null, .006); // boots
    at(ft).cone([0, 0, -.018], [0, -.028, .125], .055, .045, .02).ell([0, -.03, -.03], [.048, .05, .05], null, .01).box([0, -.066, .05], [.050, .014, .135], .012, null, .006);
  }
  return s;
}

/** The slit of the mouth, and how far it reaches to each side. Everything about the lips hangs on these. */
export const MOUTH = { y: -.006, w: .031 }, EYE = { x: .0345, y: .082, z: .0785, r: .0185 };
export const slit = (x) => MOUTH.y + .0006 * Math.cos(Math.min(1, Math.abs(x) / MOUTH.w) * Math.PI) - .0015;

/** jaw and brow grow with muscle, cheeks and chins with fat. */
export function headSculpt(m, f) {
  const s = new Sdf(); s.at(0); s.k = .02;
  s.ell([0, .125, -.012], [.082, .096, .098]).ell([0, .055, .020], [.067 + .010 * f, .086, .072]);
  s.ell([0, -.006, .030], [mix(.052, .068, m) + .012 * f, .040, .058], null, .020).ell([0, -.040, .071], [mix(.026, .042, m) + .008 * f, .022, .026 + .007 * m], null, .016); // jaw, chin
  for (const x of [1, -1]) {
    s.ell([x * (.046 + .012 * m), -.014, .022], [.020, .026, .036], null, .018); // jaw corners
    s.ell([x * .046, .050, .058], [.022 + .010 * f, .017 + .012 * f, .024 + .006 * f], null, .016); // cheekbones
    s.ell([x * .050, .006, .046], [mix(.008, .040, f), mix(.010, .036, f), mix(.014, .040, f)], null, .016); // jowls
    s.ell([x * .034, .112, .072], [.030, .012 + .004 * m, .024 + .008 * m], [0, x * 14, x * 4], .012); // brow ridge
    s._push(0, [x * EYE.x, EYE.y, EYE.z + .016], null, [.0235, .0170, .024], 0, 0, .010, true);
    s.ell([x * .085, .070, -.008], [.011, .027, .019], [0, x * 18, 0], .006).cutEll([x * .095, .073, -.002], [.006, .016, .009], [0, x * 18, 0], .006);
  }
  s.cone([0, .094, .088], [0, .047, .109], .0088, .0132, .010); // nose
  for (const x of [1, -1]) s.ell([x * .0120, .041, .100], [.0088, .0080, .0115], null, .005);
  s.ell([0, MOUTH.y + .004, .078], [.040, .026, .026], null, .016); // the muzzle under the lips
  s.ell([0, -.052 - .006 * f, .030], [mix(.030, .070, f), mix(.014, .034, f), mix(.030, .058, f)], null, .018); // double chin
  return s;
}
