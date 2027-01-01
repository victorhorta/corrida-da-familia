"""Gera js/pocos.js a partir de dados abertos.
entradas: m.json (api.openstreetmap.org/api/0.6/map.json?bbox=-46.5735,-21.7965,-46.5610,-21.7780) e elev.json
(api.opentopodata.org srtm30m: grade A 16x12 e grade B 18x17, ver GA/GB). uso: python3 tools/pocos.py m.json elev.json js/pocos.js
Ruas e prédios: (c) colaboradores do OpenStreetMap, ODbL 1.0. Relevo: NASA SRTM."""
import json, math, sys, random
from shapely.geometry import Polygon, LineString, Point, box
from shapely.affinity import translate
from shapely.ops import unary_union
random.seed(7)
d = json.load(open(sys.argv[1]))['elements']; E = json.load(open(sys.argv[2]))
LA, LO = -21.7932, -46.5660; KX = 111320 * math.cos(math.radians(LA)); KZ = 110574
P = lambda a, o: ((o - LO) * KX, -(a - LA) * KZ)  # x para leste, z para o sul, em metros
N = {e['id']: P(e['lat'], e['lon']) for e in d if e['type'] == 'node'}
W = [e for e in d if e['type'] == 'way']; T = lambda e: e.get('tags') or {}
Y0 = 1196  # altitude que vira y = 0
# --- circuito: sobe a Rio Grande do Sul, vira na Marechal Deodoro, desce a Assis, volta pela Expedicionários
def street(name):
    pts = {n for e in W if T(e).get('name') == name and 'highway' in T(e) for n in e['nodes']}
    return sorted((N[n] for n in pts), key=lambda p: -p[1])
def cross(a, b): # esquina de duas ruas
    A = {n for e in W if T(e).get('name') == a for n in e['nodes']}; B = {n for e in W if T(e).get('name') == b for n in e['nodes']}
    return N[(A & B).pop()]
RG, AF, MD, EX = 'Rua Rio Grande do Sul', 'Rua Assis Figueiredo', 'Rua Marechal Deodoro', 'Rua dos Expedicionários'
c1, c2, c3, c4 = cross(RG, EX), cross(RG, MD), cross(AF, MD), cross(AF, EX)
mid = lambda s, a, b: list(LineString([a] + [p for p in s if min(a[1], b[1]) + 15 < p[1] < max(a[1], b[1]) - 15] + [b]).simplify(.9).coords)[1:-1]
R1 = mid(street(RG), c1, c2); R2 = mid(street(AF), c4, c3)[::-1]
pts = [(*c1, 20)] + [(*p, 160) for p in R1] + [(*c2, 20), (*c3, 20)] + [(*p, 160) for p in R2] + [(*c4, 20)]
ring = Polygon([p[:2] for p in pts]); line = ring.exterior
# nº 1649: a numeração acompanha os metros; o nº 1007 está em lat -21.78738
n1007 = P(-21.78738, -46.56459); rg = LineString([c1] + R1 + [c2]); s1649 = rg.project(Point(n1007)) - (1649 - 1007); start = rg.interpolate(max(8, s1649)); print('1649 em', start, 'metros da esquina', s1649, 'volta', round(line.length))
# --- relevo
def grid(v, la0, lo0, st, nr, nc, sm=0):
    G = [v[i * nc:(i + 1) * nc] for i in range(nr)]
    for _ in range(sm): G = [[sum(G[min(nr-1, max(0, i+a))][min(nc-1, max(0, j+b))] * (2 - abs(a)) * (2 - abs(b)) for a in (-1, 0, 1) for b in (-1, 0, 1)) / 16 for j in range(nc)] for i in range(nr)]
    x, z = P(la0, lo0); return dict(x=round(x, 1), z=round(z, 1), dx=round(st * KX, 2), dz=round(st * KZ, 2), nr=nr, nc=nc, h=[round(q - Y0, 1) for r in G for q in r])
GA = grid(E['A'], -21.7975, -46.5745, .00125, 16, 12, 1); GB = grid(E['B'], -21.826, -46.602, .0045, 18, 17)
# --- corredor livre para a corrida
HW, FACE = 6.0, 9.7
ruas = []; keep = []
for e in W:
    t = T(e); k = t.get('highway')
    if not k or k in ('footway', 'steps', 'path', 'cycleway', 'pedestrian', 'corridor'): continue
    L = LineString([N[n] for n in e['nodes']])
    if L.distance(ring) > 200 : continue
    w = {'primary': 9, 'secondary': 8, 'tertiary': 8, 'residential': 7.5}.get(k, 5)
    own = t.get('name') in (RG, AF) or L.length and L.intersection(line.buffer(3)).length / L.length > .6
    if not own and k != 'service': keep.append(L.buffer(w / 2 + 2.4, cap_style=2))
    if not own or t.get('name') in (RG, AF, EX, MD):
        q = L.simplify(.7).difference(line.buffer(HW - .6)); q = list(getattr(q, 'geoms', [q]))
        for s in q:
            if s.length > 6: ruas.append([round(w, 1), *[round(c, 1) for p in s.coords for c in p]])
parks = []; square = []
for e in W:
    t = T(e)
    if (t.get('leisure') == 'park' or t.get('place') == 'square' or t.get('amenity') == 'parking') and len(e['nodes']) > 3 and e['nodes'][0] == e['nodes'][-1]:
        g = Polygon([N[n] for n in e['nodes']]).buffer(0)
        if g.distance(ring) < 160 and g.area < 60000: square.append(g); parks.append([1 if t.get('amenity') == 'parking' else 0, *[round(c, 1) for p in g.simplify(.6).exterior.coords[:-1] for c in p]])
keepU = unary_union(keep); squareU = unary_union(square)
# --- prédios reais
def push(g): # fachada que invade o corredor recua na perpendicular
    for _ in range(12):
        dd = g.distance(line)
        if dd >= FACE - .05 and not g.contains(line.interpolate(0)) and not g.intersects(line): break
        c = g.centroid; s = line.project(c); q = line.interpolate(s); vx, vz = c.x - q.x, c.y - q.y; l = math.hypot(vx, vz) or 1; m = max(.3, FACE - dd) if not g.intersects(line) else 3
        g = translate(g, vx / l * m, vz / l * m)
    return g
out = []; solid = []
for e in W:
    t = T(e)
    if 'building' not in t or len(e['nodes']) < 4 or t['building'] in ('bunker', 'ruins'): continue
    g = Polygon([N[n] for n in e['nodes']]).buffer(0)
    if g.geom_type != 'Polygon' or g.area < 25 or g.distance(ring) > 230: continue
    nm = t.get('name', '')
    lv = t.get('building:levels'); near = g.distance(line) < 40
    if t['building'] == 'church' and 'Saúde' in nm: kind = 9
    elif t['building'] == 'church' : kind = 8
    elif t['building'] == 'roof': kind = 7
    elif (lv and int(float(lv)) >= 6) or t['building'] == 'apartments': kind = 2
    elif t['building'] in ('house', 'residential'): kind = 0
    else: kind = 1 # comércio
    lv = int(float(lv)) if lv else {0: 2, 1: random.choice([1, 2, 2, 2, 3]), 2: random.choice([8, 10, 12]), 7: 1, 8: 3, 9: 4}[kind]
    if 'Terminal' in nm: lv = 2
    g = push(g.simplify(.5)); g = Polygon([(round(x, 1), round(z, 1)) for x, z in g.exterior.coords]).buffer(0)
    if g.geom_type != 'Polygon': continue
    solid.append(g); out.append((g, kind, lv))
real = len(out); S = unary_union([g.buffer(.6) for g in solid]); big = unary_union([S, keepU, squareU])
# --- terrenos sem contorno no mapa: casas e lojas de frente para a rua, com lotes de 8 a 14 m
fill = []
def lot(s, side, w, dep, off, ln, sgn=1):
    a, b = ln.interpolate(s % ln.length), ln.interpolate((s + w) % ln.length); ux, uz = b.x - a.x, b.y - a.y; l = math.hypot(ux, uz) or 1; nx, nz = -uz / l * side, ux / l * side
    return Polygon([(a.x + nx * off, a.y + nz * off), (b.x + nx * off, b.y + nz * off), (b.x + nx * (off + dep), b.y + nz * (off + dep)), (a.x + nx * (off + dep), a.y + nz * (off + dep))])
def along(ln, off, prob_hi, step=1.5):
    global big
    for side in (-1, 1):
        s = 0
        while s < ln.length - 7:
            w = random.uniform(8, 15); ok = False
            for ww in (w, 8, 6):
                g = lot(s, side, ww, random.uniform(13, 20), off, ln)
                if not g.is_valid or g.area < 60: continue
                if g.distance(line) > FACE - .15 and g.intersection(big).area < .5:
                    c = g.centroid; south = c.y > -430
                    k = 2 if random.random() < prob_hi else (0 if (random.random() < (.68 if south else .15)) else 1)
                    fill.append((g, k, random.choice([7, 9, 11, 13]) if k == 2 else random.choice([1, 1, 2, 2]) if k == 0 else random.choice([1, 2, 2, 3]))); big = big.union(g.buffer(.25)); s += ww + (.3 if random.random() < .8 else 2.5); ok = True; break
            if not ok: s += step
along(line, FACE, .06)
for r in ruas: # frentes das ruas transversais, para a cidade continuar ao fundo
    L = LineString(list(zip(r[1::2], r[2::2])))
    if r[0] >= 7.5 and L.length > 20 and L.distance(line) < 90: along(L, r[0] / 2 + 2.6, .10, 4)
out += fill; print('reais', real, 'completados', len(fill), 'ruas', len(ruas), 'praças', len(parks))
B = [[k, lv, *[round(c, 1) for p in list(g.exterior.coords)[:-1] for c in p]] for g, k, lv in out]
def rnd(p): return [round(p[0], 1), round(p[1], 1), p[2]]
names = [[n, round(N[i][0], 1), round(N[i][1], 1)] for e in W if 'highway' in T(e) for n in [T(e).get('name')] if n and n not in (RG, AF) for i in e['nodes'] if Point(N[i]).distance(line) < 1.5]
names = list({(n, round(x), round(z)): [n, x, z] for n, x, z in names}.values())
B = [b for b in B if not (b[0] != 9 and b[2] == -31.3 and b[3] == -228.7)] # base da torre da Basílica: já faz parte do modelo
js = 'export const POCOS=' + json.dumps(dict(pts=[rnd(p) for p in pts], start=[round(start.x, 1), round(start.y, 1)], ga=GA, gb=GB, pred=B, ruas=ruas, pracas=parks, esquinas=names), ensure_ascii=False, separators=(',', ':')) + ';\n'
open(sys.argv[3], 'w').write('// Gerado por tools/pocos.py. Ruas e prédios © colaboradores do OpenStreetMap (ODbL 1.0); relevo NASA SRTM.\n' + js); print(len(js)); print(pts)
