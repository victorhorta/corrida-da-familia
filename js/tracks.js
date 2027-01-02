import { POCOS } from './pocos.js';
import { RIO } from './rio.js';
// Definição das pistas e geometria da linha central.
// Cada pista é um polígono com cantos arredondados: [x, z, raio].
export const TRACKS = [
  { id: 'praia', name: 'Ilha do Sol', sub: 'Praia, coqueiros e mar', hw: 7.5, laps: 3, base: 3.2,
    pts: [[-170, -190, 60], [-170, 150, 62], [-40, 215, 60], [40, 110, 62], [165, 120, 60], [205, -60, 75], [95, -95, 55], [60, -215, 58]],
    hills: [[1.3, 2, 1], [.9, 3, 2.2]] },
  { id: 'serra', name: 'Serra Dourada', sub: 'Montanhas ao pôr do sol', hw: 7, laps: 3, base: 16,
    pts: [[-190, -150, 55], [-190, 110, 70], [-60, 120, 50], [-30, 225, 48], [140, 215, 60], [120, 70, 55], [225, 0, 55], [190, -165, 65], [60, -110, 60], [-20, -205, 60]],
    hills: [[8, 1, 2.1], [4, 2, .4], [2, 3, 1]] },
  { id: 'cidade', name: 'Cidade Neon', sub: 'Prédios e luzes da noite', hw: 7.5, laps: 3, base: 0,
    pts: [[-180, -160, 42], [-180, 160, 42], [-20, 160, 45], [-20, 55, 45], [110, 55, 45], [110, 175, 42], [215, 175, 42], [215, -160, 48], [70, -160, 45], [40, -75, 48], [-60, -75, 48], [-80, -160, 45]],
    hills: [] },
  { id: 'pocos', name: 'Poços de Caldas', sub: 'Ruas de verdade: Basílica e Rua Assis', hw: 6, wall: 7.1, laps: 2, base: 0, musica: 'serra', pts: POCOS.pts, start: POCOS.start, hills: [] },
  { id: 'rio', name: 'Rio de Janeiro', sub: 'Cantagalo, Copacabana e Urca', hw: 6, wall: 6.9, max: 1, base: 4, musica: 'praia', pts: RIO.pts, start: RIO.start, nar: RIO.nar, hills: [] },
];

export function makeTrack(def, dem) {
  const P = def.pts, n = P.length, raw = [];
  // polígono -> retas + arcos
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv;
    const th = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), t = Math.min(b[2] / Math.tan(th / 2), lu * .48, lv * .48), r = t * Math.tan(th / 2);
    const m = [u[0] + v[0], u[1] + v[1]], lm = Math.hypot(...m), d = r / Math.sin(th / 2), C = [b[0] + m[0] / lm * d, b[1] + m[1] / lm * d];
    const a0 = Math.atan2(b[1] + u[1] * t - C[1], b[0] + u[0] * t - C[0]); let da = Math.atan2(b[1] + v[1] * t - C[1], b[0] + v[0] * t - C[0]) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) raw.push([C[0] + Math.cos(a0 + da * k / 16) * r, C[1] + Math.sin(a0 + da * k / 16) * r]);
  }
  const resample = (pts, N) => {
    const S = [0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = S[pts.length], out = []; let j = 0;
    for (let i = 0; i < N; i++) { const s = L * i / N; while (S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1), a = pts[j], b = pts[(j + 1) % pts.length]; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    return [out, L];
  };
  let [q, L] = resample(raw, 600);
  const N = Math.round(L / 3);
  [q, L] = resample(raw, N);
  for (let k = 0; k < 14; k++) q = q.map((p, i) => { const a = q[(i + N - 1) % N], b = q[(i + 1) % N]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  [q, L] = resample(q, N);
  // começa na metade da primeira reta longa (pts[0] -> pts[1])
  const mx = def.start ? def.start[0] : P[0][0] * .55 + P[1][0] * .45, mz = def.start ? def.start[1] : P[0][1] * .55 + P[1][1] * .45; let o = 0, bd = 1e9;
  q.forEach((p, i) => { const d = Math.hypot(p[0] - mx, p[1] - mz); if (d < bd) { bd = d; o = i; } });
  q = [...q.slice(o), ...q.slice(0, o)];
  const ds = L / N, X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N), K = new Float32Array(N);
  for (let i = 0; i < N; i++) { X[i] = q[i][0]; Z[i] = q[i][1]; let y = def.base; for (const [a, f, ph] of def.hills) y += a * Math.sin(f * 2 * Math.PI * i / N + ph); Y[i] = y; }
  if (dem) { let h = q.map(p => dem(p[0], p[1])); for (let k = 0; k < 60; k++) h = h.map((v, i) => (h[(i + N - 1) % N] + 2 * v + h[(i + 1) % N]) / 4); h.forEach((v, i) => { Y[i] = v; }); } // relevo real, suavizado
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; H[i] = Math.atan2(X[b] - X[a], Z[b] - Z[a]); }
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const k0 = []; for (let i = 0; i < N; i++) k0[i] = -wrap(H[(i + 1) % N] - H[(i + N - 1) % N]) / (2 * ds); // >0 = curva à direita
  for (let i = 0; i < N; i++) { let s = 0; for (let j = -2; j <= 2; j++) s += k0[(i + j + N) % N]; K[i] = s / 5; }
  const mod = s => ((s % L) + L) % L;
  // trechos mais estreitos: quanto falta na meia largura e posição lateral corrigida
  const NA = def.nar ? q.map(p => def.nar(p[0], p[1])) : null; if (NA) for (let k = 0; k < 6; k++) { const o = [...NA]; for (let i = 0; i < N; i++) NA[i] = (o[(i + N - 1) % N] + 2 * o[i] + o[(i + 1) % N]) / 4; }
  const nar = s => { if (!NA) return 0; const f = mod(s) / ds, i = Math.floor(f) % N; return NA[i] + (NA[(i + 1) % N] - NA[i]) * (f - Math.floor(f)); }, lat = (d, n) => n ? Math.abs(d) <= def.hw ? d * (1 - n / def.hw) : d > 0 ? d - n : d + n * (1 + 1.1875 * Math.min(1, (-d - def.hw) / 2.5)) : d, muro = (s, d) => (def.wall || def.hw + 5) - nar(s) * (d < 0 ? 1.9 : 1); // à esquerda o canteiro some e sobra só a divisória
  const at = (s, out = {}) => { // posição na linha central
    const f = mod(s) / ds, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    out.x = X[i] + (X[j] - X[i]) * t; out.y = Y[i] + (Y[j] - Y[i]) * t; out.z = Z[i] + (Z[j] - Z[i]) * t;
    out.h = H[i] + wrap(H[j] - H[i]) * t; out.k = K[i] + (K[j] - K[i]) * t; out.g = (Y[j] - Y[i]) / ds; return out;
  };
  const near = (x, z) => { let b = 1e12, k = 0; for (let i = 0; i < N; i += 3) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; k = i; } }
    for (let j = -2; j <= 2; j++) { const i = (k + j + N) % N, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; k = i; } } return { d: Math.sqrt(b), i: k, y: Y[k] }; };
  const inside = (x, z) => { let c = false; for (let i = 0, j = N - 1; i < N; j = i++) if ((Z[i] > z) !== (Z[j] > z) && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) c = !c; return c; };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
  return { def, N, L, ds, X, Y, Z, H, K, hw: def.hw, wall: def.wall || def.hw + 5, at, near, inside, mod, NA, nar, lat, muro, box: [x0, x1, z0, z1] };
}
