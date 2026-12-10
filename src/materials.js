// Shared matte PBR materials for the miniature-model look. Every surface is a MeshStandardMaterial
// (roughness high, metalness 0) with shared grain sampled in world space: colour variation and a
// screen-space bump, so it needs no UVs and works on scaled unit boxes and instanced meshes alike.
// One shader program for all of them (same onBeforeCompile source); parameters are per-material uniforms.
import * as THREE from 'three';

// Patterns drawn by the shader on top of the noise.
export const PATTERN = { none: 0, tiles: 1, pavers: 2, bricks: 3, planks: 4 };

// Bake one repeatable grain tile. Hardware filtering smooths distant surfaces and
// avoids evaluating multiple octaves of procedural noise for every screen pixel.
const grainPixels = new Uint8Array(64 * 64);
let grainSeed = 37;
for (let i = 0; i < grainPixels.length; i++) {
  grainSeed = (Math.imul(grainSeed, 1664525) + 1013904223) >>> 0;
  grainPixels[i] = grainSeed >>> 24;
}
const grain = new THREE.DataTexture(grainPixels, 64, 64, THREE.RedFormat);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.magFilter = THREE.LinearFilter;
grain.minFilter = THREE.LinearMipmapLinearFilter;
grain.generateMipmaps = true;
grain.needsUpdate = true;

const NOISE = /* glsl */ `
varying vec3 vLcPos;
uniform vec4 uLc; // x: colour variation, y: bump strength, z: noise scale, w: pattern
uniform sampler2D uPaperGrain;
float lcNoise(vec3 p) {
  // Project onto two axes so grain also varies on vertical and horizontal faces.
  return texture2D(uPaperGrain, (p.xz + p.y * vec2(0.37, 0.81)) / 64.0).r;
}
// Grooves of the pattern: 1 on the surface, 0 in a joint.
float lcGroove(vec3 p, float pat) {
  if (pat < 0.5) return 1.0;
  if (pat < 1.5) { // roof tiles: vertical joints between tiles
    return smoothstep(0.0, 0.08, abs(fract(p.x * 3.2) - 0.5) * 2.0 - 0.06);
  }
  if (pat < 2.5) { // pavers: square grid on the ground
    vec2 g = abs(fract(p.xz * 1.6) - 0.5) * 2.0;
    return smoothstep(0.86, 0.8, max(g.x, g.y));
  }
  if (pat < 3.5) { // bricks: courses on walls, staggered joints
    float row = floor(p.y * 4.2);
    float lineY = abs(fract(p.y * 4.2) - 0.5) * 2.0;
    float lineX = abs(fract((p.x + p.z) * 2.1 + 0.5 * mod(row, 2.0)) - 0.5) * 2.0;
    return smoothstep(0.92, 0.82, max(lineY, lineX));
  }
  // planks: boards along x
  return smoothstep(0.94, 0.84, abs(fract(p.z * 3.0) - 0.5) * 2.0);
}
vec3 lcPerturb(vec3 surfPos, vec3 n, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos)), sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * faceDir;
  return normalize(abs(det) * n - sign(det) * (dHdxy.x * r1 + dHdxy.y * r2));
}
`;

const VERTEX_POS = /* glsl */ `
#include <project_vertex>
vec4 lcWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  lcWorld = instanceMatrix * lcWorld;
#endif
vLcPos = (modelMatrix * lcWorld).xyz;
`;

export class MatteMaterial extends THREE.MeshStandardMaterial {
  constructor(params, lc = [0.08, 0.5, 2.5, 0]) {
    super(params);
    this.lc = new THREE.Vector4(...lc);
  }
  onBeforeCompile(shader) {
    shader.uniforms.uPaperGrain = { value: grain };
    shader.uniforms.uLc = { value: this.lc };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLcPos;')
      .replace('#include <project_vertex>', VERTEX_POS);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float lcN = lcNoise(vLcPos * uLc.z);
        float lcMacro = lcNoise(vLcPos * 0.18);
        float lcG = lcGroove(vLcPos, uLc.w);
        diffuseColor.rgb *= (1.0 + uLc.x * (lcN - 0.5) * 2.0) * (1.0 + uLc.x * (lcMacro - 0.5)) * mix(0.72, 1.0, lcG);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        float lcH = lcN * 0.6 + lcG * 0.9;
        normal = lcPerturb(-vViewPosition, normal, vec2(dFdx(lcH), dFdy(lcH)) * uLc.y, faceDirection);`);
  }
  copy(src) {
    super.copy(src);
    if (src.lc) this.lc = src.lc.clone();
    return this;
  }
}

const cache = new Map();
/**
 * Shared matte material. `vary` colour noise (0..0.2), `bump` strength, `scale` noise frequency,
 * `pattern` one of PATTERN, `rough` roughness. Same arguments → same material instance.
 */
export function matte(color, { vary = 0.07, bump = 0.5, scale = 2.5, pattern = 'none', rough = 0.88, ...extra } = {}) {
  const key = JSON.stringify([color, vary, bump, scale, pattern, rough, extra]);
  if (!cache.has(key)) {
    cache.set(key, new MatteMaterial({ color, roughness: rough, metalness: 0, ...extra }, [vary, bump, scale, PATTERN[pattern]]));
  }
  return cache.get(key);
}

/**
 * Bring an imported (GLB) material into the model look: matte, no metal, colours kept (tiny
 * desaturation), over-bright greens toned down to sit with the city's foliage.
 * Kept as a plain-function onBeforeCompile so material clones (hover glow) can carry it over.
 */
export function gradeModel(m, minRough = 0.75) {
  m.metalness = 0;
  m.metalnessMap = null;
  m.roughness = Math.max(m.roughness, minRough);
  m.onBeforeCompile = gradeShader;
  m.needsUpdate = true;
}
function gradeShader(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
    float lcLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb = mix(vec3(lcLuma), diffuseColor.rgb, 0.9);
    float lcGreen = diffuseColor.g - max(diffuseColor.r, diffuseColor.b);
    diffuseColor.rgb *= 1.0 - 0.36 * smoothstep(0.12, 0.52, lcGreen);`);
}

// --- Water: turquoise resin with animated ripples; reflections come from the scene environment.
const WATER_TIME = { value: 0 };
let water;
export function waterMaterial() {
  if (water) return water;
  water = new THREE.MeshStandardMaterial({ color: '#23bdbf', roughness: 0.12, metalness: 0 });
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uPaperGrain = { value: grain };
    shader.uniforms.uTime = WATER_TIME;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLcPos;')
      .replace('#include <project_vertex>', VERTEX_POS);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uTime;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float wDepth = lcNoise(vLcPos * 0.6);
        diffuseColor.rgb *= 0.85 + 0.25 * wDepth;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec2 wp = vLcPos.xz;
        float wh = 0.0;
        wh += sin(length(wp - vec2(0.0, -1.0)) * 9.0 - uTime * 2.2) * 0.25; // rings round the fountain (city.js FOUNTAIN_Z)
        wh += sin(length(wp - vec2(0.0, -1.0)) * 11.0 - uTime * 3.0) * 0.25;
        wh += lcNoise(vec3(wp * 2.2, uTime * 0.6)) * 1.2 + lcNoise(vec3(wp * 5.0, uTime * 0.9)) * 0.5;
        normal = lcPerturb(-vViewPosition, normal, vec2(dFdx(wh), dFdy(wh)) * 0.35, faceDirection);`);
  };
  return water;
}
/** Advance the ripples; call once per frame. */
export const tickWater = (dt) => { WATER_TIME.value += dt; };
