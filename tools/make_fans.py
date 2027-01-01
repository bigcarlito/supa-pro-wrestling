"""Build models/fans.webp from the fan sheets in art/fans-*.png.

Each sheet is a 4x4 grid on bright green: one fan per row; columns are watching, clapping, cheering, booing.
Usage: python3 tools/make_fans.py   (needs pillow, numpy, scipy)

The atlas puts the sheets side by side. Top half: the fans. Bottom half: what may be recolored
(red = shirt, green = how light the shirt is there, blue = skin).
"""
import glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd

W, H, PAD = 224, 216, 4  # one cell; figures stand on the bottom edge


def hsv(a):
    m, n = a.max(-1), a.min(-1)
    d = np.maximum(m - n, 1e-6)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(m == r, (g - b) / d % 6, np.where(m == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, (m - n) / np.maximum(m, 1e-6), m


def figures(im):
    """The 16 cut-outs of a sheet, by row and column: (color, alpha)."""
    green = im[..., 1] - np.maximum(im[..., 0], im[..., 2])
    alpha = np.clip(1 - (green - .10) / .45, 0, 1)
    lab, _ = nd.label(alpha > .5)
    parts = [(s, i + 1) for i, s in enumerate(nd.find_objects(lab)) if (lab[s] == i + 1).sum() > 2000]
    assert len(parts) == 16, f'expected 16 figures, found {len(parts)}'
    parts.sort(key=lambda p: p[0][0].stop)
    rows = [sorted(parts[i:i + 4], key=lambda p: p[0][1].start) for i in range(0, 16, 4)]
    for r, row in enumerate(rows):
        for c, (s, i) in enumerate(row):
            y1 = s[0].stop
            own = nd.binary_dilation(lab == i, iterations=2)
            a = np.where(own, alpha, 0)
            solid = nd.binary_erosion(a > .98, iterations=1)
            idx = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
            col = im[tuple(idx)]                       # bleed the nearest clean color over the fringe
            hips = np.where(a[y1 - 30:y1 - 4].mean(0) > .5)[0]
            mid = int(round((hips.min() + hips.max()) / 2))
            yield r, c, col, a, mid, y1


def main():
    sheets = sorted(glob.glob('art/fans-*.png'))
    n = len(sheets)
    col = np.zeros((H * 4, W * 4 * n, 4))
    msk = np.zeros((H * 4, W * 4 * n, 4))
    for k, f in enumerate(sheets):
        im = np.asarray(Image.open(f).convert('RGB')) / 255
        im = np.pad(im, ((H, 0), (W, W), (0, 0)), mode='edge')
        for r, c, src, a, mid, y1 in figures(im):
            y1 -= 2
            ys, xs = slice(y1 - H, y1), slice(mid - W // 2, mid + W // 2)
            s, al = src[ys, xs], a[ys, xs]
            h, sat, v = hsv(s)
            yy, xx = np.mgrid[0:H, 0:W]
            if c == 0:  # the shirt is the strongest color in the middle of the chest; the other poses follow suit
                box = (abs(xx - W // 2) < 16) & (yy > H - 62) & (yy < H - 44)
                hue = np.degrees(np.angle(np.exp(1j * np.radians(h[box])).mean()))
                ss = np.median(sat[box])
            dh = abs((h - hue + 180) % 360 - 180)
            shirt = (dh < 13) & (sat > ss - .16) & (v > .2) & (yy > H - 132) & (yy < H - 28) & (abs(xx - W // 2) < 56)
            lab, n_lab = nd.label(nd.binary_closing(shirt, iterations=1))
            big = [i + 1 for i, q in enumerate(nd.sum(shirt, lab, range(1, n_lab + 1))) if q > 60]
            shirt = np.isin(lab, big) & (al > .5)
            skin = (h > 8) & (h < 34) & (sat > .25) & (sat < .72) & (v > .45) & ~shirt & (al > .5)
            skin = nd.binary_opening(skin, iterations=1)
            if c == 0:
                ref = np.percentile(v[shirt], 80)
            oy, ox = r * H, (k * 4 + c) * W
            col[oy:oy + H, ox:ox + W] = np.dstack([s, al])
            msk[oy:oy + H, ox:ox + W] = np.dstack([nd.gaussian_filter(shirt.astype(float), .6), np.clip(v / ref * .8, 0, 1), nd.gaussian_filter(skin.astype(float), .6), np.ones((H, W))])
            print(f, r, c, 'hue', round(float(hue)), 'sat', round(float(ss), 2), 'shirt', int(shirt.sum()), 'skin', int(skin.sum()))
    out = np.vstack([col, msk])
    Image.fromarray((out * 255).round().astype('uint8'), 'RGBA').save('models/fans.webp', quality=90, method=6, exact=True)


main()
