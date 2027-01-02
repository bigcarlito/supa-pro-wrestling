#!/usr/bin/env python3
"""Synthesises every sound in the game: crowd, impacts, bell and rock themes.
Nothing is sampled, so everything here is original. Run: python3 tools/make_audio.py [name ...]"""
import os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
from scipy.io import wavfile
from concurrent.futures import ProcessPoolExecutor
SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio')

def T(d): return np.arange(int(SR * d)) / SR
def filt(x, lo=None, hi=None, o=2):
    if lo and hi: s = butter(o, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = butter(o, lo, 'high', fs=SR, output='sos')
    else: s = butter(o, hi, 'low', fs=SR, output='sos')
    return sosfilt(s, x)
def env(n, a=.002, d=.3): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def norm(x, p=.9): return x / (np.max(np.abs(x)) + 1e-9) * p
def add(buf, x, at, g=1.0):
    i = int(at * SR)
    if i >= len(buf): return
    n = min(len(x), len(buf) - i); buf[i:i + n] += x[:n] * g
def verb(x, rt=1.2, wet=.25, pre=.012, seed=1, hi=5200):
    r = np.random.default_rng(seed); n = int(SR * rt); ir = r.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n); ir = filt(ir, 180, hi); ir /= np.sqrt(np.sum(ir ** 2)); w = fftconvolve(x, ir)
    y = np.zeros(len(w) + int(pre * SR)); y[:len(x)] += x; y[int(pre * SR):] += w * wet; return y

# ------------------------------------------------------------------ effects
def thump(f0, f1, d, seed=0): t = T(d); f = f1 + (f0 - f1) * np.exp(-t / .035); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .28))
def noise(d, seed=0): return np.random.default_rng(seed).standard_normal(int(SR * d))
def slam(power=1.0, seed=0):
    d = 1.1; r = np.random.default_rng(seed); b = np.zeros(int(SR * d)); add(b, thump(130, 44, .75), 0, 1.0); add(b, thump(210, 92, .35), .004, .6)
    add(b, filt(noise(.22, seed), 160, 1400) * env(int(.22 * SR), .001, .035), 0, .9); add(b, filt(noise(.09, seed + 1), 1200, 6000) * env(int(.09 * SR), .0005, .012), 0, .55)
    for i in range(14):  # ring frame rattle
        f = r.uniform(180, 1500); at = .02 + r.exponential(.07); q = T(.25); add(b, np.sin(2 * np.pi * f * q) * np.exp(-q / r.uniform(.02, .07)), at, .06 * power)
    add(b, thump(100, 40, .5), .115, .28); return np.tanh(verb(b, .9, .30) * (1.3 + power * .6))
def punch(seed=0, hard=0):
    b = np.zeros(int(SR * .4)); add(b, thump(260 - hard * 60, 90 - hard * 20, .22), 0, .9); add(b, filt(noise(.07, seed), 500, 3800) * env(int(.07 * SR), .0006, .014), 0, 1.1); add(b, filt(noise(.12, seed + 5), 200, 1100) * env(int(.12 * SR), .001, .03), .004, .8); return np.tanh(verb(b, .35, .16) * (1.6 + hard))
def chop(seed=0): b = np.zeros(int(SR * .5)); add(b, filt(noise(.05, seed), 1400, 9000) * env(int(.05 * SR), .0003, .008), 0, 1.4); add(b, filt(noise(.12, seed + 1), 500, 2600) * env(int(.12 * SR), .0008, .025), .001, .8); add(b, thump(190, 110, .12), 0, .5); return np.tanh(verb(b, .5, .25) * 1.8)
def whoosh(d=.28, lo=400, hi=1900, seed=0): n = noise(d, seed); t = T(d) / d; e = np.sin(np.pi * t) ** 2; a = filt(n, lo, hi, 1) * e; return a * .8
def bell(n=1, gap=.22):
    b = np.zeros(int(SR * (1.8 + gap * n))); t = T(1.8); parts = [(1, 1, 1.1), (2.02, .7, .8), (2.74, .75, .6), (3.76, .45, .45), (5.4, .4, .3), (6.8, .3, .2), (8.9, .22, .12)]; s = sum(a * np.sin(2 * np.pi * 640 * f * t + i) * np.exp(-t / d) for i, (f, a, d) in enumerate(parts)); s[:400] += filt(noise(400 / SR, 3), 2500) * .8
    for i in range(n): add(b, s, i * gap, 1)
    return verb(np.tanh(b * .7), 1.2, .22)
def rope(): t = T(.5); f = 74 + 26 * np.exp(-t / .05); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .11) + .5 * np.sin(2 * np.pi * np.cumsum(f * 2.7) / SR) * np.exp(-t / .06); return np.tanh((s + filt(noise(.5, 2), 300, 1500) * np.exp(-t / .03) * .5) * 1.4)
def grab(): b = np.zeros(int(SR * .3)); add(b, punch(9), 0, .6); add(b, filt(noise(.1, 4), 700, 3000) * env(int(.1 * SR), .002, .03), .03, .6); return b
def pyro(seed=0):
    d = 2.6; b = np.zeros(int(SR * d)); add(b, thump(90, 28, 1.6), 0, 1.4); add(b, filt(noise(1.6, seed), 60, 900) * env(int(1.6 * SR), .001, .28), 0, 1.6); add(b, filt(noise(.4, seed + 1), 1500, 9000) * env(int(.4 * SR), .0005, .05), 0, .9); r = np.random.default_rng(seed)
    for _ in range(70): at = .1 + r.exponential(.5); add(b, filt(noise(.02, r.integers(1e6)), 3000) * env(int(.02 * SR), .0002, .004), at, .5 * np.exp(-at))
    return np.tanh(verb(b, 2.0, .35) * 1.5)
def blip(fs, d=.07, kind='sq', g=.5):
    out = np.zeros(int(SR * (d * len(fs) + .12)))
    for i, f in enumerate(fs): t = T(d * 1.7); s = np.sign(np.sin(2 * np.pi * f * t)) * .5 + np.sin(2 * np.pi * f * t) * .5 if kind == 'sq' else np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t); add(out, s * env(len(t), .001, d * .6), i * d, g)
    return filt(out, None, 7000)
def supa():
    d = 2.2; t = T(d); b = np.zeros(int(SR * 2.8)); rise = filt(noise(.5, 7), 600, 7000) * (T(.5) / .5) ** 2; add(b, rise, 0, .5); add(b, pyro(3)[:int(1.8 * SR)], .45, .55)
    for i, m in enumerate([40, 47, 52, 56, 59, 64]): f = 440 * 2 ** ((m - 69) / 12); s = sum(np.sin(2 * np.pi * f * k * T(1.7) * (1 + .002 * j)) / k for k in range(1, 9) for j in (-1, 1)); add(b, s * env(int(1.7 * SR), .01, .7), .45 + i * .018, .10)
    return np.tanh(b * 1.3)
def slapmat(seed=0): b = np.zeros(int(SR * .5)); add(b, thump(170, 80, .3), 0, .9); add(b, filt(noise(.08, seed), 400, 3200) * env(int(.08 * SR), .0004, .016), 0, 1.3); return np.tanh(verb(b, .6, .25) * 1.7)

VOWEL = {'ah': [(730, 90, 1), (1150, 110, .6), (2500, 170, .28)], 'oh': [(500, 80, 1), (880, 100, .5), (2450, 160, .16)], 'oo': [(320, 70, 1), (800, 90, .25), (2250, 150, .08)], 'eh': [(580, 80, 1), (1750, 120, .5), (2500, 170, .3)], 'uh': [(620, 90, 1), (1190, 110, .45), (2400, 160, .2)]}
def reson(x, f, bw): r = np.exp(-np.pi * bw / SR); th = 2 * np.pi * f / SR; return lfilter([1 - r], [1, -2 * r * np.cos(th), r * r], x)
def crowd_voices(d, n, vowels, f_lo=120, f_hi=330, glide=(1.0, 1.0), attack=.15, seed=0, spread=.12, noise_mix=.25):
    """A stadium is just a few hundred throats: detuned glottal pulses through vowel formants."""
    r = np.random.default_rng(seed); N = int(SR * d); buses = {}; t = np.arange(N) / SR
    for i in range(n):
        v = vowels[i % len(vowels)]; k = (v, i % 5); f0 = np.exp(r.uniform(np.log(f_lo), np.log(f_hi))); g = glide[0] + (glide[1] - glide[0]) * t / d
        f = f0 * g * (1 + .012 * np.sin(2 * np.pi * r.uniform(4, 6.5) * t + r.uniform(0, 6))); ph = (np.cumsum(f) / SR + r.uniform()) % 1; s = (ph * 2 - 1) - np.roll(ph * 2 - 1, 9) * .6
        st = r.exponential(spread); e = np.clip((t - st) / attack, 0, 1) * np.clip((d - t) / (d * r.uniform(.25, .5)), 0, 1); buses[k] = buses.get(k, 0) + s * e * r.uniform(.4, 1)
    out = np.zeros(N)
    for (v, j), x in buses.items():
        sh = 1 + (j - 2) * .055
        for f, bw, a in VOWEL[v]: out += reson(x, f * sh, bw * 1.3) * a
    ns = filt(noise(d, seed + 9), 500, 3800, 1) * np.convolve(np.abs(out), np.ones(900) / 900, 'same'); return norm(out / (np.std(out) + 1e-9) * (1 - noise_mix) + ns / (np.std(ns) + 1e-9) * noise_mix)
def loopify(x, xf=1.2): n = int(SR * xf); a = x[:n]; b = x[-n:]; w = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = a * np.sqrt(w) + b * np.sqrt(1 - w); return y
def crowd_loop(level): 
    d = 9.2; r = np.random.default_rng(11 + level); N = int(SR * d)
    if level == 0:
        x = np.zeros(N); 
        for i in range(60): L = r.uniform(.35, 1.1); add(x, crowd_voices(L, 3, [['ah', 'eh', 'oh', 'uh'][i % 4]], 110, 260, seed=i, attack=.05, spread=.02), r.uniform(0, d - .4), r.uniform(.15, .5))
        x = x + filt(noise(d, 5), 250, 1500, 1) * .16; return norm(verb(loopify(x), 1.4, .5)[:N - int(1.2 * SR)], .7)
    t = np.arange(N) / SR; x = np.zeros(N)
    for i in range(16): add(x, crowd_voices(3.0, 26, ['ah', 'eh', 'ah', 'oh'], 150, 420, (1, .94), .3, 100 + i, .5, .35), i * .5, 1)
    for i in range(26): f = r.uniform(1900, 3000); L = r.uniform(.25, .6); q = T(L); add(x, np.sin(2 * np.pi * np.cumsum(f * (1 + .10 * np.sin(np.pi * q / L))) / SR) * np.sin(np.pi * q / L), r.uniform(0, d - 1), .10)
    return norm(verb(loopify(x[:N]), 1.6, .4)[:N - int(1.2 * SR)], .8)
def chant(vowel, d=.62, seed=0): x = crowd_voices(d, 150, vowel, 130, 300, (1.06, .90), .03, seed, .018, .22); return norm(verb(x, 1.0, .35))

# ------------------------------------------------------------------ band
def hz(m): return 440 * 2 ** ((m - 69) / 12)
_c = {}
def pluck(m, d, bright=.5, seed=0):
    k = (m, round(d, 3), bright, seed)
    if k not in _c:
        f = hz(m); n = SR / f; L = int(n - .5); N = int(SR * d); x = np.zeros(N); b = np.random.default_rng(seed + int(m)).uniform(-1, 1, L); b = lfilter([bright], [1, -(1 - bright)], b); b -= b.mean(); x[:L] = b[:N]; g = .5 * .9965 ** (110 / f * 1.2 + .4); a = np.zeros(L + 2); a[0] = 1; a[L] = -g; a[L + 1] = -g; _c[k] = lfilter([1], a, x)
    return _c[k]
def cab(x): x = filt(x, 85, 4700, 2); return x + reson(x, 520, 400) * .4 + reson(x, 2500, 900) * 1.2
def gtr(notes, total, drive=9, seed=0, mute=False):
    b = np.zeros(int(SR * total))
    for at, d, ms, pm in notes:
        for j, m in enumerate(ms): x = pluck(m, d + .03, .5 if not pm else .22, seed + j); e = np.ones(len(x)); 
        s = sum(pluck(m, d + .03, .55 if not pm else .20, seed + j)[:int(SR * (d + .03))] for j, m in enumerate(ms)); n = len(s); t = np.arange(n) / SR; s = s * (np.exp(-t / .07) if pm else 1); k = min(n, int(.015 * SR)); s[-k:] *= np.linspace(1, 0, k); add(b, s, at, 1.15 if pm else 1)
    return cab(np.tanh(filt(b, 90) * drive) * .8)
def lead(notes, total, wave='gtr', seed=0):
    b = np.zeros(int(SR * total))
    for at, d, m in notes:
        t = T(d + .04); vib = 1 + .009 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .12) / .15, 0, 1); f = hz(m) * vib * (1 - .03 * np.exp(-t / .02)); ph = np.cumsum(f) / SR; e = np.minimum(1, t / .008) * np.clip((d + .04 - t) / .04, 0, 1)
        if wave == 'gtr': s = np.tanh((2 * (ph % 1) - 1 + .7 * (2 * ((ph * 1.004) % 1) - 1)) * 2.4)
        elif wave == 'brass': s = sum(np.sin(2 * np.pi * ph * k) / k * np.clip(1.4 - k * .10 + np.minimum(1, t / .06) * .4, 0, 1) for k in range(1, 11)) * np.minimum(1, t / .025)
        elif wave == 'bell': s = sum(a * np.sin(2 * np.pi * ph * k) * np.exp(-t / q) for k, a, q in [(1, 1, 1.6), (2.0, .5, 1.1), (2.4, .5, .8), (3.0, .3, .6), (4.5, .2, .3)])
        elif wave == 'koto': s = pluck(m, d + .04, .75, seed)[:len(t)] * 2.2
        elif wave == 'surf': s = pluck(m, d + .04, .85, seed)[:len(t)] * 2.0 * (1 + .35 * np.sin(2 * np.pi * 11 * t))
        elif wave == 'choir': s = sum(2 * ((ph * (1 + x)) % 1) - 1 for x in (-.006, -.002, .003, .007)); s = sum(reson(s, f, w) * a for f, w, a in VOWEL['ah' if m < 62 else 'oh']) * 2.2 * np.minimum(1, t / .18)
        elif wave == 'organ': s = sum(np.sin(2 * np.pi * ph * k) * a for k, a in [(1, 1), (2, .7), (3, .5), (4, .5), (6, .3), (8, .25)]) * .5
        else: s = np.sin(2 * np.pi * ph)
        n = min(len(s), len(e)); add(b, s[:n] * e[:n], at, 1)
    if wave == 'gtr': b = filt(b, 250, 4200)
    dl = int(.33 * SR); b2 = b.copy(); b2[dl:] += b[:-dl] * .28; return b2
def bass(notes, total):
    b = np.zeros(int(SR * total))
    for at, d, m in notes: t = T(d); ph = hz(m) * t; s = (2 * (ph % 1) - 1) * .6 + np.sin(2 * np.pi * ph) * .8; add(b, s * np.exp(-t / .5) * np.clip((d - t) / .01, 0, 1), at, 1)
    return np.tanh(filt(b, None, 900) * 1.6)
KIT = {}
def kit():
    if KIT: return KIT
    KIT['k'] = np.tanh((thump(150, 48, .32) * 1.3 + np.pad(filt(noise(.02, 1), 1800, 7000) * env(int(.02 * SR), .0003, .004), (0, int(.32 * SR) - int(.02 * SR))) * .7) * 1.5)
    t = T(.38); s = filt(noise(.38, 2), 900, 9000) * np.exp(-t / .085) + (np.sin(2 * np.pi * 188 * t) + np.sin(2 * np.pi * 331 * t) * .6) * np.exp(-t / .05) * .9; g = verb(s, .55, .55); g[int(.30 * SR):] *= np.linspace(1, 0, len(g) - int(.30 * SR)) ** 3; KIT['s'] = np.tanh(g[:int(.42 * SR)] * 1.5)
    KIT['h'] = filt(noise(.06, 3), 7000) * env(int(.06 * SR), .0004, .018) * .55; KIT['o'] = filt(noise(.3, 4), 6500) * env(int(.3 * SR), .0004, .10) * .5; KIT['c'] = filt(noise(1.6, 5), 3500) * env(int(1.6 * SR), .0006, .5) * .8
    for i, f in enumerate((160, 120, 86)): KIT['tuv'[i]] = np.tanh(thump(f * 1.7, f, .5) * 1.7)
    KIT['T'] = np.tanh(verb(thump(120, 52, .8) + np.pad(filt(noise(.1, 8), 200, 1800) * env(int(.1 * SR), .001, .02), (0, int(.8 * SR) - int(.1 * SR))), 1.0, .4) * 1.5); KIT['p'] = filt(sum(np.pad(noise(.12, 20 + i) * env(int(.12 * SR), .0005, .02), (int(i * .011 * SR), int((3 - i) * .011 * SR))) for i in range(4)), 900, 5200) * .9
    return KIT
def drums(pats, total, step, g=1.0):
    K = kit(); b = np.zeros(int(SR * total) + SR)
    for bar, lines in enumerate(pats):
        for ln in lines.split('|'):
            ins, pat = ln.strip().split(':')
            for i, ch in enumerate(pat):
                if ch in 'xX': add(b, K[ins], (bar * 16 + i) * step, (1.0 if ch == 'X' else .72) * g)
    return b[:int(SR * total)]
MODES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10], 'phrygian': [0, 1, 3, 5, 7, 8, 10], 'phrygianDom': [0, 1, 4, 5, 7, 8, 10], 'japan': [0, 2, 3, 7, 8, 12, 14], 'mixo': [0, 2, 4, 5, 7, 9, 10]}
def deg(mode, d): s = MODES[mode]; return s[d % 7] + 12 * (d // 7)
ROCK = 'k:X.....x.X.x.....|s:....X.......X...|h:x.x.x.x.x.x.x.x.'; FAST = 'k:X.x.X.x.X.x.X.x.|s:..X...X...X...X.|h:x.x.x.x.x.x.x.x.'; HALF = 'k:X.........x.....|s:........X.......|h:x...x...x...x...'; FILL = 'k:X...X...X...X...|s:....X..XX.X.X...|t:........X.X.....|u:............X.X.|v:..............XX'
CR = '|c:X...............'; STOMP = 'T:X..xX.....X.X...|p:....X.......X...'; STRUT = 'k:X.....xX..x.....|p:....X.......X...|s:....x.......x...|h:x.xxx.xxx.xxx.xx|o:..............x.'; TAIKO = 'T:X..X..X.X..X..x.|t:..x..x...x..x.xx|s:....X.......X...'
SONGS = {
 'title': dict(key=40, bpm=132, mode='minor', prog=[0, 5, 6, 0, 0, 5, 6, 6, 2, 6, 0, 5, 2, 6, 7, 7], rhy='X--xX--xX---x.xx', drum=ROCK, lead='gtr', mel=[(0, 6, 7), (6, 2, 6), (8, 6, 9), (14, 2, 8), (16, 8, 7), (24, 8, 4), (32, 6, 6), (38, 2, 7), (40, 6, 8), (46, 2, 6), (48, 14, 7), (64, 6, 11), (70, 2, 10), (72, 6, 9), (78, 2, 8), (80, 12, 9), (96, 4, 8), (100, 4, 9), (104, 4, 10), (108, 4, 8), (112, 14, 11), (128, 6, 9), (134, 2, 10), (136, 8, 11), (144, 6, 10), (150, 2, 9), (152, 8, 8), (160, 6, 7), (166, 2, 9), (168, 8, 11), (176, 16, 12), (192, 6, 9), (198, 2, 10), (200, 8, 11), (208, 6, 13), (214, 2, 12), (216, 8, 11), (224, 28, 14)]),
 'select': dict(key=45, bpm=112, mode='dorian', prog=[0, 0, 3, 3, 0, 0, 6, 3], rhy='X..x..X.x.X...xx', drum=STRUT, lead='organ', mel=[(0, 3, 7), (3, 3, 9), (6, 4, 10), (16, 3, 9), (19, 3, 7), (22, 6, 6), (32, 3, 7), (35, 3, 9), (38, 6, 11), (48, 4, 10), (52, 4, 9), (56, 6, 7), (64, 3, 7), (67, 3, 9), (70, 4, 10), (80, 3, 11), (83, 3, 12), (86, 6, 14), (96, 6, 13), (102, 6, 12), (112, 6, 10), (118, 8, 9)], lg=.35),
 'victory': dict(key=43, bpm=138, mode='major', prog=[0, 3, 4, 0], rhy='X-----X-X-X-X---', drum=ROCK, lead='brass', mel=[(0, 3, 4), (3, 3, 4), (6, 2, 4), (8, 8, 7), (16, 4, 8), (20, 4, 7), (24, 4, 5), (28, 4, 8), (32, 4, 7), (36, 4, 8), (40, 8, 9), (48, 16, 11)], lg=.8),
 'steele': dict(key=40, bpm=126, mode='major', prog=[0, 3, 4, 3, 0, 5, 3, 4], rhy='X---X-xxX---X-X-', drum=ROCK, lead='gtr', mel=[(0, 4, 4), (4, 4, 5), (8, 8, 7), (16, 4, 9), (20, 4, 8), (24, 8, 7), (32, 4, 8), (36, 4, 7), (40, 8, 8), (48, 4, 7), (52, 4, 5), (56, 8, 4), (64, 4, 7), (68, 4, 9), (72, 8, 11), (80, 4, 12), (84, 4, 11), (88, 8, 9), (96, 4, 10), (100, 4, 9), (104, 8, 7), (112, 16, 8)]),
 'voltage': dict(key=45, bpm=160, mode='minor', prog=[0, 0, 5, 6, 0, 0, 3, 6], rhy='xxXxxxXxxxXxXxXx', drum=FAST, lead='gtr', mel=[(i * 2, 2, d) for i, d in enumerate([7, 9, 11, 9, 7, 9, 11, 14, 13, 11, 9, 11, 7, 9, 7, 4, 5, 7, 9, 11, 12, 11, 9, 7, 6, 8, 10, 12, 13, 12, 10, 8] * 2)]),
 'graves': dict(key=38, bpm=72, mode='phrygian', prog=[0, 0, 1, 0], rhy='X-------X---X---', drum=HALF, lead='choir', mel=[(0, 12, 7), (12, 4, 8), (16, 16, 7), (32, 8, 8), (40, 8, 9), (48, 16, 7)], bells=1, lg=.7),
 'kodiak': dict(key=36, bpm=92, mode='minor', prog=[0, 0, 5, 6, 0, 0], rhy='X..X..X.X.......', drum=STOMP, lead='brass', mel=[(0, 6, 0), (6, 6, 2), (12, 4, 4), (16, 12, 3), (32, 6, 5), (38, 6, 4), (44, 4, 2), (48, 14, 6), (64, 6, 7), (70, 6, 9), (76, 4, 11), (80, 14, 7)], lg=.75, oct=-12),
 'gideon': dict(key=43, bpm=114, mode='mixo', prog=[0, 6, 3, 0, 0, 6, 3, 4], rhy='X..X..X...x.X.x.', drum=STRUT, lead='brass', mel=[(0, 3, 7), (3, 3, 8), (6, 6, 9), (16, 3, 9), (19, 3, 8), (22, 8, 6), (32, 3, 7), (35, 3, 5), (38, 3, 7), (41, 3, 9), (48, 12, 11), (64, 3, 11), (67, 3, 12), (70, 6, 11), (80, 3, 10), (83, 3, 9), (86, 8, 8), (96, 3, 7), (99, 3, 8), (102, 3, 9), (105, 3, 10), (112, 14, 11)], lg=.6),
 'cometa': dict(key=40, bpm=150, mode='phrygianDom', prog=[0, 1, 0, 1, 3, 1, 0, 0], rhy='X.x.x.X.X.x.x.X.', drum=FAST, lead='surf', mel=[(0, 2, 7), (2, 2, 8), (4, 2, 9), (6, 2, 8), (8, 6, 7), (16, 2, 8), (18, 2, 9), (20, 2, 10), (22, 2, 9), (24, 6, 8), (32, 2, 9), (34, 2, 8), (36, 2, 7), (38, 2, 5), (40, 6, 7), (48, 2, 5), (50, 2, 4), (52, 2, 2), (54, 2, 1), (56, 6, 4), (64, 2, 10), (66, 2, 11), (68, 2, 12), (70, 2, 11), (72, 6, 10), (80, 2, 9), (82, 2, 8), (84, 2, 7), (86, 2, 8), (88, 6, 9), (96, 4, 8), (100, 4, 9), (104, 4, 11), (108, 4, 12), (112, 14, 14)], lg=1.0, brass=1),
 'arashi': dict(key=45, bpm=138, mode='japan', prog=[0, 0, 5, 6, 0, 0, 5, 3], rhy='X--xxxX-x.X-xxxx', drum=TAIKO, lead='koto', mel=[(0, 2, 4), (2, 2, 3), (4, 4, 5), (8, 2, 4), (10, 2, 3), (12, 4, 2), (16, 8, 0), (32, 2, 4), (34, 2, 5), (36, 4, 6), (40, 2, 5), (42, 2, 4), (44, 4, 3), (48, 12, 4), (64, 2, 7), (66, 2, 6), (68, 4, 8), (72, 2, 7), (74, 2, 6), (76, 4, 5), (80, 8, 4), (96, 2, 5), (98, 2, 4), (100, 4, 3), (104, 4, 2), (108, 4, 3), (112, 14, 7)], lg=1.2, chords='minor'),
 'jax': dict(key=40, bpm=124, mode='minor', prog=[0, 0, 6, 0, 0, 3, 6, 5], rhy='X..xX.x.X..xX.xx', drum=TAIKO, lead='gtr', mel=[(0, 3, 7), (3, 3, 9), (6, 2, 7), (8, 8, 11), (16, 3, 10), (19, 3, 9), (22, 10, 7), (32, 3, 8), (35, 3, 6), (38, 2, 8), (40, 8, 10), (48, 14, 7), (64, 3, 11), (67, 3, 13), (70, 2, 11), (72, 8, 14), (80, 3, 12), (83, 3, 11), (86, 10, 10), (96, 3, 10), (99, 3, 8), (102, 2, 6), (104, 8, 8), (112, 14, 9)], lg=.6),
 'dash': dict(key=42, bpm=128, mode='mixo', prog=[0, 0, 6, 3, 0, 0, 6, 4], rhy='X--x..X-X.x.X-x.', drum=ROCK, lead='gtr', mel=[(0, 2, 7), (2, 2, 9), (4, 4, 11), (8, 2, 9), (10, 6, 7), (16, 2, 7), (18, 2, 9), (20, 4, 11), (24, 8, 12), (32, 2, 13), (34, 2, 12), (36, 4, 10), (40, 2, 8), (42, 6, 6), (48, 4, 7), (52, 4, 10), (56, 8, 9), (64, 2, 11), (66, 2, 13), (68, 4, 14), (72, 2, 13), (74, 6, 11), (80, 2, 11), (82, 2, 13), (84, 4, 14), (88, 8, 16), (96, 4, 13), (100, 4, 12), (104, 8, 10), (112, 4, 11), (116, 4, 9), (120, 8, 8)], lg=.6, brass=1),
 'frankie': dict(key=43, bpm=122, mode='mixo', prog=[0, 0, 6, 3, 0, 0, 3, 4], rhy='X..xX..xX.x.X.x.', drum=STRUT, lead='brass', mel=[(0, 2, 7), (2, 2, 7), (4, 4, 9), (10, 4, 11), (16, 2, 11), (18, 2, 9), (20, 4, 7), (26, 4, 9), (32, 2, 6), (34, 2, 8), (36, 4, 10), (42, 4, 8), (48, 10, 7), (64, 2, 11), (66, 2, 11), (68, 4, 12), (74, 4, 14), (80, 2, 14), (82, 2, 12), (84, 4, 11), (90, 4, 9), (96, 2, 10), (98, 2, 11), (100, 4, 12), (106, 4, 10), (112, 14, 11)], lg=.65),
 'brisket': dict(key=40, bpm=104, mode='mixo', prog=[0, 0, 3, 0, 4, 3, 0, 0], rhy='X..xX.x.X..x..x.', drum=STOMP, lead='gtr', mel=[(0, 3, 4), (3, 3, 5), (6, 4, 7), (12, 4, 9), (16, 6, 7), (24, 6, 4), (32, 3, 7), (35, 3, 8), (38, 4, 10), (44, 4, 9), (48, 12, 7), (64, 3, 11), (67, 3, 10), (70, 4, 8), (76, 4, 9), (80, 3, 10), (83, 3, 8), (86, 8, 7), (96, 6, 4), (102, 6, 5), (108, 4, 2), (112, 14, 0)], lg=.7),
 'val': dict(key=41, bpm=120, mode='dorian', prog=[0, 6, 3, 0, 0, 6, 3, 4], rhy='X--X--X-X--X--X-', drum=TAIKO, lead='brass', mel=[(0, 6, 0), (6, 2, 2), (8, 8, 4), (16, 6, 5), (22, 2, 4), (24, 8, 3), (32, 6, 5), (38, 2, 6), (40, 8, 7), (48, 14, 4), (64, 6, 7), (70, 2, 8), (72, 8, 9), (80, 6, 10), (86, 2, 9), (88, 8, 8), (96, 6, 7), (102, 2, 8), (104, 8, 9), (112, 14, 11)], lg=.7, choir=1),
}
def song(name):
    S = SONGS[name]; step = 60 / S['bpm'] / 4; bars = len(S['prog']); total = bars * 16 * step; key = S['key']; cm = S.get('chords', S['mode']); g = []; bs = []
    for b, d in enumerate(S['prog']):
        root = key + deg(cm, d); r = S['rhy']; i = 0
        if root - key > 7: root -= 12
        while i < 16:
            if r[i] in 'xX':
                j = i + 1
                while j < 16 and r[j] == '-': j += 1
                if r[i] == 'X' and j == i + 1:
                    while j < 16 and r[j] == '.': j += 1
                    j = min(j, i + 3)
                at = (b * 16 + i) * step; d2 = (j - i) * step; g.append((at, d2, [root, root + 7, root + 12] if r[i] == 'X' else [root, root + 7], r[i] == 'x'))
            i += 1
        for i in range(0, 16, 2): bs.append(((b * 16 + i) * step, step * 1.9, root - 12 if root - 12 >= 26 else root))
    L = gtr(g, total, 9, 0); R = gtr(g, total, 9, 50); pats = [(S['drum'] + (CR if b % 4 == 0 else '')) if (b + 1) % 4 or bars < 4 else FILL if S['drum'] in (ROCK, FAST) else S['drum'] for b in range(bars)]; dr = drums(pats, total, step); ba = bass(bs, total)
    o = 24 + S.get('oct', 0) if S['lead'] in ('gtr', 'surf', 'koto', 'bell') else 12 + S.get('oct', 0) + (12 if key < 42 else 0); mel = [(a * step, l * step * .96, key + o + deg(S['mode'], d) - (0 if S['lead'] != 'gtr' else 0)) for a, l, d in S['mel']]; ld = lead(mel, total, S['lead']); ld = verb(norm(ld, .8), 1.1, .25)[:int(SR * total)]
    hm = np.zeros(int(SR * total))
    if S.get('choir') or S.get('bells'): 
        for b, d in enumerate(S['prog']): hm += lead([(b * 16 * step, 15.8 * step, key + 24 + deg(cm, d + x)) for x in (0,)], total, 'choir') + lead([(b * 16 * step, 15.8 * step, key + 24 + deg(cm, d + 4))], total, 'choir')
        hm = norm(hm, .45)
    if S.get('bells'): hm += norm(lead([(b * 16 * step, 14 * step, key + 24) for b in range(bars)], total, 'bell'), .7)
    if S.get('brass') or name == 'title': hm += norm(lead([(a, l, m - (12 if name == 'title' else 3)) for a, l, m in mel if l > step * 3], total, 'brass'), .32)
    lg = S.get('lg', .62); rm = lambda x: x / (np.std(x) + 1e-9); mono = norm(dr, 1) * 1.05 + rm(ba) * .12 + ld * lg * .75 + hm
    st = np.stack([mono + rm(L) * .105, mono + rm(R) * .105], 1); w = verb(mono * .4 + (L + R) / np.std(L) * .02, 1.0, .5, seed=4)[:len(mono)]; st += w[:, None] * .12; st = np.tanh(st * .95); return st / np.max(np.abs(st)) * .92

FX = {
 'bell1': lambda: bell(1), 'bell3': lambda: bell(3, .27), 'slam1': lambda: slam(.7, 1), 'slam2': lambda: slam(1.0, 2), 'slam3': lambda: slam(1.6, 3), 'punch1': lambda: punch(1), 'punch2': lambda: punch(2), 'punch3': lambda: punch(3, 1), 'chop': lambda: chop(4), 'whoosh1': lambda: whoosh(.24), 'whoosh2': lambda: whoosh(.42, 250, 1300, 3), 'rope': rope, 'grab': grab, 'count': lambda: slapmat(2), 'pyro': lambda: pyro(1), 'supa': supa,
 'ui_move': lambda: blip([660], .04), 'ui_ok': lambda: blip([523, 784, 1046], .055), 'ui_back': lambda: blip([420, 300], .06), 'good': lambda: blip([880, 1318], .06, 'sine', .7), 'perfect': lambda: blip([1046, 1318, 1568, 2093], .05, 'sine', .7), 'bad': lambda: blip([170, 130], .11), 'tier': lambda: blip([392, 523, 659, 784], .06), 'tick': lambda: blip([1200], .025, 'sq', .35),
 'pop': lambda: norm(verb(crowd_voices(3.2, 210, ['ah', 'eh', 'ah', 'oh'], 150, 430, (1.05, .92), .10, 1, .10, .34), 1.6, .4)), 'ooh': lambda: norm(verb(crowd_voices(1.9, 170, ['oh', 'oo', 'oh'], 120, 300, (1.12, .78), .07, 2, .05, .2), 1.4, .4)), 'boo': lambda: norm(verb(crowd_voices(2.8, 170, ['oo', 'oo', 'oh'], 95, 210, (1.0, .88), .16, 3, .15, .15), 1.4, .35)), 'one': lambda: chant(['uh', 'ah'], .55, 5), 'two': lambda: chant(['oo', 'oo', 'oh'], .55, 6), 'three': lambda: chant(['eh', 'eh', 'ah'], .8, 7), 'hey': lambda: chant(['eh', 'ah'], .42, 8),
 'crowd0': lambda: crowd_loop(0), 'crowd1': lambda: crowd_loop(1),
}
def render(name):
    x = song(name[6:]) if name.startswith('music_') else FX[name](); x = np.asarray(x, dtype=np.float64); x = x / np.max(np.abs(x)) * .9 if not name.startswith('music_') else x
    loop = name.startswith('crowd') or (name.startswith('music_') and name != 'music_victory')
    if not loop: k = min(len(x), int(.02 * SR)); x[-k:] = (x[-k:].T * np.linspace(1, 0, k)).T
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, SR, (x * 32767).astype(np.int16)); br = '112k' if name.startswith('music_') else '80k' if loop or len(x) > SR * 1.5 else '72k'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-c:a', 'libmp3lame', '-b:a', br, os.path.join(OUT, name + '.mp3')], check=True)
    m = x.mean(1) if x.ndim == 2 else x; sp = np.abs(np.fft.rfft(m)) ** 2; fr = np.fft.rfftfreq(len(m), 1 / SR); return f'{name:16s} {len(m) / SR:6.2f}s rms {np.sqrt(np.mean(m ** 2)):.3f} centroid {np.sum(fr * sp) / np.sum(sp):6.0f} Hz'
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = sys.argv[1:] or list(FX) + ['music_' + s for s in SONGS]
    with ProcessPoolExecutor(max_workers=4) as ex:
        for r in ex.map(render, names): print(r, flush=True)
