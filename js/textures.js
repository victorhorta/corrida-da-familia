// Texturas procedurais (canvas) e carregamento das fotográficas
import * as THREE from 'three';
export const rng = (s = 1) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, per = 0) { // ruído de valor; per = período para repetir sem emenda
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = per ? n => ((n % per) + per) % per : n => n;
  const A = hash(m(i), m(j)), B = hash(m(i + 1), m(j)), C = hash(m(i), m(j + 1)), D = hash(m(i + 1), m(j + 1));
  return A + (B - A) * a + (C - A) * b + (A - B - C + D) * a * b;
}
export const fbm = (x, y, o = 4, per = 0) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, per); x *= 2; y *= 2; per *= 2; a *= .5; } return s; };
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function tex(c, { srgb = true, rx = 1, ry = 1, an = 8 } = {}) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const memo = {}, once = (k, f) => memo[k] ||= f();
export const load = (url, o) => once(url, () => new Promise((ok) => new THREE.TextureLoader().load(url, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (o?.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, () => { const [c, x] = cv(4); x.fillStyle = o?.srgb === false ? '#8080ff' : '#59713a'; x.fillRect(0, 0, 4, 4); ok(tex(c, o)); })));

function normalFrom(h, n, k) { // mapa de normais a partir de alturas
  const [c, x] = cv(n), im = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n], b = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i], l = Math.hypot(a * k, b * k, 1), q = (j * n + i) * 4; im.data[q] = 127.5 - a * k / l * 127; im.data[q + 1] = 127.5 + b * k / l * 127; im.data[q + 2] = 127.5 + 127 / l; im.data[q + 3] = 255; }
  x.putImageData(im, 0, 0); return tex(c, { srgb: false });
}
export const asphalt = (night, photo) => once('asf' + night, () => { // foto de asfalto + marcas de pneu + faixas pintadas
  const [pc, px] = cv(512); px.drawImage(photo.image, 0, 0, 512, 512); const ph = px.getImageData(0, 0, 512, 512).data, pw = photo.image.width > 8;
  const n = 1024, [c, x] = cv(n), im = x.createImageData(n, n), r = rng(7), base = night ? 50 : 74;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, lane = Math.exp(-(((Math.abs(u - .5) - .1) / .05) ** 2)) * .6 + Math.exp(-(((Math.abs(u - .5) - .3) / .07) ** 2)) * .35;
    const g = ph[((j % 512) * 512 + i % 512) * 4]; let v = base + (pw ? (g - 131) * .8 + (r() - .5) * 12 : (r() - .5) * 34) + (fbm(i / 128, j / 128, 4, 8) - .47) * 36 - lane * 13;
    const q = (j * n + i) * 4; im.data[q] = v * 1.01; im.data[q + 1] = v; im.data[q + 2] = v * (night ? 1.06 : .985); im.data[q + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  // rachaduras e remendos discretos
  x.strokeStyle = 'rgba(15,15,16,.55)'; for (let k = 0; k < 7; k++) { x.lineWidth = 1 + r(); x.beginPath(); let a = r() * n, b = r() * n; x.moveTo(a, b); for (let i = 0; i < 22; i++) { a += (r() - .5) * 26; b += r() * 20 - 4; x.lineTo(a, b); } x.stroke(); }
  // faixas
  x.globalAlpha = .9; x.fillStyle = '#e9e7e0'; x.fillRect(n * .026, 0, n * .0125, n); x.fillRect(n * .9615, 0, n * .0125, n);
  x.fillStyle = night ? '#e8b93a' : '#eceae2'; for (const y of [.06, .56]) x.fillRect(n * .4945, n * y, n * .011, n * .24);
  x.globalAlpha = 1; const d = x.getImageData(0, 0, n, n).data, o = x.getImageData(0, 0, n, n); // desgaste da tinta
  for (let i = 0; i < n * n; i++) if (d[i * 4] > 170 && noise((i % n) / 5, Math.floor(i / n) / 5) > .72) { o.data[i * 4] = o.data[i * 4 + 1] = o.data[i * 4 + 2] = base + 26; }
  x.putImageData(o, 0, 0); return tex(c);
});
export const asphaltN = () => once('asfN', () => { const n = 256, h = new Float32Array(n * n), r = rng(3); for (let i = 0; i < n * n; i++) h[i] = r() * .5 + noise((i % n) / 4, Math.floor(i / n) / 4, 64); return normalFrom(h, n, .55); });
export const ground = (kind) => once('gr' + kind, () => { // areia | terra | calçada
  const n = 512, [c, x] = cv(n), im = x.createImageData(n, n), r = rng(11), C = { areia: [226, 200, 154], terra: [150, 116, 84], calcada: [96, 97, 102] }[kind];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let v = .82 + fbm(i / 64, j / 64, 5, 8) * .34 + (r() - .5) * .14;
    if (kind === 'areia') v += Math.sin((j + fbm(i / 64, j / 64, 3, 8) * 90) / n * Math.PI * 2 * 16) * .025;
    if (kind === 'calcada') { const a = i % 64, b = j % 64; if (a < 2 || b < 2) v *= .62; else v *= .93 + hash(i >> 6, j >> 6) * .14; }
    const q = (j * n + i) * 4; for (let k = 0; k < 3; k++) im.data[q + k] = C[k] * v; im.data[q + 3] = 255;
  }
  x.putImageData(im, 0, 0); return tex(c);
});
export const curb = () => once('curb', () => { const [c, x] = cv(64, 256), r = rng(5); for (const [y, f] of [[0, '#c41420'], [128, '#ecebe6']]) { x.fillStyle = f; x.fillRect(0, y, 64, 128); } for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(20,20,20,${r() * .16})`; x.fillRect(r() * 64, r() * 256, 1 + r() * 5, 1 + r() * 8); } return tex(c); });
const foliage = (key, w, h, draw) => once(key, () => { const [c, x] = cv(w, h); draw(x, rng(21)); 
  // espalha a cor para fora da máscara, evitando bordas claras
  const im = x.getImageData(0, 0, w, h), d = im.data; let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < .98) { d[i] = d[i] * a + R / n * (1 - a); d[i + 1] = d[i + 1] * a + G / n * (1 - a); d[i + 2] = d[i + 2] * a + B / n * (1 - a); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), w, h); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; });
// obs.: nestas texturas v=0 é o topo do desenho
export const leaves = () => foliage('leaves', 256, 256, (x, r) => { for (let i = 0; i < 420; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 104, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, L = 20 + i / 420 * 30 + r() * 12; x.save(); x.translate(px, py); x.rotate(r() * 6.28); x.fillStyle = `hsl(${82 + r() * 26},${38 + r() * 18}%,${L * .78}%)`; x.beginPath(); x.ellipse(0, 0, 11 + r() * 5, 5 + r() * 2.5, 0, 0, 6.3); x.fill(); x.restore(); } });
export const pine = () => foliage('pine', 256, 256, (x, r) => { x.lineCap = 'round'; for (let b = -5; b <= 5; b++) { const ex = 128 + b * 22, ey = 236 - Math.abs(b) * 9; for (let t = .08; t < 1; t += .035) { const px = 128 + (ex - 128) * t, py = 6 + (ey - 6) * t; for (let k = 0; k < 7; k++) { x.strokeStyle = `hsl(${105 + r() * 28},${28 + r() * 16}%,${12 + r() * 15}%)`; x.lineWidth = 2 + r() * 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - .5) * 34, py + 8 + r() * 20); x.stroke(); } } } });
export const frond = () => foliage('frond', 128, 512, (x, r) => { x.lineCap = 'round'; for (let i = 0; i < 150; i++) { const t = i / 150, y = 8 + t * 490, w = 58 * Math.sin(Math.PI * Math.min(1, .12 + t * .93)) ** .6; for (const s of [-1, 1]) { x.strokeStyle = `hsl(${78 + r() * 24},${42 + r() * 16}%,${20 + r() * 17}%)`; x.lineWidth = 3.4; x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + s * w * .6, y + 6, 64 + s * w, y + 24 + r() * 8); x.stroke(); } } x.strokeStyle = '#8c8a44'; x.lineWidth = 5; x.beginPath(); x.moveTo(64, 4); x.lineTo(64, 508); x.stroke(); });
export const blades = () => foliage('blades', 256, 128, (x, r) => { for (let i = 0; i < 90; i++) { const px = 14 + r() * 228, h = 45 + r() * 78, w = 3 + r() * 3, b = (r() - .5) * 46; x.fillStyle = `hsl(${74 + r() * 26},${34 + r() * 16}%,${22 + r() * 18}%)`; x.beginPath(); x.moveTo(px - w, 128); x.quadraticCurveTo(px - w / 2 + b * .3, 128 - h * .6, px + b, 128 - h); x.quadraticCurveTo(px + w / 2 + b * .3, 128 - h * .6, px + w, 128); x.fill(); } });
export const bark = () => once('bark', () => { const [c, x] = cv(64, 128), r = rng(9); x.fillStyle = '#6e5a46'; x.fillRect(0, 0, 64, 128); for (let i = 0; i < 260; i++) { x.fillStyle = r() > .5 ? 'rgba(30,22,16,.4)' : 'rgba(170,150,125,.25)'; x.fillRect(r() * 64, r() * 128, 1 + r() * 3, 6 + r() * 20); } return tex(c); });
export const crowd = () => once('crowd', () => { const [c, x] = cv(512, 256), r = rng(4); x.fillStyle = '#5c6067'; x.fillRect(0, 0, 512, 256); for (let j = 0; j < 8; j++) { x.fillStyle = '#8c9199'; x.fillRect(0, j * 32 + 27, 512, 5); for (let i = 0; i < 40; i++) { if (r() < .14) continue; const px = i * 12.8 + 6 + r() * 3, py = j * 32 + 10 + r() * 3; x.fillStyle = `hsl(${r() * 360},${40 + r() * 45}%,${35 + r() * 35}%)`; x.beginPath(); x.ellipse(px, py + 12, 5.6, 9, 0, 0, 6.3); x.fill(); x.fillStyle = ['#e9b996', '#c68a62', '#8a5638', '#f0c9a8'][r() * 4 | 0]; x.beginPath(); x.arc(px, py, 3.6, 0, 6.3); x.fill(); x.fillStyle = ['#241a14', '#3b281a', '#d21f2b', '#f2c21a'][r() * 4 | 0]; x.beginPath(); x.arc(px, py - 1.2, 3.7, 3.2, 6.2); x.fill(); } } return tex(c); });
export const checker = () => once('chk', () => { const [c, x] = cv(256, 64); for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { x.fillStyle = (i + j) % 2 ? '#f2f1ec' : '#161618'; x.fillRect(i * 16, j * 16, 16, 16); } return tex(c); });
export const board = (t, bg, fg) => once('b' + t, () => { const [c, x] = cv(512, 128); x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 900 84px "Saira",Arial,sans-serif'; x.fillText(t, 256, 70, 480); x.strokeStyle = fg; x.lineWidth = 5; x.strokeRect(8, 8, 496, 112); return tex(c); });
export const facade = (k) => once('fac' + k, () => { // fachada: [cor, janelas acesas]
  const n = 512, [c, x] = cv(n), [e, y] = cv(n), r = rng(31 + k), W = [['#5a606c', 8, 12, '#18222c'], ['#7c6a5a', 8, 10, '#1a2028'], ['#3c4a60', 12, 16, '#101c2a'], ['#74767c', 6, 12, '#181d24']][k];
  x.fillStyle = W[0]; x.fillRect(0, 0, n, n); y.fillStyle = '#000'; y.fillRect(0, 0, n, n); const a = n / W[1], b = n / W[2];
  for (let j = 0; j < W[2]; j++) { const fl = r(); for (let i = 0; i < W[1]; i++) { const X = i * a + a * .13, Y = j * b + b * .2, w = a * .74, h = b * .62; x.fillStyle = W[3]; x.fillRect(X, Y, w, h); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(X, Y, w, 2);
    if (r() < (fl > .8 ? .55 : .17)) { const warm = r() > .3; y.fillStyle = warm ? `hsl(${32 + r() * 14},85%,${38 + r() * 28}%)` : `hsl(${195 + r() * 20},60%,${40 + r() * 28}%)`; y.fillRect(X, Y, w, h); y.fillStyle = `rgba(0,0,0,${.2 + r() * .35})`; y.fillRect(X, Y + h * .55, w * r(), h * .45); } } }
  return [tex(c, { an: 4 }), tex(e, { an: 4 })];
});
export const glow = () => once('glow', () => { const [c, x] = cv(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.42)'); g.addColorStop(.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c, { srgb: false }); });
