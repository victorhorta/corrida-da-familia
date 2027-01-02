// Sons sintetizados. O motor é montado explosão por explosão: cada cilindro gera um pulso de pressão que
// passa pelas ressonâncias do escapamento. Cada carro tem três gravações (baixa, média e alta rotação) que se misturam.
let ctx, out, fx, me = null, amb, on = true; const riv = [];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- motor ----------
export function engineLoop(p, rpm, sr) { // trecho que repete sem emenda; função pura (também usada nos testes)
  const cyc = Math.max(4, Math.round((p.jato ? 1.7 : .55) * rpm / 120)), N = Math.round(cyc * 120 / rpm * sr), x = new Float32Array(N), n = p.cyl; let seed = 7 + n * 31; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const off = [], amp = []; for (let i = 0; i < n; i++) { off.push((R() - .5) * p.uneven * 1.3); amp.push(1 - R() * (.12 + p.uneven)); } // ordem de ignição desigual = borbulhar de V8
  const wide = clamp(.0034 - rpm * 2.2e-7, .0011, .0034) / p.tone;
  if (p.jato) { const h = (m, a) => { const k = Math.round(cyc * m); for (let i = 0; i < N; i++) x[i] += a * Math.sin(2 * Math.PI * k * i / N); }; for (let i = 0; i < N; i++) x[i] = (R() * 2 - 1) * .8; h(14, .1); h(14.13, .07); h(21.07, .05); } // turbina: sopro largo e o assobio das pás
  else for (let c = 0; c < cyc; c++) for (let i = 0; i < n; i++) { const at = (c + (i + off[i]) / n) / cyc * N, a = amp[i] * (.92 + R() * .16), len = Math.round(wide * 4.5 * sr), i0 = Math.floor(at);
    for (let k = 0; k < len; k++) { const t = k / sr / wide, e = Math.exp(-t * 1.5), q = (i0 + k + N) % N; x[q] += a * (Math.sin(Math.PI * Math.min(t, 2.6)) * e + (R() * 2 - 1) * p.rasp * .35 * e * (t < 1.4 ? 1 : .3)); } }
  // ressonâncias do escapamento (duas voltas no laço para a emenda sumir)
  const y = new Float32Array(N), T = p.tone; for (const [f, g, q] of [[82 * T, 1.5 * p.bass, 3], [168 * T, 1.15 * p.bass, 4], [335 * T, .85, 5], [690 * T, .5, 5], [1350 * T, .3 + p.rasp * .25, 4], [2700 * T, .1 + p.rasp * .2, 3]]) {
    const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let k = -N; k < N; k++) { const i = (k + N) % N, v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; if (k >= 0) y[i] += v * g * 2.4; } }
  let m = 0, s = 0; for (let i = 0; i < N; i++) { y[i] += x[i] * .16; m += y[i]; } m /= N; for (let i = 0; i < N; i++) { y[i] -= m; s += y[i] * y[i]; }
  s = Math.sqrt(s / N) || 1; for (let i = 0; i < N; i++) y[i] = Math.tanh(y[i] / s * .42) * .9; return y;
}
const LAY = p => [p.idle * 1.25, Math.sqrt(p.idle * 1.25 * p.max * .9), p.max * .9], bank = {};
function buffers(id, p) { return bank[id] ||= LAY(p).map(r => { const d = engineLoop(p, r, 32000), b = ctx.createBuffer(1, d.length, 32000); b.copyToChannel(d, 0); return [b, r]; }); }
export const prepare = L => { if (ctx) L.forEach((s, i) => setTimeout(() => ctx && buffers(s.id, s.snd), i * 12)); };
class Motor {
  constructor(lvl) { this.lvl = lvl; this.g = ctx.createGain(); this.g.gain.value = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .5; this.lp.frequency.value = 900; this.lp.connect(this.g); if (ctx.createStereoPanner) { this.pn = ctx.createStereoPanner(); this.g.connect(this.pn).connect(out); } else this.g.connect(out); this.gear = 0; this.sh = 0; this.rpm = 0; this.L = []; }
  load(id, p, key = id) { if (this.key === key) return; this.key = key; this.p = p; this.gear = 0; this.rpm = p.idle; const t = ctx.currentTime; this.L.forEach(l => { l.g.gain.setTargetAtTime(0, t, .04); l.s.stop(t + .25); });
    this.L = buffers(id, p).map(([b, r]) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.lp); s.start(0, Math.random() * b.duration); return { s, g, r }; }); }
  set(dt, u, gas, vol, { free, pan = 0, dop = 1 } = {}) {
    const p = this.p, G = [.17, .31, .47, .66, .86, 1.14], t = ctx.currentTime; this.sh -= dt; let want;
    if (p.jato) want = p.idle + (p.max - p.idle) * (free ? gas * .5 : clamp(.25 + u * .7, 0, 1)); // turbina não tem marcha
    else if (free) want = p.idle + gas * (p.max - p.idle) * .55; // acelerando parado na largada
    else { if (this.sh <= 0) { if (u > G[this.gear] * .97 && this.gear < 5) { this.gear++; this.sh = .17; this.up = true; } else if (this.gear > 0 && u < G[this.gear - 1] * .74) { this.gear--; this.sh = .12; this.up = false; } } want = Math.max(p.idle, p.max * .97 * u / G[this.gear]); if (this.gear === 0 && gas > .5) want = Math.max(want, p.max * .42); }
    this.rpm += (want - this.rpm) * Math.min(1, dt * (free ? 5 : 13)); const shift = this.sh > 0 && this.up && !free, load = shift ? .12 : gas, r = this.rpm * (1 + Math.sin(t * 9) * .004) * dop, x = clamp(Math.log(r / this.L[0].r) / Math.log(this.L[2].r / this.L[0].r) * 2, 0, 2);
    const w = [clamp(1 - x, 0, 1), 1 - Math.abs(x - 1), clamp(x - 1, 0, 1)]; this.L.forEach((l, i) => { l.s.playbackRate.setTargetAtTime(clamp(r / l.r, .25, 4), t, .025); l.g.gain.setTargetAtTime(Math.sqrt(Math.max(0, w[i])), t, .03); });
    const k = clamp(r / p.max, 0, 1); this.lp.frequency.setTargetAtTime((420 + k * 1900) * (.55 + load * 1.5), t, .05); this.g.gain.setTargetAtTime(vol * this.lvl * (.5 + .3 * k + .32 * load) * (shift ? .55 : 1), t, .035); this.pn?.pan.setTargetAtTime(pan, t, .06);
    if (!p.jato && this.was > .6 && gas < .2 && k > .55 && vol > .5 || (shift && !this.sw && k > .6 && p.rasp > .48)) pops(vol * p.rasp, p.tone); this.was = gas; this.sw = shift;
  }
  mute() { this.g.gain.setTargetAtTime(0, ctx.currentTime, .06); }
}
function pops(v, tone) { for (let i = 0, t = .03; i < 3; i++, t += .05 + Math.random() * .08) burst(t, .05, 'bandpass', 420 * tone + Math.random() * 300, 1.2, v * .55); }

// ---------- base ----------
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ctx = new A(); } catch { return; }
  const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.attack.value = .004; cp.release.value = .18; fx = ctx.createGain(); fx.gain.value = on ? .85 : 0; out = ctx.createGain(); out.connect(fx); fx.connect(cp).connect(ctx.destination);
  const n = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; initAudio.noise = n;
  const loop = (type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b).connect(v).connect(out); s.start(0, Math.random() * 2); return { b, v, s }; };
  amb = { wind: loop('bandpass', 600, .4), road: loop('lowpass', 190, .6), dirt: loop('lowpass', 420, .8), s1: loop('bandpass', 880, 14), s2: loop('bandpass', 1330, 11) };
  me = new Motor(.5); riv.push(new Motor(.4), new Motor(.4));
  mus = ctx.createGain(); mus.gain.value = 0; duck = ctx.createGain(); mus.connect(duck).connect(fx); get('gritos').then(b => voz = b).catch(() => {}); tune();
}
export const setSound = v => { on = v; if (ctx) fx.gain.setTargetAtTime(v ? .85 : 0, ctx.currentTime, .05); };
export const fade = v => { if (ctx) out.gain.setTargetAtTime(v, ctx.currentTime, .3); };
export const suspend = v => { if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(() => {}); };
export function quiet() { if (!ctx) return; me.mute(); riv.forEach(m => m.mute()); for (const k in amb) amb[k].v.gain.setTargetAtTime(0, ctx.currentTime, .06); }
export function drive(s) { // chamado a cada quadro
  if (!ctx) return; const t = ctx.currentTime, { u } = s; me.load(s.id, s.snd); me.set(s.dt, u, s.gas, 1, { free: s.free });
  const L = [...s.rivals]; riv.forEach(m => { const i = L.findIndex(r => r.key === m.key); m.cur = i >= 0 ? L.splice(i, 1)[0] : null; }); // mantém a voz de quem continua perto
  riv.forEach(m => { const r = m.cur || L.shift(); if (!r) return m.mute(); m.load(r.id, r.snd, r.key); m.set(s.dt, r.u, s.free ? .15 : .8, 1 / (1 + (r.dist / 7) ** 1.6), { free: s.free, pan: r.pan * .85, dop: clamp(1 - r.rel / 110, .8, 1.25) }); });
  const g = (k, v, c = .08) => amb[k].v.gain.setTargetAtTime(v, t, c); g('wind', u * u * .13); amb.wind.b.frequency.setTargetAtTime(350 + u * 850, t, .1); g('road', u * .3); g('dirt', s.dirt * .6, .05);
  const q = s.skid * (.75 + .25 * Math.sin(t * 23)); g('s1', q * .5, .04); g('s2', q * .32, .04); amb.s1.b.frequency.setTargetAtTime(820 + u * 130 + Math.sin(t * 7) * 30, t, .05);
}
// ---------- efeitos ----------
function tone(f, t0, d, type = 'square', v = .18, f2) { if (!ctx) return; const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setValueAtTime(v, t + d * .5); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(fx); o.start(t); o.stop(t + d + .05); }
function burst(t0, d, type, f, q, v) { const t = ctx.currentTime + t0, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = initAudio.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(fx); s.start(t, Math.random() * 2); s.stop(t + d + .03); }
export const turbo = () => { if (!ctx) return; burst(0, .5, 'bandpass', 900, .8, .5); burst(.08, 1.1, 'lowpass', 600, .6, .55); tone(260, 0, .7, 'sawtooth', .07, 1100); tone(130, 0, .8, 'sine', .25, 320); }; // pós-combustor no máximo
export const premio = () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, i * .08, .4, 'triangle', .2); tone(f * 2, i * .08, .3, 'sine', .06); });
export const beep = go => tone(go ? 880 : 440, 0, go ? .7 : .22, 'square', .14);
export const click = () => tone(620, 0, .07, 'triangle', .16, 900);
export const horn = () => { for (const f of [392, 494]) { tone(f, 0, .45, 'sawtooth', .1); tone(f * 1.005, 0, .45, 'square', .05); } };
export const passed = () => { tone(660, 0, .1, 'triangle', .2); tone(990, .09, .16, 'triangle', .2); };
export const win = k => (k ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587]).forEach((f, i, a) => { tone(f, i * .15, i === a.length - 1 ? .7 : .17, 'square', .11); tone(f / 2, i * .15, .2, 'triangle', .16); });
export function crash(v, wall) { // baque grave + lata amassando + ressonâncias de metal
  if (!ctx) return; v = clamp(v, .05, 1); tone(95, 0, .2, 'sine', .55 * v, 38); burst(0, .1 + v * .12, 'lowpass', 700 + v * 900, .7, .9 * v); burst(.012, .16 + v * .2, 'bandpass', 1900, .8, .4 * v);
  for (let i = 0; i < 3 + v * 4; i++) tone((wall ? 420 : 260) + Math.random() * 1700, Math.random() * .03, .07 + Math.random() * .16 * (wall ? 1.8 : 1), 'triangle', .07 * v); if (v > .45) for (let i = 0; i < 4; i++) burst(.09 + Math.random() * .22, .03, 'highpass', 3200, .7, .14 * v);
}

// ---------- música e gritos (arquivos de som/, gerados por tools/musica*.py) ----------
let mus, duck, voz, want = null, now = null, vol = .3, musOn = true, vozOn = true, vEnd = 0; const LEN = { pocos: 60, praia: 128 * 60 / 138, serra: 128 * 60 / 126, rio: 60, neon: 128 * 60 / 144, copa: 32 * 60 / 116, chegada: 32 * 60 / 132, podio: 48 * 60 / 112, campeao: 64 * 60 / 150, derrota: 32 * 60 / 92 };
const get = f => fetch(new URL(`../som/${f}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no)));
async function tune() { // troca de música; o arquivo tem sobra nas pontas para o laço não ter emenda
  if (!ctx || !musOn || !want || now?.id === want) return; const id = want, old = now; now = { id }; if (old?.s) { old.g.gain.setTargetAtTime(0, ctx.currentTime, .15); old.s.stop(ctx.currentTime + 1); }
  try { const b = await get(id); if (now?.id !== id) return; now.b = b; play(); } catch { if (now?.id === id) now = null; }
}
function play() { if (!now?.b) return; const t = ctx.currentTime; if (now.s) { now.g.gain.setTargetAtTime(0, t, .05); now.s.stop(t + .4); } const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = now.b; s.loop = true; s.loopStart = .29; s.loopEnd = .29 + LEN[now.id]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .05); s.connect(g).connect(mus); s.start(t, .29); now.s = s; now.g = g; mus.gain.setTargetAtTime(musOn ? vol : 0, t, .1); }
export const music = (id, v, restart) => { want = id; vol = v; if (!ctx) return; mus.gain.setTargetAtTime(musOn ? vol : 0, ctx.currentTime, .15); if (now?.id === id) { if (restart) play(); } else tune(); };
export const musicVol = v => music(want, v);
export const setMusic = v => { musOn = v; if (!ctx) return; if (!v && now) { now.s?.stop(ctx.currentTime + .4); now = null; } mus.gain.setTargetAtTime(v ? vol : 0, ctx.currentTime, .08); if (v) tune(); };
export const setVoice = v => { vozOn = v; };
const SAY = {"omg":[[0.136,1.542]],"faaah":[[1.809,1.636]],"letsgo":[[3.577,0.814],[4.522,0.885]],"awesome":[[5.539,0.989],[6.659,1.274],[8.064,0.815]],"yeah":[[9.01,0.963]],"woohoo":[[10.105,0.752],[10.988,1.09]],"gotthis":[[12.209,1.028],[13.368,0.953]],"noway":[[14.452,1.163],[15.747,0.674]],"uhoh":[[16.553,0.922],[17.606,1.159]],"comeon":[[18.897,0.781],[19.809,0.9]],"final":[[20.84,0.738]],"youwin":[[21.71,1.907]]}, last = {}; let prev, omgT = 0; // omgT: o oh my god descansa um pouco antes de repetir
export function shout(ids, cool = 0, first = false) { // cool = descanso em segundos para não repetir demais; first = fala importante, passa na frente
  if (!ctx || !voz || !vozOn || ctx.state !== 'running') return false; const t = ctx.currentTime, L = [].concat(ids), key = L[0]; if (t < (last[key] || 0) || (!first && t < vEnd + 1)) return false; last[key] = t + cool;
  const M = L.length > 1 ? L.filter(x => x !== prev && (x !== 'omg' || t > omgT)) : L, V = SAY[prev = M[Math.random() * M.length | 0]], [a, d] = V[Math.random() * V.length | 0], s = ctx.createBufferSource(), g = ctx.createGain(), e = ctx.createDelay(.3), eg = ctx.createGain(); s.buffer = voz; g.gain.value = .62; e.delayTime.value = .13; eg.gain.value = .2; s.connect(g).connect(fx); g.connect(e).connect(eg).connect(fx); if (prev === 'omg') omgT = t + 14; s.start(t, a, d + .06); vEnd = t + d; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.45, t, .03); duck.gain.setTargetAtTime(1, t + d, .18); shout.log?.push(prev); return true;
}
// torcida gravada em arquivo; some devagar quando a tela muda
let tor, torB; export function torcida(v = .6) { if (!ctx) return; const toca = b => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(fx); s.start(); tor = { s, g }; s.onended = () => { if (tor?.s === s) tor = null; }; torcida.n = (torcida.n || 0) + 1; }; calaTorcida(); const id = calaTorcida.id; if (torB) toca(torB); else get('torcida').then(b => { torB = b; if (id === calaTorcida.id) toca(b); }).catch(() => {}); }
export function calaTorcida() { calaTorcida.id = (calaTorcida.id || 0) + 1; if (tor) { tor.g.gain.setTargetAtTime(0, ctx.currentTime, .2); try { tor.s.stop(ctx.currentTime + 1.2); } catch {} tor = null; } }
export const conta = k => tone(700 + k * 26, 0, .05, 'square', .07);
export const trofeu = l => [[784, 1047, 1319, 1568], [659, 880, 1109], [587, 784, 988]][l].forEach((f, i) => { tone(f, i * .09, .5, 'triangle', .2); tone(f * 2, i * .09, .35, 'sine', .07); });
export const troca = up => tone(up ? 520 : 420, 0, .16, 'triangle', .16, up ? 880 : 260);
export const pisao = () => { if (!ctx) return; tone(110, 0, .16, 'sine', .5, 42); burst(0, .09, 'lowpass', 900, .7, .5); };
export const pulo = () => { if (!ctx) return; tone(140, 0, .1, 'sine', .28, 60); burst(0, .05, 'lowpass', 1400, .7, .2); };
export const giro = () => { if (!ctx) return; burst(0, .26, 'bandpass', 700, 1.2, .35); burst(.06, .2, 'bandpass', 1500, 1.4, .2); };
export const triste = () => [311, 294, 277, 233].forEach((f, i) => { tone(f, i * .34, i === 3 ? 1.1 : .32, 'sawtooth', .1, i === 3 ? f * .84 : f * .97); tone(f / 2, i * .34, i === 3 ? 1.1 : .32, 'triangle', .16, i === 3 ? f * .42 : f * .485); });
export const state = () => ({ musica: now?.s ? now.id : null, dur: now?.b?.duration, voz: voz?.duration, ctx: ctx?.state, vol: mus?.gain.value });
