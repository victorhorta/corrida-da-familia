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
      Object.assign(c, { s: -5 - i * 7.5, d: (i % 2 ? 1 : -1) * tk.hw * .4, a: 0, v: 0, steer: 0, yaw: 0, dirt: 0, slip: 0, hit: 0, end: null, lane: 0, laneT: 0 });
      c.f = this.lv.ai[0] + (this.lv.ai[1] - this.lv.ai[0]) * (1 - i / Math.max(1, n - 2)); c.lane = c.d;
    });
    this.me = racers.find(c => c.me); this.p = {};
  }
  rank() { return [...this.cars].sort((a, b) => (a.end ?? 1e9) - (b.end ?? 1e9) || b.s - a.s); }
  curveV(s, v, grip) { let k = 0; for (let i = 0; i < 5; i++) k = Math.max(k, Math.abs(this.tk.at(s + i * v * .22, this.p).k)); return Math.sqrt(31 * grip / Math.max(k, 1e-4)); }
  drive(c, dt) { // piloto automático (adversários e volta de chegada)
    const tk = this.tk, me = this.me, k = tk.at(c.s + c.v * .5, this.p).k;
    c.laneT -= dt; if (c.laneT < 0) { c.laneT = 2 + Math.random() * 3; c.off = (Math.random() - .5) * tk.hw * .9; }
    let lane = (c.off || 0) + clamp(k * 60, -1, 1) * tk.hw * .4, block = 1e9;
    for (const o of this.cars) if (o !== c) { const g = o.s - c.s; if (g > 0 && g < 16 + (c.v - o.v) * 1.2 && Math.abs(o.d - c.d) < 2.5) { lane = o.d + (o.d > 0 ? -1 : 1) * 3.6; if (g < 7 && Math.abs(o.d - c.d) < 2) block = o.v * .98; } }
    lane = clamp(lane, -tk.hw + 1.8, tk.hw - 1.8); c.lane += clamp(lane - c.lane, -4 * dt, 4 * dt);
    let f = c.me ? .6 : c.f; if (!c.me) { const g = c.s - me.s; f *= g > 0 ? 1 - this.lv.back * clamp(g / 110, 0, 1) : 1 + this.lv.push * clamp(-g / 90, 0, 1); }
    return { want: clamp((c.lane - c.d) * .09, -.2, .2), v: Math.min(this.lv.v * f * c.spec.vmax, this.curveV(c.s, c.v, c.spec.grip), block) };
  }
  step(dt, input) {
    const tk = this.tk, lv = this.lv; if (this.go) this.t += dt;
    for (const c of this.cars) {
      const sp = c.spec, auto = !c.me || c.end !== null, p = tk.at(c.s, this.p), k = p.k, acc = 15 * sp.acc; let vt, want = 0, st = 0;
      const off = Math.max(0, Math.abs(c.d) - tk.hw - .2);
      if (auto) { const r = this.drive(c, dt); vt = r.v; want = r.want; st = clamp(want * 4 + k * 22, -1, 1); }
      else {
        st = input.steer; const gas = this.opt.auto || input.gas; vt = gas ? lv.v * sp.vmax : 0;
        if (this.opt.auto || this.opt.help === 'muita') vt = Math.min(vt, this.curveV(c.s, c.v, sp.grip * 1.12));
        if (off > .6) vt = Math.min(vt, lv.v * (this.opt.help === 'muita' ? .6 : .48)); if (input.brake) vt = 0; c.gas = gas && !input.brake;
      }
      if (!this.go) { vt = 0; c.v = 0; }
      c.v = vt > c.v ? Math.min(vt, c.v + acc * (1.08 - .8 * c.v / (lv.v * 1.05)) * dt) : Math.max(vt, c.v - (c.me && input.brake && !c.end ? 30 : off > .6 ? 20 : c.me && vt === 0 ? 7 : 16) * dt);
      const u = c.v / lv.v, dsdt = c.v * Math.cos(c.a) / Math.max(.5, 1 - k * c.d); c.steer += (st - c.steer) * Math.min(1, dt * 9);
      const help = auto ? 'muita' : this.opt.help;
      if (help === 'muita') { // o carro já faz a curva; o botão escolhe o lado
        if (!auto) { want = c.steer * .25; const room = tk.hw + .6 - Math.abs(c.d); if (c.d * want > 0) want *= clamp(room / 2.2, 0, 1); if (room < 0) want -= Math.sign(c.d) * .1; }
        c.a += (want - c.a) * Math.min(1, dt * 6.5); c.yaw = k * c.v + (want - c.a) * 3;
      } else { const grip = Math.min(1.25, 42 * sp.grip / Math.max(c.v, 6)), base = help === 'pouca' ? .8 : 0; c.yaw = c.steer * grip * Math.min(1, c.v / 7) * (help === 'pouca' ? .62 : 1);
        c.a += (c.yaw - k * dsdt * (1 - base)) * dt; if (Math.abs(st) < .1) c.a -= c.a * Math.min(1, dt * (help === 'pouca' ? 2.6 : .7)); c.yaw += k * c.v * base; }
      c.a = clamp(c.a, -.75, .75);
      const before = c.s; c.s += dsdt * dt; c.d += c.v * Math.sin(c.a) * dt; c.dirt = off > 0 ? Math.min(1, u * 1.6) : 0; c.slip = Math.max(0, Math.abs(c.yaw) * c.v / 42 - .72);
      const W = tk.wall; if (Math.abs(c.d) > W) { const s = Math.sign(c.d), into = Math.max(0, c.a * s); c.d = W * s; if (into > .02) { if (c.me && c.hit <= 0) this.on.bump(.25 + into * u); c.v *= 1 - Math.min(.35, into * .8); c.a = -s * Math.min(.14, into * .4); c.hit = .35; } }
      c.hit -= dt;
      if (this.go && before < this.goal && c.s >= this.goal && c.end === null) { c.end = this.t - (c.s - this.goal) / Math.max(1, c.v); this.on.finish(c); }
      if (c.me && c.end === null && Math.floor(before / this.L) !== Math.floor(c.s / this.L) && c.s < this.goal && c.s > this.L * .5) this.on.lap(Math.floor(c.s / this.L) + 1);
    }
    // contato entre carros: empurra de lado, sem rodar
    const C = this.cars; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const a = C[i], b = C[j], ds = b.s - a.s, dd = b.d - a.d, ln = (a.spec.len + b.spec.len) / 2, wd = 1.95; if (Math.abs(ds) < ln && Math.abs(dd) < wd) {
      const ox = wd - Math.abs(dd), oz = ln - Math.abs(ds), m = a.me || b.me; if (ox < oz * .8 || Math.abs(ds) < 2) { const s = dd >= 0 ? 1 : -1, q = ox * .5 * Math.min(1, dt * 14); a.d -= s * q; b.d += s * q; if (m && a.hit <= 0 && b.hit <= 0) { this.on.bump(.2); a.hit = b.hit = .5; } }
      else { const r = ds > 0 ? a : b, f = ds > 0 ? b : a; r.s -= oz * .5 * Math.min(1, dt * 10); if (r.v > f.v) { if (m && r.v - f.v > 3 && r.hit <= 0) { this.on.bump(.3); r.hit = .5; } const v = f.v; f.v = Math.min(f.v + (r.v - v) * .3, lv.v); r.v = v * .97; } } } }
  }
  results() { // quem ainda não chegou recebe o tempo estimado
    return this.cars.map(c => ({ c, t: c.end ?? this.t + (this.goal - c.s) / Math.max(18, c.v) })).sort((a, b) => a.t - b.t);
  }
}
