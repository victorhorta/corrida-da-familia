// Cenas de estúdio do campeonato: pódio dos três primeiros e final com o carro e o piloto
import * as THREE from 'three';
import { makeCar } from './cars.js';
import { makePiloto, makeTrofeu, ANIMA, BATE } from './piloto.js';
import { glow } from './textures.js';

// onde fica o pódio em cada pista: x, z e para onde ele olha
export const LUGAR = { praia: [-214, 32, Math.PI / 2], serra: [-224, 36, Math.PI / 2], cidade: [248, 6, Math.PI / 2], pocos: [-61.7, -227.8, -1.715], rio: [128, 118, -1.1] };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const COR = { ouro: '#ffc53a', prata: '#dfe6ee', bronze: '#d98142' }, TOM = { festa: ['#2a0b52', '#c81e6a', 0xff4fa0, 0x3f7bff], triste: ['#0a1830', '#27507c', 0x4f8dff, 0x7fa6c9], ouro: ['#4a1a02', '#e08a12', 0xffb13a, 0xff5a3a] };

// ambiente de estúdio para os reflexos da pintura
function estudio(r) {
  const S = new THREE.Scene(), g = new THREE.BoxGeometry(), M = [], luz = (c, k, x, y, z, a, b, d) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }); M.push(m); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(a, b, d); S.add(o); };
  luz(0x15161c, 1, 0, 6, 0, 40, 16, 40); luz(0x77757a, 1, 0, -1.9, 0, 39, .1, 39); for (const x of [-9, 0, 9]) luz(0xffffff, 9, x, 11, 2, 2.2, .1, 15); luz(0xffe8cc, 5, -17, 5, 6, .1, 6, 9); luz(0xcfe0ff, 5, 17, 5, 6, .1, 6, 9); luz(0xffffff, 3.2, 0, 7, 18, 22, 4, .1); for (const x of [-15, -6, 6, 15]) luz(0xfff4e6, 4.5, x, 2.2, 17, 1.6, 6, .1); for (const z of [-8, 2, 12]) for (const k of [1, -1]) luz(k > 0 ? 0xdfe9ff : 0xffe9d0, 3, k * 18, 2.5, z, .1, 6, 1.4);
  const pm = new THREE.PMREMGenerator(r), rt = pm.fromScene(S, .02); pm.dispose(); g.dispose(); M.forEach(m => m.dispose()); return rt;
}
// telão de LED
function telao(t1, t2, tom) {
  const [c, x] = canvas(1536, 512), g = x.createLinearGradient(0, 0, 1536, 512), A = TOM[tom]; g.addColorStop(0, A[0]); g.addColorStop(.5, A[1]); g.addColorStop(1, A[0]); x.fillStyle = g; x.fillRect(0, 0, 1536, 512);
  x.save(); x.translate(768, 300); for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-70, -1100); x.lineTo(70, -1100); x.fill(); } x.restore();
  for (let i = 0; i < 34; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#f4f4f1' : '#101114'; for (const y of [0, 464]) x.fillRect(i * 46, y + j * 24, 46, 24); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; const T = (s, y, px, k) => { x.fillStyle = k; x.font = `900 ${px}px Saira,Arial`; x.fillText(s, 768, y, 1380); }; T(t1, 190, 165, '#fff'); T(t2, 345, 92, '#ffd21a');
  x.shadowBlur = 0; x.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 1536; i += 4) x.fillRect(i, 0, 1, 512); for (let i = 0; i < 512; i += 4) x.fillRect(0, i, 1536, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function plateia() { // arquibancada escura com gente em silhueta colorida
  const [c, x] = canvas(1024, 512); x.fillStyle = '#07070b'; x.fillRect(0, 0, 1024, 512); let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647, C = ['#8a2b35', '#2f4f8f', '#a8862e', '#3c7a4d', '#8d8d96', '#6b3b86', '#b0552a']; for (let j = 0; j < 11; j++) for (let i = 0; i < 46; i++) { const a = i * 23 + R() * 12, b = 34 + j * 45 + R() * 9, k = .35 + j * .055; x.globalAlpha = k; x.fillStyle = C[R() * 7 | 0]; x.beginPath(); x.roundRect(a - 10, b, 21, 34, 7); x.fill(); if (R() < .4) { x.fillRect(a - 12, b - 20, 5, 26); x.fillRect(a + 8, b - 20, 5, 26); } x.fillStyle = ['#8f5d40', '#c58f6c', '#5a3a2a'][R() * 3 | 0]; x.beginPath(); x.arc(a, b - 7, 7.5, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function painel(n, cor) { const [c, x] = canvas(1024, 192); const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#23252c'); g.addColorStop(1, '#0c0d11'); x.fillStyle = g; x.fillRect(0, 0, 1024, 192); x.fillStyle = cor; x.font = '900 176px Saira,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 512, 104); for (const s of [0, 1]) for (let i = 0; i < 4; i++) { x.globalAlpha = .85 - i * .2; x.beginPath(); const a = s ? 720 + i * 62 : 304 - i * 62, k = s ? 1 : -1; x.moveTo(a, 50); x.lineTo(a + 26 * k, 50); x.lineTo(a + 62 * k, 96); x.lineTo(a + 26 * k, 142); x.lineTo(a, 142); x.lineTo(a + 36 * k, 96); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

class Cena {
  constructor(q, S) { Object.assign(this, { S, q, own: [], t: 0, fachos: [], flash: [], fumo: [], pil: [], car: [], trof: [], gl: glow() }); this.M = (o, T = THREE.MeshStandardMaterial) => this.g(new T(o)); this.B = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(this.g(g), m); o.position.set(x, y, z); S.add(o); return o; }; }
  g(o) { this.own.push(o); return o; }
  carro(spec, cor, x, y, z, yaw) { const c = makeCar(spec.id, cor, true); c.group.position.set(x, y, z); c.group.rotation.y = yaw; for (const w of c.wheels) if (w.front) w.st.rotation.y = -.35 * Math.sign(yaw || 1); this.S.add(c.group); this.car.push(c); return c; }
  piloto(cor, nome, n, anima, x, y, z, yaw, fase = 0) { const p = makePiloto(cor, nome, n, this.q); Object.assign(p, { anima, x, y0: y, z, yaw, fase, ult: -1 }); p.group.position.set(x, y, z); const s = new THREE.Mesh(this.sg ||= this.g(new THREE.PlaneGeometry(1.1, 1.1)), this.M({ map: this.gl, color: 0, transparent: true, opacity: .75, depthWrite: false }, THREE.MeshBasicMaterial)); s.rotation.x = -Math.PI / 2; s.position.set(x, y + .012, z); s.renderOrder = 1; this.S.add(s); p.sombra = s; this.S.add(p.group); this.pil.push(p); return p; }
  trofeu(l, alt) { const t = makeTrofeu(l, alt); this.S.add(t.group); this.trof.push(t); return t; }
  confete(n = 260, larg = 11) { const C = ['#e10f1f', '#ffd21a', '#ffffff', '#1f8fff', '#31b55a', '#ff7ac0'].map(c => new THREE.Color(c)), m = new THREE.InstancedMesh(this.g(new THREE.PlaneGeometry(.09, .055)), this.M({ side: THREE.DoubleSide, roughness: .5 }), n); m.frustumCulled = false; this.cf = m; this.cp = Array.from({ length: n }, (_, i) => { m.setColorAt(i, C[i % 6]); return { x: (Math.random() - .5) * 2 * larg, y: 2 + Math.random() * 10, z: -5 + Math.random() * 13, v: .8 + Math.random() * .9, r: Math.random() * 6, w: 2 + Math.random() * 5 }; }); this.S.add(m); }
  anda(dt) {
    const t = this.t += dt; this.fachos.forEach((f, i) => { f.rotation.z = Math.sin(t * .55 + i * 1.7) * .36; f.rotation.x = -.5 + Math.sin(t * .4 + i) * .14; });
    for (const s of this.flash) { s.l -= dt; if (s.l < 0) { s.l = .6 + Math.random() * 3; const k = Math.random() < .5 ? 1 : -1; s.position.set(k * (16 + Math.random() * 15), 2 + Math.random() * 7, -7 + Math.random() * 3); s.f = .16; } s.f = Math.max(0, (s.f || 0) - dt); s.material.opacity = s.f > 0 ? 1 : 0; s.scale.setScalar(1.6); }
    for (const p of this.pil) { const a = t + p.fase, o = ANIMA[p.anima](a); p.posa(o); p.group.position.y = p.y0 + o.y; p.group.rotation.y = p.yaw + o.g; p.sombra.material.opacity = .75 * (1 - clamp(o.y * 1.1, 0, .7)); p.group.updateMatrixWorld(true); if (p.tro) this.segura(p);
      const b = BATE[p.anima]; if (b) { const n = Math.floor(a / b.ciclo), u = a - n * b.ciclo, k = n * 10 + b.t.filter(x => u >= x).length; if (p.ult >= 0 && k > p.ult && b.t.some(x => u >= x && u - x < .15)) this.onBate?.(p.anima); p.ult = k; }
      if (p.anima === 'bravo' && (p.fu = (p.fu || 0) - dt) < 0) { p.fu = .16; this.vapor(p); } }
    for (const f of this.fumo) { f.l -= dt; f.s.position.addScaledVector(f.v, dt); f.s.scale.addScalar(dt * .45); f.s.material.opacity = Math.max(0, f.l) * .42; if (f.l <= 0) f.s.visible = false; }
    if (this.cf) { const o = this.o ||= new THREE.Object3D(); this.cp.forEach((p, i) => { p.y -= p.v * dt; p.r += p.w * dt; if (p.y < .03) p.y = 9 + Math.random() * 3; o.position.set(p.x + Math.sin(p.r * .6) * .25, p.y, p.z); o.rotation.set(p.r, p.r * .7, p.r * .3); o.updateMatrix(); this.cf.setMatrixAt(i, o.matrix); }); this.cf.instanceMatrix.needsUpdate = true; }
  }
  vapor(p) { const k = this.lado = -(this.lado || 1); let f = this.fumo.find(f => f.l <= 0); if (!f) { if (this.fumo.length > 18) return; f = { s: new THREE.Sprite(this.M({ map: this.gl, color: 0xe8ecf2, transparent: true, depthWrite: false }, THREE.SpriteMaterial)), v: V() }; this.fumo.push(f); this.S.add(f.s); } f.l = 1; f.s.visible = true; f.s.scale.setScalar(.1); p.cab.localToWorld(f.s.position.set(k * .16, .16, -.02)); this.S.worldToLocal(f.s.position); f.v.set(k * .5, .55, 0).applyAxisAngle(V(0, 1, 0), p.group.rotation.y); }
  segura(p) { const T = p.tro, L = this.S.worldToLocal(p.mao.L), R = this.S.worldToLocal(p.mao.R), g = T.group; if (p.pega === 'duas') { g.position.copy(L).add(R).multiplyScalar(.5); g.position.y -= .05 * T.k; g.rotation.y = p.group.rotation.y; } else { g.position.copy(R); g.position.y -= .22 * T.k; const a = p.group.rotation.y; g.position.x += Math.sin(a) * .05; g.position.z += Math.cos(a) * .05; g.rotation.y = a; } }
  enquadra(cam, asp, alvo, w, h, az, el, fov = 30) { const v = Math.tan(fov * Math.PI / 360), d = Math.max(h / 2 / v, w / 2 / (v * asp)); cam.fov = fov; cam.up.set(0, 1, 0); cam.position.set(alvo.x + Math.sin(az) * Math.cos(el) * d, Math.max(.3, alvo.y + Math.sin(el) * d), alvo.z + Math.cos(az) * Math.cos(el) * d); if (this.W) { cam.position.applyMatrix4(this.S.matrixWorld); cam.position.y = Math.max(cam.position.y, this.W.alt(cam.position.x, cam.position.z) + .6); alvo.applyMatrix4(this.S.matrixWorld); } cam.lookAt(alvo); cam.updateProjectionMatrix(); }
  dispose() { this.car.forEach(c => c.dispose()); this.pil.forEach(p => p.dispose()); this.trof.forEach(t => t.dispose()); this.own.forEach(o => o.dispose?.()); this.cf?.dispose(); }
}
// pódio montado dentro do cenário da corrida
class NoMundo extends Cena {
  constructor(q, W, id, nome) {
    const [x, z, yaw] = LUGAR[id], G = new THREE.Group(); super(q, G); this.W = W; G.position.set(x, 0, z); G.rotation.y = yaw; const s = Math.sin(yaw), c = Math.cos(yaw), L = (a, b) => [x + a * c + b * s, z - a * s + b * c]; let y = -1e9; for (let a = -10; a <= 10; a += 2.5) for (const b of [-3.2, 0, 3.2]) y = Math.max(y, W.alt(...L(a, b))); G.position.y = y; W.scene.add(G); G.updateMatrixWorld(true);
    // tira do caminho árvores, guarda-sóis e afins (voltam quando o pódio fecha)
    const inv = G.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = V(), zero = new THREE.Matrix4().makeScale(0, 0, 0); this.tirou = []; W.scene.traverse(o => { if (!o.isInstancedMesh) return; let mudou = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x) < 12.5 + Math.max(0, v.z - 6) * -.1 && v.z > -5.5 && v.z < 27) { this.tirou.push([o, i, m.clone()]); o.setMatrixAt(i, zero); mudou = true; } } if (mudou) o.instanceMatrix.needsUpdate = true; });
    const sy = clamp(W.theme.sun[1], .42, .62), d = V(-.5, sy, .72).normalize().applyAxisAngle(V(0, 1, 0), yaw); W.luz(d); if (W.spot) { this.sp = [W.spot.intensity, W.spot.angle, W.spot.distance]; W.spot.intensity = 620; W.spot.angle = .75; W.spot.distance = 70; W.spot.position.copy(G.localToWorld(V(-5, 9, 16))); W.spot.target.position.copy(G.localToWorld(V(0, .5, 0))); }
    // pórtico estreito com a faixa; por baixo dele aparece a paisagem
    const aco = this.M({ color: 0xc9ced6, metalness: .85, roughness: .35 }), [cv, t] = canvas(2048, 128), g = t.createLinearGradient(0, 0, 2048, 0), A = { praia: ['#0b6f93', '#12a19a'], serra: ['#8a3a10', '#c9701a'], cidade: ['#3a1670', '#b01e84'], pocos: ['#14532d', '#2c8a45'], rio: ['#0a5fa8', '#128a5a'] }[id]; g.addColorStop(0, A[0]); g.addColorStop(.5, A[1]); g.addColorStop(1, A[0]); t.fillStyle = g; t.fillRect(0, 0, 2048, 128); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) for (const k of [0, 1]) { t.fillStyle = (i + j) % 2 ? '#fff' : '#111'; t.fillRect(k ? 2048 - (i + 1) * 21.4 : i * 21.4, j * 21.4, 21.4, 21.4); } t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillStyle = '#fff'; t.font = '900 104px Saira,Arial'; t.fillText('PARABÉNS!', 1024, 69); t.fillStyle = '#ffd21a'; t.font = '900 50px Saira,Arial'; for (const k of [520, 1528]) t.fillText(nome, k, 69, 520);
    const tx = this.g(new THREE.CanvasTexture(cv)); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const fx = this.M(W.night ? { map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .8 } : { map: tx, roughness: .7 }), F = this.B(new THREE.PlaneGeometry(20.8, 1.3), fx, 0, 5.75, -3.62); F.castShadow = true; this.B(new THREE.BoxGeometry(20.8, 1.3, .06), aco, 0, 5.75, -3.68);
    for (const k of [1, -1]) { for (const [a, b] of [[0, 0], [.34, 0], [0, -.34], [.34, -.34]]) this.B(new THREE.CylinderGeometry(.035, .035, 9, 10), aco, k * (10.4 + a), 2, -3.6 + b); for (let i = 0; i < 11; i++) { const e = this.B(new THREE.CylinderGeometry(.02, .02, .68, 6), aco, k * 10.57, .3 + i * .56, i % 2 ? -3.6 : -3.94); e.rotation.z = i % 4 < 2 ? .9 : -.9; } } for (const o of this.S.children) o.castShadow = true;
  }
  anda(dt, cam) { super.anda(dt); this.W.update(this.tt = (this.tt ?? performance.now() / 1000) + dt, this.S.position); }
  dispose() { super.dispose(); this.W.scene.remove(this.S); this.W.luz(null); if (this.sp) [this.W.spot.intensity, this.W.spot.angle, this.W.spot.distance] = this.sp; for (const [o, i, m] of this.tirou) { o.setMatrixAt(i, m); o.instanceMatrix.needsUpdate = true; } }
}
// estúdio escuro com telão (final do campeonato)
class Palco extends Cena {
  constructor(r, q, t1, t2, tom) {
    super(q, new THREE.Scene()); this.rt = estudio(r); const S = this.S, A = TOM[tom]; S.environment = this.rt.texture; S.environmentIntensity = .62; S.background = new THREE.Color(0x050509); S.fog = new THREE.Fog(0x050509, 26, 62);
    const { M, B } = this;
    const chao = B(new THREE.CircleGeometry(60, 64), M({ color: 0x34363f, roughness: .24, metalness: .3 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true;
    B(new THREE.PlaneGeometry(27, 9), M({ map: this.g(telao(t1, t2, tom)), color: new THREE.Color(.8, .8, .8) }, THREE.MeshBasicMaterial), 0, 5, -9.5); const rf = B(new THREE.PlaneGeometry(27, 7), M({ map: this.own.at(-3), transparent: true, opacity: .13, depthWrite: false }, THREE.MeshBasicMaterial), 0, .012, -6); rf.rotation.x = Math.PI / 2; rf.material.side = THREE.DoubleSide;
    const aco = M({ color: 0x24262c, metalness: .8, roughness: .4 }); B(new THREE.BoxGeometry(27.8, .4, .5), aco, 0, 9.7, -9.6); B(new THREE.BoxGeometry(27.8, 1.1, .5), aco, 0, .55, -9.7); for (const s of [1, -1]) { B(new THREE.BoxGeometry(.45, 10.4, .5), aco, s * 13.75, 5.2, -9.6); const p = B(new THREE.PlaneGeometry(26, 11), M({ map: this.g(this.pl ||= plateia()), color: 0xb9b9c6 }, THREE.MeshBasicMaterial), s * 26, 5.6, -5.5); p.rotation.y = -s * .42; }
    const sol = new THREE.SpotLight(0xfff3e2, 900, 60, .62, .6, 1.6); sol.position.set(-6, 14, 15); sol.target.position.set(0, .8, 0); if (q > 0) { sol.castShadow = true; sol.shadow.mapSize.setScalar(q > 1 ? 2048 : 1024); sol.shadow.camera.near = 6; sol.shadow.camera.far = 36; sol.shadow.bias = -.0005; sol.shadow.normalBias = .03; } S.add(sol, sol.target); this.sol = sol;
    for (const [c, x, k] of [[A[2], 12, 2.4], [A[3], -12, 2.4]]) { const d = new THREE.DirectionalLight(c, k); d.position.set(x, 6, -7); S.add(d); } S.add(new THREE.HemisphereLight(0xe6ebff, 0x4a4440, 1.1));
    // fachos de luz que varrem o palco
    const [c, x] = canvas(8, 128), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 8, 128); const ft = this.g(new THREE.CanvasTexture(c)), fg = this.g(new THREE.CylinderGeometry(.14, 1.5, 17, 24, 1, true).translate(0, -8.5, 0));
    this.fachos = [-11, -6.6, -2.2, 2.2, 6.6, 11].map((px, i) => { const o = new THREE.Mesh(fg, M({ map: ft, color: i % 2 ? A[2] : A[3], transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }, THREE.MeshBasicMaterial)); o.position.set(px, 11.6, -7.6); S.add(o); B(new THREE.CylinderGeometry(.2, .26, .5, 16), aco, px, 11.7, -7.6); return o; });
    const gl = glow(); this.flash = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(M({ map: gl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }, THREE.SpriteMaterial)); s.l = Math.random() * 3; S.add(s); return s; });
  }
  dispose() { super.dispose(); this.sol.shadow.map?.dispose(); this.rt.dispose(); }
}

// três primeiros: [{ name, spec, color, n }]
export function cenaPodio(q, top, pista, W) {
  const P = new NoMundo(q, W, pista.id, pista.name), L = 6.5, lug = [[0, 1.05, 'ouro'], [-L, .68, 'prata'], [L, .36, 'bronze']], esc = P.M({ color: 0x565963, roughness: .36, metalness: .35 });
  top.forEach((c, i) => { const [x, h, k] = lug[i], W = L - .12, D = 6.4, b = P.B(new THREE.BoxGeometry(W, h + 3, D), esc, x, h / 2 - 1.5, 0); b.castShadow = b.receiveShadow = true; P.B(new THREE.PlaneGeometry(Math.min(W, h * 5.33), h * .98), P.M({ map: P.g(painel(i + 1, COR[k])), roughness: .4 }), x, h / 2, D / 2 + .006); const led = P.M({ color: new THREE.Color(COR[k]).multiplyScalar(1.5) }, THREE.MeshBasicMaterial); P.B(new THREE.BoxGeometry(W + .03, .05, .05), led, x, h, D / 2); for (const s of [1, -1]) P.B(new THREE.BoxGeometry(.05, .05, D), led, x + s * W / 2, h, 0);
    const s = c.spec, gr = s.wid > 2.4, yaw = gr ? -.3 : -.5; P.carro(s, c.color, x - (gr ? .95 : .85), h, gr ? -.5 : -.35, yaw); const p = P.piloto(c.color, c.name, c.n, k, x + (gr ? 1.95 : 1.75), h, 1.95, -.06 - x * .012, i * .7); p.tro = P.trofeu(i, [.56, .48, .44][i]); p.pega = i ? 'uma' : 'duas'; });
  P.confete(260, 11); const T = [3, 3, 4.2], fim = T[0] + T[1] + T[2], N = top.length; if (N < 3) P.t = T[0]; // corrida de dois
  return { scene: W.scene, exp: W.theme.exp, P, get plano() { const t = P.t; return t < T[0] ? 2 : t < T[0] + T[1] ? 1 : 0; }, get pronto() { return P.t > fim; },
    update(dt, cam, asp) { P.anda(dt); const t = P.t, k = t < T[0] ? 2 : t < T[0] + T[1] ? 1 : 0, u = k === 2 ? t / T[0] : k === 1 ? (t - T[0]) / T[1] : (t - T[0] - T[1]) / T[2], fech = (i, u, w, h) => { const [x, y] = lug[i]; P.enquadra(cam, asp, V(x + .15, y + .68, .6), w, h, lerp(.34, .1, u) * (i === 1 ? -1 : 1), .1); };
      if (t < fim) { if (k) fech(k, u, 5.6, 4); else { const e = u * u * (3 - 2 * u); P.enquadra(cam, asp, V(lerp(1.7, .2, e), lerp(2.2, 1.75, e), lerp(1.9, .4, e)), lerp(2.1, 6.2, e), lerp(2.5, 4.7, e), lerp(-.3, .12, e), lerp(.02, .08, e)); } }
      else { const a = (t - fim) * .22; if (asp > 1.15) P.enquadra(cam, asp, V(0, 1.75, 0), 21.2, 6.6, Math.sin(a) * .2, .1); else { const i = Math.floor((t - fim) / 5) % N; fech(i, (t - fim) / 5 % 1, 5.8, 3.4); } } },
    dispose() { P.dispose(); } };
}

// final do campeonato: só o carro e o piloto de quem jogou
export function cenaFinal(r, q, eu, pos) {
  const ganhou = pos === 1, P = new Palco(r, q, ganhou ? 'CAMPEÃO!' : `${pos}º LUGAR`, ganhou ? eu.name : 'Na próxima eu ganho!', ganhou ? 'ouro' : 'triste'), s = eu.spec, gr = s.wid > 2.4;
  const disco = P.B(new THREE.CylinderGeometry(4.6, 4.75, .22, 72), P.M({ color: 0x50535d, roughness: .3, metalness: .35 }), 0, .11, 0); disco.receiveShadow = true; const anel = P.B(new THREE.TorusGeometry(4.62, .035, 10, 96), P.M({ color: new THREE.Color(ganhou ? COR.ouro : '#5f9dff').multiplyScalar(1.5) }, THREE.MeshBasicMaterial), 0, .22, 0); anel.rotation.x = Math.PI / 2;
  P.carro(s, eu.color, gr ? -1.35 : -1.05, .22, -.55, gr ? -.42 : -.58); P.piloto(eu.color, eu.name, 1, ganhou ? 'campeao' : 'bravo', gr ? 1.95 : 1.75, .22, 1.9, -.1);
  if (ganhou) { const ped = P.B(new THREE.CylinderGeometry(.3, .36, .8, 40), P.M({ color: 0x121317, roughness: .2, metalness: .6 }), gr ? 3.2 : 3, .62, 1.0); ped.castShadow = true; P.taca = P.trofeu(0, .95); P.taca.group.position.set(ped.position.x, 1.02, 1.0); P.confete(320, 8); } else { P.sol.intensity = 700; if (pos <= 3) { const t = P.trofeu(pos - 1, .46); t.group.position.set(gr ? 3 : 2.85, .22, 2.1); } }
  return { scene: P.S, exp: ganhou ? .98 : .9, P, pronto: true, plano: 0, update(dt, cam, asp) { P.anda(dt); if (P.taca) P.taca.group.rotation.y = P.t * .9; const t = P.t, e = clamp(t / 3.2, 0, 1), u = e * e * (3 - 2 * e), a = Math.sin(t * .2) * .16, lado = asp > 1.15; P.enquadra(cam, asp, V(lerp(1.75, lado ? .35 : 1.05, u), lerp(1.25, lado ? 1.08 : 1, u), lerp(1.9, .3, u)), lerp(2.2, lado ? 7.8 : 4.3, u), lerp(2.7, 4.7, u), lerp(-.35, a, u), .07); }, dispose() { P.dispose(); } };
}
