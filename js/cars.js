// Carros: cada carroceria é uma superfície contínua (loft) gerada a partir de curvas,
// com vidros, faróis, grade e frisos projetados por cima dela.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';

// ---------- amostras de material (um único material para tudo que não é pintura) ----------
const SW = {
  tyre:   ['#131314', .92, 0, 0], rim:    ['#c9ced6', .24, 1, 0], rimDark:['#3a3d43', .3, .9, 0],
  plastic:['#121315', .6, 0, 0],  glass:  ['#10171c', .04, .55, 0], chrome:['#e8ecf0', .08, 1, 0],
  lamp:   ['#f4f8ff', .1, .1, 1], tail:   ['#c00814', .2, 0, .75],  plate: ['#e9ecee', .5, 0, 0],
  carbon: ['#1b1d20', .35, .3, 0], amber: ['#ff8a00', .25, 0, .35], white: ['#f3f3f0', .22, 0, 0],
  housing:['#4b5058', .15, .9, 0], red:   ['#d2121f', .35, 0, 0],   yellow:['#ffcf1a', .25, 0, 0],
  seat:   ['#3b2a20', .8, 0, 0],
};
const SWN = Object.keys(SW);
let swMat;
export function detailMaterial() {
  if (swMat) return swMat;
  const n = SWN.length, mk = f => {
    const d = new Uint8Array(n * 4);
    SWN.forEach((k, i) => d.set([...f(SW[k]), 255], i * 4));
    const t = new THREE.DataTexture(d, n, 1); t.needsUpdate = true; return t;
  };
  const hex = h => { const c = parseInt(h.slice(1), 16); return [c >> 16, c >> 8 & 255, c & 255]; };
  const map = mk(s => hex(s[0])); map.colorSpace = THREE.SRGBColorSpace;
  const mr = mk(s => [0, s[1] * 255, s[2] * 255]);
  const em = mk(s => hex(s[0]).map(v => v * s[3])); em.colorSpace = THREE.SRGBColorSpace;
  swMat = new THREE.MeshStandardMaterial({ map, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1,
    emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.6, side: THREE.DoubleSide });
  return swMat;
}
function sw(g, name) { // pinta a geometria inteira com uma amostra
  const n = g.attributes.position.count, uv = new Float32Array(n * 2), u = (SWN.indexOf(name) + .5) / SWN.length;
  for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = .5; }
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
  const geometry = (NZ = 60, NS = 9, NT = 9) => {
    const zs = [...extra];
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
function patch(shells, axis, dir, quad, { nu = 8, nv = 5, off = .008, round = 0, mirror = true, mat = 'plastic', max = 9 } = {}) {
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
  for (const sgn of mirror ? [1, -1] : [1]) {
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
    out.push(sw(g, mat));
  }
  return out;
}
const box = (w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return clean(sw(g, mat));
};
const cyl = (r1, r2, h, x, y, z, mat, ax = 'y', seg = 14) => {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z); return clean(sw(g, mat));
};
const pair = f => [f(1), f(-1)];
function bar(a, b, r, mat) { // tubo entre dois pontos
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return clean(sw(g, mat));
}

// ---------- rodas ----------
function wheel(R, W, style) {
  const L = [], r = R * (style.rim || .7), h = W / 2;
  const pr = [[r, -h * .92], [R * .9, -h], [R * .97, -h * .86], [R, -h * .6], [R, -h * .12], [R * .975, -h * .08], [R * .975, h * .08], [R, h * .12], [R, h * .6], [R * .97, h * .86], [R * .9, h], [r, h * .92]];
  const t = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), 30); t.rotateZ(-Math.PI / 2); L.push(clean(sw(t, 'tyre')));
  const m = style.mat || 'rim';
  const lip = new THREE.LatheGeometry([[r * .9, -h * .5], [r * .93, h * .5], [r * .95, h * .86], [r * 1.01, h * .95], [r * 1.01, h * .8]].map(p => new THREE.Vector2(...p)), 30); lip.rotateZ(-Math.PI / 2); L.push(clean(sw(lip, m)));
  L.push(cyl(r * .68, r * .68, .03, h * .1, 0, 0, 'housing', 'x', 24), cyl(r * .93, r * .93, .02, -h * .3, 0, 0, 'plastic', 'x', 24));
  const N = style.spokes || 5;
  if (style.disc) {
    const d = new THREE.LatheGeometry([[0, h * .95], [r * .3, h * .95], [r * .42, h * .8], [r * .7, h * .62], [r * .96, h * .8]].map(p => new THREE.Vector2(...p)), 30); d.rotateZ(-Math.PI / 2); L.push(clean(sw(d, m)));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; L.push(cyl(r * .09, r * .09, .02, h * .68, Math.sin(a) * r * .74, Math.cos(a) * r * .74, 'plastic', 'x', 8)); }
  } else for (let i = 0; i < N; i++) for (const s of style.twin ? [-1, 1] : [0]) {
    const g = new THREE.BoxGeometry(.035, r * .86, r * (style.twin ? .1 : .24), 1, 3);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const u = p.getY(k) / (r * .86) + .5; p.setX(k, p.getX(k) - (1 - u) * -.015 - u * .01); p.setZ(k, p.getZ(k) * (1.15 - u * .35)); }
    g.translate(h * .78, r * .5, 0); g.rotateX(i / N * Math.PI * 2 + s * .17); g.computeVertexNormals(); L.push(clean(sw(g, m)));
  }
  L.push(cyl(r * .17, r * .2, .05, h * .82, 0, 0, m, 'x', 12));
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
    const NZ = 44, NT = 16, pos = [], idx = [], row = 2 * NT + 1;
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
  D.push(box(W * 1.72, .12, c.z1 - c.z0 - .35, 0, c.floor + .08, (c.z0 + c.z1) / 2, 'plastic'));
  for (const w of [zf, zr]) for (const s of [1, -1]) { const g = new THREE.CylinderGeometry(Ra * .97, Ra * .97, .56, 22, 1, true); g.rotateZ(Math.PI / 2); g.translate(s * (W - .36), yw, w); D.push(clean(sw(g, 'plastic'))); D.push(cyl(Ra, Ra, .02, s * (W - .6), yw, w, 'plastic', 'x', 22)); }
  c.detail(A);
  return { paint: P, detail: D };
}
const q4 = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const mirrors = (A, x, y, z, s = 1) => pair(k => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(.13 * s, .075 * s, .07 * s); g.translate(k * (x + .1 * s), y, z); A.P.push(clean(sw(g, 'plastic'))); A.D.push(box(.2 * s, .02, .04, k * (x - .02), y - .04, z + .01, 'plastic'), box(.2 * s, .1 * s, .01, k * (x + .1 * s), y, z - .07 * s, 'glass')); });
const plates = (A, yf, yr, zf, zr) => { if (yf) A.front(q4(-.2, .2, yf - .06, yf + .06), { mirror: false, mat: 'plate', off: .02, nu: 4, nv: 2 }); A.rear(q4(-.2, .2, yr - .06, yr + .06), { mirror: false, mat: 'plate', off: .02, nu: 4, nv: 2 }); };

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
      A.side([[.86, .83], [-.62, .86], [-.5, 1.06], [.22, 1.08]], { mat: 'glass', nu: 12, nv: 6 });
      A.up([[-.34, -1.5], [.34, -1.5], [.4, -.62], [-.4, -.62]], { mirror: false, mat: 'glass', nu: 6, nv: 10 });
      for (let i = 0; i < 4; i++) A.up(q4(-.36, .36, -1.46 + i * .2, -1.42 + i * .2), { mirror: false, mat: 'plastic', off: .025, nu: 6, nv: 1 });
      A.front([[.46, .47], [.74, .5], [.84, .585], [.56, .545]], { mat: 'housing', nu: 8, nv: 4, round: .3 });
      A.front([[.5, .485], [.72, .512], [.79, .56], [.57, .53]], { mat: 'lamp', nu: 8, nv: 3, off: .014, round: .3 });
      A.front([[.3, .2], [.72, .2], [.66, .34], [.34, .31]], { mat: 'plastic', nu: 7, nv: 4, round: .25 });
      A.front(q4(-.26, .26, .19, .28), { mat: 'plastic', mirror: false, nu: 6, nv: 3 });
      A.side([[-.5, .4], [-.84, .42], [-.86, .7], [-.68, .68]], { mat: 'plastic', nu: 5, nv: 6 });
      A.line(.72, .22, .8, .72); A.line(-.44, .24, -.5, .78);
      A.rear([[.3, .72], [.84, .7], [.84, .78], [.3, .79]], { mat: 'tail', nu: 8, nv: 2, off: .014, round: .2 });
      A.rear(q4(-.8, .8, .44, .66), { mirror: false, mat: 'plastic', nu: 12, nv: 3 });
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
      A.side([[.86, 1.0], [-.14, 1.0], [-.14, 1.38], [.34, 1.36]], { mat: 'glass', nu: 8, nv: 6 });
      A.side([[-.2, 1.0], [-1.02, 1.02], [-.96, 1.37], [-.2, 1.38]], { mat: 'glass', nu: 8, nv: 6 });
      A.side([[-1.1, 1.06], [-1.46, 1.12], [-1.38, 1.3], [-1.06, 1.34]], { mat: 'glass', nu: 4, nv: 4, round: .2 });
      A.front([[.44, .62], [.72, .64], [.76, .77], [.5, .73]], { mat: 'housing', nu: 8, nv: 5, round: .45 });
      A.front([[.5, .645], [.69, .66], [.72, .745], [.54, .715]], { mat: 'lamp', nu: 7, nv: 4, off: .014, round: .6 });
      A.front([[-.42, .6], [.42, .6], [.44, .69], [-.44, .69]], { mirror: false, mat: 'plastic', nu: 8, nv: 3 });
      A.front(q4(-.44, .44, .69, .705), { mirror: false, mat: 'chrome', nu: 8, nv: 1, off: .012 });
      A.front([[-.5, .3], [.5, .3], [.56, .46], [-.56, .46]], { mirror: false, mat: 'plastic', nu: 10, nv: 3 });
      A.front(q4(.57, .68, .35, .44), { mat: 'lamp', nu: 3, nv: 3, round: 1, off: .012 });
      A.rear([[.56, .84], [.74, .84], [.72, 1.1], [.6, 1.1]], { mat: 'tail', nu: 4, nv: 6, off: .014, round: .25 });
      A.rear(q4(-.66, .66, .32, .46), { mirror: false, mat: 'plastic', nu: 10, nv: 3 });
      A.line(.78, .26, .84, .96); A.line(-.17, .25, -.17, .98); A.line(-.86, .45, -1.02, .98);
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
      A.side([[.86, 1.19], [-.06, 1.19], [-.06, 1.7], [.48, 1.69]], { mat: 'glass', nu: 8, nv: 6 });
      A.side([[-.13, 1.19], [-1.0, 1.19], [-1.0, 1.7], [-.13, 1.7]], { mat: 'glass', nu: 8, nv: 6 });
      A.side([[-1.09, 1.2], [-1.82, 1.22], [-1.76, 1.68], [-1.09, 1.7]], { mat: 'glass', nu: 7, nv: 6, round: .08 });
      A.front(q4(-.5, .5, .76, .94), { mirror: false, mat: 'plastic', nu: 12, nv: 4 });
      for (let i = -3; i <= 3; i++) A.front(q4(i * .13 - .014, i * .13 + .014, .76, .94), { mirror: false, mat: 'chrome', nu: 1, nv: 4, off: .02 });
      A.front(q4(.55, .79, .77, .94), { mat: 'housing', nu: 7, nv: 5, round: .2 });
      A.front(q4(.58, .74, .785, .925), { mat: 'lamp', nu: 6, nv: 6, round: 1, off: .016 });
      A.front(q4(-.74, .74, .46, .64), { mirror: false, mat: 'plastic', nu: 12, nv: 3, off: .03 });
      A.front(q4(-.36, .36, .45, .5), { mirror: false, mat: 'chrome', nu: 8, nv: 1, off: .05 });
      A.rear(q4(.68, .84, .84, 1.16), { mat: 'tail', nu: 4, nv: 6, off: .015, round: .15 });
      A.rear(q4(-.78, .78, .5, .68), { mirror: false, mat: 'plastic', nu: 12, nv: 3, off: .03 });
      A.line(.82, .46, .86, 1.16); A.line(-.1, .44, -.1, 1.16); A.line(-.82, .9, -1.03, 1.16);
      for (const z of [.02, -.86]) A.side(q4(z - .09, z + .09, .985, 1.015), { mat: 'plastic', nu: 3, nv: 1, off: .025 });
      pair(s => { A.D.push(box(.13, .05, 1.7, s * .96, .38, .02, 'carbon'), box(.04, .04, 2.3, s * .62, 1.87, -.65, 'plastic')); for (const z of [.3, -.6, -1.6]) A.D.push(box(.05, .07, .08, s * .62, 1.83, z, 'plastic'));
        // molduras de paralama
        for (const w of [1.36, -1.3]) { const t = new THREE.TorusGeometry(.5, .035, 6, 22, Math.PI * 1.06); t.rotateZ(-.03 * Math.PI); t.rotateY(Math.PI / 2); t.scale(1.6, 1, 1); t.translate(s * .965, .4, w); A.D.push(clean(sw(t, 'plastic'))); } });
      // estepe
      const e = wheel(.35, .2, { spokes: 5 }); e.rotateY(Math.PI / 2); e.translate(0, 1.02, -2.27); A.D.push(clean(e));
      mirrors(A, .88, 1.22, .66, 1.15); plates(A, .58, .6);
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
      A.side([[1.12, 1.25], [.3, 1.25], [.3, 1.75], [.76, 1.72]], { mat: 'glass', nu: 8, nv: 6 });
      A.side([[.23, 1.25], [-.54, 1.25], [-.48, 1.74], [.23, 1.75]], { mat: 'glass', nu: 7, nv: 6 });
      // caçamba
      A.up(q4(-.74, .74, -2.5, -.78), { mirror: false, mat: 'plastic', nu: 6, nv: 10, off: .012 });
      for (let i = -4; i <= 4; i++) A.up(q4(i * .15 - .02, i * .15 + .02, -2.45, -.82), { mirror: false, mat: 'carbon', nu: 1, nv: 8, off: .03 });
      pair(s => A.D.push(box(.07, .05, 1.84, s * .84, 1.2, -1.66, 'plastic')));
      pair(s => A.D.push(bar([s * .72, 1.16, -.88], [s * .6, 1.82, -.86], .035, 'chrome'), bar([s * .74, 1.2, -1.75], [s * .6, 1.8, -.86], .03, 'chrome')));
      A.D.push(bar([-.62, 1.82, -.86], [.62, 1.82, -.86], .035, 'chrome'));
      for (const x of [-.4, -.14, .14, .4]) A.D.push(cyl(.08, .07, .07, x, 1.92, -.84, 'lamp', 'z'), cyl(.09, .09, .05, x, 1.92, -.87, 'plastic', 'z'));
      A.front(q4(-.54, .54, .74, 1.0), { mirror: false, mat: 'plastic', nu: 12, nv: 5 });
      for (const y of [.78, .87, .96]) A.front(q4(-.56, .56, y - .018, y + .018), { mirror: false, mat: 'chrome', nu: 12, nv: 1, off: .022 });
      A.front(q4(.59, .84, .8, 1.01), { mat: 'housing', nu: 7, nv: 5, round: .15 });
      A.front(q4(.62, .8, .83, .98), { mat: 'lamp', nu: 6, nv: 5, round: .35, off: .016 });
      A.front(q4(-.84, .84, .48, .68), { mirror: false, mat: 'chrome', nu: 14, nv: 3, off: .05 });
      A.front(q4(-.4, .4, .52, .6), { mirror: false, mat: 'plastic', nu: 8, nv: 2, off: .065 });
      A.rear(q4(.74, .9, .78, 1.12), { mat: 'tail', nu: 3, nv: 6, off: .015 });
      A.rear(q4(-.85, .85, .5, .66), { mirror: false, mat: 'chrome', nu: 12, nv: 2, off: .05 });
      A.rear(q4(-.3, .3, .96, 1.0), { mirror: false, mat: 'plastic', nu: 6, nv: 1, off: .012 });
      A.line(1.08, .5, 1.12, 1.2); A.line(.26, .5, .26, 1.2); A.line(-.58, .5, -.58, 1.2); A.line(-.76, .56, -.76, 1.14);
      for (const z of [.4, -.44]) A.side(q4(z - .09, z + .09, 1.03, 1.065), { mat: 'chrome', nu: 3, nv: 1, off: .025 });
      pair(s => { A.D.push(cyl(.05, .05, 1.9, s * .98, .44, .1, 'chrome', 'z'));
        for (const w of [1.62, -1.56]) { const t = new THREE.TorusGeometry(.525, .04, 6, 22, Math.PI * 1.06); t.rotateZ(-.03 * Math.PI); t.rotateY(Math.PI / 2); t.scale(1.8, 1, 1); t.translate(s * .995, .42, w); A.D.push(clean(sw(t, 'plastic'))); } });
      mirrors(A, .9, 1.3, .9, 1.25); plates(A, 0, .58);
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
      A.side([[.46, 1.06], [-.24, 1.06], [-.24, 1.37], [.24, 1.36]], { mat: 'glass', nu: 8, nv: 6, round: .12 });
      A.side([[-.33, 1.06], [-.98, 1.08], [-.78, 1.31], [-.33, 1.37]], { mat: 'glass', nu: 8, nv: 6, round: .15 });
      // faróis redondos sobre os para-lamas
      pair(s => { const g = new THREE.SphereGeometry(.15, 18, 12); g.scale(1, 1, 1.15); g.rotateX(-.2); g.translate(s * .6, .66, 1.6); A.P.push(clean(sw(g, 'plastic')));
        const l = new THREE.SphereGeometry(.118, 16, 10, 0, Math.PI * 2, 0, 1.1); l.rotateX(Math.PI / 2 - .2); l.translate(s * .6, .675, 1.655); A.D.push(clean(sw(l, 'lamp')));
        const r = new THREE.TorusGeometry(.118, .016, 8, 22); r.rotateX(-.2); r.translate(s * .6, .69, 1.71); A.D.push(clean(sw(r, 'chrome')));
        const f = new THREE.SphereGeometry(.28, 16, 12); f.scale(.72, .86, 1.5); f.translate(s * .62, .52, 1.42); A.P.push(clean(sw(f, 'plastic')));
        const b = new THREE.SphereGeometry(.3, 16, 12); b.scale(.72, .9, 1.45); b.translate(s * .64, .52, -1.42); A.P.push(clean(sw(b, 'plastic')));
        const t = new THREE.SphereGeometry(.075, 12, 10); t.scale(.9, 1.35, .6); t.translate(s * .64, .66, -1.82); A.D.push(clean(sw(t, 'tail')));
        A.D.push(box(.16, .05, 1.75, s * .74, .3, .02, 'plastic'), box(.02, .03, 1.75, s * .825, .32, .02, 'chrome'));
        for (const z of [2.03, -2.06]) A.D.push(cyl(.035, .035, .16, s * .4, .42, z * .985, 'chrome', 'y')); });
      for (const [z, k] of [[2.05, 1], [-2.08, -1]]) { const g = new THREE.BoxGeometry(1.44, .09, .05, 16, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - k * .28 * Math.pow(Math.abs(p.getX(i)) / .72, 2.6)); g.translate(0, .4, z); g.computeVertexNormals(); A.D.push(clean(sw(g, 'chrome'))); }
      A.up(q4(-.011, .011, .95, 1.86), { mirror: false, mat: 'chrome', nu: 1, nv: 14, off: .012 });
      for (let i = 0; i < 5; i++) A.rear(q4(-.24, .24, .86 + i * .035, .874 + i * .035), { mirror: false, mat: 'plastic', nu: 6, nv: 1, off: .01 });
      A.line(.6, .36, .6, 1.0); A.line(-.28, .36, -.28, 1.0);
      A.side(q4(-.95, .95, .775, .79), { mat: 'chrome', nu: 14, nv: 1, off: .012 });
      A.side(q4(-.2, -.06, .86, .885), { mat: 'chrome', nu: 3, nv: 1, off: .025 });
      pair(s => A.D.push(cyl(.03, .03, .14, s * .17, .3, -2.03, 'chrome', 'z')));
      mirrors(A, .67, 1.06, .5, .75); plates(A, 0, .62);
    } }),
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
};

export const CARS = [
  { id: 'falcao', name: 'Falcão', kind: 'Superesportivo', R: .345, w: [[.84, 1.36, .26], [.83, -1.28, .33]], rim: { twin: 1, spokes: 5, mat: 'rimDark', rim: .76 }, colors: ['#d90b1c', '#f5b800', '#0f4fc4', '#e9ebee', '#15171a'], stat: [5, 4, 4], vmax: 1.03, acc: 1.05, grip: 1, len: 4.5, lamp: [.65, .53, 2.0], pitch: 1.1 },
  { id: 'joaninha', name: 'Joaninha', kind: 'Clássico', R: .33, w: [[.68, 1.24, .17], [.68, -1.18, .18]], rim: { disc: 1, rim: .66, mat: 'chrome' }, colors: ['#d8141b', '#7fc4dc', '#f2c230', '#f3ead6', '#2f7d4f'], stat: [3, 4, 5], vmax: .98, acc: 1.06, grip: 1.08, len: 4.1, lamp: [.6, .68, 1.75], pitch: .82 },
  { id: 'pimenta', name: 'Pimenta', kind: 'Compacto', R: .32, w: [[.75, 1.22, .2], [.75, -1.22, .2]], rim: { spokes: 7, rim: .7 }, colors: ['#ff5a00', '#1f7ae0', '#c8d400', '#f2f3f5', '#c2185b'], stat: [3, 5, 5], vmax: .985, acc: 1.1, grip: 1.1, len: 3.9, lamp: [.62, .7, 1.8], pitch: 1 },
  { id: 'trilha', name: 'Trilha', kind: 'Jipe', R: .4, w: [[.82, 1.36, .25], [.82, -1.3, .25]], rim: { spokes: 5, rim: .62 }, colors: ['#2f6b3a', '#d8a21a', '#dfe3e6', '#1d4f86', '#8d1f1f'], stat: [4, 3, 4], vmax: .99, acc: 1, grip: 1.02, len: 4.4, lamp: [.66, .85, 2.0], pitch: .78 },
  { id: 'touro', name: 'Touro', kind: 'Picape', R: .42, w: [[.84, 1.62, .27], [.84, -1.56, .27]], rim: { spokes: 6, rim: .62, mat: 'chrome' }, colors: ['#123f8c', '#b3121d', '#e8e8e6', '#202326', '#e07a10'], stat: [4, 4, 3], vmax: 1, acc: .98, grip: .98, len: 5.1, lamp: [.7, .9, 2.3], pitch: .7 },
  { id: 'raio', name: 'Raio', kind: 'Fórmula', R: .34, w: [[.79, 1.7, .32], [.76, -1.62, .4]], rim: { spokes: 9, rim: .62, mat: 'rimDark' }, colors: ['#00a19b', '#e10600', '#1e41ff', '#ff8000', '#f2f2f2'], stat: [5, 5, 3], vmax: 1.045, acc: 1.02, grip: 1.05, len: 5, lamp: null, pitch: 1.5 },
];
const cache = {};
function parts(id) {
  if (cache[id]) return cache[id];
  const c = CARS.find(c => c.id === id), b = SPEC[id]();
  return cache[id] = {
    paint: mergeGeometries(b.paint.map(clean)), detail: mergeGeometries(b.detail.map(clean)),
    wheels: c.w.map(w => wheel(c.R, w[2], c.rim)),
  };
}
let blobTex;
function blob() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = Math.max(0, Math.abs(i - 31.5) / 32 - .5) * 2, v = Math.max(0, Math.abs(j - 63.5) / 64 - .68) * 3.1, d = Math.min(1, Math.hypot(u, v)); im.data[(j * 64 + i) * 4 + 3] = 205 * (1 - d) ** 1.6; }
  x.putImageData(im, 0, 0); return blobTex = new THREE.CanvasTexture(c);
}
// monta um carro; frente = +Z
export function makeCar(id, color, fancy = true) {
  const c = CARS.find(c => c.id === id), p = parts(id), g = new THREE.Group(), body = new THREE.Group();
  const paint = fancy ? new THREE.MeshPhysicalMaterial({ color, metalness: .35, roughness: .38, clearcoat: 1, clearcoatRoughness: .04 })
    : new THREE.MeshStandardMaterial({ color, metalness: .3, roughness: .22 });
  const m = new THREE.Mesh(p.paint, paint), d = new THREE.Mesh(p.detail, detailMaterial());
  m.castShadow = d.castShadow = true; body.add(m, d); g.add(body);
  const wheels = [];
  c.w.forEach((w, i) => { for (const s of [1, -1]) { const st = new THREE.Group(), me = new THREE.Mesh(p.wheels[i], detailMaterial()); if (s < 0) me.rotation.y = Math.PI; me.castShadow = true; const spin = new THREE.Group(); spin.add(me); st.add(spin); st.position.set(s * w[0], c.R, w[1]); g.add(st); wheels.push({ st, spin, front: i === 0 }); } });
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, c.len + 1), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, color: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.renderOrder = 1; g.add(sh);
  return { group: g, body, wheels, paint, spec: c, setColor: v => paint.color.set(v), dispose() { paint.dispose(); sh.geometry.dispose(); sh.material.dispose(); } };
}
