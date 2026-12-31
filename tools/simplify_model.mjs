// Slim a heavy GLB before tools/import_model.py, keeping its texture and shading in place. Around 10,000 to 20,000 triangles is right.
// npm i --no-save @gltf-transform/core @gltf-transform/functions meshoptimizer && node tools/simplify_model.mjs in.glb out.glb 20000
import { NodeIO } from '@gltf-transform/core'; import { weld, compactPrimitive } from '@gltf-transform/functions'; import { MeshoptSimplifier as S } from 'meshoptimizer';
const [, , i, o, tris] = process.argv, io = new NodeIO(), d = await io.read(i); await S.ready; await d.transform(weld({}));
const p = d.getRoot().listMeshes()[0].listPrimitives()[0], pos = new Float32Array(p.getAttribute('POSITION').getArray()), uv = p.getAttribute('TEXCOORD_0').getArray(), nor = p.getAttribute('NORMAL').getArray(), n = pos.length / 3, A = new Float32Array(n * 5); for (let v = 0; v < n; v++) A.set([uv[v * 2], uv[v * 2 + 1], nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]], v * 5);
const idx = new Uint32Array(p.getIndices().getArray()); const [out, err] = S.simplifyWithAttributes(idx, pos, 3, A, 5, [6, 6, .3, .3, .3], null, +tris * 3, .5, []);
p.setIndices(p.getIndices().clone().setArray(out)); compactPrimitive(p); console.log(p.getAttribute('POSITION').getCount(), out.length / 3, 'err', err); await io.write(o, d);
