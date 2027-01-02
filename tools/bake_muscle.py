"""Draw the muscles of a lean, strong body as a picture: models/muscle.webp, plus where each point of the skin sits on it (models/muscle.json).

  python3 -I tools/bake_muscle.py bodies.zip debug.npz models/muscle

debug.npz is the optional fourth output of bake_human.py. Red and green hold the slope of the skin, blue how deep in a groove it is.
The grooves are lines drawn on the muscular body in front, back or side view, in decimetres, on one half: the other half is its mirror.
Needs numpy, scipy and Pillow."""
import base64, json, sys, zipfile
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from PIL import Image
zp, dp, out = sys.argv[1:4]; W, H = 1024, 2048; NB = 13380; D = np.load(dp); M = D['C'][1][:NB]; tri = D['skin'].reshape(-1, 3)
VT, F, c = [], [], ''
for l in zipfile.ZipFile(zp).read('low-weight-low-muscle.obj').decode().splitlines():
    s = l.split()
    if not s: continue
    if s[0] == 'vt': VT.append([float(a) for a in s[1:3]])
    elif s[0] == 'g': c = s[1].split('.')[0]
    elif s[0] == 'f' and c == 'base': F.append([tuple(int(x) - 1 for x in t.split('/')[:2]) for t in s[1:]])
VT = np.array(VT); ct = np.array([q[k][1] for q in F for i in range(2, len(q)) for k in (0, i - 1, i)]).reshape(-1, 3); assert (np.array([q[k][0] for q in F for i in range(2, len(q)) for k in (0, i - 1, i)]).reshape(-1, 3) == tri).all()
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); rise = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
N = np.zeros((NB, 3)); fn = np.cross(M[tri[:, 1]] - M[tri[:, 0]], M[tri[:, 2]] - M[tri[:, 0]])
for k in range(3): np.add.at(N, tri[:, k], fn)
N = unit(N)

# ---- the picture: the trunk and limbs are one patch, the same left and right, so half of it will do. Everything else uses one flat dot.
p = np.arange(len(VT))
def fd(a):
    while p[a] != a: p[a] = p[p[a]]; a = p[a]
    return a
for t in ct: p[fd(t[1])] = fd(t[0]); p[fd(t[2])] = fd(t[0])
r = np.array([fd(a) for a in ct[:, 0]]); u_, n_ = np.unique(r, return_counts=True); body = np.isin(r, [a for a in u_ if M[tri[r == a]][:, :, 1].min() < 3 and M[tri[r == a]][:, :, 1].max() > 13])
mid = np.median(VT[ct[body]][np.abs(M[tri[body]][:, :, 0]) < 1e-3][:, 0]); side = np.abs(VT[:, 0] - mid); b = np.unique(ct[body]); x1, y0, y1 = side[b].max(), VT[b, 1].min(), VT[b, 1].max(); pad = 6
UV = np.c_[(pad + side / x1 * (W - 2 * pad)) / W, (pad + (VT[:, 1] - y0) / (y1 - y0) * (H - 2 * pad)) / H]; UV[np.setdiff1d(np.arange(len(VT)), b)] = [1 - 2 / W, 1 - 2 / H]; print('middle', mid, 'triangles', body.sum())

# ---- the surface under each dot of the picture
P = np.full((H, W, 3), np.nan); Q = np.zeros((H, W, 3)); U, V = np.zeros((H, W, 3)), np.zeros((H, W, 3))
for t in np.where(body & (M[tri][:, :, 0].mean(1) > 0))[0]:
    a = UV[ct[t]] * [W, H]; m = M[tri[t]]; n = N[tri[t]]; lo = np.maximum(np.floor(a.min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(a.max(0)).astype(int) + 1, [W - 1, H - 1]); gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); e1, e2 = a[1] - a[0], a[2] - a[0]; d = e1[0] * e2[1] - e1[1] * e2[0]
    if abs(d) < 1e-9: continue
    dx, dy = gx + .5 - a[0, 0], gy + .5 - a[0, 1]; w1, w2 = (dx * e2[1] - dy * e2[0]) / d, (dy * e1[0] - dx * e1[1]) / d; k = (w1 > -.02) & (w2 > -.02) & (w1 + w2 < 1.02); yy, xx = gy[k], gx[k]; w = np.stack([1 - w1 - w2, w1, w2], -1)[k]
    P[yy, xx] = w @ m; Q[yy, xx] = w @ n; U[yy, xx] = ((m[1] - m[0]) * e2[1] - (m[2] - m[0]) * e1[1]) / d; V[yy, xx] = ((m[2] - m[0]) * e1[0] - (m[1] - m[0]) * e2[0]) / d
on = ~np.isnan(P[:, :, 0]); pt, qn, pu, pv = P[on], unit(Q[on]), U[on], V[on]; print('dots', len(pt))

VX = M * [0, 1, 1] + np.abs(M) * [1, 0, 0]; dots = len(pt); pt, qn = np.vstack([pt, VX]), np.vstack([qn, np.c_[N[:, 0] * np.where(M[:, 0] < 0, -1, 1), N[:, 1:]]])  # the points of the skin come along: they are pressed in too

# ---- the lines. (view, strength, points): f front (x, y), b back (x, y), o outside (z, y), a the arm from outside (z, y), u on the upper arm (along, degrees around)
L = [
    ('f', .9, [(0, 12.95), (0, 12.2), (0, 11.4)]),  # breastbone
    ('f', 1.1, [(.04, 11.42), (.45, 11.24), (.9, 11.2), (1.3, 11.36), (1.7, 11.66), (2.02, 12.0)]),  # under the chest
    ('f', .9, [(2.05, 12.02), (1.86, 12.45), (1.62, 12.80), (1.48, 13.02)]),  # chest and shoulder
    ('f', .8, [(.30, 13.20), (.75, 13.30), (1.3, 13.44), (1.8, 13.44)]), ('f', .7, [(.07, 13.16), (.30, 13.48), (.56, 13.86)]),  # above the collarbone, and the cords of the neck
    ('f', .4, [(.1, 12.5), (.9, 12.52), (1.75, 12.35)]),
    ('f', 1.3, [(0, 11.3), (0, 10.4), (0, 9.6), (0, 8.4)]),  # down the middle of the abs
    ('f', 1.25, [(.72, 11.14), (.84, 10.5), (.82, 9.8), (.68, 9.1), (.40, 8.45)]),  # their outside edge
    ('f', 1.25, [(0, 10.74), (.42, 10.82), (.83, 10.70)]), ('f', 1.25, [(0, 10.22), (.42, 10.27), (.84, 10.13)]), ('f', 1.2, [(0, 9.70), (.42, 9.72), (.82, 9.58)]),
    ('f', 1.0, [(1.85, 11.20), (1.45, 11.08), (1.14, 10.84)]), ('f', 1.05, [(1.74, 10.84), (1.38, 10.72), (1.10, 10.46)]), ('f', .95, [(1.50, 10.44), (1.24, 10.34), (1.06, 10.10)]),  # ribs
    ('f', .8, [(2.06, 11.3), (1.84, 10.72), (1.46, 10.22)]), ('f', .6, [(1.40, 9.96), (1.16, 9.68), (.90, 9.40)]),  # the wings from the front, and the waist
    ('f', .9, [(1.42, 9.05), (1.05, 8.82), (.68, 8.4), (.36, 7.95)]),  # the V at the hips
    ('u', 1.0, [(.29, 105), (.35, 65), (.41, 12), (.37, -40), (.29, -95)]),  # under the shoulder
    ('u', .9, [(.42, 26), (.55, 33), (.70, 33), (.86, 48)]), ('u', .9, [(.44, 166), (.58, 160), (.74, 152), (.88, 128)]), ('u', .18, [(.48, 94), (.62, 93), (.76, 92)]),  # biceps: an edge on either side, and the faintest split
    ('u', .45, [(.44, -14), (.57, -11), (.72, -12), (.88, -30)]), ('u', .9, [(.42, -96), (.53, -93), (.64, -88)]), ('u', .7, [(.64, -88), (.76, -66), (.88, -62)]), ('u', .7, [(.64, -88), (.76, -114), (.88, -118)]),  # triceps
    ('f', .5, [(2.05, 13.12), (2.55, 12.84), (3.02, 12.42)]), ('b', .6, [(2.0, 13.05), (2.55, 12.80), (3.06, 12.42)]),  # its three heads
    ('a', 1.0, [(.42, 11.0), (.82, 10.56), (1.28, 10.08)]), ('a', .9, [(.14, 10.60), (.56, 10.22), (1.04, 9.90)]), ('f', 1.1, [(3.60, 11.26), (3.94, 11.04), (4.24, 10.66), (4.46, 10.26)]), ('f', 1.0, [(3.84, 11.38), (4.20, 11.04), (4.48, 10.56)]),  # down the forearm
    ('f', .7, [(3.40, 11.12), (3.86, 10.66), (4.34, 10.14)]), ('f', .55, [(3.28, 10.78), (3.74, 10.34), (4.18, 10.0)]),  # forearm
    ('b', .7, [(3.48, 11.22), (3.96, 10.74), (4.44, 10.18)]), ('b', .55, [(3.30, 10.72), (3.78, 10.34), (4.26, 10.0)]),
    ('b', 1.2, [(0, 13.0), (0, 11.5), (0, 10.2), (0, 8.9)]),  # spine
    ('b', .8, [(.04, 10.5), (.42, 11.4), (.86, 12.05), (1.35, 12.62)]),  # below the traps
    ('b', .7, [(.80, 11.98), (1.25, 11.84), (1.95, 12.02)]), ('b', .6, [(.72, 11.62), (1.25, 11.48), (1.75, 11.52), (2.1, 11.72)]),  # shoulder blade
    ('b', .9, [(1.38, 12.90), (1.66, 12.5), (2.08, 12.20)]),  # back of the shoulder
    ('b', .9, [(.34, 9.35), (.56, 9.98), (.98, 10.28), (1.46, 10.34)]), ('b', .6, [(.36, 9.3), (.42, 9.9), (.36, 10.6)]),  # wings and the columns beside the spine
    ('f', .9, [(.74, 7.5), (.84, 6.6), (1.04, 5.8), (1.20, 5.28)]), ('f', .9, [(1.44, 7.4), (1.60, 6.5), (1.57, 5.8), (1.42, 5.28)]), ('f', .7, [(1.2, 7.8), (.60, 7.0), (.36, 6.2), (.58, 5.35)]),  # thigh
    ('f', .9, [(.70, 5.22), (.92, 4.98), (1.14, 5.14)]), ('f', .7, [(1.84, 5.48), (1.66, 5.22), (1.46, 5.24)]),
    ('o', .8, [(-.02, 7.8), (.04, 6.6), (0, 5.3)]), ('b', .8, [(1.06, 7.1), (1.12, 6.1), (1.28, 5.2)]),
    ('b', .8, [(1.50, 4.2), (1.52, 3.4), (1.58, 2.5)]), ('b', .7, [(1.05, 2.9), (1.5, 2.45), (2.05, 2.85)]), ('o', .7, [(.10, 4.2), (.14, 3.2), (.16, 2.0)]),
]
VEIN = [('u', 1.0, [(.46, 66), (.60, 58), (.74, 68), (.88, 84)]), ('f', 1.3, [(3.50, 11.10), (3.76, 10.94), (4.02, 10.66), (4.30, 10.28)]), ('f', 1.0, [(3.50, 11.10), (3.58, 10.80), (3.86, 10.50), (4.12, 10.14)])]
BONE = [('f', 1, [(.10, 13.06), (.6, 13.13), (1.2, 13.24), (1.8, 13.26)])]  # the collarbone itself
VIEW = {'f': (0, 2, 1), 'b': (0, 2, -1), 'o': (2, 0, 1), 'a': (2, 0, 1)}
def spline(q):
    q = np.array(q, float); e = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]]); o = []
    for i in range(1, len(e) - 2): t = np.linspace(0, 1, 24, endpoint=False)[:, None]; a, b_, c_, d = e[i - 1:i + 3]; o.append(.5 * (2 * b_ + (c_ - a) * t + (2 * a - 5 * b_ + 4 * c_ - d) * t ** 2 + (3 * b_ - a - 3 * c_ + d) * t ** 3))
    return np.vstack(o + [q[-1:]])
half = tri[(M[tri][:, :, 0].mean(1) > 0) & (M[tri][:, :, 1].max(1) < 13.6)]; A = M[half]
def along(o):
    o = np.array(o); g = o[:, :3]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=1))]; s = np.linspace(0, l[-1], max(8, int(l[-1] / .008))); R = np.stack([np.interp(s, l, o[:, k]) for k in range(6)], 1); R = gaussian_filter1d(R, 7, axis=0, mode='nearest'); return R, s / l[-1]
a0, a1 = D['arm']; AD = a1 - a0; AU = unit(AD); AO = np.array([.707, .707, 0]); AO = unit(AO - AU * (AO @ AU)); AF = np.cross(AU, AO); AF *= np.sign(AF[2])
def ray(t, deg):
    """The skin of the upper arm, seen from its bone: how far along, and which way (0 out, 90 front, -90 back)."""
    w = np.radians(deg); n = AO * np.cos(w) + AF * np.sin(w); c = a0 + AD * t; e1, e2 = A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]; h = np.cross(n, e2); d = (e1 * h).sum(1); d = np.where(np.abs(d) < 1e-9, 1e9, d); q = c - A[:, 0]; u = (q * h).sum(1) / d; g = np.cross(q, e1); v = (g * n).sum(1) / d; r = (e2 * g).sum(1) / d; k = (u > -1e-4) & (v > -1e-4) & (u + v < 1.0001) & (r > .1) & (r < 1.3); j = np.where(k)[0]
    return None if not len(j) else (lambda i: np.r_[c + n * r[i], unit(np.cross(e1[i], e2[i]))])(j[np.argmin(r[j])])
def lay(view, q):
    """Drop a drawn line onto the skin, seen from one side."""
    if view == 'u': o = [z for z in (ray(*z) for z in spline(q)) if z is not None]; return along(o)
    h, d, sg = VIEW[view]; o = []
    for x, y in spline(q):
        x = max(x, .004) if h == 0 else x; a, b_, c_ = A[:, 0], A[:, 1], A[:, 2]; den = (b_[:, 1] - c_[:, 1]) * (a[:, h] - c_[:, h]) + (c_[:, h] - b_[:, h]) * (a[:, 1] - c_[:, 1]); den = np.where(np.abs(den) < 1e-9, 1e9, den); u = ((b_[:, 1] - c_[:, 1]) * (x - c_[:, h]) + (c_[:, h] - b_[:, h]) * (y - c_[:, 1])) / den; v = ((c_[:, 1] - a[:, 1]) * (x - c_[:, h]) + (a[:, h] - c_[:, h]) * (y - c_[:, 1])) / den; k = (u > -1e-3) & (v > -1e-3) & (u + v < 1.001) & (np.abs(den) < 1e8)
        if view == 'o': k &= np.abs(A[:, :, 0].mean(1) - 1.1) < 1.3
        if not k.any(): continue
        z = u * a[:, d] + v * b_[:, d] + (1 - u - v) * c_[:, d]; j = np.where(k)[0][np.argmax((z * sg)[k])]; o.append(np.r_[u[j] * a[j] + v[j] * b_[j] + (1 - u[j] - v[j]) * c_[j], unit(np.cross(b_[j] - a[j], c_[j] - a[j]))])
    return along(o)
def near(view, q, reach):
    R, s = lay(view, q); d, i = cKDTree(R[:, :3]).query(pt, distance_upper_bound=reach, workers=-1); k = np.where(np.isfinite(d))[0]; i = i[k]; face = rise(-.1, .5, (qn[k] * R[i, 3:]).sum(1)); return k, np.maximum(d[k], 1e-4), (pt[k] - R[i, :3]) / np.maximum(d[k], 1e-4)[:, None], s[i], face
# a groove is a sharp line in a wide, soft valley. Where valleys meet, the deepest one counts, so muscles stay round between them.
g = np.zeros_like(pt); deep = np.zeros(len(pt)); S4, G4 = np.zeros(len(pt)), np.zeros_like(pt)
for view, amp, q in L:
    k, d, dr, s, face = near(view, q, .8); a = amp * face * (.25 + .75 * rise(0, .16, s) * rise(1, .84, s)); w, wd = .055, .24; n1, n2 = np.exp(-(d / w) ** 2), np.exp(-(d / wd) ** 2); v = a * (.022 * n1 + .075 * n2); dv = a * (.022 * n1 * -2 * d / w ** 2 + .075 * n2 * -2 * d / wd ** 2); S4[k] += v ** 4; G4[k] += (4 * v ** 3 * dv)[:, None] * dr; deep[k] = np.maximum(deep[k], a * (.75 * np.exp(-(d / .06) ** 2) + .32 * np.exp(-(d / .17) ** 2)))
g -= G4 * (.25 * np.maximum(S4, 1e-12) ** -.75)[:, None]
for view, amp, q in VEIN: k, d, dr, s, face = near(view, q, .2); a = amp * face * rise(0, .1, s) * rise(1, .85, s); w = .03; g[k] += (a * .011 * np.exp(-(d / w) ** 2) * -2 * d / w ** 2)[:, None] * dr
for view, amp, q in BONE: k, d, dr, s, face = near(view, q, .3); w = .09; g[k] += (amp * face * rise(0, .12, s) * rise(1, .8, s) * .03 * np.exp(-(d / w) ** 2) * -2 * d / w ** 2)[:, None] * dr
# strands across the chest and shoulders, fanning out from where the muscle is tied down
def fan(c, n, mask, amp):
    global g
    v = pt[:, :2] - c; r = np.linalg.norm(v, axis=1); t = np.arctan2(v[:, 1], v[:, 0]); k = mask * amp * rise(.3, .8, r); s = np.cos(t * n + 1.2 * np.sin(t * n * .37)) * k; g += np.c_[-v[:, 1] / r ** 2 * s * n, v[:, 0] / r ** 2 * s * n, np.zeros(len(r))]
x, y, z = pt.T; fan(np.array([2.25, 12.25]), 58, rise(0, .3, qn[:, 2]) * rise(1.75, 1.4, x) * rise(11.3, 11.6, y) * rise(12.95, 12.7, y) * rise(.05, .25, x), .0022); fan(np.array([2.2, 13.9]), 60, rise(1.75, 2.1, x) * rise(12.15, 12.4, y) * rise(13.3, 13.1, y), .0017)
ease = rise(14.0, 13.75, y) * rise(1.2, 1.9, y) * rise(4.7, 4.45, x); g *= ease[:, None]; deep *= ease; dent = (S4 ** .25 * ease * (1 - rise(8.2, 8.5, y) * rise(9.75, 9.45, y)))[dots:]; g, deep, qn = g[:dots], deep[:dots], qn[:dots]; print('deepest', dent.max())
gu, gv = np.cross(pv, qn), np.cross(qn, pu); J = (np.cross(pu, pv) * qn).sum(1)[:, None]; gu, gv = gu / J, gv / J; size = np.maximum(np.linalg.norm(gu, axis=1), np.linalg.norm(gv, axis=1)); R = np.stack([-(g * pu).sum(1) * size, -(g * pv).sum(1) * size], 1); print('steepest', np.percentile(np.abs(R), [50, 90, 99, 100]).round(2))
I = np.zeros((H, W, 3)); I[:, :, :2] = 128; I[on] = np.c_[128 + np.clip(R, -1, 1) * 127, np.clip(deep, 0, 1) * 255]; known = on.copy()
for _ in range(8):  # spill over the edges, so no gap shows at the seams
    w = np.zeros((H, W)); s = np.zeros((H, W, 3))
    for a, b_ in ((0, 1), (0, -1), (1, 1), (1, -1)): kk = np.roll(known, b_, a); w += kk; s += np.roll(I, b_, a) * kk[:, :, None]
    new = ~known & (w > 0); I[new] = s[new] / w[new][:, None]; known |= new
Image.fromarray(np.round(I[::-1]).astype('u1')).save(out + '.webp', lossless=True, quality=90, method=5)

# ---- points of the skin that sit at two places on the picture are listed twice
keys = {}; dup, extra, moved = [], [], []; uv = np.full((NB, 2), np.nan); U8 = np.round(UV * 65535).astype(int)
for i, (v, t) in enumerate(zip(tri.ravel(), ct.ravel())):
    q = tuple(U8[t])
    if np.isnan(uv[v, 0]): uv[v] = q; keys[(v, q)] = v
    if (v, q) not in keys: keys[(v, q)] = NB + len(dup); dup.append(v); extra.append(q)
    if keys[(v, q)] != v: moved.append((i, keys[(v, q)]))
b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode(); m = np.array(moved); s = json.dumps({'uv': b64(np.vstack([uv, np.array(extra)]), '<u2'), 'dup': b64(dup, '<u2'), 'dent': b64(np.clip(dent / .12, 0, 1) * 255, 'u1'), 'corner': b64(m[:, 0], '<u4'), 'to': b64(m[:, 1], '<u2')}); open(out + '.json', 'w').write(s); print('twice', len(dup), 'KB', len(s) // 1024)
