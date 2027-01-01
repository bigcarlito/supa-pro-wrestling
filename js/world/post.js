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
    this.lod = 0; this.mix = { value: 0 };
    this.mb = mat({ t: { value: null } }, SAFE + 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = ok(texture2D(t, vUv).rgb); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.02, 1.7, l), 1.0); }');
    this.ml = mat({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.0); }');
    this.mf = mat({ t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, res: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2(480, 270) }, mode: { value: 0 }, time: { value: 0 }, punch: { value: 0 }, sat: { value: 1.12 }, fade: { value: 0 }, slow: { value: 0 }, ao: { value: null }, aoK: this.mix }, SAFE + `
      uniform sampler2D t, b0, b1, b2, ao; uniform float aoK; uniform vec2 res, px; uniform float mode, time, punch, sat, fade, slow; varying vec2 vUv;
      vec3 s(vec2 u){ vec3 c = texture2D(t, u).rgb; if (punch > .001) { vec2 d = (u - .5) * punch * .035; c.r = texture2D(t, u + d).r; c.b = texture2D(t, u - d).b; } return ok(c); }
      vec3 enc(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); }
      void main(){ vec2 u = vUv; if (mode > 1.5) { vec2 p = u * 2.0 - 1.0; p *= 1.0 + .045 * vec2(p.y * p.y, p.x * p.x); u = p * .5 + .5; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) { gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; } }
        vec2 q = u; if (mode > .5) q = (floor(u * px) + .5) / px;
        vec3 c = s(q); if (aoK > 0.0) { float k = 1.0 - (1.0 - texture2D(ao, q).r) * aoK * (1.0 - smoothstep(.9, 1.6, max(c.r, max(c.g, c.b)))); c *= mix(vec3(.20, .13, .34), vec3(1.0), k); }
        c += (texture2D(b0, u).rgb * .5 + texture2D(b1, u).rgb * .4 + texture2D(b2, u).rgb * .35);
        c = c / (1.0 + max(max(c.r, max(c.g, c.b)) - 1.0, 0.0) * .6);
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat); c = enc(c); c = mix(c, c * c * (3.0 - 2.0 * c), .28);
        if (mode > .5) { float d = mod(floor(u.x * px.x) + floor(u.y * px.y), 2.0) * .5 - .25; c = floor(c * 22.0 + .5 + d) / 22.0; }
        if (mode > 1.5) { float y = u.y * px.y * 6.28318; c *= .80 + .26 * sin(y); float m = mod(gl_FragCoord.x, 3.0); c *= vec3(m < 1.0 ? 1.12 : .95, m >= 1.0 && m < 2.0 ? 1.12 : .95, m >= 2.0 ? 1.12 : .95); c *= 1.12; }
        vec2 v = vUv - .5; c *= 1.0 - dot(v, v) * .52; if (slow > 0.0) c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.05, .98, .92), slow * .22);
        gl_FragColor = vec4(c * (1.0 - fade), 1.0); }`);
  }
  /** Contact shading needs the depth of the picture, which costs memory, so it is only kept when it is used. */
  detail(n) {
    this.lod = n; this.mix.value = 0; if (!n) { this.a?.forEach((x) => x.dispose()); this.a = null; return; }
    if (!this.main.depthTexture) { const { width: w, height: h } = this.main; this.main.dispose(); this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); }
    if (!this.mo) {
      const Z = 'uniform sampler2D d; uniform vec4 pj; float zof(vec2 u){ float z = texture2D(d, u).r * 2.0 - 1.0; return pj.w / (z + pj.z); } uniform vec2 px; vec3 at(ivec2 i){ i = clamp(i, ivec2(0), textureSize(d, 0) - 1); float z = pj.w / (texelFetch(d, i, 0).r * 2.0 - 1.0 + pj.z); return vec3(((vec2(i) + .5) * px * 2.0 - 1.0) * pj.xy * z, -z); }\n', u = this.ou = { d: { value: null }, pj: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, num: { value: 10 }, step1: { value: 2 }, t: { value: null }, dir: { value: new THREE.Vector2() } };
      // How enclosed is each point? Look around it in a spiral and count what stands in front of its surface.
      this.mo = mat(u, Z + `uniform float num, step1; varying vec2 vUv;
        void main(){ ivec2 o = ivec2(gl_FragCoord.xy) * int(step1); vec3 p = at(o); float z = -p.z; if (z > 20.0) { gl_FragColor = vec4(1.0); return; }
          vec3 l = p - at(o - ivec2(1, 0)), r = at(o + ivec2(1, 0)) - p, b = p - at(o - ivec2(0, 1)), t = at(o + ivec2(0, 1)) - p; ivec2 top = textureSize(d, 0) - 1; vec3 n = normalize(cross(o.x > 0 && (o.x >= top.x || abs(l.z) < abs(r.z)) ? l : r, o.y > 0 && (o.y >= top.y || abs(b.z) < abs(t.z)) ? b : t));
          const float R = .42; float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sum = 0.0; vec2 s = R / (z * pj.xy) * .5; s = min(s, vec2(.16));
          for (float i = 0.0; i < 20.0; i++) { if (i >= num) break; float q = (i + a) / num, g = (i + a) * 2.39996 + a * 6.2832; ivec2 k = o + ivec2(round(vec2(cos(g), sin(g)) * s * (q * .97 + .03) / px)); if (k != clamp(k, ivec2(0), top)) continue; vec3 v = at(k) - p; float L = length(v) + 1e-4; sum += max(0.0, dot(v, n) / L - .12 - z * .004) * smoothstep(R * 1.5, R * .4, L); }
          float k = clamp(1.0 - sum / num * 4.2, 0.0, 1.0); gl_FragColor = vec4(mix(k, 1.0, smoothstep(11.0, 19.0, z)), 0.0, 0.0, 1.0); }`);
      // Smooth out the grain without bleeding across edges.
      this.mq = mat(u, Z + `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; void main(){ float z = zof(vUv), s = 0.0, w = 0.0; for (float i = -3.0; i <= 3.0; i++) { vec2 q = vUv + dir * i; float k = exp(-i * i * .14) * max(0.0, 1.0 - abs(zof(q) - z) / (.10 + z * .012)) + 1e-4; s += texture2D(t, q).r * k; w += k; } gl_FragColor = vec4(s / w, 0.0, 0.0, 1.0); }`);
    }
    this.a ||= [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })); this.size(this.main.width, this.main.height);
  }
  contact(cam) {
    const u = this.ou, [a, b] = this.a, e = cam.projectionMatrix.elements; u.d.value = this.main.depthTexture; u.pj.value.set(1 / e[0], 1 / e[5], e[10], e[14]); u.px.value.set(1 / this.main.width, 1 / this.main.height); u.num.value = this.lod > 1 ? 18 : 10; u.step1.value = this.lod > 1 ? 1 : 2;
    u.t.value = null; this.pass(this.mo, a); u.t.value = a.texture; u.dir.value.set(1 / a.width, 0); this.pass(this.mq, b); u.t.value = b.texture; u.dir.value.set(0, 1 / a.height); this.pass(this.mq, a); this.mf.uniforms.ao.value = a.texture; this.mix.value = .85;
  }
  size(w, h) { this.main.setSize(w, h); const k = this.lod > 1 ? 1 : 2; this.a?.forEach((x) => x.setSize(Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)))); this.b.forEach((p, i) => p.forEach((x) => x.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))); this.mf.uniforms.res.value.set(w, h); const ph = 288; this.mf.uniforms.px.value.set(Math.round(ph * w / h), ph); }
  pass(m, to) { quad.material = m; this.r.setRenderTarget(to); this.r.render(sc, cam); }
  render(scene, camera, dt) {
    const r = this.r, u = this.mf.uniforms; r.setRenderTarget(this.main); r.render(scene, camera); if (this.lod && this.a) this.contact(camera);
    if (this.bloom) { let src = this.main.texture; this.mb.uniforms.t.value = src; this.pass(this.mb, this.b[0][0]); for (let i = 0; i < 3; i++) { const [a, b] = this.b[i]; if (i) { this.ml.uniforms.t.value = this.b[i - 1][0].texture; this.ml.uniforms.d.value.set(0, 0); this.pass(this.ml, a); } for (let k = 0; k < 2; k++) { this.ml.uniforms.t.value = a.texture; this.ml.uniforms.d.value.set(1 / a.width, 0); this.pass(this.ml, b); this.ml.uniforms.t.value = b.texture; this.ml.uniforms.d.value.set(0, 1 / a.height); this.pass(this.ml, a); } } }
    u.t.value = this.main.texture; u.b0.value = this.b[0][0].texture; u.b1.value = this.b[1][0].texture; u.b2.value = this.b[2][0].texture; u.mode.value = this.style === 'crt' ? 2 : this.style === 'pixel' ? 1 : 0; u.time.value += dt; this.pass(this.mf, null);
  }
}
