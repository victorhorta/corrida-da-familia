// Cenário: céu, iluminação, terreno, pista, vegetação, prédios
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import * as T from './textures.js';
import { makeTrack } from './tracks.js';
const { rng, noise, fbm } = T, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

const THEME = {
  praia: { sun: [-.55, .62, .5], sunC: 0xfff1dc, sunI: 4.3, env: .72, exp: .86, fog: [.50, .69, .90], dens: .0007, zen: [.045, .17, .58], hor: [.42, .68, .96], cloud: [.56, 1.12], cc: [1.25, 1.24, 1.22], cs: [.56, .63, .74], gnd: [.34, .36, .30], night: 0 },
  serra: { sun: [.72, .25, .42], sunC: 0xffb56e, sunI: 4.4, env: .85, exp: .86, fog: [.80, .56, .40], dens: .00125, zen: [.14, .22, .48], hor: [1.12, .66, .36], cloud: [.5, 1.2], cc: [1.7, .92, .58], cs: [.42, .32, .42], gnd: [.20, .19, .13], night: 0 },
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
function ribbon(tk, prof, { vs = 1, us = null, from = 0, to = tk.N, world = 0, color } = {}) {
  const M = prof.length, pos = [], uv = [], idx = [], col = []; let c = 0;
  for (let q = from; q <= to; q++) {
    const i = ((q % tk.N) + tk.N) % tk.N, h = tk.H[i], rx = -Math.cos(h), rz = Math.sin(h);
    prof.forEach(([d, y], j) => { const X = tk.X[i] + rx * d, Z = tk.Z[i] + rz * d; pos.push(X, tk.Y[i] + y, Z); uv.push(world ? X / world : us ? us[j] : j / (M - 1), world ? Z / world : q * tk.ds / vs); if (color) col.push(...color(i, d)); });
    if (q < to) for (let j = 0; j < M - 1; j++) { const a = c * M + j, b = a + 1, e = a + M, f = e + 1; idx.push(a, b, e, b, f, e); }
    c++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const noIdx = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };

// ---------- vegetação ----------
const card = (w, h, seg = 1) => { const g = new THREE.PlaneGeometry(w, h, 1, seg), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g; };
function roundNormals(g, c, up = .25) { const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(c).normalize(); v.y += up; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
function treeGeo(kind, seed) {
  const r = rng(seed), L = [], trunk = [];
  if (kind === 'folha') {
    const H = 5.2; trunk.push(new THREE.CylinderGeometry(.13, .27, H * .7, 7).translate(0, H * .35, 0));
    for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(.04, .1, 2.3, 5).translate(0, 1.1, 0); g.rotateZ(.75); g.rotateY(i * 1.6 + r()); g.translate(0, H * .5 + i * .25, 0); trunk.push(g); }
    const c = new THREE.Vector3(0, H * .95, 0);
    for (let i = 0; i < 20; i++) { const a = i * 2.4, y = 1 - i / 19 * 1.7, q = Math.sqrt(Math.max(0, 1 - y * y)), R = 1.55 + r() * .5, s = 2.3 + r() * .7, g = card(s, s); g.rotateX((r() - .5) * 1.3); g.rotateY(a + r()); g.translate(Math.cos(a) * q * R, c.y + y * R * .92, Math.sin(a) * q * R); L.push(g); }
    const g = mergeGeometries(L); roundNormals(g, c); return [g, mergeGeometries(trunk), T.leaves()];
  }
  if (kind === 'pinheiro') {
    const H = 11; trunk.push(new THREE.CylinderGeometry(.06, .26, H * .9, 6).translate(0, H * .45, 0));
    for (let k = 0; k < 8; k++) { const t = k / 7, y = 1.6 + t * (H - 2.3), R = lerp(2.9, .85, t), n = k < 5 ? 6 : 4; for (let i = 0; i < n; i++) { const g = card(R * 1.35, R * 1.25); g.translate(0, -R * .62, 0); g.rotateX(-.95 + t * .35); g.rotateY(i / n * 6.283 + k * .8); g.translate(0, y + R * .32, 0); L.push(g); } }
    const g = mergeGeometries(L), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), .7, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return [g, mergeGeometries(trunk), T.pine()];
  }
  // coqueiro
  const H = 8.2, bend = 1.5; const t = new THREE.CylinderGeometry(.13, .24, H, 7, 9).translate(0, H / 2, 0), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H; p.setX(i, p.getX(i) + bend * y * y); } t.computeVertexNormals(); trunk.push(t);
  for (let i = 0; i < 5; i++) trunk.push(new THREE.SphereGeometry(.16, 6, 5).translate(bend + Math.cos(i * 1.26) * .25, H - .25, Math.sin(i * 1.26) * .25));
  for (let i = 0; i < 15; i++) { const len = 3.5 + r() * .6, g = card(1.05, len, 6), q = g.attributes.position, lift = i % 3 === 0 ? .85 : i % 3 === 1 ? .35 : -.15; for (let k = 0; k < q.count; k++) { const u = (len / 2 - q.getY(k)) / len, x = q.getX(k); q.setXYZ(k, x, lift * u * 1.7 - 2.7 * u * u * (.75 + .2 * (i % 3)) - Math.abs(x) * .35, u * len * (1 - .18 * u)); } g.rotateY(i / 15 * 6.283 * 2 + r() * .3); g.translate(bend, H, 0); L.push(g); }
  const g = mergeGeometries(L); g.computeVertexNormals(); roundNormals(g, new THREE.Vector3(bend, H - 2.5, 0), .5); return [g, mergeGeometries(trunk), T.frond()];
}

export async function buildWorld(renderer, def, q, progress = () => {}) {
  const th = THEME[def.id], tk = makeTrack(def), G = new THREE.Scene(), R = rng(99), hw = tk.hw, own = [], city = def.id === 'cidade', beach = def.id === 'praia';
  const track = o => (own.push(o), o), step = async p => { progress(p); await new Promise(r => setTimeout(r)); };
  await step(.1);
  const sky = makeSky(renderer, th, q > 1 ? 1024 : q ? 768 : 512);
  G.background = sky.rt.texture; G.environment = sky.env.texture; G.environmentIntensity = th.env; G.fog = new THREE.FogExp2(new THREE.Color(...th.fog), th.dens);
  const sun = new THREE.DirectionalLight(th.sunC, th.sunI), sd = new THREE.Vector3(...th.sun).normalize(); sun.castShadow = true; G.add(sun, sun.target);
  const sb = q > 1 ? 48 : 34; Object.assign(sun.shadow.camera, { left: -sb, right: sb, top: sb, bottom: -sb, near: 10, far: 260 }); sun.shadow.mapSize.setScalar(q > 1 ? 2048 : 1024); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.intensity = city ? .6 : 1;
  await step(.25);
  const grass = await T.load(new URL('../tex/grass.jpg', import.meta.url).href), ph = (f, o) => T.load(new URL('../tex/' + f, import.meta.url).href, o);
  const [asf, asfN, B, casca] = await Promise.all([ph('asfalto.jpg'), ph('asfalto-n.jpg', { srgb: false }), city ? T.ground('calcada') : ph(beach ? 'areia.jpg' : 'terra.jpg'), ph(beach ? 'palmeira.jpg' : 'casca.jpg')]);

  // ---------- relevo ----------
  const wild = (x, z, d) => {
    if (city) return -.1;
    if (beach) { const n = fbm(x / 55, z / 55, 3) - .45; if (tk.inside(x, z)) return 3 + n * 7 + ss(25, 90, d) * 3; const e = 62 + n * 60; return lerp(3.1 + n * 2, -7, ss(e * .25, e * 1.35, d)); }
    const n = fbm(x / 130 + 5, z / 130 + 9, 5); return 8 + (n - .3) * 46 + ss(40, 320, d) * (38 + 46 * n) - (tk.inside(x, z) ? 8 : 0);
  };
  const height = (x, z, nr = tk.near(x, z)) => lerp(nr.y - .07, wild(x, z, nr.d), ss(hw + 11, hw + (beach ? 45 : 75), nr.d)) + (nr.d > hw + 12 && !city ? (noise(x / 7, z / 7) - .5) * .5 : 0);
  const [x0, x1, z0, z1] = tk.box, pad = city ? 260 : beach ? 170 : 420, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = Math.max(x1 - x0, z1 - z0) + pad * 2, n = city ? 90 : 170;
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
  const terrain = new THREE.Mesh(track(tg), track(gm)); terrain.receiveShadow = true; G.add(terrain);
  await step(.45);

  // ---------- pista ----------
  const prop = new THREE.Group(); G.add(prop);
  const add = (g, m, { cast = 0, recv = 1, to = G } = {}) => { const o = new THREE.Mesh(track(g), m); o.castShadow = !!cast; o.receiveShadow = !!recv; to.add(o); return o; };
  const M = o => track(new THREE.MeshStandardMaterial(o));
  const an = asfN.clone(); an.needsUpdate = true; an.repeat.set(4, 4); track(an);
  const road = M({ map: T.asphalt(city, asf), normalMap: an, normalScale: new THREE.Vector2(.9, .9), roughness: city ? .42 : .82, vertexColors: true });
  // em pedaços para o recorte por câmera
  const seg = (f, k = 8) => { for (let i = 0; i < k; i++) f(Math.round(tk.N * i / k), Math.round(tk.N * (i + 1) / k)); };
  const roadC = (i, d) => { const v = .88 + fbm(i / 9, d / 9 + 4, 3) * .26; return [v, v, v]; };
  seg((a, b) => add(ribbon(tk, [-1, -.5, 0, .5, 1].map(u => [u * hw, 0]), { vs: hw * 2, from: a, to: b, color: roadC }), road));
  const sh = ribbon(tk, [[-hw - 14, -.9], [-hw - 10.5, -.05], [-hw - 5, -.05], [-hw, -.012]], { world: TS, color: (i, d) => city ? [1, 1, 1] : tint(tk.X[i], tk.Z[i], 0, 0) }), sh2 = ribbon(tk, [[hw, -.012], [hw + 5, -.05], [hw + 10.5, -.05], [hw + 14, -.9]], { world: TS, color: (i, d) => city ? [1, 1, 1] : tint(tk.X[i], tk.Z[i], 0, 0) });
  for (const g of [sh, sh2]) { const c = g.attributes.position.count, m = new Float32Array(c), p = g.attributes.position; for (let i = 0; i < c; i++) { const j = i % 4, edge = g === sh ? j === 3 : j === 0; m[i] = city ? 1 : edge ? .85 : beach ? .25 + .5 * noise(p.getX(i) / 12, p.getZ(i) / 12) : .25 * noise(p.getX(i) / 9, p.getZ(i) / 9); } g.setAttribute('mixB', new THREE.BufferAttribute(m, 1)); add(g, gm); }
  // zebras nas curvas
  const cm = M({ map: T.curb(), roughness: .6 }); let run = null;
  for (let i = 0; i <= tk.N; i++) { const on = i < tk.N && [-4, -2, 0, 2, 4].some(k => Math.abs(tk.K[(i + k + tk.N) % tk.N]) > .008); if (on && run === null) run = i; if (!on && run !== null) { for (const s of [-1, 1]) { const p = s > 0 ? [[hw - .1, .005], [hw + .25, .07], [hw + 1.1, .075], [hw + 1.35, -.03]] : [[-hw - 1.35, -.03], [-hw - 1.1, .075], [-hw - .25, .07], [-hw + .1, .005]]; add(ribbon(tk, p, { vs: 3, from: run, to: i }), cm); } run = null; } }
  // guarda-corpo / mureta
  const wd = tk.wall + 1.1;
  if (city) { const wm = M({ color: 0x8b8e96, roughness: .6 }), ne = [M({ color: 0x000000, emissive: 0x19c8ff, emissiveIntensity: 2.2 }), M({ color: 0x000000, emissive: 0xff2f8e, emissiveIntensity: 2.2 })]; [-1, 1].forEach((s, k) => seg((a, b) => { const p = [[wd - .1, 0], [wd, .8], [wd + .3, .8], [wd + .4, 0]].map(([d, y]) => [d * s, y]); if (s < 0) p.reverse(); add(ribbon(tk, p, { vs: 6, from: a, to: b }), wm, { cast: 1 }); const e = [[wd - .03, .6], [wd - .01, .7]].map(([d, y]) => [d * s, y]); if (s < 0) e.reverse(); add(ribbon(tk, e, { from: a, to: b }), ne[k]); }, 6)); }
  else { const rm = M({ color: 0xaeb4ba, metalness: .85, roughness: .38, side: THREE.DoubleSide }); const pg = []; for (const s of [-1, 1]) { seg((a, b) => { const p = [[wd, .42], [wd - .07, .5], [wd, .58], [wd - .07, .67], [wd, .76]].map(([d, y]) => [d * s, y]); if (s < 0) p.reverse(); add(ribbon(tk, p, { from: a, to: b }), rm, { cast: 1 }); }, 6); }
    const im = new THREE.InstancedMesh(track(new THREE.BoxGeometry(.1, .85, .12)), rm, Math.floor(tk.N / 1) * 2), o = new THREE.Object3D(); let c = 0; for (let i = 0; i < tk.N; i++) for (const s of [-1, 1]) { const h = tk.H[i], d = s * (wd + .1); o.position.set(tk.X[i] - Math.cos(h) * d, tk.Y[i] + .35, tk.Z[i] + Math.sin(h) * d); o.rotation.y = h; o.updateMatrix(); im.setMatrixAt(c++, o.matrix); } im.frustumCulled = false; im.receiveShadow = true; G.add(im); own.push(im); }
  const place = (o, s, d, y = 0, ry = 0) => { const p = tk.at(s); o.position.set(p.x - Math.cos(p.h) * d, p.y + y, p.z + Math.sin(p.h) * d); o.rotation.y = p.h + ry; return o; };
  // linha de largada, pórtico, arquibancada
  { const ck = M({ map: T.checker().clone(), roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }); own.push(ck.map); ck.map.repeat.set(1, 1); const l = add(new THREE.PlaneGeometry(hw * 2 - 1, 2.2).rotateX(-Math.PI / 2), ck); place(l, 0, 0, .012);
    const g = new THREE.Group(), st = M({ color: 0x2a2d33, metalness: .6, roughness: .4 }), px = wd + .9;
    for (const s of [-1, 1]) for (const z of [-.5, .5]) { add(new THREE.CylinderGeometry(.13, .13, 7.4, 8).translate(s * px, 3.7, z), st, { cast: 1, to: g }); for (let k = 0; k < 5; k++) if (z > 0) add(new THREE.BoxGeometry(.06, .06, 1.6).rotateX(k % 2 ? .75 : -.75).translate(s * px, 1 + k * 1.3, 0), st, { to: g }); }
    add(new THREE.BoxGeometry(px * 2 + .6, 1.7, 1.1).translate(0, 6.9, 0), st, { cast: 1, to: g });
    const bd = track(new THREE.MeshStandardMaterial({ map: T.board('LARGADA', '#d40f1f', '#ffffff'), roughness: .5, emissive: 0xffffff, emissiveMap: T.board('LARGADA', '#d40f1f', '#ffffff'), emissiveIntensity: city ? .9 : .15 })), fl = M({ map: T.checker(), roughness: .5, emissive: city ? 0x444444 : 0 });
    for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(7.2, 1.5).rotateY(s < 0 ? Math.PI : 0).translate(0, 6.9, s * .57), bd, { to: g }); for (const k of [-1, 1]) add(new THREE.PlaneGeometry(px - 3.6, 1.5).rotateY(s < 0 ? Math.PI : 0).translate(k * (px + 3.6) / 2, 6.9, s * .565), fl, { to: g }); }
    place(g, 1.5, 0); prop.add(g);
    const cr = M({ map: T.crowd(), roughness: .9, side: THREE.DoubleSide, emissive: city ? 0x333333 : 0 }), cn = M({ color: 0x9a9da3, roughness: .8 }), rf = M({ color: beach ? 0xf2f2ee : 0xb01c28, roughness: .5, side: THREE.DoubleSide });
    for (const s of [-1, 1]) for (const at of s < 0 ? [-42, -8, 26] : [-25, 12]) { const b = new THREE.Group(); const t = new THREE.PlaneGeometry(26, 9.5); t.rotateX(-Math.PI / 2 + .62); t.translate(0, 4, -3.6); const u = t.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 1.6); add(t, cr, { to: b }); add(new THREE.BoxGeometry(26.4, 1.3, .3).translate(0, .6, .4), cn, { cast: 1, to: b }); add(new THREE.BoxGeometry(26.4, 6.9, .3).translate(0, 3.2, -7.8), cn, { cast: 1, to: b }); add(new THREE.BoxGeometry(27, .15, 9).rotateX(-.1).translate(0, 9.6, -3.9), rf, { cast: 1, to: b }); for (const k of [-12.5, 0, 12.5]) add(new THREE.CylinderGeometry(.12, .12, 9.6, 6).translate(k, 4.8, -7.4), cn, { to: b }); place(b, at, s * (wd + 2.6), 0, s * Math.PI / 2); prop.add(b); } }
  // placas de patrocínio (marcas inventadas)
  { const ads = [['VRUUUM!', '#ffd21a', '#15161a'], ['TURBO KIDS', '#0e6fd6', '#ffffff'], ['PNEU BOLHA', '#15161a', '#ffffff'], ['SUCO RAIO', '#f26a1b', '#ffffff'], ['OFICINA 7', '#ffffff', '#c4141f']].map(a => track(new THREE.MeshStandardMaterial({ map: T.board(...a), roughness: .5, emissive: 0xffffff, emissiveMap: T.board(...a), emissiveIntensity: city ? .75 : .08 })));
    for (let s = 90, i = 0; s < tk.L - 70; s += 62, i++) { if (Math.abs(tk.at(s).k) > .006) continue; const sd = tk.at(s).k > 0 ? -1 : 1; const o = new THREE.Mesh(track(new THREE.PlaneGeometry(7, 1.5)), ads[i % 5]); place(o, s, sd * (wd + .45), 1.5, sd * Math.PI / 2 * 1); o.rotateY(0); o.castShadow = true; prop.add(o); }
    // setas amarelas nas curvas fechadas
    const ar = track(new THREE.MeshStandardMaterial({ map: T.board('>>>>', '#ffcf00', '#111111'), emissive: 0xffffff, emissiveMap: T.board('>>>>', '#ffcf00', '#111111'), emissiveIntensity: city ? .8 : .1 })), al = track(new THREE.MeshStandardMaterial({ map: T.board('<<<<', '#ffcf00', '#111111'), emissive: 0xffffff, emissiveMap: T.board('<<<<', '#ffcf00', '#111111'), emissiveIntensity: city ? .8 : .1 })), ag = track(new THREE.PlaneGeometry(4.4, 1.1));
    for (let i = 0, last = -99; i < tk.N; i++) if (Math.abs(tk.K[i]) > .0125 && i - last > 4) { last = i; const r = tk.K[i] > 0, sd = r ? -1 : 1, o = new THREE.Mesh(ag, r ? ar : al); place(o, i * tk.ds, sd * (wd + .35), 1.35, sd * Math.PI / 2 - sd * .35 * (r ? 1 : 1)); o.rotation.y += sd > 0 ? 0 : 0; prop.add(o); } }
  await step(.6);

  // ---------- instâncias agrupadas por região ----------
  const inst = (geos, mats, list, { cast = [1, 0], cell = 130 } = {}) => { const by = {}; for (const m of list) { const k = Math.floor(m.elements[12] / cell) + '_' + Math.floor(m.elements[14] / cell); (by[k] ||= []).push(m); } for (const L of Object.values(by)) geos.forEach((g, j) => { const im = new THREE.InstancedMesh(g, mats[j], L.length); L.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.castShadow = !!cast[j]; im.receiveShadow = j > 0; G.add(im); own.push(im); }); };
  const obj = new THREE.Object3D(), mat4 = (x, y, z, s = 1, ry = 0, sy = s) => { obj.position.set(x, y, z); obj.rotation.set(0, ry, 0); obj.scale.set(s, sy, s); obj.updateMatrix(); return obj.matrix.clone(); };
  let lampPos = [];
  if (!city) {
    const fm = t => track(new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .6 })), bk = M({ map: casca, roughness: .95 });
    const spread = (kind, count, near, far, ok) => { const [g, t, tx] = treeGeo(kind, kind.length); track(g); track(t); const L = []; for (let i = 0; L.length < count && i < count * 14; i++) { const s = R() * tk.L, side = R() < .5 ? -1 : 1, p = tk.at(s), d = side * (near + (far - near) * R() ** 1.7), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z); if (nr.d < near - 1 || (nr.d < hw + 24 && (s < 50 || s > tk.L - 65))) continue; const y = height(x, z, nr); if (!ok(x, z, y)) continue; L.push(mat4(x, y - .15, z, .8 + R() * .55, R() * 6.3)); } inst([g, t], [fm(tx), bk], L, { cast: [1, 1] }); };
    const den = [.45, .75, 1][q];
    if (beach) { spread('coqueiro', 260 * den, hw + 9.5, 75, (x, z, y) => y > .9); spread('folha', 150 * den, hw + 16, 95, (x, z, y) => tk.inside(x, z)); }
    else { spread('pinheiro', 620 * den, hw + 10, 190, () => true); spread('folha', 170 * den, hw + 10, 70, () => true); }
    // tufos de capim na beira da pista
    if (q > 0) { const a = card(1.3, .55).translate(0, .25, 0), g = mergeGeometries([a, a.clone().rotateY(1.05), a.clone().rotateY(2.1)]), nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); track(g); const L = []; for (let i = 0; i < (q > 1 ? 3600 : 1700); i++) { const s = R() * tk.L, d = (R() < .5 ? -1 : 1) * (hw + 2.4 + R() ** 1.4 * 15), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z); if (nr.d < hw + 2) continue; L.push(mat4(x, (nr.d < hw + 11 ? nr.y - .07 : height(x, z, nr)) - .03, z, .6 + R() * .8, R() * 6.3)); } inst([g], [fm(T.blades())], L, { cast: [0], cell: 70 }); }
    // pedras
    { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + fbm(x * 1.7 + 5, z * 1.7 + y * 2.3 + 5, 3) * .6; p.setXYZ(i, x * k * 1.2, y * k * .8, z * k); } g.computeVertexNormals(); track(g); const L = []; for (let i = 0; i < 70; i++) { const s = R() * tk.L, d = (R() < .5 ? -1 : 1) * (hw + 10 + R() * 60), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, nr = tk.near(x, z); if (nr.d < hw + 9 || s < 50 || s > tk.L - 65) continue; L.push(mat4(x, height(x, z, nr), z, .5 + R() * 1.7, R() * 6.3)); } inst([g], [M({ color: beach ? 0x9a8f80 : 0x77706a, roughness: .95, map: B })], L); }
  } else {
    // prédios
    const by = [[], [], [], []], U = 26, boxB = (w, h, d, x, z, ry, k) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), u = g.attributes.uv, nn = g.attributes.normal; const o = Math.floor(R() * 8) / 8; for (let i = 0; i < u.count; i++) { if (Math.abs(nn.getY(i)) > .5) u.setXY(i, .002, .002); else u.setXY(i, u.getX(i) * Math.round((Math.abs(nn.getX(i)) > .5 ? d : w) / U * 8) / 8 + o, u.getY(i) * Math.round(h / 38 * 12) / 12 + o); } g.rotateY(ry); g.translate(x, h / 2 - .2, z); by[k].push(g); };
    const taken = []; const free = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
    for (const [row, gap] of [[0, 24], [1, 30], [2, 40]]) for (const s0 of [-1, 1]) for (let s = 0; s < tk.L; s += gap / 2) { const w = 16 + R() * 9, dp = 15 + R() * 8, d = s0 * (wd + 6 + dp / 2 + row * 34), p = tk.at(s), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d, r = Math.hypot(w, dp) / 2; if ((s < 55 || s > tk.L - 75) && row === 0) continue; if (tk.near(x, z).d < wd + 3 + r || !free(x, z, r * .82)) continue; taken.push([x, z, r * .82]); const h = (row ? 26 : 13) + R() ** 2.2 * (row ? 95 : 32), k = R() * 4 | 0; boxB(w, h, dp, x, z, p.h, k); if (R() > .5) boxB(w * .6, h * .25, dp * .6, x, z, p.h, k), by[k].at(-1).translate(0, h, 0); }
    by.forEach((L, k) => { if (!L.length) return; const [a, e] = T.facade(k); add(mergeGeometries(L), M({ map: a, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: .8, roughness: .3, metalness: .25 })); L.forEach(g => g.dispose()); });
    // letreiros
    const neon = [['PIZZA', '#1a0508', '#ff4a3a'], ['HOTEL', '#04101c', '#35c8ff'], ['GAMES', '#14041c', '#ff4fd0'], ['CINEMA', '#1a1004', '#ffc63a'], ['SORVETE', '#04140f', '#4dffb8']].map(a => track(new THREE.MeshBasicMaterial({ map: T.board(...a) })));
    for (let s = 70, i = 0; s < tk.L - 60; s += 47, i++) { const o = new THREE.Mesh(track(new THREE.PlaneGeometry(9, 2.3)), neon[i % 5]), sd = i % 2 ? 1 : -1; place(o, s, sd * (wd + 5.6), 7.5 + (i % 3) * 2, sd * Math.PI / 2); if (tk.near(o.position.x, o.position.z).d > wd + 3) prop.add(o); }
    // postes
    const pole = mergeGeometries([noIdx(new THREE.CylinderGeometry(.08, .13, 8.4, 7).translate(0, 4.2, 0)), noIdx(new THREE.CylinderGeometry(.06, .06, 3.4, 6).rotateZ(Math.PI / 2 - .1).translate(1.6, 8.45, 0))]), head = new THREE.BoxGeometry(.9, .1, .32).translate(3.3, 8.5, 0); track(pole); track(head); const L = [];
    const pool = track(new THREE.PlaneGeometry(26, 30).rotateX(-Math.PI / 2)), PL = [];
    for (let s = 6, i = 0; s < tk.L - 10; s += 27, i++) { const sd = i % 2 ? 1 : -1, p = tk.at(s), d = sd * (wd + .9), x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d; L.push(mat4(x, p.y, z, 1, p.h + (sd > 0 ? 0 : Math.PI))); const d2 = sd * (wd - 6.5); PL.push(mat4(p.x - Math.cos(p.h) * d2, p.y + .03, p.z + Math.sin(p.h) * d2, 1, p.h)); lampPos.push(new THREE.Vector3(p.x - Math.cos(p.h) * (d - sd * 3.3), p.y + 8.4, p.z + Math.sin(p.h) * (d - sd * 3.3))); }
    const warm = new THREE.Color(1, .72, .42); inst([pole, head], [M({ color: 0x3b3f46, metalness: .7, roughness: .4 }), M({ color: 0, emissive: 0xffc98a, emissiveIntensity: 5 })], L, { cast: [0, 0] });
    inst([pool], [track(new THREE.MeshBasicMaterial({ map: T.glow(), color: warm.clone().multiplyScalar(.62), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))], PL, { cast: [0] });
    const pg = track(new THREE.BufferGeometry().setFromPoints(lampPos)); G.add(new THREE.Points(pg, track(new THREE.PointsMaterial({ map: T.glow(), color: warm, size: 6.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .8 }))));
  }
  await step(.8);
  // montanhas / horizonte ao longe
  if (!city) { const A = 140, rows = 9, pos = [], idx = [], cl = [], Ri = beach ? 1150 : 640, Ro = beach ? 1700 : 1500, amp = beach ? 130 : 185; for (let j = 0; j <= rows; j++) for (let i = 0; i <= A; i++) { const a = i / A * 6.2832, r = lerp(Ri, Ro, j / rows), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, t = j / rows, rg = 1 - Math.abs(fbm(Math.cos(a) * 3.2 + 9, Math.sin(a) * 3.2 + t * 1.6 + 9, 5) * 2 - 1), m = beach ? ss(.45, .6, noise(Math.cos(a) * 1.7 + 7, Math.sin(a) * 1.7 + 3)) : 1, y = (beach ? -4 : 20) + Math.sin(Math.min(1, t * 1.25) * Math.PI * .5) * amp * (.25 + rg * .85) * m; pos.push(x, y, z); const s = ss(.5, 1, rg) * t; beach ? cl.push(.13 + s * .1, .22 + s * .05, .12) : cl.push(.12 + s * .16, .15 + s * .07, .075 + s * .05); if (i < A && j < rows) { const p = j * (A + 1) + i; idx.push(p, p + 1, p + A + 1, p + 1, p + A + 2, p + A + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, M({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { recv: 0 }); }
  let wn = null;
  if (beach) { wn = (await T.load(new URL('../tex/water.jpg', import.meta.url).href, { srgb: false })).clone(); wn.needsUpdate = true; wn.repeat.set(150, 150); own.push(wn); const sea = add(new THREE.PlaneGeometry(4200, 4200, 1, 1).rotateX(-Math.PI / 2), M({ color: 0x0a5a70, roughness: .12, metalness: .1, normalMap: wn, normalScale: new THREE.Vector2(.55, .55), transparent: true, opacity: .93 })); sea.position.set(cx, 0, cz); }
  let spot = null; if (city) G.add(new THREE.HemisphereLight(0x8fa4e8, 0x4a3a44, .9));
  if (city && q > 0) { spot = new THREE.SpotLight(0xf3f6ff, 260, 60, .5, .7, 1.6); G.add(spot, spot.target); }
  await step(.95);
  prop.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  const snap = new THREE.Vector3();
  return { scene: G, track: tk, theme: th, sun, spot, night: !!th.night,
    update(t, f, s = 1) { // luz acompanha o jogador
      const g = sb * 2 / sun.shadow.mapSize.x * 4; snap.set(Math.round(f.x / g) * g, f.y, Math.round(f.z / g) * g); sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(sd, 130); if (wn) wn.offset.set(t * .006, t * .009); },
    setExposure(r) { r.toneMappingExposure = th.exp; },
    dispose() { own.forEach(o => o.dispose?.()); sky.rt.dispose(); sky.env.dispose(); sun.shadow.map?.dispose(); } };
}
