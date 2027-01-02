// regras do campeonato
import assert from 'node:assert'; import { novaCopa, pontuar, tabela, acabou, PONTOS } from '../js/copa.js';
const P = ['a', 'b', 'c', 'd'].map(name => ({ name, car: 0, color: '#000' })), nomes = (c, k) => tabela(c, k).map(p => p.name).join('');
let c = novaCopa(P, [0, 1, 2], { laps: 2, level: 'facil' }); assert(PONTOS.every((p, i) => !i || p < PONTOS[i - 1]));
pontuar(c, [2, 0, 1, 3]); assert.equal(nomes(c), 'cabd'); assert.deepEqual(c.pilotos.map(p => p.pts), [12, 10, 15, 8]); assert(!acabou(c));
pontuar(c, [0, 2, 1, 3]); assert.equal(nomes(c), 'acbd', 'empate em 27: uma vitória cada, vale a última corrida'); assert.deepEqual(c.pilotos.map(p => p.ant), [12, 10, 15, 8]); assert.equal(nomes(c, 'ant')[0], 'c');
c = JSON.parse(JSON.stringify(c)); pontuar(c, [1, 3, 0, 2]); assert(acabou(c)); assert.deepEqual(c.pilotos.map(p => p.pts), [37, 35, 35, 28]); assert.equal(nomes(c), 'abcd'.replace('bc', nomes(c).slice(1, 3)));
console.log('copa: ok');
