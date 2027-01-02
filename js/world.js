// Cenário: céu, iluminação, terreno, pista, vegetação, prédios
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import * as T from './textures.js';
import { makeTrack } from './tracks.js';
import { buildPocos, dem as demP, splat as splatP } from './pocos-mundo.js';
import { buildRio, dem as demR, splat as splatR } from './rio-mundo.js';
import { pista } from './rio.js';
const { rng, noise, fbm } = T, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

const THEME = {
  praia: { sun: [-.55, .62, .5], sunC: 0xfff1dc, sunI: 4.3, env: .72, exp: .86, fog: [.50, .69, .90], dens: .0007, zen: [.045, .17, .58], hor: [.42, .68, .96], cloud: [.56, 1.12], cc: [1.25, 1.24, 1.22], cs: [.56, .63, .74], gnd: [.34, .36, .30], night: 0 },
  serra: { sun: [.72, .25, .42], sunC: 0xffb56e, sunI: 4.4, env: .85, exp: .86, fog: [.80, .56, .40], dens: .00125, zen: [.14, .22, .48], hor: [1.12, .66, .36], cloud: [.5, 1.2], cc: [1.7, .92, .58], cs: [.42, .32, .42], gnd: [.20, .19, .13], night: 0 },
  pocos: { sun: [-.62, .58, -.34], sunC: 0xfff0d8, sunI: 4.3, env: 1, exp: .86, fog: [.56, .68, .82], dens: .00022, zen: [.030, .135, .50], hor: [.40, .62, .90], cloud: [.53, 1.16], cc: [1.3, 1.28, 1.24], cs: [.55, .61, .71], gnd: [.36, .36, .33], night: 0 },
  rio: { sun: [.66, .62, .22], sunC: 0xfff2dc, sunI: 4.4, env: .85, exp: .86, fog: [.55, .71, .88], dens: .00033, zen: [.035, .16, .56], hor: [.42, .67, .95], cloud: [.57, 1.12], cc: [1.28, 1.26, 1.23], cs: [.56, .63, .74], gnd: [.34, .40, .42], night: 0 },
  cidade: { sun: [.35, .6, -.5], sunC: 0xa9bfff, sunI: 1.5, env: 2.1, exp: 1.2, fog: [.060, .050, .105], dens: .0026, zen: [.010, .018, .060], hor: [.24, .125, .22], cloud: [.5, .8], cc: [.10, .075, .12], cs: [.03, .027, .05], gnd: [.035, .03, .045], night: 1 },
};
const SKYF = `varying vec3 vP;uniform vec3 sun,zen,hor,cc,cs,gnd,sc;uniform vec2 cloud;uniform float night;
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<8;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
float cl(vec2 p){vec2 w=vec2(fb(p*.8+3.),fb(p*.8+11.));return smoothstep(cloud.x,cloud.x+.34,fb(p+w*.9)*cloud.y);}
void main(){vec3 d=normalize(vP);float y=max(d.y,0.),sd=max(dot(d,sun),0.);
vec3 c=mix(hor,zen,pow(y,.42));
c+=sc*(pow(sd,6.)*.14+pow(sd,48.)*.35+pow(sd,420.)*1.2)*(1.-night*.75);
if(night>.5){vec2 q=vec2(atan(d.z,d.x)*90.,d.y*130.);float r=h2(floor(q));vec2 f=fract(q)-.5;c+=vec3(.9,.95,1.)*step(.985,r)*smoothstep(.28,.0,length(f))*(r-.98)*55.*smoothstep(.08,.4,y)*.35;
float m=smoothstep(.9990,.9993,dot(d,sun));c+=m*vec3(1.,.97,.88)*(.9+.35*ns(d.xy*60.));}
else c+=sc*smoothstep(.99955,.9998,sd)*22.;
if(d.y>.012){vec2 p=d.xz/(d.y+.16)*1.15;float a=cl(p);if(a>0.){vec2 l=sun.xz*.09;float s=cl(p+l)*.6+cl(p+l*2.2)*.4;vec3 k=mix(cc,cs,clamp(s*.95,0.,1.));k+=sc*pow(sd,10.)*.3*(1.-a)*(1.-night);c=mix(c,k,a*smoothstep(.012,.16,d.y)*.94);}}
c=mix(c,gnd,smoothstep(.0,-.05,d.y));gl_FragColor=vec4(c,1.);}`;

function makeSky(r, th, size) {
  const S = new THREE.Scene(), v3 = a => new THREE.Vector3(...a), sc = new THREE.Color(th.sunC);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKYF,
    uniforms: { sun: { value: v3(th.sun).normalize() }, zen: { value: v3(th.zen) }, hor: { value: v3(th.hor) }, cc: { value: v3(th.cc) }, cs: { value: v3(th.cs) }, gnd: { value: v3(th.gnd) }, sc: { value: v3([sc.r, sc.g, sc.b]) }, cloud: { value: new THREE.Vector2(...th.cloud) }, night: { value: th.night } } });
  const g = new THREE.SphereGeometry(10, 32, 16); S.add(new THREE.Mesh(g, m));
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
  const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; new THREE.CubeCamera(.1, 100, rt).update(r, S); r.toneMapping = tm;
  const pm = new THREE.PMREMGenerator(r), env = pm.fromCubemap(rt.texture); pm.dispose(); g.dispose(); m.dispose();
  return { rt, env };
}

// fita que acompanha a pista. prof: [[lateral, altura],...]; cada trecho gera faixas
function ribbon(tk, prof, { vs = 1, us = null, from = 0, to = tk.N, world = 0, color, cru = false } = {}) {
  const M = prof.length, pos = [], uv = [], idx = [], col = []; let c = 0;
  for (let q = from; q <= to; q++) {
    const i = ((q % tk.N) + tk.N) % tk.N, h = tk.H[i], rx = -Math.cos(h), rz = Math.sin(h), na = tk.NA && !cru ? tk.NA[i] : 0;
    prof.forEach(([d, y], j) => { d = tk.lat(d, na); const X = tk.X[i] + rx * d, Z = tk.Z[i] + rz * d; pos.push(X, tk.Y[i] + y, Z); uv.push(world ? X / world : us ? us[j] : j / (M - 1), world ? Z / world : q * tk.ds / vs); if (color) col.push(...color(i, d)); });
    if (q < to) for (let j = 0; j < M - 1; j++) { const a = c * M + j, b = a + 1, e = a + M, f = e + 1; idx.push(a, b, e, b, f, e); }
    c++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const noIdx = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };

// ---------- vegetação ----------
// Cartões com fotos de folhagem real sobre troncos modelados. A cor do vértice escurece o miolo da copa.
const card = (w, h, seg = 1) => { const g = new THREE.PlaneGeometry(w, h, 1, seg), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g; };
const paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); c.set(Array.isArray(v) ? v : [v, v, v], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
function roundNormals(g, c, up = .25) { const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(c).normalize(); v.y += up; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
function limb(pts, r0, r1, seg = 6) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = pts.length + (r0 > .15 ? 1 : -1), g = new THREE.TubeGeometry(c, n, 1, seg), p = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (seg + 1)) / n, r = lerp(r0, r1, k); c.getPointAt(k, q); p.setXYZ(i, q.x + (p.getX(i) - q.x) * r, q.y + (p.getY(i) - q.y) * r, q.z + (p.getZ(i) - q.z) * r); } const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 2, u.getX(i) * 3); return g; }
function treeGeo(kind, v) {
  const r = rng(kind.length * 7 + v * 13), L = [], T0 = [];
  if (kind === 'folha') { // árvore frondosa: galhos de verdade e tufos de folhas nas pontas
    const wide = v % 2, H = wide ? 5.4 : 6.4, rx = wide ? 3.1 : 2.4, ry = wide ? 1.5 : 2.2, c = new THREE.Vector3(0, H, 0), top = H - ry * .9;
    T0.push(limb([[0, -.3, 0], [.08, top * .4, .05], [-.06, top * .75, .08], [.05, top + .5, 0]], .3, .13, 8));
    const tips = []; for (let i = 0; i < 7; i++) { const a = i * 2.4 + r(), d = rx * (.55 + r() * .3), y = H - ry * .35 + r() * ry * .9, b = top * (.6 + r() * .35); T0.push(limb([[0, b, 0], [Math.cos(a) * d * .45, lerp(b, y, .4), Math.sin(a) * d * .45], [Math.cos(a) * d, y, Math.sin(a) * d]], .1, .025, 4)); tips.push([Math.cos(a) * d, y, Math.sin(a) * d]); }
    for (let i = 0; i < 30; i++) { const s = 2.0 + r() * .9, g = new THREE.PlaneGeometry(s * 1.15, s); g.rotateZ((r() - .5) * 1.6); g.rotateX((r() - .5) * 1.5); g.rotateY(r() * 6.3);
      let q; if (i < 14) { const t = tips[i % 7]; q = [t[0] + (r() - .5), t[1] + (r() - .3) * .8, t[2] + (r() - .5)]; } else { const a = i * 2.4, y = 1 - (i - 14) / 15 * 1.55, k = Math.sqrt(Math.max(0, 1 - y * y)); q = [Math.cos(a) * k * rx * .8, H + y * ry * .8, Math.sin(a) * k * rx * .8]; } g.translate(...q); L.push(g); }
    const g = mergeGeometries(L); roundNormals(g, c, .3); paint(g, (x, y, z) => { const d = Math.hypot(x / rx, (y - H) / ry, z / rx), k = clamp(.3 + d * .55 + (y - H) / ry * .18, .3, 1.05); return [k, k, k]; });
    return [g, mergeGeometries(T0)];
  }
  if (kind === 'pinheiro') { // verticilos de galhos reais, inclinados, e silhueta lateral no meio
    const H = 10.5 + v * 2.2, W = 2.7 - v * .25, N = 13 + v * 2; T0.push(new THREE.CylinderGeometry(.04, .24, H * .96, 7).translate(0, H * .47, 0));
    for (let k = 0; k < N; k++) { const t = k / (N - 1), y = 1.3 + t ** .93 * (H - 2), R = lerp(W, .5, t ** .85) * (.88 + r() * .24), g = new THREE.CircleGeometry(R, 9), p = g.attributes.position, u = g.attributes.uv, a = r() * 6.3, tx = (r() - .5) * .16, tz = (r() - .5) * .16;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i), d = Math.hypot(x, z) / R; u.setXY(i, (.5 + (u.getX(i) - .5) * .97) * .5, .5 + (u.getY(i) - .5) * .97); p.setXYZ(i, x, -d * R * (.5 - t * .25) + R * .18 + x * tx + z * tz, z); } g.rotateY(a); g.translate(0, y, 0); L.push(g); }
    for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(H * .58, H * .98), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .585 + u.getX(i) * .33, .01 + u.getY(i) * .98); g.rotateY(k * 1.05 + .3); g.translate(0, H * .53, 0); L.push(g); }
    L.forEach(g => g.deleteAttribute('normal')); const g = mergeGeometries(L), p = g.attributes.position, n = new Float32Array(p.count * 3), q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { q.set(p.getX(i), .55 + Math.hypot(p.getX(i), p.getZ(i)) * .25, p.getZ(i)).normalize(); n.set([q.x, q.y, q.z], i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    paint(g, (x, y, z) => { const R = lerp(W, .5, clamp(y / H, 0, 1)), k = clamp(.3 + Math.hypot(x, z) / R * .5 + y / H * .22, .28, 1); return [k * .78, k * .92, k * .8]; });
    return [g, mergeGeometries(T0)];
  }
  // coqueiro: folhas em V que arqueiam, algumas secas penduradas
  const H = 7.4 + v * 1.7, bend = 1.1 + v * .8, tp = []; for (let i = 0; i <= 6; i++) { const t = i / 6; tp.push([bend * t * t, H * t - .2, Math.sin(t * 2) * .2]); }
  const tr = limb(tp, .22, .12, 8), pp = tr.attributes.position; T0.push(tr); { const g = new THREE.SphereGeometry(.34, 6, 4); g.scale(1, .7, 1); g.translate(0, .02, 0); T0.push(g); }
  const top = [bend, H - .2, Math.sin(2) * .2]; for (let i = 0; i < 6; i++) { const g = new THREE.SphereGeometry(.15, 5, 4); g.scale(1, 1.2, 1); g.translate(top[0] + Math.cos(i * 1.05) * .24, top[1] - .22, top[2] + Math.sin(i * 1.05) * .24); T0.push(g); }
  for (let i = 0; i < 19; i++) { const dry = i > 16, len = (dry ? 2.3 : 3.3) + r() * .7, lift = dry ? -1.1 : [1.15, .62, .12][i % 3] + r() * .2, drop = dry ? .9 : 2.5 + r() * .7;
    for (const s of [-1, 1]) { const g = card(.62, len, 5), q = g.attributes.position, u = g.attributes.uv; for (let k = 0; k < q.count; k++) { const t = (len / 2 - q.getY(k)) / len, w = (q.getX(k) + .31) * (s > 0 ? 1 : 1); u.setX(k, .5 + s * (w / .62) * .5); q.setXYZ(k, s * w, lift * t * 1.5 - drop * t * t - w * (.42 + t * .35), t * len * (1 - .2 * t)); }
      if (s < 0) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { const x = I[k]; I[k] = I[k + 1]; I[k + 1] = x; } } g.rotateY(i * 2.4 + .2); g.translate(...top); paint(g, (x, y) => dry ? [1.15, .72, .42] : (z => [z, z, z])(.72 + .3 * clamp((y - H + 1.5) / 2.2, 0, 1))); L.push(g); } }
  const g = mergeGeometries(L); g.computeVertexNormals(); roundNormals(g, new THREE.Vector3(bend, H - 2.2, 0), .5); return [g, mergeGeometries(T0)];
}
const windT = { value: 0 };
// material de folhagem: balanço do vento, luz atravessando as folhas e recorte que não some de longe
function leafMat(map, size, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: .78, envMapIntensity: .7, vertexColors: !o.plain });
  m.onBeforeCompile = s => { s.uniforms.uT = windT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 ip=instanceMatrix[3].xyz;float hh=max(position.y-.6,0.);float ph=uT*1.3+ip.x*.21+ip.z*.17;
transformed.x+=(sin(ph)*.012+sin(uT*3.1+position.y*1.7+position.z*2.+ip.x)*.008)*hh*${(o.sway || 1).toFixed(2)};transformed.z+=(cos(ph*.9)*.010+sin(uT*2.7+position.x*2.3+ip.z)*.008)*hh*${(o.sway || 1).toFixed(2)};
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{vec2 px=vMapUv*${size.toFixed(1)};float lod=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));diffuseColor.a*=1.+lod*.32;}`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);') // normal da copa, igual nos dois lados
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),2.)*.16;
#endif`); };
  return m;
}

export async function buildWorld(renderer, def, q, progress = () => {}) {
  const th = THEME[def.id], rio = def.id === 'rio', real = rio || def.id === 'pocos', dem = rio ? demR : demP, splat = rio ? splatR : splatP, tk = makeTrack(def, rio ? pista : real && dem), G = new THREE.Scene(), R = rng(99), hw = tk.hw, own = [], city = def.id === 'cidade', beach = def.id === 'praia';
  const track = o => (own.push(o), o), step = async p => { progress(p); await new Promise(r => setTimeout(r)); };
  await step(.1);
  const sky = makeSky(renderer, th, q > 1 ? 1024 : q ? 768 : 512);
  G.background = sky.rt.texture; G.environment = sky.env.texture; G.environmentIntensity = th.env; G.fog = new THREE.FogExp2(new THREE.Color(...th.fog), th.dens);
  const sun = new THREE.DirectionalLight(th.sunC, th.sunI), sd = new THREE.Vector3(...th.sun).normalize(); sun.castShadow = true; G.add(sun, sun.target);
  const sb = q > 1 ? 48 : 34; Object.assign(sun.shadow.camera, { left: -sb, right: sb, top: sb, bottom: -sb, near: 10, far: 260 }); sun.shadow.mapSize.setScalar(q > 1 ? 2048 : 1024); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.intensity = city ? .6 : 1;
  await step(.25);
  const grass = await T.load(new URL('../tex/grass.jpg', import.meta.url).href), ph = (f, o) => T.load(new URL('../tex/' + f, import.meta.url).href, o);
  const [asf, asfN, B, casca] = await Promise.all([ph('asfalto.jpg'), ph('asfalto-n.jpg', { srgb: false }), city || real ? T.ground('calcada') : ph(beach ? 'areia.jpg' : 'terra.jpg'), ph(beach ? 'palmeira.jpg' : 'casca.jpg')]);

  const areia = rio && await ph('areia.jpg');
  // ---------- relevo ----------
  const wild = (x, z, d) => {
    if (real) return dem(x, z);
    if (city) return -.1;
    if (beach) { const n = fbm(x / 55, z / 55, 3) - .45; if (tk.inside(x, z)) return 3 + n * 7 + ss(25, 90, d) * 3; const e = 62 + n * 60; return lerp(3.1 + n * 2, -7, ss(e * .25, e * 1.35, d)); }
    const n = fbm(x / 130 + 5, z / 130 + 9, 5); return 8 + (n - .3) * 46 + ss(40, 320, d) * (38 + 46 * n) - (tk.inside(x, z) ? 8 : 0);
  };
  const height = (x, z, nr = tk.near(x, z)) => real ? lerp(nr.y - .03, dem(x, z), rio ? ss(20, 44, nr.d) : ss(20, 58, nr.d)) : lerp(nr.y - .07, wild(x, z, nr.d), ss(hw + 11, hw + (beach ? 45 : 75), nr.d)) + (nr.d > hw + 12 && !city ? (noise(x / 7, z / 7) - .5) * .5 : 0);
  const [x0, x1, z0, z1] = tk.box, pad = real ? 400 : city ? 260 : beach ? 170 : 420, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = Math.max(x1 - x0, z1 - z0) + pad * 2, n = city ? 90 : rio ? 230 : 170;
  const tg = new THREE.PlaneGeometry(W, W, n, n); tg.rotateX(-Math.PI / 2); tg.translate(cx, 0, cz);
  const tp = tg.attributes.position, tu = tg.attributes.uv, col = new Float32Array(tp.count * 3), mixB = new Float32Array(tp.count), TS = 7;
  const tint = (x, z, y, d) => { const n = fbm(x / 40, z / 40, 3); return beach ? [.95 + n * .25, 1.02 + n * .12, .8 + n * .15] : [1.02 + n * .5, 1.0 + n * .22, .78 + n * .1]; };
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), nr = tk.near(x, z), y = height(x, z, nr); tp.setY(i, nr.d < hw + 8.5 ? nr.y - 1.3 : y); tu.setXY(i, x / TS, z / TS);
    const c = city ? [1, 1, 1] : tint(x, z, y, nr.d); col.set(c, i * 3);
    mixB[i] = city ? 1 : beach ? (tk.inside(x, z) ? ss(.5, .62, fbm(x / 30, z / 30, 3)) * .8 : ss(hw + 7, hw + 20, nr.d + noise(x / 9, z / 9) * 8)) : ss(.55, .8, fbm(x / 26 + 3, z / 26, 4)) * .7;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setAttribute('mixB', new THREE.BufferAttribute(mixB, 1)); tg.computeVertexNormals();
  const tn = tg.attributes.normal; if (!beach && !city) for (let i = 0; i < tp.count; i++) mixB[i] = Math.max(mixB[i] * .8, ss(.86, .7, tn.getY(i)));
  const gm = new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: city ? .55 : .96, metalness: 0 });
  gm.onBeforeCompile = s => { s.uniforms.mapB = { value: B };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mixB;varying float vMix;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix=mixB;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mapB;varying float vMix;').replace('#include <map_fragment>', `vec3 g1=texture2D(map,vMapUv).rgb,g2=texture2D(map,vMapUv.yx*.23+.37).rgb;vec3 b1=texture2D(mapB,vMapUv*1.3).rgb,b2=texture2D(mapB,vMapUv.yx*.31).rgb;
      diffuseColor.rgb*=mix(mix(g1,g2,.45)*${beach ? '1.5' : '1.35'},mix(b1,b2,.4)*${city ? '.5' : beach ? '.95' : '.75'},vMix);`); };
  if (real) { const sp = splat(cx - W / 2, cz - W / 2, W); own.push(sp); gm.onBeforeCompile = s => { s.uniforms.mapB = { value: B }; s.uniforms.sp = { value: sp }; if (rio) s.uniforms.areia = { value: areia }; s.uniforms.so = { value: new THREE.Vector3(cx - W / 2, cz - W / 2, W) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mapB,sp' + (rio ? ',areia' : '') + ';uniform vec3 so;').replace('#include <map_fragment>', `vec4 sc=texture2D(sp,(vMapUv*${TS}.-so.xy)/so.z);vec3 g1=texture2D(map,vMapUv).rgb,g2=texture2D(map,vMapUv.yx*.23+.37).rgb;vec3 b1=texture2D(mapB,vMapUv*1.3).rgb;${rio ? 'vec3 a1=texture2D(areia,vMapUv*1.2).rgb,a2=texture2D(areia,vMapUv.yx*.21).rgb,rk=b1*.35+a2*vec3(.28,.3,.33);diffuseColor.rgb=mix(mix(mix(b1*(.3+sc.g*2.1),mix(g1,g2,.45)*vec3(.42,.5,.44),sc.r),mix(a1,a2,.4)*vec3(1.3,1.27,1.2),sc.b),rk,sc.a);' : 'diffuseColor.rgb=mix(b1*(.3+sc.g*2.1),mix(g1,g2,.45)*vec3(1.25,1.3,1.05),sc.r);'}`); }; }
  const terrain = new THREE.Mesh(track(tg), track(gm)); terrain.receiveShadow = true; G.add(terrain);
  await step(.45);

  // ---------- pista ----------
  const prop = new THREE.Group(); G.add(prop);
  const add = (g, m, { cast = 0, recv = 1, to = G } = {}) => { const o = new THREE.Mesh(track(g), m); o.castShadow = !!cast; o.receiveShadow = !!recv; to.add(o); return o; };
  const M = o => track(new THREE.MeshStandardMaterial(o));
  const an = asfN.clone(); an.needsUpdate = true; an.repeat.set(4, 4); track(an);
  const road = M({ map: T.asphalt(city, asf, real), normalMap: an, normalScale: new THREE.Vector2(.9, .9), roughness: city ? .42 : .82, vertexColors: true });
  // em pedaços para o recorte por câmera
  const seg = (f, k = 8) => { for (let i = 0; i < k; i++) f(Math.round(tk.N * i / k), Math.round(tk.N * (i + 1) / k)); };
  const roadC = (i, d) => { const v = .88 + fbm(i / 9, d / 9 + 4, 3) * .26; return [v, v, v]; };
  seg((a, b) => add(ribbon(tk, [-1, -.5, 0, .5, 1].map(u => [u * hw, 0]), { vs: hw * 2, from: a, to: b, color: roadC }), road));
  const sh = ribbon(tk, [[-hw - 14, -.9], [-hw - 10.5, -.05], [-hw - 5, -.05], [-hw, -.012]], { world: TS, color: (i, d) => city ? [1, 1, 1] : tint(tk.X[i], tk.Z[i], 0, 0) }), sh2 = ribbon(tk, [[hw, -.012], [hw + 5, -.05], [hw + 10.5, -.05], [hw + 14, -.9]], { world: TS, color: (i, d) => city ? [1, 1, 1] : tint(tk.X[i], tk.Z[i], 0, 0) });
  if (real) { for (const s of [-1, 1]) { const p = [[6.05, -.03], [13, -.05], [20, -.06]].map(([d, y]) => [d * s, y]); if (s < 0) p.reverse(); const g = ribbon(tk, p, { world: TS, color: () => [1, 1, 1] }); if (rio) { const v = g.attributes.position; for (let i = 0; i < v.count; i++) { const e = p[i % 3][0], nr = Math.abs(e) > 7 && tk.near(v.getX(i), v.getZ(i)); if (nr && nr.d < Math.abs(tk.lat(e, tk.nar(nr.i * tk.ds))) - .6) v.setY(i, Math.min(v.getY(i), nr.y) - .7); } g.computeVertexNormals(); } add(g, gm); } }
  else for (const g of [sh, sh2]) { const c = g.attributes.position.count, m = new Float32Array(c), p = g.attributes.position; for (let i = 0; i < c; i++) { const j = i % 4, edge = g === sh ? j === 3 : j === 0; m[i] = city ? 1 : edge ? .85 : beach ? .25 + .5 * noise(p.getX(i) / 12, p.getZ(i) / 12) : .25 * noise(p.getX(i) / 9, p.getZ(i) / 9); } g.setAttribute('mixB', new THREE.BufferAttribute(m, 1)); add(g, gm); }
  // zebras nas curvas
  const cm = M({ map: T.curb(), roughness: .6 }); let run = null;
  if (!real) for (let i = 0; i <= tk.N; i++) { const on = i < tk.N && [-4, -2, 0, 2, 4].some(k => Math.abs(tk.K[(i + k + tk.N) % tk.N]) > .008); if (on && run === null) run = i; if (!on && run !== null) { for (const s of [-1, 1]) { const p = s > 0 ? [[hw - .1, .005], [hw + .25, .07], [hw + 1.1, .075], [hw + 1.35, -.03]] : [[-hw - 1.35, -.03], [-hw - 1.1, .075], [-hw - .25, .07], [-hw + .1, .005]]; add(ribbon(tk, p, { vs: 3, from: run, to: i }), cm); } run = null; } }
  // guarda-corpo / mureta
  const wd = tk.wall + 1.1;
  if (real) { /* calçada e guias em pocos-mundo.js */ }
  else if (city) { const wm = M({ color: 0x8b8e96, roughness: .6 }), ne = [M({ color: 0x000000, emissive: 0x19c8ff, emissiveIntensity: 2.2 }), M({ color: 0x000000, emissive: 0xff2f8e, emissiveIntensity: 2.2 })]; [-1, 1].forEach((s, k) => seg((a, b) => { const p = [[wd - .1, 0], [wd, .8], [wd + .3, .8], [wd + .4, 0]].map(([d, y]) => [d * s, y]); if (s < 0) p.reverse(); add(ribbon(tk, p, { vs: 6, from: a, to: b }), wm, { cast: 1 }); const e = [[wd - .03, .6], [wd - .01, .7]].map(([d, y]) => [d * s, y]); if (s < 0) e.reverse(); add(ribbon(tk, e, { from: a, to: b }), ne[k]); }, 6)); }
  else { const rm = M({ color: 0xaeb4ba, metalness: .85, roughness: .38, side: THREE.DoubleSide }); const pg = []; for (const s of [-1, 1]) { seg((a, b) => { const p = [[wd, .42], [wd - .07, .5], [wd, .58], [wd - .07, .67], [wd, .76]].map(([d, y]) => [d * s, y]); if (s < 0) p.reverse(); add(ribbon(tk, p, { from: a, to: b }), rm, { cast: 1 }); }, 6); }
    const im = new THREE.InstancedMesh(track(new THREE.BoxGeometry(.1, .85, .12)), rm, Math.floor(tk.N / 1) * 2), o = new THREE.Object3D(); let c = 0; for (let i = 0; i < tk.N; i++) for (const s of [-1, 1]) { const h = tk.H[i], d = s * (wd + .1); o.position.set(tk.X[i] - Math.cos(h) * d, tk.Y[i] + .35, tk.Z[i] + Math.sin(h) * d); o.rotation.y = h; o.updateMatrix(); im.setMatrixAt(c++, o.matrix); } im.frustumCulled = false; im.receiveShadow = true; G.add(im); own.push(im); }
  const place = (o, s, d, y = 0, ry = 0) => { const p = tk.at(s); d = tk.lat(d, tk.nar(s)); o.position.set(p.x - Math.cos(p.h) * d, p.y + y, p.z + Math.sin(p.h) * d); o.rotation.y = p.h + ry; return o; };
  // linha de largada, pórtico, arquibancada
  { const ck = M({ map: T.checker().clone(), roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }); own.push(ck.map); ck.map.repeat.set(1, 1); const l = add(new THREE.PlaneGeometry((hw - tk.nar(0)) * 2 - 1, 2.2).rotateX(-Math.PI / 2), ck); place(l, 0, 0, .012);
    const g = new THREE.Group(), st = M({ color: 0x2a2d33, metalness: .6, roughness: .4 }), px = rio ? 12 : wd + .9;
    for (const s of [-1, 1]) for (const z of [-.5, .5]) { add(new THREE.CylinderGeometry(.13, .13, 7.4, 8).translate(s * px, 3.7, z), st, { cast: 1, to: g }); for (let k = 0; k < 5; k++) if (z > 0) add(new THREE.BoxGeometry(.06, .06, 1.6).rotateX(k % 2 ? .75 : -.75).translate(s * px, 1 + k * 1.3, 0), st, { to: g }); }
    add(new THREE.BoxGeometry(px * 2 + .6, 1.7, 1.1).translate(0, 6.9, 0), st, { cast: 1, to: g });
    const bd = track(new THREE.MeshStandardMaterial({ map: T.board('LARGADA', '#d40f1f', '#ffffff'), roughness: .5, emissive: 0xffffff, emissiveMap: T.board('LARGADA', '#d40f1f', '#ffffff'), emissiveIntensity: city ? .9 : .15 })), fl = M({ map: T.checker(), roughness: .5, emissive: city ? 0x444444 : 0 });
    for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(7.2, 1.5).rotateY(s < 0 ? Math.PI : 0).translate(0, 6.9, s * .57), bd, { to: g }); for (const k of [-1, 1]) add(new THREE.PlaneGeometry(px - 3.6, 1.5).rotateY(s < 0 ? Math.PI : 0).translate(k * (px + 3.6) / 2, 6.9, s * .565), fl, { to: g }); }
    place(g, 1.5, rio ? -5 / (1 - tk.nar(0) / hw) : 0); prop.add(g); // no Rio o pórtico cobre as duas mãos
    if (!real) { const cr = M({ map: T.crowd(), roughness: .9, side: THREE.DoubleSide, emissive: city ? 0x333333 : 0 }), cn = M({ color: 0x9a9da3, roughness: .8 }), rf = M({ color: beach ? 0xf2f2ee : 0xb01c28, roughness: .5, side: THREE.DoubleSide });
    for (const s of [-1, 1]) for (const at of s < 0 ? [-42, -8, 26] : [-25, 12]) { const b = new THREE.Group(); const t = new THREE.PlaneGeometry(26, 9.5); t.rotateX(-Math.PI / 2 + .62); t.translate(0, 4, -3.6); const u = t.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 1.6); add(t, cr, { to: b }); add(new THREE.BoxGeometry(26.4, 1.3, .3).translate(0, .6, .4), cn, { cast: 1, to: b }); add(new THREE.BoxGeometry(26.4, 6.9, .3).translate(0, 3.2, -7.8), cn, { cast: 1, to: b }); add(new THREE.BoxGeometry(27, .15, 9).rotateX(-.1).translate(0, 9.6, -3.9), rf, { cast: 1, to: b }); for (const k of [-12.5, 0, 12.5]) add(new THREE.CylinderGeometry(.12, .12, 9.6, 6).translate(k, 4.8, -7.4), cn, { to: b }); place(b, at, s * (wd + 2.6), 0, s * Math.PI / 2); prop.add(b); } } }
  const inst = (geos, mats, list, { cast = [1, 0], cell = 130, colors } = {}) => { const by = {}; list.forEach((m, i) => { m.col = colors?.[i]; }); for (const m of list) { const k = Math.floor(m.elements[12] / cell) + '_' + Math.floor(m.elements[14] / cell); (by[k] ||= []).push(m); } for (const L of Object.values(by)) geos.forEach((g, j) => { const im = new THREE.InstancedMesh(g, mats[j], L.length); L.forEach((m, i) => { im.setMatrixAt(i, m); if (m.col && j === 0) im.setColorAt(i, m.col); }); im.computeBoundingSphere(); im.castShadow = !!cast[j]; im.receiveShadow = j > 0; G.add(im); own.push(im); }); };
  const obj = new THREE.Object3D(), mat4 = (x, y, z, s = 1, ry = 0, sy = s) => { obj.position.set(x, y, z); obj.rotation.set(0, ry, 0); obj.scale.set(s, sy, s); obj.updateMatrix(); return obj.matrix.clone(); };
  // ---------- outdoors da Casa Lúdica Moema ----------
  const cl = (await Promise.all([0, 1, 2, 3, 4].map(i => ph(`outdoor${i}.webp`)))).map(m => track(new THREE.MeshStandardMaterial({ map: m, roughness: .55, emissive: 0xffffff, emissiveMap: m, emissiveIntensity: city ? .62 : .06, envMapIntensity: .5 }))), outs = []; let arch = 0;
  let cull = null, dentro = null; if (real) { const r = await (rio ? buildRio : buildPocos)({ G, tk, q, ph, add, M, own, track, place, inst, mat4, surf: height, cl, wd, hw, treeGeo, leafMat, step, ribbon, prop, asf, road, grama: grass, cx, cz, W, local: (x, z) => Math.abs(x - cx) < W / 2 - 40 && Math.abs(z - cz) < W / 2 - 40 }); outs.push(...r.outs); cull = r.cull; dentro = r.dentro; }
  { const bw = city ? 10 : 12, bh = bw / 2, st = M({ color: 0x3a3f46, metalness: .6, roughness: .45 }), face = track(new THREE.PlaneGeometry(bw, bh)), n = Math.max(4, Math.round((tk.L - 200) / 170)), v = new THREE.Vector3();
    for (let i = 0; i < n && !real; i++) { const s0 = 115 + (tk.L - 215) * i / (n - 1); let ok = null;
      for (let t = 0; t < 17 && !ok; t++) for (const flip of [1, -1]) { const s = s0 + Math.ceil(t / 2) * 9 * (t % 2 ? 1 : -1), p = tk.at(s); if (s < 85 || s > tk.L - 85) continue; const k = tk.at(s + 12).k, sd = (Math.abs(k) > .003 ? (k > 0 ? -1 : 1) : i % 2 ? 1 : -1) * flip, d = sd * (wd + bw / 2 + 1), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d; // do lado de fora da curva, de frente para quem vem
        if (tk.near(x, z).d < wd + bw / 2 || outs.some(o => Math.hypot(o.x - x, o.z - z) < 60)) continue; ok = { s, sd, d, x, z, y: p.y }; break; }
      if (!ok) continue; outs.push(ok); const g = new THREE.Group(), gy = Math.min(0, height(ok.x, ok.z) - ok.y), cy = Math.max(3.4 + bh / 2, height(ok.x, ok.z) - ok.y + bh / 2 + 1.2), L = [new THREE.BoxGeometry(bw + .5, bh + .5, .3).translate(0, cy, -.2), new THREE.BoxGeometry(bw + .5, .08, 1).translate(0, cy - bh / 2 - .4, .45)];
      for (const q of [-.3, .3]) { const top = cy + bh * .3, l = top - gy + .6; L.push(new THREE.CylinderGeometry(.2, .24, l, 10).translate(q * bw, top - l / 2, -.5)); } for (const q of [-.35, 0, .35]) L.push(new THREE.BoxGeometry(.06, .06, 1).translate(q * bw, cy + bh / 2 + .3, .4), new THREE.BoxGeometry(.5, .14, .2).translate(q * bw, cy + bh / 2 + .25, .9));
      add(mergeGeometries(L), st, { cast: 1, to: g }); const f = new THREE.Mesh(face, cl[i % 4]); f.position.set(0, cy, 0); g.add(f); place(g, ok.s, ok.d, 0, Math.PI - ok.sd * .3); prop.add(g); }
    // pórtico sobre a pista, na reta mais longe da largada
    let best = null; for (let s = tk.L * .32; s < tk.L * .78; s += 6) { const c = Math.max(...[-40, -25, -10, 0, 10].map(o => Math.abs(tk.at(s + o).k))), m = c + Math.min(...outs.map(o => Math.abs(o.s - s) < 30 ? .02 : 0), .02) + (outs.some(o => Math.abs(o.s - s) < 30) ? .01 : 0); if (!best || m < best[0]) best = [m, s]; }
    const g = new THREE.Group(), px = wd + .9, L = []; for (const s of [-1, 1]) { L.push(new THREE.CylinderGeometry(.2, .24, 8.2, 10).translate(s * px, 4.1, 0)); } for (const y of [4.6, 7.75]) L.push(new THREE.BoxGeometry(px * 2, .16, .16).translate(0, y, 0)); for (let x = -px; x < px - .5; x += 2) L.push(new THREE.BoxGeometry(.07, 3.4, .07).rotateZ(Math.round((x + px) / 2) % 2 ? .6 : -.6).translate(x + 1, 6.15, 0)); L.push(new THREE.BoxGeometry(13.3, 3.5, .3).translate(0, 6.15, 0));
    add(mergeGeometries(L), st, { cast: 1, to: g }); for (const s of [-1, 1]) add(new THREE.PlaneGeometry(13, 3.25).rotateY(s < 0 ? Math.PI : 0).translate(0, 6.15, s * .17), cl[4], { to: g }); arch = best[1]; place(g, arch, 0); prop.add(g); }
  // nada pode crescer na frente dos outdoors
  const hides = (s, d, x, z, r = 0) => outs.some(o => (Math.sign(d) === o.sd && Math.abs(d) < wd + 15 + r && s > o.s - (city ? 48 : 80) - r && s < o.s + 4 + r) || Math.hypot(x - o.x, z - o.z) < 9 + r);
  // placas de patrocínio (as outras marcas são inventadas)
  { const ads = [['VRUUUM!', '#ffd21a', '#15161a'], ['TURBO KIDS', '#0e6fd6', '#ffffff'], ['PNEU BOLHA', '#15161a', '#ffffff'], ['SUCO RAIO', '#f26a1b', '#ffffff'], ['OFICINA 7', '#ffffff', '#c4141f']].map(a => track(new THREE.MeshStandardMaterial({ map: T.board(...a), roughness: .5, emissive: 0xffffff, emissiveMap: T.board(...a), emissiveIntensity: city ? .75 : .08 }))); for (const k of [3, 1]) ads[k] = cl[4]; // parte das placas é da Casa Lúdica
    for (let s = 90, i = 0; s < tk.L - 70 && !real; s += 62, i++) { if (Math.abs(tk.at(s).k) > .006) continue; const sd = tk.at(s).k > 0 ? -1 : 1; const o = new THREE.Mesh(track(new THREE.PlaneGeometry(ads[i % 5] === cl[4] ? 6.4 : 7, 1.6)), ads[i % 5]); place(o, s, sd * (wd + .45), 1.5, sd * Math.PI / 2 * 1); o.rotateY(0); o.castShadow = true; prop.add(o); }
    // setas amarelas nas curvas fechadas
    const ar = track(new THREE.MeshStandardMaterial({ map: T.board('>>>>', '#ffcf00', '#111111'), emissive: 0xffffff, emissiveMap: T.board('>>>>', '#ffcf00', '#111111'), emissiveIntensity: city ? .8 : .1 })), al = track(new THREE.MeshStandardMaterial({ map: T.board('<<<<', '#ffcf00', '#111111'), emissive: 0xffffff, emissiveMap: T.board('<<<<', '#ffcf00', '#111111'), emissiveIntensity: city ? .8 : .1 })), ag = track(new THREE.PlaneGeometry(4.4, 1.1));
    for (let i = 0, last = -99; i < tk.N; i++) if (Math.abs(tk.K[i]) > .0125 && i - last > 4) { last = i; const r = tk.K[i] > 0, sd = r ? -1 : 1, o = new THREE.Mesh(ag, r ? ar : al); place(o, i * tk.ds, sd * (wd + .35), 1.35, sd * Math.PI / 2 - sd * .35 * (r ? 1 : 1)); o.rotation.y += sd > 0 ? 0 : 0; prop.add(o); } }
  await step(.6);

  // ---------- instâncias agrupadas por região ----------
  let lampPos = [];
  if (real) { /* pronto */ }
  else if (!city) {
    const bk = M({ map: casca, roughness: .95 }), [lf, pn, mt] = await Promise.all([ph('folhas.webp'), ph('pinho.webp'), ph('moita.webp')]), tintC = new THREE.Color();
    const LM = { folha: track(leafMat(lf, 512)), pinheiro: track(leafMat(pn, 512, { sway: .7 })), coqueiro: track(leafMat(T.frond(), 512, { sway: 1.5 })) };
    const TINT = { folha: () => tintC.setHSL(.2 + R() * .12, .25 + R() * .25, .5 + R() * .14), pinheiro: () => tintC.setHSL(.24 + R() * .12, .2 + R() * .2, .42 + R() * .14), coqueiro: () => tintC.setHSL(.17 + R() * .1, .2, .62 + R() * .12) };
    const spread = (kind, count, near, far, ok, scale = 1) => { const sets = [0, 1].map(v => treeGeo(kind, v).map(track)), Ls = [[], []], C = [[], []]; let n = 0;
      for (let i = 0; n < count && i < count * 14; i++) { const s = R() * tk.L, side = R() < .5 ? -1 : 1, p = tk.at(s), d = side * (near + (far - near) * R() ** 1.7), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z); if (nr.d < near - 1 || (nr.d < hw + 24 && (s < 50 || s > tk.L - 65))) continue; if (hides(s, d, x, z)) continue; const y = height(x, z, nr); if (!ok(x, z, y)) continue; const v = R() < .5 ? 0 : 1, q = scale * (.78 + R() * .5); Ls[v].push(mat4(x, y - .1, z, q, R() * 6.3, q * (.9 + R() * .25))); C[v].push(TINT[kind]().clone().multiplyScalar(1.7)); n++; }
      sets.forEach((g, v) => inst(g, [LM[kind], bk], Ls[v], { cast: [1, 1], colors: C[v] })); };
    const den = [.45, .75, 1][q];
    if (beach) { spread('coqueiro', 230 * den, hw + 9.5, 75, (x, z, y) => y > .9); spread('folha', 150 * den, hw + 15, 95, (x, z, y) => tk.inside(x, z)); }
    else { spread('pinheiro', 560 * den, hw + 10.5, 190, () => true, 1.05); spread('folha', 190 * den, hw + 11, 80, () => true, 1.05); }
    // moitas de samambaia e tufos de capim na beira da pista
    { const a = new THREE.PlaneGeometry(1.9, .95).translate(0, .42, 0), g = track(mergeGeometries([a, a.clone().rotateY(1.05), a.clone().rotateY(2.1)])), nn = g.attributes.normal, L = [], C = []; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); for (let i = 0; i < [90, 240, 420][q]; i++) { const s = R() * tk.L, d = (R() < .5 ? -1 : 1) * (hw + 8 + R() ** 1.5 * 34), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z), y = height(x, z, nr); if (nr.d < hw + 7.5 || y < 1 || (nr.d < hw + 20 && (s < 50 || s > tk.L - 65))) continue; L.push(mat4(x, y - .05, z, .6 + R() * .9, R() * 6.3)); C.push(tintC.setHSL(.2 + R() * .1, .3, .5 + R() * .15).clone().multiplyScalar(1.5)); } inst([g], [track(leafMat(mt, 512, { plain: 1 }))], L, { cast: [0], colors: C }); }
    if (q > 0) { const a = card(1.3, .55).translate(0, .25, 0), g = mergeGeometries([a, a.clone().rotateY(1.05), a.clone().rotateY(2.1)]), nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); track(g); const L = []; for (let i = 0; i < (q > 1 ? 3600 : 1700); i++) { const s = R() * tk.L, d = (R() < .5 ? -1 : 1) * (hw + 2.4 + R() ** 1.4 * 15), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z); if (nr.d < hw + 2) continue; L.push(mat4(x, (nr.d < hw + 11 ? nr.y - .07 : height(x, z, nr)) - .03, z, .6 + R() * .8, R() * 6.3)); } inst([g], [track(leafMat(T.blades(), 256, { plain: 1 }))], L, { cast: [0], cell: 70 }); }
    // pedras
    { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + fbm(x * 1.7 + 5, z * 1.7 + y * 2.3 + 5, 3) * .6; p.setXYZ(i, x * k * 1.2, y * k * .8, z * k); } g.computeVertexNormals(); track(g); const L = []; for (let i = 0; i < 70; i++) { const s = R() * tk.L, d = (R() < .5 ? -1 : 1) * (hw + 10 + R() * 60), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z); if (nr.d < hw + 9 || s < 50 || s > tk.L - 65) continue; L.push(mat4(x, height(x, z, nr), z, .5 + R() * 1.7, R() * 6.3)); } inst([g], [M({ color: beach ? 0x9a8f80 : 0x77706a, roughness: .95, map: B })], L); }
  } else {
    // prédios
    const by = [[], [], [], []], U = 26, boxB = (w, h, d, x, z, ry, k) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), u = g.attributes.uv, nn = g.attributes.normal; const o = Math.floor(R() * 8) / 8; for (let i = 0; i < u.count; i++) { if (Math.abs(nn.getY(i)) > .5) u.setXY(i, .002, .002); else u.setXY(i, u.getX(i) * Math.round((Math.abs(nn.getX(i)) > .5 ? d : w) / U * 8) / 8 + o, u.getY(i) * Math.round(h / 38 * 12) / 12 + o); } g.rotateY(ry); g.translate(x, h / 2 - .2, z); by[k].push(g); };
    const taken = []; const free = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
    for (const [row, gap] of [[0, 24], [1, 30], [2, 40]]) for (const s0 of [-1, 1]) for (let s = 0; s < tk.L; s += gap / 2) { const w = 16 + R() * 9, dp = 15 + R() * 8, d = s0 * (wd + 6 + dp / 2 + row * 34), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, r = Math.hypot(w, dp) / 2; if ((s < 55 || s > tk.L - 75) && row === 0) continue; if (row === 0 && hides(s, d, x, z, w / 2)) continue; if (tk.near(x, z).d < wd + 3 + r || !free(x, z, r * .82)) continue; taken.push([x, z, r * .82]); const h = (row ? 26 : 13) + R() ** 2.2 * (row ? 95 : 32), k = R() * 4 | 0; boxB(w, h, dp, x, z, p.h, k); if (R() > .5) boxB(w * .6, h * .25, dp * .6, x, z, p.h, k), by[k].at(-1).translate(0, h, 0); }
    by.forEach((L, k) => { if (!L.length) return; const [a, e] = T.facade(k); add(mergeGeometries(L), M({ map: a, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: .8, roughness: .3, metalness: .25 })); L.forEach(g => g.dispose()); });
    // letreiros
    const neon = [['PIZZA', '#1a0508', '#ff4a3a'], ['HOTEL', '#04101c', '#35c8ff'], ['GAMES', '#14041c', '#ff4fd0'], ['CINEMA', '#1a1004', '#ffc63a'], ['SORVETE', '#04140f', '#4dffb8']].map(a => track(new THREE.MeshBasicMaterial({ map: T.board(...a) })));
    for (let s = 70, i = 0; s < tk.L - 60; s += 47, i++) { const o = new THREE.Mesh(track(new THREE.PlaneGeometry(9, 2.3)), neon[i % 5]), sd = i % 2 ? 1 : -1; place(o, s, sd * (wd + 5.6), 7.5 + (i % 3) * 2, sd * Math.PI / 2); if (tk.near(o.position.x, o.position.z).d > wd + 3 && !hides(s, sd * (wd + 5.6), o.position.x, o.position.z)) prop.add(o); }
    // postes
    const pole = mergeGeometries([noIdx(new THREE.CylinderGeometry(.08, .13, 8.4, 7).translate(0, 4.2, 0)), noIdx(new THREE.CylinderGeometry(.06, .06, 3.4, 6).rotateZ(Math.PI / 2 - .1).translate(1.6, 6.15, 0))]), head = new THREE.BoxGeometry(.9, .1, .32).translate(3.3, 8.5, 0); track(pole); track(head); const L = [];
    const pool = track(new THREE.PlaneGeometry(26, 30).rotateX(-Math.PI / 2)), PL = [];
    for (let s = 6, i = 0; s < tk.L - 10; s += 27, i++) { const sd = i % 2 ? 1 : -1, p = tk.at(s), d = sd * (wd + .9), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d; L.push(mat4(x, p.y, z, 1, p.h + (sd > 0 ? 0 : Math.PI))); const d2 = sd * (wd - 6.5); PL.push(mat4(p.x - Math.cos(p.h) * d2, p.y + .03, p.z + Math.sin(p.h) * d2, 1, p.h)); lampPos.push(new THREE.Vector3(p.x - Math.cos(p.h) * (d - sd * 3.3), p.y + 8.4, p.z + Math.sin(p.h) * (d - sd * 3.3))); }
    const warm = new THREE.Color(1, .72, .42); inst([pole, head], [M({ color: 0x3b3f46, metalness: .7, roughness: .4 }), M({ color: 0, emissive: 0xffc98a, emissiveIntensity: 5 })], L, { cast: [0, 0] });
    inst([pool], [track(new THREE.MeshBasicMaterial({ map: T.glow(), color: warm.clone().multiplyScalar(.62), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))], PL, { cast: [0] });
    const pg = track(new THREE.BufferGeometry().setFromPoints(lampPos)); G.add(new THREE.Points(pg, track(new THREE.PointsMaterial({ map: T.glow(), color: warm, size: 6.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .8 }))));
  }
  await step(.8);
  // montanhas / horizonte ao longe
  if (!city && !real) { const A = 140, rows = 9, pos = [], idx = [], cl = [], Ri = beach ? 1150 : 640, Ro = beach ? 1700 : 1500, amp = beach ? 130 : 185; for (let j = 0; j <= rows; j++) for (let i = 0; i <= A; i++) { const a = i / A * 6.2832, r = lerp(Ri, Ro, j / rows), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, t = j / rows, rg = 1 - Math.abs(fbm(Math.cos(a) * 3.2 + 9, Math.sin(a) * 3.2 + t * 1.6 + 9, 5) * 2 - 1), m = beach ? ss(.45, .6, noise(Math.cos(a) * 1.7 + 7, Math.sin(a) * 1.7 + 3)) : 1, y = (beach ? -4 : 20) + Math.sin(Math.min(1, t * 1.25) * Math.PI * .5) * amp * (.25 + rg * .85) * m; pos.push(x, y, z); const s = ss(.5, 1, rg) * t; beach ? cl.push(.13 + s * .1, .22 + s * .05, .12) : cl.push(.12 + s * .16, .15 + s * .07, .075 + s * .05); if (i < A && j < rows) { const p = j * (A + 1) + i; idx.push(p, p + 1, p + A + 1, p + 1, p + A + 2, p + A + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, M({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { recv: 0 }); }
  let wn = null;
  if (beach || rio) { wn = (await T.load(new URL('../tex/water.jpg', import.meta.url).href, { srgb: false })).clone(); wn.needsUpdate = true; wn.repeat.set(150, 150); own.push(wn); const sea = add(new THREE.PlaneGeometry(4200, 4200, 1, 1).rotateX(-Math.PI / 2), M({ color: 0x0a5a70, roughness: .12, metalness: .1, normalMap: wn, normalScale: new THREE.Vector2(.55, .55), transparent: true, opacity: .93 })); sea.position.set(cx, 0, cz); }
  let spot = null; if (city) G.add(new THREE.HemisphereLight(0x8fa4e8, 0x4a3a44, .9));
  if (city && q > 0) { spot = new THREE.SpotLight(0xf3f6ff, 260, 60, .5, .7, 1.6); G.add(spot, spot.target); }
  await step(.95);
  prop.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  const snap = new THREE.Vector3();
  return { scene: G, track: tk, dentro, alt: (x, z) => Math.max(height(x, z) + (real ? .2 : .1), beach ? .3 : -1e9), outs, arch, theme: th, sun, spot, night: !!th.night,
    update(t, f, s = 1) { cull?.(f); windT.value = t % 3600; // luz acompanha o jogador
      const g = sb * 2 / sun.shadow.mapSize.x * 4; snap.set(Math.round(f.x / g) * g, f.y, Math.round(f.z / g) * g); sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(sd, 130); if (wn) wn.offset.set(t * .006, t * .009); },
    setExposure(r) { r.toneMappingExposure = th.exp; },
    dispose() { own.forEach(o => o.dispose?.()); sky.rt.dispose(); sky.env.dispose(); sun.shadow.map?.dispose(); } };
}
