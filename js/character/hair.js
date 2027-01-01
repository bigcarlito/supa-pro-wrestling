// Short hair and beards: thin copies of the scalp, one above the other, each showing only the strands that reach that high.
import * as THREE from 'three';
import { toon } from '../model/toon.js';
import { onScalp } from './human.js';
import { clamp, step } from './mesh.js';

/** How long hair is, in metres, at a spot on the plain head (x is always positive), and which way it is combed. */
const cap = (x, y, z) => onScalp(x, y, z), up = (y) => step(14.6, 15.3, y);
export const HAIR = {
  bald: { label: 'Bald' },
  buzz: { label: 'Buzz cut', len: (x, y, z) => .0035 * cap(x, y, z), layers: 5 },
  crop: { label: 'Short', len: (x, y, z) => (.006 + .016 * up(y)) * cap(x, y, z), comb: [0, -.1, .25], layers: 14 },
  slick: { label: 'Slicked back', len: (x, y, z) => (.006 + .020 * up(y)) * cap(x, y, z), comb: [0, -.15, -.95], layers: 14 },
  flattop: { label: 'Flat top', len: (x, y, z) => (.005 + .034 * step(14.9, 15.35, y)) * cap(x, y, z), comb: [0, .9, 0], layers: 20, flat: 15.84 * 1 },
  mohawk: { label: 'Mohawk', len: (x, y, z) => .070 * step(.19, .10, x) * step(14.1, 15.2, y) * cap(x, y, z), comb: [0, .5, -.35], layers: 30 },
};
export const BEARDS = {
  none: { label: 'Clean' }, stubble: { label: 'Stubble' },
  beard: { label: 'Beard', len: (x, y, z, lip) => .011 * step(14.5, 14.2, y) * step(.35, .8, z) * (1 - step(.02, .2, lip)) * step(13.52, 13.72, y + .25 * (z - .8)) * (y > 14.12 && x < .36 && z > 1.2 ? .45 * step(14.33, 14.27, y) : 1) * (x < .42 && y > 14.0 && y < 14.16 && z > 1.2 ? .15 : 1), comb: [0, -.7, .1], layers: 12 },
  stache: { label: 'Mustache', len: (x, y, z, lip) => .012 * step(.085, .045, Math.abs(y - 14.245 + x * .22)) * step(.36, .27, x) * (1 - step(.3, .7, lip)) * step(1.1, 1.25, z), comb: [.5, -.8, .1], layers: 10 },
};

export class Shells {
  constructor(ch, style, color) {
    const H = ch.human, R = H.rest, n = H.n, len = new Float32Array(n); for (let v = 0; v < n; v++) if (R[v * 3 + 1] > 13.2 && Math.abs(R[v * 3]) < 1.1 && !H.inside[v]) len[v] = Math.max(0, style.len(Math.abs(R[v * 3]), R[v * 3 + 1], R[v * 3 + 2], H.lip[v] / 255));
    const map = new Map(), tri = []; for (let t = 0; t < H.idx.length; t += 3) { const T = [0, 1, 2].map((k) => H.idx[t + k]); if (Math.max(...T.map((v) => len[v])) < 4e-4) continue; for (const v of T) { if (!map.has(v)) map.set(v, map.size); tri.push(map.get(v)); } }
    this.ch = ch; this.v = [...map.keys()]; this.len = len; const m = this.v.length, L = this.layers = style.layers, N = m * L, g = this.geo = new THREE.BufferGeometry(), root = new Float32Array(N * 3), h = new Float32Array(N), lens = new Float32Array(N), most = this.v.reduce((a, v) => Math.max(a, len[v]), 0), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), ix = [];
    for (let l = 0; l < L; l++) { this.v.forEach((v, i) => { const o = l * m + i; for (let k = 0; k < 3; k++) root[o * 3 + k] = R[v * 3 + k]; h[o] = (l + .5) / L; lens[o] = Math.min(1, len[v] / Math.min(most, .012)); for (let k = 0; k < 4; k++) { si[o * 4 + k] = ch.si[v * 4 + k]; sw[o * 4 + k] = ch.sw[v * 4 + k]; } }); for (const i of tri) ix.push(i + l * m); }
    for (const [k, a, s] of [['position', new Float32Array(N * 3), 3], ['normal', new Float32Array(N * 3), 3], ['root', root, 3], ['high', h, 1], ['len', lens, 1], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(ix); this.comb = style.comb || [0, 0, 0]; this.flat = style.flat;
    const mat = this.mat = toon({ color, ao: false, spec: .10, rim: .25, soft: .12 }), was = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => {
      was(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 root; attribute float high; attribute float len; varying vec3 vRoot; varying float vHigh; varying float vLen;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoot = root; vHigh = high; vLen = len;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vRoot; varying float vHigh; varying float vLen;
        vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
        void main() {
          float strand = 0.0, tone = 0.0; { vec3 q = vRoot * 26.0, c = floor(q); float best = 9.0; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) { vec3 b = c + vec3(i, j, k), r = h33(b); float d = length(b + r - q); if (d < best) { best = d; tone = r.x; strand = r.y; } }
            float tall = .55 + .45 * strand; if (vLen < .06 + .42 * tone || vHigh > tall || (vHigh > .12 && best > .78 * sqrt(1.0 - vHigh / tall) + .08)) discard; }`).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= (.42 + .62 * vHigh) * (.82 + .36 * tone);');
    }; mat.customProgramCacheKey = () => 'toonHair'; mat.side = THREE.DoubleSide;
    this.mesh = ch.plain(g, mat); this.mesh.userData.noShadow = true; this.objects = [this.mesh];
  }
  fit() {
    const { ch, v, layers: L, comb } = this, { pos, nor } = ch, A = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, m = v.length; let top = -1e9; if (this.flat) { for (const q of v) top = Math.max(top, pos[q * 3 + 1]); top += .014; }
    v.forEach((q, i) => { const a = q * 3, l = this.len[q], sx = Math.sign(ch.human.rest[a]) || 1, n = [nor[a], nor[a + 1], nor[a + 2]]; for (let j = 0; j < L; j++) { const o = (j * m + i) * 3, h = (j + .5) / L, d = l * h, b = h * .9, x = n[0] * (1 - b * .55) + comb[0] * sx * b, y = n[1] * (1 - b * .55) + comb[1] * b, z = n[2] * (1 - b * .55) + comb[2] * b, k = Math.hypot(x, y, z) || 1; A[o] = pos[a] + x / k * d; A[o + 1] = pos[a + 1] + y / k * d; if (this.flat) A[o + 1] = Math.min(A[o + 1], Math.max(top - .0006 * (L - j), pos[a + 1])); A[o + 2] = pos[a + 2] + z / k * d + n[2] * .0006; N[o] = x / k * .5 + n[0] * .5; N[o + 1] = y / k * .5 + n[1] * .5; N[o + 2] = z / k * .5 + n[2] * .5; } });
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
