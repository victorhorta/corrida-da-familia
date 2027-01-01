// Sons sintetizados (sem arquivos): motor, vento, batida, contagem, buzina, vitória
let ctx, out, eng, wind, on = true;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ctx = new A(); } catch { return; }
  out = ctx.createGain(); out.gain.value = on ? .7 : 0; const cp = ctx.createDynamicsCompressor(); out.connect(cp).connect(ctx.destination);
  const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(), ws = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.4); ws.curve = c; g.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = 1.2;
  const os = [['sawtooth', 1, .3], ['sawtooth', 1.007, .22], ['square', .5, .26], ['triangle', 2.01, .14]].map(([t, m, v]) => { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = t; q.gain.value = v; o.connect(q).connect(ws); o.start(); return [o, m]; });
  ws.connect(lp).connect(g).connect(out); eng = { g, lp, os };
  const loop = (type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b).connect(v).connect(out); s.start(); return { b, v }; };
  wind = { w: loop('bandpass', 500, .5), d: loop('lowpass', 240, .7), s: loop('bandpass', 1500, 5) };
  initAudio.noise = n;
}
export const setSound = v => { on = v; if (ctx) out.gain.setTargetAtTime(v ? .7 : 0, ctx.currentTime, .05); };
export const suspend = v => { if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(() => {}); };
export function engine(u, load, pitch, dirt, skid, live) { // u = 0..1 velocidade
  if (!ctx) return; const t = ctx.currentTime, G = [0, .2, .38, .58, .8, 1.2]; let k = 0; while (k < 4 && u > G[k + 1]) k++;
  const rev = .34 + .66 * Math.min(1, (u - G[k] * .55) / (G[k + 1] - G[k] * .55)), f = (38 + rev * 92) * pitch;
  eng.os.forEach(([o, m]) => o.frequency.setTargetAtTime(f * m, t, .05)); eng.lp.frequency.setTargetAtTime(260 + rev * 1100 + load * 900, t, .08);
  eng.g.gain.setTargetAtTime(live ? .1 + load * .09 : 0, t, .08); wind.w.v.gain.setTargetAtTime(live ? u * u * .16 : 0, t, .1); wind.w.b.frequency.setTargetAtTime(300 + u * 900, t, .1);
  wind.d.v.gain.setTargetAtTime(live ? dirt * .5 : 0, t, .06); wind.s.v.gain.setTargetAtTime(live ? skid * .12 : 0, t, .06);
}
function tone(f, t0, d, type = 'square', v = .18, f2) { if (!ctx) return; const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); }
export const beep = go => tone(go ? 880 : 440, 0, go ? .7 : .22, 'square', .14);
export const click = () => tone(620, 0, .07, 'triangle', .16, 900);
export const horn = () => { tone(392, 0, .4, 'sawtooth', .12); tone(494, 0, .4, 'sawtooth', .12); };
export const passed = () => { tone(660, 0, .1, 'triangle', .2); tone(990, .09, .16, 'triangle', .2); };
export const win = k => (k ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587]).forEach((f, i, a) => { tone(f, i * .15, i === a.length - 1 ? .7 : .17, 'square', .11); tone(f / 2, i * .15, .2, 'triangle', .16); });
export function thud(v) { if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = initAudio.noise; b.type = 'lowpass'; b.frequency.value = 420; g.gain.setValueAtTime(Math.min(.8, v), t); g.gain.exponentialRampToValueAtTime(.001, t + .25); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + .3); tone(90, 0, .18, 'sine', Math.min(.5, v), 45); }
