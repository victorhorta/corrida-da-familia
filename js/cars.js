// Carros: cada carroceria é uma superfície contínua (loft) gerada a partir de curvas,
// com vidros, faróis, grade e frisos projetados por cima dela.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { SPECS, DOIDA } from './specs.js';
import { tempo, escape, pinturaDoida, enfeites, barreira } from './fogo.js';
import { makePiloto } from './piloto.js';
import { liga, reflete, metalica } from './reflexo.js';
let DET = 1; // densidade das malhas: 1 simples, 1.6 detalhada
const dn = n => Math.max(1, Math.round(n * DET));

// ---------- atlas de materiais: cores lisas + desenhos (faróis, lanternas, grades, vidros, placa, pneu) ----------
const SW = { // cor, rugosidade, metal, brilho próprio
  plastic:['#121315', .6, 0, 0],   rim:    ['#c3c8d0', .26, 1, 0],   rimDark:['#33363c', .32, .9, 0], chrome:['#e8ecf0', .07, 1, 0],
  lamp:   ['#f4f8ff', .1, .1, .9], tail:   ['#b00610', .15, 0, .5],  carbon: ['#1b1d20', .35, .3, 0], amber: ['#ff8a00', .2, 0, .3],
  white:  ['#f1f1ee', .2, 0, 0],   housing:['#4b5058', .15, .9, 0],  red:    ['#c8101c', .35, 0, 0],  yellow:['#ffcf1a', .25, 0, 0],
  rubber: ['#17171a', .9, 0, 0],   steel:  ['#8b9097', .38, 1, 0],   gap:    ['#050506', .8, 0, 0],   black: ['#0b0c0e', .12, 0, 0],
  purple: ['#6d22b4', .25, 0, 0],  magenta:['#d23f95', .25, .2, 0],  cyan:   ['#35b5de', .2, 0, 0],  azul:  ['#4fa9d6', .04, .55, .05],
  wood:   ['#8a5a30', .75, 0, 0],  cream:  ['#ead9a4', .5, 0, 0],   orange: ['#ff7a12', .25, 0, 0], casco: ['#4a2f1a', .9, 0, 0],
};
const SWN = Object.keys(SW), CELLS = ['glass', 'glassS', 'lampA', 'lampR', 'tailA', 'tailV', 'grille', 'plate', 'tyre', 'bed', 'bark'], AT = 1024, CS = 256;
const P = (c, s, r, m, e) => { c.c.fillStyle = s; c.m.fillStyle = `rgb(0,${r * 255 | 0},${m * 255 | 0})`; c.e.fillStyle = e || '#000'; };
const each = (c, f) => { f(c.c); f(c.m); f(c.e); };
const rect = (c, x, y, w, h) => each(c, q => q.fillRect(x, y, w, h));
const disc = (c, x, y, r) => each(c, q => { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); });
const DRAW = {
  glass(c) { P(c, '#1c262b', .03, .62); rect(c, 0, 0, 256, 256); const g = c.c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#26323a'); g.addColorStop(.55, '#141b20'); g.addColorStop(1, '#0a0e11'); c.c.fillStyle = g; c.c.fillRect(0, 0, 256, 256);
    c.c.fillStyle = 'rgba(4,5,6,.75)'; for (const x of [72, 184]) { c.c.beginPath(); c.c.roundRect(x - 25, 92, 50, 30, 10); c.c.roundRect(x - 36, 126, 72, 130, 16); c.c.fill(); } c.c.fillRect(116, 22, 24, 12); // bancos e retrovisor
    P(c, '#060708', .45, 0); rect(c, 0, 0, 256, 9); rect(c, 0, 242, 256, 14); rect(c, 0, 0, 7, 256); rect(c, 249, 0, 7, 256); },
  glassS(c) { P(c, '#1a2328', .03, .62); rect(c, 0, 0, 256, 256); const g = c.c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#26323a'); g.addColorStop(1, '#0b0f12'); c.c.fillStyle = g; c.c.fillRect(0, 0, 256, 256); c.c.fillStyle = 'rgba(4,5,6,.6)'; c.c.beginPath(); c.c.roundRect(120, 70, 70, 190, 20); c.c.fill(); P(c, '#060708', .4, 0); rect(c, 0, 0, 256, 12); rect(c, 0, 240, 256, 16); rect(c, 0, 0, 9, 256); rect(c, 247, 0, 9, 256); },
  lampA(c) { P(c, '#22262b', .12, .85); rect(c, 0, 0, 256, 256); const g = c.c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5c646d'); g.addColorStop(.5, '#1b1e22'); g.addColorStop(1, '#3a4047'); c.c.fillStyle = g; c.c.fillRect(0, 0, 256, 256);
    for (const x of [78, 176]) { P(c, '#aab2bb', .1, 1); disc(c, x, 138, 47); P(c, '#16191d', .1, .6); disc(c, x, 138, 39); P(c, '#d9e6f5', .03, .2, '#8d9aa8'); disc(c, x, 138, 27); P(c, '#ffffff', .03, 0, '#ffffff'); disc(c, x - 6, 130, 12); }
    P(c, '#ffffff', .1, 0, '#ffffff'); rect(c, 14, 30, 228, 20); P(c, '#ff9a20', .1, 0, '#5a2c00'); rect(c, 222, 62, 18, 130); P(c, '#08090a', .4, 0); rect(c, 0, 0, 256, 10); rect(c, 0, 246, 256, 10); rect(c, 0, 0, 7, 256); rect(c, 249, 0, 7, 256); },
  lampR(c) { P(c, '#dfe5ec', .08, 1); rect(c, 0, 0, 256, 256); P(c, '#8d969f', .12, 1); disc(c, 128, 128, 112); const g = c.c.createRadialGradient(128, 120, 8, 128, 128, 112); g.addColorStop(0, '#ffffff'); g.addColorStop(.3, '#cdd8e2'); g.addColorStop(.75, '#8c98a4'); g.addColorStop(1, '#525a63'); c.c.fillStyle = g; c.c.beginPath(); c.c.arc(128, 128, 108, 0, 7); c.c.fill();
    c.c.strokeStyle = 'rgba(255,255,255,.35)'; c.c.lineWidth = 3; for (let x = 32; x < 240; x += 13) { c.c.beginPath(); c.c.moveTo(x, 128 - Math.sqrt(Math.max(0, 11000 - (x - 128) ** 2))); c.c.lineTo(x, 128 + Math.sqrt(Math.max(0, 11000 - (x - 128) ** 2))); c.c.stroke(); }
    const e = c.e.createRadialGradient(128, 128, 4, 128, 128, 100); e.addColorStop(0, '#ffffff'); e.addColorStop(.35, '#8f9aa5'); e.addColorStop(1, '#15181b'); c.e.fillStyle = e; c.e.beginPath(); c.e.arc(128, 128, 104, 0, 7); c.e.fill(); },
  tailA(c) { P(c, '#4a0408', .08, .1, '#1c0002'); rect(c, 0, 0, 256, 256); for (let i = 0; i < 12; i++) { P(c, '#e01020', .1, 0, '#ff1420'); rect(c, 12 + i * 19.6, 50, 15, 62); } P(c, '#a10a14', .1, 0, '#700408'); rect(c, 12, 132, 150, 74); P(c, '#e8e8ea', .1, .2, '#222222'); rect(c, 170, 132, 34, 74); P(c, '#ff8a10', .1, 0, '#3a1a00'); rect(c, 210, 132, 34, 74); P(c, '#0a0607', .4, 0); rect(c, 0, 0, 256, 14); rect(c, 0, 242, 256, 14); },
  tailV(c) { P(c, '#4a0408', .08, .1, '#1c0002'); rect(c, 0, 0, 256, 256); P(c, '#d60f1c', .1, 0, '#ff1420'); rect(c, 26, 16, 204, 78); P(c, '#ff8a10', .1, 0, '#3a1a00'); rect(c, 26, 102, 204, 42); P(c, '#eceef0', .1, .2, '#262626'); rect(c, 26, 152, 204, 36); P(c, '#a30a14', .1, 0, '#5c0408'); rect(c, 26, 196, 204, 46); c.c.strokeStyle = 'rgba(0,0,0,.28)'; c.c.lineWidth = 2; for (let x = 40; x < 230; x += 12) { c.c.beginPath(); c.c.moveTo(x, 16); c.c.lineTo(x, 242); c.c.stroke(); } P(c, '#0a0607', .4, 0); rect(c, 0, 0, 14, 256); rect(c, 242, 0, 14, 256); },
  grille(c) { P(c, '#050607', .7, 0); rect(c, 0, 0, 256, 256); for (const q of [c.c, c.m]) { q.strokeStyle = q === c.c ? '#4a4f56' : 'rgb(0,70,190)'; q.lineWidth = 3; for (let y = -1; y < 12; y++) for (let x = -1; x < 12; x++) { const X = x * 24 + (y & 1) * 12, Y = y * 24; q.beginPath(); for (let k = 0; k < 7; k++) q.lineTo(X + Math.sin(k * Math.PI / 3) * 13, Y + Math.cos(k * Math.PI / 3) * 15); q.stroke(); } } },
  plate(c) { P(c, '#f3f3f0', .4, 0); rect(c, 0, 0, 256, 256); P(c, '#1746a2', .4, 0); rect(c, 0, 0, 256, 62); c.c.fillStyle = '#fff'; c.c.textAlign = 'center'; c.c.font = '700 44px Arial'; c.c.fillText('CORRIDA', 128, 47); c.c.fillStyle = '#121316'; c.c.save(); c.c.translate(128, 226); c.c.scale(.5, 1.7); c.c.font = '900 96px Arial Narrow,Arial'; c.c.fillText('VRU 1M27', 0, 0); c.c.restore(); c.c.strokeStyle = '#121316'; c.c.lineWidth = 7; c.c.strokeRect(3, 3, 250, 250); },
  tyre(c) { P(c, '#19191b', .93, 0); rect(c, 0, 0, 256, 256); P(c, '#242427', .8, 0); for (const y of [20, 232]) rect(c, 0, y - 2, 256, 4); c.c.fillStyle = '#b9bbbd'; c.c.textAlign = 'center'; for (const y of [0, 1]) for (const x of [64, 192]) { c.c.save(); c.c.translate(x, y ? 222 : 34); c.c.scale(-.9, y ? 1 : -1); c.c.font = 'italic 900 15px Arial'; c.c.fillText('VRUUUM', 0, 5); c.c.restore(); }
    c.c.fillStyle = '#0a0a0b'; for (const y of [98, 126, 154]) c.c.fillRect(0, y, 256, 5); for (let x = 0; x < 256; x += 8) { c.c.fillRect(x, 70, 3, 28); c.c.fillRect(x + 4, 158, 3, 28); } },
  bark(c) { P(c, '#6b4526', .9, 0); rect(c, 0, 0, 256, 256); const x = c.c; for (let i = 0; i < 90; i++) { const a = (i * 97.3) % 256, b = (i * 61.7) % 256, h = 50 + i * 37 % 90; x.strokeStyle = ['rgba(35,20,9,.75)', 'rgba(150,104,62,.55)', 'rgba(60,37,19,.7)'][i % 3]; x.lineWidth = 2 + i % 4; for (const o of [0, -256]) { x.beginPath(); x.moveTo(a, b + o); x.bezierCurveTo(a + 9, b + h * .3 + o, a - 9, b + h * .6 + o, a + 3, b + h + o); x.stroke(); } } for (const [a, b] of [[70, 90], [190, 180]]) for (let r = 15; r > 2; r -= 5) { x.strokeStyle = 'rgba(30,17,8,.8)'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(a, b, r * .8, r * 1.3, 0, 0, 7); x.stroke(); } },
  bed(c) { P(c, '#1a1b1e', .75, 0); rect(c, 0, 0, 256, 256); for (let x = 6; x < 256; x += 25) { c.c.fillStyle = '#2c2e32'; c.c.fillRect(x, 0, 11, 256); c.c.fillStyle = '#0c0d0e'; c.c.fillRect(x + 11, 0, 4, 256); } },
};
function letreiro(c) { // número 7 e nome, na paleta roxo, rosa e azul
  P(c, '#101114', .2, 0); rect(c, 0, 768, 150, 128); P(c, '#f5f5f2', .25, 0); rect(c, 150, 768, 874, 128); const x = c.c; x.save(); x.textBaseline = 'middle'; x.lineJoin = 'round'; x.transform(1, 0, -.16, 1, 133, 0);
  x.font = '900 128px Saira,Arial'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText('7', 76, 838); x.textAlign = 'left'; x.font = '900 112px Saira,Arial'; const t = (s, a, w, k) => { x.lineWidth = 12; x.strokeStyle = '#14151a'; x.strokeText(s, a, 837, w); x.fillStyle = k; x.fillText(s, a, 837, w); }; t('GT', 190, 170, '#8a35d6'); x.fillStyle = '#d23f95'; x.fillRect(374, 828, 44, 20); x.fillStyle = '#14151a'; x.fillText('FAGULHA', 430, 837, 540); x.restore(); }
let swMat;
export function detailMaterial() {
  if (swMat) return swMat;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = AT; return c.getContext('2d'); }, c = { c: mk(), m: mk(), e: mk() };
  each(c, q => { q.fillStyle = '#000'; q.fillRect(0, 0, AT, AT); });
  CELLS.forEach((k, i) => { each(c, q => { q.save(); q.translate(i % 4 * CS, (i >> 2) * CS); q.beginPath(); q.rect(0, 0, CS, CS); q.clip(); }); DRAW[k](c); each(c, q => q.restore()); });
  SWN.forEach((k, i) => { const [h, r, m, e] = SW[k], n = parseInt(h.slice(1), 16); P(c, h, r, m, `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => v * e | 0)})`); rect(c, i % 16 * 64, 960 - (i >> 4) * 64, 64, 64); });
  letreiro(c);
  const tx = (q, srgb) => { const t = new THREE.CanvasTexture(q.canvas); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }, mr = tx(c.m);
  swMat = new THREE.MeshStandardMaterial({ map: tx(c.c, 1), roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, emissiveMap: tx(c.e, 1), emissive: 0xffffff, emissiveIntensity: 1.3, side: THREE.DoubleSide });
  return swMat;
}
// posição no atlas; x,y de 0 a 1 dentro do desenho (y para cima)
const REG = { numero: [0, 768, 150, 126], nome: [150, 768, 874, 126] }; // faixa do atlas com o letreiro do GT
const cellUV = (name, x, y) => { const R = REG[name]; if (R) return [(R[0] + 2 + x * (R[2] - 4)) / AT, 1 - (R[1] + 2 + (1 - y) * (R[3] - 4)) / AT]; const i = CELLS.indexOf(name), p = .012; x = p + x * (1 - 2 * p); y = p + y * (1 - 2 * p); return [(i % 4 + x) / 4, 1 - ((i >> 2) + 1 - y) / 4]; };
function sw(g, name, fn) { // pinta a geometria: cor lisa, ou desenho com fn(i) -> [x,y]
  const n = g.attributes.position.count, uv = new Float32Array(n * 2), s = SWN.indexOf(name);
  for (let i = 0; i < n; i++) { const [u, v] = s >= 0 ? [(s % 16 + .5) / 16, 1 - (992 - (s >> 4) * 64) / AT] : cellUV(name, ...(fn ? fn(i) : [.5, .5])); uv[i * 2] = u; uv[i * 2 + 1] = v; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const clean = g => {
  if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
};

// ---------- curvas ----------
// interpolação cúbica monotônica: [[z,valor],...]
function curve(p) {
  const n = p.length, h = [], dl = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = p[i + 1][0] - p[i][0]; dl[i] = (p[i + 1][1] - p[i][1]) / h[i]; }
  m[0] = dl[0]; m[n - 1] = dl[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = dl[i - 1] * dl[i] <= 0 ? 0 : 2 * dl[i - 1] * dl[i] / (dl[i - 1] + dl[i]);
  return z => {
    if (z <= p[0][0]) return p[0][1];
    if (z >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (z > p[i + 1][0]) i++;
    const t = (z - p[i][0]) / h[i], a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h[i] * m[i] + (3 * a - 2 * b) * p[i + 1][1] + (b - a) * h[i] * m[i + 1];
  };
}

// superfície: bot(z), sh(z) ombro, top(z), half(z,y) até o ombro, n = quão "quadrado" é o topo
function shell({ z0, z1, bot, sh, top, half, n = 2.4, extra = [] }) {
  const hw = (z, y) => {
    if (z < z0 || z > z1) return -1;
    const s = sh(z), t = top(z);
    if (y > t || y < bot(z)) return -1;
    if (y <= s) return half(z, y);
    return half(z, s) * Math.pow(Math.max(0, 1 - Math.pow((y - s) / (t - s), n)), 1 / n);
  };
  const geometry = (NZ = 60, NS = 9, NT = 9) => { NZ = dn(NZ); NS = dn(NS); NT = dn(NT);
    const zs = extra.filter(z => z > z0 && z < z1);
    for (let i = 0; i <= NZ; i++) { const u = i / NZ, e = u - Math.sin(u * Math.PI * 2) / (Math.PI * 2) * .65; zs.push(z0 + (z1 - z0) * e); }
    zs.sort((a, b) => a - b);
    const pos = [], idx = [], M = NS + NT, row = 2 * M + 1;
    const sec = z => {
      const b = bot(z), s = sh(z), t = top(z), P = [];
      for (let j = 0; j < NS; j++) { const y = b + (s - b) * j / (NS - 1); P.push([half(z, y), y]); }
      const w = P[NS - 1][0];
      for (let j = 1; j <= NT + 1; j++) { const a = j / (NT + 1) * Math.PI / 2; P.push([w * Math.pow(Math.max(0, Math.cos(a)), 2 / n), s + (t - s) * Math.pow(Math.sin(a), 2 / n)]); }
      P[P.length - 1][0] = 0; return P;
    };
    for (const z of zs) {
      const P = sec(z);
      for (let j = 0; j < M; j++) pos.push(P[j][0], P[j][1], z);
      pos.push(0, P[M][1], z);
      for (let j = M - 1; j >= 0; j--) pos.push(-P[j][0], P[j][1], z);
    }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < row - 1; j++) {
      const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    for (const [i, f] of [[0, 1], [zs.length - 1, 0]]) { // tampas
      const o = pos.length / 3; let cy = 0;
      for (let j = 0; j < row; j++) { const k = (i * row + j) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); cy += pos[k + 1]; }
      pos.push(0, cy / row, zs[i]);
      for (let j = 0; j < row; j++) { const a = o + j, b = o + (j + 1) % row; f ? idx.push(o + row, b, a) : idx.push(o + row, a, b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return sw(g, 'plastic');
  };
  return { hw, geometry, z0, z1 };
}

// ---------- projeção de detalhes ----------
// quad = 4 cantos (ab, cb, cd, ad); round 0 = retângulo, 1 = elipse
function patch(shells, axis, dir, quad, { nu = 8, nv = 5, off = .008, round = 0, mirror = true, mat = 'plastic', max = 9, lados } = {}) {
  nu = dn(nu); nv = dn(nv);
  const hit = (a, b) => {
    const inside = t => shells.some(s => {
      const [x, y, z] = axis === 'z' ? [a, b, t] : axis === 'x' ? [t, b, a] : [a, t, b];
      return s.hw(z, y) >= Math.abs(x);
    });
    let hi = axis === 'z' ? 3 : axis === 'x' ? 1.4 : 2.4, t = hi * dir, st = -.04 * dir;
    for (let k = 0; k < 150; k++, t += st) if (inside(t)) {
      let p = t - st, q = t;
      for (let i = 0; i < 10; i++) { const m = (p + q) / 2; inside(m) ? q = m : p = m; }
      return q;
    }
    return null;
  };
  const out = [];
  for (const sgn of lados || (mirror ? [1, -1] : [1])) {
    const pos = [], idx = [], ok = []; let ref = null;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      let u = i / nu * 2 - 1, v = j / nv * 2 - 1;
      const uu = u * Math.sqrt(1 - v * v / 2), vv = v * Math.sqrt(1 - u * u / 2);
      u = (u + (uu - u) * round + 1) / 2; v = (v + (vv - v) * round + 1) / 2;
      const q = k => (quad[0][k] * (1 - u) + quad[1][k] * u) * (1 - v) + (quad[3][k] * (1 - u) + quad[2][k] * u) * v;
      let a = q(0), b = q(1), t = axis === 'x' ? hit(a, b) : hit(a, b);
      ok.push(t !== null); t = (t ?? 0) + off * dir;
      if (axis === 'x') pos.push(t * sgn, b, a);
      else if (axis === 'z') pos.push(a * sgn, b + off * .6, t);
      else pos.push(a * sgn, t, b);
    }
    const W = nu + 1, d = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * W + i, b = a + 1, c = a + W, e = c + 1;
      if (ok[a] && ok[b] && ok[c] && ok[e] && d(a, e) < max && d(b, c) < max) idx.push(a, b, c, b, e, c);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // garante normais para fora
    const nn = g.attributes.normal, want = axis === 'x' ? dir * sgn : dir, c = axis === 'x' ? 'getX' : axis === 'z' ? 'getZ' : 'getY';
    let s = 0; for (let i = 0; i < nn.count; i++) s += nn[c](i);
    if (s * want < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); }
    const row = nu + 1; out.push(sw(g, mat, i => [axis === 'z' && dir < 0 ? 1 - (i % row) / nu : (i % row) / nu, Math.floor(i / row) / nv]));
  }
  return out;
}
const box = (w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return clean(sw(g, mat));
};
const cyl = (r1, r2, h, x, y, z, mat, ax = 'y', seg = 14) => {
  const g = new THREE.CylinderGeometry(r1, r2, h, dn(seg)); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z); return clean(sw(g, mat));
};
// casco por anéis [z, centro y, meia altura, meia largura, quadratura]
const casca = (R, mat, seg = 28) => { const pos = [], idx = [], N = dn(seg), K = dn(6), L = [], at = i => R[Math.max(0, Math.min(R.length - 1, i))]; for (let j = 0; j < R.length - 1; j++) for (let k = 0; k < K || (j === R.length - 2 && k === K); k++) { const t = k / K; L.push([0, 1, 2, 3, 4].map(q => { const g = i => at(i)[q] ?? 2.3, a = g(j - 1), b = g(j), c = g(j + 1), d = g(j + 2), m = (c - a) / 2, n = (d - b) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c + (t3 - t2) * n; })); }
  for (const [z, y, ry, rx, n] of L) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = 2 / n; pos.push(Math.sign(s) * Math.abs(s) ** e * Math.max(.004, rx), y + Math.sign(c) * Math.abs(c) ** e * Math.max(.004, ry), z); }
  for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return clean(sw(g, mat)); };
const pair = f => [f(1), f(-1)];
function bar(a, b, r, mat) { // tubo entre dois pontos
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), dn(7));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return clean(sw(g, mat));
}

// ---------- rodas ----------
const lathe = (pts, seg = dn(36)) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.rotateZ(-Math.PI / 2); return g; };
function wheel(R, W, style) {
  const L = [], r = R * (style.rim || .7), h = W / 2, sd = [[r, h * .8, 0], [r * 1.03, h * .96, .03], [(r + R) / 2, h * 1.03, .14], [R * .95, h * .97, .22], [R * .99, h * .84, .27], [R, h * .55, .36]];
  const pr = [...sd.map(p => [p[0], -p[1], p[2]]), [R, 0, .5], ...sd.reverse().map(p => [p[0], p[1], 1 - p[2]])], TS = dn(40), t = lathe(pr, TS);
  L.push(clean(sw(t, 'tyre', i => [Math.floor(i / pr.length) / TS, pr[i % pr.length][2]])));
  if (style.lugs) for (let i = 0; i < 22; i++) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(h * .92, .07, R * .15); g.rotateY(s * .35); g.translate(s * h * .5, R * 1.01, 0); g.rotateX((i + (s > 0 ? .5 : 0)) / 22 * Math.PI * 2); L.push(clean(sw(g, 'rubber'))); }
  const m = style.mat || 'rim';
  const lip = lathe([[r * .9, -h * .5], [r * .92, h * .45], [r * .94, h * .84], [r * .965, h * .93], [r * 1.0, h * .94], [r * 1.015, h * .8]]); L.push(clean(sw(lip, m)));
  L.push(cyl(r * .7, r * .7, .025, h * .22, 0, 0, 'steel', 'x', 28), cyl(r * .34, r * .34, .05, h * .26, 0, 0, 'housing', 'x', 16), cyl(r * .93, r * .93, .02, -h * .2, 0, 0, 'plastic', 'x', 28));
  if (style.faixa) for (const k of [1, -1]) L.push(clean(sw(lathe([[r * 1.1, k * h * 1.0], [(r * 1.1 + R * .93) / 2, k * h * 1.06], [R * .93, k * h * 1.01]]), 'white')));
  const N = style.spokes || 5;
  if (style.disc) {
    const d = lathe([[0, h * .98], [r * .3, h * .95], [r * .42, h * .8], [r * .7, h * .62], [r * .96, h * .8]]); L.push(clean(sw(d, m)));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; L.push(cyl(r * .09, r * .09, .02, h * .68, Math.sin(a) * r * .74, Math.cos(a) * r * .74, 'plastic', 'x', 8)); }
  } else for (let i = 0; i < N; i++) for (const s of style.twin ? [-1, 1] : [0]) {
    const g = new THREE.BoxGeometry(.05, r * .84, r * (style.twin ? .13 : N > 6 ? .17 : .3), 2, 5, 2), p = g.attributes.position; // raio afunilado, com nervura e concavidade
    for (let k = 0; k < p.count; k++) { const u = p.getY(k) / (r * .84) + .5, z = p.getZ(k); p.setX(k, p.getX(k) + (p.getX(k) > .01 ? .016 * (1 - Math.abs(z) / (r * .16)) : 0) - h * .3 * Math.max(0, 1 - u) ** 1.6); p.setZ(k, z * (1.1 - .55 * Math.sin(u * 2.6))); }
    g.translate(h * .8, r * .51, 0); g.rotateX(i / N * Math.PI * 2 + s * .19); g.computeVertexNormals(); L.push(clean(sw(g, m)));
  }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .3; L.push(cyl(r * .035, r * .035, .03, h * .66, Math.sin(a) * r * .13, Math.cos(a) * r * .13, 'steel', 'x', 6)); }
  L.push(cyl(r * .085, r * .1, .05, h * .68, 0, 0, style.disc ? m : 'black', 'x', 14), cyl(r * .2, r * .22, .05, h * .52, 0, 0, m, 'x', 16));
  return mergeGeometries(L.map(clean));
}

// ---------- carro de rua genérico ----------
function roadCar(c) {
  const P = [], D = [], zf = c.zf, zr = c.zr, Ra = c.Ra, yw = c.R;
  const plan = curve(c.plan), base = curve(c.bot);
  const arch = z => { let y = 0; for (const w of [zf, zr]) { const d = Ra * Ra - (z - w) ** 2; if (d >= 0) y = Math.max(y, yw + Math.sqrt(d)); } return y; };
  const sh = curve(c.sh), top = curve(c.top), fl = c.flare ?? .04, tb = c.tuck ?? .07;
  const half = (z, y) => {
    const b = base(z), s = sh(z), u = Math.min(1, Math.max(0, (y - b) / (s - b)));
    let x = plan(z) * (1 - tb * (1 - u) ** 2.5 - .05 * u ** 3);
    if (c.crease) { const q = (y - c.crease(z)) / .035; x += .012 * Math.exp(-q * q) - .008 * Math.exp(-((q + 2.6) ** 2)); }
    for (const w of [zf, zr]) { const d = Math.hypot(z - w, y - yw) - Ra; x += fl * Math.exp(-Math.max(0, d) / .09) * (d > -.1 ? 1 : 0); }
    return x;
  };
  const extra = []; for (const w of [zf, zr]) for (const k of [-1, -.9995, -.97, -.9, -.78, -.6, -.4, -.2, 0, .2, .4, .6, .78, .9, .97, .9995, 1]) extra.push(w + Ra * k);
  const body = shell({ z0: c.z0, z1: c.z1, bot: z => Math.max(base(z), arch(z)), sh, top, half, n: c.n || 2.6, extra });
  // versão sem recorte de paralama, para apoiar os detalhes
  const solid = shell({ z0: c.z0, z1: c.z1, bot: base, sh, top, half, n: c.n || 2.6 });
  P.push(body.geometry(c.NZ || 46));
  const S = [solid];
  let cab;
  if (c.cab) {
    const k = c.cab, ct = curve(k.top), cp = curve(k.plan || [[k.z0, 1], [k.z1, 1]]);
    cab = shell({ z0: k.z0, z1: k.z1, bot: () => k.y0, sh: z => k.y0 + .01, top: z => Math.max(k.y0 + .03, ct(z)), n: k.n || 5,
      half: (z, y) => 0 });
    // a largura afunila com a altura absoluta
    const nn = k.n || 5, wy = (z, y) => (k.wb + (k.wr - k.wb) * Math.pow(Math.max(0, Math.min(1, (y - k.y0) / (k.y1 - k.y0))), k.bow || 1.35)) * cp(z);
    cab.hw = (z, y) => { if (z < k.z0 || z > k.z1) return -1; const t = Math.max(k.y0 + .03, ct(z)); if (y > t || y < k.y0 - .1) return -1;
      return wy(z, y) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (y - k.y0) / (t - k.y0)), nn)), 1 / nn); };
    const NZ = dn(44), NT = dn(16), pos = [], idx = [], row = 2 * NT + 1;
    for (let i = 0; i <= NZ; i++) {
      const u = i / NZ, z = k.z0 + (k.z1 - k.z0) * (u - Math.sin(u * Math.PI * 2) / (Math.PI * 2) * .5), t = Math.max(k.y0 + .03, ct(z)), L = [];
      for (let j = 0; j <= NT; j++) { const a = j / NT * Math.PI / 2, y = k.y0 + (t - k.y0) * Math.pow(Math.sin(a), 2 / nn); L.push([wy(z, y) * Math.pow(Math.max(0, Math.cos(a)), 2 / nn), y]); }
      L[NT][0] = 0;
      for (let j = 0; j <= NT; j++) pos.push(L[j][0], L[j][1], z);
      for (let j = NT - 1; j >= 0; j--) pos.push(-L[j][0], L[j][1], z);
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < row - 1; j++) { const a = i * row + j; idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
    for (const [i, f] of [[0, 1], [NZ, 0]]) { const o = pos.length / 3; for (let j = 0; j < row; j++) { const q = (i * row + j) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); } pos.push(0, k.y0, pos[i * row * 3 + 2]); for (let j = 0; j < row - 1; j++) f ? idx.push(o + row, o + j + 1, o + j) : idx.push(o + row, o + j, o + j + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    P.push(sw(g, 'plastic')); S.push(cab);
  }
  const A = {
    side: (q, o) => D.push(...patch(S, 'x', 1, q, o)),
    front: (q, o) => D.push(...patch(S, 'z', 1, q, o)),
    rear: (q, o) => D.push(...patch(S, 'z', -1, q, o)),
    up: (q, o) => D.push(...patch(S, 'y', 1, q, o)),
    line: (z0, y0, z1, y1, w = .007) => D.push(...patch([solid], 'x', 1, Math.abs(z1 - z0) > Math.abs(y1 - y0) ? [[z0, y0 - w], [z1, y1 - w], [z1, y1 + w], [z0, y0 + w]] : [[z0 - w, y0], [z0 + w, y0], [z1 + w, y1], [z1 - w, y1]], { nu: Math.abs(z1 - z0) > Math.abs(y1 - y0) ? 14 : 1, nv: Math.abs(z1 - z0) > Math.abs(y1 - y0) ? 1 : 8, off: .004 })),
    D, P, S, solid,
  };
  // assoalho, caixas de roda e soleiras
  const W = plan(0);
  { const s = new THREE.Shape(), N = 16, a = c.z0 + .1, b = c.z1 - .1; for (let i = 0; i <= N; i++) { const z = a + (b - a) * i / N; s.lineTo(plan(z) * .93, z); } for (let i = N; i >= 0; i--) { const z = a + (b - a) * i / N; s.lineTo(-plan(z) * .93, z); }
    const g = new THREE.ExtrudeGeometry(s, { depth: .13, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, c.floor + .15, 0); D.push(clean(sw(g, 'plastic'))); }
  if (!c.open) for (const w of [zf, zr]) for (const s of [1, -1]) { const g = new THREE.CylinderGeometry(Ra * .985, Ra * .985, .64, 26, 1, true); g.rotateZ(Math.PI / 2); g.translate(s * (plan(w) * .965 + fl * .5 - .33), yw, w); D.push(clean(sw(g, 'gap'))); D.push(cyl(Ra * .97, Ra * .97, .02, s * (W - .62), yw, w, 'gap', 'x', 22)); }
  A.cut = (pts, w = .006) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w, nz = (b[0] - a[0]) / l * w; A.up([[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]], { nu: 8, nv: 1, off: .004, mat: 'gap' }); } }; // vinco de chapa no capô/tampa
  A.wipers = (y, w, t = .5) => { for (const x of [-w * .78, w * .08]) { const Q = []; A.front([[x, y], [x + w * t, y + .045], [x + w * t, y + .062], [x, y + .022]], { mirror: false, mat: 'plastic', nu: 6, nv: 1, off: .026 }); } };
  c.detail(A);
  return { paint: P, detail: D };
}
const q4 = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const dome = (R, h, mat = 'lampR') => { const g = new THREE.CircleGeometry(R, 20); const q = new THREE.SphereGeometry(1, dn(20), dn(6), 0, Math.PI * 2, 0, Math.PI / 2); q.rotateX(Math.PI / 2); q.scale(R, R, h); const p = q.attributes.position; return clean(sw(q, mat, i => [.5 + p.getX(i) / R * .46, .5 + p.getY(i) / R * .46])); };
const mirrors = (A, x, y, z, s = 1) => pair(k => { const g = new THREE.SphereGeometry(1, dn(12), dn(8)); g.scale(.13 * s, .075 * s, .07 * s); g.translate(k * (x + .1 * s), y, z); A.P.push(clean(sw(g, 'plastic'))); A.D.push(box(.2 * s, .02, .04, k * (x - .02), y - .04, z + .01, 'plastic'), box(.2 * s, .1 * s, .01, k * (x + .1 * s), y, z - .07 * s, 'glass')); });
const plates = (A, yf, yr, zf, zr) => { if (yf) A.front(q4(-.2, .2, yf - .06, yf + .06), { mirror: false, mat: 'plate', off: .02, nu: 4, nv: 2 }); A.rear(q4(-.2, .2, yr - .06, yr + .06), { mirror: false, mat: 'plate', off: .02, nu: 4, nv: 2 }); };

const esfera = (x, y, z, a, b, c, m, seg = 16) => { const g = new THREE.SphereGeometry(1, dn(seg), dn(seg * .7)); g.scale(a, b, c); g.translate(x, y, z); return clean(sw(g, m)); };
const casquear = (g, n) => { const p = g.attributes.position, N = p.count; return sw(g, 'bark', i => [(i % n) / (n - 1), Math.floor(i / n) / Math.max(1, N / n - 1)]); };
function galho(pts, r0, r1, seg = 10) { // tronco curvo que afina; casca de árvore
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), T = dn(9), R = dn(seg), g = new THREE.TubeGeometry(cv, T, 1, R), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i <= T; i++) { cv.getPointAt(i / T, c); const r = r0 + (r1 - r0) * i / T; for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r * (1 + .1 * Math.sin(j * 2.4 + i * .7))).add(c); p.setXYZ(k, v.x, v.y, v.z); } } p.needsUpdate = true; g.computeVertexNormals(); return clean(casquear(g, R + 1)); }
const cone = (x, y, z, r, h, mat, dir = 1, esp = 1) => { const g = new THREE.ConeGeometry(r, h, dn(7)); if (dir < 0) g.rotateX(Math.PI); g.scale(esp, 1, 1); g.translate(x, y + dir * h / 2, z); return clean(sw(g, mat)); };
function chassiAlto(D) { // monster trucks
      // chassi tubular, eixos, diferenciais, molas
      for (const s of [1, -1]) { D.push(bar([s * .42, 1.12, 2.1], [s * .42, 1.12, -2.1], .06, 'red'), bar([s * .42, .8, .5], [s * .42, .8, -.5], .045, 'red'), bar([s * .42, 1.12, 1.1], [s * .42, .8, .5], .045, 'red'), bar([s * .42, 1.12, -1.1], [s * .42, .8, -.5], .045, 'red'));
        for (const z of [1.55, -1.5]) { D.push(bar([s * .55, .78, z], [s * .3, .9, 0], .04, 'steel')); for (const k of [-.14, .14]) { D.push(bar([s * .62, .84, z + k], [s * .5, 1.5, z + k * 1.6], .03, 'chrome')); for (let i = 0; i < 7; i++) { const t = new THREE.TorusGeometry(.065, .014, 5, 12); t.rotateX(Math.PI / 2); const f = .2 + i * .1; t.translate(s * (.62 - .12 * f), .84 + .66 * f, z + k * (1 + .6 * f)); D.push(clean(sw(t, 'yellow'))); } } }
      }
      for (const z of [1.55, -1.5]) { const d = new THREE.SphereGeometry(.2, 14, 10); d.translate(0, .78, z); D.push(cyl(.075, .075, 1.9, 0, .78, z, 'steel', 'x'), clean(sw(d, 'steel'))); }
      D.push(bar([0, .8, 1.5], [0, .8, -1.5], .045, 'steel'), box(1.7, .16, .12, 0, 1.3, 2.34, 'chrome'), box(1.7, .16, .12, 0, 1.3, -2.34, 'chrome'));
}

// ---------- modelos ----------
const SPEC = {
  falcao: () => roadCar({
    z0: -2.22, z1: 2.25, zf: 1.36, zr: -1.28, R: .345, Ra: .385, floor: .12, flare: .05, tuck: .09, n: 2.3,
    plan: [[-2.22, .8], [-2.1, .92], [-1.7, .97], [-1.28, .985], [-.5, .95], [.3, .93], [1.0, .95], [1.5, .95], [1.95, .84], [2.15, .68], [2.25, .48]],
    bot: [[-2.22, .34], [-2, .2], [-1, .15], [1.5, .13], [2.25, .16]],
    sh: [[-2.22, .7], [-1.9, .78], [-1.3, .78], [-.4, .66], [.4, .62], [1.0, .69], [1.5, .69], [1.95, .5], [2.25, .3]],
    top: [[-2.22, .86], [-2, .93], [-1.3, .95], [-.4, .86], [.4, .81], [1.1, .82], [1.6, .76], [2.0, .58], [2.25, .36]],
    crease: z => .56 + (z < 0 ? -z * .03 : 0),
    cab: { z0: -1.75, z1: 1.12, y0: .72, y1: 1.16, wb: .8, wr: .54, n: 4, top: [[-1.75, .82], [-1.1, 1.0], [-.5, 1.13], [-.1, 1.165], [.25, 1.12], [1.12, .72]], plan: [[-1.75, .72], [-.6, .95], [.1, 1], [1.12, .9]] },
    detail: A => {
      A.front([[-.68, .8], [.68, .8], [.47, 1.09], [-.47, 1.09]], { mirror: false, mat: 'glass', nu: 12, nv: 8 });
      A.side([[.86, .83], [-.62, .86], [-.5, 1.06], [.22, 1.08]], { mat: 'glassS', nu: 12, nv: 6 });
      A.up([[-.34, -1.5], [.34, -1.5], [.4, -.62], [-.4, -.62]], { mirror: false, mat: 'glass', nu: 6, nv: 10 });
      for (let i = 0; i < 4; i++) A.up(q4(-.36, .36, -1.46 + i * .2, -1.42 + i * .2), { mirror: false, mat: 'plastic', off: .025, nu: 6, nv: 1 });
      A.front([[.4, .455], [.76, .5], [.86, .6], [.5, .535]], { mat: 'lampA', nu: 10, nv: 5, round: .18, off: .012 });
      A.front([[.3, .2], [.62, .2], [.6, .34], [.34, .31]], { mat: 'grille', nu: 7, nv: 4, round: .25 });
      A.cut([[.62, 1.02], [.66, 1.5], [.5, 1.86], [0, 1.95]]); A.wipers(.79, .62);
      A.up([[.2, 1.35], [.46, 1.35], [.4, 1.62], [.24, 1.62]], { mat: 'grille', nu: 5, nv: 4, round: .3 });
      A.front(q4(-.26, .26, .19, .28), { mat: 'grille', mirror: false, nu: 6, nv: 3 });
      A.side([[-.5, .4], [-.84, .42], [-.86, .7], [-.68, .68]], { mat: 'plastic', nu: 5, nv: 6 });
      A.line(.72, .22, .8, .72); A.line(-.44, .24, -.5, .78);
      A.rear([[.3, .72], [.84, .7], [.84, .79], [.3, .81]], { mat: 'tailA', nu: 8, nv: 2, off: .014, round: .2 });
      A.rear(q4(-.8, .8, .44, .66), { mirror: false, mat: 'grille', nu: 12, nv: 3 });
      A.rear(q4(-.7, .7, .24, .4), { mirror: false, mat: 'carbon', nu: 10, nv: 3 });
      pair(s => { A.D.push(cyl(.06, .06, .16, s * .2, .36, -2.22, 'chrome', 'z'), cyl(.045, .045, .17, s * .2, .36, -2.222, 'plastic', 'z')); for (const x of [.2, .42, .62]) A.D.push(box(.015, .14, .3, s * x, .22, -2.1, 'carbon')); });
      // aerofólio
      const g = new THREE.BoxGeometry(1.74, .035, .3, 12, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.pow(Math.abs(p.getX(i)) / .87, 4) * .1); g.rotateX(.12); g.translate(0, 1.16, -1.98); g.computeVertexNormals(); A.P.push(clean(sw(g, 'plastic')));
      pair(s => A.D.push(box(.03, .26, .16, s * .5, 1.02, -1.96, 'carbon')));
      A.D.push(box(1.5, .025, .2, 0, .15, 2.1, 'carbon')); pair(s => A.D.push(box(.05, .06, 1.9, s * .9, .17, .04, 'carbon')));
      mirrors(A, .78, .92, .56, .85); plates(A, 0, .55);
    } }),
  pimenta: () => roadCar({
    z0: -1.9, z1: 1.95, zf: 1.22, zr: -1.22, R: .32, Ra: .375, floor: .16, flare: .03, n: 2.8,
    plan: [[-1.9, .68], [-1.78, .8], [-1.4, .855], [0, .86], [1.2, .85], [1.6, .8], [1.85, .68], [1.95, .52]],
    bot: [[-1.9, .32], [-1.6, .22], [1.6, .2], [1.95, .26]],
    sh: [[-1.9, .8], [-1.6, .9], [-.8, .88], [.6, .82], [1.3, .76], [1.75, .64], [1.95, .52]],
    top: [[-1.9, .95], [-1.6, 1.02], [-.5, 1.0], [.7, .98], [1.3, .9], [1.75, .77], [1.95, .6]],
    crease: z => .66 - z * .03,
    cab: { z0: -1.86, z1: 1.15, y0: .9, y1: 1.47, wb: .8, wr: .6, n: 5, top: [[-1.86, .96], [-1.72, 1.22], [-1.5, 1.4], [-.7, 1.475], [0, 1.47], [.28, 1.42], [1.15, .9]], plan: [[-1.86, .86], [-1.2, .98], [0, 1], [1.15, .93]] },
    detail: A => {
      A.front([[-.69, .98], [.69, .98], [.53, 1.38], [-.53, 1.38]], { mirror: false, mat: 'glass', nu: 12, nv: 8 });
      A.rear([[-.58, 1.08], [.58, 1.08], [.48, 1.33], [-.48, 1.33]], { mirror: false, mat: 'glass', nu: 10, nv: 6 });
      A.side([[.86, 1.0], [-.14, 1.0], [-.14, 1.38], [.34, 1.36]], { mat: 'glassS', nu: 8, nv: 6 });
      A.side([[-.2, 1.0], [-1.02, 1.02], [-.96, 1.37], [-.2, 1.38]], { mat: 'glassS', nu: 8, nv: 6 });
      A.side([[-1.1, 1.06], [-1.46, 1.12], [-1.38, 1.3], [-1.06, 1.34]], { mat: 'glassS', nu: 4, nv: 4, round: .2 });
      A.front([[.45, .61], [.73, .63], [.8, .79], [.5, .73]], { mat: 'lampA', nu: 9, nv: 6, round: .2, off: .012 });
      A.cut([[.66, 1.0], [.64, 1.45], [.5, 1.72], [0, 1.8]]); A.wipers(.975, .6);
      A.front([[-.42, .6], [.42, .6], [.44, .69], [-.44, .69]], { mirror: false, mat: 'grille', nu: 8, nv: 3 });
      A.front(q4(-.44, .44, .69, .705), { mirror: false, mat: 'chrome', nu: 8, nv: 1, off: .012 });
      A.front([[-.5, .3], [.5, .3], [.53, .46], [-.53, .46]], { mirror: false, mat: 'grille', nu: 10, nv: 3 });
      A.front(q4(.56, .67, .35, .44), { mat: 'lampR', nu: 5, nv: 5, round: 1, off: .012 });
      A.rear([[.56, .84], [.74, .84], [.72, 1.1], [.6, 1.1]], { mat: 'tailV', nu: 4, nv: 6, off: .014, round: .25 });
      A.rear(q4(-.6, .6, .34, .46), { mirror: false, mat: 'plastic', nu: 10, nv: 3 });
      A.rear(q4(-.55, .55, 1.02, 1.03), { mirror: false, mat: 'gap', nu: 8, nv: 1 }); A.line(.78, .26, .84, .96); A.line(-.17, .25, -.17, .98); A.line(-.86, .45, -1.02, .98);
      for (const z of [.02, -.86 + .1]) A.side(q4(z - .08, z + .08, .8, .825), { mat: 'chrome', nu: 3, nv: 1, off: .02 });
      pair(s => A.D.push(box(.05, .09, 1.55, s * .84, .22, 0, 'plastic')));
      const g = box(1.1, .03, .22, 0, 1.45, -1.56, 'plastic', .16); A.P.push(g);
      A.D.push(cyl(.035, .035, .12, .45, .28, -1.88, 'chrome', 'z'));
      mirrors(A, .78, 1.02, .68, .95); plates(A, .52, .72);
    } }),
  trilha: () => roadCar({
    z0: -2.15, z1: 2.15, zf: 1.36, zr: -1.3, R: .4, Ra: .475, floor: .28, flare: .05, n: 4, tuck: .04,
    plan: [[-2.15, .84], [-2.05, .92], [-1.3, .93], [1.3, .93], [1.85, .9], [2.06, .82], [2.15, .7]],
    bot: [[-2.15, .48], [-1.8, .36], [1.8, .36], [2.15, .46]],
    sh: [[-2.15, 1.02], [-1.9, 1.08], [0, 1.06], [1.4, 1.02], [1.95, .96], [2.15, .84]],
    top: [[-2.15, 1.12], [-1.9, 1.17], [0, 1.16], [1.0, 1.15], [1.95, 1.07], [2.15, .92]],
    crease: z => .84,
    cab: { z0: -2.1, z1: 1.12, y0: 1.06, y1: 1.8, wb: .87, wr: .72, n: 8, top: [[-2.1, 1.1], [-2.02, 1.5], [-1.9, 1.76], [-1.2, 1.81], [0, 1.81], [.45, 1.76], [1.12, 1.06]], plan: [[-2.1, .95], [-1.5, 1], [.4, 1], [1.12, .96]] },
    detail: A => {
      A.front([[-.77, 1.17], [.77, 1.17], [.65, 1.7], [-.65, 1.7]], { mirror: false, mat: 'glass', nu: 12, nv: 8 });
      A.rear([[-.66, 1.25], [.66, 1.25], [.58, 1.64], [-.58, 1.64]], { mirror: false, mat: 'glass', nu: 10, nv: 6 });
      A.side([[.86, 1.19], [-.06, 1.19], [-.06, 1.7], [.48, 1.69]], { mat: 'glassS', nu: 8, nv: 6 });
      A.side([[-.13, 1.19], [-1.0, 1.19], [-1.0, 1.7], [-.13, 1.7]], { mat: 'glassS', nu: 8, nv: 6 });
      A.side([[-1.09, 1.2], [-1.82, 1.22], [-1.76, 1.68], [-1.09, 1.7]], { mat: 'glassS', nu: 7, nv: 6, round: .08 });
      A.front(q4(-.5, .5, .76, .94), { mirror: false, mat: 'grille', nu: 12, nv: 4 });
      for (let i = -3; i <= 3; i++) A.front(q4(i * .13 - .014, i * .13 + .014, .76, .94), { mirror: false, mat: 'chrome', nu: 1, nv: 4, off: .02 });
      A.front(q4(.54, .8, .755, .955), { mat: 'plastic', nu: 7, nv: 5, round: .2 });
      A.front(q4(.565, .755, .765, .945), { mat: 'lampR', nu: 9, nv: 9, round: 1, off: .018 });
      A.cut([[.74, 1.08], [.74, 1.6], [.68, 1.95]]); A.wipers(1.165, .68);
      A.front(q4(-.74, .74, .46, .64), { mirror: false, mat: 'plastic', nu: 12, nv: 3, off: .03 });
      A.front(q4(-.36, .36, .45, .5), { mirror: false, mat: 'chrome', nu: 8, nv: 1, off: .05 });
      A.rear(q4(.68, .84, .84, 1.16), { mat: 'tailV', nu: 4, nv: 6, off: .015, round: .15 });
      A.rear(q4(-.78, .78, .5, .68), { mirror: false, mat: 'plastic', nu: 12, nv: 3, off: .03 });
      A.line(.82, .46, .86, 1.16); A.line(-.1, .44, -.1, 1.16); A.line(-.82, .9, -1.03, 1.16);
      for (const z of [.02, -.86]) A.side(q4(z - .09, z + .09, .985, 1.015), { mat: 'plastic', nu: 3, nv: 1, off: .025 });
      pair(s => { A.D.push(box(.13, .05, 1.7, s * .96, .38, .02, 'carbon'), box(.04, .04, 2.3, s * .62, 1.87, -.65, 'plastic')); for (const z of [.3, -.6, -1.6]) A.D.push(box(.05, .07, .08, s * .62, 1.83, z, 'plastic'));
        // molduras de paralama
        for (const w of [1.36, -1.3]) { const t = new THREE.TorusGeometry(.5, .035, 6, 22, Math.PI * 1.06); t.rotateZ(-.03 * Math.PI); t.rotateY(Math.PI / 2); t.scale(1.6, 1, 1); t.translate(s * .965, .4, w); A.D.push(clean(sw(t, 'plastic'))); } });
      // estepe
      const e = wheel(.35, .2, { spokes: 5 }); e.rotateY(Math.PI / 2); e.translate(0, 1.02, -2.27); A.D.push(clean(e));
      A.D.push(cyl(.04, .04, .24, .55, .36, -2.15, 'chrome', 'z'), cyl(.032, .032, .242, .55, .36, -2.155, 'gap', 'z')); mirrors(A, .88, 1.22, .66, 1.15); plates(A, .58, .6);
    } }),
  touro: () => roadCar({
    z0: -2.6, z1: 2.5, zf: 1.62, zr: -1.56, R: .42, Ra: .495, floor: .32, flare: .06, n: 4, tuck: .04, NZ: 54,
    plan: [[-2.6, .88], [-2.5, .95], [-1.5, .955], [1.5, .955], [2.15, .93], [2.4, .83], [2.5, .72]],
    bot: [[-2.6, .52], [-2.2, .42], [2.1, .4], [2.5, .48]],
    sh: [[-2.6, 1.12], [-.6, 1.12], [1.5, 1.08], [2.25, 1.04], [2.5, .92]],
    top: [[-2.6, 1.17], [-.6, 1.19], [1.1, 1.21], [2.2, 1.14], [2.5, 1.0]],
    crease: z => .9,
    cab: { z0: -.72, z1: 1.36, y0: 1.1, y1: 1.86, wb: .88, wr: .7, n: 7, top: [[-.72, 1.14], [-.68, 1.6], [-.55, 1.83], [0, 1.87], [.5, 1.85], [.72, 1.78], [1.36, 1.1]], plan: [[-.72, .97], [0, 1], [1.36, .95]] },
    detail: A => {
      A.front([[-.77, 1.22], [.77, 1.22], [.64, 1.75], [-.64, 1.75]], { mirror: false, mat: 'glass', nu: 12, nv: 8 });
      A.rear([[-.66, 1.3], [.66, 1.3], [.56, 1.7], [-.56, 1.7]], { mirror: false, mat: 'glass', nu: 10, nv: 6 });
      A.side([[1.12, 1.25], [.3, 1.25], [.3, 1.75], [.76, 1.72]], { mat: 'glassS', nu: 8, nv: 6 });
      A.side([[.23, 1.25], [-.54, 1.25], [-.48, 1.74], [.23, 1.75]], { mat: 'glassS', nu: 7, nv: 6 });
      // caçamba
      A.up(q4(-.74, .74, -2.5, -.78), { mirror: false, mat: 'bed', nu: 6, nv: 10, off: .012 });
      pair(s => A.D.push(box(.07, .05, 1.84, s * .84, 1.2, -1.66, 'plastic')));
      pair(s => A.D.push(bar([s * .72, 1.16, -.88], [s * .6, 1.82, -.86], .035, 'chrome'), bar([s * .74, 1.2, -1.75], [s * .6, 1.8, -.86], .03, 'chrome')));
      A.D.push(bar([-.62, 1.82, -.86], [.62, 1.82, -.86], .035, 'chrome'));
      for (const x of [-.4, -.14, .14, .4]) A.D.push(cyl(.08, .07, .07, x, 1.92, -.84, 'lamp', 'z'), cyl(.09, .09, .05, x, 1.92, -.87, 'plastic', 'z'));
      A.front(q4(-.54, .54, .74, 1.0), { mirror: false, mat: 'grille', nu: 12, nv: 5 });
      for (const y of [.78, .87, .96]) A.front(q4(-.56, .56, y - .018, y + .018), { mirror: false, mat: 'chrome', nu: 12, nv: 1, off: .022 });
      A.front(q4(.58, .86, .78, 1.02), { mat: 'lampA', nu: 8, nv: 6, round: .08, off: .014 });
      A.cut([[.76, 1.3], [.76, 2.0], [.66, 2.34]]); A.wipers(1.215, .7); A.front(q4(-.1, .1, .84, .92), { mirror: false, mat: 'chrome', nu: 6, nv: 4, round: 1, off: .04 });
      A.front(q4(-.84, .84, .48, .68), { mirror: false, mat: 'chrome', nu: 14, nv: 3, off: .05 });
      A.front(q4(-.4, .4, .52, .6), { mirror: false, mat: 'plastic', nu: 8, nv: 2, off: .065 });
      A.rear(q4(.74, .9, .78, 1.12), { mat: 'tailV', nu: 3, nv: 6, off: .015 });
      A.rear(q4(-.85, .85, .5, .66), { mirror: false, mat: 'chrome', nu: 12, nv: 2, off: .05 });
      A.rear(q4(-.3, .3, .96, 1.0), { mirror: false, mat: 'plastic', nu: 6, nv: 1, off: .012 });
      A.line(1.08, .5, 1.12, 1.2); A.line(.26, .5, .26, 1.2); A.line(-.58, .5, -.58, 1.2); A.line(-.76, .56, -.76, 1.14);
      for (const z of [.4, -.44]) A.side(q4(z - .09, z + .09, 1.03, 1.065), { mat: 'chrome', nu: 3, nv: 1, off: .025 });
      pair(s => { A.D.push(cyl(.05, .05, 1.9, s * .98, .44, .1, 'chrome', 'z'));
        for (const w of [1.62, -1.56]) { const t = new THREE.TorusGeometry(.525, .04, 6, 22, Math.PI * 1.06); t.rotateZ(-.03 * Math.PI); t.rotateY(Math.PI / 2); t.scale(1.8, 1, 1); t.translate(s * .995, .42, w); A.D.push(clean(sw(t, 'plastic'))); } });
      pair(s => A.D.push(cyl(.05, .05, .3, s * .56, .4, -2.57, 'chrome', 'z'), cyl(.04, .04, .302, s * .56, .4, -2.575, 'gap', 'z'))); mirrors(A, .9, 1.3, .9, 1.25); plates(A, 0, .8);
    } }),
  joaninha: () => roadCar({
    z0: -2.0, z1: 2.0, zf: 1.24, zr: -1.18, R: .33, Ra: .385, floor: .2, flare: .17, n: 2.05, tuck: .05,
    plan: [[-2.0, .3], [-1.9, .44], [-1.6, .58], [-1.1, .66], [-.4, .7], [.5, .69], [1.1, .58], [1.6, .46], [1.9, .33], [2.0, .2]],
    bot: [[-2.0, .36], [-1.7, .26], [1.7, .26], [2.0, .36]],
    sh: [[-2.0, .5], [-1.7, .66], [-1, .8], [.5, .78], [1.2, .68], [1.7, .55], [2.0, .42]],
    top: [[-2.0, .6], [-1.85, .78], [-1.5, .98], [-1, 1.1], [.4, 1.02], [1.0, .99], [1.5, .87], [1.85, .68], [2.0, .5]],
    cab: { z0: -1.78, z1: .88, y0: .86, y1: 1.48, wb: .68, wr: .5, n: 3.2, bow: 1.8, top: [[-1.78, .9], [-1.45, 1.13], [-1.05, 1.34], [-.55, 1.47], [-.1, 1.5], [.25, 1.44], [.55, 1.2], [.88, .86]], plan: [[-1.78, .6], [-1.1, .9], [-.3, 1], [.3, .98], [.88, .84]] },
    detail: A => {
      A.front([[-.5, 1.06], [.5, 1.06], [.42, 1.36], [-.42, 1.36]], { mirror: false, mat: 'chrome', nu: 12, nv: 6, round: .22, off: .006 });
      A.front([[-.47, 1.08], [.47, 1.08], [.4, 1.34], [-.4, 1.34]], { mirror: false, mat: 'glass', nu: 12, nv: 7, round: .22, off: .014 });
      A.rear([[-.33, 1.15], [.33, 1.15], [.27, 1.36], [-.27, 1.36]], { mirror: false, mat: 'glass', nu: 10, nv: 6, round: .4 });
      A.side([[.46, 1.06], [-.24, 1.06], [-.24, 1.37], [.24, 1.36]], { mat: 'glassS', nu: 8, nv: 6, round: .12 });
      A.side([[-.33, 1.06], [-.98, 1.08], [-.78, 1.31], [-.33, 1.37]], { mat: 'glassS', nu: 8, nv: 6, round: .15 });
      // faróis redondos sobre os para-lamas
      pair(s => { const g = new THREE.SphereGeometry(.15, 18, 12); g.scale(1, 1, 1.15); g.rotateX(-.2); g.translate(s * .6, .66, 1.6); A.P.push(clean(sw(g, 'plastic')));
        const l = dome(.118, .035); l.rotateX(-.2); l.translate(s * .6, .69, 1.748); A.D.push(l);
        const r = new THREE.TorusGeometry(.118, .016, 8, 22); r.rotateX(-.2); r.translate(s * .6, .69, 1.75); A.D.push(clean(sw(r, 'chrome')));
        const f = new THREE.SphereGeometry(.28, 16, 12); f.scale(.72, .86, 1.5); f.translate(s * .62, .52, 1.42); A.P.push(clean(sw(f, 'plastic')));
        const b = new THREE.SphereGeometry(.3, 16, 12); b.scale(.72, .9, 1.45); b.translate(s * .64, .52, -1.42); A.P.push(clean(sw(b, 'plastic')));
        const t = new THREE.SphereGeometry(.075, 12, 10); t.scale(.9, 1.35, .6); t.translate(s * .64, .66, -1.82); A.D.push(clean(sw(t, 'tail')));
        A.D.push(box(.16, .05, 1.75, s * .74, .3, .02, 'plastic'), box(.02, .03, 1.75, s * .825, .32, .02, 'chrome'));
        for (const z of [2.03, -2.06]) A.D.push(cyl(.035, .035, .16, s * .4, .42, z * .985, 'chrome', 'y')); });
      for (const [z, k] of [[2.05, 1], [-2.08, -1]]) { const g = new THREE.BoxGeometry(1.44, .09, .05, 16, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - k * .28 * Math.pow(Math.abs(p.getX(i)) / .72, 2.6)); g.translate(0, .4, z); g.computeVertexNormals(); A.D.push(clean(sw(g, 'chrome'))); }
      A.up(q4(-.011, .011, .95, 1.86), { mirror: false, mat: 'chrome', nu: 1, nv: 14, off: .012 });
      for (let i = 0; i < 5; i++) A.rear(q4(-.24, .24, .86 + i * .035, .874 + i * .035), { mirror: false, mat: 'plastic', nu: 6, nv: 1, off: .01 });
      A.cut([[.44, .98], [.4, 1.4], [.24, 1.78]]); A.wipers(1.075, .42); A.line(.6, .36, .6, 1.0); A.line(-.28, .36, -.28, 1.0);
      A.side(q4(-.95, .95, .775, .79), { mat: 'chrome', nu: 14, nv: 1, off: .012 });
      A.side(q4(-.2, -.06, .86, .885), { mat: 'chrome', nu: 3, nv: 1, off: .025 });
      pair(s => A.D.push(cyl(.03, .03, .14, s * .17, .3, -2.03, 'chrome', 'z')));
      mirrors(A, .67, 1.06, .5, .75); plates(A, 0, .62);
    } }),
  trovao: () => roadCar({
    z0: -2.4, z1: 2.45, zf: 1.5, zr: -1.38, R: .36, Ra: .415, floor: .17, flare: .035, n: 3.1, tuck: .08, NZ: 54,
    plan: [[-2.4, .8], [-2.3, .88], [-1.5, .95], [-.9, .955], [0, .9], [.8, .91], [1.6, .93], [2.2, .9], [2.38, .84], [2.45, .78]],
    bot: [[-2.4, .36], [-2.1, .25], [2.1, .22], [2.45, .3]],
    sh: [[-2.4, .82], [-2.1, .9], [-1.4, .93], [-.7, .88], [.3, .82], [1.5, .82], [2.3, .78], [2.45, .7]],
    top: [[-2.4, .93], [-2.2, .99], [-1.3, 1.0], [0, .97], [1.0, .97], [2.0, .9], [2.35, .85], [2.45, .76]],
    crease: z => .7 + (z < -.3 ? (-z - .3) * .045 : 0),
    cab: { z0: -2.1, z1: .98, y0: .92, y1: 1.33, wb: .8, wr: .6, n: 5, top: [[-2.1, .97], [-1.5, 1.12], [-.85, 1.29], [-.4, 1.34], [-.05, 1.325], [.2, 1.27], [.98, .93]], plan: [[-2.1, .86], [-1, .98], [0, 1], [.98, .93]] },
    detail: A => {
      A.front([[-.69, .985], [.69, .985], [.55, 1.24], [-.55, 1.24]], { mirror: false, mat: 'glass', nu: 12, nv: 8 });
      A.up([[-.56, -1.72], [.56, -1.72], [.5, -.86], [-.5, -.86]], { mirror: false, mat: 'glass', nu: 10, nv: 10 });
      A.side([[.66, 1.0], [-.5, 1.0], [-.48, 1.245], [.16, 1.24]], { mat: 'glassS', nu: 10, nv: 6 });
      A.side([[-.6, 1.01], [-1.18, 1.03], [-.86, 1.2], [-.58, 1.24]], { mat: 'glassS', nu: 6, nv: 5 });
      // frente: grade larga com quatro faróis redondos
      A.front(q4(-.76, .76, .56, .755), { mirror: false, mat: 'grille', nu: 18, nv: 4, off: .008 });
      A.front(q4(-.78, .78, .755, .772), { mirror: false, mat: 'chrome', nu: 16, nv: 1, off: .016 }); A.front(q4(-.78, .78, .545, .56), { mirror: false, mat: 'chrome', nu: 16, nv: 1, off: .016 });
      for (const x of [.6, .41]) { A.front(q4(x - .088, x + .088, .57, .746), { mat: 'chrome', nu: 8, nv: 8, round: 1, off: .016 }); A.front(q4(x - .078, x + .078, .58, .736), { mat: 'lampR', nu: 9, nv: 9, round: 1, off: .026 }); }
      A.front(q4(-.84, .84, .4, .5), { mirror: false, mat: 'chrome', nu: 18, nv: 3, off: .05 }); A.front(q4(-.5, .5, .28, .37), { mirror: false, mat: 'grille', nu: 10, nv: 2, off: .012 });
      // faixas brancas
      for (const [a, b] of [[1.02, 2.4], [-.78, .16], [-2.36, -1.8]]) A.up(q4(.07, .3, a, b), { mat: 'white', nu: 3, nv: 16, off: .0035 });
      // tomada de ar no capô
      const sc = new THREE.BoxGeometry(.72, .1, .8, 8, 2, 6), p = sc.attributes.position; for (let i = 0; i < p.count; i++) { const f = .5 - p.getZ(i) / .8; if (p.getY(i) > 0) { p.setY(i, .05 - f * .075); p.setX(i, p.getX(i) * .86); } } sc.computeVertexNormals(); sc.translate(0, 1.0, 1.28); A.P.push(clean(sw(sc, 'plastic'))); A.D.push(box(.58, .05, .02, 0, 1.0, 1.685, 'gap'));
      A.cut([[.68, 1.02], [.7, 1.8], [.68, 2.3]]); A.wipers(.985, .6);
      for (const x of [.3, .52, .74]) A.rear(q4(x - .09, x + .09, .68, .83), { mat: 'tailV', nu: 4, nv: 4, off: .014, round: .1 });
      A.rear(q4(-.86, .86, .66, .85), { mirror: false, mat: 'black', nu: 16, nv: 3, off: .006 });
      A.rear(q4(-.84, .84, .44, .55), { mirror: false, mat: 'chrome', nu: 16, nv: 3, off: .05 });
      A.line(.74, .28, .78, .97); A.line(-.56, .3, -.62, .99); A.side(q4(-.5, -.34, .84, .87), { mat: 'chrome', nu: 3, nv: 1, off: .022 });
      A.side(q4(-.86, .98, .285, .31), { mat: 'chrome', nu: 12, nv: 1, off: .008 });
      const g = new THREE.BoxGeometry(1.62, .035, .24, 10, 1, 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - Math.pow(Math.abs(q.getX(i)) / .81, 5) * .1); g.rotateX(.14); g.translate(0, 1.11, -2.26); g.computeVertexNormals(); A.P.push(clean(sw(g, 'plastic')));
      pair(s => A.D.push(box(.05, .13, .12, s * .52, 1.04, -2.22, 'black'), cyl(.045, .045, .2, s * .5, .31, -2.38, 'chrome', 'z'), cyl(.036, .036, .202, s * .5, .31, -2.385, 'gap', 'z')));
      mirrors(A, .8, 1.02, .55, .85); plates(A, 0, .6);
    } }),
  gigante: () => { const U = .74, up = a => a.map(([z, y]) => [z, y + U]); return roadCar({
    z0: -2.3, z1: 2.3, zf: 1.55, zr: -1.5, R: .78, Ra: .86, open: 1, floor: .5 + U, flare: .05, n: 4, tuck: .03, NZ: 50,
    plan: [[-2.3, .82], [-2.2, .9], [-1.3, .92], [1.3, .92], [1.95, .9], [2.2, .82], [2.3, .7]],
    bot: up([[-2.3, .56], [-2, .5], [2, .5], [2.3, .58]]),
    sh: up([[-2.3, 1.1], [-.6, 1.12], [1.3, 1.1], [2.1, 1.06], [2.3, .96]]),
    top: up([[-2.3, 1.16], [-.6, 1.2], [1.0, 1.22], [2.05, 1.17], [2.3, 1.04]]),
    crease: z => .9 + U,
    cab: { z0: -.62, z1: 1.18, y0: 1.1 + U, y1: 1.82 + U, wb: .84, wr: .68, n: 7, top: up([[-.62, 1.14], [-.58, 1.6], [-.46, 1.79], [0, 1.83], [.42, 1.81], [.6, 1.75], [1.18, 1.1]]), plan: [[-.62, .97], [0, 1], [1.18, .95]] },
    detail: A => {
      const q = (a, b, c, d) => q4(a, b, c + U, d + U), v = a => up(a);
      A.front(v([[-.74, 1.23], [.74, 1.23], [.62, 1.71], [-.62, 1.71]]), { mirror: false, mat: 'glass', nu: 12, nv: 8 });
      A.rear(v([[-.62, 1.3], [.62, 1.3], [.54, 1.68], [-.54, 1.68]]), { mirror: false, mat: 'glass', nu: 10, nv: 6 });
      A.side(v([[.96, 1.25], [-.46, 1.25], [-.42, 1.7], [.64, 1.69]]), { mat: 'glassS', nu: 10, nv: 6 });
      A.up(q4(-.72, .72, -2.2, -.7), { mirror: false, mat: 'bed', nu: 6, nv: 8, off: .012 });
      A.front(q(-.5, .5, .78, 1.03), { mirror: false, mat: 'grille', nu: 12, nv: 5 }); for (let i = -4; i <= 4; i++) A.front(q(i * .11 - .012, i * .11 + .012, .78, 1.03), { mirror: false, mat: 'chrome', nu: 1, nv: 4, off: .02 });
      A.front(q(.55, .8, .79, 1.03), { mat: 'chrome', nu: 8, nv: 8, round: 1, off: .01 }); A.front(q(.57, .78, .81, 1.01), { mat: 'lampR', nu: 9, nv: 9, round: 1, off: .022 });
      A.rear(q(.7, .86, .78, 1.1), { mat: 'tailV', nu: 3, nv: 6, off: .015 });
      A.cut([[.72, 1.2], [.72, 1.8], [.62, 2.14]]); A.wipers(1.225 + U, .66);
      // raios decorativos na lateral
      A.side(v([[1.9, .98], [.5, .84], [.62, .93], [2.0, 1.05]]), { mat: 'yellow', nu: 14, nv: 2, off: .006 }); A.side(v([[.9, .93], [-1.0, .7], [-.5, .84], [.9, 1.0]]), { mat: 'yellow', nu: 16, nv: 2, off: .006 }); A.side(v([[-.3, .86], [-2.0, .92], [-1.9, .98], [-.3, .98]]), { mat: 'white', nu: 14, nv: 2, off: .006 });
      A.line(.92, .56 + U, .96, 1.2 + U); A.line(-.5, .56 + U, -.5, 1.2 + U); A.side(q(-.42, -.24, 1.03, 1.07), { mat: 'chrome', nu: 3, nv: 1, off: .025 });
      chassiAlto(A.D); for (const s of [1, -1]) {
        A.D.push(cyl(.06, .06, 1.15, s * .76, 2.5, -.78, 'chrome', 'y'), cyl(.045, .045, .02, s * .76, 3.08, -.78, 'gap', 'y'), bar([s * .66, 1.95, -.95], [s * .56, 2.66, -.84], .04, 'chrome'), bar([s * .68, 1.95, -1.9], [s * .56, 2.62, -.9], .035, 'chrome')); }
      A.D.push(bar([-.56, 2.66, -.84], [.56, 2.66, -.84], .04, 'chrome'));
      for (const x of [-.42, -.14, .14, .42]) { const l = dome(.1, .03); l.translate(x, 2.78, -.78); A.D.push(l, cyl(.11, .08, .1, x, 2.78, -.84, 'black', 'z')); }
      mirrors(A, .86, 1.3 + U, .78, 1.2); plates(A, 0, .68 + U);
    } }); },
  raio: () => {
    const P = [], D = [], V = (o) => { const pl = curve(o.w), s = shell({ z0: o.z0, z1: o.z1, bot: curve(o.b), sh: curve(o.s), top: curve(o.t), n: o.n || 2.2, half: (z, y) => pl(z) * (1 - .12 * (1 - Math.min(1, Math.max(0, (y - curveB(o, z)) / .2))) ** 2) }); return s; };
    const curveB = (o, z) => (o._b ||= curve(o.b))(z);
    const mono = V({ z0: -2.3, z1: 2.62, n: 2.3,
      w: [[-2.3, .1], [-1.6, .2], [-.6, .3], [.3, .36], [1.0, .3], [2, .17], [2.5, .12], [2.62, .07]],
      b: [[-2.3, .34], [-1.5, .2], [0, .12], [1.2, .18], [2.62, .2]],
      s: [[-2.3, .42], [-1.4, .5], [-.3, .56], [.6, .52], [1.5, .42], [2.62, .26]],
      t: [[-2.3, .5], [-1.5, .68], [-.6, .74], [.2, .7], [.9, .62], [1.8, .49], [2.62, .31]] });
    P.push(mono.geometry(44, 7, 8));
    // capota do motor e entrada de ar
    const air = V({ z0: -1.9, z1: -.3, n: 2, w: [[-1.9, .03], [-1, .12], [-.42, .15], [-.3, .13]], b: [[-1.9, .5], [-.3, .5]], s: [[-1.9, .54], [-.5, .86], [-.3, .88]], t: [[-1.9, .6], [-1.2, .84], [-.55, 1.03], [-.3, 1.05]] });
    P.push(air.geometry(20, 5, 8)); D.push(cyl(.09, .09, .02, 0, .95, -.3, 'plastic', 'z'));
    D.push(box(.012, .3, .7, 0, .82, -1.5, 'white', .0));
    for (const s of [1, -1]) { // laterais
      const pod = V({ z0: -1.5, z1: .62, n: 2.6, w: [[-1.5, .1], [-.9, .26], [-.1, .34], [.5, .34], [.62, .3]], b: [[-1.5, .16], [.62, .16]], s: [[-1.5, .24], [-.6, .4], [.62, .46]], t: [[-1.5, .32], [-.6, .52], [.3, .6], [.62, .58]] });
      const g = pod.geometry(26, 6, 7); g.translate(s * .46, 0, 0); P.push(g);
      D.push(box(.5, .26, .02, s * .5, .37, .625, 'plastic'));
      D.push(box(.5, .03, 2.5, s * .5, .1, -.3, 'carbon'));
      // suspensão
      for (const [z, y] of [[1.7, .44], [1.7, .26]]) { D.push(bar([s * .2, y, z + .22], [s * .72, y - .03, z], .016, 'carbon'), bar([s * .22, y, z - .26], [s * .72, y - .03, z], .016, 'carbon')); }
      for (const y of [.46, .28]) D.push(bar([s * .14, y, -1.45], [s * .7, y, -1.62], .018, 'carbon'), bar([s * .12, y, -1.85], [s * .7, y, -1.62], .018, 'carbon'));
      // placas da asa dianteira e traseira
      D.push(box(.02, .22, .5, s * .92, .2, 2.42, 'white'), box(.025, .56, .5, s * .5, .82, -2.28, 'carbon'));
      // halo
      D.push(bar([s * .29, .74, -.28], [s * .27, .93, .12], .028, 'carbon'), bar([s * .27, .93, .12], [s * .14, .95, .42], .028, 'carbon'), bar([s * .14, .95, .42], [0, .94, .5], .028, 'carbon'));
      D.push(box(.13, .07, .05, s * .44, .74, .52, 'carbon'), bar([s * .3, .62, .5], [s * .42, .72, .52], .012, 'carbon'));
      D.push(box(.012, .03, 1.3, s * .33, .52, .3, 'white', -.05));
    }
    D.push(bar([0, .94, .5], [0, .68, .68], .022, 'carbon'));
    // asa dianteira (3 lâminas) e traseira
    for (let i = 0; i < 3; i++) { const g = box(1.82, .018, .16, 0, .12 + i * .05, 2.58 - i * .13, 'white', .18 + i * .12); (i ? P : D).push(g); }
    for (const x of [.1, -.1]) D.push(box(.02, .12, .2, x, .24, 2.5, 'carbon'));
    P.push(box(1.0, .03, .28, 0, 1.04, -2.3, 'plastic', .2), box(1.0, .025, .18, 0, 1.09, -2.48, 'plastic', .55)); D.push(box(1.0, .02, .2, 0, .62, -2.25, 'carbon', .2), box(.03, .5, .16, 0, .8, -2.2, 'carbon'), box(1.1, .16, .4, 0, .24, -2.1, 'carbon', -.3), box(.1, .12, .03, 0, .38, -2.34, 'tail'), cyl(.05, .05, .2, 0, .5, -2.25, 'chrome', 'z'));
    // cockpit e piloto
    const cp = new THREE.SphereGeometry(1, 16, 10); cp.scale(.24, .07, .46); cp.translate(0, .7, .1); D.push(clean(sw(cp, 'plastic')));
    const hm = new THREE.SphereGeometry(.15, 18, 14); hm.scale(.95, 1.05, 1.12); hm.translate(0, .86, .0); D.push(clean(sw(hm, 'yellow')));
    const vs = new THREE.SphereGeometry(.153, 16, 6, Math.PI * .08, Math.PI * .84, 1.2, .55); vs.scale(.97, 1.05, 1.14); vs.translate(0, .86, .002); D.push(clean(sw(vs, 'glass')));
    return { paint: P, detail: D };
  },
  moto: () => {
    const P = [], D = [], esf = (x, y, z, a, b, c, m) => { const g = new THREE.SphereGeometry(1, dn(14), dn(10)); g.scale(a, b, c); g.translate(x, y, z); return clean(sw(g, m, i => [.5, .5])); };
    // carenagem: bico, laterais e quilha; tanque; rabeta; para-lamas
    P.push(casca([[.13, .6, .27, .215, 2.6], [.3, .64, .28, .225, 2.5], [.44, .755, .205, .21, 2.4], [.6, .81, .165, .185, 2.3], [.76, .815, .115, .14, 2.2], [.88, .8, .06, .085, 2], [.93, .79, .01, .02, 2]], 'plastic'), casca([[-.3, .29, .035, .07], [-.18, .33, .1, .15, 2.6], [.0, .38, .15, .19, 2.6], [.18, .47, .2, .21, 2.6], [.34, .55, .16, .17, 2.4], [.42, .58, .05, .1]], 'plastic'),
      casca([[-.27, .84, .03, .07], [-.2, .85, .075, .11], [-.06, .885, .105, .15, 2.5], [.1, .9, .11, .165, 2.6], [.22, .88, .09, .14, 2.4], [.3, .85, .03, .08]], 'plastic'), casca([[-1.04, 1.0, .008, .02], [-.98, .985, .035, .05], [-.8, .945, .055, .085, 2.5], [-.6, .89, .065, .115, 2.6], [-.42, .84, .06, .125, 2.6], [-.3, .81, .03, .1]], 'plastic'));
    { const g = new THREE.TorusGeometry(.325, .05, dn(8), dn(20), 1.75); g.rotateZ(.75); g.rotateY(-Math.PI / 2); g.scale(1.45, 1, 1); g.translate(0, .31, .72); P.push(clean(sw(g, 'plastic'))); const h = new THREE.TorusGeometry(.33, .045, dn(8), dn(14), 1.0); h.rotateZ(.95); h.rotateY(-Math.PI / 2); h.scale(1.9, 1, 1); h.translate(0, .31, -.7); D.push(clean(sw(h, 'carbon'))); }
    // bolha, faróis, tomada de ar, banco, lanterna
    D.push(casca([[.3, 1.03, .03, .09], [.38, 1.0, .09, .125], [.5, .955, .1, .13], [.64, .91, .065, .1], [.74, .88, .01, .03]], 'glass'), casca([[-.66, .955, .02, .07], [-.52, .9, .035, .11, 2.8], [-.36, .855, .035, .12, 2.8], [-.25, .85, .015, .08]], 'rubber'), esf(0, .975, -1.0, .055, .022, .03, 'tail'), box(.13, .03, .05, 0, .745, .865, 'gap'), box(.19, .13, .015, 0, .7, -.97, 'plate', -.25), box(.03, .2, .03, 0, .82, -.96, 'plastic', -.25));
    pair(s => { D.push(esf(s * .085, .8, .84, .05, .022, .05, 'lamp'), esf(s * .085, .8, .835, .06, .032, .05, 'black'), box(.006, .05, .3, s * .218, .7, .25, 'white', .12), box(.006, .016, .3, s * .22, .755, .24, 'yellow', .12), box(.008, .1, .2, s * .205, .42, .1, 'gap', .3), box(.01, .012, .26, s * .09, .97, -.75, 'white', .28));
      // suspensão invertida, disco e pinça
      D.push(bar([s * .095, .9, .46], [s * .095, .52, .62], .031, 'yellow'), bar([s * .095, .55, .61], [s * .095, .31, .72], .024, 'chrome'), cyl(.16, .16, .008, s * .072, .31, .72, 'steel', 'x', 30), cyl(.085, .085, .012, s * .072, .31, .72, 'rimDark', 'x', 18), box(.04, .1, .05, s * .085, .4, .6, 'red', .5));
      // guidão, manetes, retrovisores, pedaleiras
      D.push(bar([s * .07, .9, .44], [s * .31, .875, .36], .014, 'black'), bar([s * .2, .888, .397], [s * .33, .873, .353], .021, 'rubber'), bar([s * .17, .885, .44], [s * .31, .87, .42], .007, 'steel'), bar([s * .13, .95, .58], [s * .27, 1.06, .5], .01, 'plastic'), esf(s * .3, 1.07, .5, .065, .034, .03, 'plastic'), box(.11, .05, .006, s * .3, 1.07, .47, 'glass'), bar([s * .12, .38, -.36], [s * .25, .38, -.4], .013, 'steel'), box(.01, .12, .1, s * .14, .4, -.36, 'rim', .3));
      // quadro e balança
      D.push(bar([s * .07, .84, .4], [s * .15, .62, .05], .04, 'rim'), bar([s * .15, .62, .05], [s * .14, .46, -.28], .04, 'rim'), bar([s * .13, .46, -.26], [s * .125, .31, -.7], .032, 'rim'), bar([s * .1, .72, -.15], [s * .07, .86, -.62], .016, 'steel')); });
    D.push(casca([[-.3, .5, .1, .1, 3], [-.15, .52, .2, .15, 3], [.1, .52, .22, .16, 3], [.24, .54, .15, .13, 3]], 'housing'), box(.3, .3, .03, 0, .56, .36, 'gap', -.2), bar([0, .48, -.24], [0, .74, -.36], .035, 'red'), cyl(.11, .11, .008, -.11, .31, -.7, 'steel', 'x', 24), cyl(.1, .1, .014, .115, .31, -.7, 'steel', 'x', 22), bar([.117, .41, -.7], [.12, .5, -.2], .008, 'black'), bar([.117, .21, -.7], [.12, .38, -.2], .008, 'black'));
    // escapamento
    D.push(bar([.0, .28, -.1], [-.14, .34, -.42], .03, 'steel'), bar([-.14, .34, -.42], [-.185, .5, -.62], .035, 'steel'), bar([-.185, .49, -.6], [-.2, .66, -.94], .058, 'carbon'), bar([-.199, .645, -.91], [-.202, .675, -.97], .06, 'chrome'), bar([-.2, .66, -.94], [-.2025, .679, -.978], .045, 'gap')); return { paint: P, detail: D };
  },
  gaviao: () => { // geometria em coordenadas do corpo; asas e trem saem separados para poderem se mexer
    const P = [], D = [], A = [], T = [], mv = (g, x) => { g.translate(x, 0, 0); return g; };
    // chapa com borda arredondada: contorno [x, z], centro y, espessura
    const lam = (pts, th, mat) => { const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), b = th * .42, g = new THREE.ExtrudeGeometry(sh, { depth: th - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * 1.6, bevelSegments: dn(2), curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, -th / 2 + b, 0); return clean(sw(g, mat)); };
    const poe = (g, x, y, z) => { g.translate(x, y, z); return g; };
    // fuselagem, bico escuro e costas
    P.push(casca([[-1.1, 1.04, .04, .1], [-.5, 1.03, .17, .24], [.2, 1.02, .26, .3, 2.2], [.9, 1.0, .285, .285, 2.3], [1.5, .98, .255, .25, 2.2], [2.05, .94, .195, .195], [2.3, .92, .155, .157]], 'plastic', 32), casca([[-2.5, .96, .03, .24, 3], [-2.1, .97, .085, .42, 4], [-1.2, 1.0, .14, .62, 4], [-.2, 1.02, .15, .6, 4], [.45, 1.03, .1, .4, 3], [.75, 1.03, .03, .25, 3]], 'plastic', 32));
    D.push(casca([[2.29, .92, .157, .159], [2.5, .905, .115, .117], [2.68, .892, .065, .066], [2.76, .886, .01, .01]], 'plastic', 28), bar([0, .886, 2.74], [0, .886, 2.9], .008, 'steel'));
    // cabine em bolha, moldura e dois bancos
    D.push(casca([[-.02, 1.2, .05, .13], [.22, 1.25, .15, .2], [.65, 1.27, .2, .215], [1.1, 1.22, .175, .195], [1.42, 1.13, .1, .13], [1.6, 1.08, .02, .04]], 'glass', 30));
    for (const [z, y, r, h] of [[.24, 1.25, .207, .158], [.68, 1.27, .222, .206], [1.14, 1.21, .198, .174]]) { const g = new THREE.TorusGeometry(1, .07, dn(5), dn(18), Math.PI); g.scale(r, h, .16); g.translate(0, y, z); D.push(clean(sw(g, 'plastic'))); }
    pair(s => {
      P.push(mv(casca([[-2.38, .9, .19, .195], [-2.0, .9, .235, .24, 2.2], [-1.1, .88, .25, .26, 3], [.1, .88, .262, .25, 5], [.78, .88, .268, .21, 7]], 'plastic', 32), s * .55)); // turbina
      D.push(box(.37, .48, .02, s * .55, .88, .785, 'gap'), box(.4, .025, .03, s * .55, 1.135, .8, 'rim'), box(.4, .025, .03, s * .55, .625, .8, 'rim'), box(.025, .5, .03, s * .745, .88, .8, 'rim'), box(.025, .5, .03, s * .355, .88, .8, 'rim'));
      // bocal com pétalas e brasa lá dentro
      D.push(cyl(.195, .15, .3, s * .55, .9, -2.5, 'housing', 'z', 22), cyl(.13, .13, .01, s * .55, .9, -2.652, 'gap', 'z', 20), cyl(.085, .085, .012, s * .55, .9, -2.656, 'amber', 'z', 18)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; D.push(bar([s * .55 + Math.cos(a) * .197, .9 + Math.sin(a) * .197, -2.36], [s * .55 + Math.cos(a) * .153, .9 + Math.sin(a) * .153, -2.65], .009, 'steel')); }
      // luva da asa, profundor e deriva
      P.push(poe(lam([[.2, 1.3], [.68, .5], [1.12, -.1], [1.12, -.95], [.2, -1.0]].map(([x, z]) => [s * x, z]), .1, 'plastic'), 0, 1.02, 0), poe(lam([[.7, -1.75], [1.42, -2.42], [1.45, -2.72], [.72, -2.5]].map(([x, z]) => [s * x, z]), .05, 'plastic'), 0, .9, 0));
      const fin = (L, th, m) => { const g = lam(L, th, m); g.rotateZ(Math.PI / 2); g.rotateZ(-s * .09); g.translate(s * .52, 1.05, 0); return g; }; P.push(fin([[0, -1.15], [.12, -1.42], [.75, -1.95], [.77, -2.3], [0, -2.42]], .055, 'plastic')); D.push(fin([[.56, -1.81], [.66, -1.895], [.66, -2.33], [.56, -2.345]], .066, 'yellow'), fin([[.44, -1.71], [.54, -1.795], [.54, -2.348], [.44, -2.363]], .066, 'black'));
      // asa aberta (dobra em torno de ASA); filete e luz de ponta
      A[s > 0 ? 0 : 1] = { p: [poe(lam([[.8, .02], [2.0, -.5], [2.02, -.86], [.8, -.82]].map(([x, z]) => [s * x, z]), .06, 'plastic'), 0, 1.02, 0)], d: [poe(lam([[1.72, -.4], [1.84, -.452], [1.84, -.84], [1.72, -.838]].map(([x, z]) => [s * x, z]), .07, 'yellow'), 0, 1.02, 0), box(.03, .05, .2, s * 2.03, 1.02, -.66, s > 0 ? 'tail' : 'lamp')] };
      D.push(box(.012, .05, .5, s * .262, 1.02, 1.5, 'yellow', .06), box(.008, .012, 1.3, s * .805, 1.0, -.2, 'black'));
      // pernas do trem principal
      T.push(bar([s * .6, .7, -.7], [s * .62, .17, -.75], .035, 'steel'), bar([s * .6, .66, -.4], [s * .615, .3, -.72], .018, 'chrome'));
    });
    T.push(bar([0, .76, 1.7], [0, .17, 1.75], .03, 'steel'), bar([0, .76, 1.45], [0, .36, 1.72], .015, 'chrome'), box(.05, .05, .03, 0, .5, 1.77, 'lamp')); D.push(box(.1, .02, .5, 0, 1.19, -.5, 'black'));
    return { paint: P, detail: D, asas: A, trem: T };
  },
  arvore: () => {
    const P = [], D = [], lat = (pts, n = 20) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), dn(n)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + .045 * Math.sin(a * 7) + .03 * Math.sin(a * 11 + p.getY(i) * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
    chassiAlto(D); { const g = lat([[1.0, 1.2], [.98, 1.4], [.9, 1.65], [.8, 1.95], [.74, 2.25], [.72, 2.5], [.5, 2.75], [0, 2.8]]), n = 8, p = g.attributes.position; sw(g, 'bark', i => [(Math.atan2(p.getX(i), p.getZ(i)) / 6.2832 + .5) * .999, (p.getY(i) - 1.2) / 1.6]); D.push(clean(g)); }
    // capô e caçamba: tora deitada com os anéis à mostra
    for (const [R, n] of [[[[-2.15, 1.55, .3, .5, 2.4], [-1.6, 1.58, .34, .62, 2.6], [-.6, 1.6, .38, .72, 2.6], [.7, 1.6, .38, .72, 2.6], [1.6, 1.56, .35, .66, 2.5], [2.2, 1.52, .32, .58, 2.4]], 28]]) { const g = casca(R, 'bark', n); D.push(clean(casquear(g, dn(n) + 1))); }
    for (const s of [1, -1]) for (const [r, m] of [[1, 'casco'], [.9, 'wood'], [.7, 'casco'], [.64, 'wood'], [.42, 'casco'], [.36, 'wood'], [.16, 'casco']]) { const g = new THREE.CylinderGeometry(1, 1, .012, dn(26)); g.rotateX(Math.PI / 2); g.scale((s > 0 ? .58 : .5) * r, .32 * r, 1); g.translate(0, s > 0 ? 1.52 : 1.55, s > 0 ? 2.2 + (1 - r) * .03 : -2.15 - (1 - r) * .03); D.push(clean(sw(g, m))); }
    // raízes viram para-lamas
    for (const s of [1, -1]) for (const [k, z] of [[1, 1.55], [-1, -1.5]]) { D.push(galho([[s * .5, 1.5, k * .35], [s * .95, 1.95, z - k * .75], [s * 1.1, 2.0, z], [s * 1.12, 1.72, z + k * .8], [s * 1.02, 1.36, z + k * 1.05]], .24, .07), galho([[s * .5, 1.75, k * .5], [s * .72, 1.98, z - k * .3], [s * .84, 1.9, z + k * .5]], .16, .05)); }
    // para-brisa, janelas e olhos de farol
    const J = (a0, a1, y0, y1, mat, off, nu = 10) => { const g = new THREE.PlaneGeometry(1, 1, dn(nu), dn(6)), p = g.attributes.position, raio = curve([[1.65, .9], [1.95, .8], [2.25, .74], [2.5, .72]]); for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, y = y0 + (y1 - y0) * v, a = (a0 + (a1 - a0) * u), r = raio(y) * 1.07 + off; p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r); } g.computeVertexNormals(); return clean(sw(g, mat)); };
    for (const [a, w] of [[0, .62], [Math.PI / 2, .46], [-Math.PI / 2, .46], [Math.PI, .4]]) D.push(J(a - w - .06, a + w + .06, 1.92, 2.5, 'casco', 0), J(a - w, a + w, 1.97, 2.45, 'black', .012));
    pair(s => { const l = dome(.15, .07); l.translate(s * .36, 1.63, 2.24); D.push(l, cyl(.185, .16, .1, s * .36, 1.63, 2.21, 'casco', 'z', 20), box(.12, .1, .02, s * .32, 1.66, -2.2, 'tail')); });
    D.push(casca([[2.2, 1.43, .02, .06], [2.27, 1.43, .05, .08], [2.34, 1.43, .02, .04]], 'red', 14)); // nariz de joaninha
    // galhos com escapamento na ponta
    pair(s => D.push(galho([[s * .55, 2.0, -.55], [s * .95, 2.2, -.9], [s * 1.12, 2.7, -1.05]], .13, .075), cyl(.075, .075, .3, s * 1.12, 2.82, -1.05, 'chrome', 'y'), cyl(.058, .058, .02, s * 1.12, 2.97, -1.05, 'gap', 'y')));
    // copa: balança com o vento; folhas soltas por cima dos tufos
    const CP = [], CD = []; let sem = 11; const R = () => (sem = sem * 16807 % 2147483647) / 2147483647, T = [[0, 3.1, 0, .78], [.62, 2.88, .28, .5], [-.62, 2.9, .22, .52], [.5, 2.95, -.5, .5], [-.5, 2.92, -.52, .52], [0, 2.86, .68, .46], [0, 2.9, -.82, .46], [.3, 3.3, .2, .46], [-.32, 3.32, -.1, .48]].map(([x, y, z, r]) => [x * 1.45, 2.85 + (y - 2.85) * 1.35, z * 1.45, r * 1.38]), fq = Math.round(95 * DET * DET), lp = [], li = [];
    for (const [x, y, z, r] of T) { const g = new THREE.IcosahedronGeometry(r, DET > 1 ? 4 : 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, c = p.getZ(i) / r, k = 1 + .07 * Math.sin(a * 9 + x * 5) * Math.sin(b * 8) + .06 * Math.sin(c * 11 + b * 6); p.setXYZ(i, x + a * r * k, y + b * r * k * .82, z + c * r * k); } g.computeVertexNormals(); CP.push(clean(sw(g, 'plastic')));
      for (let i = 0; i < fq; i++) { const u = R() * 2 - 1, f = R() * 6.2832, q = Math.sqrt(1 - u * u), n = new THREE.Vector3(q * Math.cos(f), u, q * Math.sin(f)), c = new THREE.Vector3(x + n.x * r * 1.03, y + n.y * r * .86, z + n.z * r * 1.03), e = new THREE.Vector3(R() - .5, R() - .5, R() - .5).cross(n).normalize(), h = n.clone().multiplyScalar(.55).add(new THREE.Vector3(0, -.35, 0)).addScaledVector(e.clone().cross(n), .7).normalize(), w = .05 + R() * .03, o = lp.length / 3; for (const [a, b] of [[0, -1], [1, .1], [0, 1.5], [-1, .1]]) { const v = c.clone().addScaledVector(e, a * w).addScaledVector(h, b * w * 1.25); lp.push(v.x, v.y, v.z); } li.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      for (let i = 0; i < 3; i++) { const f = R() * 6.28, b = R() * .9 - .35; CD.push(esfera(x + Math.cos(f) * r * 1.0, y + b * r * .8, z + Math.sin(f) * r * 1.0, .065, .065, .065, 'red', 9)); } }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); g.setIndex(li); g.computeVertexNormals(); CP.push(clean(sw(g, 'plastic'))); }
    return { paint: [CP.shift()], detail: D, vivo: [{ tipo: 'copa', p: CP, d: CD, pivo: [0, 2.5, 0] }] };
  },
  trex: () => {
    const P = [], D = [], BP = [], BD = [];
    P.push(casca([[-2.95, 1.62, .015, .015], [-2.6, 1.42, .09, .09], [-2.1, 1.17, .19, .19], [-1.55, 1.0, .32, .36], [-.9, .95, .42, .57], [-.1, .97, .45, .64], [.6, 1.03, .45, .56], [1.1, 1.22, .4, .4], [1.45, 1.46, .32, .3], [1.65, 1.62, .2, .22]], 'plastic', 30),
      casca([[1.1, 1.74, .1, .12], [1.28, 1.79, .27, .27], [1.55, 1.82, .33, .34, 2.6], [1.85, 1.8, .29, .34, 3], [2.15, 1.74, .2, .28, 3.2], [2.5, 1.7, .165, .25, 3.2], [2.75, 1.67, .12, .18, 2.8], [2.84, 1.65, .01, .03]], 'plastic', 30));
    D.push(casca([[-1.5, .84, .22, .3], [-.8, .74, .28, .5], [0, .73, .3, .57], [.7, .82, .34, .48], [1.15, 1.04, .32, .33], [1.4, 1.28, .24, .24]], 'cream', 26), box(.42, .012, 1.0, 0, 1.535, 2.15, 'red'));
    // mandíbula: abre quando acelera
    BP.push(casca([[1.45, 1.45, .1, .2], [1.65, 1.43, .13, .3, 3], [2.1, 1.43, .095, .265, 3], [2.5, 1.45, .075, .21, 3], [2.68, 1.46, .01, .05]], 'plastic', 26)); BD.push(casca([[1.6, 1.52, .02, .18], [1.9, 1.53, .035, .15], [2.3, 1.535, .03, .12], [2.46, 1.54, .01, .04]], 'magenta', 14), casca([[1.5, 1.35, .05, .15], [1.8, 1.345, .05, .22], [2.3, 1.365, .04, .18], [2.5, 1.4, .01, .05]], 'cream', 18));
    pair(s => { for (let i = 0; i < 8; i++) { const z = 1.82 + i * .115, x = s * (.3 - .012 * i - (i > 5 ? (i - 5) * .035 : 0)), h = .12 - (i % 2) * .03; D.push(cone(x, 1.575, z, .032, h, 'white', -1)); if (i < 7) BD.push(cone(x * .88, 1.5, z - .05, .028, h * .8, 'white')); }
      // olhos, sobrancelha, narina
      D.push(esfera(s * .3, 1.96, 1.72, .07, .085, .095, 'yellow'), esfera(s * .345, 1.965, 1.755, .028, .055, .035, 'gap', 10), esfera(s * .11, 1.8, 2.66, .025, .02, .035, 'gap', 8)); P.push(casca([[1.5, 2.07, .01, .03], [1.62, 2.07, .045, .07], [1.82, 2.03, .035, .05], [1.92, 1.99, .01, .02]], 'plastic', 12).translate(s * .28, 0, 0));
      // bracinhos com garras
      D.push(); const br = (a, b, r0, r1) => { const g = galho([a, [(a[0] + b[0]) / 2 + s * .03, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], r0, r1, 8); return clean(sw(g, 'plastic')); }; P.push(br([s * .4, 1.14, 1.05], [s * .54, .98, 1.3], .1, .07), br([s * .54, .98, 1.3], [s * .46, 1.0, 1.58], .065, .045)); for (const k of [-.03, .03]) D.push(bar([s * .46 + k, 1.0, 1.58], [s * .46 + k * 1.4, .95, 1.66], .014, 'white'));
      // coxas e patas viram para-lamas
      P.push(casca([[-1.85, .78, .05, .1], [-1.65, .9, .2, .2], [-1.2, 1.0, .2, .26, 2.6], [-.75, .93, .2, .2], [-.55, .82, .05, .1]], 'plastic', 20).translate(s * .8, 0, 0), casca([[.6, .86, .04, .08], [.8, .93, .12, .16], [1.15, .99, .11, .2, 2.6], [1.5, .9, .12, .16], [1.68, .8, .03, .07]], 'plastic', 18).translate(s * .78, 0, 0)); for (const k of [-.1, 0, .1]) D.push(cone(s * .78 + k, .74, 1.7, .035, .1, 'white', 1));
      D.push(dome(.1, .05).translate(s * .5, .62, 1.72), cyl(.12, .1, .1, s * .5, .62, 1.68, 'black', 'z', 18), box(.2, .07, .03, s * .5, .62, -1.78, 'tail'), cyl(.06, .06, .3, s * .3, .42, -1.8, 'chrome', 'z'), cyl(.047, .047, .302, s * .3, .42, -1.806, 'gap', 'z'), box(.06, .1, 1.3, s * .84, .4, 0, 'chrome')); });
    // espinhos do pescoço à cauda
    const dorso = curve([[-2.8, 1.58], [-2.1, 1.35], [-1.55, 1.31], [-.9, 1.36], [-.6, 1.38]]); for (let i = 0; i < 9; i++) { const z = -2.65 + i * .25, h = .1 + .16 * Math.sin((i + 1) / 10 * Math.PI); D.push(cone(0, dorso(z) - .02, z, h * .6, h, 'orange', 1, .35)); } for (const [z, y] of [[.75, 1.46], [.98, 1.6], [1.18, 1.84], [1.4, 2.06]]) D.push(cone(0, y - .03, z, .1, .2, 'orange', 1, .35));
    // listras do lombo
    for (const z of [-1.9, -1.5, -1.1, -.7]) pair(s => { const g = new THREE.TorusGeometry(1, .035, 5, dn(10), .9); g.rotateZ(.5); const e = curve([[-2.1, .2], [-1.55, .345], [-.9, .575], [-.1, .65]])(z), y = curve([[-2.1, 1.17], [-1.55, 1.0], [-.9, .95], [-.1, .97]])(z), h = curve([[-2.1, .2], [-1.55, .33], [-.9, .43]])(z); g.scale(s * e * 1.0, h * 1.0, 1.6); g.translate(0, y, z); D.push(clean(sw(g, 'black'))); });
    // cabine nas costas, chassi
    D.push(casca([[-.62, 1.3, .03, .12], [-.4, 1.38, .14, .3], [0, 1.44, .2, .36], [.32, 1.44, .17, .31], [.6, 1.4, .03, .14]], 'glass', 26), box(1.3, .12, 3.3, 0, .38, 0, 'plastic'), box(1.5, .1, .1, 0, .46, 1.72, 'chrome'), box(1.5, .1, .1, 0, .46, -1.76, 'chrome'), cyl(.05, .05, 1.6, 0, .42, 1.15, 'steel', 'x'), cyl(.05, .05, 1.6, 0, .42, -1.2, 'steel', 'x')); { const g = new THREE.TorusGeometry(.36, .03, dn(6), dn(16), Math.PI); g.translate(0, 1.36, -.1); D.push(clean(sw(g, 'chrome'))); }
    D.push(box(.34, .09, .02, 0, .6, -1.74, 'plate')); return { paint: P, detail: D, vivo: [{ tipo: 'boca', p: BP, d: BD, pivo: [0, 1.5, 1.55] }] };
  },
  rugido: () => { const M = [], b = roadCar({
    z0: -2.5, z1: 2.5, zf: 1.52, zr: -1.42, R: .375, Ra: .43, floor: .18, flare: .05, n: 3, tuck: .1, NZ: 54,
    plan: [[-2.5, .8], [-2.35, .88], [-1.5, .97], [-.9, .96], [-.1, .87], [.8, .9], [1.6, .94], [2.25, .9], [2.42, .85], [2.5, .8]],
    bot: [[-2.5, .4], [-2.1, .27], [2.1, .23], [2.5, .3]],
    sh: [[-2.5, .84], [-2.1, .95], [-1.4, .99], [-.6, .87], [.3, .81], [1.5, .84], [2.3, .8], [2.5, .7]],
    top: [[-2.5, .95], [-2.2, 1.04], [-1.3, 1.06], [0, .96], [1.0, .96], [2.0, .91], [2.38, .86], [2.5, .76]],
    crease: z => .68 + (z < -.3 ? (-z - .3) * .05 : 0),
    cab: { z0: -2.25, z1: .72, y0: .92, y1: 1.33, wb: .8, wr: .58, n: 5, top: [[-2.25, 1.0], [-1.7, 1.13], [-1.0, 1.29], [-.5, 1.345], [-.2, 1.33], [.02, 1.27], [.72, .92]], plan: [[-2.25, .84], [-1, .98], [-.2, 1], [.72, .94]] },
    detail: A => {
      A.front([[-.69, .985], [.69, .985], [.54, 1.25], [-.54, 1.25]], { mirror: false, mat: 'glass', nu: 12, nv: 8 }); A.up([[-.5, -1.95], [.5, -1.95], [.46, -1.0], [-.46, -1.0]], { mirror: false, mat: 'glass', nu: 10, nv: 10 }); A.side([[.42, 1.0], [-.72, 1.0], [-.66, 1.25], [-.02, 1.245]], { mat: 'glassS', nu: 10, nv: 6 });
      // frente de grade cheia com faróis escondidos
      A.front(q4(-.8, .8, .55, .76), { mirror: false, mat: 'grille', nu: 18, nv: 4, off: .008 }); for (const y of [.54, .765]) A.front(q4(-.82, .82, y, y + .018), { mirror: false, mat: 'chrome', nu: 16, nv: 1, off: .02 }); A.front(q4(-.012, .012, .55, .76), { mirror: false, mat: 'chrome', nu: 1, nv: 3, off: .02 }); A.front(q4(.5, .74, .6, .71), { mat: 'lampA', nu: 8, nv: 5, round: .25, off: .018 });
      A.front(q4(-.86, .86, .4, .49), { mirror: false, mat: 'chrome', nu: 18, nv: 3, off: .05 }); A.front(q4(-.5, .5, .28, .37), { mirror: false, mat: 'grille', nu: 10, nv: 2, off: .012 });
      // chamas laranja e amarelas lambendo os lados e o capô
      for (const [m, k, o] of [['orange', 1, .005], ['yellow', .68, .008]]) { for (const [z0, y0, w, z1, y1] of [[1.07, .8, .05, .0, .83], [1.05, .7, .07, -.45, .77], [1.03, .6, .07, -.75, .66], [1.05, .49, .06, -.3, .5], [1.05, .4, .05, -.62, .39]]) { const zk = z0 + (z1 - z0) * k; A.side([[z0, y0 - w * k], [(z0 + zk) / 2, (y0 + y1) / 2 - w * k * .9], [(z0 + zk) / 2, (y0 + y1) / 2 + w * k * .7], [z0, y0 + w * k]], { mat: m, nu: 8, nv: 2, off: o }); A.side([[(z0 + zk) / 2, (y0 + y1) / 2 - w * k * .9], [zk, y1 - .003], [zk, y1 + .003], [(z0 + zk) / 2, (y0 + y1) / 2 + w * k * .7]], { mat: m, nu: 8, nv: 2, off: o }); } for (const [x, z1] of [[.72, .95], [.56, .7]]) A.up([[x - .07 * k, 2.3], [x + .07 * k, 2.3], [x + .004, 2.3 + (z1 - 2.3) * k], [x - .004, 2.3 + (z1 - 2.3) * k]], { mat: m, nu: 3, nv: 10, off: o }); }
      A.up(q4(-.4, .4, .84, 1.72), { mirror: false, mat: 'gap', nu: 6, nv: 6, off: .006 }); A.cut([[.66, 1.0], [.68, 1.8], [.66, 2.35]]); A.wipers(.985, .6);
      A.rear(q4(-.84, .84, .64, .85), { mirror: false, mat: 'black', nu: 16, nv: 3, off: .006 }); A.rear(q4(.16, .78, .68, .81), { mat: 'tail', nu: 8, nv: 3, off: .014, round: .12 }); A.rear(q4(-.84, .84, .44, .55), { mirror: false, mat: 'chrome', nu: 16, nv: 3, off: .05 });
      A.line(.52, .3, .56, .97); A.line(-.74, .32, -.8, 1.0); A.side(q4(-.66, -.5, .84, .87), { mat: 'chrome', nu: 3, nv: 1, off: .022 });
      const g = new THREE.BoxGeometry(1.64, .05, .26, 10, 1, 2); g.rotateX(.2); g.translate(0, 1.13, -2.36); A.P.push(clean(sw(g, 'plastic'))); pair(s => A.D.push(box(.05, .12, .12, s * .6, 1.07, -2.32, 'black')));
      // motor exposto: bloco em V, cabeçotes, compressor, correia e corneta de três bocas
      M.push(box(.44, .22, .72, 0, .98, 1.26, 'housing'), box(.36, .1, .66, 0, 1.14, 1.24, 'rim')); pair(s => { M.push(box(.17, .13, .7, s * .29, 1.08, 1.26, 'chrome', 0, 0, -s * .6)); for (let i = 0; i < 4; i++) { const z = 1.0 + i * .175; M.push(cyl(.02, .02, .1, s * .33, 1.17, z, 'red', 'y', 8)); const t = galho([[s * .34, 1.0, z], [s * .56, 1.08, z - .02], [s * .74, 1.02, z - .1], [s * .8, .93, z - .16]], .035, .035, 9); M.push(clean(sw(t, 'chrome'))); } });
      M.push(box(.3, .2, .56, 0, 1.28, 1.24, 'chrome')); for (let i = 0; i < 9; i++) M.push(box(.315, .18, .018, 0, 1.285, 1.0 + i * .06, 'steel')); M.push(cyl(.1, .1, .07, 0, 1.28, 1.6, 'rimDark', 'z', 20), cyl(.13, .13, .07, 0, 1.0, 1.66, 'rimDark', 'z', 20), box(.022, .3, .05, .11, 1.14, 1.63, 'rubber', 0, 0, .1), box(.022, .3, .05, -.11, 1.14, 1.63, 'rubber', 0, 0, -.1), cyl(.045, .045, .09, 0, 1.28, 1.62, 'chrome', 'z', 14));
      M.push(box(.4, .05, .42, 0, 1.4, 1.22, 'housing'), casca([[.98, 1.47, .05, .17, 4], [1.1, 1.49, .08, .2, 5], [1.36, 1.5, .095, .215, 6], [1.44, 1.5, .095, .215, 6]], 'red', 24), box(.4, .16, .02, 0, 1.5, 1.435, 'gap')); for (const x of [-.125, 0, .125]) M.push(cyl(.055, .055, .03, x, 1.5, 1.445, 'chrome', 'z', 16), cyl(.046, .046, .032, x, 1.5, 1.448, 'gap', 'z', 16), box(.085, .012, .034, x, 1.5, 1.45, 'yellow'));
      // escapamento lateral
      pair(s => A.D.push(bar([s * .84, .3, .98], [s * .93, .24, .8], .055, 'chrome'), bar([s * .94, .23, .84], [s * .95, .23, -.86], .058, 'chrome'), cyl(.045, .045, .02, s * .95, .23, -.868, 'gap', 'z')));
      mirrors(A, .8, 1.02, .34, .85); plates(A, 0, .6);
    } }); b.vivo = [{ tipo: 'motor', p: [], d: M, pivo: [0, 0, 0] }]; return b; },
  fagulha: () => roadCar({
    z0: -2.35, z1: 2.35, zf: 1.42, zr: -1.42, R: .35, Ra: .4, floor: .15, flare: .06, n: 3, tuck: .05, NZ: 54,
    plan: [[-2.35, .84], [-2.2, .9], [-1.5, .96], [-.8, .93], [0, .9], [.8, .92], [1.5, .95], [2.05, .9], [2.25, .84], [2.35, .76]],
    bot: [[-2.35, .4], [-2.1, .28], [2.05, .24], [2.35, .38]],
    sh: [[-2.35, .88], [-1.4, .92], [-.6, .84], [.4, .78], [1.4, .78], [2.0, .67], [2.35, .55]],
    top: [[-2.35, 1.0], [-1.4, 1.02], [-.2, .96], [.85, .94], [1.6, .87], [2.1, .74], [2.35, .6]],
    crease: z => .72 - z * .02,
    cab: { z0: -2.05, z1: 1.0, y0: .9, y1: 1.27, wb: .79, wr: .58, n: 5, top: [[-2.05, .99], [-1.5, 1.1], [-.85, 1.24], [-.35, 1.285], [0, 1.27], [.22, 1.21], [1.0, .9]], plan: [[-2.05, .84], [-1, .98], [0, 1], [1.0, .94]] },
    detail: A => {
      A.front([[-.69, .965], [.69, .965], [.53, 1.2], [-.53, 1.2]], { mirror: false, mat: 'azul', nu: 12, nv: 8 }); for (const x of [-.24, .2]) A.front([[x, .97], [x + .018, .97], [x * .8 + .018, 1.19], [x * .8, 1.19]], { mirror: false, mat: 'white', nu: 1, nv: 5, off: .012 });
      A.side([[.62, .98], [-.42, .98], [-.4, 1.21], [.12, 1.2]], { mat: 'azul', nu: 10, nv: 6 }); A.side([[-.5, .98], [-1.12, 1.0], [-.82, 1.16], [-.48, 1.205]], { mat: 'azul', nu: 6, nv: 5 }); A.up([[-.46, -1.72], [.46, -1.72], [.42, -.98], [-.42, -.98]], { mirror: false, mat: 'glass', nu: 10, nv: 8 });
      A.up(q4(-.5, .5, -.82, .06), { mirror: false, mat: 'purple', nu: 10, nv: 8, off: .006 });
      // farol-máscara azul de ponta a ponta
      A.front([[.34, .5], [.8, .52], [.82, .64], [.3, .59]], { mat: 'azul', nu: 12, nv: 5, off: .016 }); A.side(q4(1.98, 2.3, .52, .62), { mat: 'azul', nu: 6, nv: 4, off: .012 }); for (const x of [.48, .66]) A.front(q4(x - .045, x + .045, .53, .6), { mat: 'lampR', nu: 6, nv: 6, round: 1, off: .03 }); A.front(q4(-.34, .34, .4, .48), { mirror: false, mat: 'grille', nu: 10, nv: 3, off: .014 });
      // capô: placa branca com o 7, moldura azul, riscos rosa
      A.up([[-.36, 2.0], [.36, 2.0], [.3, 1.44], [-.3, 1.44]], { mirror: false, mat: 'white', nu: 6, nv: 8, off: .005 }); A.up([[-.19, 1.97], [.19, 1.97], [.17, 1.47], [-.17, 1.47]], { mirror: false, mat: 'numero', nu: 6, nv: 8, off: .01 }); A.up([[-.3, 1.42], [.3, 1.42], [.4, 1.02], [-.4, 1.02]], { mirror: false, mat: 'cyan', nu: 8, nv: 5, off: .005 });
      for (const [x, m] of [[.5, 'magenta'], [.6, 'purple'], [.68, 'cyan']]) A.up([[x - .1, 2.02], [x - .055, 2.02], [x + .05, 1.05], [x, 1.05]], { mat: m, nu: 1, nv: 12, off: .005 });
      // lateral: risca azul, número, nome e diagonais roxas e rosas atrás
      A.side([[.9, .7], [-.72, .7], [-.72, .735], [.9, .735]], { mat: 'cyan', nu: 14, nv: 1, off: .006 }); for (const [a, b, l] of [[.9, .58, 1], [.55, -.72, 0]]) { const m = l ? 'numero' : 'nome', y0 = .51, y1 = .69; A.side([[a, y0], [b, y0], [b, y1], [a, y1]], { mat: m, nu: 12, nv: 4, off: .008, lados: [1] }); A.side([[b, y0], [a, y0], [a, y1], [b, y1]], { mat: m, nu: 12, nv: 4, off: .008, lados: [-1] }); }
      A.side([[.92, .47], [-.8, .47], [-.8, .495], [.92, .495]], { mat: 'magenta', nu: 14, nv: 1, off: .006 }); for (const [z, w, m] of [[-.76, .07, 'cyan'], [-.86, .09, 'magenta'], [-.98, .2, 'purple']]) A.side([[z, .74], [z - w, .74], [z - w - .2, .93], [z - .2, .93]], { mat: m, nu: 3, nv: 5, off: .006 });
      A.side([[-1.9, .46], [-2.3, .46], [-2.3, .92], [-1.72, .9]], { mat: 'purple', nu: 8, nv: 8, off: .005 }); for (const [z, m] of [[-1.92, 'plastic'], [-2.06, 'magenta'], [-2.2, 'plastic']]) A.side([[z, .5], [z - .05, .5], [z + .1, .88], [z + .15, .88]], { mat: m, nu: 1, nv: 5, off: .009 });
      // aerofólio dianteiro, saias recortadas e asa traseira alta
      { const g = new THREE.BoxGeometry(1.96, .04, .62, 12, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z - (z > 0 ? .1 * (x / .98) ** 4 : 0)); } g.computeVertexNormals(); g.translate(0, .17, 2.3); A.D.push(clean(sw(g, 'purple'))); } pair(s => { A.D.push(box(.035, .17, .5, s * .96, .24, 2.22, 'purple'), box(.2, .26, .3, s * .58, .3, 2.14, 'purple'), box(.07, .17, .72, s * .945, .27, .5, 'purple'), box(.07, .17, .5, s * .945, .27, -.68, 'purple'), box(.07, .07, .5, s * .945, .32, -.1, 'purple'));
        A.D.push(box(.05, .5, .62, s * .88, 1.3, -2.26, 'black', .12), box(.05, .12, .2, s * .88, 1.56, -2.42, 'black'), bar([s * .4, .98, -2.1], [s * .4, 1.34, -2.28], .03, 'purple'), cyl(.05, .05, .2, s * .32, .3, -2.32, 'chrome', 'z'), cyl(.04, .04, .202, s * .32, .3, -2.325, 'gap', 'z')); }); A.D.push(box(1.74, .045, .42, 0, 1.38, -2.3, 'black', .16), box(1.74, .05, .03, 0, 1.45, -2.5, 'magenta', .16));
      A.rear(q4(-.8, .8, .66, .86), { mirror: false, mat: 'black', nu: 14, nv: 3, off: .006 }); A.rear(q4(.36, .78, .7, .82), { mat: 'tailA', nu: 7, nv: 4, off: .014 }); A.rear(q4(-.78, .78, .36, .5), { mirror: false, mat: 'purple', nu: 12, nv: 3, off: .01 }); A.line(.66, .28, .7, .96); A.line(-.5, .28, -.5, .96); A.cut([[.66, 1.0], [.64, 1.6], [.56, 2.1]]);
      mirrors(A, .78, 1.0, .5, .85); plates(A, 0, .58);
    } }),
};

export const CARS = SPECS;
const cache = {};
function parts(id, fino) {
  const ch = id + (fino ? '+' : ''); if (cache[ch]) return cache[ch]; DET = fino ? 1.6 : 1;
  const c = CARS.find(c => c.id === id), b = SPEC[id]();
  if (fino && !c.moto && !c.rim.disc && !c.rim.lugs) for (const w of c.w) for (const s of [1, -1]) { // pinça e disco de freio ventilado atrás dos raios
    const r = c.R * (c.rim.rim || .7), h = w[2] / 2, t = new THREE.TorusGeometry(r * .6, r * .13, 10, 16, 1.15); t.rotateZ(.2); t.rotateY(Math.PI / 2); t.scale(1.1, 1, 1); t.translate(s * (w[0] + h * .3), c.R, w[1]); b.detail.push(clean(sw(t, 'red'))); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832; b.detail.push(cyl(r * .03, r * .03, .012, s * (w[0] + h * .31), c.R + Math.sin(a) * r * .5, w[1] + Math.cos(a) * r * .5, 'gap', 'x', 6)); } }
  const res = cache[ch] = {
    paint: mergeGeometries(b.paint.map(clean)), detail: mergeGeometries(b.detail.map(clean)),
    wheels: c.w.map((w, i) => { const r = wheel(c.R, w[2], i && c.rim2 || c.rim); return c.moto ? mergeGeometries([r, r.clone().rotateY(Math.PI)]) : r; }),
    asas: b.asas?.map(a => ({ p: mergeGeometries(a.p), d: mergeGeometries(a.d) })), trem: b.trem && mergeGeometries(b.trem), vivo: b.vivo?.map(v => ({ ...v, p: v.p?.length && mergeGeometries(v.p.map(clean)), d: mergeGeometries(v.d.map(clean)) })),
  }; DET = 1; return res;
}
// piloto deitado no tanque, mãos no guidão e pés nas pedaleiras; k = quanto pendura para dentro da curva
const MONTA = k => ({ hip: [-.07 * k, -.02, -.44], hr: [.5, 0, .08 * k], tr: [.78, .05 * k, .06 * k], cr: [-.98, -.12 * k, -.14 * k], L: [.31, -.2, .4], R: [-.31, -.2, .4], fL: [.215, .34 - .02 * k, -.4], fR: [-.215, .34 + .02 * k, -.4], guid: [[.27, .885, .385], [-.27, .885, .385]], y: 0, g: 0 });
let blobTex;
function blob() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = Math.max(0, Math.abs(i - 31.5) / 32 - .5) * 2, v = Math.max(0, Math.abs(j - 63.5) / 64 - .68) * 3.1, d = Math.min(1, Math.hypot(u, v)); im.data[(j * 64 + i) * 4 + 3] = 205 * (1 - d) ** 1.6; }
  x.putImageData(im, 0, 0); return blobTex = new THREE.CanvasTexture(c);
}
// monta um carro; frente = +Z
export function makeCar(id, color, fancy = true) {
  const c = CARS.find(c => c.id === id), p = parts(id, fancy), g = new THREE.Group(), body = new THREE.Group();
  const doida = color === DOIDA, paint = doida ? pinturaDoida(id, c) : fancy ? new THREE.MeshPhysicalMaterial({ color, side: THREE.DoubleSide, metalness: .55, roughness: .32, clearcoat: 1, clearcoatRoughness: .03 })
    : new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, metalness: .3, roughness: .22 }); if (c.folha && !doida) { paint.metalness = 0; paint.roughness = .78; if (fancy) { paint.clearcoat = .12; paint.clearcoatRoughness = .6; } }
  const m = new THREE.Mesh(p.paint, paint), d = new THREE.Mesh(p.detail, detailMaterial());
  if (!doida) liga(paint, fancy && !c.folha ? metalica : null, fancy && !c.folha ? 'metal' : ''); liga(detailMaterial());
  m.castShadow = d.castShadow = true; body.add(m, d); g.add(body);
  // partes que se mexem: boca do T-Rex, motor tremendo, copa balançando
  const vivos = (p.vivo || []).map(v => { const o = new THREE.Group(); o.position.set(...v.pivo); for (const [q, t] of [[v.p, paint], [v.d, detailMaterial()]]) if (q) { const e = new THREE.Mesh(q, t); e.position.set(-v.pivo[0], -v.pivo[1], -v.pivo[2]); e.castShadow = true; o.add(e); } body.add(o); return { o, tipo: v.tipo, p: v.pivo }; }); let fv = 0;
  const vive = (f, dt) => { if (!vivos.length) return; fv += (f - fv) * Math.min(1, dt * (f > fv ? 9 : 3)); const t = tempo.value; for (const { o, tipo, p } of vivos) { if (tipo === 'boca') o.rotation.x = .1 + .42 * fv + .03 * Math.sin(t * 2.2) + .05 * fv * Math.sin(t * 31); else if (tipo === 'motor') { o.position.set(Math.sin(t * 47) * .004 * (1 + fv * 1.6), p[1] + Math.sin(t * 61) * .003 * (1 + fv * 1.6), 0); o.rotation.z = Math.sin(t * 39) * .006 * (1 + fv * 2); } else { o.rotation.z = Math.sin(t * 1.7) * .02 + Math.sin(t * 6.3) * .012 * fv; o.rotation.x = Math.sin(t * 1.3 + 1) * .015 - .05 * fv; } } }; vive(0, 1);
  const wheels = [], trem = new THREE.Group(), asas = []; let ab = 1, rec = 0;
  if (c.jato) { body.add(trem); trem.add(new THREE.Mesh(p.trem, detailMaterial())); p.asas.forEach((a, i) => { const s = i ? -1 : 1, o = new THREE.Group(); o.position.set(s * .98, 0, -.38); for (const [q, t] of [[a.p, paint], [a.d, detailMaterial()]]) { const e = new THREE.Mesh(q, t); e.position.set(-s * .98, 0, .38); e.castShadow = true; o.add(e); } body.add(o); asas.push(o); }); }
  c.w.forEach((w, i) => { for (const s of c.moto ? [1] : [1, -1]) { const st = new THREE.Group(), me = new THREE.Mesh(p.wheels[i], detailMaterial()); if (s < 0) me.rotation.y = Math.PI; me.castShadow = !!c.rim.lugs || id === "raio"; const spin = new THREE.Group(); spin.add(me); st.add(spin); st.position.set(s * w[0], c.R, w[1]); (c.jato ? trem : c.moto ? body : g).add(st); wheels.push({ st, spin, front: i === 0 }); } });
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(c.wid + (c.moto ? .25 : .8), c.len + (c.moto ? .5 : 1)), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, color: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.renderOrder = 1; g.add(sh);
  let cav = null; if (c.moto) { cav = makePiloto(doida ? '#e8a30c' : color, 'FAÍSCA', 7, 0); body.add(cav.group); cav.lado = 9; }
  const inclina = (a, st) => { const k = Math.max(-1, Math.min(1, a / .6)); if (!cav || Math.abs(k - cav.lado) < .02) return; cav.lado = k; cav.posa(MONTA(k)); }; inclina(0);
  const fogo = escape(id); body.add(fogo); const enf = doida && enfeites(id, c, wheels); if (enf) { (c.jato ? body : g).add(enf.g); if (c.jato) g.add(enf.pl); }
  const som = c.jato && fancy ? barreira() : null; if (som) g.add(som);
  // caça: u = fração da velocidade máxima. Decola um palmo do chão, recolhe o trem e fecha as asas
  const voa = (u, dt) => { if (!c.jato) return 0; const S = (a, b) => { const k = Math.max(0, Math.min(1, (u - a) / (b - a))); return k * k * (3 - 2 * k); }, f = Math.min(1, dt * 3.5); ab += (1 - S(.35, .9) - ab) * f; rec += (S(.22, .4) - rec) * f; asas.forEach((o, i) => { o.rotation.y = (i ? -1 : 1) * (1 - ab) * .82; }); trem.scale.y = Math.max(.02, 1 - rec); trem.position.y = .72 * (1 - trem.scale.y); trem.visible = rec < .97; if (som) som.anda(dt); return rec * .42; };
  return { group: g, body, wheels, paint, spec: c, cavaleiro: cav?.group, inclina, voa, estaciona: () => asas.forEach((o, i) => { o.rotation.y = (i ? -1 : 1) * .82; }), estrondo: () => som?.dispara(), reflete: (s, tudo) => { reflete(paint, s); if (tudo) reflete(detailMaterial(), s); }, acelera: (f, dt) => { fogo.forca(f, dt); vive(f, dt); if (enf) enf.anda(); }, setColor: v => paint.color.set(v), dispose() { cav?.dispose(); som?.fim(); fogo.fim(); if (enf) enf.fim(); paint.dispose(); sh.geometry.dispose(); sh.material.dispose(); } };
}
