// Acabamento da imagem na qualidade alta: luzes fortes espalham brilho (neon, fogo, faróis, sol no metal)
import * as THREE from 'three';
const V = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', N = 5;
export class Brilho {
  constructor(r) {
    this.r = r; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.L = Array.from({ length: N }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    const M = (f, u, o) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o }), t = () => ({ value: null });
    this.desce = M(`varying vec2 u; uniform sampler2D t; uniform vec2 p; uniform float lim; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; vec3 a = min(texture2D(t, u + o * p).rgb, vec3(12.)); float l = max(a.r, max(a.g, a.b)); c += a * (lim > 0. ? smoothstep(lim, lim * 2.2, l) / (1. + l * .12) : 1.); } gl_FragColor = vec4(c * .25, 1.); }`, { t: t(), p: { value: new THREE.Vector2() }, lim: { value: 0 } });
    this.sobe = M(`varying vec2 u; uniform sampler2D t; uniform vec2 p; void main() { vec3 c = texture2D(t, u).rgb * 4.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) if (i != 0 || j != 0) c += texture2D(t, u + vec2(i, j) * p).rgb * (i == 0 || j == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16., 1.); }`, { t: t(), p: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fim = M(`varying vec2 u; uniform sampler2D t, b; uniform float k; void main() { vec3 c = texture2D(t, u).rgb + texture2D(b, u).rgb * k; vec2 q = u - .5; c *= 1. - dot(q, q) * .3; gl_FragColor = vec4(c, 1.); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace('; #include', ';\n#include'), { t: t(), b: t(), k: { value: .1 } }, { toneMapped: true });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fim); this.q.frustumCulled = false; this.cena = new THREE.Scene(); this.cena.add(this.q); this.cam = new THREE.Camera(); this.v = new THREE.Vector2();
  }
  passa(m, alvo, limpa = true) { const r = this.r, a = r.autoClear; this.q.material = m; r.autoClear = limpa; r.setRenderTarget(alvo); r.render(this.cena, this.cam); r.autoClear = a; }
  render(cena, cam, forca) {
    const r = this.r, v = r.getDrawingBufferSize(this.v); if (this.rt.width !== v.x || this.rt.height !== v.y) { this.rt.setSize(v.x, v.y); this.L.forEach((l, i) => l.setSize(Math.max(2, v.x >> i + 1), Math.max(2, v.y >> i + 1))); }
    r.setRenderTarget(this.rt); r.render(cena, cam); let de = this.rt; const D = this.desce.uniforms, U = this.sobe.uniforms;
    this.L.forEach((l, i) => { D.t.value = de.texture; D.p.value.set(.5 / de.width, .5 / de.height); D.lim.value = i ? 0 : 1.1; this.passa(this.desce, l); de = l; });
    for (let i = N - 1; i > 0; i--) { U.t.value = this.L[i].texture; U.p.value.set(1 / this.L[i].width, 1 / this.L[i].height); this.passa(this.sobe, this.L[i - 1], false); }
    const F = this.fim.uniforms; F.t.value = this.rt.texture; F.b.value = this.L[0].texture; F.k.value = forca; this.passa(this.fim, null);
  }
  dispose() { this.rt.dispose(); this.L.forEach(l => l.dispose()); for (const m of [this.desce, this.sobe, this.fim]) m.dispose(); this.q.geometry.dispose(); }
}
