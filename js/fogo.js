// Fogo do escapamento e a pintura "doida": ouro metálico, chamas vivas, adesivos e neon
import * as THREE from 'three';
import { DOIDA } from './specs.js';
import { liga } from './reflexo.js';

export const tempo = { value: 0 }; // relógio comum, avançado uma vez por quadro
// pontas de escapamento: [x, y, z, para cima?]
export const PONTAS = { falcao: [[.2, .36, -2.31], [-.2, .36, -2.31]], joaninha: [[.17, .3, -2.11], [-.17, .3, -2.11]], pimenta: [[.45, .28, -1.95]], trilha: [[.55, .36, -2.27]], touro: [[.56, .4, -2.72], [-.56, .4, -2.72]], raio: [[0, .5, -2.36]], trovao: [[.5, .31, -2.49], [-.5, .31, -2.49]], gigante: [[.76, 3.1, -.78, 1], [-.76, 3.1, -.78, 1]], moto: [[-.203, .68, -.985]], gaviao: [[.55, .9, -2.66], [-.55, .9, -2.66]], arvore: [[1.12, 2.99, -1.05, 1], [-1.12, 2.99, -1.05, 1]], trex: [[.3, .42, -1.97], [-.3, .42, -1.97]], rugido: [[.95, .23, -.89], [-.95, .23, -.89]], fagulha: [[.32, .3, -2.44], [-.32, .3, -2.44]] };
const alto = id => id === 'gigante' || id === 'arvore';
const NEON = { falcao: '#00e5ff', joaninha: '#ff2fb4', pimenta: '#39ff14', trilha: '#ff6a00', touro: '#19a8ff', raio: '#b026ff', trovao: '#ff1744', gigante: '#39ff14', moto: '#00e5ff', gaviao: '#ff2fb4', arvore: '#39ff14', trex: '#ff6a00', rugido: '#b026ff', fagulha: '#ff2fb4' };

// partículas sem estado: cada uma é um quadradinho virado para a câmera, e a posição sai só do relógio
const VS = `attribute vec3 org; attribute vec3 vel; attribute vec4 par; uniform float uT, uA; varying vec2 q; varying float l, tipo, forca;
void main() { float t = fract(uT / par.x + par.y); l = t; q = position.xy; tipo = par.w; forca = uA; float k = tipo > .5 ? 1. : uA;
  vec3 p = org + vel * t * (tipo > 1.5 ? 1. : .35 + .65 * uA); float s = fract(sin(par.y * 91.7 + floor(uT / par.x + par.y) * 12.9) * 4375.5); p += (vec3(s, fract(s * 7.3), fract(s * 13.7)) - .5) * par.z * 1.5 * t;
  float r = par.z * (tipo > .5 && tipo < 1.5 ? .5 + t * 2.4 : (1. - t * .75) * (.55 + .45 * uA)) * step(.02, uA); vec4 v = modelViewMatrix * vec4(p, 1.); float a = s * 6.28; v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r; gl_Position = projectionMatrix * v; }`;
const FS = `varying vec2 q; varying float l, tipo, forca;
void main() { float d = length(q); if (d > 1.) discard; float g = (1. - d) * (1. - d);
  if (tipo > .5 && tipo < 1.5) { float a = g * .32 * (1. - l) * smoothstep(0., .15, l) * min(1., forca * 1.5); gl_FragColor = vec4(vec3(.42) * a, a); return; }
  vec3 c = tipo < .5 ? mix(vec3(.35, .6, 1.) * 1.5, vec3(1., .5, .1) * 1.7, smoothstep(.05, .3, l)) : mix(vec3(1., .75, .25) * 1.5, vec3(1., .3, .04) * 1.4, smoothstep(0., .45, l)); c = mix(c, vec3(.7, .06, .01), smoothstep(.5, 1., l)); c += vec3(1., .85, .5) * pow(1. - d, 5.) * (1. - l);
  float a = g * (1. - l) * (tipo < .5 ? min(1., forca * 1.6) : .8); gl_FragColor = vec4(c * a * 1.5, a * .25); }`;
function brasas(L) { // L = [origem, velocidade, vida, raio, tipo]: 0 chama do escape, 1 fumaça, 2 fogo do carro
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = L.length;
  const at = (n, f, k) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(f)), k)); at('org', l => l[0], 3); at('vel', l => l[1], 3); at('par', (l, i) => [l[2], i * .618 % 1, l[3], l[4]], 4);
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uT: tempo, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
export function escape(id) {
  const L = []; for (const [x, y, z, cima] of PONTAS[id]) { const gr = alto(id) ? 1.5 : id === 'gaviao' ? 1.7 : 1, v = (k, s) => cima ? [0, k, -k * .45] : [0, s, -k]; for (let i = 0; i < 16; i++) L.push([[x, y, z], v(1.15 * gr, .06), .2 + i % 4 * .03, .125 * gr, 0]); for (let i = 0; i < 7; i++) L.push([[x, y, z], v(1.7 * gr, .5), .8 + i % 3 * .15, .17 * gr, 1]); }
  const o = brasas(L), u = o.material.uniforms.uA; u.value = 0; o.visible = false; o.forca = (f, dt) => { u.value += (f - u.value) * Math.min(1, dt * (f > u.value ? 14 : 5)); o.visible = u.value > .02; }; o.fim = () => { o.geometry.dispose(); o.material.dispose(); }; return o;
}

// ---------- pintura doida ----------
function adesivos(neon) { // metade de cima: lateral; metade de baixo: teto e capô (lido de trás)
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), T = (s, a, b, px, k, bd, sk = -.18, w) => { x.save(); x.translate(a, b); x.transform(1, 0, sk, 1, 0, 0); x.font = `900 ${px}px Saira,Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (bd) { x.strokeStyle = bd; x.lineWidth = px * .2; x.strokeText(s, 0, 0, w); } x.fillStyle = k; x.fillText(s, 0, 0, w); x.restore(); };
  const xad = (a, b, n, m, l) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(a + i * l, b + j * l, l, l); } }, raio = (a, b, k) => { x.save(); x.translate(a, b); x.scale(k, k); x.beginPath(); for (const [p, q] of [[10, -50], [-28, 8], [-4, 8], [-14, 50], [28, -12], [4, -12], [26, -50]]) x.lineTo(p, q); x.closePath(); x.lineWidth = 9; x.strokeStyle = '#111'; x.stroke(); x.fillStyle = neon; x.fill(); x.restore(); };
  x.fillStyle = '#111'; x.beginPath(); x.ellipse(512, 300, 74, 78, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(512, 300, 65, 69, 0, 0, 7); x.fill(); T('88', 512, 306, 98, '#d8101e', null, -.12);
  T('TURBO', 690, 262, 56, '#fff', '#111'); T('FAMÍLIA', 338, 262, 50, '#fff', '#111'); T('RACING', 338, 316, 40, neon, '#111'); T('V8 FOGO', 690, 320, 38, neon, '#111'); raio(210, 285, .8); raio(828, 285, .8); xad(40, 360, 12, 2, 11); xad(852, 360, 12, 2, 11);
  // capô e teto: duas faixas pretas com filete neon, número e nome
  for (const s of [-1, 1]) { x.fillStyle = '#111'; x.fillRect(512 + s * 150 - 44, 512, 88, 512); x.fillStyle = neon; x.fillRect(512 + s * 205 - 7, 512, 14, 512); }
  x.fillStyle = '#fff'; x.beginPath(); x.ellipse(512, 760, 120, 42, 0, 0, 7); x.fill(); x.save(); x.translate(512, 763); x.scale(1, .42); T('88', 0, 0, 150, '#d8101e', null, 0); x.restore(); x.save(); x.translate(512, 590); x.scale(1, .42); T('FOGO', 0, 0, 120, '#fff', '#111', 0); x.restore(); x.save(); x.translate(512, 960); x.scale(1, .42); T('TURBO', 0, 0, 120, '#fff', '#111', 0); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const tex = {};
export function pinturaDoida(id, spec) {
  const neon = NEON[id], map = tex[id] ||= adesivos(neon), m = new THREE.MeshPhysicalMaterial({ color: DOIDA, side: THREE.DoubleSide, metalness: 1, roughness: .2, clearcoat: 1, clearcoatRoughness: .03 }), h = spec.h, base = id === 'arvore' ? 2.3 : id === 'trex' ? .5 : id === 'gigante' ? 1.2 : id === 'raio' ? .1 : id === 'moto' ? .2 : id === 'gaviao' ? .6 : .3;
  const g = s => {
    Object.assign(s.uniforms, { uT: tempo, uAd: { value: map }, uTam: { value: new THREE.Vector4(spec.len, base, h - base, id === 'raio' ? 1.3 : spec.wid) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO, vON; uniform float uT; uniform sampler2D uAd; uniform vec4 uTam; vec4 adv; float fg, ca;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); } float fb(vec2 p) { return ns(p) * .55 + ns(p * 2.1) * .3 + ns(p * 4.3) * .15; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 n = abs(normalize(vON)); float y = (vO.y - uTam.y) / uTam.z, zf = .5 - vO.z / uTam.x; bool topo = n.y > .62; vec2 l = topo ? vec2(vO.x * 3.2, zf * 3.6 - uT * 1.5) : n.z > .7 ? vec2(vO.x * 3.4, y * 3. - uT * 1.5) : vec2(y * 6.5, zf * 3.6 - uT * 1.5);
  float c = topo ? .62 - zf * 1.7 : n.z > .7 ? .5 - y * .95 : max(.66 - zf * 1.35, .42 - y * 1.5); fg = smoothstep(.0, .5, c + (fb(l) - .5) * 1.7); ca = smoothstep(.03, .12, fg) - smoothstep(.14, .24, fg);
  adv = vec4(0.); if (topo) adv = texture2D(uAd, vec2(.5 - vO.x / uTam.w, .5 * clamp(1. - zf, 0., 1.))); else if (n.x > .55) adv = texture2D(uAd, vec2(.5 - sign(vON.x) * vO.z / uTam.x, .5 + .5 * clamp(y * 1.05 + .05, 0., 1.)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .004, .002), max(ca, smoothstep(.1, .3, fg))); diffuseColor.rgb = mix(diffuseColor.rgb, adv.rgb, adv.a); }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - max(adv.a, smoothstep(.1, .3, fg)); roughnessFactor = mix(roughnessFactor, .35, adv.a);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 f = mix(vec3(.55, .012, .0), vec3(.95, .13, .0), smoothstep(.2, .5, fg)); f = mix(f, vec3(1., .5, .03), smoothstep(.6, 1., fg)); totalEmissiveRadiance += f * smoothstep(.16, .3, fg) * (1. - adv.a) * 1.15; float sat = max(adv.r, max(adv.g, adv.b)) - min(adv.r, min(adv.g, adv.b)); totalEmissiveRadiance += adv.rgb * adv.a * smoothstep(.55, .8, sat) * (.55 + .2 * sin(uT * 5.)); }`);
  }; return liga(m, g, 'doida');
}
let halo;
export function enfeites(id, spec, rodas) { // neon embaixo, aros acesos e labaredas
  const cor = new THREE.Color(NEON[id]), g = new THREE.Group(), own = [], G = o => (own.push(o), o), nm = G(new THREE.MeshBasicMaterial({ color: cor.clone().multiplyScalar(1.7), toneMapped: true }));
  if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const u = Math.max(0, Math.abs(i - 63.5) / 64 - .42) / .58, v = Math.max(0, Math.abs(j - 63.5) / 64 - .62) / .38, d = Math.min(1, Math.hypot(u, v)), k = (j * 128 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255 * (1 - d) ** 2; } x.putImageData(im, 0, 0); halo = new THREE.CanvasTexture(c); }
  const pl = new THREE.Mesh(G(new THREE.PlaneGeometry(spec.wid + (spec.moto ? 1 : 1.9), spec.len + (spec.moto ? 1 : 1.7))), G(new THREE.MeshBasicMaterial({ map: halo, color: cor, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }))); pl.rotation.x = -Math.PI / 2; pl.position.y = .045; pl.renderOrder = 2; g.add(pl);
  const [f, t] = spec.w, lx = id === 'fagulha' || id === 'rugido' ? 1.0 : id === 'moto' ? .17 : id === 'gaviao' ? .8 : id === 'raio' ? .68 : alto(id) ? .9 : spec.wid / 2 - .1, ly = alto(id) ? 1.22 : id === 'gaviao' ? .68 : id === 'raio' ? .17 : spec.R * .62, l = f[1] - t[1] - spec.R * 2.5; for (const s of [1, -1]) { const b = new THREE.Mesh(G(new THREE.CapsuleGeometry(.022, l, 4, 10)), nm); b.rotation.x = Math.PI / 2; b.position.set(s * lx, ly, (f[1] + t[1]) / 2); g.add(b); }
  (spec.moto ? [...rodas, ...rodas] : rodas).forEach((w, i) => { const q = spec.w[spec.moto ? i % 2 : i >> 1], sd = spec.moto ? i > 1 : i % 2, a = new THREE.Mesh(G(new THREE.TorusGeometry(spec.R * (spec.rim.rim + .03), .013, 8, 48)), nm); a.rotation.y = Math.PI / 2; a.position.x = (sd ? -1 : 1) * (q[2] / 2 + .012); w.st.add(a); });
  // labaredas: das caixas de roda, da traseira e da beirada do teto, sempre correndo para trás
  const L = [], R = (a, b) => a + Math.random() * (b - a), k = spec.jato ? .9 : spec.R / .36, sobe = spec.jato ? .75 : 0; for (const [i, w] of spec.w.entries()) for (const s of [1, -1]) for (let n = 0; n < 9; n++) L.push([[s * (w[0] + w[2] * .3), sobe + spec.R * R(.5, 1.9), w[1] - spec.R * R(.5, 1.1)], [s * .08, R(.25, .6) * k, -R(.5, 1)], R(.35, .6), R(.1, .17) * k, 2]);
  const zt = -spec.len / 2, yt = alto(id) ? 1.5 : id === 'raio' ? .5 : spec.h * .5; for (let n = 0; n < 26; n++) { const a = R(-1, 1); L.push([[a * (spec.wid / 2 - .15) * (id === 'raio' ? .5 : 1), yt + R(-.15, .2), zt + R(0, .1)], [0, R(.25, .65), -R(.15, .5)], R(.35, .65), R(.1, .18), 2]); }
  const fg = brasas(L); g.add(fg); own.push(fg.geometry, fg.material); return { g, pl, anda() { pl.material.opacity = (spec.moto ? .4 : .7) + .15 * Math.sin(tempo.value * 5); }, fim: () => own.forEach(o => o.dispose()) };
}

// cone de vapor da velocidade máxima: abre em volta do avião e some
export function barreira() {
  const g = new THREE.CylinderGeometry(.5, 2.3, 1.7, 40, 6, true); g.rotateX(Math.PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 q; uniform float uK; void main() { q = uv; vec3 p = position; p.xy *= .75 + uK * .75; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'varying vec2 q; uniform float uK; void main() { float a = pow(1. - q.y, 1.5) * smoothstep(0., .12, q.y) * (.75 + .25 * sin(q.x * 75. + sin(q.x * 31.) * 3.)) * sin(3.1416 * sqrt(uK)); gl_FragColor = vec4(vec3(.94, .97, 1.), a * .6); }' });
  const o = new THREE.Mesh(g, m); o.position.set(0, 1.35, -.5); o.renderOrder = 4; o.visible = false; let t = 9; o.dispara = () => { t = 0; o.visible = true; }; o.anda = dt => { if (!o.visible) return; t += dt / 1.1; m.uniforms.uK.value = Math.min(1, t); if (t >= 1) o.visible = false; }; o.fim = () => { g.dispose(); m.dispose(); }; return o;
}
