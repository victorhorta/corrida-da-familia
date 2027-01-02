"""Gera js/pocos.js a partir de dados abertos.
entradas: m.json (api.openstreetmap.org/api/0.6/map.json?bbox=-46.5735,-21.7965,-46.5610,-21.7780) e elev.json
(api.opentopodata.org srtm30m: grade A 16x12 e grade B 18x17, ver GA/GB). cnefe.csv: endereços do Censo 2022 (ftp.ibge.gov.br, CNEFE, 3151800_POCOS_DE_CALDAS). uso: python3 tools/pocos.py m.json elev.json js/pocos.js cnefe.csv
Ruas e prédios: (c) colaboradores do OpenStreetMap, ODbL 1.0. Relevo: NASA SRTM."""
import json, math, sys, random, csv, re, unicodedata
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
# a numeração acompanha os metros: conferida com as coordenadas do Censo (nº 1609 em z -41, nº 1693 em z 43)
start = min((line.interpolate(k / 2) for k in range(int(line.length * 2)) ), key=lambda p: (p.y + 1) ** 2 + (p.x - 7) ** 2); print('1649 em', start, 'volta', round(line.length))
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
# --- lotes reais: cada número do cadastro de endereços vira um terreno de frente para a rua
VIAS = [('RIO GRANDE DO SUL', 781, 1700, lambda n: (None, n - 1650), 1), ('ASSIS FIGUEIREDO', 862, 1692, lambda n: (None, n - 1655), 1), ('DEODORO', 180, 284, lambda n: (n - 156, None), 0), ('EXPEDICION', 236, 336, lambda n: (n - 340, None), 0)]
GENERICO = [('ADVOCA', 'ADVOCACIA'), ('ADVOGAD', 'ADVOCACIA'), ('ESCRITORIO', ''), ('CONTABIL', 'CONTABILIDADE'), ('ARQUITET', 'ARQUITETURA'), ('ODONTO', 'ODONTOLOGIA'), ('DENTISTA', 'ODONTOLOGIA'), ('CONSULTORIO', 'CLÍNICA'), ('PSICOL', 'PSICOLOGIA'), ('CLINICA', 'CLÍNICA'), ('ESTETICA', 'ESTÉTICA'), ('CABEL', 'CABELEIREIRO'), ('SALAO', 'SALÃO DE BELEZA'), ('ESTETI', 'ESTÉTICA'), ('SEM NOME', ''), ('SEMNOME', ''), ('VAG', ''), ('DEPOSITO', ''), ('CONDOMINIO', ''), ('FECHADO', ''), ('PONTO COM', ''), ('SALAS COM', 'SALAS COMERCIAIS'), ('GARAGEM', ''), ('LOJAS$', ''), ('SERVICO', ''), ('EMPREEND', 'IMÓVEIS'), ('IMOBILIARIA', 'IMOBILIÁRIA'), ('IMOVEIS', 'IMÓVEIS'), ('ESTOQUE', ''), ('ESTACIONAMENTO', 'ESTACIONAMENTO'), ('BARBEIRO', 'BARBEARIA'), ('GRAFICA', 'GRÁFICA'), ('AUTO ESCOLA', 'AUTOESCOLA'), ('MOTO ?TAXI', 'MOTO TÁXI'), ('LOT[EÉ]RICA', 'LOTÉRICA'), ('LOTERICA', 'LOTÉRICA'), ('ROUPA', 'ROUPAS'), ('CALCADOS DE|LOJA DE (CALCADOS|SAPATOS)$', 'CALÇADOS'), ('LAVANDERIA', 'LAVANDERIA'), ('CELULAR$', None), ('AGENCIA BANC', ''), ('EDIFICIO', ''), ('THAINAN|ASSOCIACAO|ANDERSON|KARINA|VIVIANE|ELISANGELA|CAMILA|PAULA|CARLOS|PROJETO VIDA|COROA REAL|TERAPEUT|DOUTOR|^DR ', ''), ('BEBIDAS', 'BEBIDAS'), ('CHAVEIRO', 'CHAVEIRO')]
ACENTO = {'FARMACIA': 'FARMÁCIA', 'CALCADOS': 'CALÇADOS', 'OTICA': 'ÓTICA', 'SAO': 'SÃO', 'CAFE': 'CAFÉ', 'BOTICARIO': 'BOTICÁRIO', 'ACESSORIOS': 'ACESSÓRIOS', 'PRINCIPE': 'PRÍNCIPE', 'CONFECCOES': 'CONFECÇÕES', 'COLCHOES': 'COLCHÕES', 'ALIANCA': 'ALIANÇA', 'PAPELARIA': 'PAPELARIA', 'ACAI': 'AÇAÍ', 'EVOLUCAO': 'EVOLUÇÃO', 'TABACARIA': 'TABACARIA', 'COMERCIO': 'COMÉRCIO', 'ATACADAO': 'ATACADÃO', 'PALACIO': 'PALÁCIO', 'PARAISO': 'PARAÍSO', 'SO': 'SÓ', 'POCOS': 'POÇOS', 'CHURRASCARIA': 'CHURRASCARIA', 'LIDER': 'LÍDER', 'JOIAS': 'JOIAS', 'BRECHO': 'BRECHÓ', 'COLEGIO': 'COLÉGIO', 'JOSE': 'JOSÉ', 'VETERINARIA': 'VETERINÁRIA', 'ESTUDIO': 'ESTÚDIO', 'FOTOGRAFICO': 'FOTOGRÁFICO', 'BRINQUEDAO': 'BRINQUEDÃO', 'IRMAOS': 'IRMÃOS', 'SERTANEJA': 'SERTANEJA', 'SOVERTERIA': 'SORVETERIA'}
TROCA = {'ACESSIRIOS EM GERAL': 'ACESSÓRIOS', 'ANCORA CAFES ESPCIAIS': 'ÂNCORA CAFÉS ESPECIAIS', 'BISTRO CENTRALE': 'BISTRÔ CENTRALE', 'ROSA CAVEIRA TATTO': 'ROSA CAVEIRA TATTOO', 'TATOO': 'TATTOO', 'SOMBRANCELHAS': 'SOBRANCELHAS', 'TAPECARIA': 'TAPEÇARIA', 'HELP HOUR CONVENIECIA': 'HELP HOUR', 'OTICA DIRETO DA FABRICA': 'ÓTICA DIRETO DA FÁBRICA', 'LINGERIES MODA INTIMA': 'MODA ÍNTIMA', 'VITORIQ ACESSORIOS': 'VITÓRIA ACESSÓRIOS', 'MINAS HAMBURGARIA': 'MINAS HAMBURGUERIA', 'LOJA PECAS E ASSESSORIOS': 'PEÇAS E ACESSÓRIOS', 'JACIARA ARTIGOS RELIGIOSOS EXOTERICOS': 'ARTIGOS RELIGIOSOS', 'LABORATORIO DA OTICA': '', 'LOJA 1 REAL': 'LOJA DE 1 REAL', 'ART E RECORT': 'ART & RECORT', 'PELOS E PATAS PET SHOP': 'PELOS E PATAS PET', 'LOJA DE PRODUTOS EM GERAL': 'VARIEDADES', 'LOJA DE REVELAO DE FOTOS': 'FOTOS', 'ESTABELECIMENTO PARA COPIA': 'COPIADORA', 'EMPRESTIMO': 'EMPRÉSTIMO', 'ITAPUA': 'ITAPUÃ', 'MANACA': 'MANACÁ', 'DROGARIA SAO PAULO': 'DROGARIA SÃO PAULO', 'MAGAZINELUIZA': 'MAGALU', 'SICRED': 'SICREDI', 'LOJA DA OI': 'OI', 'CLARO TELEFONIA': 'CLARO', 'TRACK FIELD': 'TRACK&FIELD', 'FARMACIA NATUS FARMA': 'NATUS FARMA', 'CERVEJAHCOM': 'CERVEJAH.COM', 'ARMARIM COTA': 'ARMARINHO COTA', 'LOJA FABRICA DE OCULOS': 'FÁBRICA DE ÓCULOS', 'RESTAURANTE POLAKO PIZZA GRILL': 'POLAKO PIZZA GRILL', 'COME COME BISCOITOS FINOS DE MINAS': 'COME COME BISCOITOS', 'LOJA DE CALCADOS HUMANITARIAN': 'HUMANITARIAN', 'D ITALIA GOURMET': "D'ITALIA GOURMET", 'COLCCI LOJA DE ROUPAS': 'COLCCI', 'ASSISTENCIA FUNERARIA BOM PASTOR': 'BOM PASTOR', 'KARAM TURISMO': 'KARAM TURISMO', 'O BOTICARIO': 'O BOTICÁRIO', 'FARMACIA SAO DOMINGOS': 'FARMÁCIA SÃO DOMINGOS', 'RESTAURANTE TEMPERO MINEIRO': 'TEMPERO MINEIRO', 'BRETAS': 'BRETAS', 'OTICA DINIZ': 'ÓTICAS DINIZ', 'SELECAO IMOVEIS': 'SELEÇÃO IMÓVEIS', 'CUSTODIO IMOVEIS': 'CUSTÓDIO IMÓVEIS', 'PET SHOP': 'PET SHOP', 'BRINQUEDOS TEM TOTAL KIDS': 'TEM TOTAL KIDS'}
def letreiro(t):
    t = re.sub(r'\s+', ' ', t).strip()
    if t in TROCA: return TROCA[t]
    if t.startswith('LOJA DE CALCADOS HUMANIT'): return 'HUMANITARIAN'
    for a, b in GENERICO:
        if b is not None and re.search(a, t): return b
    t = re.sub(r'^LOJA (DE |DA )?', '', t)
    for a, b in (('LEITERIA E CAFE SETE', 'CAFÉ SETE QUEDAS'), ('IGREJA DE DEUS', 'IGREJA DE DEUS'), ('MICROCAMP', 'MICROCAMP'), ('ROTA SEGUROS', 'ROTA SEGUROS'), ('COMERCIO DE CALCADOS', 'CALÇADOS'), ('ATACADAO DO JEANS', 'ATACADÃO DO JEANS'), ('APARELHOS ELET', 'ELETRÔNICOS')):
        if t.startswith(a): return b
    return ' '.join(ACENTO.get(w, w) for w in t.split())[:26].strip()
lojas = []; nums = []; usados = 0
# esquina da Assis com a Prefeito Chagas: contornos do OpenStreetMap ajustados ao alinhamento, com os cantos chanfrados das fotos
g1 = cross(AF, 'Rua Prefeito Chagas'); vn, vl = (.163, -.987), (.987, .163); e1 = lambda c: Polygon([(g1[0] + vn[0] * a + vl[0] * b, g1[1] + vn[1] * a + vl[1] * b) for a, b in c])
arco = [(-13.5 + 5.5 * math.sin(t * math.pi / 16), 15.2 - 5.5 * math.cos(t * math.pi / 16)) for t in range(9)]
quatro = [(e1([(7.6, -13.2), (11, -9.7), (19.7, -9.7), (19.7, -25), (7.6, -25)]), 17, 3), (e1([(-9.6, -14.7), (-14.6, -9.7), (-29, -9.7), (-29, -26), (-9.6, -26)]), 18, 2), (e1([(-33.5, 9.7), *arco, (-8, 27), (-33.5, 27)]), 19, 2), (e1([(9.4, 9.7), (29, 9.7), (29, 43), (9.4, 43)]), 20, 2)]
# Assis entre a Prefeito Chagas e a Basílica (fotos da rua): t = metros ao longo da rua, d = distância do eixo, lado oeste (pares) ou leste (ímpares)
def faixa(a, b, lado, pts):
    l = math.hypot(b[0] - a[0], b[1] - a[1]); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); w = (-u[1] * lado, u[0] * lado); return Polygon([(a[0] + u[0] * t + w[0] * d, a[1] + u[1] * t + w[1] * d) for t, d in pts])
ret = lambda t0, t1, f, d0=9.7: [(t0, d0), (t1, d0), (t1, d0 + f), (t0, d0 + f)]; jq, al, bc = (-52.3, -384.2), (-63.2, -320.6), (-45.7, -417.3)
quatro += [(Polygon([(-23, -499), (-25.6, -483.6), (-2, -479.6), (.6, -495)]), 21, 17), (faixa(bc, jq, -1, [(14.6, 9.7), (25.5, 9.7), (25.5, 29), (11.8, 29), (11.8, 12.7)]), 22, 2), (faixa(jq, al, 1, ret(5.3, 24.5, 17)), 23, 2), (faixa(jq, al, 1, ret(48.7, 59.5, 18)), 26, 7), (faixa(jq, al, 1, ret(59.7, 72.5, 18)), 24, 2), (faixa(jq, al, 1, ret(79.6, 90.6, 15)), 27, 2), (faixa(jq, al, 1, ret(72.7, 79.4, 14)), 1, 2), (faixa(bc, jq, -1, ret(25.7, 33.6, 14)), 1, 2)]
# Assis × Espírito Santo: Big Pão e O Precinho dividem um contorno do OpenStreetMap, a Pernambucanas ocupa o seguinte; Help Hour e 7seven ficam do outro lado da rua
qd = lambda o, u, w, pts: Polygon([(o[0] + u[0] * a + w[0] * b, o[1] + u[1] * a + w[1] * b) for a, b in pts]); ca = lambda a0, a1, f: [(a0, 0), (a1, 0), (a1, f), (a0, f)]
out = [o for o in out if not any(o[0].distance(Point(*c)) == 0 for c in ((-110, -218), (-110, -238)))]
quatro += [(qd((-91.7, -206.5), (.136, -.991), (-.987, -.158), ca(0, 8.3, 18)), 28, 2), (qd((-91.7, -206.5), (.136, -.991), (-.987, -.158), ca(8.4, 17.8, 26)), 29, 2), (qd((-91.2, -226.1), (.153, -.988), (-.988, -.153), ca(0, 18.3, 34)), 30, 4), (qd((-94.2, -191.2), (-.146, .989), (-.987, -.158), ca(0, 13, 14)), 31, 3), (qd((-73.9, -194.6), (-.146, .989), (.987, .158), ca(0, 12, 26)), 32, 3)]
bh = [i for i, o in enumerate(out) if o[0].distance(Point(-85, -285)) == 0]; assert len(bh) == 1; out[bh[0]] = (out[bh[0]][0], 25, 5) # Supermercados BH e Bio Fisic: contorno do OpenStreetMap
out = [o for o in out if all(o[0].intersection(g).area < .25 * o[0].area for g, k, lv in quatro)] # saem as caixas genéricas
for o in quatro: fill.append(o); big = big.union(o[0].buffer(.15))
# Academia Biohealth: esquina noroeste da Rio Grande do Sul com a Rio Grande do Norte (Censo: quadra 5, faces 2 e 3; fachada conferida com fotos)
g0 = cross(RG, 'Rua Rio Grande do Norte'); un, uo = (.172, -.985), (-.987, -.158); bio = Polygon([(g0[0] + un[0] * a + uo[0] * b, g0[1] + un[1] * a + uo[1] * b) for a, b in ((7.8, 9.7), (30.8, 9.7), (30.8, 39.7), (7.8, 39.7))])
fill.append((bio, 14, 2)); big = big.union(bio.buffer(.15))
# Drogaria Americana: esquina sudoeste do mesmo cruzamento, com canto chanfrado; atrás dela, estacionamento e um prédio em obras
esq = lambda c: Polygon([(g0[0] + un[0] * a + uo[0] * b, g0[1] + un[1] * a + uo[1] * b) for a, b in c])
for g, k, lv in ((esq(((-25, 9.7), (-14, 9.7), (-10, 13.7), (-10, 22.5), (-25, 22.5))), 15, 2), (esq(((-26, 31.5), (-11, 31.5), (-11, 45), (-26, 45))), 16, 5)): fill.append((g, k, lv)); big = big.union(g.buffer(.15))
big = big.union(esq(((-25, 22), (-9, 22), (-9, 32), (-25, 32)))) # pátio do estacionamento
for via, n0, n1, pos, oeste in VIAS:
    G = {}
    for r in csv.DictReader(open(sys.argv[4], encoding='utf-8', errors='replace'), delimiter=';'):
        n = int(r['NUM_ENDERECO'] or 0)
        if via in r['NOM_SEGLOGR'] and n0 <= n <= n1 and -47 > -1e9 and abs(P(float(r['LATITUDE']), float(r['LONGITUDE']))[0]) < 260: G.setdefault(n, []).append(r)
    for par in (0, 1):
        ns = sorted(n for n in G if n % 2 == par); grupos = []
        for n in ns:
            casa = all(r['COD_ESPECIE'] in '12' for r in G[n])
            if grupos and n - grupos[-1][-1] < 5 and n != 1649 and n - grupos[-1][0] < 11: grupos[-1].append(n)
            else: grupos.append([n])
        for i, g in enumerate(grupos):
            rs = [r for n in g for r in G[n]]; dom = [r for r in rs if r['COD_ESPECIE'] in '12']; ap = [int(r['VAL_COMP_ELEM1']) for r in rs if r['NOM_COMP_ELEM1'] in ('APARTAMENTO', 'SALA') and r['VAL_COMP_ELEM1'].isdigit()]
            andar = max([a // 100 if a > 99 else a // 10 for a in ap] or [0]); nomes = []
            for r in rs:
                t = letreiro(r['DSC_ESTABELECIMENTO']) if r['DSC_ESTABELECIMENTO'] else ''
                if t and t not in nomes: nomes.append(t)
            esp = {r['COD_ESPECIE'] for r in rs}; sob = any(r['NOM_COMP_ELEM1'] in ('SOBRADO', 'ANDAR') for r in rs)
            k = 10 if via[0] == 'R' and 1649 in g else 2 if andar >= 5 else 0 if dom and not nomes and andar < 2 else 1
            lv = andar + 1 if andar >= 2 else 2 if (sob or len(dom) > 2 or random.random() < (.35 if k == 0 else .6)) else 1
            c = sum(g) / len(g); a = (grupos[i - 1][-1] + g[0]) / 2 if i else g[0] - 5; b = (g[-1] + grupos[i + 1][0]) / 2 if i + 1 < len(grupos) else g[-1] + 5
            mx = 10 if k in (2, 10) else 6 if len(g) == 1 else 8; a = max(a, c - mx); b = min(b, c + mx)
            if b - a < 5: a, b = c - 2.5, c + 2.5
            # quarteirão do 1649, conferido com fotos: casa cinza na frente da torre do 1625, prédio azul com rampa ao sul e casa térrea vizinha
            if via[0] == 'R' and 1649 in g: a, b = 1639.5, 1658.7
            if via[0] == 'R' and 1625 in g: k, a, b = 11, 1628.6, 1639.2
            if via[0] == 'R' and 1663 in g: k, lv, a, b = 13, 1, 1659, 1669
            if via[0] == 'R' and 1619 in g: b = min(b, 1628)
            if via[0] == 'R' and 1667 in g and 1663 not in g: a = max(a, 1668.5)
            x, z = pos((a + b) / 2)
            best = min((line.interpolate(s / 2) for s in range(int(line.length * 2)) if (line.interpolate(s / 2).x > line.centroid.x + (line.interpolate(s / 2).y + 400) * -.17) == (via[0] == 'R') or not oeste), key=lambda p: (abs(p.y - z) if x is None else abs(p.x - x) + (200 if (p.y > -400) != (via[0] == 'E') else 0)))
            s0 = line.project(best); q = line.interpolate(s0 + 1); ux, uz = q.x - best.x, q.y - best.y
            alvo = (1 if par else -1, 0) if oeste else (0, -1 if par else 1); side = 1 if -uz * alvo[0] + ux * alvo[1] > 0 else -1; w = b - a; nx, nz = -uz * side, ux * side
            dep = 26 if k == 10 else random.uniform(17, 21) if k == 2 else random.uniform(12, 17)
            for ww in (w, w * .8, w * .6):
                L = lot(s0 - ww / 2, side, ww, dep, FACE, line)
                if L.is_valid and L.intersection(big).area < (L.area * .02 if k < 10 else 1e9): break
            else: L = None
            if k == 11: T2 = lot(s0 - 10, side, 19, 17, FACE + 16.5, line); fill.append((T2, 12, 15)); big = big.union(T2.buffer(.15))
            if L is not None: fill.append((L, k, lv)); big = big.union(L.buffer(.15)); usados += 1
            f = lambda t: [round(best.x + nx * FACE + ux * t, 1), round(best.y + nz * FACE + uz * t, 1)]
            for j, t in enumerate(nomes[:4]): lojas.append([*f((j - (min(len(nomes), 4) - 1) / 2) * max(2.8, w / max(1, min(len(nomes), 4)))), t])
            nums.append([*f(-w * .32), g[0]])
print('lotes do censo', usados, 'letreiros', len(lojas), 'numeros', len(nums)); nc = len(fill)
# comércios do OpenStreetMap com marca ou nome conhecido, no prédio certo
OSM = {"McDonald's": "McDONALD'S", 'Drogasil': 'DROGASIL', 'Itaú': 'ITAÚ', 'Banco do Brasil': 'BANCO DO BRASIL', 'Correios': 'CORREIOS', 'Magazine Luiza': 'MAGALU', 'Caixa Econômica Federal': 'CAIXA', 'Bradesco': 'BRADESCO', 'Subway': 'SUBWAY', 'Joia Hotel': 'JOIA HOTEL', 'Hotel Villa Fiori': 'HOTEL VILLA FIORI', 'Hotel Nacional Inn': 'NACIONAL INN', 'Carlton Plaza Hotel': 'CARLTON PLAZA HOTEL', "Mariana's Sorvetes": "MARIANA'S SORVETES", 'Drogaria Americana': 'DROGARIA AMERICANA', 'Hotel Dan Inn': 'HOTEL DAN INN', 'Lugano Gramado Café': '', 'Santa Cecília': 'FARMÁCIA STA. CECÍLIA'}
for e in d:
    t = T(e); nm = OSM.get(t.get('name', ''))
    if not nm or not ({'amenity', 'shop', 'tourism', 'brand'} & set(t)): continue
    c = Point(N[e['id']]) if e['type'] == 'node' else Polygon([N[n] for n in e['nodes']]).centroid
    if c.distance(line) > 42: continue
    q = line.interpolate(line.project(c)); l = c.distance(q); p = [round(q.x + (c.x - q.x) / l * FACE, 1), round(q.y + (c.y - q.y) / l * FACE, 1)]
    lojas = [o for o in lojas if not (math.hypot(o[0] - p[0], o[1] - p[1]) < (40 if o[2] == nm else 5))]; lojas.append([*p, nm]); print(nm, p, round(l))
lojas = [o for o in lojas if not (o[2] in ('DROGASIL', 'ITAÚ', "McDONALD'S", 'MAGALU') and math.hypot(o[0] - g1[0], o[1] - g1[1]) < 40)] # já estão nas fachadas
lojas = [o for o in lojas if o[2] not in ('BRETAS', 'PERFUMARIA EMY', 'GARDEN WE ARE WOMAN', 'HELP HOUR', 'PADARIA') or o[2] == 'PADARIA' and math.hypot(o[0] + 74.6, o[1] + 211.7) > 30]
ruas = [r for r in ruas if not (r[0] == 5 and abs(r[1] + 47.4) < .2 and abs(r[2] + 198) < .2)] # passagem de pedestres da praça da igreja
sinais = [[round(N[e['id']][0], 1), round(N[e['id']][1], 1)] for e in d if e['type'] == 'node' and T(e).get('highway') == 'traffic_signals' and Point(N[e['id']]).distance(line) < 8] + [[round(c, 1) for c in g0]]; print('semáforos', len(sinais))
along(line, FACE, .06)
for r in ruas: # frentes das ruas transversais, para a cidade continuar ao fundo
    L = LineString(list(zip(r[1::2], r[2::2])))
    if r[0] >= 7.5 and L.length > 20 and L.distance(line) < 90: along(L, r[0] / 2 + 2.6, .10, 4)
out += fill; print('reais', real, 'completados', len(fill), 'ruas', len(ruas), 'praças', len(parks))
B = [[k, lv, *[round(c, 1) for p in list(g.exterior.coords)[:-1] for c in p]] for g, k, lv in out]
# dois prédios de esquina que avançavam sobre a pista: contorno chanfrado, acompanhando a curva
ESQ = {(-11.6, 44.8): [-17.3, 43.2, -13.2, 42.5, -9.4, 40.2, -6.7, 36.3, -5.4, 30.9, -15.3, 29.4], (118.4, -771.8): [118.4, -771.8, 118.0, -776.0, 115.3, -780.9, 110.8, -783.8, 104.3, -785.6, 102.6, -774.3]}
B = [[*b[:2], *ESQ.get((b[2], b[3]), b[2:])] for b in B]
def rnd(p): return [round(p[0], 1), round(p[1], 1), p[2]]
names = [[n, round(N[i][0], 1), round(N[i][1], 1)] for e in W if 'highway' in T(e) for n in [T(e).get('name')] if n and n not in (RG, AF) for i in e['nodes'] if Point(N[i]).distance(line) < 1.5]
names = list({(n, round(x), round(z)): [n, x, z] for n, x, z in names}.values())
B = [b for b in B if not (b[0] != 9 and b[2] == -31.3 and b[3] == -228.7)] # base da torre da Basílica: já faz parte do modelo
js = 'export const POCOS=' + json.dumps(dict(pts=[rnd(p) for p in pts], start=[round(start.x, 1), round(start.y, 1)], ga=GA, gb=GB, pred=B, ruas=ruas, pracas=parks, esquinas=names, lojas=lojas, nums=nums, sinais=sinais), ensure_ascii=False, separators=(',', ':')) + ';\n'
open(sys.argv[3], 'w').write('// Gerado por tools/pocos.py. Ruas e prédios © colaboradores do OpenStreetMap (ODbL 1.0); relevo NASA SRTM; números e comércios: IBGE, CNEFE/Censo 2022.\n' + js); print(len(js)); print(pts)
