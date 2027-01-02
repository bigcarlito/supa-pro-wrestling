// Arcade cel shading: banded light, hue-shifted shadows, sweat highlight, rim.
import * as THREE from 'three';
import { env, MIRROR } from '../world/surface.js';

export const shared = { uRimBoost: { value: 1 } };

const FRAG_HEAD = /* glsl */`
#include <common>
varying vec3 vRest; varying vec3 vRestN; varying float vAo;
uniform vec3 uShade; uniform vec3 uRimCol; uniform float uRim; uniform float uSpec;
uniform vec3 uGlow; uniform float uGlowAmt; uniform float uFlash; uniform float uTime;
#ifdef TOON_PROJ
uniform sampler2D uTex; uniform vec4 uBounds; uniform vec4 uFront; uniform vec4 uBack;
#endif
uniform vec4 uShine; uniform float uSweat;
${MIRROR}uniform float uCut; uniform float uSoft; // 0: hard comic bands. Detailed models need softer ones, or every dent in the skin becomes a blotch.
float bandStep(float e, float x, float k){ float w = max(fwidth(x)*0.9, 0.012 + uSoft * k); return smoothstep(e-w, e+w, x); }
`;

const FRAG_COLOR = /* glsl */`
#include <color_fragment>
#ifdef TOON_PROJ
{
  vec2 p = clamp((vRest.xy - uBounds.xy) / uBounds.zw, 0.004, 0.996);
  vec4 f = texture2D(uTex, uFront.xy + p * uFront.zw);
  vec4 b = texture2D(uTex, uBack.xy + p * uBack.zw);
  diffuseColor.rgb *= mix(b, f, smoothstep(-0.10, 0.10, vRestN.z / max(length(vRestN), 1e-4))).rgb;
}
#endif
`;

// Muscles on skin: red and green hold the slope, blue the depth of the groove. uCut sets how strongly they show.
const FRAG_CUT = /* glsl */`
{
  vec3 k = texture2D(normalMap, vNormalMapUv).xyz; normal = normalize(tbn * vec3((k.xy - .50196) * 2.0 * 1.5 * uCut, 1.0));
  float g = k.z * min(uCut, 1.2); diffuseColor.rgb *= 1.0 - g * vec3(.34, .46, .48);
}
`;

const FRAG_OUT = /* glsl */`
{
  vec3 base = max(diffuseColor.rgb, vec3(0.003));
  vec3 irr = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / base;
  float L = dot(irr, vec3(0.34, 0.46, 0.20));
  vec3 lc = mix(vec3(1.0), clamp(irr / max(L, 0.02), 0.0, 1.8), 0.55);
  float a = mix(1.0, vAo, 0.85);
  float s = L * a;
  float ramp = 0.30 * bandStep(0.20, s, .8) + 0.34 * bandStep(0.42, s, 1.0) + 0.26 * bandStep(0.66, s, 1.2) + 0.10 * bandStep(1.02, s, 1.6);
  ramp = mix(ramp, clamp(s, 0.0, 1.0), 0.22);
  vec3 dark = base * uShade;
  vec3 col = mix(dark, base * 1.12, ramp) * lc * mix(0.55, 1.0, clamp(L * 1.5, 0.0, 1.0));
  vec3 V = normalize(vViewPosition);
  float ndv = clamp(dot(normal, V), 0.0, 1.0);
  vec3 H = normalize(V + normalize(vec3(-0.35, 0.95, 0.35)));
  float sp = pow(max(dot(normal, H), 0.0), 34.0);
  col += uSpec * bandStep(0.55, sp, 3.0) * a * vec3(1.0, 0.94, 0.84) * clamp(L, 0.0, 1.0);
  float rim = bandStep(0.62 + uSoft * .9, (1.0 - ndv) * (0.6 + 0.4 * normal.y + 0.25 * abs(normal.x)), 1.9);
  col += rim * uRim * uRimCol * (0.35 + base) * clamp(L * 1.4, 0.15, 1.0);
  if (uShine.x + uShine.y > 0.0) { // polished things: part paint, part picture of the arena
    vec3 rf = mirror(normal, vViewPosition, uShine.z); float q = pow(1.0 - ndv, 3.0);
    col = mix(col, col * .42, uShine.w) + rf * mix(vec3(1.0), base * 1.7, uShine.w) * (uShine.x + uShine.y * q) * a;
  }
  if (uSweat > 0.0) { // skin only: warm colours that are neither grey nor neon
    vec3 k = diffuseColor.rgb; float hi = max(k.r, max(k.g, k.b)), lo = min(k.r, min(k.g, k.b)), st = (hi - lo) / max(hi, .02), sk = step(k.g, k.r) * step(k.b, k.g * 1.02) * smoothstep(.15, .35, st) * (1.0 - smoothstep(.86, .96, st)) * smoothstep(.04, .14, hi);
    if (sk > 0.0) { vec3 rf = mirror(normal, vViewPosition, 2.6); float q = pow(1.0 - ndv, 2.5); col += rf * rf * sk * uSweat * (.20 + .85 * q) * a * clamp(L, .15, 1.0); col *= 1.0 - .07 * uSweat * sk; }
  }
  float gl = pow(1.0 - ndv, 1.6);
  col += uGlow * uGlowAmt * (gl * 1.5 + 0.06);
  col = mix(col, vec3(1.6), uFlash);
  outgoingLight = col + totalEmissiveRadiance;
}
#include <opaque_fragment>
`;

export function toon(opts = {}) {
  const { color = 0xffffff, proj = null, spec = 0, rim = 0.55, shade = [0.34, 0.24, 0.40], rimCol = [0.75, 0.88, 1.0], ao = true, rest = false, map = null, normalMap = null, side = THREE.FrontSide, emissive = 0, transparent = false, shine = null, soft = 0, cut = false } = opts;
  const m = new THREE.MeshLambertMaterial({ color, map, normalMap, side, emissive, transparent });
  const u = m.userData.u = {
    uShade: { value: new THREE.Vector3(...shade) }, uRimCol: { value: new THREE.Vector3(...rimCol) }, uRim: { value: rim }, uSpec: { value: spec },
    uGlow: { value: new THREE.Color(1, 0.6, 0.1) }, uGlowAmt: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uSweat: { value: 0 }, uSoft: { value: soft }, uCut: { value: 1 }, uShine: { value: new THREE.Vector4(...(shine || [0, 0, 0, 0])) },
  };
  if (proj) {
    u.uTex = { value: proj.tex }; u.uBounds = { value: new THREE.Vector4(...proj.bounds) };
    u.uFront = { value: new THREE.Vector4(...proj.front) }; u.uBack = { value: new THREE.Vector4(...proj.back) };
  }
  m.defines = { TOON: 1, ...(proj ? { TOON_PROJ: 1 } : {}), ...(ao ? { TOON_AO: 1 } : {}), ...(rest ? { TOON_REST: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, env);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying float vAo;\n#ifdef TOON_AO\nattribute float ao;\n#endif\n#ifdef TOON_REST\nattribute vec3 rest;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\n#ifdef TOON_REST\nvRest = rest;\n#else\nvRest = position;\n#endif\nvRestN = normal;\n#ifdef TOON_AO\nvAo = ao;\n#else\nvAo = 1.0;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <color_fragment>', FRAG_COLOR).replace('#include <opaque_fragment>', FRAG_OUT); if (cut) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', FRAG_CUT);
  };
  m.customProgramCacheKey = () => 'toon' + (proj ? 'P' : '') + (ao ? 'A' : '') + (rest ? 'R' : '') + (cut ? 'C' : '');
  return m;
}

/** Back-face hull that gives every silhouette its inked arcade edge. */
export function inkMaterial(color = 0x0a0610, width = 1) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.userData.w = { value: width };
  m.onBeforeCompile = (s) => {
    s.uniforms.uInk = m.userData.w;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uInk;')
      .replace('#include <project_vertex>', `
        vec4 mv0 = vec4(transformed, 1.0);
        mv0 = modelViewMatrix * mv0;
        vec3 nrm = normal;
        #ifdef USE_SKINNING
          nrm = vec4(skinMatrix * vec4(nrm, 0.0)).xyz;
        #endif
        vec3 vn = normalMatrix * nrm; vn /= max(length(vn), 1e-5);
        float w = clamp(-mv0.z, 0.6, 30.0) * 0.0017 * uInk;
        mv0.xyz += vn * min(w, 0.03);
        vec4 mvPosition = mv0;
        gl_Position = projectionMatrix * mvPosition;`);
    if (!s.vertexShader.includes('#include <skinbase_vertex>')) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <skinbase_vertex>\n#include <begin_vertex>');
  };
  m.customProgramCacheKey = () => 'ink';
  return m;
}
