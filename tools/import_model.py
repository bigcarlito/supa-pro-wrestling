"""Turn a rigged GLB (Mixamo bone names, T or A pose, facing +Z) into a wrestler the game can load.

  python3 tools/import_model.py in.glb models/name [--size 1024] [--solid-head]

Writes name.json (mesh, weights on the game's bones, joint positions, hand shapes), name.jpg (colour) and name-n.jpg (normals).
Then add  model: 'name'  to a wrestler in js/data/roster.js. If the mouth or hair
stretches when the head tips, import again with --solid-head. Aim for about
10,000 to 20,000 triangles: heavier meshes should be simplified first (tools/simplify_model.mjs). Needs numpy and Pillow."""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]; size = int(sys.argv[sys.argv.index('--size') + 1]) if '--size' in sys.argv else 1024
raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + n]); BIN = raw[28 + n:]
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * c
    x = np.ndarray((a['count'], c), t, BIN, o, (st, t.itemsize)).astype(np.float64)
    return x / np.iinfo(t).max if a.get('normalized') else x
def img(i): v = G['bufferViews'][G['images'][G['textures'][i]['source']]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(BIN[o:o + v['byteLength']])).convert('RGB').resize((size, size), Image.LANCZOS)

# joints, in the pose the mesh was bound in
skin = G['skins'][0]; name = [G['nodes'][j]['name'].split(':')[-1].replace('mixamorig', '') for j in skin['joints']]; J = {s: np.linalg.inv(m.reshape(4, 4).T)[:3, 3] for s, m in zip(name, acc(skin['inverseBindMatrices']))}
P, N, U, I, W, T = [], [], [], [], [], []; base = 0
for m in G['meshes']:
    for p in m['primitives']:
        a = p['attributes']; P.append(acc(a['POSITION'])); N.append(acc(a['NORMAL'])); U.append(acc(a['TEXCOORD_0'])); I.append(acc(a['JOINTS_0']).astype(int)); W.append(acc(a['WEIGHTS_0'])); T.append(acc(p['indices']).astype(int).ravel() + base); base += len(P[-1])
P, N, U, I, W, T = map(np.concatenate, (P, N, U, I, W, T)); full = np.zeros((len(P), len(name))); np.add.at(full, (np.arange(len(P))[:, None], I), W); full /= full.sum(1, keepdims=True)

# weights: many bones down to the game's nineteen
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']; g = np.zeros((len(P), 19))
def to(s):
    side = 'L' if s.startswith('Left') else 'R'; r = s.replace('Left', '').replace('Right', '')
    if s in ('Hips', 'Neck'): return [(s.lower(), 1)]
    if s.startswith('Head'): return [('head', 1)]
    if s == 'Spine': return [('spine', 1)]
    if s == 'Spine1': return [('spine', .5), ('chest', .5)]
    if s.startswith('Spine'): return [('chest', 1)]
    for k, v in (('Shoulder', 'clav'), ('Arm', 'arm'), ('ForeArm', 'fore'), ('Hand', 'hand'), ('UpLeg', 'thigh'), ('Leg', 'shin'), ('Foot', 'foot'), ('Toe', 'foot')):
        if r == k or (k in ('Hand', 'Toe') and r.startswith(k)): return [(v + side, 1)]
    raise SystemExit('unknown bone ' + s)
# extra bones the rigger added (feathers, braids, cuffs) move with whatever they hang from
known = lambda s: s in ('Hips', 'Neck') or s.startswith(('Head', 'Spine', 'Left', 'Right')); up = {c: i for i, nd in enumerate(G['nodes']) for c in nd.get('children', [])}
def owner(j):
    while not known(G['nodes'][j]['name'].split(':')[-1]): j = up[j]
    return G['nodes'][j]['name'].split(':')[-1]
own = [owner(j) for j in skin['joints']]
for i, s in enumerate(own):
    for b, k in to(s): g[:, BONES.index(b)] += full[:, i] * k
if '--solid-head' in sys.argv:  # some riggers tie big hair and beards to the chest: hand the face, and all that is well above the shoulders, to the head
    sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); ny = J['Neck'][1]; hh = P[:, 1].max() - ny; x, y, z = P[:, 0], P[:, 1], P[:, 2] - J['Neck'][2]
    face = sm(ny - .11 * hh, ny + .05 * hh, y) * sm(.05 * hh, .2 * hh, z) * sm(.5 * hh, .38 * hh, np.abs(x)); s = np.maximum(face, sm(ny + .2 * hh, ny + .4 * hh, y))[:, None]; g = g * (1 - s); g[:, BONES.index('head')] += s[:, 0]
top = np.argsort(-g, 1)[:, :4]; tw = np.take_along_axis(g, top, 1); tw /= tw.sum(1, keepdims=True)

# hand shapes: curl the fingers toward the palm, keep the difference
unit = lambda v: v / np.linalg.norm(v)
def rot(ax, a): x, y, z = ax; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
hands, morphs = {}, {}
for S, s in (('Left', 'L'), ('Right', 'R')):
    h = S + 'Hand'; f = unit(J[h + 'Middle1'] - J[h]); a = J[h + 'Index1'] - J[h + 'Pinky1']; a = unit(a - f * (a @ f)); palm = np.cross(f, a) * (1 if s == 'L' else -1); hands[s] = [f.tolist(), a.tolist()]
    for kind, bend, th in (('fist', (72, 92, 62), (28, 34, 40)), ('grip', (34, 46, 34), (10, 16, 16))):
        M = {}
        for F in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
            R, t = np.eye(3), np.zeros(3)
            for k in range(3):
                j = f'{h}{F}{k + 1}'
                if j not in J: continue
                nxt = J.get(f'{h}{F}{k + 2}'); d = unit(nxt - J[j]) if nxt is not None else d
                aim = unit(palm - a * .9 + f * .1) if F == 'Thumb' else palm; ax = unit(np.cross(d, aim)); r = rot(ax, np.radians((th if F == 'Thumb' else bend)[k]))
                t = R @ (J[j] - r @ J[j]) + t; R = R @ r; M[j] = (R, t)
        dp, dn = np.zeros_like(P), np.zeros_like(N)
        for j, (R, t) in M.items(): w = full[:, name.index(j)][:, None]; dp += w * (P @ R.T + t - P); dn += w * (N @ R.T - N)
        morphs[kind + s] = (dp, dn)

b64 = lambda x, t: base64.b64encode(np.ascontiguousarray(x).astype(t).tobytes()).decode(); lo, hi = P.min(0), P.max(0); H = hi[1] - lo[1]
def sparse(d): dp, dn = d; i = np.where(np.abs(dp).max(1) > 1e-5 * H)[0]; return {'i': b64(i, '<u2'), 'p': b64(dp[i], '<f4'), 'n': b64(np.clip(dn[i], -2, 2) * 16000, '<i2')}
assert len(P) < 65536, 'too many vertices'
json.dump({'n': len(P), 'lo': lo.tolist(), 'hi': hi.tolist(), 'pos': b64(np.round((P - lo) / (hi - lo) * 65535), '<u2'), 'nor': b64(np.clip(N, -1, 1) * 32767, '<i2'), 'uv': b64(U, '<f4'), 'bone': b64(top, 'u1'), 'weight': b64(np.round(tw * 65535), '<u2'), 'tri': b64(T, '<u2'),
    'joints': {k: np.round(v, 5).tolist() for k, v in J.items() if known(k) and 'Hand' not in k or k.endswith('Hand')}, 'hands': hands, 'morphs': {k: sparse(v) for k, v in morphs.items()}}, open(out + '.json', 'w'))
mat = G['materials'][0]; img(mat['pbrMetallicRoughness']['baseColorTexture']['index']).save(out + '.jpg', quality=88)
if 'normalTexture' in mat: img(mat['normalTexture']['index']).save(out + '-n.jpg', quality=88)
print(len(P), 'vertices', len(T) // 3, 'triangles')
