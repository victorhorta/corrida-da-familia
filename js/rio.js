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
// Lagoa: a volta contorna e sobe a Alfonso Lopes; a largada fica na esquina dela, desce a Gastão Bahiana e entra no Corte do Cantagalo
const OESTE = [[-634, 206, 30], [-634, 324, 32], [-428, 324, 26], [-428, 270, 26], [-592, 270, 24], [-592, 222, 24]];
const V = [...EIXO].reverse(), n = EIXO.length;
export const RIO = { sep: SEP, pts: [...lado(EIXO, SEP), ...retorno(EIXO[n - 2], EIXO[n - 1]), ...lado(V, SEP), ...OESTE], start: [-468, 270] };
// túnel: trecho reto entre a Princesa Isabel e a Lauro Sodré
const e = EIXO[5], h = EIXO[6], u = uni(e, h);
export const TUNEL = { o: [e[0] + u[0] * 128, e[1] + u[1] * 128], u, r: [-u[1], u[0]], L: 134 };
// perfil da rua: plano à beira-mar, com o Corte do Cantagalo e a ladeira da Gastão Bahiana
export const pista = (x, z) => 4 + 12 * Math.exp(-((x + 370) ** 2 + (z - 200) ** 2) / 9000) + 13 * Math.exp(-((x + 425) ** 2) / 11000 - (z - 300) ** 2 / 1700);
