#!/usr/bin/env python3
"""Generates the broadcast voices from js/data/commentary.js with Kokoro-82M (Apache-2.0).
Usage: python3 tools/make_voices.py <kokoro.onnx> <voices dir with *.bin> [--add]   (--add keeps every recorded line and makes only the missing ones)
Needs: pip install onnxruntime kokoro-onnx numpy scipy. Output: audio/voices.mp3 + audio/voices.json"""
import json, os, subprocess, sys, tempfile
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.signal import butter, sosfilt, fftconvolve, resample
from scipy.io import wavfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SR = 24000
# voice (or blend), speed, pitch factor (>1 higher), drive, room, language
CAST = {
 'buck': (['am_michael', 'am_fenrir'], 1.20, 1.05, 2.6, .05, 'en-us'), 'mouth': (['am_puck'], 1.16, 1.03, 2.0, .05, 'en-us'), 'ring': (['am_onyx', 'bm_george'], .92, .98, 2.2, .55, 'en-us'), 'ref': (['am_eric'], 1.1, 1.04, 3.0, .25, 'en-us'),
 'steele': (['am_fenrir'], 1.10, .95, 2.8, .12, 'en-us'), 'voltage': (['am_puck', 'am_fenrir'], 1.28, 1.02, 4.5, .12, 'en-us'), 'graves': (['am_onyx'], .78, .84, 1.6, .60, 'en-us'), 'kodiak': (['am_onyx', 'am_adam'], .86, .80, 2.4, .2, 'en-us'),
 'frankie': (['am_puck', 'am_liam'], 1.06, 1.08, 2.4, .12, 'en-us'), 'brisket': (['am_onyx', 'am_fenrir'], .96, .84, 3.0, .14, 'en-us'),
 'dash': (['am_liam', 'am_puck'], 1.10, 1.03, 2.2, .12, 'en-us'), 'gideon': (['bm_fable'], .98, 1.0, 1.4, .10, 'en-gb'), 'cometa': (['em_alex'], 1.08, 1.02, 2.0, .12, 'en-us'), 'arashi': (['jm_kumo'], .92, .95, 1.5, .15, 'en-us'), 'jax': (['am_fenrir', 'am_onyx'], 1.14, .88, 5.0, .16, 'en-us'), 'val': (['bf_emma', 'bf_isabella'], 1.02, .96, 1.9, .14, 'en-gb'),
}
_k = None
def engine():
    global _k
    if _k is None:
        import onnxruntime as ort
        from kokoro_onnx.tokenizer import Tokenizer
        o = ort.SessionOptions(); o.intra_op_num_threads = 1; _k = (ort.InferenceSession(sys.argv[1], o, providers=['CPUExecutionProvider']), Tokenizer())
    return _k
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def comp(x, th=.12, ratio=4, rel=.09):
    e = np.abs(x); n = int(SR * .006); e = np.convolve(e, np.ones(n) / n, 'same'); g = np.where(e > th, (th + (e - th) / ratio) / np.maximum(e, 1e-6), 1); m = int(SR * rel); return x * np.convolve(g, np.ones(m) / m, 'same')
def speak(job):
    key, who, text = job; sess, tok = engine(); names, speed, pitch, drive, room, lang = CAST[who]
    ph = tok.phonemize(text, lang)[:500]; ids = tok.tokenize(ph); st = np.mean([np.fromfile(os.path.join(sys.argv[2], n + '.bin'), np.float32).reshape(-1, 1, 256) for n in names], axis=0)
    inp = [i.name for i in sess.get_inputs()]; feed = {}
    for i in sess.get_inputs():
        if i.name in ('input_ids', 'tokens'): feed[i.name] = np.array([[0, *ids, 0]], np.int64)
        elif i.name == 'style': feed[i.name] = st[min(len(ids), len(st) - 1)]
        elif i.name == 'speed': feed[i.name] = np.array([speed / pitch], np.float32)
    x = np.asarray(sess.run(None, feed)[0]).reshape(-1).astype(np.float64)
    if pitch != 1: x = resample(x, int(len(x) / pitch))
    a = np.where(np.abs(x) > .012 * np.max(np.abs(x)) + 1e-4)[0]; x = x[max(0, a[0] - 300):a[-1] + 1500]
    x = band(x, 95, 9500); x = x / np.max(np.abs(x)); x = x + band(x, 1800, 4200) * .55; x = comp(x); x = np.tanh(x / np.max(np.abs(x)) * drive); 
    if room > 0:
        n = int(SR * (.35 + room * 1.6)); r = np.random.default_rng(3); ir = r.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n); ir = band(ir, 250, 4200); ir /= np.sqrt(np.sum(ir ** 2)); w = fftconvolve(x, ir); y = np.zeros(len(w) + int(.03 * SR)); y[:len(x)] = x; y[int(.03 * SR):] += w * room * .42; x = y
    x = x / np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) * .20; x = np.tanh(x * 1.1); f = int(.012 * SR); x[-f:] *= np.linspace(1, 0, f)
    with tempfile.TemporaryDirectory() as d:
        w, m = os.path.join(d, 'a.wav'), os.path.join(d, 'a.mp3'); wavfile.write(w, SR, (x * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', '56k', '-write_xing', '0', '-id3v2_version', '0', m], check=True); return key, len(x) / SR, open(m, 'rb').read()
if __name__ == '__main__':
    src = "import('%s/js/data/commentary.js').then(m=>console.log(JSON.stringify(m.SCRIPT)))" % os.path.abspath(ROOT); script = json.loads(subprocess.run(['node', '-e', src], capture_output=True, text=True, check=True).stdout)
    jobs = [(f'{t}_{i}', l[0], l[2] if len(l) > 2 and l[2] else l[1]) for t, ls in script.items() for i, l in enumerate(ls)]; index, blob = {}, b''
    if '--add' in sys.argv: index = json.load(open(os.path.join(ROOT, 'audio', 'voices.json'))); blob = open(os.path.join(ROOT, 'audio', 'voices.mp3'), 'rb').read(); jobs = [j for j in jobs if j[0] not in index]
    with ProcessPoolExecutor(4) as ex:
        for key, dur, data in ex.map(speak, jobs, chunksize=4): index[key] = [len(blob), len(data), round(dur, 2)]; blob += data
    open(os.path.join(ROOT, 'audio', 'voices.mp3'), 'wb').write(blob); json.dump(index, open(os.path.join(ROOT, 'audio', 'voices.json'), 'w'), separators=(',', ':')); print(len(jobs), 'lines', round(len(blob) / 1e6, 2), 'MB', round(sum(v[2] for v in index.values())), 's')
