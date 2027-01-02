// Rio de Janeiro em versão reduzida: o caminho é o de verdade (Alfonso Lopes, Corte do Cantagalo, Copacabana,
// Túnel Novo, Rio Sul, Pasteur, Praça General Tibúrcio e volta), com as distâncias encurtadas.
// x para leste, z para o sul, em metros. A ida e a volta são duas pistas paralelas, sempre com mão à direita.
const SEP = 8.5; // do canteiro central até o eixo de cada pista
export const EIXO = [[-520, 210, 0], [-230, 190, 70], [-90, 330, 45], [20, 150, 150], [190, 20, 200], [400, -60, 42], [295, -440, 60], [400, -560, 60], [560, -540, 120], [690, -480, 0]];
const uni = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [x / l, z / l]; };
function lado(E, k) { // polígono deslocado k metros para a direita de quem percorre E
  return E.map((p, i) => { const a = i ? uni(E[i - 1], p) : uni(p, E[i + 1]), b = i < E.length - 1 ? uni(p, E[i + 1]) : a, n = [-a[1] - b[1], a[0] + b[0]], q = 2 * k / (n[0] ** 2 + n[1] ** 2), cz = a[0] * b[1] - a[1] * b[0];
    return [p[0] + n[0] * q, p[1] + n[1] * q, p[2] ? p[2] - Math.sign(cz) * k : 12]; });
}
function retorno(a, b) { // laço no fim da rua, sempre pela esquerda
  const u = uni(a, b), r = [-u[1], u[0]]; return [[30, 29, 26], [78, 29, 28], [78, -29, 28], [30, -29, 26]].map(([f, d, R]) => [b[0] + u[0] * f + r[0] * d, b[1] + u[1] * f + r[1] * d, R]);
}
// Lagoa: a volta contorna e sobe até o alto da Alfonso Lopes; a largada é lá em cima, desce a Alfonso Lopes, desce a Gastão Bahiana e entra no Corte do Cantagalo
const OESTE = [[-650, 206, 30], [-650, 400, 34], [-400, 400, 26], [-400, 270, 26], [-608, 270, 24], [-608, 222, 24]];
const V = [...EIXO].reverse(), n = EIXO.length;
export const RIO = { sep: SEP, pts: [...lado(EIXO, SEP), ...retorno(EIXO[n - 2], EIXO[n - 1]), ...lado(V, SEP), ...OESTE], start: [-400, 356] };
// túnel: trecho reto entre a Princesa Isabel e a Lauro Sodré
const e = EIXO[5], h = EIXO[6], u = uni(e, h);
export const TUNEL = { o: [e[0] + u[0] * 128, e[1] + u[1] * 128], u, r: [-u[1], u[0]], L: 134 };
// perfil da rua: plano à beira-mar, com o Corte do Cantagalo e a ladeira da Alfonso Lopes e da Gastão Bahiana
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const ladeira = (x, z) => ss(-602, -428, x) * (15 + 7 * ss(285, 362, z)) * ss(226, 262, z) * (1 - ss(-372, -300, x)) * (1 - ss(430, 540, z));
export const pista = (x, z) => 4 + 12 * Math.exp(-((x + 370) ** 2) / 6000) * (1 - ss(226, 262, z)) + ladeira(x, z); // no Corte só depende de x: as duas mãos ficam na mesma altura
