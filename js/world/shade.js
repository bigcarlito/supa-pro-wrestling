// Shared shader pieces: shadows that soften with distance, and coloured pools of light on the crowd.
import * as THREE from 'three';

export const MAX_POOLS = 6;
export const pools = { uPool: { value: [...Array(MAX_POOLS)].map(() => new THREE.Vector4(0, -99, 0, 1)) }, uPoolCol: { value: [...Array(MAX_POOLS)].map(() => new THREE.Color(0, 0, 0)) } };

// A light with a shadow radius above 1.5 gets soft shadows: look for what is blocking the light, and blur more the further away it is.
// The radius carries the size of the light (see `soft`). Cel-shaded wrestlers keep the crisp kind, because their light comes in hard bands.
const SOFT = /* glsl */`
float quickShadow(sampler2D map, vec2 size, vec3 c){ // four looks, blended: a crisp edge without steps
  vec2 p = c.xy * size - .5, f = fract(p), o = (floor(p) + .5) / size, t = 1.0 / size;
  vec4 s = step(vec4(c.z), vec4(unpackRGBAToDepth(texture2D(map, o)), unpackRGBAToDepth(texture2D(map, o + vec2(t.x, 0.0))), unpackRGBAToDepth(texture2D(map, o + vec2(0.0, t.y))), unpackRGBAToDepth(texture2D(map, o + t))));
  return mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y);
}
#ifndef TOON
float ignoise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec2 vogel(float i, float n, float a){ float r = sqrt((i + .5) / n); a += i * 2.39996; return vec2(cos(a), sin(a)) * r; }
float softShadow(sampler2D map, vec2 size, float radius, vec3 c, vec3 cx, vec3 cy){
  float det = cx.x * cy.y - cx.y * cy.x; vec2 g = abs(det) < 1e-12 ? vec2(0.0) : vec2(cy.y * cx.z - cx.y * cy.z, cx.x * cy.z - cy.x * cx.z) / det; g = clamp(g, -1.0, 1.0);
  float a = ignoise(gl_FragCoord.xy) * 6.2832, K = radius * .01, sum = 0.0, n = 0.0; float B = size.x > 1500.0 ? 10.0 : 5.0, T = size.x > 1500.0 ? 16.0 : 8.0; // there are several lights, so each needs fewer looks
  for (float i = 0.0; i < B; i++) { vec2 o = vogel(i, B, a) * .014; float d = unpackRGBAToDepth(texture2D(map, c.xy + o)); if (d < c.z + dot(o, g) - .0012) { sum += d; n++; } }
  if (n < .5) return 1.0;
  float w = clamp((c.z - sum / n) * K, 1.3 / size.x, .030), s = 0.0;
  for (float i = 0.0; i < T; i++) { vec2 o = vogel(i, T, a) * w; s += step(c.z + dot(o, g) - .0008, unpackRGBAToDepth(texture2D(map, c.xy + o))); }
  vec2 ed = min(c.xy, 1.0 - c.xy); return mix(1.0, s / T, smoothstep(0.0, .05, min(ed.x, ed.y))); // no hard line where the light's map ends
}
#endif
`;
{
  const k = 'shadowmap_pars_fragment', s = THREE.ShaderChunk[k], a = 'float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {', b = 'if ( frustumTest ) {';
  if (s.includes(a) && s.includes(b)) { let q = s.replace(a, SOFT + a + '\n#ifndef TOON\n vec3 scx = dFdx(shadowCoord.xyz / shadowCoord.w), scy = dFdy(shadowCoord.xyz / shadowCoord.w);\n#endif\n'); q = q.replace(b, '\n#ifndef TOON\n if (frustumTest && shadowRadius > 1.75) { shadow = softShadow(shadowMap, shadowMapSize, shadowRadius, shadowCoord.xyz, scx, scy); } else\n#endif\n if (frustumTest\n#ifdef TOON\n && fract(shadowRadius) < .25\n#endif\n) shadow = quickShadow(shadowMap, shadowMapSize, shadowCoord.xyz);\n if (false) {'); THREE.ShaderChunk[k] = q; } else console.warn('soft shadows are off: this version of three.js has different shadow code');
}
/** Size a directional light for soft shadows. A light marked `floorOnly` puts no shadows on cel-shaded wrestlers, which is what the half in its radius says. `m` is how many metres the edge spreads for each metre between the caster and the floor. */
export function soft(light, m) { const c = light.shadow.camera; light.shadow.radius = (m ? Math.max(2, Math.round(100 * (c.far - c.near) * m / (c.right - c.left))) : 1) + (light.userData.floorOnly ? .5 : 0); }
