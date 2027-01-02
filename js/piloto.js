// Piloto de macacão e capacete: uma malha contínua presa a um esqueleto, com mãos e pés guiados por cinemática inversa
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const suave = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lum = c => { const k = new THREE.Color(c), h = {}; k.getHSL(h); return .3 * k.r + .6 * k.g + .1 * k.b; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ---------- esqueleto (posições em metros, de frente para +z; x positivo = lado esquerdo do piloto) ----------
const OSSOS = [['hip', -1, 0, .95, 0], ['esp', 0, 0, 1.1, 0], ['tor', 1, 0, 1.28, 0], ['cab', 2, 0, 1.53, 0],
  ['bL', 2, .195, 1.44, 0], ['aL', 4, .195, 1.155, 0], ['bR', 2, -.195, 1.44, 0], ['aR', 6, -.195, 1.155, 0],
  ['cL', 0, .095, .92, 0], ['pL', 8, .095, .49, 0], ['tL', 9, .095, .085, 0], ['cR', 0, -.095, .92, 0], ['pR', 11, -.095, .49, 0], ['tR', 12, -.095, .085, 0]];
const IX = Object.fromEntries(OSSOS.map((o, i) => [o[0], i])), BR = .285, AB = .265, CX = .43, PN = .405;

// anéis [y, raio x, raio z, osso A, osso B, peso de B, centro z]; v0..v1 = faixa da textura
function tubo(R, cx, v0, v1, seg = 22) {
  const P = [], U = [], SI = [], SW = [], I = [], W = seg + 1, y0 = R[0][0], y1 = R.at(-1)[0];
  R.forEach(([y, rx, rz, a, b = a, w = 0, cz = 0], j) => { for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), q = Math.sign(s) * Math.abs(s) ** .9, k = Math.sign(c) * Math.abs(c) ** .9;
    P.push(cx - q * rx, y, cz - k * rz); U.push(i / seg, mix(v0, v1, (y - y0) / (y1 - y0))); SI.push(IX[a], IX[b], 0, 0); SW.push(1 - w, w, 0, 0); if (i < seg && j < R.length - 1) { const n = j * W + i; I.push(n, n + 1, n + W + 1, n, n + W + 1, n + W); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < R.length; j++) { const a = j * W, b = a + seg, n = V().fromBufferAttribute(N, a).add(V().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); } return g;
}
let corpoG, luvaG, botaG, solaG, capG, visG, aroG, rugas;
function geos() {
  if (corpoG) return;
  const torso = tubo([[.83, .05, .05, 'hip'], [.845, .125, .1, 'hip'], [.88, .165, .125, 'hip'], [.94, .176, .13, 'hip'], [1.0, .166, .12, 'hip'], [1.06, .152, .11, 'hip', 'esp', .4], [1.12, .15, .108, 'esp'], [1.2, .16, .114, 'esp', 'tor', .3], [1.28, .176, .124, 'esp', 'tor', .75], [1.36, .19, .13, 'tor'], [1.42, .192, .124, 'tor'], [1.465, .17, .108, 'tor'], [1.5, .118, .088, 'tor'], [1.525, .078, .074, 'tor', 'cab', .3], [1.57, .07, .07, 'tor', 'cab', .8]], 0, .5, 1, 32);
  const L = [torso]; for (const s of ['L', 'R']) { const x = s === 'L' ? .195 : -.195, k = s === 'L' ? .095 : -.095, b = 'b' + s, a = 'a' + s, c = 'c' + s, p = 'p' + s;
    L.push(tubo([[.9, .036, .038, a], [.93, .043, .045, a], [.955, .039, .041, a], [1.03, .045, .047, a], [1.1, .051, .052, a, b, .08], [1.14, .052, .053, a, b, .35], [1.17, .053, .055, a, b, .65], [1.21, .055, .057, b], [1.3, .061, .064, b], [1.38, .069, .071, b], [1.43, .073, .075, b, 'tor', .2], [1.465, .064, .067, b, 'tor', .35], [1.49, .038, .042, b, 'tor', .5], [1.497, .006, .006, b, 'tor', .5]], x, .25, .5));
    L.push(tubo([[.075, .057, .062, p], [.11, .06, .066, p], [.135, .054, .06, p, p, 0, -.004], [.24, .057, .064, p, p, 0, -.01], [.34, .063, .07, p, p, 0, -.012], [.42, .062, .067, p, c, .1, -.005], [.47, .065, .069, p, c, .35], [.51, .067, .071, p, c, .65], [.56, .07, .075, c], [.68, .083, .089, c], [.8, .094, .1, c], [.88, .096, .105, c, 'hip', .3], [.95, .08, .1, c, 'hip', .7]], k, 0, .25)); }
  corpoG = mergeGeometries(L);
  const lim = g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }, cap = (r, l, x, y, z, rx = 0, rz = 0) => lim(new THREE.CapsuleGeometry(r, l, 5, 10)).rotateX(rx).rotateZ(rz).translate(x, y, z);
  { const g = [lim(new THREE.SphereGeometry(.046, 16, 12)).scale(.72, 1.05, 1).translate(0, -.05, .004), lim(new THREE.CylinderGeometry(.043, .039, .05, 16)).translate(0, .004, 0)]; for (let i = 0; i < 4; i++) { const z = -.03 + i * .0205; g.push(cap(.0115, .026, .012, -.092, z), cap(.011, .024, -.008, -.108, z, 0, 1.25), cap(.0105, .018, -.03, -.088, z)); } g.push(cap(.0125, .032, -.02, -.062, .044, .35, -.5)); luvaG = mergeGeometries(g); } // mão fechada
  const pe = (R) => tubo(R.map(([z, rx, ry, cy]) => [z, rx, ry, 'hip', 'hip', 0, cy]), 0, 0, 1, 18), deita = g => lim(g).rotateX(Math.PI / 2).scale(1, -1, 1);
  botaG = deita(pe([[-.088, .004, .004, -.012], [-.082, .03, .04, -.005], [-.055, .043, .062, .01], [0, .046, .07, .02], [.05, .045, .05, -.004], [.1, .05, .038, -.02], [.145, .049, .03, -.028], [.172, .036, .022, -.033], [.184, .004, .004, -.036]])); solaG = deita(pe([[-.094, .006, .008, -.066], [-.085, .034, .013, -.066], [-.04, .046, .013, -.066], [.03, .042, .012, -.067], [.1, .053, .012, -.067], [.15, .051, .012, -.066], [.182, .032, .011, -.064], [.192, .005, .006, -.062]]));
  for (const g of [botaG, solaG]) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); }
  // capacete fechado: esfera esticada, queixeira para a frente e base reta
  const forma = (g, e) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = Math.max(0, z), q = suave((.25 - y) / .7) * f; z *= 1.1; z += q * .17; x *= .95 - .05 * q; if (y < -.5) { const k = (-.5 - y) / .5; x *= 1 + k * .55; z *= 1 + k * .5; } y = Math.max(y * 1.06, -.84); p.setXYZ(i, x * .147 * e, y * .147 * e, z * .147 * e); } g.computeVertexNormals(); return g; };
  capG = forma(new THREE.SphereGeometry(1, 48, 36), 1); const F = (h, a, b, e) => forma(new THREE.SphereGeometry(1, 36, 14, Math.PI / 2 - h, h * 2, a, b - a), e); visG = F(1.28, 1.13, 1.79, 1.022); aroG = F(1.36, 1.07, 1.85, 1.012);
  { const S = 256, [c, x] = canvas(S, S), h = new Float32Array(S * S), im = x.createImageData(S, S), K = Math.PI * 2 / S; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const w = Math.sin(i * K * 2 + Math.sin(j * K) * 2) * 1.4; h[j * S + i] = Math.sin(j * K * 5 + w + Math.sin(i * K * 3) * .8) * .5 + Math.sin(j * K * 9 - w * 1.7 + i * K * 2) * .28 + Math.sin(i * K * 64) * Math.sin(j * K * 64) * .05; } const at = (i, j) => h[(j & 255) * S + (i & 255)];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (at(i - 1, j) - at(i + 1, j)) * 2.2, dy = (at(i, j + 1) - at(i, j - 1)) * 2.2, l = Math.hypot(dx, dy, 1), k = (j * S + i) * 4; im.data[k] = (dx / l * .5 + .5) * 255; im.data[k + 1] = (dy / l * .5 + .5) * 255; im.data[k + 2] = (1 / l * .5 + .5) * 255; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); rugas = new THREE.CanvasTexture(c); rugas.wrapS = rugas.wrapT = THREE.RepeatWrapping; rugas.repeat.set(2, 5); }
}
function macacao(cor, nome, n) { // textura: 0..512 tronco, 512..768 braços, 768..1024 pernas (frente no meio)
  const [c, x] = canvas(1024, 1024), claro = lum(cor) > .55, sec = claro ? '#17191e' : '#f4f4f1', esc = '#17191e', F = (k, a, b, w, h) => { x.fillStyle = k; x.fillRect(a, b, w, h); }; F(cor, 0, 0, 1024, 1024);
  const Y = y => (1 - (y - .83) / .74) * 512; for (const u of [256, 768]) { F(sec, u - 62, 0, 124, 512); F(esc, u - 70, 0, 8, 512); F(esc, u + 62, 0, 8, 512); } F(sec, 0, 0, 1024, Y(1.475)); F(esc, 0, Y(1.478), 1024, 7); F(esc, 0, 0, 1024, Y(1.535));
  F(esc, 0, Y(1.065), 1024, 34); F('#c9ced6', 486, Y(1.062), 52, 30); F(esc, 509, Y(1.5), 6, Y(1.065) - Y(1.5)); F('rgba(255,255,255,.28)', 511, Y(1.5), 2, Y(1.065) - Y(1.5));
  const T = (s, a, b, px, k = sec, w = 1e3) => { x.fillStyle = k; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${px}px Saira,Arial`; x.fillText(s, a, b, w); }; T('CORRIDA', 420, Y(1.385), 27, sec, 130); T('FAMÍLIA', 420, Y(1.345), 20, sec, 130); x.fillStyle = sec; x.beginPath(); x.roundRect(560, Y(1.41), 92, 62, 10); x.fill(); T(String(n), 606, Y(1.41) + 33, 52, claro ? '#fff' : esc);
  for (const u of [0, 1024]) { T(nome.toUpperCase(), u, Y(1.42), 44, sec, 330); T(String(n), u, Y(1.28), 150, sec); }
  for (const u of [256, 768]) { F(sec, u - 70, 512, 140, 256); F(esc, u - 80, 512, 10, 256); F(esc, u + 70, 512, 10, 256); F(sec, u - 60, 768, 120, 256); F(esc, u - 70, 768, 10, 256); F(esc, u + 60, 768, 10, 256); } F(esc, 0, 748, 1024, 20); F(esc, 0, 1004, 1024, 20); F('rgba(0,0,0,.13)', 340, 864, 344, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function pintura(cor) { const [c, x] = canvas(512, 256), cl = lum(cor) > .55, s = cl ? '#17191e' : '#f6f6f3'; x.fillStyle = cor; x.fillRect(0, 0, 512, 256); for (const u of [128, 384]) { x.fillStyle = s; x.fillRect(u - 34, 0, 68, 256); x.fillStyle = '#ffd21a'; x.fillRect(u - 44, 0, 7, 256); x.fillRect(u + 37, 0, 7, 256); } x.fillStyle = s; for (const u of [0, 256, 512]) { x.beginPath(); x.moveTo(u - 64, 176); x.lineTo(u + 64, 176); x.lineTo(u + 40, 256); x.lineTo(u - 40, 256); x.fill(); } x.fillStyle = '#17191e'; x.fillRect(0, 214, 512, 42); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------- poses ----------
// hip = deslocamento do quadril; hr/tr/cr = giros do quadril, tronco e cabeça; L/R = mãos (a partir do peito); fL/fR = pés; y = altura do salto; g = giro do corpo
const POSE = { hip: [0, 0, 0], hr: [0, 0, 0], tr: [0, 0, 0], cr: [0, 0, 0], L: [.26, -.33, .08], R: [-.26, -.33, .08], fL: [.12, 0, .02], fR: [-.12, 0, 0], y: 0, g: 0 };
const pose = o => ({ ...POSE, ...o }), junta = (a, b, t) => { const o = {}; for (const k in POSE) o[k] = Array.isArray(POSE[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : mix(a[k], b[k], t); return o; };
const S = Math.sin, AB2 = Math.abs;
export const ANIMA = {
  ouro(t) { const w = t * 5, b = AB2(S(w)), k = S(t * 1.3); return pose({ hip: [.02 * k, -.07 + b * .06, 0], tr: [-.1, .18 * k, .04 * k], cr: [-.22, -.1 * k, 0], L: [.1, .6 + b * .05, .09], R: [-.1, .6 + b * .05, .09], fL: [.15, 0, .02], fR: [-.15, 0, 0], y: Math.max(0, S(w * 2 - 1.5)) * .1 }); },
  prata(t) { const k = S(t * 1.7), w = S(t * 8); return pose({ hip: [.035 * k, -.02, 0], hr: [0, 0, .03 * k], tr: [0, .12 * k, -.03 * k], cr: [-.04 + .05 * S(t * 2.3), .25 * S(t * .9), 0], L: [.4 + w * .1, .47, .12], R: [-.16, -.06, .3], fL: [.14, 0, .03], fR: [-.14, 0, 0] }); },
  bronze(t) { const b = AB2(S(t * 3.4)), k = S(t * 1.5); return pose({ hip: [-.02 * k, -.05 + b * .04, 0], tr: [-.06, -.12 + .08 * k, 0], cr: [-.12, -.15 + .2 * S(t), 0], R: [-.2, .5 + b * .05, .14], L: [.3, .04 + b * .25, .26], fL: [.14, 0, .05], fR: [-.14, 0, -.02] }); },
  campeao(t) { // agacha, salta com os punhos para o alto, aterrissa; de quatro em quatro gira no ar
    const T = .98, n = Math.floor(t / T), p = t / T - n, baixo = pose({ hip: [0, -.24, -.06], tr: [.38, 0, 0], cr: [-.3, 0, 0], L: [.34, -.22, -.16], R: [-.34, -.22, -.16], fL: [.16, 0, .03], fR: [-.16, 0, 0] });
    const e = n % 2 ? 1 : -1, alto = pose({ hip: [0, 0, 0], tr: [-.2, .12 * e, 0], cr: [-.3, 0, 0], L: [.24, .6, .06], R: [-.24, .6, .06], fL: [.19, .2 + .1 * e, -.1 - .08 * e], fR: [-.19, .2 - .1 * e, -.1 + .08 * e] }), a = (p - .26) / .5, voo = a > 0 && a < 1;
    const o = p < .26 ? junta(pose({ hip: [0, -.08, 0], L: [.3, .3, .2], R: [-.3, .3, .2] }), baixo, suave(p / .2)) : voo ? junta(baixo, alto, suave(a * 3.6) * (1 - .3 * suave((a - .7) / .3))) : junta(junta(baixo, alto, .7), pose({ hip: [0, -.08, 0], L: [.3, .3, .2], R: [-.3, .3, .2] }), suave((p - .76) / .24)); if (!voo) { o.fL = [.17, 0, .03]; o.fR = [-.17, 0, 0]; if (p >= .76) o.hip = [0, -.08 - .12 * S((p - .76) / .24 * Math.PI), 0]; }
    if (voo) o.y = 4 * .56 * a * (1 - a); if (n % 4 === 3) o.g = suave(a) * Math.PI * 2; return o; },
  bravo(t) { // mãos na cintura e pé batendo, mãos na cabeça, pisão no chão, soco para baixo, braços cruzados
    const u = t % 10.5, q = S(u * 9), cint = pose({ hip: [.03, -.01, 0], tr: [.1, .05, 0], cr: [.12, .42 * S(u * 5.5), 0], L: [.215, -.24, .1], R: [-.215, -.24, .1], fL: [.16, 0, .02], fR: [-.17, .035 * Math.max(0, q), .08] });
    const cabeca = pose({ hip: [0, -.07, -.05], tr: [.42, .08 * S(u * 4), 0], cr: [.35, .16 * S(u * 4), 0], L: [.155, .36, .13], R: [-.155, .36, .13], fL: [.18, 0, .02], fR: [-.18, 0, 0] });
    const w = (u - 4.6) / .55, f = w - Math.floor(w), pe = w > 0 && w < 4 ? Math.max(0, S(Math.min(1, f / .62) * Math.PI)) : 0, lado = Math.floor(w) % 2, pis = pose({ hip: [lado ? -.05 : .05, -.05 + pe * .03, 0], tr: [.24 - pe * .2, 0, 0], cr: [.15, 0, 0], L: [.31, -.24 + pe * .12, .16], R: [-.31, -.24 + pe * .12, .16], fL: [.15, lado ? pe * .3 : 0, lado ? pe * .16 : .02], fR: [-.15, lado ? 0 : pe * .3, lado ? 0 : pe * .16] });
    const v = (u - 7) / 1, arma = pose({ hip: [0, 0, -.03], tr: [-.22, -.35, 0], cr: [-.1, 0, 0], R: [-.24, .5, -.05], L: [.3, -.05, .24], fL: [.17, 0, .14], fR: [-.16, 0, -.08] }), soco = pose({ hip: [0, -.15, .05], tr: [.55, .3, 0], cr: [.1, -.1, 0], R: [-.14, -.22, .36], L: [.32, -.2, -.05], fL: [.17, 0, .14], fR: [-.16, 0, -.08] });
    const cruz = pose({ hip: [-.04, -.01, 0], tr: [-.06, .25, 0], cr: [.05, .5 + .08 * S(u * 6), 0], L: [-.1, -.02, .235], R: [.1, -.07, .2], fL: [.17, 0, .05], fR: [-.13, 0, 0] });
    const K = [[0, cint], [2.3, cint], [2.8, cabeca], [4.2, cabeca], [4.6, pis], [6.8, pis], [7.25, arma], [7.5, soco], [8.1, soco], [8.6, cruz], [10.1, cruz], [10.5, cint]]; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; return junta(K[i][1], K[i + 1][1], suave((u - K[i][0]) / (K[i + 1][0] - K[i][0]))); },
};
// instantes (dentro do ciclo) em que o pé ou o salto bate no chão
export const BATE = { campeao: { ciclo: .98, t: [.745] }, bravo: { ciclo: 10.5, t: [4.94, 5.49, 6.04, 6.59, 7.5] } };

// ---------- piloto ----------
export function makePiloto(cor, nome, n) {
  geos(); const root = new THREE.Group(), ossos = OSSOS.map(([, p, x, y, z]) => { const b = new THREE.Bone(), o = p < 0 ? [0, 0, 0] : OSSOS[p].slice(2); b.position.set(x - o[0], y - o[1], z - o[2]); return b; }); OSSOS.forEach(([, p], i) => (p < 0 ? root : ossos[p]).add(ossos[i])); root.updateMatrixWorld(true);
  const B = k => ossos[IX[k]], tex = macacao(cor, nome, n), ptx = pintura(cor), M = [], mat = (T, o) => { const m = new T(o); M.push(m); return m; }, pano = mat(THREE.MeshStandardMaterial, { map: tex, normalMap: rugas, normalScale: new THREE.Vector2(.55, .55), roughness: .78, side: THREE.DoubleSide });
  const corpo = new THREE.SkinnedMesh(corpoG, pano); corpo.frustumCulled = false; corpo.castShadow = corpo.receiveShadow = true; root.add(corpo); corpo.bind(new THREE.Skeleton(ossos));
  const preto = mat(THREE.MeshStandardMaterial, { color: 0x191b20, roughness: .6, side: THREE.DoubleSide }), branco = mat(THREE.MeshStandardMaterial, { color: lum(cor) > .55 ? 0x22252b : 0xe9e9e6, roughness: .55 }), sola = mat(THREE.MeshStandardMaterial, { color: 0x8d9199, roughness: .8, side: THREE.DoubleSide }), por = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.position.set(x, y, z); p.add(o); return o; };
  const casco = mat(THREE.MeshPhysicalMaterial, { map: ptx, roughness: .28, clearcoat: 1, clearcoatRoughness: .04 }), vis = mat(THREE.MeshPhysicalMaterial, { color: 0x10141c, metalness: .85, roughness: .06, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, side: THREE.DoubleSide });
  for (const [g, m] of [[capG, casco], [aroG, preto], [visG, vis]]) por(g, m, B('cab'), 0, .125, .006); for (const s of ['L', 'R']) { const l = por(luvaG, branco, B('a' + s), 0, -AB, 0); if (s === 'L') l.scale.x = -1, l.material.side = THREE.DoubleSide; por(botaG, preto, B('t' + s), 0, 0, 0); por(solaG, sola, B('t' + s), 0, 0, 0); }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), m4 = new THREE.Matrix4(), X = V(), Yv = V(), Z = V(), d = V(), E = V(), O = V(), F = V(), eu = new THREE.Euler();
  const base = (de, ate, frente, q) => { Yv.subVectors(de, ate).normalize(); Z.copy(frente).addScaledVector(Yv, -frente.dot(Yv)).normalize(); X.crossVectors(Yv, Z); return q.setFromRotationMatrix(m4.makeBasis(X, Yv, Z)); };
  function membro(o1, o2, alvo, a, b, polo, sinal) { // dois ossos até o alvo, com o joelho/cotovelo apontando para o polo (tudo no espaço do osso pai)
    const s = o1.position; d.subVectors(alvo, s); const L = clamp(d.length(), Math.abs(a - b) + .02, a + b - .003); d.normalize(); const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)); O.copy(polo).addScaledVector(d, -polo.dot(d)).normalize(); E.copy(s).addScaledVector(d, x).addScaledVector(O, h); F.copy(O).multiplyScalar(sinal); const fim = d.multiplyScalar(L).add(s).clone();
    base(s, E, F, qa); base(E, fim, F, qb); o1.quaternion.copy(qa); o2.quaternion.copy(qa.clone().invert().multiply(qb)); return qb; }
  const mao = { L: V(), R: V() }, t1 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  function posa(p) {
    const h = B('hip'); h.position.set(p.hip[0], .95 + p.hip[1], p.hip[2]); h.quaternion.setFromEuler(eu.set(...p.hr)); corpo.position.y = 0; for (const k of ['esp', 'tor']) B(k).quaternion.setFromEuler(eu.set(p.tr[0] / 2, p.tr[1] / 2, p.tr[2] / 2)); B('cab').quaternion.setFromEuler(eu.set(...p.cr));
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, a = p[s], alto = a[1] > .2; membro(B('b' + s), B('a' + s), t1.set(...a), BR, AB + .05, V(k * (alto ? .9 : .75), alto ? -.15 : -.35, alto ? -.35 : -1), -1);
      const f = p['f' + s]; q1.copy(h.quaternion).invert(); t1.set(f[0], f[1] + .085, f[2]).sub(h.position).applyQuaternion(q1); const Q = membro(B('c' + s), B('p' + s), t1, CX, PN, V(k * .18, 0, 1).applyQuaternion(q1), 1); q2.copy(h.quaternion).multiply(Q).invert(); B('t' + s).quaternion.copy(q2).multiply(q1.setFromEuler(eu.set(Math.min(.9, f[1] * 1.6), k * .22, 0))); }
    corpo.parent.updateMatrixWorld(true); for (const s of ['L', 'R']) B('a' + s).localToWorld(mao[s].set(0, -AB - .06, 0));
  }
  posa(POSE); return { group: root, posa, mao, cab: B('cab'), dispose() { M.forEach(m => m.dispose()); tex.dispose(); ptx.dispose(); corpo.skeleton.dispose(); } };
}

// ---------- troféu ----------
const METAL = [[0xffc53a, .16], [0xdde4ec, .14], [0xc4723a, .2]]; let trofG;
export function makeTrofeu(lugar, alt = .42) { // origem na base
  if (!trofG) { const p = [[.0, .30], [.05, .31], [.082, .345], [.1, .4], [.113, .5], [.12, .6], [.132, .68], [.14, .7], [.134, .703], [.122, .68], [.11, .6], [.1, .5], [.08, .4], [.03, .34], [0, .335]].map(([x, y]) => new THREE.Vector2(x * 1.25, y)), h = [[0, .13], [.085, .13], [.08, .145], [.04, .165], [.022, .2], [.03, .225], [.022, .25], [.02, .28], [.05, .31], [0, .312]].map(([x, y]) => new THREE.Vector2(x, y)), g = [new THREE.LatheGeometry(p, 48), new THREE.LatheGeometry(h, 40)];
    for (const s of [1, -1]) g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.145, .62], [.2, .66], [.235, .6], [.215, .5], [.16, .43], [.115, .41]].map(([x, y]) => V(x * s, y, 0))), 28, .0115, 10)); trofG = { metal: mergeGeometries(g.map(q => q.index ? q : q)), base: mergeGeometries([new THREE.CylinderGeometry(.1, .112, .1, 40).translate(0, .08, 0), new THREE.CylinderGeometry(.122, .125, .03, 40).translate(0, .015, 0)]), placa: new THREE.CylinderGeometry(.107, .1115, .06, 24, 1, true, -.5, 1).translate(0, .08, 0) }; }
  const [c, r] = METAL[lugar], m = new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, side: THREE.DoubleSide, emissive: c, emissiveIntensity: .13 }), b = new THREE.MeshPhysicalMaterial({ color: 0x0d0e11, roughness: .25, clearcoat: 1 }), G = new THREE.Group(), k = alt / .7; for (const [g, q] of [[trofG.metal, m], [trofG.base, b], [trofG.placa, m]]) { const o = new THREE.Mesh(g, q); o.castShadow = true; G.add(o); } G.scale.setScalar(k); return { group: G, k, dispose() { m.dispose(); b.dispose(); } };
}
