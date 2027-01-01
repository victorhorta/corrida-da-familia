"""Compõe e toca as três músicas originais do jogo (numpy/scipy), sem amostras externas além dos gritos.
uso: python3 tools/musica.py praia|serra|cidade saida.wav pasta_dos_gritos"""
import sys, numpy as np
from scipy.signal import lfilter, butter, sosfilt
SR = 44100; rs = np.random.RandomState(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def fade(x, r=.012): k = min(len(x), int(r * SR)); x[-k:] *= np.linspace(1, 0, k); return x
# ---- cordas (Karplus-Strong)
def pluck(m, dur, bright=.5, damp=.996, pick=.13):
    n = int(dur * SR); P = SR / hz(m) - .5; p = int(P); f = P - p; e = rs.uniform(-1, 1, p + 1); e = lfilter([bright], [1, bright - 1], e); k = max(1, int(p * pick)); e = e - np.roll(e, k)
    x = np.zeros(n); x[:min(n, p + 1)] = e[:n]; a = np.zeros(p + 3); a[0] = 1; w = [(1 - f) * .5, .5, f * .5]; a[p] -= damp * w[0]; a[p + 1] -= damp * w[1]; a[p + 2] -= damp * w[2]; y = lfilter([1], a, x); return fade(y / (np.abs(y).max() + 1e-9))
def cab(x, g, hi=4300): x = np.tanh(hp(x, 110) * g); x = bp(x, 95, hi, 2); return x + .6 * bp(x, 1700, 3000, 1)
_c = {}
def memo(k, f):
    if k not in _c: _c[k] = f()
    return _c[k]
def gtr(notes, dur, mute=False, g=7): # acorde distorcido
    def f():
        x = sum(pluck(m, dur + .05, .55, .965 if mute else .9975) for m in notes); return fade(cab(x, g) * .5, .03)
    return memo(('g', tuple(notes), round(dur, 3), mute, g), f)
def chuck(notes, dur, wah): # guitarra limpa com wah
    def f():
        x = sum(pluck(m, max(.09, dur), .8, .985) for m in notes); c = 700 + wah * 1500; return fade((bp(x, c * .6, c * 1.5, 1) * 1.5 + x * .15) * .35, .02)
    return memo(('c', tuple(notes), round(dur, 3), wah), f)
def bass(m, dur, slap=0):
    def f():
        n = int((dur + .04) * SR); t = np.arange(n) / SR; f0 = hz(m); x = np.zeros(n)
        for k in range(1, 22): x += np.sin(2 * np.pi * f0 * k * t * (1 + .00006 * k * k)) / k ** .95 * np.exp(-t * (1.6 + k * (.9 if slap else 1.5)))
        x = np.tanh(x * 1.3) * .7; x[:] *= np.minimum(1, t / .003)
        if slap: x += hp(rs.randn(n), 1800) * np.exp(-t / .006) * .25 + bp(x, 900, 3200, 1) * .7
        return fade(x, .025)
    return memo(('b', m, round(dur, 3), slap), f)
def lead(ev, bpm, total): # solo de guitarra: [(tempo, nota, duração, bend)]
    n = int(total * 60 / bpm * SR); fr = np.full(n, hz(69.)); am = np.zeros(n); spb = 60 / bpm
    for b, m, d, *q in ev:
        i, j = int(b * spb * SR), min(n, int((b + d) * spb * SR)); k = j - i; t = np.arange(k) / SR; bend = q[0] if q else 0; c = m - bend * np.exp(-t / .055) + .22 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .16) / .2, 0, 1); fr[i:j] = hz(c); e = np.minimum(1, t / .004) * (.72 + .28 * np.exp(-t / .12)); r = min(k, 500); e[-r:] *= np.linspace(1, 0, r); am[i:j] = e
    ph = 2 * np.pi * np.cumsum(fr) / SR; x = sum(np.sin(k * ph + k * .3) / k ** .9 * (fr * k < 9000) for k in range(1, 15)); x = np.tanh(lp(x, 3600) * 2.6 + .25) - .24; x = bp(x, 180, 4600, 2) * am; D = int(.75 * spb * SR); y = x.copy()
    for k, g in ((1, .28), (2, .11)): y[k * D:] += lp(x[:-k * D], 2400) * g
    return y * .42
def organ(notes, dur, perc=1):
    def f():
        n = int((dur + .05) * SR); t = np.arange(n) / SR; x = np.zeros(n); les = 1 + .0025 * np.sin(2 * np.pi * 6.4 * t) / 6.4
        for m in notes:
            for h, g in ((.5, .55), (1, .8), (1.5, .45), (2, .5), (3, .22), (4, .25), (6, .1)): x += np.sin(2 * np.pi * hz(m) * h * (t + .00035 * np.sin(2 * np.pi * 6.4 * t))) * g
            if perc: x += np.sin(2 * np.pi * hz(m) * 3 * t) * np.exp(-t / .09) * .7
        x *= (1 + .16 * np.sin(2 * np.pi * 6.4 * t + 1)) * np.minimum(1, t / .004); return fade(np.tanh(x / len(notes) * 1.1) * .32, .03)
    return memo(('o', tuple(notes), round(dur, 3)), f)
def brass(notes, dur):
    def f():
        n = int((dur + .06) * SR); t = np.arange(n) / SR; x = np.zeros(n)
        for m in notes:
            for dt in (-.07, .0, .08):
                fr = hz(m + dt - .5 * np.exp(-t / .018)); ph = 2 * np.pi * np.cumsum(fr) / SR
                for k in range(1, 16): x += np.sin(k * ph + dt * 40) / k * np.minimum(1, t / (.008 + .003 * k)) * np.exp(-t * .12 * k)
        return fade(bp(np.tanh(x / len(notes) * .8), 170, 6500, 1) * .36, .045)
    return memo(('h', tuple(notes), round(dur, 3)), f)
# ---- bateria
def drums():
    K = {}; n = int(.34 * SR); t = np.arange(n) / SR; K['k'] = np.tanh(np.sin(2 * np.pi * (49 * t + 3.9 * (1 - np.exp(-t / .024)))) * np.exp(-t / .12) * 1.7) * .95 + hp(rs.randn(n), 2500) * np.exp(-t / .003) * .25
    n = int(.36 * SR); t = np.arange(n) / SR; w = rs.randn(n); K['s'] = np.tanh((np.sin(2 * np.pi * 188 * t) * np.exp(-t / .055) * .9 + np.sin(2 * np.pi * 331 * t) * np.exp(-t / .03) * .5 + hp(w, 1300) * np.exp(-t / .085) * .55 + bp(rs.randn(n), 400, 5000) * np.exp(-t / .16) * .16) * 1.3) * .8; K['g'] = K['s'] * .22
    def metal(d, lo): n = int(d * 5 * SR); t = np.arange(n) / SR; x = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (2053, 3061, 3691, 4523, 5407, 6421)) * .1 + rs.randn(n) * .55; return fade(hp(x, lo, 4) * np.exp(-t / d) * .4)
    K['h'] = metal(.028, 7500); K['o'] = metal(.17, 7000); K['c'] = metal(.6, 4200) * 1.3; K['r'] = metal(.1, 6000) * .6
    n = int(.25 * SR); t = np.arange(n) / SR; K['b'] = bp(np.sign(np.sin(2 * np.pi * 562 * t)) + np.sign(np.sin(2 * np.pi * 845 * t)), 500, 4000, 1) * np.exp(-t / .07) * .25
    c = np.zeros(n); [c.__setitem__(slice(int(d * SR), None), c[int(d * SR):] + (rs.randn(n) * np.exp(-t / .012))[:n - int(d * SR)]) for d in (0, .011, .023)]; K['p'] = bp(c + rs.randn(n) * np.exp(-t / .07) * .35, 800, 4200) * .7
    for i, f in enumerate((170, 128, 92)): n = int(.4 * SR); t = np.arange(n) / SR; K['t%d' % i] = np.sin(2 * np.pi * (f * t + f * .02 * (1 - np.exp(-t / .03)))) * np.exp(-t / .13) * .9 + lp(rs.randn(n), 1500) * np.exp(-t / .02) * .2
    K['m'] = metal(.045, 5200) * .8; return K
D = drums()
class Mix:
    def __init__(s, bpm, beats): s.spb = 60 / bpm; s.n = int(round(beats * s.spb * SR)); s.t = {}; s.beats = beats
    def add(s, bus, beat, x, g=1, pan=0, sw=0): # o que passa do fim volta ao começo: laço sem emenda
        if bus not in s.t: s.t[bus] = np.zeros((2, s.n))
        if sw and abs(beat * 4 % 2 - 1) < .01: beat += sw / 4
        i = int(beat * s.spb * SR) % s.n; L, R = g * np.cos((pan + 1) * np.pi / 4) * 1.414, g * np.sin((pan + 1) * np.pi / 4) * 1.414
        while len(x): k = min(len(x), s.n - i); s.t[bus][0, i:i + k] += x[:k] * L; s.t[bus][1, i:i + k] += x[:k] * R; x = x[k:]; i = 0
def grid(m, bus, beat, pat, f, g=1, pan=0, sw=0):
    for i, c in enumerate(pat.replace(' ', '')):
        if c != '.': f(beat + i / 4, c)
def kit(m, b0, bars, k, s, h, sw=0, extra=None, fill=True):
    for b in range(bars):
        B = b0 + b * 4; last = fill and b == bars - 1
        for i in range(16):
            if last and i >= 8: break
            if k[i] != '.': m.add('bat', B + i / 4, D['k'], .95, 0, sw)
            if s[i] != '.': m.add('bat', B + i / 4, D['s' if s[i] == 's' else 'g' if s[i] == 'g' else 'p'], .8, .05, sw)
        for i in range(16):
            if h[i] != '.': m.add('prato', B + i / 4, D[h[i]], (.34 if i % 4 else .46) * rs.uniform(.85, 1.1), .3, sw)
            if extra and extra[i] != '.': m.add('prato', B + i / 4, D[extra[i]], .42, -.4, sw)
        if last:
            for i, q in enumerate(['s', 's', 't0', 't0', 't1', 't1', 't2', 'k']): m.add('bat', B + 2 + i / 4, D[q], .7 + i * .03, (i - 4) * .1)
    m.add('prato', b0, D['c'], .5, -.3)
def line(m, b0, s, tr, fn): # "nota:duração" em semicolcheias; '-' = pausa
    b = b0
    for w in s.split():
        d = int(w.split(':')[1]) / 4 if ':' in w else .25; q = w.split(':')[0]
        if q != '-': fn(b, tr + int(q), d)
        b += d
def leadline(b0, s, tr):
    ev = []; b = b0
    for w in s.split():
        q, d = w.split(':'); d = int(d) / 4; bend = 2 if q.endswith('b') else 0; q = q.rstrip('b')
        if q != '-': ev.append((b, tr + int(q), d * .96, bend))
        b += d
    return ev
TRI, MIN7, DOM = (0, 4, 7), (0, 3, 7, 10), (0, 4, 7, 10)
def song(name, V):
    if name == 'praia': # surf-funk em lá, 138 bpm
        bpm = 138; m = Mix(bpm, 128); sw = 0; A = [0, 7, 5, 0]; prog = lambda b: [57, 55, 50, 57, 57, 55, 50, 52][b % 8]; root = lambda b: [33, 31, 38, 33, 33, 31, 38, 28][b % 8]
        kp, sp, hp_, ex = 'k..k..k.k..k....', '....s..g....s..g', 'h.h.h.h.h.h.h.o.', '....b...b...b...'
        bl = '0:2 0 12 - 10 12 - 0:2 7 9 10 - 12'; rhy = '0:3 0:3 0:2 -:2 0:2 0:2 0:2'
        hookA = '12:2 12:1 15:1 16:2 12:2 9:2 7:2 9:4 | 10:2 10:1 9:1 7:2 5:2 7:4 -:4 | 14:2 14:1 12:1 9:2 12:2 14:2 16:2 14:4 | 12:6 9:2 7:2 9:2 12:4'
        solo = '19b:6 16:2 14:2 12:2 14:2 16:2 | 17:2 14:2 12:2 10:2 7:4 10:4 | 21b:8 19:2 18:2 16:2 14:2 | 16:2 14:2 12:2 9:2 12:8 | 12:1 14:1 16:1 19:1 21:4 19:2 16:2 14:4 | 19:2 17:2 14:2 12:2 10:2 12:2 14:4 | 14:1 16:1 18:1 21:1 24b:8 21:4 | 23b:6 20:2 16:2 14:2 11:4'
    elif name == 'serra': # rock de estrada em mi, 126 bpm, com balanço
        bpm = 126; m = Mix(bpm, 112 + 16); sw = .3; prog = lambda b: [52, 52, 57, 52, 50, 57, 52, 47][b % 8]; root = lambda b: [28, 28, 33, 28, 38, 33, 28, 35][b % 8]
        kp, sp, hp_, ex = 'k.....k.k.k.....', '....s.......s..g', 'h.h.h.h.h.h.h.h.', 'm.m.m.m.m.m.m.m.'
        bl = '0:2 0:2 4:2 7:2 9:2 7:2 4:2 0:2'; rhy = '0:4 0:2 0:4 0:2 0:4'
        hookA = '12:2 15:1 16:3 12:2 9:2 7:2 9:4 | 12:2 15:1 16:3 19:2 16:6 -:2 | 17:2 17:2 16:2 12:2 9:2 12:2 9:4 | 7:2 9:2 12:4 -:2 15:1 16:1 12:4'
        solo = '19b:4 19:2 16:2 12:2 16:2 12:4 | 15:1 16:1 12:2 9:2 7:2 9:2 12:2 16:4 | 21b:8 17:2 16:2 12:4 | 16:2 15:2 12:2 9:2 7:8 | 22b:6 19:2 17:2 14:2 10:4 | 17:2 16:2 12:2 9:2 12:4 17:4 | 19:2 21:2 24b:8 21:2 19:2 | 19b:6 14:2 11:2 9:2 7:4'
        hookB = '10:2 14:1 14:3 12:2 10:2 7:2 10:4 | 12:2 9:1 12:3 16:2 17:6 -:2 | 19:2 19:2 16:2 12:2 9:2 12:2 16:4 | 14:2 11:2 7:4 -:2 11:1 14:1 7:4'
    else: # disco-funk em mi menor, 122 bpm
        bpm = 122; m = Mix(bpm, 128); sw = .08; prog = lambda b: [52, 57, 52, 57, 48, 50, 52, 47][b % 8]; root = lambda b: [28, 33, 28, 33, 36, 38, 28, 35][b % 8]
        kp, sp, hp_, ex = 'k...k...k...k..k', '....s..g....s.g.', 'hho.hho.hho.hho.', '....p.......p...'
        bl = '0:2 12 0 - 10 12 - 0:2 12:2 10 7 5 7'; rhy = '-:2 0:2 -:2 0:2 -:2 0:2 -:2 0:2'
        hookA = '12:3 15:3 17:2 15:2 12:2 10:4 | 12:3 15:3 19:2 17:4 -:4 | 12:3 15:3 17:2 15:2 12:2 10:2 7:2 | 10:2 12:6 -:8'
        solo = '19b:6 17:2 15:2 12:2 10:4 | 14:2 15:2 17:2 19:2 21:4 17:4 | 22b:8 19:2 17:2 15:4 | 17:2 15:2 12:2 10:2 12:8 | 20b:6 19:2 15:2 12:2 8:4 | 22b:6 21:2 17:2 14:2 10:4 | 12:1 15:1 17:1 19:1 22:1 24b:7 22:2 19:2 | 19b:6 14:2 11:4 -:4'
    hookB = locals().get('hookB', hookA); minor = name == 'cidade'; tonic = {'praia': 57, 'serra': 52, 'cidade': 52}[name]; ev = []
    def qual(b): r = (prog(b) - tonic) % 12; return (MIN7 if r in (0,) else DOM) if minor else TRI
    for bar in range(32):
        B = bar * 4; sec = bar // 8; p = prog(bar); r = root(bar); brk = sec == 3 and bar % 8 < 4; q = qual(bar); v = [p + i for i in q]; stop = bar == 31
        # baixo
        if not stop: line(m, B, bl, r, lambda b, n, d: m.add('baixo', b, bass(n, d * m.spb * .92, n - r >= 10 or name != 'serra'), .8, 0, sw))
        # guitarra base
        pw = [p - 12 if p > 54 else p, (p - 12 if p > 54 else p) + 7, p if p > 54 else p + 12]
        if not minor and not brk and not stop:
            for s in (-1, 1): line(m, B, rhy, 0, lambda b, n, d: m.add('guit', b + (.008 if s > 0 else 0), gtr([x + (.05 if s > 0 else 0) for x in pw], d * m.spb * (.9 if sec != 2 else .6), False), .34, s * .75, sw))
        if minor or brk or sec == 1: # cavaco funk
            up = [x + 12 for x in v[-3:]]
            for i, c in enumerate('x.xX..xX.xXx.xX.' if minor else '..X..xX...X.xX..'):
                if c != '.' and not stop: m.add('funk', B + i / 4, chuck(up, .11 if c == 'X' else .05, .5 + .5 * np.sin(i * .9 + bar)), .5 if c == 'X' else .25, -.45, sw)
        # órgão / metais
        if sec in (1, 3) and not stop:
            for i in ((0, 1.5, 2.5) if name != 'serra' else (0, 2)): m.add('orgao', B + i, organ([x + (12 if x < 55 else 0) for x in v[:3]], m.spb * (.8 if i else 1.2)), .55, .4, sw)
        elif not minor and not stop: m.add('orgao', B, organ([x + (12 if x < 55 else 0) for x in v[:3]], m.spb * 3.9), .2, .4)
        if sec in (1, 2) or (minor and bar % 2): 
            for i, d in (((3, .25), (3.5, .4)) if bar % 2 else ((.0, .25),)): m.add('metal', B + i, brass([x + (12 if x < 60 else 0) for x in v[:3]], d * m.spb), .55, -.15, sw)
        if stop: # parada com todo mundo junto
            for i in (0, .75, 1.5):
                m.add('metal', B + i, brass([v[0] + 12, v[1] + 12, v[2] + 12], .3 * m.spb), .7); m.add('guit', B + i, gtr(pw, .3 * m.spb), .5); m.add('baixo', B + i, bass(r, .3 * m.spb, 1), .9); m.add('bat', B + i, D['k'], 1); m.add('bat', B + i, D['s'], .7)
            for i, t in enumerate(['s', 't0', 't0', 't1', 't1', 't2', 't2']): m.add('bat', B + 2.25 + i / 4, D[t], .8)
    # bateria por partes
    kit(m, 0, 8, kp, sp, hp_, sw); kit(m, 32, 8, kp, sp, hp_, sw, ex); kit(m, 64, 8, kp, sp, hp_.replace('h', 'r') if name != 'cidade' else hp_, sw, ex); kit(m, 96, 4, 'k...k...k...k...', '....p.......p...', 'h.h.h.h.h.h.h.h.', sw, '..b...b...b...b.'); kit(m, 112, 3, kp, sp, hp_, sw, ex, False)
    m.ev, m.prog, m.tri = ev, prog, MIN7 if minor else TRI
    for s, b in ((hookA, 0), (hookB, 16), (solo, 64), (hookB, 112)):
        for i, br in enumerate(s.split('|')):
            if b + i * 4 < 124: ev += leadline(b + i * 4, br, tonic)
    x = lead([e for e in ev], bpm, 128); k = m.n; x = np.pad(x, (0, max(0, k - len(x))))[:k]; m.add('solo', 0, x, .62, .08)
    # melodia dos metais/órgão na segunda parte
    for i, br in enumerate((hookA + '|' + hookB).split('|')): [m.add('metal', e[0], brass([e[1], e[1] + 12], e[2] * m.spb * .85), .42, -.1, sw) for e in leadline(32 + i * 4, br, tonic)]
    for b, w, g in V['mapa'](name): m.add('voz', b, V[w], g)
    return m
def room(x, d=.19, g=.16): # ambiente curto
    n = int(.5 * SR); t = np.arange(n) / SR; out = x.copy()
    for c in (0, 1): ir = lp(rs.randn(n), 5200) * np.exp(-t / d); ir[:int(.011 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); L = x.shape[1]; out[c] += np.fft.irfft(np.fft.rfft(x[c]) * np.fft.rfft(ir, L), L) * g # circular: respeita o laço
    return out
if __name__ == '__main__':
    name, out, vd = sys.argv[1:4]; import scipy.io.wavfile as wf, glob, os
    V = {os.path.basename(f)[:-4]: wf.read(f)[1].astype(float) / 32768 for f in glob.glob(vd + '/m_*.wav')}
    V['mapa'] = lambda n: [(30.5, 'm_woohoo0', .9), (62, 'm_yeah0', .9), (78.5, 'm_woohoo1', .6), (94, 'm_gotthis0', .9), (98, 'm_yeah0', .8), (102, 'm_woohoo0', .8), (106, 'm_comeon1', .8), (110, 'm_awesome0', .95), (126, 'm_letsgo1' if n != 'cidade' else 'm_noway0', .95)]
    m = song(name, V); G = {'bat': -13.5, 'prato': -25, 'baixo': -15.5, 'guit': -18, 'funk': -23, 'orgao': -23, 'metal': -19, 'solo': -16.5, 'voz': -11.5} # volume de cada grupo enquanto toca (dB)
    mix = np.zeros((2, m.n)); W = int(.05 * SR)
    for b, x in sorted(m.t.items(), key=lambda q: q[0] == 'voz'):
        e = (x[:, :m.n // W * W].reshape(2, -1, W) ** 2).mean((0, 2)); x = x * 10 ** (G[b] / 20) / np.sqrt(e[e > e.max() * .02].mean())
        if b == 'bat': x = np.tanh(x * 1.6) / 1.6
        if b == 'voz': duck = 1 - .45 * np.convolve(np.r_[x[0] ** 2, x[0] ** 2], np.ones(6000) / 6000, 'same')[m.n // 2 * 0:m.n].clip(0, .02) / .02; mix *= duck
        mix += room(x, .14 if b in ('bat', 'prato') else .24, {'bat': .1, 'prato': .05, 'solo': .2, 'metal': .2, 'voz': .1}.get(b, .12)) if b != 'baixo' else x
    mix /= np.sqrt((mix ** 2).mean()); mix = np.tanh(mix * .3); mix *= .93 / np.abs(mix).max()
    bad = [(round(b, 2), n, m.prog(int(b // 4))) for b, n, d, _ in m.ev if d >= .9 and (n - m.prog(int(b // 4))) % 12 in (1, 6, 8, 11, 3 if name != 'cidade' else 1)]; print('notas longas fora do acorde:', bad)
    P = int(.25 * SR); y = np.concatenate([mix[:, -P:], mix, mix[:, :P]], 1); wf.write(out, SR, (y.T * 32767).astype(np.int16)); print(name, 'laço', m.n / SR, 's')
