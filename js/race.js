// Regras da corrida e física. Cada carro vive em coordenadas da pista:
// s = distância percorrida, d = posição lateral (direita > 0), a = ângulo em relação à pista
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const LEVEL = {
  facil:   { v: 41, ai: [.85, .94], back: .13, push: .03 },
  medio:   { v: 47, ai: [.90, .98], back: .10, push: .05 },
  dificil: { v: 54, ai: [.95, 1.02], back: .04, push: .07 },
};
export const KMH = 4.3; // escala do velocímetro
export class Race {
  constructor(tk, racers, opt, on) {
    Object.assign(this, { tk, cars: racers, opt, on, t: 0, go: false, L: tk.L, goal: tk.L * opt.laps, lv: LEVEL[opt.level] });
    const n = racers.length;
    racers.forEach((c, i) => { // o jogador é sempre o último do grid
      Object.assign(c, { s: -5 - i * 7.5, d: (i % 2 ? 1 : -1) * (tk.hw - tk.nar(-5 - i * 7.5)) * .4, a: 0, v: 0, steer: 0, yaw: 0, dirt: 0, slip: 0, hit: 0, end: null, lane: 0, laneT: 0, kick: 0, wob: 0, wv: 0, lapN: 0 });
      c.f = this.lv.ai[0] + (this.lv.ai[1] - this.lv.ai[0]) * (1 - i / Math.max(1, n - 2)); c.lane = c.d;
    });
    this.me = racers.find(c => c.me); this.p = {};
  }
  rank() { return [...this.cars].sort((a, b) => (a.end ?? 1e9) - (b.end ?? 1e9) || b.s - a.s); }
  topo(sp) { return sp.topo?.[this.opt.level] || this.lv.v * sp.vmax; }
  curveV(s, v, grip, n = 5) { let k = 0; for (let i = 0; i < n; i++) k = Math.max(k, Math.abs(this.tk.at(s + i * v * .22, this.p).k)); return Math.sqrt(31 * grip / Math.max(k, 1e-4)); }
  drive(c, dt) { // piloto automático (adversários e volta de chegada)
    const tk = this.tk, me = this.me, k = tk.at(c.s + c.v * .5, this.p).k, hw = tk.hw - tk.nar(c.s + c.v * .4);
    c.laneT -= dt; if (c.laneT < 0) { c.laneT = 2 + Math.random() * 3; c.off = (Math.random() - .5) * hw * .9; }
    let lane = (c.off || 0) + clamp(k * 60, -1, 1) * hw * .4, block = 1e9;
    for (const o of this.cars) if (o !== c) { const g = o.s - c.s; if (g > 0 && g < 16 + (c.v - o.v) * 1.2 && Math.abs(o.d - c.d) < 2.5) { lane = o.d + (o.d > 0 ? -1 : 1) * 3.6; if (g < 7 && Math.abs(o.d - c.d) < (o.spec.wid + c.spec.wid) / 2 + .1) block = o.v * .98; } }
    // não fecha quem está do lado
    for (const o of this.cars) if (o !== c && Math.abs(o.s - c.s) < (o.spec.len + c.spec.len) / 2 + 1.5) { const gap = (o.spec.wid + c.spec.wid) / 2 + .35; if (o.d > c.d) lane = Math.min(lane, o.d - gap); else lane = Math.max(lane, o.d + gap); }
    lane = clamp(lane, -hw + 1.8, hw - 1.8); c.lane += clamp(lane - c.lane, -4 * dt, 4 * dt);
    let f = c.me ? .6 : c.f; if (!c.me) { const g = c.s - me.s; f *= g > 0 ? 1 - this.lv.back * clamp(g / 110, 0, 1) : 1 + this.lv.push * clamp(-g / 90, 0, 1); }
    return { want: clamp((c.lane - c.d) * .09, -.2, .2), v: Math.min(this.topo(c.spec) * f, this.curveV(c.s, c.v, c.spec.grip, c.spec.jato ? 7 : 5), block) };
  }
  step(dt, input) {
    const tk = this.tk, lv = this.lv; if (this.go) this.t += dt;
    for (const c of this.cars) {
      const sp = c.spec, auto = !c.me || c.end !== null, p = tk.at(c.s, this.p), k = p.k, acc = 15 * sp.acc; let vt, want = 0, st = 0;
      const na = tk.nar(c.s), hw = tk.hw - na, off = Math.max(0, Math.abs(c.d) - hw - .2);
      if (auto) { const r = this.drive(c, dt); vt = r.v; want = r.want; st = clamp(want * 4 + k * 22, -1, 1); }
      else {
        st = input.steer; const gas = this.opt.auto || input.gas; vt = gas ? this.topo(sp) : 0;
        if (this.opt.auto || this.opt.help === 'muita') vt = Math.min(vt, this.curveV(c.s, c.v, sp.grip * 1.12, sp.jato ? 7 : 5));
        if (off > .6) vt = Math.min(vt, lv.v * (this.opt.help === 'muita' ? .6 : .48)); if (input.brake) vt = 0; c.gas = gas && !input.brake;
      }
      const ls = tk.laco && tk.mod(c.s), imp = tk.laco && this.go && ls > tk.laco.a - 44 && ls < tk.laco.b; if (imp) vt = Math.max(vt, 31); // as setas empurram: ninguém para de cabeça para baixo
      if (!this.go) { vt = 0; c.v = 0; }
      c.v = vt > c.v ? Math.min(vt, c.v + acc * (1.08 - .8 * c.v / (sp.topo ? this.topo(sp) : lv.v * 1.05)) * dt) : Math.max(vt, c.v - (c.me && input.brake && !c.end ? 30 : off > .6 ? 20 : c.me && vt === 0 ? 7 : 16) * (sp.freio || 1) * dt); if (imp && c.v < 30) c.v = Math.min(30, c.v + 34 * dt);
      const u = c.v / lv.v, dsdt = c.v * Math.cos(c.a) / Math.max(.5, 1 - k * c.d); c.steer += (st - c.steer) * Math.min(1, dt * 9);
      const help = auto ? 'muita' : this.opt.help;
      if (help === 'muita') { // o carro já faz a curva; o botão escolhe o lado
        if (!auto) { want = c.steer * .25; const room = hw + .6 - Math.abs(c.d); if (c.d * want > 0) want *= clamp(room / 2.2, 0, 1); if (room < 0) want -= Math.sign(c.d) * .1; }
        c.a += (want - c.a) * Math.min(1, dt * 6.5); c.yaw = k * c.v + (want - c.a) * 3;
      } else { const grip = Math.min(1.25, 42 * sp.grip / Math.max(c.v, 6)), base = help === 'pouca' ? .8 : 0; c.yaw = c.steer * grip * Math.min(1, c.v / 7) * (help === 'pouca' ? .62 : 1);
        c.a += (c.yaw - k * dsdt * (1 - base)) * dt; if (Math.abs(st) < .1) c.a -= c.a * Math.min(1, dt * (help === 'pouca' ? 2.6 : .7)); c.yaw += k * c.v * base; }
      c.a = clamp(c.a, -.75, .75);
      c.s += dsdt * dt; c.d += (c.v * Math.sin(c.a) + c.kick) * dt; c.kick *= Math.exp(-4.5 * dt); c.wv += (-70 * c.wob - 8 * c.wv) * dt; c.wob = clamp(c.wob + c.wv * dt, -.4, .4); c.dirt = off > 0 ? Math.min(1, u * 1.6) : 0; c.slip = Math.max(0, Math.abs(c.yaw) * c.v / 42 - .72);
      const W = tk.muro(c.s, c.d); if (Math.abs(c.d) > W) { const s = Math.sign(c.d), into = Math.max(0, c.a * s); c.d = W * s; if (c.kick * s > 0) c.kick *= -.35; if (into > .02) { if (c.me && c.hit <= 0) this.on.bump(.25 + into * u, c, null); c.v *= 1 - Math.min(.35, into * .8); c.a = -s * Math.min(.14, into * .4); c.hit = .35; } }
      c.hit -= dt;
    }
    // várias passagens para resolver engavetamentos
    for (let n = 0; n < 4; n++) { let hit = false; for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) if (this.collide(this.cars[i], this.cars[j], n === 0)) hit = true; if (!hit) break; }
    for (const c of this.cars) this.progress(c);
  }
  progress(c) { // voltas e chegada (depois das colisões, para nenhum empurrão escapar)
    if (this.go && c.s >= this.goal && c.end === null) { c.end = Math.max(.01, this.t - (c.s - this.goal) / Math.max(1, c.v)); this.on.finish(c); }
    const lap = Math.floor(c.s / this.L); if (lap > c.lapN) { c.lapN = lap; if (c.me && lap > 0 && c.end === null) this.on.lap(lap + 1); }
  }
  // Retângulos orientados (teorema do eixo separador). Devolve a sobreposição ou null.
  overlap(a, b) {
    let ds = (b.s - a.s) % this.L; if (ds > this.L / 2) ds -= this.L; if (ds < -this.L / 2) ds += this.L;
    if (Math.abs(ds) > 12) return null;
    const k = this.tk.at(a.s + ds / 2, this.p).k, sc = clamp(1 - k * (a.d + b.d) / 2, .5, 1.6), x = ds * sc, y = b.d - a.d; // metros reais, mesmo na curva
    const A = a.a + a.wob, B = b.a + b.wob, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B), la = a.spec.len / 2, lb = b.spec.len / 2, wa = a.spec.wid / 2, wb = b.spec.wid / 2;
    let best = null;
    for (const [nx, ny] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) {
      const ra = la * Math.abs(nx * ca + ny * sa) + wa * Math.abs(-nx * sa + ny * ca), rb = lb * Math.abs(nx * cb + ny * sb) + wb * Math.abs(-nx * sb + ny * cb), q = nx * x + ny * y, o = ra + rb - Math.abs(q);
      if (o <= 0) return null; if (!best || o < best.o) { const s = q >= 0 ? 1 : -1; best = { o, nx: nx * s, ny: ny * s, x, y, sc }; }
    }
    return best;
  }
  collide(a, b, first) {
    const h = this.overlap(a, b); if (!h) return false;
    const { nx, ny } = h, ia = 1 / a.spec.mass, ib = 1 / b.spec.mass, I = ia + ib, push = h.o + .004;
    a.s -= nx * push * ia / I / h.sc; b.s += nx * push * ib / I / h.sc; a.d -= ny * push * ia / I; b.d += ny * push * ib / I;
    for (const [c, o] of [[a, b], [b, a]]) { const W = this.tk.muro(c.s, c.d); if (Math.abs(c.d) <= W) continue; const e = c.d - Math.sign(c.d) * W; c.d -= e; o.d -= e; } // encostado na mureta: o outro cede
    // impulso
    const vx = b.v * Math.cos(b.a) - a.v * Math.cos(a.a), vy = b.v * Math.sin(b.a) + b.kick - a.v * Math.sin(a.a) - a.kick, rel = vx * nx + vy * ny;
    if (rel < 0) {
      const j = -(1.3) * rel / I, top = this.lv.v * 1.12, tx = -ny, ty = nx, off = clamp((h.x * tx + h.y * ty) * .5, -1.6, 1.6);
      a.v = clamp(a.v - j * nx * ia, 0, Math.max(top, a.v)); b.v = clamp(b.v + j * nx * ib, 0, Math.max(top, b.v));
      a.kick = clamp(a.kick - j * ny * ia, -7, 7); b.kick = clamp(b.kick + j * ny * ib, -7, 7);
      a.wv = clamp(a.wv + off * j * ia * .32, -3.2, 3.2); b.wv = clamp(b.wv + off * j * ib * .32, -3.2, 3.2);
      const f = -rel; if (f > .7 && (Math.max(a.hit, b.hit) <= 0 || f > 5)) { a.hit = b.hit = .22; this.on.bump(clamp(f / 9, .12, 1), a, b); }
    }
    if (first) { const m = (b.v - a.v) * .012 * Math.abs(ny); a.v += m; b.v -= m; } // raspando lateralmente
    return true;
  }
  results() { // quem ainda não chegou recebe o tempo estimado
    return this.cars.map(c => ({ c, t: c.end ?? this.t + (this.goal - c.s) / Math.max(18, c.v) })).sort((a, b) => a.t - b.t);
  }
}
