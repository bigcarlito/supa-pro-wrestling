"""Turn the animations in a GLB (Mixamo bone names, Meshy or Mixamo) into motions every wrestler can play.

  python3 tools/import_motion.py in.glb models/motions.json Name_In_File=name[:start-end] ...
  python3 tools/import_motion.py in.glb          lists what is inside

Keeps only how each of the game's bones is turned, where the hips go and how high the feet are, so one
motion fits any body. Motions already in the output file stay unless they are named again. Needs numpy."""
import base64, json, os, struct, sys
import numpy as np

src = sys.argv[1]; raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + n]); BIN = raw[28 + n:]
NC = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; FPS = 30
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; c = NC[a['type']]; assert a['componentType'] == 5126, 'expected float tracks'
    return np.ndarray((a['count'], c), '<f4', BIN, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or 4 * c, 4)).astype(float)
anims = {a['name']: a for a in G['animations']}
length = lambda a: max(G['accessors'][s['input']]['max'][0] for s in a['samplers'])
if len(sys.argv) < 3:
    for k, a in anims.items(): print(f'{k:32s} {length(a):5.2f} s')
    sys.exit()
out = sys.argv[2]
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
FROM = ['Hips', 'Spine', 'Spine2', 'Neck', 'Head'] + [s + b for s in ('Left', 'Right') for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand')] + [s + b for s in ('Left', 'Right') for b in ('UpLeg', 'Leg', 'Foot')]
TIP = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'Hand': 'HandMiddle1', 'UpLeg': 'Leg', 'Leg': 'Foot'}
nodes = G['nodes']; short = lambda i: nodes[i].get('name', '').split(':')[-1]; up = {c: i for i, d in enumerate(nodes) for c in d.get('children', [])}; idx = {short(i): i for i in range(len(nodes))}
order = []
def walk(i): order.append(i); [walk(c) for c in nodes[i].get('children', [])]
[walk(i) for i in G['scenes'][0]['nodes']]

def mat(q):  # xyzw, (...,4) to (...,3,3)
    q = q / np.linalg.norm(q, axis=-1, keepdims=True); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(q.shape[:-1] + (3, 3))
def quat(m):
    K = np.empty(m.shape[:-2] + (4, 4)); a = lambda i, j: m[..., i, j]
    K[..., 0, :] = np.stack([a(0, 0) - a(1, 1) - a(2, 2), a(0, 1) + a(1, 0), a(0, 2) + a(2, 0), a(2, 1) - a(1, 2)], -1); K[..., 1, :] = np.stack([a(0, 1) + a(1, 0), a(1, 1) - a(0, 0) - a(2, 2), a(1, 2) + a(2, 1), a(0, 2) - a(2, 0)], -1)
    K[..., 2, :] = np.stack([a(0, 2) + a(2, 0), a(1, 2) + a(2, 1), a(2, 2) - a(0, 0) - a(1, 1), a(1, 0) - a(0, 1)], -1); K[..., 3, :] = np.stack([a(2, 1) - a(1, 2), a(0, 2) - a(2, 0), a(1, 0) - a(0, 1), a(0, 0) + a(1, 1) + a(2, 2)], -1)
    return np.linalg.eigh(K)[1][..., -1]
def turn(a, b):  # shortest turn from a to b
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

# the pose the body was bound in: where each joint is and how it is turned
skin = G['skins'][0]; rest, ibm = {}, acc(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
for j, m in zip(skin['joints'], ibm): M = np.linalg.inv(m); R = M[:3, :3]; rest[short(j)] = (R / np.linalg.norm(R, axis=0), M[:3, 3])
p0 = lambda s: rest[s][1]
ALIGN = {}
for b, s in zip(BONES, FROM):
    side = s[:4] if s.startswith('Left') else s[:5] if s.startswith('Right') else ''; part = s[len(side):]
    if side and part in TIP: ALIGN[b] = turn(np.array([0, -1., 0]), p0(side + TIP[part]) - p0(s))
    elif part == 'Foot': d = p0(side + 'ToeBase') - p0(s); a = np.arctan2(d[0], d[2]); ALIGN[b] = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    else: ALIGN[b] = np.eye(3)
leg = np.mean([np.linalg.norm(p0(s + 'UpLeg') - p0(s + 'Leg')) + np.linalg.norm(p0(s + 'Leg') - p0(s + 'Foot')) for s in ('Left', 'Right')]); ankle = np.mean([p0(s + 'Foot')[1] for s in ('Left', 'Right')]); PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17]
floor0 = min(p0(s + 'ToeBase')[1] for s in ('Left', 'Right')); print(f'leg {leg:.3f} ankle {ankle:.3f} toe joint {floor0:.3f}')

def sample(name, a0, a1):
    a = anims[name]; end = length(a); a1 = min(a1 or end, end); T = np.linspace(a0, a1, max(2, round((a1 - a0) * FPS) + 1)); tr = {}
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; t, v = acc(s['input'])[:, 0], acc(s['output']); 
        if c['target']['path'] == 'rotation':
            for i in range(1, len(v)):
                if v[i] @ v[i - 1] < 0: v[i] *= -1
        tr[c['target']['node'], c['target']['path']] = np.stack([np.interp(T, t, v[:, k]) for k in range(v.shape[1])], -1)
    N = len(T); R, P, S = {}, {}, {}
    for i in order:
        d = nodes[i]; get = lambda p, dv: tr.get((i, p), np.tile(d.get(p, dv), (N, 1)).astype(float)); r, t, s = mat(get('rotation', [0, 0, 0, 1])), get('translation', [0, 0, 0]), get('scale', [1, 1, 1]); u = up.get(i)
        if u is None: R[i], P[i], S[i] = r, t, s
        else: R[i] = R[u] @ r; P[i] = P[u] + np.einsum('nij,nj->ni', R[u], S[u] * t); S[i] = S[u] * s
    return T, R, P

lib = json.load(open(out)) if os.path.exists(out) else {}
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
for spec in sys.argv[3:]:
    name, as_ = spec.split('='); as_, _, cut = as_.partition(':'); a0, a1 = (float(x) if x else 0 for x in cut.split('-')) if cut else (0, 0)
    T, R, P = sample(name, a0, a1); N = len(T); W = np.stack([R[idx[s]] @ rest[s][0].T @ ALIGN[b] for b, s in zip(BONES, FROM)], 1)
    W[:, 1] = mat((lambda a, b: a + b * np.sign((a * b).sum(-1, keepdims=True)))(quat(R[idx['Spine']] @ rest['Spine'][0].T), quat(R[idx['Spine1']] @ rest['Spine1'][0].T)))  # three back bones onto two
    L = np.stack([W[:, i] if p < 0 else W[:, p].transpose(0, 2, 1) @ W[:, i] for i, p in enumerate(PARENT)], 1); q = quat(L)
    for i in range(1, N): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    hip = P[idx['Hips']]; clear = np.full(N, 9.)
    for b, s in ((15, 'Left'), (18, 'Right')):
        for z in (-.05, .15): clear = np.minimum(clear, (P[idx[s + 'Foot']] + W[:, b] @ np.array([0, -ankle, z * leg / .7]))[:, 1])
    clear -= np.percentile(clear, 10); clear[np.abs(clear) < .02 * leg] = 0
    move = np.stack([hip[:, 0] - hip[0, 0], clear, hip[:, 2] - hip[0, 2]], -1) / leg
    # how fast the ground goes by under the lowest foot, for a walk or run done on the spot
    F = np.stack([P[idx[s + 'Foot']] for s in ('Left', 'Right')]); k = F[:, :-1, 1].argmin(0); pace = -np.median((F[k, np.arange(1, N), 2] - F[k, np.arange(N - 1), 2]) * FPS) / leg
    grip = {}
    for h, s in (('L', 'Left'), ('R', 'Right')):
        c = np.mean([np.degrees(np.arccos(np.clip(np.einsum('ni,ni->n', *(x / np.linalg.norm(x, axis=-1, keepdims=True) for x in (P[idx[f'{s}Hand{f}2']] - P[idx[f'{s}Hand{f}1']], P[idx[f'{s}Hand{f}3']] - P[idx[f'{s}Hand{f}2']]))), -1, 1))) for f in ('Index', 'Middle', 'Ring')], 0); k, st = [], None
        for t, v in zip(T - T[0], c):
            w = 'fist' if v > (30 if st == 'fist' else 42) else 'open'
            if w != st: st = w; k.append([round(float(t), 2), w])
        grip[h] = k; print(h, 'curl', c.min().round(), c.max().round(), end=' ')
    lib[as_] = {'n': N, 'dur': round(float(T[-1] - T[0]), 3), 'q': b64(np.round(q * 32767).astype('<i2')), 'm': b64(move.astype('<f4')), 'hands': grip, 'pace': round(float(pace), 3)}
    print(f'{as_}: {T[-1] - T[0]:.2f}s  drift x {move[-1, 0]:.2f} z {move[-1, 2]:.2f}  widest {np.abs(move[:, [0, 2]]).max():.2f}  jump {clear.max() / leg:.2f} low {clear.min() / leg:.2f}  pace {pace:.2f}  turn {np.degrees(np.arctan2(W[-1, 0, 0, 2], W[-1, 0, 2, 2])):.0f}')
json.dump(lib, open(out, 'w'), separators=(',', ':')); print(out, round(os.path.getsize(out) / 1024), 'KB')
