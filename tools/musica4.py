"""Música original de Poços de Caldas: rock heroico de fliperama dos anos 90 (melodia própria, só o espírito é de jogo de luta).
uso: python3 tools/musica4.py saida.wav && ffmpeg -i saida.wav -b:a 128k som/pocos.mp3"""
import sys; from musica2 import *
AC = {'Dm': (38, 0, 3, 7), 'Bb': (34, 0, 4, 7), 'C': (36, 0, 4, 7), 'F': (41, 0, 4, 7), 'Gm': (43, 0, 3, 7), 'A': (33, 0, 4, 7)}
def serra(n, d, vib=0, harm=40): # dente de serra com vibrato que entra depois do ataque
    N = int(d * SR); t = np.arange(N) / SR; f = hz(n); v = vib * np.minimum(1, np.maximum(0, t - .18) / .2) * np.sin(2 * np.pi * 5.7 * t); x = np.zeros(N)
    for k in range(1, harm):
        if k * f < 14000: x += np.sin(k * (2 * np.pi * f * t + v)) / k
    return x
def guitarra(n, d, mudo=False): # quinta com distorção de amplificador
    x = serra(n, d) + serra(n + 7.02, d) + .7 * serra(n + 12, d); N = len(x); t = np.arange(N) / SR
    if mudo: x = fil(x, 1300) * np.exp(-t / .07)
    return fil(fil(np.tanh(2.6 * x), 90, 'high'), 3800 if not mudo else 2200) * env(N, .003, .5, .8, .02)
def solo(n, d, sobe=0): # guitarra solo: bend de entrada, sustentação e vibrato
    N = int(d * SR); t = np.arange(N) / SR; f = hz(n) * 2 ** (-sobe / 12 * np.exp(-t / .045)); ph = 2 * np.pi * np.cumsum(f) / SR + .11 * np.minimum(1, np.maximum(0, t - .17) / .2) * np.sin(2 * np.pi * 6 * t); x = sum(np.sin(k * ph) / k for k in range(1, 12))
    return fil(fil(np.tanh(3.5 * x), 4200), 220, 'high') * env(N, .004, .6, .8, .03)
def metal(n, d): # naipe de metais: três serras desafinadas com filtro que abre no ataque
    x = serra(n, d, .35) + serra(n + .09, d, .3) + serra(n - .09, d, .4); t = np.arange(len(x)) / SR; k = np.exp(-t / .16); return (fil(x, 1900) * (1 - k) + fil(x, 5200) * k) * env(len(x), .014, .3, .75, .05)

prog = ['Dm', 'Dm', 'Bb', 'C'] + ['Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A'] + ['F', 'C', 'Gm', 'Bb', 'F', 'C', 'Bb', 'A'] + ['Gm', 'Dm', 'Bb', 'C'] + ['Bb', 'C', 'Dm', 'F', 'Gm', 'Bb', 'A', 'A']
VERSO = '69:3 74:3 77:2 76:2 74:2 72:4|74:6 70:2 72:2 74:2 77:4|76:3 79:3 76:2 72:4 74:4|74:10 -:2 69:2 72:2|74:3 77:3 81:2 79:2 77:2 76:4|77:6 74:2 77:2 79:2 82:4|79:3 76:3 72:2 76:4 79:4|81:4 79:2 76:2 73:8'
REFRAO = '81:6 77:2 79:2 81:2 84:4|79:8 76:2 77:2 79:4|82:6 79:2 81:2 82:2 86:4|84:3 82:3 81:2 77:8|81:6 84:2 81:2 79:2 77:4|79:6 76:2 72:4 76:4|77:4 79:4 81:4 82:4|81:8 85:4 88:4'
SOLO = '74:1 79:1 82:1 79:1 86:4 84:1 82:1 79:1 82:1 84:2 82:2|81:1 77:1 74:1 77:1 81:2 86:4 84:2 81:2 77:2|82:1 81:1 77:1 74:1 77:1 81:1 82:2 89:6 86:2|88:2 84:1 86:1 88:2 91:4 88:2 84:2 79:2'
FIM = '82:4 81:2 77:2 74:4 77:4|79:4 76:2 79:2 84:8|81:3 77:3 74:2 77:2 81:2 86:4|84:6 81:2 77:4 81:4|82:4 79:4 74:4 79:4|77:3 82:3 86:2 84:4 82:4|81:12 79:2 76:2|73:4 76:4 81:8'
m = Mix(128, 128)
for c, a in enumerate(prog):
    r, *iv = AC[a]; B0 = c * 4; intro = c < 4; ref = 12 <= c < 20; sol = 20 <= c < 24; vira = c in (3, 7, 11, 15, 19, 23, 27, 31)
    bx = r if r < 41 else r - 12 if r - 12 >= 28 else r
    for i in range(16): # baixo galopando
        if i % 4 != 1: o = 12 if i in (6, 14) else 7 if i == 11 else 0; m.add('baixo', B0 + i / 4, np.tanh(1.8 * fm(bx + o, .24 * m.spb, 1, 2.6, .07, su=.5)), 1 if i % 4 == 0 else .78)
    g = r + 12 if r < 36 else r
    if ref or sol: # acordes abertos no refrão
        for i, d in ((0, 1.4), (1.5, .9), (2.5, 1.4)):
            for p in (-.75, .75): m.add('guitarra', B0 + i, guitarra(g + p * .07, d * m.spb), 1, p)
    else:
        for i in range(16):
            forte = i in (0, 7, 10); 
            if i % 4 != 1 or forte:
                for p in (-.75, .75): m.add('guitarra', B0 + i / 4, guitarra(g + p * .07, (.55 if forte else .24) * m.spb, not forte), 1 if forte else .8, p)
    for i in (0, 6, 8, 11) if not ref else (0, 3, 6, 8, 10, 14): m.add('bumbo', B0 + i / 4, bumbo(165, 52, .26), 1 if i % 8 == 0 else .75)
    for i in (4, 12): m.add('caixa', B0 + i / 4, caixa(.26) + .25 * palma(.26), 1)
    for i in range(0, 16, 2 if ref or sol else 1): m.add('chim', B0 + i / 4, chim(.07 if (ref or sol) and i % 4 == 2 else .024), (1 if i % 4 == 0 else .55) * rs.uniform(.85, 1.1), .3)
    if vira:
        for i, f in enumerate((230, 230, 180, 180, 140, 140, 105, 105)): m.add('caixa', B0 + 2 + i / 4, tomb(f, .28), .9, (i - 4) * .16)
    if c in (0, 4, 12, 16, 20, 24, 28): m.add('prato', B0, prato(), 1, -.3)
    for i, d in ((0, .5), (.75, .5), (1.75, 1), (3, .5)) if not ref else ((0, 3.8),): # naipe de apoio
        for v in iv: n = r + v + (24 if r + v < 44 else 12); m.add('naipe', B0 + i, metal(n, d * m.spb), .8 if not ref else .55, .45)
    for i in range(16): n = r + 36 + (iv + [12])[[0, 1, 2, 3, 2, 1, 3, 2][i % 8]]; m.add('arp', B0 + i / 4, quad(n if n < 86 else n - 12, .2 * m.spb, .25), .8 if i % 4 == 0 else .45, .7 * np.sin(i * .7 + c))
RIFF = '62:2 -:1 65:2 -:1 69:2 67:2 65:2 62:4|62:2 -:1 65:2 -:1 69:2 72:2 69:2 74:4|70:2 -:1 74:2 -:1 77:2 74:2 72:2 70:4|72:2 -:1 76:2 -:1 79:2 76:4 79:4'
def canta(txt, c0, f, bus, ecoa=True, g=1):
    for b, n, d in frase(txt, c0 * 4):
        x = f(n, d * m.spb * .97); m.add(bus, b, x, g)
        if ecoa: m.add('eco', b + .75, x, .6, -.5); m.add('eco', b + 1.5, x, .3, .5)
canta(RIFF, 0, metal, 'solo', g=.9)
canta(VERSO, 4, lambda n, d: metal(n, d) + .5 * fm(n, d, 1, 2, .2, vib=.5), 'solo')
canta(REFRAO, 12, lambda n, d: metal(n, d) + .45 * solo(n - 12, d), 'solo'); canta(SOLO, 20, lambda n, d: solo(n, d, 2 if d > .4 else 0), 'solo', g=.95)
canta(FIM, 24, lambda n, d: .8 * solo(n, d, 1 if d > .5 else 0) + .7 * metal(n - 12, d), 'solo')
for b, n, d in frase(REFRAO, 48): # segunda voz, terça ou quarta abaixo dentro do acorde
    a = AC[prog[int(b // 4)]]; k = max(x for x in range(n - 9, n - 2) if (x - a[0]) % 12 in a[1:]); m.add('voz2', b, metal(k, d * m.spb * .97), 1, -.35)
exporta(m, dict(bumbo=-14, caixa=-16, chim=-29, baixo=-16.5, guitarra=-20, naipe=-24, arp=-31, solo=-14.5, voz2=-21, eco=-27, prato=-29), 'pocos', sys.argv[1])
