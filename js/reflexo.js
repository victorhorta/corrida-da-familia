// Reflexos do cenário na lataria: fotos em 360° tiradas ao longo da pista durante o carregamento.
// Cada carro mistura as duas sondas mais próximas, então prédios, mar e asfalto passam pela pintura.
import * as THREE from 'three';
let S = null, ligado = true;
const CH = () => THREE.ShaderChunk.envmap_physical_pars_fragment.replace('#ifdef USE_ENVMAP', '#ifdef USE_ENVMAP\nuniform sampler2D env2; uniform float envU;')
  .replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );', 'vec4 envMapColor = mix( textureCubeUV( envMap, worldNormal, 1.0 ), textureCubeUV( env2, worldNormal, 1.0 ), envU );')
  .replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', 'vec4 envMapColor = mix( textureCubeUV( envMap, reflectVec, roughness ), textureCubeUV( env2, reflectVec, roughness ), envU );');

export function fotografa(r, W, q) {
  solta(); if (!q) return; const tk = W.track, n = q > 1 ? 16 : 10, lado = q > 1 ? 256 : 128, rt = new THREE.WebGLCubeRenderTarget(lado, { type: THREE.HalfFloatType, generateMipmaps: false }), cam = new THREE.CubeCamera(.25, 900, rt), pm = new THREE.PMREMGenerator(r), P = {}, L = [], sh = r.shadowMap, au = sh.autoUpdate, f = new THREE.Vector3();
  W.scene.add(cam); sh.autoUpdate = false; for (let i = 0; i < n; i++) { const p = tk.at(i / n * tk.L, P); f.set(p.x, p.y, p.z); cam.position.set(p.x, p.y + 1, p.z); W.update(0, f); sh.needsUpdate = true; cam.update(r, W.scene); L.push(pm.fromCubemap(rt.texture)); }
  sh.autoUpdate = au; W.scene.remove(cam); pm.dispose(); rt.dispose(); S = { L, n, len: tk.L, int: W.night ? 1.35 : Math.max(.85, W.theme.env) };
}
export function solta() { S?.L.forEach(t => t.dispose()); S = null; }
export const estudio = v => { ligado = !v; }; // no palco fechado vale a luz do estúdio
// prepara o material; gancho = ajustes extras no shader
export function liga(m, gancho, nome = '') {
  const u = m.userData.env ||= { env2: { value: null }, envU: { value: 0 } }, on = !!S && ligado; if (!!m.envMap !== on) m.needsUpdate = true;
  if (on) { m.envMap = u.env2.value = S.L[0].texture; m.envMapIntensity = S.int; } else m.envMap = null;
  m.onBeforeCompile = s => { gancho?.(s); if (!m.envMap) return; Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', CH()); }; m.customProgramCacheKey = () => nome + (m.envMap ? 'sonda' : ''); return m;
}
export function reflete(m, s) { // s = posição na pista
  if (!S || !m.envMap) return; const t = ((s / S.len * S.n) % S.n + S.n) % S.n, i = Math.floor(t), u = m.userData.env; m.envMap = S.L[i].texture; u.env2.value = S.L[(i + 1) % S.n].texture; const k = Math.min(1, Math.max(0, (t - i - .2) / .6)); u.envU.value = k * k * (3 - 2 * k);
}
// pintura metálica: grãozinhos de alumínio sob o verniz
export const metalica = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (h33(floor(vO * 420.)) - .5) * .075 * clamp(1.4 - length(vViewPosition) * .13, 0., 1.));');
};
