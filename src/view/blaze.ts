// A fighter who turns to flame: flat gold and orange with red lines, white eyes, a grin full of teeth, and fire for an outline.
// Or the other way: white hot with cold, black where he was dark, the same grin, and lightning for an outline.
// It is drawn over the model he already has, so it can climb from his feet to his head in the middle of a fight.
import * as THREE from 'three';

export interface FireUniforms { uBlaze: { value: number }; uFireT: { value: number }; /** 1: eyes closed, asleep. */ uShut: { value: number }; [k: string]: { value: unknown } }

/** Where a point of the skin lies on the standing model: -1 feet, 1 crown. */
export const FIRE_VERT = 'vBind = position;';
export const FIRE_PARS = 'varying vec3 vBind; uniform float uBlaze, uFireT, uShut;';

/** The eyes and the grin were measured on Try-Hard's own face, on the standing model. */
export type Fuel = 'fire' | 'ice' | 'own';
/** For everyone else: which colour they burn in, and from where to where their skin goes on the standing model. */
export interface Own { tone: string; lo: number; hi: number }
const vec = (hex: string) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
/** 0 at the feet, 1 at the crown. */
const high = (y: string, own?: Own) => (own ? `((${y} - (${own.lo.toFixed(4)})) / ${(own.hi - own.lo).toFixed(4)})` : `(${y} * 0.5 + 0.5)`);
const SKIN: Record<'fire' | 'ice', string> = {
  fire: `vec3 line = vec3(0.62, 0.012, 0.012);
    vec3 gold = mix(mix(vec3(0.95, 0.2, 0.012), vec3(1.0, 0.27, 0.008), deepest), vec3(1.2, 0.56, 0.015), light);
    vec3 skin = mix(vec3(0.85, 0.11, 0.006), vec3(1.05, 0.23, 0.008), light);
    float red = smoothstep(0.5, 0.62, fSat);
    vec3 fire = mix(gold, skin, red);
    fire = mix(fire, line, red * (1.0 - smoothstep(0.012, 0.03, fHi))); vec3 core = vec3(3.2, 3.0, 2.0), halo = vec3(2.6, 1.5, 0.2), tooth = vec3(1.7, 1.6, 1.15);`,
  ice: `vec3 line = vec3(0.004, 0.014, 0.07);
    vec3 fur = mix(mix(vec3(0.1, 0.34, 0.95), vec3(0.42, 0.78, 1.25), deepest), vec3(1.55, 1.75, 1.95), light);
    vec3 skin = mix(vec3(0.05, 0.16, 0.62), vec3(0.22, 0.5, 1.15), light);
    vec3 fire = mix(fur, skin, smoothstep(0.3, 0.42, fSat));
    fire = mix(fire, mix(vec3(0.001, 0.004, 0.016), vec3(0.1, 0.32, 0.9), smoothstep(0.62, 0.66, side + 0.12 * sin(vBind.y * 47.0 + vBind.x * 21.0))), 1.0 - smoothstep(0.1, 0.2, fHi)); vec3 core = vec3(3.0, 2.8, 3.6), halo = vec3(0.9, 0.5, 2.6), tooth = vec3(1.6, 1.75, 1.9);`,
};
/** Their own colours, lit from inside: the face stays the face. */
const OWN_FACE = (own: Own) => /* glsl */ `
  float climb = smoothstep(0.0, 0.05, uBlaze * 1.3 - ${high('vBind.y', own)} - 0.05 * sin(vBind.x * 19.0 + uFireT * 11.0) - 0.12);
  if (climb > 0.0) {
    vec3 tone = ${vec(own.tone)}; float side = dot(normalize(vNormal), normalize(vec3(0.35, 0.65, 0.55))) + 0.07 * sin(vBind.y * 30.0 + vBind.x * 13.0 - uFireT * 7.0), light = smoothstep(0.1, 0.14, side), deepest = smoothstep(-0.42, -0.38, side);
    vec3 fire = mix(mix(fireSrc * 0.42 + tone * 0.006, fireSrc * 0.72 + tone * 0.014, deepest), fireSrc * (1.06 + tone * 0.22) + tone * 0.02, light);
    fire = mix(fire, tone * 1.6 + 0.14, smoothstep(0.26, 0.42, rimTerm));
    outgoingLight = mix(outgoingLight, fire, climb);
  }`;
export const FIRE_FACE = (kind: Fuel, own?: Own) => (own ? OWN_FACE(own) : /* glsl */ `
  ${kind === 'fire' ? `if (uShut > 0.5 && vBind.z > 0.03) {
    // lids: skin over the whole eye, and one dark line that hangs a little in the middle
    vec2 s = vec2(abs(vBind.x) - 0.06, vBind.y - 0.785); float lid = length(s / vec2(0.062, 0.04)), lash = abs(s.y + 0.012 - 5.0 * s.x * s.x);
    float day = 0.55 + 0.45 * smoothstep(0.1, 0.14, dot(normalize(vNormal), normalize(vec3(0.35, 0.65, 0.55))));
    outgoingLight = mix(outgoingLight, vec3(0.74, 0.045, 0.035) * day, 1.0 - smoothstep(0.92, 1.0, lid));
    outgoingLight = mix(outgoingLight, vec3(0.03, 0.004, 0.006), (1.0 - smoothstep(0.004, 0.0065, lash)) * (1.0 - smoothstep(0.044, 0.048, abs(s.x))));
  }` : ''}
  float climb = smoothstep(0.0, 0.05, uBlaze * 1.3 - (vBind.y * 0.5 + 0.5) - 0.07 * sin(vBind.x * 19.0 + uFireT * 11.0) - 0.04 * sin(vBind.x * 43.0 - uFireT * 17.0) - 0.12);
  if (climb > 0.0) {
    float fHi = max(fireSrc.r, max(fireSrc.g, fireSrc.b)), fSat = (fHi - min(fireSrc.r, min(fireSrc.g, fireSrc.b))) / max(fHi, 0.001);
    float side = dot(normalize(vNormal), normalize(vec3(0.35, 0.65, 0.55))) + 0.07 * sin(vBind.y * 30.0 + vBind.x * 13.0 - uFireT * 7.0), light = smoothstep(0.1, 0.14, side), deepest = smoothstep(-0.42, -0.38, side);
    ${SKIN[kind === 'ice' ? 'ice' : 'fire']}
    float front = step(0.03, vBind.z);
    // eyes: white hot, slanted down to the nose
    vec2 e = vec2(abs(vBind.x) - 0.06, vBind.y - 0.785); e = vec2(e.x * 0.94 + e.y * 0.34, e.y * 0.94 - e.x * 0.34);
    float eye = length(e / vec2(0.047, 0.021));
    fire = mix(fire, line, front * (1.0 - smoothstep(1.2, 1.34, eye)));
    fire = mix(fire, mix(core, halo, smoothstep(0.55, 1.0, eye)), front * (1.0 - smoothstep(1.0, 1.08, eye)));
    // the grin: one row over another, clenched
    float mx = vBind.x, my = vBind.y - (0.668 + 3.6 * mx * mx), open = 0.027 * sqrt(max(0.0, 1.0 - mx * mx / 0.0144));
    float gap = max(step(0.42, abs(fract(mx / 0.026) - 0.5)), 1.0 - step(0.0022, abs(my)));
    fire = mix(fire, line, front * step(abs(mx), 0.128) * (1.0 - step(open + 0.006, abs(my))));
    fire = mix(fire, mix(tooth, line, gap), front * step(abs(mx), 0.12) * (1.0 - step(open, abs(my))));
    outgoingLight = mix(outgoingLight, fire, climb);
  }`);

/** Two skins of fire behind the body: the gold one, and a slightly larger red one that is its line. */
export function flameShell(radius: number, fire: FireUniforms, kind: Fuel, own?: Own): THREE.MeshBasicMaterial[] {
  const pale = own ? `#${new THREE.Color(own.tone).lerp(new THREE.Color('#ffffff'), 0.22).getHexString()}` : '';
  return ((own ? [[pale, 0], [own.tone, 1]] : kind === 'fire' ? [['#ffb524', 0], ['#d0201a', 1]] : [['#38a6ff', 0], ['#eefbff', 1]]) as [string, number][]).map(([color, edge]) => {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2 + edge * 2, polygonOffsetUnits: 8 + edge * 8 });
    m.customProgramCacheKey = () => `flame-${kind}${edge}${radius.toFixed(4)}${own ? JSON.stringify(own) : ''}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, fire);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        uniform float uBlaze, uFireT;
        float fh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float fn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        { vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz, up = normalize(inverse(mat3(modelMatrix)) * vec3(0.0, 1.0, 0.0)), out3 = normalize(objectNormal);
          ${kind !== 'ice' ? `float n = fn(vec3(wp.x * 11.0, wp.y * 6.0 - uFireT * 6.5, wp.z * 9.0)) * 0.7 + fn(vec3(wp.x * 23.0, wp.y * 12.0 - uFireT * 10.0, wp.z * 19.0)) * 0.3;
          float lick = smoothstep(0.42, 0.86, n);` : `// lightning does not flow, it jumps: a new crown of spikes twelve times a second
          float beat = floor(uFireT * 12.0), n = fn(vec3(wp.x * 17.0 + beat * 7.3, wp.y * 13.0 - beat * 3.1, wp.z * 13.0 + beat));
          float lick = pow(smoothstep(0.46, 0.84, n), 1.5);`}
          float on = smoothstep(0.0, 0.2, uBlaze * 1.3 - ${high('position.y', own)} - 0.1);
          // some skeletons count in centimetres: the lick is measured in the world
          transformed += (0.98 / length(modelMatrix[0].xyz)) * ((out3 * (${own ? '0.012 + 0.03 * lick' : kind !== 'ice' ? '0.012 + 0.07 * lick' : '0.014 + 0.07 * lick'}) + up * ${own ? '0.2' : kind !== 'ice' ? '0.34' : '0.2'} * lick * lick) * ${radius.toFixed(4)} * on + out3 * ${(radius * (kind !== 'ice' ? 0.011 : 0.014) * edge).toFixed(5)} * on); }`)
        // it burns behind him: a lick that rises in front of his chest must not cover his face
        .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 back = projectionMatrix * (mvPosition - vec4(0.0, 0.0, ${(0.7 + edge * 0.1).toFixed(2)}, 0.0)); gl_Position.z = back.z / back.w * gl_Position.w; }`);
    };
    return m;
  });
}
