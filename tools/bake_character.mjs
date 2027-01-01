// Sculpts the shared body and head once and saves them to models/body.json. Run again after changing js/character/shapes.js:
//   node tools/bake_character.mjs
import { register } from 'node:module'; import { writeFileSync } from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three.module.min.js', import.meta.url).href)}, shortCircuit: true } : n(s, c); }`));
const { meshSdf, fieldOf } = await import('../js/model/sdf.js'), { bodySculpt, headSculpt, BODY_BOX, HEAD_BOX } = await import('../js/character/shapes.js');

const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]];
/** Slide every point of `from` onto another sculpt, keeping the points evenly spread, so one mesh can be any of them. */
function wrap(P, idx, sculpt, span) {
  const n = P.length / 3, F = fieldOf(sculpt), Q = Float32Array.from(P), ao = new Float32Array(n), nb = new Uint16Array(n); for (const i of idx) nb[i] += 2;
  const land = (steps, cap) => { for (let v = 0; v < n; v++) { let x = Q[v * 3], y = Q[v * 3 + 1], z = Q[v * 3 + 2]; const near = F.near(x, y, z, cap * steps + .03), h = .0015; for (let s = 0; s < steps; s++) { const d = near(x, y, z); if (Math.abs(d) < 1e-5) break; let a = near(x + h, y, z) - near(x - h, y, z), b = near(x, y + h, z) - near(x, y - h, z), c = near(x, y, z + h) - near(x, y, z - h); const l = Math.hypot(a, b, c) || 1, k = Math.max(-cap, Math.min(cap, d)) / l; x -= a * k; y -= b * k; z -= c * k; } Q[v * 3] = x; Q[v * 3 + 1] = y; Q[v * 3 + 2] = z; } };
  const ease = (rounds) => { let D = Q.map((q, i) => q - P[i]); for (let r = 0; r < rounds; r++) { const S = new Float32Array(n * 3); for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = idx[t + e] * 3, b = idx[t + (e + 1) % 3] * 3; for (let c = 0; c < 3; c++) { S[a + c] += D[b + c]; S[b + c] += D[a + c]; } } D = D.map((d, i) => d * .4 + S[i] * .6 / (nb[(i / 3) | 0] || 1)); } for (let i = 0; i < Q.length; i++) Q[i] = P[i] + D[i]; };
  for (let pass = 0; pass < 7; pass++) { land(3, span); ease(pass < 4 ? 14 : 4); } land(6, span);
  // creases
  const N = normals(Q, idx); for (let v = 0; v < n; v++) { const x = Q[v * 3], y = Q[v * 3 + 1], z = Q[v * 3 + 2], a = N[v * 3], b = N[v * 3 + 1], c = N[v * 3 + 2], g = F.near(x, y, z, .07); let o = 0; for (const [r, w] of [[.012, 14], [.03, 8], [.06, 4]]) o += Math.max(0, r - g(x + a * r, y + b * r, z + c * r)) * w; ao[v] = Math.max(.25, 1 - o * 1.35); }
  return { pos: Q, ao };
}
function normals(P, idx) { const N = new Float32Array(P.length); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i + k] += n[k]; } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
function pack(name, sculpt, mid, box, cell, span, skin) {
  const t0 = Date.now(), g = meshSdf(sculpt(...mid), ...box, cell, { skin, ao: false }), P = g.attributes.position.array, idx = Uint16Array.from(g.index.array), n = P.length / 3; if (n > 65535) throw 'too many points: ' + n;
  const put = (Q) => { const q = new Uint16Array(Q.length); for (let i = 0; i < Q.length; i++) q[i] = Math.round(Math.max(0, Math.min(1, (Q[i] - box[0][i % 3] + .1) / (box[1][i % 3] - box[0][i % 3] + .2))) * 65535); return b64(q); };
  const out = { n, lo: box[0].map((v) => v - .1), size: box[1].map((v, i) => v - box[0][i] + .2), tri: b64(idx), rest: put(P), corners: CORNERS.map(([m, f]) => { const w = wrap(P, idx, sculpt(m, f), span); let off = 0; const F = fieldOf(sculpt(m, f)); for (let v = 0; v < n; v += 7) off = Math.max(off, Math.abs(F(w.pos[v * 3], w.pos[v * 3 + 1], w.pos[v * 3 + 2]))); console.log(name, m, f, 'worst miss', (off * 1000).toFixed(2), 'mm'); return { pos: put(w.pos), ao: b64(Uint8Array.from(w.ao, (a) => a * 255)) }; }) };
  if (skin) { out.bone = b64(Uint8Array.from(g.attributes.skinIndex.array)); out.weight = b64(Uint8Array.from(g.attributes.skinWeight.array, (w) => Math.round(w * 255))); }
  console.log(name, n, 'points', idx.length / 3, 'triangles', Date.now() - t0, 'ms'); return out;
}
const only = process.argv[2], data = { body: pack('body', bodySculpt, [.5, .42], BODY_BOX, .0125, .02, true), head: pack('head', headSculpt, [.4, .3], HEAD_BOX, .0042, .008, false) };
writeFileSync(new URL('../models/body.json', import.meta.url), JSON.stringify(data)); console.log('models/body.json', (JSON.stringify(data).length / 1024).toFixed(0), 'KB');
