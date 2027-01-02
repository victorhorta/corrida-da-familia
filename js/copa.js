// Regras do campeonato (sem 3D nem tela, para os testes também usarem)
export const PONTOS = [15, 12, 10, 8, 7, 6, 5, 4];
// pilotos: [{ name, car, color, me? }]; pistas: índices em ordem
export const novaCopa = (pilotos, pistas, { laps, level }) => ({ laps, level, pistas, i: 0, pilotos: pilotos.map(p => ({ ...p, pts: 0, ant: 0, ganho: 0, lug: [] })) });
// ordem de chegada = índices dos pilotos; soma os pontos e avança para a próxima pista
export function pontuar(c, ordem) {
  const antes = tabela(c); c.pilotos.forEach(p => { p.ant = p.pts; p.ganho = 0; p.pos = antes.indexOf(p); });
  ordem.forEach((k, j) => { const p = c.pilotos[k]; p.ganho = PONTOS[j] || 0; p.pts += p.ganho; p.lug.push(j + 1); }); c.i++; return c;
}
// desempate: mais pontos, depois mais vitórias (2ºs, 3ºs...), depois quem chegou na frente na última corrida
export function tabela(c, campo = 'pts') {
  const n = (p, k) => p.lug.filter(x => x === k).length;
  return [...c.pilotos].sort((a, b) => { if (b[campo] !== a[campo]) return b[campo] - a[campo]; for (let k = 1; k <= 8; k++) if (n(a, k) !== n(b, k)) return n(b, k) - n(a, k); return (a.lug.at(-1) || 0) - (b.lug.at(-1) || 0) || c.pilotos.indexOf(a) - c.pilotos.indexOf(b); });
}
export const acabou = c => c.i >= c.pistas.length;
