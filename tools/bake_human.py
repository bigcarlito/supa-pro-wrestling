"""Turn MakeHuman exports into models/human.json: one body in four extremes, with weights on the game's bones, hand shapes and face moves.

  python3 -I tools/bake_human.py bodies.zip targets.npz models/human.json

bodies.zip holds four OBJ exports of the same person, low or high weight and muscle. targets.npz is makehuman/data/targets.npz from
the makehuman 1.3.2 wheel on PyPI (shape changes for the same mesh). Needs numpy. Lengths here are MakeHuman's, in decimetres."""
import base64, io, json, sys, zipfile
import numpy as np

zp, tp, out = sys.argv[1:4]; Z = zipfile.ZipFile(zp); T = np.load(tp, allow_pickle=False); NB = 13380  # the skin comes first, then eyes, brows, teeth, tongue
def obj(n):
    v, vt, f, c = [], [], {}, ''
    for l in Z.read(n + '.obj').decode().splitlines():
        s = l.split()
        if not s: continue
        if s[0] == 'v': v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': vt.append([float(x) for x in s[1:3]])
        elif s[0] == 'g': c = s[1].split('.')[0]; f[c] = []
        elif s[0] == 'f': f[c].append([tuple(int(x) - 1 for x in t.split('/')[:2]) for t in s[1:]])
    return np.array(v), np.array(vt), f
raw = [obj(n) for n in ('low-weight-low-muscle', 'low-weight-high-muscle', 'high-weight-low-muscle', 'high-weight-high-muscle')]; (lean, VT, F), thin, heavy, big = raw[0], raw[1][0], raw[2][0], raw[3][0]; N = len(lean)
tri = lambda k: np.array([[q[0][0], q[i - 1][0], q[i][0]] for q in F[k] for i in range(2, len(q))]); skin = tri('base')
def target(n):
    i, d = T[f'targets/{n}.index'], T[f'targets/{n}.vector']; o = np.zeros((NB, 3)); k = i < NB; o[i[k]] = d[k] / 1000; return o
has = lambda n: f'targets/{n}.index' in T.files
unit = lambda v: v / np.linalg.norm(v)
ids = lambda k: np.unique(tri(k)); EYE, BROW, TEETH, TONGUE = ids('low-poly'), ids('eyebrow012'), ids('teeth_base'), ids('tongue01')

# ---- what is not skin moves with the skin near it
near_d = np.linalg.norm(lean[BROW][:, None] - lean[None, :NB], axis=2); bn = np.argsort(near_d, 1)[:, :6]; bw = 1 / (np.take_along_axis(near_d, bn, 1) + .01) ** 2; bw /= bw.sum(1, keepdims=True)
chin = np.where((lean[:NB, 1] < 13.86) & (lean[:NB, 1] > 13.45) & (lean[:NB, 2] > 1.0) & (np.abs(lean[:NB, 0]) < .3))[0]
def comps(vs, tr):
    p = {int(a): int(a) for a in vs}
    def fd(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for a, b, c in tr:
        a, b, c = int(a), int(b), int(c)
        if a in p and b in p: p[fd(b)] = fd(a)
        if b in p and c in p: p[fd(c)] = fd(b)
        if a in p and c in p: p[fd(c)] = fd(a)
    g = {}
    for a in p: g.setdefault(fd(a), []).append(a)
    return [np.array(x) for x in g.values()]
jawful = np.zeros(N); jawful[TONGUE] = 1; bite = lambda q: 14.113 + (1.36 - q[:, 2]) * .12  # how much each point of the mouth goes with the jaw: all below the bite, none above
for c in comps(TEETH, tri('teeth_base')): q = lean[c]; jawful[c] = np.clip(.5 + (bite(q) - q[:, 1]) / .03, 0, 1) if len(c) > 100 else float(q[:, 1].mean() < bite(q).mean())
def rigid(a, b):
    ca, cb = a.mean(0), b.mean(0); u, _, vt = np.linalg.svd((a - ca).T @ (b - cb)); d = np.sign(np.linalg.det(vt.T @ u.T)); R = vt.T @ np.diag([1, 1, d]) @ u.T; return R, cb - R @ ca
def whole(d, jaw=False, base=lean):
    """A change of the skin, carried over to brows, teeth and tongue."""
    o = np.zeros((N, 3)); o[:NB] = d; o[BROW] = (d[bn] * bw[:, :, None]).sum(1)
    if jaw: R, t = rigid(base[chin], base[chin] + d[chin]); k = np.concatenate([TEETH, TONGUE]); o[k] = (base[k] @ R.T + t - base[k]) * jawful[k, None]
    return o
def shaped(v, d):
    o = v.copy(); s = np.zeros((NB, 3))
    for n, w in d.items():
        for m in ([n.replace('*', 'l'), n.replace('*', 'r')] if '*' in n else [n]): s += target(m) * w
    o += whole(s); k = (lean[:NB, 1] > 13.9) & (lean[:NB, 2] > .7) & (np.abs(lean[:NB, 0]) < .5) & (lean[:NB, 1] < 15); m = s[k].mean(0); o[np.concatenate([EYE, TEETH, TONGUE])] += m; return o
# ---- the four extremes, past what MakeHuman's own sliders reach
MUS = {'torso/torso-muscle-dorsi-incr': .9, 'torso/torso-muscle-pectoral-incr': 1.1, 'torso/torso-vshape-incr': .6, 'measure/measure-neck-circ-incr': .9, 'measure/measure-shoulder-dist-incr': .7, 'armslegs/*-upperarm-muscle-incr': 1.5, 'armslegs/*-upperarm-shoulder-muscle-incr': 1.3, 'armslegs/*-lowerarm-muscle-incr': 1.4, 'armslegs/*-upperleg-muscle-incr': .8, 'armslegs/*-lowerleg-muscle-incr': .9, 'stomach/stomach-tone-incr': 1.6}
FAT = {'stomach/stomach-tone-decr': .3, 'measure/measure-waist-circ-incr': .6, 'measure/measure-hips-circ-incr': .3, 'buttocks/buttocks-volume-incr': .6, 'armslegs/*-upperarm-fat-incr': .9, 'armslegs/*-lowerarm-fat-incr': .7, 'armslegs/*-upperleg-fat-incr': .6, 'armslegs/*-lowerleg-fat-incr': .5, 'neck/neck-double-incr': 1, 'head/head-fat-incr': 1}
ALL = {'pelvis/bulge-decr': .6}
m0 = lambda d, k: {n: w * k for n, w in d.items()}
C = [shaped(lean, ALL), shaped(big + (thin - lean) * .7 + (big - lean) * .12, {**m0(MUS, 1), **ALL}), shaped(heavy + (heavy - lean) * .45, {**FAT, **ALL}), shaped(big + (big - lean) * .22 + (heavy - lean) * .30, {**m0(MUS, .8), **{n: w * .6 for n, w in FAT.items() if 'tone' not in n}, **ALL})]
rise = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
RIM = []
def gut(v, c, R, top=11.5):
    """A round belly: the front of the trunk is laid out on an egg of size R around c. It is spread from the lean body, where the skin is even, so it never sags to a point."""
    s = lean[:NB]; d = s - np.array([0, 9.75, .0]); d /= np.linalg.norm(d, axis=1)[:, None]; egg = c + d / np.linalg.norm(d / np.array(R), axis=1)[:, None]
    k = rise(-.35, .55, s[:, 2]) * rise(7.75, 8.75, s[:, 1]) * rise(top + .55, top - 1.0, s[:, 1]) * (np.abs(s[:, 0]) < 1.75 - .1 * np.clip(s[:, 1] - 10.5, 0, 9)); v[:NB] += (egg - v[:NB]) * k[:, None]; RIM.append(np.clip(4 * k * (1 - k), 0, 1))
gut(C[2], np.array([0, 9.62, .40]), (2.25, 1.95, 3.05)); gut(C[3], np.array([0, 9.72, .32]), (1.95, 1.85, 2.35))
for v in C: c = v[TONGUE].mean(0); v[TONGUE] = (v[TONGUE] - c) * [.92, .62, .92] + c - [0, .065, .05]  # a smaller, lower tongue, out of the way when the mouth opens
ref = lean

# ---- joints: a point among the skin around it, which follows that skin on every body
J0 = {'Hips': [0, 8.5, .15], 'Neck': [0, 13.1, .10], 'Head': [0, 13.52, .30]}
for s, x in (('Left', 1), ('Right', -1)): J0.update({s + 'Arm': [x * 1.58, 12.45, .05], s + 'ForeArm': [x * 3.05, 10.98, .22], s + 'Hand': [x * 4.12, 9.95, 1.32], s + 'UpLeg': [x * .88, 8.25, .15], s + 'Leg': [x * 1.33, 4.55, .22], s + 'Foot': [x * 1.86, .92, .02]})
J0 = {k: np.array(v, float) for k, v in J0.items()}
S = lean[:NB]; E = np.unique(np.sort(np.concatenate([skin[:, [0, 1]], skin[:, [1, 2]], skin[:, [0, 2]]]), 1), axis=0); deg = np.bincount(E.ravel(), minlength=NB).astype(float)
def diffuse(w, rounds, k=.6):
    for _ in range(rounds): a = np.zeros_like(w); np.add.at(a, E[:, 0], w[E[:, 1]]); np.add.at(a, E[:, 1], w[E[:, 0]]); w = w * (1 - k) + a * (k / deg)[:, None]
    return w
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

# trunks go here: smooth over what is under them
flatten = (sm(.60, .38, np.abs(S[:, 0])) * sm(6.9, 7.3, S[:, 1]) * sm(8.45, 8.0, S[:, 1]) * sm(-.15, .25, S[:, 2]))[:, None]
for v in C:
    for _ in range(60): v[:NB] += (diffuse(v[:NB].copy(), 1, .8) - v[:NB]) * flatten

for v, rim in zip(C[2:], RIM):  # and ease the rim of the belly into the rest
    k = np.clip(diffuse(rim[:, None], 4) * 1.5, 0, 1)
    for _ in range(25): v[:NB] += (diffuse(v[:NB].copy(), 1, .6) - v[:NB]) * k

# ---- which bone holds which skin
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']; W = np.zeros((NB, 19)); b = BONES.index; x, y, z = S.T
c = sm(10.5, 11.5, y); sp = sm(9.0, 9.9, y) - c; W[:, b('hips')] = 1 - sp - c; W[:, b('spine')] = sp; W[:, b('chest')] = c
for s, sd, sx in (('L', 'Left', 1), ('R', 'Right', -1)):
    X = x * sx; cl = sm(.5, 1.2, X) * sm(11.7, 12.5, y) * .8; W[:, b('clav' + s)] += cl * W[:, b('chest')]; W[:, b('chest')] *= 1 - cl
nk = sm(12.85, 13.25, y - .25 * np.clip(-z, 0, 1)) * sm(.95, .6, np.abs(x)); W *= (1 - nk)[:, None]; W[:, b('neck')] += nk
hd = (y > 14.02 - .5 * (z + .1)) & (np.abs(x) < 1.2); W[hd] = 0; W[hd, b('head')] = 1
hand_v = {}
for s, sd, sx in (('L', 'Left', 1), ('R', 'Right', -1)):
    sh, el, wr = J0[sd + 'Arm'], J0[sd + 'ForeArm'], J0[sd + 'Hand']; d1, d2 = unit(el - sh), unit(wr - el); t = (S - sh) @ d1; off = np.linalg.norm(S - sh - np.outer(t, d1), axis=1)
    arm = (x * sx > 1.25) & (((t > 0) & (off < .62)) | (x * sx > 2.1)) & (y > 7.9); W[arm] = 0; W[arm, b('arm' + s)] = 1
    fo = arm & ((S - el) @ unit(d1 + d2) > 0) & (x * sx > 2.6); W[fo] = 0; W[fo, b('fore' + s)] = 1
    ha = fo & ((S - wr) @ d2 > 0); W[ha] = 0; W[ha, b('hand' + s)] = 1; hand_v[s] = np.where(ha)[0]
    th = (x * sx > 0) & (y < 7.5 + .72 * np.abs(x)) & ~arm; W[th] = 0; W[th, b('thigh' + s)] = 1
    si = th & (y < J0[sd + 'Leg'][1]); W[si] = 0; W[si, b('shin' + s)] = 1; ft = si & (y < .95); W[ft] = 0; W[ft, b('foot' + s)] = 1
hard = W.copy(); soft = diffuse(W, 22); few = diffuse(W, 7); far = diffuse(W, 24); nn = (sm(12.7, 13.1, y) * sm(1.2, .9, np.abs(x)))[:, None]; few = few * (1 - nn) + far * nn; torso = sm(7.0, 8.0, y) * sm(13.2, 12.9, y) * (x ** 2 < 4.4); W = soft * torso[:, None] + few * (1 - torso[:, None])
top_ = (sm(1.05, .45, np.sqrt((np.abs(x) - 1.75) ** 2 + (y - 12.95) ** 2 + (z + .05) ** 2 * .4)) * sm(12.2, 12.6, y))[:, None]; W = W * (1 - top_) + diffuse(W, 40) * top_  # the top of the shoulder is shared widely, so it stays round as the arm drops
keep = sm(13.95, 14.35, y + .5 * (z + .1))[:, None]; W = W * (1 - keep); W[:, b('head')] += keep[:, 0]
top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True)
near_j = {}
for k, p in J0.items():
    d = np.linalg.norm(S - p, axis=1)
    if k == 'Hips': near_j[k] = np.where((np.abs(y - 9) < .5) & (z < -.1) & (np.abs(x) < 1))[0]
    elif k == 'Neck': near_j[k] = np.where((np.abs(y - 13.2) < .35) & (np.abs(x) < .6))[0]
    elif k == 'Head': near_j[k] = np.where((y > 14.6))[0]
    else:
        q = {'Arm': .75, 'ForeArm': .55, 'Hand': .5, 'UpLeg': .95, 'Leg': .8, 'Foot': .6}[k.replace('Left', '').replace('Right', '')]; near_j[k] = np.where(d < q)[0]
def joints(v): return {k: J0[k] + np.array([0 if k in ('Hips', 'Neck', 'Head') else 1, 0 if k == 'Hips' else 1, 1]) * (v[i] - S[i]).mean(0) for k, i in near_j.items()}

# ---- a strong arm in profile: the shoulder is a round cap, it pinches in where that ends, and biceps and triceps swell out again below
JC = [joints(v) for v in C]; AT = [.16, .24, .30, .36, .45, .55, .64, .74, .84, .93, 1.0, 1.1, 1.25]  # along the upper arm; then how much wider it gets on its outer, front and back side: a round biceps, a longer and flatter triceps, both gone by the elbow
SWELL = {'out': [0, -.16, -.40, -.60, -.42, .20, .50, .46, .14, -.16, -.26, -.16, 0], 'front': [0, -.06, -.20, -.34, -.20, .22, .64, .54, .12, -.16, -.20, -.10, 0], 'back': [0, -.10, -.32, -.50, -.34, .06, .26, .36, .14, -.16, -.24, -.14, 0]}
CAP, BALL = np.array([.15, .09, -.04]), np.array([.94, .93, .96])  # the shoulder: a ball this far from the joint, and its size. A ball stays round whichever way the arm turns.
def cap(v, a, e, sx, amount):
    c = a + CAP * [sx, 1, 1]; p = v[:NB] - c; g = p / np.maximum(np.linalg.norm(p / BALL, axis=1), 1e-6)[:, None]; t = (v[:NB] - a) @ unit(e - a); X = v[:NB, 0] * sx - c[0] * sx
    k = sm(-.66, .12, X) * sm(.72, .34, t) * (v[:NB, 1] > a[1] - 1.1) * sm(1.5, 1.2, np.linalg.norm(p, axis=1)); v[:NB] += (g - p) * (k * amount)[:, None]
# the upper arm is a tapering bone with egg-shaped muscles on it: [middle and half length along the arm, thickness, how far off the bone, which way: front, out]
BELLIES = [[.61, .74, .69, .36, (.97, .25)], [.57, .90, .61, .26, (-.80, .60)]]
def belly(v, a, d, o, f, L, hold):
    q = v[:NB] - a; s = q @ d; t = s / L; r = q - np.outer(s, d); l = np.maximum(np.linalg.norm(r, axis=1), 1e-6); n = r / l[:, None]; R = [np.interp(t, [.3, .5, .9, 1.1], [.52, .50, .46, .46])]
    for m, A, T, off, (df, do) in BELLIES: w = f * df + o * do; w /= np.linalg.norm(w); c = n @ w; p2 = T ** 2 * np.clip(1 - ((s - m * L) / A) ** 2, 0, 1); k = p2 - off ** 2 * (1 - c ** 2); R.append(np.where(k > 0, off * c + np.sqrt(np.maximum(k, 0)), 0))
    R = np.log(sum(np.exp(18 * x_) for x_ in R) / 1.6) / 18; v[:NB] += n * ((R - l) * hold * sm(.32, .46, t) * sm(1.0, .86, t))[:, None]
def bulge(v, J, amount):
    for s, sd, sx in (('L', 'Left', 1), ('R', 'Right', -1)):
        a, e = J[sd + 'Arm'], J[sd + 'ForeArm']; cap(v, a, e, sx, amount); L = np.linalg.norm(e - a); d = (e - a) / L; o = np.array([sx * .707, .707, 0]); o = unit(o - d * (o @ d)); f = np.cross(d, o); f *= np.sign(f[2]); q = v[:NB] - a; t = q @ d / L; r = q - np.outer(t * L, d); n = r / np.maximum(np.linalg.norm(r, axis=1), 1e-6)[:, None]
        g = lambda k: np.interp(t, np.linspace(-.3, 1.4, 171), np.convolve(np.pad(np.interp(np.linspace(-.3, 1.4, 171), AT, SWELL[k]), 5, mode='edge'), np.hanning(13)[1:-1] / np.hanning(13).sum(), 'valid'))
        co, cf = n @ o, n @ f; w = np.stack([np.clip(co, 0, 1) ** 2, np.clip(cf, 0, 1) ** 2, np.clip(-cf, 0, 1) ** 2, np.clip(-co, 0, 1) ** 2]); k = w[0] * g('out') + w[1] * g('front') + w[2] * g('back') + w[3] * .4 * g('front') * sm(.45, .6, t); hold = sm(.05, .5, W[:, b('arm' + s)] + W[:, b('fore' + s)] + .8 * W[:, b('clav' + s)] * np.clip(co, 0, 1)); v[:NB] += r * (k * hold * amount)[:, None]; belly(v, a, d, o, f, L, hold * amount); near = (hold * sm(-.25, -.05, t) * sm(1.15, .95, t))[:, None]
        for _ in range(3): v[:NB] += (diffuse(v[:NB].copy(), 1, .5) - v[:NB]) * near
def elbow(v, J, size, taper, ulna):
    """A bony point at the back of the elbow. The arm is narrow around it, so it shows as a corner when the arm bends."""
    for s, sd, sx in (('L', 'Left', 1), ('R', 'Right', -1)):
        a, e, h = J[sd + 'Arm'], J[sd + 'ForeArm'], J[sd + 'Hand']; d1, d2 = unit(e - a), unit(h - e); ax = unit(d1 + d2); tip = d1 - d2; tip = unit(tip - ax * (tip @ ax)); q = v[:NB] - e; t = q @ ax; r = q - np.outer(t, ax); l = np.linalg.norm(r, axis=1); back = np.clip(r @ tip / np.maximum(l, 1e-6), 0, 1); on = sm(.2, .6, W[:, b('arm' + s)] + W[:, b('fore' + s)]) * sm(1.5, 1.1, l)
        r_ = r * (1 - taper * np.exp(-((t - .02) / .30) ** 2) * (1 - back) * on)[:, None] - r * (taper * .9 * (np.exp(-((t - .42) / .26) ** 2) + np.exp(-((t + .42) / .22) ** 2)) * back * on)[:, None]; side = np.linalg.norm(r_ - np.outer(r_ @ tip, tip), axis=1)
        u = q @ d2; f = q - np.outer(u, d2); low = f @ unit(tip - d2 * (tip @ d2)) / np.maximum(np.linalg.norm(f, axis=1), 1e-6); r_ -= f * (ulna * sm(.0, .8, u) * sm(1.8, 1.0, u) * sm(-.35, .6, low) * on)[:, None]  # the bone runs straight from the elbow to the wrist, with no muscle hanging under it
        v[:NB] += r_ - r + tip * (size * np.exp(-(t / .20) ** 2 - (side / .26) ** 2) * (back > 0) * on)[:, None]
# waist and hips: MakeHuman hardly widens them for muscle, so they are widened here. How much, at each height, and how much deeper front to back.
HIGH = [6.2, 6.8, 7.4, 7.9, 8.4, 9.0, 9.6, 10.2, 10.9]; WIDER = [(1, [0, .03, .12, .24, .31, .28, .20, .12, 0], .10), (2, [0, 0, .05, .10, .15, .14, .08, .03, 0], .0), (3, [0, .06, .22, .42, .52, .44, .30, .16, 0], .07)]
limbs = W[:, [b(q + s) for q in ('arm', 'fore', 'hand') for s in 'LR']].sum(1); body = sm(.35, .05, limbs)
for i, add, deep in WIDER:
    v = C[i]; Y = v[:NB, 1]; half_ = np.interp(Y, HIGH, [np.abs(v[:NB][(np.abs(Y - h) < .15) & (limbs < .3), 0]).max() for h in HIGH]); k = np.interp(Y, HIGH, add) * body; v[:NB, 0] += np.sign(v[:NB, 0]) * k * np.clip(np.abs(v[:NB, 0]) / half_, 0, 1) ** 1.4; v[:NB, 2] += (v[:NB, 2] - .2) * deep * k / max(add)
# where the legs join: in the fighting stance the legs spread, which left a notch at the hip and an open gap between the thighs. The hip is filled out to meet the thigh, the thighs are filled out towards each other, and the skin over the hip is shared more widely.
JOIN = [(0, .10, .06), (1, .34, .20), (2, .30, .30), (3, .44, .32)]  # which body, how much at the hip, how much inside the thigh
side_ = (np.exp(-((y - 8.9) / .55) ** 2) * sm(.8, 1.3, np.abs(x)) * body)[:, None]; W = W * (1 - side_) + diffuse(W, 60) * side_; W /= W.sum(1, keepdims=True)
for i, out_, in_ in JOIN:
    v = C[i]; J = JC[i]; Y = v[:NB, 1].copy(); push = np.zeros((NB, 3)); wide = np.interp(Y, HIGH, [np.abs(v[:NB][(np.abs(Y - h) < .15) & (limbs < .3), 0]).max() for h in HIGH]); push[:, 0] += np.sign(v[:NB, 0]) * out_ * np.exp(-((Y - 8.1) / np.where(Y > 8.1, .8, .65)) ** 2) * sm(.35, 1, np.abs(v[:NB, 0]) / wide) * body
    for s, sd, sx in (('L', 'Left', 1), ('R', 'Right', -1)):
        a, e = J[sd + 'UpLeg'], J[sd + 'Leg']; d = unit(e - a); q = v[:NB] - a; t = q @ d / np.linalg.norm(e - a); r = q - np.outer(q @ d, d); n = r / np.maximum(np.linalg.norm(r, axis=1), 1e-6)[:, None]; push[:, 0] -= sx * in_ * np.clip(-n[:, 0] * sx, 0, 1) ** 1.3 * sm(.02, .28, t) * sm(.85, .4, t) * sm(.45, .85, W[:, b('thigh' + s)])
    v[:NB] += diffuse(push, 6)
top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True)
bulge(C[1], JC[1], 1); bulge(C[3], JC[3], .7)
for v, J, k in zip(C, JC, ((.13, .05, 0), (.24, .18, .27), (.18, .10, .13), (.23, .15, .24))): elbow(v, J, *k)

# ---- hands: find the fingers by how the mesh branches, then curl them
adj = [[] for _ in range(NB)]
for a, c in E: adj[a].append(c); adj[c].append(a)
import heapq
def walk(src, allow):
    D = np.full(NB, np.inf); q = []
    for a in src: D[a] = 0; q.append((0., int(a)))
    heapq.heapify(q)
    while q:
        d, a = heapq.heappop(q)
        if d > D[a]: continue
        for c in adj[a]:
            if allow[c] and d + (e := float(np.linalg.norm(S[a] - S[c]))) < D[c]: D[c] = d + e; heapq.heappush(q, (D[c], int(c)))
    return D
def rot(ax, a): X, Y, Q = ax; K = np.array([[0, -Q, Y], [Q, 0, -X], [-Y, X, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
hands, morphs, fingers_out = {}, {}, {}
for s, sd in (('L', 'Left'), ('R', 'Right')):
    hv = hand_v[s]; ok = np.zeros(NB, bool); ok[hv] = True; wr = J0[sd + 'Hand']; rim = hv[np.argsort(np.linalg.norm(S[hv] - wr, axis=1))[:14]]; D = walk(rim, ok); D[~np.isfinite(D)] = 0
    found = {}; last = None
    for cut in np.arange(.3, 3, .03):
        g = [c for c in comps(hv[D[hv] > cut], skin[np.isin(skin, hv).all(1)]) if len(c) > 25]
        for c in g:
            tip = int(c[np.argmax(D[c])])
            if sum(1 for q in g) >= 2 and not any(t in set(c.tolist()) and t != tip for t in found): pass
        sets = [set(c.tolist()) for c in g]
        tips = [int(c[np.argmax(D[c])]) for c in g]
        for t, st in zip(tips, sets): found.setdefault(t, {})[round(cut, 2)] = st
    far = sorted(found, key=lambda t: -D[t]); T5 = []
    for t in far:
        if all(np.linalg.norm(S[t] - S[u]) > .28 for u in T5): T5.append(t)
    T5 = T5[:5]; F5 = []
    for t in T5:  # the first cut at which this finger stands alone
        sel = next(st for cut, st in sorted(found[t].items()) if not any(u in st for u in T5 if u != t)); F5.append(np.array(sorted(sel)))
    L = [D[t] for t in T5]; root = [S[f[np.argsort(D[f])[:12]]].mean(0) for f in F5]; th = int(np.argmin([D[f].min() for f in F5])); print('fingers', s, [(len(f), round(D[f].min(), 2), round(D[t], 2)) for f, t in zip(F5, T5)], 'thumb', th)
    others = [i for i in range(5) if i != th]; others.sort(key=lambda i: np.linalg.norm(root[i] - root[th])); idx, mid_, pin = others[0], others[1], others[3]
    f = unit((root[others[1]] + root[others[2]]) / 2 - wr); a = root[idx] - root[pin]; a = unit(a - f * (a @ f)); palm = np.cross(f, a) * (1 if s == 'L' else -1); hands[s] = [f.tolist(), a.tolist()]
    FW = []; 
    for i in range(5):
        tip = S[T5[i]]; ax = unit(tip - root[i]); ln = np.linalg.norm(tip - root[i]); back = .30 if i != th else .45; j = [root[i] - ax * ln * back, root[i] + ax * ln * .30, root[i] + ax * ln * .66]; FW.append((j, ax, ln))
    for kind, bend, tb in (('fist', (70, 95, 62), (26, 34, 44)), ('grip', (34, 46, 34), (10, 16, 16))):
        full = np.zeros((NB, 16)); mats = [(np.eye(3), np.zeros(3))]; full[hv, 0] = 1
        for i in range(5):
            j, ax, ln = FW[i]; R, t = np.eye(3), np.zeros(3); aim = unit(palm - a * .9 + f * .1) if i == th else palm; hinge = unit(np.cross(ax, aim)); al = (S[F5[i]] - j[0]) @ ax / ln
            full[F5[i], 0] = 0
            b0 = (.30 if i != th else .45); at = [0, b0 + .30, b0 + .66]; g1 = sm(at[1] - .07, at[1] + .07, al); g2 = sm(at[2] - .07, at[2] + .07, al); full[F5[i], 1 + i * 3] = 1 - g1; full[F5[i], 2 + i * 3] = g1 - g2; full[F5[i], 3 + i * 3] = g2
            for k in range(3): r = rot(hinge, np.radians((tb if i == th else bend)[k])); t = R @ (j[k] - r @ j[k]) + t; R = R @ r; mats.append((R, t))
        full = diffuse(full, 3); dp = sum(full[:, [k]] * (S @ R.T + t - S) for k, (R, t) in enumerate(mats)); o = np.zeros((N, 3)); o[:NB] = dp; morphs[kind + s] = o

# ---- the face
U = 'expression/units/caucasian/'; lr_ = lambda n: target(U + n.replace('*', 'left')) + target(U + n.replace('*', 'right'))
FACE = {'jaw': 'mouth-open', 'smile': 'mouth-corner-puller', 'lipUp': 'mouth-elevation', 'lipDown': 'mouth-depression', 'frown': 'mouth-depression-retraction', 'wide': 'mouth-retraction', 'grimace': 'mouth-upward-retraction', 'pucker': 'mouth-pursing', 'protrude': 'mouth-protusion', 'press': 'mouth-compression', 'part': 'mouth-parling', 'evert': 'mouth-eversion', 'neck': 'neck-platysma', 'browUp': 'eyebrows-*-up', 'browIn': 'eyebrows-*-inner-up', 'browOut': 'eyebrows-*-extern-up', 'browDown': 'eyebrows-*-down', 'shutL': 'eye-left-closure', 'shutR': 'eye-right-closure', 'openL': 'eye-left-opened-up', 'openR': 'eye-right-opened-up', 'slit': 'eye-*-slit', 'sneer': 'nose-*-elevation', 'flare': 'nose-*-dilatation'}
face = {k: whole(lr_(n) if '*' in n else target(U + n), k in ('jaw',)) for k, n in FACE.items()}
# who it is: changes to the head that last
fade = sm(12.9, 13.6, y)[:, None]; race = {r: target(f'macrodetails/{r}-male-young') for r in ('caucasian', 'african', 'asian')}; avg = sum(race.values()) / 3; nape = np.where((np.abs(y - 13.35) < .25) & (np.abs(x) < .7))[0]
LOOK = {'euro': (race['caucasian'] - avg) * 1, 'afro': (race['african'] - avg) * 1, 'asia': (race['asian'] - avg) * 1, 'old': target('macrodetails/caucasian-male-old') - race['caucasian'], 'square': target('head/head-square') + target('chin/chin-width-incr') * .6 + target('chin/chin-prominent-incr') * .5, 'round': target('head/head-round'), 'nose': target('nose/nose-scale-horiz-incr') * .6 + target('nose/nose-hump-incr') * .7 + target('nose/nose-scale-depth-incr') * .5}
looks = {}
for k, d in LOOK.items():
    o = whole((d - d[nape].mean(0) * [0, 1, 1]) * fade); q = np.where((np.abs(np.abs(x) - .29) < .22) & (np.abs(y - 14.78) < .2) & (z > .9))[0]
    for sg in (1, -1): e = EYE[lean[EYE][:, 0] * sg > 0]; w = q[x[q] * sg > 0]; o[e] = o[w].mean(0)
    l = np.where((np.abs(x) < .3) & (np.abs(y - 14.05) < .14) & (z > 1.2))[0]; o[TEETH] = o[TONGUE] = o[l].mean(0); looks[k] = o

# ---- what the skin is, point by point: lips, the inside of the mouth, gums
lip = sum(np.linalg.norm(target(f'mouth/mouth-{n}-volume-incr'), axis=1) for n in ('upperlip', 'lowerlip')); lip = np.clip(lip / (np.percentile(lip[lip > 0], 92)), 0, 1)
inside = np.zeros(NB); cand = np.where((np.abs(x) < .36) & (y > 13.6) & (y < 14.45) & (z > .2))[0]; tr = S[skin]; box = tr[(tr[:, :, 1].max(1) > 13.5) & (tr[:, :, 1].min(1) < 14.6) & (tr[:, :, 2].max(1) > .2)]
for v in cand:  # skin in front of it means it is indoors
    o2 = S[v, :2] + [.0037, .0021]; a, b_, c_ = (box[:, k, :2] - o2 for k in range(3)); cr = lambda p, q: p[:, 0] * q[:, 1] - p[:, 1] * q[:, 0]; u, w, t_ = cr(b_, c_), cr(c_, a), cr(a, b_); ar = u + w + t_; hit = (np.abs(ar) > 1e-9) & (np.minimum(np.minimum(u * ar, w * ar), t_ * ar) > 0)
    if hit.any() and ((u[hit] * box[hit, 0, 2] + w[hit] * box[hit, 1, 2] + t_[hit] * box[hit, 2, 2]) / ar[hit]).max() > S[v, 2] + .09: inside[v] = 1
inside *= (y < 14.35) & (y > 13.7) & (z < 1.36)
gum = np.zeros(N)
for c in comps(TEETH, tri('teeth_base')):
    if len(c) > 100: gum[c] = 1
print('lips', int((lip > .3).sum()), 'inside', int(inside.sum()))

# ---- write
b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode(); allp = np.concatenate(C + [ref]); lo, hi = allp.min(0), allp.max(0)
def sparse(d): i = np.where(np.abs(d).max(1) > 8e-4)[0]; return {'i': b64(i, '<u2'), 'p': b64(np.clip(np.round(d[i] * 8000), -32767, 32767), '<i2')}
parts = {}
for k, n in (('eyes', 'low-poly'), ('brows', 'eyebrow012'), ('teeth', 'teeth_base'), ('tongue', 'tongue01')):  # these have their own pictures, so points split where the picture does
    key, vs, uv, t = {}, [], [], []
    for q in F[n]:
        r = []
        for p in q:
            if p not in key: key[p] = len(vs); vs.append(p[0]); uv.append(VT[p[1]])
            r.append(key[p])
        for i in range(2, len(r)): t += [r[0], r[i - 1], r[i]]
    parts[k] = {'v': b64(np.array(vs), '<u2'), 'uv': b64(np.array(uv), '<f4'), 'tri': b64(np.array(t), '<u2')}
eye = lambda v, sg: (lambda e: [e.mean(0).round(4).tolist()])(v[EYE[lean[EYE][:, 0] * sg > 0]])[0]
e = lean[EYE[lean[EYE][:, 0] > 0]]; A = np.c_[2 * e, np.ones(len(e))]; sol = np.linalg.lstsq(A, (e ** 2).sum(1), rcond=None)[0]; R_eye = float(np.sqrt(sol[3] + sol[:3] @ sol[:3])); print('eye ball', sol[:3], R_eye, 'middle', e.mean(0))
quant = lambda v: b64(np.round((v - lo) / (hi - lo) * 65535), '<u2')
data = {'n': N, 'skin': NB, 'lo': lo.tolist(), 'hi': hi.tolist(), 'rest': quant(ref), 'corners': [{'pos': quant(v), 'joints': {k: np.round(p, 4).tolist() for k, p in j.items()}} for v, j in zip(C, JC)], 'tri': b64(skin, '<u2'), 'bone': b64(top, 'u1'), 'weight': b64(np.round(tw * 65535), '<u2'),
    'lip': b64(np.round(lip * 255), 'u1'), 'inside': b64(np.round(inside * 255), 'u1'), 'gum': b64(gum * 255, 'u1'), 'eye': {'r': R_eye, 'c': sol[:3].tolist(), 'L': b64(EYE[lean[EYE][:, 0] > 0], '<u2'), 'R': b64(EYE[lean[EYE][:, 0] < 0], '<u2')}, 'hands': hands, 'handShapes': {k: sparse(v) for k, v in morphs.items()}, 'face': {k: sparse(v) for k, v in face.items()}, 'looks': {k: sparse(v) for k, v in looks.items()}, 'parts': parts}
s = json.dumps(data); open(out, 'w').write(s); print(out, len(s) // 1024, 'KB')
if len(sys.argv) > 4:  # for looking at while working on this file
    np.savez(sys.argv[4], C=np.array(C), arm=np.array([JC[1]['LeftArm'], JC[1]['LeftForeArm']]), W=W, skin=skin, **{'f_' + k: v for k, v in face.items()}, **{'h_' + k: v for k, v in morphs.items()}, **{'l_' + k: v for k, v in looks.items()}, tall=np.concatenate([tri(k) for k in F]))
