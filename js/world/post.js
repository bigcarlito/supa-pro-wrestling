// Final image: bloom, contrast grade, and optional arcade pixel / CRT treatment.
import * as THREE from 'three';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(); sc.add(quad);
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// One NaN or infinite pixel would be smeared across the picture by the bloom blur. The test is on the bits because drivers may optimise isnan() away.
const SAFE = 'float ok(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u ? 0.0 : clamp(x, 0.0, 64.0); } vec3 ok(vec3 c){ return vec3(ok(c.r), ok(c.g), ok(c.b)); }\n';
const mat = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false });
export class Post {
  constructor(r) {
    this.r = r; this.style = 'hd'; this.bloom = true;
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.b = [0, 1, 2].map(() => [new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o)]);
    this.mb = mat({ t: { value: null } }, SAFE + 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = ok(texture2D(t, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.02, 1.7, l), 1.0); }');
    this.ml = mat({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.0); }');
    this.mf = mat({ t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, res: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2(480, 270) }, mode: { value: 0 }, time: { value: 0 }, punch: { value: 0 }, sat: { value: 1.12 }, fade: { value: 0 }, slow: { value: 0 } }, SAFE + `
      uniform sampler2D t, b0, b1, b2; uniform vec2 res, px; uniform float mode, time, punch, sat, fade, slow; varying vec2 vUv;
      vec3 s(vec2 u){ vec3 c = texture2D(t, u).rgb; if (punch > .001) { vec2 d = (u - .5) * punch * .035; c.r = texture2D(t, u + d).r; c.b = texture2D(t, u - d).b; } return ok(c); }
      vec3 enc(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); }
      void main(){ vec2 u = vUv; if (mode > 1.5) { vec2 p = u * 2.0 - 1.0; p *= 1.0 + .045 * vec2(p.y * p.y, p.x * p.x); u = p * .5 + .5; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) { gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; } }
        vec2 q = u; if (mode > .5) q = (floor(u * px) + .5) / px;
        vec3 c = s(q); c += (texture2D(b0, u).rgb * .5 + texture2D(b1, u).rgb * .4 + texture2D(b2, u).rgb * .35);
        c = c / (1.0 + max(max(c.r, max(c.g, c.b)) - 1.0, 0.0) * .6);
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat); c = enc(c); c = mix(c, c * c * (3.0 - 2.0 * c), .28);
        if (mode > .5) { float d = mod(floor(u.x * px.x) + floor(u.y * px.y), 2.0) * .5 - .25; c = floor(c * 22.0 + .5 + d) / 22.0; }
        if (mode > 1.5) { float y = u.y * px.y * 6.28318; c *= .80 + .26 * sin(y); float m = mod(gl_FragCoord.x, 3.0); c *= vec3(m < 1.0 ? 1.12 : .95, m >= 1.0 && m < 2.0 ? 1.12 : .95, m >= 2.0 ? 1.12 : .95); c *= 1.12; }
        vec2 v = vUv - .5; c *= 1.0 - dot(v, v) * .52; if (slow > 0.0) c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.05, .98, .92), slow * .22);
        gl_FragColor = vec4(c * (1.0 - fade), 1.0); }`);
  }
  size(w, h) { this.main.setSize(w, h); this.b.forEach((p, i) => p.forEach((x) => x.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))); this.mf.uniforms.res.value.set(w, h); const ph = 288; this.mf.uniforms.px.value.set(Math.round(ph * w / h), ph); }
  pass(m, to) { quad.material = m; this.r.setRenderTarget(to); this.r.render(sc, cam); }
  render(scene, camera, dt) {
    const r = this.r, u = this.mf.uniforms; r.setRenderTarget(this.main); r.render(scene, camera);
    if (this.bloom) { let src = this.main.texture; this.mb.uniforms.t.value = src; this.pass(this.mb, this.b[0][0]); for (let i = 0; i < 3; i++) { const [a, b] = this.b[i]; if (i) { this.ml.uniforms.t.value = this.b[i - 1][0].texture; this.ml.uniforms.d.value.set(0, 0); this.pass(this.ml, a); } for (let k = 0; k < 2; k++) { this.ml.uniforms.t.value = a.texture; this.ml.uniforms.d.value.set(1 / a.width, 0); this.pass(this.ml, b); this.ml.uniforms.t.value = b.texture; this.ml.uniforms.d.value.set(0, 1 / a.height); this.pass(this.ml, a); } } }
    u.t.value = this.main.texture; u.b0.value = this.b[0][0].texture; u.b1.value = this.b[1][0].texture; u.b2.value = this.b[2][0].texture; u.mode.value = this.style === 'crt' ? 2 : this.style === 'pixel' ? 1 : 0; u.time.value += dt; this.pass(this.mf, null);
  }
}
