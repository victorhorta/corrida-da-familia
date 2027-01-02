"""Músicas originais do Rio (funk carioca melódico) e da Cidade Neon (chip-pop de 16 bits), sintetizadas do zero.
uso: python3 tools/musica2.py rio|neon saida.wav"""
import sys, numpy as np, scipy.io.wavfile as wf
from scipy.signal import butter, sosfilt
SR = 44100; rs = np.random.RandomState(5)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def env(n, a, d, s, r): # segundos; s = nível sustentado
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * (s + (1 - s) * np.exp(-t / d)); k = min(n, int(r * SR)); e[-k:] *= np.linspace(1, 0, k); return e
def fil(x, f, b='low', o=2): return sosfilt(butter(o, f, b, fs=SR, output='sos'), x)
def fm(n, d, razao=1, ind=2, dec=.25, a=.004, su=.35, vib=0, rel=.05, det=0): # operador modulando operador, como nos chips de FM
    N = int(d * SR); t = np.arange(N) / SR; f = hz(n) * (1 + det); ph = 2 * np.pi * f * t + (vib * np.minimum(1, np.maximum(0, t - .16) / .2) * np.sin(2 * np.pi * 5.6 * t) * .9)
    return np.sin(ph + ind * (.25 + .75 * np.exp(-t / dec)) * np.sin(razao * ph)) * env(N, a, dec * 1.6, su, rel)
def quad(n, d, larg=.5, vib=0): # onda quadrada com poucos harmônicos, sem serrilhado
    N = int(d * SR); t = np.arange(N) / SR; f = hz(n); ph = 2 * np.pi * f * t + vib * np.minimum(1, np.maximum(0, t - .14) / .2) * np.sin(2 * np.pi * 5.8 * t); x = np.zeros(N)
    for k in range(1, 24):
        if k * f < 15000: x += np.sin(np.pi * k * larg) / k * np.cos(k * ph)
    return x * env(N, .004, .25, .6, .03)
def bumbo(f0=150, f1=48, d=.34, p=.035): t = np.arange(int(d * SR)) / SR; return np.tanh(1.8 * np.sin(2 * np.pi * (f1 * t + (f0 - f1) * p * (1 - np.exp(-t / p)))) * np.exp(-t / (d * .32)))
def tomb(f, d=.2): t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * (f * t + f * .25 * .02 * (1 - np.exp(-t / .02)))) * np.exp(-t / (d * .3)) + .12 * fil(rs.randn(len(t)), 2500, 'high') * np.exp(-t / .006)
def palma(d=.2): N = int(d * SR); t = np.arange(N) / SR; x = fil(rs.randn(N), [900, 3800], 'band'); return x * (sum(np.exp(-np.maximum(0, t - q) / .006) * (t >= q) for q in (0, .011, .021)) * .6 + np.exp(-t / .055) * .8)
def caixa(d=.2): t = np.arange(int(d * SR)) / SR; return .6 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .05) + .8 * fil(rs.randn(len(t)), 1500, 'high') * np.exp(-t / .07)
def chim(d=.05): t = np.arange(int(d * 4 * SR)) / SR; return fil(rs.randn(len(t)), 7500, 'high') * np.exp(-t / d)
def prato(): t = np.arange(int(1.6 * SR)) / SR; return fil(rs.randn(len(t)), 4500, 'high') * np.exp(-t / .45)
class Mix:
    def __init__(s, bpm, beats): s.spb = 60 / bpm; s.n = int(round(beats * s.spb * SR)); s.t = {}
    def add(s, bus, beat, x, g=1, pan=0):
        y = s.t.setdefault(bus, np.zeros((2, s.n))); i = np.arange(len(x)) + int(beat * s.spb * SR); i %= s.n; x = x * g
        y[0, i] += x * np.cos((pan + 1) * np.pi / 4) * 1.41; y[1, i] += x * np.sin((pan + 1) * np.pi / 4) * 1.41
def frase(txt, b0): # "nota:semicolcheias", '-' = pausa, '|' = compasso
    b = b0
    for c, comp in enumerate(txt.split('|')):
        b = b0 + c * 4; tot = 0
        for w in comp.split():
            q, d = w.split(':'); d = int(d); tot += d
            if q != '-': yield b, int(q), d / 4
            b += d / 4
        assert tot == 16, (comp, tot)

def rio():
    m = Mix(128, 128); K = {'F': (53, 57, 60), 'Dm': (50, 53, 57), 'Bb': (46, 50, 53), 'C': (48, 52, 55), 'Gm': (43, 46, 50), 'Am': (45, 48, 52)}
    prog = ['F', 'C', 'Gm', 'Bb'] * 2 + ['Dm', 'Bb', 'F', 'C'] * 2 + ['F', 'C', 'Gm', 'Bb'] * 2 + ['Gm', 'Am', 'Bb', 'C', 'Gm', 'Am', 'Bb', 'C']
    # tema: notas em fá maior, sobe em arpejo e responde descendo
    A = '72:3 69:1 72:2 77:4 76:2 74:2 72:2|67:3 72:3 76:2 79:6 -:2|77:2 74:2 70:3 74:3 72:2 70:2 67:2|70:2 72:2 74:4 77:2 74:2 -:4|72:3 69:1 72:2 77:4 79:2 81:2 77:2|79:6 76:2 72:4 -:4|74:3 77:3 82:2 81:3 77:3 74:2|77:2 76:2 74:2 70:2 72:6 -:2'
    B = '81:4 77:2 74:2 77:4 74:2 69:2|74:2 77:2 82:6 81:2 77:4|81:3 79:3 77:2 72:4 -:4|76:2 79:2 84:4 83:2 79:2 -:4|81:4 77:2 74:2 77:4 81:4|82:6 81:2 77:2 74:2 70:4|72:2 77:2 81:3 84:3 81:2 77:4|79:8 -:2 76:2 79:2 76:2'
    C = '74:4 70:4 79:6 77:2|76:4 72:4 81:6 79:2|82:3 81:3 77:2 74:4 77:4|79:8 76:4 -:4|74:2 79:2 82:4 81:2 79:2 74:4|76:2 81:2 84:4 81:2 76:2 72:4|82:2 81:2 77:2 74:2 77:2 81:2 82:4|84:6 79:2 76:2 79:2 84:2 -:2'
    for s, (t, v) in enumerate([(A, 0), (B, 1), (A, 2), (C, 1)]):
        for b, n, d in frase(t, s * 32):
            D = d * m.spb * .95
            m.add('solo', b, fm(n, D, 2, 1.5, .18, su=.5, vib=.3) + .45 * quad(n, D, .25, .25), 1, -.05)
            if v: m.add('eco', b + .75, fm(n, D * .8, 2, 1, .12, su=.3), .5, .6); m.add('eco', b + 1.5, fm(n, D * .8, 2, 1, .12, su=.3), .25, -.6)
            if v == 2: m.add('solo', b, fm(n - 12, D, 1, 1.2, .2), .5, .2)
    for c in range(32):
        B0, ac, s = c * 4, K[prog[c]], c // 8; r = ac[0] - 12 if ac[0] > 44 else ac[0]; vira = c % 8 == 7; quebra = s == 3 and c % 8 < 2
        # tambor: bumbo no 1 e no 3, palmas no 3-3-4-3-3 e atabaques preenchendo
        for i, g in ((0, 1), (4, .5), (8, 1), (11, .55), (14, .45)):
            if not quebra: m.add('bumbo', B0 + i / 4, bumbo(), g)
        for i, g in ((3, .9), (6, 1), (10, .9), (12, .7), (14, .4)):
            if not (vira and i > 9): m.add('palma', B0 + i / 4, palma(), g, .1)
        for i, f, g in ((0, 105, .7), (2, 210, .5), (3, 165, .9), (5, 210, .45), (6, 165, .9), (7, 125, .7), (9, 210, .5), (10, 165, .8), (11, 125, .7), (13, 210, .5), (14, 125, .8), (15, 105, .8)): m.add('atab', B0 + i / 4, tomb(f * (1 if c % 2 else 1.03)), g * rs.uniform(.85, 1.1), -.35 if f > 150 else .3)
        for i in range(16): m.add('chim', B0 + i / 4, chim(.03 if i % 4 != 2 else .07), .9 if i % 4 == 2 else .4 * rs.uniform(.7, 1.1), .25)
        if vira:
            for i in range(6): m.add('palma', B0 + 2.5 + i / 4, caixa(), .55 + i * .08)
        for i, d, o in ((0, 3, 0), (3, 3, 0), (6, 2, 12), (8, 2, 0), (11, 3, 7), (14, 2, 12)): m.add('baixo', B0 + i / 4, np.tanh(1.5 * fm(r - 12 + o, d / 4 * m.spb * .95, 1, 1.4, .1, su=.6)), 1)
        for i in (3, 6, 10, 14): # cavaquinho/teclado no contratempo
            for k, n in enumerate(ac): m.add('teclas', B0 + i / 4 + k * .012, fm(n + 24 if n < 50 else n + 12, .16, 3, 1.1, .05, su=.15), .6, .45)
        for n in ac: m.add('cama', B0, fm(n + 12, 4 * m.spb, 1, .5, 1, a=.06, su=.8, rel=.1) + fm(n + 12, 4 * m.spb, 1, .5, 1, a=.06, su=.8, rel=.1, det=.004), .5, -.3)
        if c % 8 == 0: m.add('prato', B0, prato(), 1, -.3)
        if c % 4 == 3: # apito de ensaio
            for i in (8, 10, 11): N = int(.11 * SR); t = np.arange(N) / SR; m.add('apito', B0 + i / 4, np.sin(2 * np.pi * 2350 * t + 5 * np.sin(2 * np.pi * 34 * t)) * env(N, .008, .2, .8, .02), .8, .5)
    return m, dict(bumbo=-13, palma=-20, atab=-20, chim=-31, baixo=-16, teclas=-25, cama=-29, solo=-16, eco=-27, prato=-31, apito=-31)

def neon():
    m = Mix(144, 128); K = {'E': (52, 56, 59, 63), 'F#m': (54, 57, 61, 64), 'G#m': (56, 59, 63, 66), 'A': (57, 61, 64, 68), 'B': (59, 63, 66, 69), 'C#m': (49, 52, 56, 59), 'D': (50, 54, 57, 61), 'C': (48, 52, 55, 59)}
    prog = ['E', 'G#m', 'A', 'B', 'E', 'C#m', 'F#m', 'B'] * 2 + ['A', 'B', 'G#m', 'C#m', 'F#m', 'B', 'E', 'E'] + ['C', 'D', 'E', 'E', 'C', 'D', 'B', 'B']
    A = '71:2 76:2 80:2 78:2 76:4 71:4|80:3 78:3 75:2 71:8|73:2 76:2 81:3 80:3 76:2 73:4|78:3 80:3 78:2 75:4 71:4|76:2 78:2 80:4 83:4 80:2 76:2|80:3 76:3 73:2 76:8|69:2 73:2 78:2 81:2 80:2 78:2 76:2 73:2|75:4 78:4 83:6 -:2'
    A2 = '83:2 80:2 76:2 80:2 83:4 88:4|87:3 83:3 80:2 78:4 75:4|81:2 80:2 81:2 85:4 81:2 76:4|83:3 78:3 75:2 78:6 -:2|80:2 83:2 88:4 87:2 83:2 80:4|85:3 83:3 80:2 76:4 73:4|81:2 78:2 73:2 78:2 81:2 85:2 81:4|83:4 87:4 90:4 -:4'
    B = '85:6 83:2 81:4 76:4|83:6 81:2 78:4 75:4|83:4 80:2 75:2 80:8|80:4 76:2 73:2 76:8|81:4 78:2 73:2 78:4 81:4|83:4 78:2 75:2 78:4 83:4|80:2 83:2 88:12|-:4 83:2 80:2 76:2 80:2 83:4'
    C = '79:3 76:3 72:2 76:8|81:3 78:3 74:2 78:8|80:2 83:2 88:4 83:4 80:4|76:2 80:2 83:4 88:4 -:4|79:3 84:3 88:2 84:8|86:3 81:3 78:2 81:8|83:3 78:3 75:2 78:4 83:4|87:2 83:2 78:2 75:2 78:2 83:2 87:2 90:2'
    for s, t in enumerate([A, A2, B, C]):
        for b, n, d in frase(t, s * 32):
            D = d * m.spb * .94; m.add('solo', b, fm(n, D, 1, 2.1, .3, su=.6, vib=.35) + .4 * quad(n, D, .5, .3) + (.35 * fm(n, D, 1, 2, .3, su=.6, vib=.35, det=.005) if s % 2 else 0), 1)
            m.add('eco', b + .75, quad(n, D * .7, .25), .5, -.65 if int(b) % 2 else .65)
    for c in range(32):
        B0, ac, s = c * 4, K[prog[c]], c // 8; r = ac[0] - 24 if ac[0] > 51 else ac[0] - 12; vira = c % 8 == 7
        for i, o in enumerate((0, None, 12, 0, None, 0, 12, None, 0, None, 7, 12, 0, 10 if ac[1] - ac[0] == 3 else 9, 12, 7)): # baixo estalado
            if o is not None: m.add('baixo', B0 + i / 4, np.tanh(1.7 * fm(r + o, .25 * m.spb * (1.5 if i % 4 == 0 else .9), 1, 3, .05, su=.45)), 1 if i % 4 == 0 else .8)
        for i in (0, 2.5, 4, 6.5, 8, 10.5, 12) if s != 2 else (0, 4, 8, 12): m.add('bumbo', B0 + int(i) / 4, bumbo(170, 52, .24), 1 if i % 4 == 0 else .65)
        for i in (4, 12): m.add('caixa', B0 + i / 4, caixa() + .5 * palma(), 1)
        for i in range(16): m.add('chim', B0 + i / 4, chim(.022 if i % 4 != 2 else .06), (.9 if i % 4 == 2 else .45) * rs.uniform(.85, 1.1), .3)
        if vira:
            for i, f in enumerate((240, 240, 190, 190, 150, 150, 115, 115)): m.add('caixa', B0 + 2 + i / 4, tomb(f, .25), .9, (i - 4) * .15)
        for i in range(16): n = ac[[0, 1, 2, 3, 2, 1, 2, 3][i % 8]] + (24 if s in (1, 3) else 12); m.add('arp', B0 + i / 4, quad(n, .2 * m.spb, .125 if i % 2 else .25), .8 if i % 4 == 0 else .5, .6 * np.sin(i * .8 + c))
        for i, d in ((0, 1.4), (1.5, .4), (2.5, 1.3)):
            for n in ac: m.add('teclas', B0 + i, fm(n + 12, d * m.spb, 14, .5, .05, su=.3) * .5 + fm(n + 12, d * m.spb, 1, .8, .4, su=.4), .5, .35)
        if c % 8 == 0: m.add('prato', B0, prato(), 1, -.3)
    return m, dict(bumbo=-14, caixa=-17, chim=-29, baixo=-16, arp=-28, teclas=-23, solo=-15.5, eco=-28, prato=-30)

def exporta(m, G, nome, arq):
    mix = np.zeros((2, m.n)); W = int(.05 * SR)
    for b, x in m.t.items():
        e = (x[:, :m.n // W * W].reshape(2, -1, W) ** 2).mean((0, 2)); x = x * 10 ** (G[b] / 20) / np.sqrt(e[e > e.max() * .02].mean()); mix += x
        if b not in ('baixo', 'bumbo'): # ambiente curto e circular, para o laço não ter emenda
            n = int(.45 * SR); t = np.arange(n) / SR; g = .22 if b in ('solo', 'eco', 'apito') else .12
            for c in (0, 1): ir = fil(rs.randn(n), 5000) * np.exp(-t / .13); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); mix[c] += np.fft.irfft(np.fft.rfft(x[c]) * np.fft.rfft(ir, m.n), m.n) * g
    mix /= np.sqrt((mix ** 2).mean()); mix = np.tanh(mix * .3); mix *= .93 / np.abs(mix).max(); P = int(.25 * SR)
    wf.write(arq, SR, (np.concatenate([mix[:, -P:], mix, mix[:, :P]], 1).T * 32767).astype(np.int16)); print(nome, 'laço', round(m.n / SR, 3), 's; rms', round(float(np.sqrt((mix ** 2).mean())), 3), 'emenda', round(float(np.abs(mix[:, 0] - mix[:, -1]).max()), 3), 'graves', {k: round(float(v), 2) for k, v in zip(('<120', '<400', '<2k', '>2k'), (lambda P, f: [P[(f >= a) & (f < b)].sum() / P.sum() for a, b in ((20, 120), (120, 400), (400, 2000), (2000, 20000))])(np.abs(np.fft.rfft(mix[0])) ** 2, np.fft.rfftfreq(m.n, 1 / SR)))})

if __name__ == '__main__': exporta(*globals()[sys.argv[1]](), *sys.argv[1:3])
