// The page before a fight is printed, not lit: flat colour, one hard shadow made of dots, thick ink. Up close that hides
// everything a small model gets wrong and keeps what matters: the eyes, the mouth and the shape.
import * as THREE from 'three';

/** How printed everybody is right now (0 the lit world, 1 a page), and the size of a dot in pixels. Shared by all bodies. */
export const PRINT = { uPrint: { value: 0 }, uDot: { value: 8 } };

export const PRINT_PARS = `
uniform float uPrint, uDot;
float printDots(float dark) { vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uDot; float r = sqrt(clamp(dark, 0.0, 1.0)) * 0.78; return 1.0 - smoothstep(r - 0.09, r + 0.09, length(fract(q) - 0.5)); }`;

/** Instead of the plain texture: small stains and facets melt into the colour round them, eyes and edges stay sharp. */
export const PRINT_MAP = `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  if (uPrint > 0.001) { vec3 soft = texture2D(map, vMapUv, 3.2).rgb, sharp = sampledDiffuseColor.rgb; float gap = distance(sqrt(soft), sqrt(sharp)); sampledDiffuseColor.rgb = mix(sharp, mix(soft, sharp, smoothstep(0.16, 0.34, gap)), uPrint); }
  diffuseColor *= sampledDiffuseColor;
#endif`;

export const PRINT_INK = `
  if (uPrint > 0.001) {
    vec3 n = normalize(vNormal), base = diffuseColor.rgb; float l = dot(base, vec3(0.3, 0.6, 0.1));
    base = max(vec3(0.0), mix(vec3(l), base, 1.35)) * 1.12;
    float lit = dot(n, normalize(vec3(-0.45, 0.62, 0.64)));
    // a solid shadow, a row of dots at its edge, and nothing else in between
    vec3 shade = base * vec3(0.2, 0.27, 0.52) + vec3(0.0, 0.004, 0.02);
    vec3 page = mix(base, shade, max(step(lit, -0.02), printDots(1.0 - smoothstep(-0.02, 0.42, lit))));
    page = mix(page, vec3(0.002, 0.005, 0.016), step(lit, -0.52));
    float edge = 1.0 - clamp(abs(dot(n, normalize(vViewPosition))), 0.0, 1.0);
    page = mix(page, uRim * 1.25, step(0.62, edge) * step(0.12, dot(n, normalize(vec3(0.8, 0.25, -0.2)))));
    outgoingLight = mix(outgoingLight, page, uPrint);
  }`;

/** What stands behind a printed face: rays of ink out of it, on a colour that breaks into dots toward the edge. */
export function burst(tone: string, seed: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const m = new THREE.ShaderMaterial({
    depthWrite: false, fog: false, uniforms: { uTone: { value: new THREE.Color(tone) }, uSeed: { value: seed }, uDot: PRINT.uDot },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uTone; uniform float uSeed, uDot;
      float h(float n) { return fract(sin(n * 127.1 + uSeed) * 43758.5); }
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x) / 6.2832 + 0.5, cell = a * 74.0, i = floor(cell), f = fract(cell) - 0.5;
        // each ray starts where it likes, is a hair at its tip and fat at the edge of the page
        float start = 0.52 + h(i) * 0.9, ray = step(0.34, h(i + 9.0)) * step(start, r) * step(abs(f), min(0.46, (r - start) * (0.12 + 0.32 * h(i + 3.0))));
        vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / (uDot * 1.7); float dark = smoothstep(0.5, 3.0, r) * 0.75, dots = 1.0 - smoothstep(-0.08, 0.08, length(fract(q) - 0.5) - sqrt(dark) * 0.72);
        vec3 c = mix(uTone * 1.25, uTone * 0.5, dots); c = mix(c, vec3(0.003, 0.007, 0.022), ray);
        gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
      }`.replace(' #include', '\n#include'),
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), m); mesh.renderOrder = -5; return mesh;
}
