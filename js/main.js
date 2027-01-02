// Jogo: menus, câmera, controles, HUD e laço principal
import * as THREE from 'three';
import { CARS, makeCar } from './cars.js';
import { TRACKS, makeTrack } from './tracks.js';
import { buildWorld } from './world.js';
import { Race, LEVEL, KMH } from './race.js';
import { glow } from './textures.js';
import * as snd from './audio.js';

const $ = i => document.getElementById(i), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const mobile = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- opções ----------
const DEF = { car: 0, color: {}, track: 0, laps: 3, rivals: 5, level: 'facil', auto: true, help: 'muita', cam: 'longe', quality: 'auto', sound: true, music: true, voice: true, map: true, name: 'Você', best: {} };
let opt = { ...DEF }; try { opt = { ...DEF, ...JSON.parse(localStorage.getItem('corrida') || '{}') }; } catch {}
opt.car = clamp(opt.car | 0, 0, CARS.length - 1); opt.track = clamp(opt.track | 0, 0, TRACKS.length - 1); if (!LEVEL[opt.level]) opt.level = 'facil';
const voltas = () => Math.min(opt.laps, TRACKS[opt.track].max || 99); // pistas longas limitam as voltas
const save = () => { try { localStorage.setItem('corrida', JSON.stringify(opt)); } catch {} };
const YN = [[true, 'Ligada'], [false, 'Desligada']];
const OPTS = [
  ['auto', 'Aceleração automática', 'Ligada: o carro acelera sozinho e só é preciso virar.', YN],
  ['help', 'Ajuda na direção', 'Muita: o carro faz a curva sozinho e as setas só escolhem o lado.', [['muita', 'Muita'], ['pouca', 'Pouca'], ['nenhuma', 'Nenhuma']]],
  ['level', 'Dificuldade', 'Muda a velocidade da corrida e dos adversários.', [['facil', 'Fácil'], ['medio', 'Médio'], ['dificil', 'Difícil']]],
  ['laps', 'Voltas', 'No Rio de Janeiro é sempre uma: a ida e a volta completas.', [[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10']]],
  ['rivals', 'Adversários', '', [[1, '1'], [3, '3'], [5, '5'], [7, '7']]],
  ['cam', 'Câmera', 'Sempre atrás do carro.', [['perto', 'Perto'], ['longe', 'Longe']]],
  ['map', 'Mapa na tela', '', [[true, 'Ligado'], [false, 'Desligado']]],
  ['sound', 'Som', 'Liga ou desliga tudo.', [[true, 'Ligado'], [false, 'Desligado']]],
  ['music', 'Música', '', YN],
  ['voice', 'Gritos', 'Oh yeah! Oh my god!', [[true, 'Ligados'], [false, 'Desligados']]],
  ['quality', 'Qualidade da imagem', 'Se travar, escolha Baixa.', [['auto', 'Auto'], ['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']]],
];

// ---------- renderizador ----------
const canvas = $('tela'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('carregando').querySelector('p').textContent = 'Este navegador não abriu o 3D. Tente pelo Chrome ou Safari atualizado.'; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const cam = new THREE.PerspectiveCamera(60, 1, .3, 3200);
const Q = () => ({ baixa: 0, media: 1, alta: 2 })[opt.quality] ?? (mobile ? 1 : 2);
let dpr = 1, dprMax = 1; const setDpr = () => { dprMax = Math.min(devicePixelRatio || 1, [1, 1.5, 2][Q()]); dpr = dprMax; renderer.shadowMap.enabled = Q() > 0; };
let vw = 0, vh = 0;
function resize() { vw = innerWidth; vh = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); cam.aspect = vw / vh; drawMapBase(); }
addEventListener('resize', resize); document.addEventListener('fullscreenchange', () => setTimeout(resize, 150));

let world = null, race = null, state = 'load', racers = [], hero = null, orbit = .6, time = 0, clock = 0, cd = 0, busy = false;
const dust = []; { const t = glow(); for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; dust.push({ s, l: 0, v: new THREE.Vector3() }); } } let di = 0;

async function loadWorld() {
  busy = true; $('carregando').hidden = false; const bar = $('barra'), q = Q(); setDpr(); resize();
  clearCars(); hero?.dispose(); hero = null; const old = world; world = null; old?.dispose();
  world = await buildWorld(renderer, TRACKS[opt.track], q, p => bar.style.width = p * 100 + '%'); world.q = q; world.id = opt.track; world.setExposure(renderer); dust.forEach(d => world.scene.add(d.s));
  drawMapBase(); showHero(); pose(hero, -6, 0); world.update(0, hero.group.position);
  setCamMenu(); try { await renderer.compileAsync(world.scene, cam); } catch {} renderer.render(world.scene, cam);
  bar.style.width = '100%'; $('carregando').hidden = true; busy = false;
}
const colorOf = i => CARS[i].colors[(opt.color[CARS[i].id] ?? 0) % 5];
function showHero() { if (hero) { world.scene.remove(hero.group); hero.dispose(); } hero = makeCar(CARS[opt.car].id, colorOf(opt.car)); world.scene.add(hero.group); pose(hero, -6, 0); }
function clearCars() { racers.forEach(r => { world?.scene.remove(r.car.group); r.car.dispose(); }); racers = []; race = null; }

const P = {}, eul = new THREE.Euler(), giro = new THREE.Quaternion(), CIMA = new THREE.Vector3(0, 1, 0);
function pose(car, s, d, a = 0, roll = 0, pitch = 0) { const p = world.track.at(s, P), g = car.group; g.position.set(p.x - Math.cos(p.h) * d, p.y, p.z + Math.sin(p.h) * d); if (world.track.laco && p.p) { g.rotation.order = 'YXZ'; g.quaternion.setFromEuler(eul.set(-p.p, p.h, 0, 'YXZ')).multiply(giro.setFromAxisAngle(CIMA, -a)); } else g.rotation.set(-Math.atan(p.g), p.h - a, 0, 'YXZ'); car.body.rotation.z = roll; car.body.rotation.x = pitch; return g; }

// ---------- menu ----------
function outline(def, px) { const t = makeTrack(def), [a, b, c, d] = t.box, k = (px - 16) / Math.max(b - a, d - c); let s = ''; for (let i = 0; i < t.N; i += 4) s += (i ? 'L' : 'M') + (px / 2 - (t.X[i] - (a + b) / 2) * k).toFixed(1) + ' ' + (px / 2 - (t.Z[i] - (c + d) / 2) * k).toFixed(1); return s + 'Z'; }
$('pistas').innerHTML = TRACKS.map((t, i) => `<button class="pista ${t.id}" id="pista-${t.id}" data-i="${i}"><svg viewBox="0 0 72 72" aria-hidden="true"><path d="${outline(t, 72)}"/></svg><span><b>${t.name.replace(' de ', ' de\u00a0')}</b><small>${t.sub}</small></span></button>`).join('');
$('pistas').onclick = async e => { const b = e.target.closest('button'); if (!b || busy || +b.dataset.i === opt.track) return; snd.initAudio(); snd.click(); opt.track = +b.dataset.i; snd.music(TRACKS[opt.track].musica || TRACKS[opt.track].id, .25); save(); menuUI(); await loadWorld(); };
function menuUI() {
  const c = CARS[opt.car]; $('carro-nome').textContent = c.name; $('carro-tipo').textContent = c.kind;
  $('barras').innerHTML = ['Velocidade', 'Arranque', 'Curva'].map((n, i) => `<div><span>${n}</span><i><u style="width:${c.stat[i] * 20}%"></u></i></div>`).join('');
  $('cores').innerHTML = c.colors.map((k, i) => `<button style="--c:${k}" aria-label="Cor ${i + 1}" aria-pressed="${i === (opt.color[c.id] ?? 0)}" data-i="${i}"></button>`).join('');
  document.querySelectorAll('.pista').forEach((b, i) => b.setAttribute('aria-pressed', i === opt.track));
  $('resumo').textContent = `${voltas()} ${voltas() > 1 ? 'voltas' : 'volta'}, ${opt.rivals + 1} carros, ${{ facil: 'fácil', medio: 'médio', dificil: 'difícil' }[opt.level]}`;
}
const swap = k => { if (busy || state !== 'menu') return; snd.initAudio(); snd.click(); opt.car = (opt.car + k + CARS.length) % CARS.length; save(); menuUI(); showHero(); };
$('ant').onclick = () => swap(-1); $('prox').onclick = () => swap(1);
$('cores').onclick = e => { const b = e.target.closest('button'); if (!b) return; snd.initAudio(); snd.click(); opt.color[CARS[opt.car].id] = +b.dataset.i; save(); menuUI(); hero.setColor(colorOf(opt.car)); };
function setCamMenu() {
  cam.up.set(0, 1, 0);
  const g = hero.group.position, h = world.track.at(-6, P).h, wide = vw / vh > 1.15, big = Math.max(0, hero.spec.h - 1.9), r = (wide ? 6.9 : 11.5) + big * 3.4; orbit += calm ? 0 : .0016;
  const a = h + Math.sin(orbit) * .5 + .62; cam.fov = wide ? 42 : 46; cam.position.set(g.x + Math.sin(a) * r, g.y + 1.55 + big * .8, g.z + Math.cos(a) * r); cam.lookAt(g.x, g.y + .62 + big * .7, g.z);
  if (wide) cam.setViewOffset(vw, vh, vw * .18, vh * .13, vw, vh); else cam.setViewOffset(vw, vh, 0, vh * .2, vw, vh); cam.updateProjectionMatrix();
}
function screen(s) { state = s; document.body.dataset.s = s; }

// ---------- painel de opções ----------
function optUI() { $('lista').innerHTML = OPTS.map(([k, t, h, v]) => `<div class="op" role="group" aria-label="${t}"><div><b>${t}</b>${h ? `<small>${h}</small>` : ''}</div><div class="seg">${v.map(([x, l], i) => `<button id="op-${k}-${i}" data-k="${k}" data-i="${i}" aria-pressed="${opt[k] === x}">${l}</button>`).join('')}</div></div>`).join(''); $('nome').value = opt.name; }
$('lista').onclick = e => { const b = e.target.closest('button'); if (!b) return; snd.initAudio(); const o = OPTS.find(o => o[0] === b.dataset.k); opt[o[0]] = o[3][b.dataset.i][0]; if (o[0] === 'sound') snd.setSound(opt.sound); snd.setMusic(opt.music); snd.setVoice(opt.voice); snd.click(); save(); optUI(); menuUI(); applyOpts(); document.getElementById(b.id)?.focus({ preventScroll: true }); };
$('nome').oninput = e => { opt.name = e.target.value.trim().slice(0, 12) || 'Você'; if (race) race.me.name = opt.name; save(); };
function applyOpts() { if (race) { race.opt.auto = opt.auto; race.opt.help = opt.help; } document.body.classList.toggle('manual', !opt.auto); $('autobt').setAttribute('aria-pressed', opt.auto); $('mapa').hidden = !opt.map; }
let back = null;
const openOpts = () => { snd.initAudio(); snd.click(); back = state; $('op-livre').hidden = state !== 'menu'; optUI(); $('opcoes').hidden = false; $('opcoes').querySelector('.rol').scrollTop = 0; };
$('bt-op').onclick = openOpts; $('p-op').onclick = openOpts;
$('fechar').onclick = async () => { snd.click(); $('opcoes').hidden = true; if (back === 'menu' && world.q !== Q()) await loadWorld(); };

// ---------- navegação livre ----------
const lv = { x: 0, z: 0, h: 1.7, y: 0, yaw: 0, pit: 0, vx: 0, vz: 0, fast: false, ptr: new Map(), k: {} };
async function livre() {
  if (busy) return; snd.initAudio(); snd.click(); $('opcoes').hidden = true; full(false); if (world.q !== Q() || world.id !== opt.track) await loadWorld();
  const t = world.track.at(4, P), casa = TRACKS[opt.track].id === 'pocos'; Object.assign(lv, { x: t.x, z: t.z, h: 1.7, yaw: t.h, pit: .03, vx: 0, vz: 0, k: {} }); if (casa) Object.assign(lv, { x: 2.2, z: 7.5, yaw: 1.98, pit: .3 }); lv.y = world.alt(lv.x, lv.z); lv.ptr.clear();
  cam.up.set(0, 1, 0); cam.clearViewOffset(); screen('livre'); drawMapBase(); snd.musicVol(.15); say('Arraste para olhar');
}
$('bt-livre').onclick = livre; $('l-sair').onclick = () => { snd.click(); snd.musicVol(.25); screen('menu'); menuUI(); };
$('l-rap').onclick = () => { lv.fast = !lv.fast; $('l-rap').setAttribute('aria-pressed', lv.fast); snd.click(); };
for (const [b, k] of [['l-sobe', 'up'], ['l-desce', 'dn']]) { $(b).addEventListener('pointerdown', e => { e.preventDefault(); try { $(b).setPointerCapture(e.pointerId); } catch {} lv.k[k] = 1; }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $(b).addEventListener(t, () => lv.k[k] = 0); }
{ const z = $('l-toque'), pad = $('l-pad'), ponto = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } return [x, y]; };
  const bolinha = (x, y) => pad.firstElementChild.style.transform = `translate(${x * 60}%,${y * 60}%)`;
  z.addEventListener('pointerdown', e => { e.preventDefault(); try { z.setPointerCapture(e.pointerId); } catch {} const r = pad.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2), anda = d < r.width * .75 && ![...lv.ptr.values()].some(p => p.j), p = { x: e.clientX, y: e.clientY }; if (anda) { p.j = ponto(e); bolinha(...p.j); } lv.ptr.set(e.pointerId, p); });
  z.addEventListener('pointermove', e => { const p = lv.ptr.get(e.pointerId); if (!p) return; if (p.j) { p.j = ponto(e); bolinha(...p.j); return; } const k = 2.6 / Math.min(vw, vh); lv.yaw -= (e.clientX - p.x) * k; lv.pit = clamp(lv.pit - (e.clientY - p.y) * k, -1.5, 1.5); p.x = e.clientX; p.y = e.clientY; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, e => { if (lv.ptr.get(e.pointerId)?.j) bolinha(0, 0); lv.ptr.delete(e.pointerId); }); for (const t of ['touchstart', 'touchmove', 'contextmenu']) z.addEventListener(t, e => e.preventDefault(), { passive: false }); }
const LK = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'gl', ArrowRight: 'gr', KeyE: 'up', Space: 'up', KeyQ: 'dn', ShiftLeft: 'fast' };
$('mapa').addEventListener('pointerdown', e => { if (state !== 'livre' || !mp) return; e.preventDefault(); const r = mc.getBoundingClientRect(), a = mp(0, 0), k = a[0] - mp(1, 0)[0], x = (a[0] - (e.clientX - r.left)) / k, z = (a[1] - (e.clientY - r.top)) / k, n = world.track.near(x, z), q = world.track.at(n.i * world.track.ds, P); Object.assign(lv, { x: q.x, z: q.z, yaw: q.h, pit: .05, vx: 0, vz: 0 }); lv.y = world.alt(lv.x, lv.z); });
function frameLivre(dt) {
  const j = [...lv.ptr.values()].find(p => p.j)?.j || [0, 0], k = lv.k, f = clamp((k.f ? 1 : 0) - (k.b ? 1 : 0) - j[1], -1, 1), r = clamp((k.r ? 1 : 0) - (k.l ? 1 : 0) + j[0], -1, 1); lv.yaw += ((k.gl ? 1 : 0) - (k.gr ? 1 : 0)) * dt * 1.7;
  const v = (lv.fast || k.fast ? 24 : 6) * (1 + Math.max(0, lv.h - 4) * .03), s = Math.sin(lv.yaw), c = Math.cos(lv.yaw), a = Math.min(1, dt * 9); lv.vx = lerp(lv.vx, (s * f - c * r) * v, a); lv.vz = lerp(lv.vz, (c * f + s * r) * v, a);
  const [x0, x1, z0, z1] = world.track.box, n = Math.max(1, Math.ceil(v * dt / .4)), bate = (x, z, h) => world.dentro?.(x, z, h) && !world.dentro(lv.x, lv.z, lv.h);
  for (let i = 0; i < n; i++) { const x = clamp(lv.x + lv.vx * dt / n, x0 - 160, x1 + 160), z = clamp(lv.z + lv.vz * dt / n, z0 - 160, z1 + 160), m = .45, tx = x + Math.sign(lv.vx) * m, tz = z + Math.sign(lv.vz) * m; if (!bate(tx, lv.z, lv.h)) lv.x = x; if (!bate(lv.x, tz, lv.h)) lv.z = z; }
  const h = clamp(lv.h + ((k.up ? 1 : 0) - (k.dn ? 1 : 0)) * dt * (5 + lv.h * .35), 1.7, 120); if (!bate(lv.x, lv.z, h) && !(h < lv.h && world.dentro?.(lv.x, lv.z, h))) lv.h = h; lv.y = lerp(lv.y, world.alt(lv.x, lv.z), Math.min(1, dt * 10));
  cam.position.set(lv.x, lv.y + lv.h, lv.z); const q = Math.cos(lv.pit); cam.lookAt(lv.x + s * q, lv.y + lv.h + Math.sin(lv.pit), lv.z + c * q); cam.fov = vh > vw ? 74 : 62; cam.updateProjectionMatrix(); foco.set(lv.x + s * 14, lv.y, lv.z + c * 14);
  if (world.spot) { world.spot.position.copy(cam.position); world.spot.target.position.set(lv.x + s * 20, lv.y, lv.z + c * 20); }
  if (base) { const r = base.r, [x, y] = mp(lv.x, lv.z); mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, mc.width, mc.height); mx.drawImage(base, 0, 0); mx.scale(r, r); mx.translate(x, y); mx.rotate(-lv.yaw); mx.fillStyle = '#ffd21a'; mx.strokeStyle = '#16130f'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(0, -10); mx.lineTo(7, 7); mx.lineTo(0, 3.5); mx.lineTo(-7, 7); mx.closePath(); mx.fill(); mx.stroke(); }
}
const foco = new THREE.Vector3();

// ---------- tela cheia ----------
const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
async function full(tog) { const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; try { if (isFull()) { if (tog) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else if (f) await f.call(e, { navigationUI: 'hide' }); } catch {} try { if (isFull()) await screen_lock(); } catch {} }
const screen_lock = () => window.screen.orientation?.lock?.('landscape').catch(() => {});
if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) $('bt-full').hidden = true;
$('bt-full').onclick = () => { snd.initAudio(); full(true); };

// ---------- corrida ----------
const NAMES = ['Bia', 'Léo', 'Duda', 'Caio', 'Nina', 'Tico', 'Lulu'];
function start() {
  clearCars(); if (hero) { world.scene.remove(hero.group); hero.dispose(); hero = null; }
  const others = CARS.map((c, i) => i).filter(i => i !== opt.car).sort(() => Math.random() - .5), used = new Set([colorOf(opt.car)]);
  for (let i = 0; i < opt.rivals; i++) { const sp = CARS[others[i % others.length]], col = sp.colors.find(c => !used.has(c)) || sp.colors[2]; used.add(col); racers.push({ name: NAMES[i], spec: sp, color: col, car: makeCar(sp.id, col, world.q > 1) }); }
  racers.push({ me: true, name: opt.name, spec: CARS[opt.car], color: colorOf(opt.car), car: makeCar(CARS[opt.car].id, colorOf(opt.car)) });
  racers.forEach(r => { world.scene.add(r.car.group); r.roll = r.pitch = 0; });
  race = new Race(world.track, racers, { laps: voltas(), auto: opt.auto, help: opt.help, level: opt.level }, {
    bump: crash, lap: n => { say(n === voltas() ? 'Última volta!' : `Volta ${n}`); snd.shout(n === voltas() ? 'final' : 'comeon', 0, true); }, finish: c => { if (c.me) ended(); } });
  snd.fade(1); snd.music(TRACKS[opt.track].musica || TRACKS[opt.track].id, .4, true); snd.prepare(racers.map(r => r.spec)); place = race.cars.length; inp.keys = {}; cd = 4.2; camYaw = null; cam.clearViewOffset(); $('fim').hidden = $('pausa').hidden = true; $('luzes').dataset.n = 0; $('luzes').hidden = false; $('msg').className = ''; applyOpts(); hud(true); screen('race');
}
// batida: som, tremida e faíscas no ponto de contato
function crash(v, a, b) { const g = a.car.group.position, m = race.me.car.group.position, mine = a.me || b?.me, k = mine ? 1 : 1 / (1 + g.distanceTo(m) / 7); if (k > .12) snd.crash(v * k, !b); if (mine) { shake = Math.max(shake, Math.min(.6, v * .8)); if (v > .4) snd.shout(['omg', 'faaah', 'noway'], 2.5); else if (v > .2) snd.shout(['faaah', 'omg', 'uhoh'], 5); } if (k < .2) return;
  const h = b ? b.car.group.position : null; for (let i = 0; i < 3 + v * 9; i++) { const d = dust[di = (di + 1) % dust.length]; d.l = .5 + Math.random() * .4; d.k = 2; d.s.visible = true; if (h) d.s.position.lerpVectors(g, h, .5); else { const r = world.track.at(a.s, P), s = Math.sign(a.d) * .95; d.s.position.set(g.x - Math.cos(r.h) * s, g.y, g.z + Math.sin(r.h) * s); } d.s.position.y += .45 + Math.random() * .3; const r = a.car.group.rotation.y, q = a.v * .75; d.v.set(Math.sin(r) * q + (Math.random() - .5) * 7, 1.5 + Math.random() * 3.5, Math.cos(r) * q + (Math.random() - .5) * 7); d.s.material.color.set(Math.random() < .5 ? 0xffd27a : 0xff8a2a).multiplyScalar(2.2); d.s.scale.setScalar(.1 + Math.random() * .12); } }
let place = 0, shake = 0, camYaw = null, endT = 0;
function say(t, c = '') { const m = $('msg'); m.textContent = t; m.className = ''; void m.offsetWidth; m.className = 'on ' + c; }
function ended() { const i = race.results().findIndex(r => r.c.me); say(i === 0 ? 'Campeão!' : 'Chegada!', 'big'); snd.win(i < 3); setTimeout(() => snd.shout(i === 0 ? 'youwin' : i < 3 ? 'awesome' : 'woohoo', 0, true), 500); if (i < 3) setTimeout(() => snd.shout(i ? 'yeah' : 'woohoo', 0, true), 2600); endT = 3.4; if (i < 3 && !calm) confetti(); document.body.classList.add('fimv'); }
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
function results() {
  const r = race.results(), i = r.findIndex(x => x.c.me), key = TRACKS[opt.track].id + voltas() + opt.level, t = r[i].t, rec = !opt.best[key] || t < opt.best[key]; if (rec) { opt.best[key] = t; save(); }
  $('fim-t').textContent = i === 0 ? 'Você venceu!' : i < 3 ? `Pódio! ${i + 1}º lugar` : `${i + 1}º lugar`; $('fim-s').textContent = `${TRACKS[opt.track].name}, ${voltas()} ${voltas() > 1 ? 'voltas' : 'volta'}. ${rec ? 'Novo recorde' : 'Recorde'}: ${fmt(opt.best[key])}`;
  const ol = $('rank'); ol.replaceChildren(...r.map((x, j) => { const li = document.createElement('li'); if (x.c.me) li.className = 'eu'; for (const [c, v] of [['pos', `${j + 1}º`], ['cor', ''], ['nm', x.c.name], ['cr', x.c.spec.name], ['tp', j ? '+' + (x.t - r[0].t).toFixed(1).replace('.', ',') + ' s' : fmt(x.t)]]) { const s = document.createElement('span'); s.className = c; s.textContent = v; if (c === 'cor') s.style.background = x.c.color; li.append(s); } return li; }));
  $('fim').hidden = false; screen('fim'); snd.fade(.35); snd.musicVol(.25);
}
const toMenu = async () => { snd.quiet(); snd.music(TRACKS[opt.track].musica || TRACKS[opt.track].id, .25); document.body.classList.remove('fimv'); $('fim').hidden = $('pausa').hidden = true; clearCars(); screen('menu'); menuUI(); if (world.q !== Q() || world.id !== opt.track) await loadWorld(); else showHero(); };
const again = () => { document.body.classList.remove('fimv'); start(); };
$('jogar').onclick = () => { if (busy) return; snd.initAudio(); snd.setSound(opt.sound); snd.click(); full(false); start(); };
$('f-de-novo').onclick = () => { snd.click(); again(); }; $('f-menu').onclick = () => { snd.click(); toMenu(); };
$('f-prox').onclick = async () => { if (busy) return; snd.click(); opt.track = (opt.track + 1) % TRACKS.length; save(); menuUI(); $('fim').hidden = true; await loadWorld(); again(); };
const pause = v => { if (v && state !== 'race') return; $('pausa').hidden = !v; screen(v ? 'pausa' : 'race'); clock = 0; inp.ptr.clear(); inp.keys = {}; paint(); if (v) snd.quiet(); snd.musicVol(v ? .12 : .4); };
$('bt-pausa').onclick = () => { snd.click(); pause(true); }; $('p-cont').onclick = () => { snd.click(); pause(false); }; $('p-rec').onclick = () => { snd.click(); again(); }; $('p-menu').onclick = () => { snd.click(); toMenu(); };
$('autobt').onclick = () => { opt.auto = !opt.auto; save(); applyOpts(); snd.click(); say(opt.auto ? 'Aceleração automática' : 'Use o pedal verde'); };
$('bt-buz').onclick = () => snd.horn();
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); snd.suspend(true); } else snd.suspend(false); });

// ---------- controles ----------
const inp = { ptr: new Map(), keys: {}, steer: 0, gas: false, brake: false };
const zone = $('toque'), zoneOf = e => { // com aceleração automática, metade esquerda / direita da tela
  const x = e.clientX / vw, y = e.clientY / vh; if (opt.auto) return x < .5 ? 'esq' : 'dir';
  for (const k of ['esq', 'dir', 'gas', 'freio']) { const r = $('c-' + k).getBoundingClientRect(), m = 14; if (e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m) return k; } return y > .35 && x < .5 ? (x < .22 ? 'esq' : 'dir') : x >= .5 ? 'gas' : ''; };
const paint = () => { for (const k of ['esq', 'dir', 'gas', 'freio']) $('c-' + k).classList.toggle('on', held(k)); };
const KEY = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'freio', KeyS: 'freio', Space: 'freio' };
const held = k => !!inp.keys[k] || [...inp.ptr.values()].includes(k);
zone.addEventListener('pointerdown', e => { e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch {} inp.ptr.set(e.pointerId, zoneOf(e)); paint(); });
zone.addEventListener('pointermove', e => { if (inp.ptr.has(e.pointerId)) { inp.ptr.set(e.pointerId, zoneOf(e)); paint(); } });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, e => { inp.ptr.delete(e.pointerId); paint(); });
for (const t of ['touchstart', 'touchmove', 'contextmenu']) zone.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('opcoes').hidden) $('fechar').click(); else if (state === 'livre') $('l-sair').click(); else if (state === 'race') pause(true); else if (state === 'pausa') pause(false); return; }
  if (state === 'livre' && LK[e.code]) { lv.k[LK[e.code]] = 1; e.preventDefault(); return; }
  if (state === 'menu' && $('opcoes').hidden) { if (e.code === 'ArrowLeft') swap(-1); if (e.code === 'ArrowRight') swap(1); return; } if (state === 'race' && KEY[e.code]) { inp.keys[KEY[e.code]] = true; paint(); e.preventDefault(); } });
addEventListener('keyup', e => { if (LK[e.code]) lv.k[LK[e.code]] = 0; if (KEY[e.code]) { inp.keys[KEY[e.code]] = false; paint(); } });

// ---------- HUD ----------
const mc = $('mapa'), mx = mc.getContext('2d'); let base = null, mp = null;
function drawMapBase() { if (!world) return; const t = world.track, S = Math.round(mc.clientWidth || 130), r = Math.min(devicePixelRatio || 1, 2); mc.width = mc.height = S * r; const [a, b, c, d] = t.box, k = (S - 26) / Math.max(b - a, d - c); mp = (x, z) => [S / 2 - (x - (a + b) / 2) * k, S / 2 - (z - (c + d) / 2) * k];
  base = document.createElement('canvas'); base.width = base.height = S * r; const x = base.getContext('2d'); x.scale(r, r); x.lineJoin = 'round'; const path = () => { x.beginPath(); for (let i = 0; i < t.N; i += 2) x.lineTo(...mp(t.X[i], t.Z[i])); x.closePath(); x.stroke(); };
  x.strokeStyle = 'rgba(12,12,14,.75)'; x.lineWidth = 10; path(); x.strokeStyle = '#fff'; x.lineWidth = 5; path(); const h = t.H[0], [p, q] = mp(t.X[0], t.Z[0]), ca = Math.cos(h), sa = Math.sin(h); x.strokeStyle = '#e10f1f'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(p - ca * 7, q + sa * 7); x.lineTo(p + ca * 7, q - sa * 7); x.stroke(); base.r = r; }
function drawMap() { if (!base || !opt.map) return; const r = base.r; mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, mc.width, mc.height); mx.drawImage(base, 0, 0); mx.scale(r, r);
  for (const c of race.cars) { const g = c.car.group.position, [x, y] = mp(g.x, g.z); if (c.me) { const h = c.car.group.rotation.y; mx.save(); mx.translate(x, y); mx.rotate(-h); mx.fillStyle = '#ffd21a'; mx.strokeStyle = '#16130f'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(0, -10); mx.lineTo(7, 7); mx.lineTo(0, 3.5); mx.lineTo(-7, 7); mx.closePath(); mx.fill(); mx.stroke(); mx.restore(); } else { mx.fillStyle = c.color; mx.strokeStyle = '#16130f'; mx.lineWidth = 1.5; mx.beginPath(); mx.arc(x, y, 4.2, 0, 7); mx.fill(); mx.stroke(); } } }
let last = {}; const set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
function hud(force) { if (force) last = {}; const me = race.me, r = race.rank(), p = r.indexOf(me) + 1, v = Math.round(me.v * KMH); if (race.go && me.end === null && p < place) { snd.passed(); snd.shout(...(p === 1 ? [['woohoo', 'awesome'], 12] : [['yeah', 'awesome', 'woohoo', 'gotthis'], 6])); } else if (race.go && me.end === null && p > place && race.t > 3) snd.shout(['faaah', 'omg', 'uhoh'], 4); place = p; set('h-pos', p + 'º'); set('h-de', 'de ' + race.cars.length); set('h-volta', `${clamp(Math.floor(me.s / race.L) + 1, 1, voltas())}/${voltas()}`); set('h-tempo', fmt(me.end ?? race.t).slice(0, -1)); set('h-vel', v); $('arco').style.strokeDashoffset = 188.5 * (1 - clamp(me.v / (race.lv.v * 1.06), 0, 1)); drawMap(); }

// ---------- confete ----------
function confetti() { const c = $('confete'), x = c.getContext('2d'); c.width = vw; c.height = vh; c.hidden = false; const C = ['#e10f1f', '#ffd21a', '#ffffff', '#1f8fff', '#31b55a'], b = Array.from({ length: 130 }, (_, i) => ({ x: Math.random() * vw, y: -Math.random() * vh, v: 110 + Math.random() * 160, w: 6 + Math.random() * 7, r: Math.random() * 6, k: C[i % 5] })), t0 = performance.now(); let l = t0; const f = t => { const d = Math.min(.05, (t - l) / 1000); l = t; x.clearRect(0, 0, vw, vh); for (const q of b) { q.y += q.v * d; q.r += d * 5; x.save(); x.translate(q.x + Math.sin(q.r) * 14, q.y); x.rotate(q.r); x.fillStyle = q.k; x.fillRect(-q.w / 2, -q.w / 3, q.w, q.w * .6 * Math.abs(Math.cos(q.r * 1.4)) + 1); x.restore(); } if (t - t0 < 7000) requestAnimationFrame(f); else c.hidden = true; }; requestAnimationFrame(f); }

// ---------- laço ----------
const v3 = new THREE.Vector3(), look = new THREE.Vector3();
function puff(c, kind) { const d = dust[di = (di + 1) % dust.length], g = c.car.group, s = Math.random() < .5 ? -1 : 1; d.l = 1; d.k = kind; d.s.visible = true; v3.set(s * .75, .2, -1.5).applyMatrix4(g.matrixWorld); d.s.position.copy(v3); d.v.set((Math.random() - .5) * 2, .8 + Math.random(), (Math.random() - .5) * 2); d.s.material.color.set(kind ? 0xb9b9bd : world.night ? 0x4a4a55 : TRACKS[opt.track].id === 'praia' ? 0xe2cfa4 : 0xa98a63); d.s.scale.setScalar(.8); }
// no looping a câmera anda pela própria pista, girando junto com o carro
const PA = {}, pa = new THREE.Vector3(), pb = new THREE.Vector3();
function camLoop(me, D, H, tall) {
  const tk = world.track, L = tk.laco, s = tk.mod(me.s), w0 = clamp((s - L.a + 26) / 20, 0, 1) * clamp((L.b + D + 26 - s) / 20, 0, 1), w = w0 * w0 * (3 - 2 * w0); cam.up.set(0, 1, 0); if (w <= 0) { noLoop = false; return; }
  if (!noLoop && s > L.a - 8 && s < L.b) { noLoop = true; say('Looping!', 'big'); snd.shout(['woohoo', 'awesome'], 3, true); }
  const ponto = (q, h, o) => { const p = tk.at(q, PA), c = Math.cos(p.p), v = Math.sin(p.p), d = me.d * .8; return o.set(p.x - Math.cos(p.h) * d - Math.sin(p.h) * v * h, p.y + c * h, p.z + Math.sin(p.h) * d - Math.cos(p.h) * v * h); };
  cam.position.lerp(ponto(me.s - D, H, pa), w); look.lerp(ponto(me.s + .4, tall ? 1.2 : .7, pa), w); const q = tk.at(me.s - D * .4, PA), v = Math.sin(q.p); cam.up.lerp(pb.set(-Math.sin(q.h) * v, Math.cos(q.p), -Math.cos(q.h) * v), w).normalize();
}
let noLoop = false;
function frameRace(dt) {
  inp.steer = (held('dir') ? 1 : 0) - (held('esq') ? 1 : 0); inp.gas = held('gas'); inp.brake = held('freio');
  if (cd > 0) { const b = Math.ceil(cd - .0); cd -= dt; const a = Math.ceil(cd); if (a !== b && a < 4 && a > 0) { $('luzes').dataset.n = 4 - a; snd.beep(false); say(String(a), 'num'); } if (cd <= 0) { race.go = true; $('luzes').dataset.n = 4; snd.beep(true); snd.shout('letsgo', 0, true); say('Já!', 'num go'); setTimeout(() => $('luzes').hidden = true, 900); } }
  const n = Math.max(1, Math.ceil(dt * 75)); for (let i = 0; i < n; i++) race.step(dt / n, inp);
  for (const c of race.cars) { const lat = c.yaw * c.v, tp = clamp(((c.pv ?? c.v) - c.v) / dt * .0022, -.03, .04); c.pv = c.v; c.roll = lerp(c.roll, clamp(-lat * .0011, -.055, .055), Math.min(1, dt * 7)); c.pitch = lerp(c.pitch, tp, Math.min(1, dt * 5)); const jit = c.dirt ? (Math.random() - .5) * .03 * c.dirt : 0;
    pose(c.car, c.s, c.d, c.a + c.wob + clamp(c.yaw, -1, 1) * .05, c.roll + jit + clamp(c.kick * .016, -.09, .09), c.pitch); c.car.body.position.y = jit; for (const w of c.car.wheels) { w.spin.rotation.x = (w.spin.rotation.x + c.v / c.spec.R * dt) % 6.2832; if (w.front) w.st.rotation.y = -c.steer * .32; } if (c.dirt > .15 && Math.random() < dt * 26) puff(c, 0); else if (c.slip > .1 && Math.random() < dt * 20) puff(c, 1); }
  // câmera atrás do carro
  const me = race.me, g = me.car.group.position, h = world.track.at(me.s, P).h - me.a * .55, tall = vh > vw, u = me.v / race.lv.v, near = opt.cam === 'perto'; if (camYaw === null) camYaw = h; let dy = h - camYaw; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832; camYaw += dy * Math.min(1, dt * 7);
  const over = me.end !== null, tt = over ? clamp((race.t - me.end) / 3, 0, 1) : 0, yaw = camYaw + tt * tt * 2.5, D = (near ? 5.4 : 7.1) + u * .9 + (me.spec.len - 4.4) * .7 + Math.max(0, me.spec.h - 1.9) * 2.2, H = (near ? 1.95 : 2.6) + Math.max(0, me.spec.h - 1.9) * 1.1 - tt * .9; shake = Math.max(0, shake - dt * 1.6); const sx = calm ? 0 : shake * .22;
  cam.position.set(g.x - Math.sin(yaw) * D + (Math.random() - .5) * sx, g.y + H + (Math.random() - .5) * sx, g.z - Math.cos(yaw) * D); look.set(g.x + Math.sin(yaw) * 6 * (1 - tt), g.y + (tall ? .9 : .25) , g.z + Math.cos(yaw) * 6 * (1 - tt)); if (world.track.laco && !over) camLoop(me, D, H, tall); cam.lookAt(look);
  const hf = (tall ? 50 : 84) + u * (calm ? 0 : 9); cam.fov = clamp(2 * Math.atan(Math.tan(hf * Math.PI / 360) / cam.aspect) * 180 / Math.PI, 38, 78); cam.updateProjectionMatrix();
  if (world.spot) { const k = camYaw; world.spot.position.set(g.x + Math.sin(k) * 2.4, g.y + 1.1, g.z + Math.cos(k) * 2.4); world.spot.target.position.set(g.x + Math.sin(k) * 24, g.y - .6, g.z + Math.cos(k) * 24); const p = world.track.at(me.s, P).p; if (world.track.laco && p) { world.spot.position.copy(cam.position); world.spot.target.position.copy(look); } }
  const near2 = race.cars.filter(c => !c.me).map(c => { const q = c.car.group.position, dx = q.x - cam.position.x, dz = q.z - cam.position.z, dist = Math.hypot(dx, dz); return { id: c.spec.id, key: c.name, snd: c.spec.snd, u: c.v / race.lv.v, dist, pan: clamp((-dx * Math.cos(camYaw) + dz * Math.sin(camYaw)) / Math.max(4, dist), -1, 1), rel: (c.v - me.v) * Math.sign(c.s - me.s) }; }).sort((a, b) => a.dist - b.dist).slice(0, 2);
  snd.drive({ dt, id: me.spec.id, snd: me.spec.snd, u, gas: cd > 0 ? (Math.sin(time * 5) > .55 ? .8 : 0) : me.end !== null ? .4 : me.gas ? 1 : 0, free: cd > 0, dirt: me.dirt, skid: clamp(me.slip, 0, 1), rivals: near2 }); hud();
  if (me.end !== null && state === 'race' && (endT -= dt) <= 0) results();
}
// resolução adaptativa para manter a fluidez
let ft = 16, slow = 0; function adapt(dt) { ft = lerp(ft, dt * 1000, .05); if (opt.quality !== 'auto' || state !== 'race' && state !== 'livre') return; slow += dt; if (slow < 1.2) return; slow = 0; if (ft > 23 && dpr > .7) dpr = Math.max(.7, dpr * .86); else if (ft > 30 && renderer.shadowMap.enabled && dpr <= .7) { renderer.shadowMap.enabled = false; world.sun.castShadow = false; } else if (ft < 17.4 && dpr < dprMax) dpr = Math.min(dprMax, dpr * 1.06); else return; renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); }
function loop(now) {
  requestAnimationFrame(loop); if (!world || busy) { clock = now; return; } const dt = clock ? Math.min(.1, (now - clock) / 1000) : .016; clock = now; if (dt <= 0) return; if (state === 'pausa') return;
  time += dt; if (state === 'livre') frameLivre(dt); else if (race) frameRace(dt); else if (hero) setCamMenu();
  for (const d of dust) if (d.l > 0) { d.l -= dt * 1.5; d.s.position.addScaledVector(d.v, dt); if (d.k === 2) { d.v.y -= 12 * dt; d.s.material.opacity = 1; } else { d.s.scale.addScalar(dt * 3); d.s.material.opacity = Math.max(0, d.l) * .5; } if (d.l <= 0) d.s.visible = false; }
  world.update(time, state === 'livre' ? foco : (race ? race.me.car : hero).group.position); renderer.render(world.scene, cam); adapt(dt);
}
window.corrida = { cam, lv, get state() { return state; }, get race() { return race; }, get world() { return world; }, renderer, opt, snd };
snd.setSound(opt.sound); snd.setMusic(opt.music); snd.setVoice(opt.voice); snd.music(TRACKS[opt.track].musica || TRACKS[opt.track].id, .25); menuUI(); applyOpts();
await Promise.race([document.fonts?.load?.('900 40px Saira') ?? 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {});
await loadWorld(); screen('menu'); requestAnimationFrame(loop);
