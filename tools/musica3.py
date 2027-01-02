"""Músicas originais das telas do campeonato e som da torcida.
uso: python3 tools/musica3.py copa|chegada|podio|campeao|derrota|torcida saida.wav"""
import sys, numpy as np, scipy.io.wavfile as wf
from musica2 import *
AC = {'C': (48, 52, 55), 'F': (53, 57, 60), 'G': (55, 59, 62), 'Am': (57, 60, 64), 'Bb': (46, 50, 53), 'Dm': (50, 53, 57), 'Em': (52, 55, 59), 'Ab': (56, 60, 63), 'Eb': (51, 55, 58), 'Cm': (48, 51, 55), 'Fm': (53, 56, 60), 'G7': (55, 59, 65), 'D': (50, 54, 57), 'A': (57, 61, 64), 'Bm': (47, 50, 54), 'E': (52, 56, 59), 'F#m': (54, 57, 61)}
def metal(n, D): # naipe de metais: três vozes levemente desafinadas com ataque que abre o timbre
    return sum(fm(n, D, 1, 2.6, .5, a=.022, su=.75, vib=.25, det=q) for q in (-.003, 0, .004)) / 2 + .3 * fm(n, D, 2, 1.2, .1, a=.01, su=.4)
def rufo(beats, spb): N = int(beats * spb * SR); x = np.zeros(N + SR); k = int(.052 * SR); c = caixa(.12); [x.__setitem__(slice(i, i + len(c)), x[i:i + len(c)] + c * (.25 + .75 * i / N) * rs.uniform(.8, 1)) for i in range(0, N, k)]; return x[:N + 4000]
def marcha(m, prog, pad='pop', vira=8):
    for c, a in enumerate(prog):
        b = c * 4; ac = AC[a]; r = ac[0] - 12 if ac[0] > 49 else ac[0]
        P = {'pop': ((0, 1), (1.5, .6), (2, 1), (3.5, .5)), 'four': ((0, 1), (1, 1), (2, 1), (3, 1)), 'lento': ((0, 1), (2.5, .6))}[pad]
        for i, g in P: m.add('bumbo', b + i, bumbo(), g)
        for i in (1, 3): m.add('caixa', b + i, caixa() + .5 * palma(), 1)
        for i in range(8): m.add('chim', b + i / 2, chim(.025 if i % 2 == 0 else .05), .9 if i % 2 else .6, .25)
        for i, d, o in ((0, .7, 0), (.75, .2, 0), (1.5, .45, 7), (2, .45, 12), (2.5, .45, 0), (3.5, .45, 7)): m.add('baixo', b + i, np.tanh(1.5 * fm(r + o, d * m.spb, 1, 2.2, .08, su=.5)), 1)
        for n in ac: m.add('cama', b, fm(n + 12, 4 * m.spb, 1, .6, 1, a=.05, su=.8, rel=.1) + fm(n + 12, 4 * m.spb, 1, .6, 1, a=.05, su=.8, rel=.1, det=.004), .5, -.3)
        if c % vira == vira - 1:
            for i in range(4): m.add('caixa', b + 3 + i / 4, tomb(230 - i * 35, .25), .8, (i - 2) * .2)
        if c % vira == 0: m.add('prato', b, prato(), 1, -.3)
NIV = dict(bumbo=-14, caixa=-18, chim=-31, baixo=-16, cama=-28, solo=-16, eco=-28, prato=-30, harm=-21, teclas=-24, tomb=-18)
def copa(): # escolha do campeonato e tabela: groove leve, de expectativa
    m = Mix(116, 32); marcha(m, ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'])
    for b, n, d in frase('76:3 76:3 74:2 72:4 69:4|77:3 77:3 76:2 72:8|79:3 79:3 77:2 76:4 72:4|74:6 71:2 74:4 -:4|76:3 76:3 79:2 81:4 76:4|77:3 81:3 84:2 81:8|77:3 76:3 74:2 77:4 81:4|80:4 76:4 71:4 -:4', 0): m.add('solo', b, fm(n, d * m.spb * .9, 3, 1.3, .12, su=.35), 1); m.add('eco', b + .75, fm(n, d * m.spb * .6, 3, 1, .1, su=.2), .5, .6)
    for c, a in enumerate(['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E']):
        for i in (.5, 1.5, 2.5, 3.5):
            for n in AC[a]: m.add('teclas', c * 4 + i, fm(n + 12, .14, 2, 1.2, .05, su=.2), .6, .4)
    return m, NIV
def chegada(): # bandeirada e resultados
    m = Mix(132, 32); P = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A']; marcha(m, P, 'four')
    for b, n, d in frase('74:2 78:2 81:4 78:2 81:2 86:4|85:3 81:3 76:2 81:8|78:2 81:2 83:4 81:2 78:2 74:4|79:3 78:3 74:2 71:8|74:2 78:2 81:4 78:2 81:2 86:4|88:3 86:3 85:2 81:8|83:4 81:2 79:2 78:4 74:4|76:4 79:4 81:4 85:4', 0): m.add('solo', b, metal(n - 12, d * m.spb * .92) + .5 * quad(n, d * m.spb * .92, .25, .2), 1); m.add("eco", b + .5, quad(n, d * m.spb * .5, .25), .5, -.6)
    return m, NIV
def podio(): # fanfarra: chamada de metais com rufo e marcha triunfal
    m = Mix(112, 48); P = ['C', 'C', 'F', 'G', 'C', 'Am', 'F', 'G', 'Ab', 'Bb', 'C', 'C']
    for c, a in enumerate(P):
        b = c * 4; ac = AC[a]; r = ac[0] - 12 if ac[0] > 49 else ac[0]
        for i, g in ((0, 1), (2, .8)): m.add('bumbo', b + i, bumbo(110, 42, .5), g); m.add('tomb', b + i, tomb(hz(r) * 1.0, .6), g)
        m.add('caixa', b, rufo(1, m.spb), .6); m.add('caixa', b + 2, rufo(.5, m.spb), .5)
        for i in (1, 1.5, 3, 3.5): m.add('caixa', b + i, caixa(), .8)
        for n in ac: m.add('harm', b, metal(n, 1.9 * m.spb), .6, -.35); m.add('harm', b + 2, metal(n, 1.9 * m.spb), .6, .35)
        m.add('baixo', b, metal(r, 1.9 * m.spb), 1); m.add('baixo', b + 2, metal(r + 7 if r < 46 else r, 1.9 * m.spb), .9)
        if c % 4 == 0: m.add('prato', b, prato(), 1, -.3)
    for b, n, d in frase('67:2 67:1 67:1 72:4 67:2 72:2 76:4|79:6 76:2 79:8|81:4 79:2 77:2 76:4 77:4|79:4 74:4 71:4 74:4|76:3 77:1 79:4 84:6 79:2|81:4 79:2 76:2 72:8|77:3 76:1 77:4 81:4 84:4|83:8 79:4 83:4|84:6 80:2 75:4 80:4|86:6 82:2 77:4 82:4|84:12 79:2 84:2|88:12 -:4', 0): m.add('solo', b, metal(n, d * m.spb * .94), 1, .1); m.add('harm', b, metal(n - 12, d * m.spb * .94), .8, -.2)
    return m, {**NIV, 'harm': -22, 'caixa': -22, 'tomb': -20}
def campeao(): # festa: muito rápida e alegre
    m = Mix(150, 64); P = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'] * 2; marcha(m, P, 'four')
    A = '84:2 79:2 76:2 79:2 84:3 86:3 88:2|86:3 83:3 79:2 83:4 86:4|88:2 84:2 81:2 84:2 88:3 89:3 88:2|84:6 81:2 77:4 81:4|84:2 79:2 76:2 79:2 84:3 86:3 88:2|91:3 88:3 86:2 83:4 86:4|89:2 88:2 86:2 84:2 81:4 84:4|86:3 86:3 86:2 91:8'
    B = '91:4 88:2 84:2 88:4 84:4|86:3 83:3 86:2 91:8|93:4 91:2 88:2 84:4 88:4|89:3 88:3 86:2 84:8|91:4 88:2 84:2 88:4 91:4|95:3 91:3 86:2 91:8|93:2 91:2 89:2 88:2 86:2 84:2 81:2 84:2|86:4 88:4 91:8'
    for s, t in enumerate((A, B)):
        for b, n, d in frase(t, s * 32): D = d * m.spb * .9; m.add('solo', b, metal(n - 12, D) + .6 * quad(n - 12, D, .25, .2), 1); m.add('eco', b + .5, quad(n, D * .6, .125), .5, .6); m.add('harm', b, metal(n - 16 if n % 12 in (4, 11) else n - 17, D), .5, -.4)
    for c, a in enumerate(P):
        for i in range(8): m.add('teclas', c * 4 + i / 2, fm(AC[a][i % 3] + 24, .2, 14, .6, .04, su=.2), .7, .5 * (-1) ** i); m.add('caixa', c * 4 + i / 2 + .25, palma(), .35) if i % 2 else None
    return m, {**NIV, 'harm': -25}
def derrota(): # tuba resmungando e trombone emburrado, com humor
    m = Mix(92, 32); P = ['Cm', 'Cm', 'Fm', 'G7', 'Cm', 'Ab', 'Fm', 'G7']
    for c, a in enumerate(P):
        ac = AC[a]; r = ac[0] - 12 if ac[0] > 49 else ac[0]; b = c * 4
        for i, o in ((0, 0), (2, 7 if r < 46 else -5)): m.add('baixo', b + i, metal(r - 12 + o + (12 if r < 46 else 0), .62 * m.spb), 1)
        for i in (1, 3): m.add('caixa', b + i, chim(.06), .7); [m.add('teclas', b + i, fm(n + 12, .18, 1, 1.5, .06, su=.3), .6, .3) for n in ac]
        for i in (0, 2): m.add('bumbo', b + i, bumbo(90, 45, .25), .8)
        m.add('chim', b + 3.5, chim(.03), .7)
    for b, n, d in frase('60:3 63:1 62:4 60:3 63:1 62:4|67:4 66:4 65:4 63:4|65:3 68:1 67:4 65:3 68:1 67:4|71:4 70:4 69:4 67:4|60:3 63:1 62:4 60:3 63:1 67:4|68:6 67:2 63:8|65:4 63:4 62:4 60:4|59:4 62:4 55:6 -:2', 0): # trombone: cada nota escorrega para baixo no fim
        N = int(d * m.spb * .95 * SR); t = np.arange(N) / SR; f = hz(n) * (1 - .035 * np.clip((t / t[-1] - .6) / .4, 0, 1) ** 2 - .03 * np.exp(-t / .04)); ph = 2 * np.pi * np.cumsum(f) / SR + .25 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t / .5)
        m.add('solo', b, np.sin(ph + (1.2 + 1.4 * np.exp(-t / .2)) * np.sin(ph)) * env(N, .03, .5, .75, .06) + .25 * np.sin(2 * ph + np.sin(ph)) * env(N, .03, .5, .6, .06), 1)
    return m, {**NIV, 'baixo': -17, 'bumbo': -19, 'teclas': -25}
def torcida(arq, seg=9.5): # multidão: milhares de palmas soltas, vozes em coro e assobios
    N = int(seg * SR); out = np.zeros((2, N)); t = np.arange(N) / SR; e = np.minimum(1, t / .5) * np.clip((seg - t) / 3.2, 0, 1) ** 1.3
    P = [palma(.07) * .5 + .8 * fil(rs.randn(int(.07 * SR)), [k, k * 2.6], 'band') * np.exp(-np.arange(int(.07 * SR)) / SR / .009) for k in rs.uniform(700, 1900, 24)]
    for _ in range(170): # cada pessoa no seu ritmo
        q, p, g, pan = rs.uniform(0, .5), rs.uniform(.17, .29), rs.uniform(.15, 1) ** 2, rs.uniform(0, 1); x = P[rs.randint(24)]
        while q < seg - .2: i = int(q * SR); k = g * rs.uniform(.6, 1); out[0, i:i + len(x)] += x * k * np.cos(pan * 1.57); out[1, i:i + len(x)] += x * k * np.sin(pan * 1.57); q += p * rs.uniform(.9, 1.1)
    voz = np.zeros((2, N))
    for _ in range(90): # vozes: fonte rica em harmônicos filtrada em vogais
        f0 = rs.uniform(170, 420); a, d = rs.uniform(0, seg - 2.5), rs.uniform(.8, 2.4); n = int(d * SR); u = np.arange(n) / SR; f = f0 * (1 + .25 * np.sin(np.pi * np.minimum(1, u / d)) + .02 * np.sin(2 * np.pi * rs.uniform(4, 7) * u)); ph = np.cumsum(f) / SR * 2 * np.pi + np.cumsum(rs.randn(n)) * .03; x = np.tanh(3 * np.sin(ph)) + .25 * rs.randn(n); A, B = [(800, 1300), (450, 900), (400, 2200), (650, 1800)][rs.randint(4)]; x = fil(x, [A * .8, A * 1.25], 'band') + .6 * fil(x, [B * .85, B * 1.2], 'band'); x *= np.sin(np.pi * u / d) ** .6 * rs.uniform(.3, 1); i = int(a * SR); pan = rs.uniform(0, 1); voz[0, i:i + n] += x * np.cos(pan * 1.57); voz[1, i:i + n] += x * np.sin(pan * 1.57)
    for a in (.7, 2.1, 3.9, 5.2): n = int(.55 * SR); u = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(1900 + 1100 * np.sin(np.pi * u / .55) ** 2) / SR) * np.sin(np.pi * u / .55); i = int(a * SR); pan = rs.uniform(.2, .8); voz[0, i:i + n] += x * .5 * np.cos(pan * 1.57); voz[1, i:i + n] += x * .5 * np.sin(pan * 1.57)
    R = np.stack([fil(rs.randn(N), [350, 1800], 'band') for _ in (0, 1)]); nr = lambda x: x / np.sqrt((x ** 2).mean()); m = (nr(out) * .8 + nr(voz) * .75 + nr(R) * .35) * e; n = int(.5 * SR); ir = rs.randn(n) * np.exp(-np.arange(n) / SR / .14); ir /= np.sqrt((ir ** 2).sum()); m = np.stack([c + .4 * np.convolve(c, ir)[:N] for c in m]) if N < 2e5 else np.stack([c + .4 * np.fft.irfft(np.fft.rfft(c, 2 * N) * np.fft.rfft(ir, 2 * N))[:N] for c in m])
    m = np.tanh(m / np.sqrt((m ** 2).mean()) * .28); wf.write(arq, SR, (m / np.abs(m).max() * .9 * 32767).T.astype(np.int16)); print('torcida', seg)
if __name__ == '__main__':
    k, arq = sys.argv[1:3]
    torcida(arq) if k == 'torcida' else exporta(*globals()[k](), k, arq)
