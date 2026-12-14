// Shared matte PBR materials for the miniature-model look. Every surface is a MeshStandardMaterial
// (roughness high, metalness 0) with shared grain sampled in world space: colour variation and a
// screen-space bump, so it needs no UVs and works on scaled unit boxes and instanced meshes alike.
// One shader program for all of them (same onBeforeCompile source); parameters are per-material uniforms.
import * as THREE from 'three';
import { MAP } from './places.js';

// The lamps don't move. Bake their falloff once, then light the pavement, kerbs
// and passing models with one world-space lookup instead of ten point lights.
const streetLight = { value: null };
const streetPower = { value: 0 };
const streetScale = { value: new THREE.Vector2(1 / MAP.width, 1 / MAP.depth) };

export function bakeStreetLights(lamps) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.translate(256, 256);
  ctx.scale(512 / MAP.width, 512 / MAP.depth);
  const radius = 3.5;
  for (const [x, , z] of lamps) {
    const pool = ctx.createRadialGradient(x, z, 0, x, z, radius);
    pool.addColorStop(0, '#fff');
    pool.addColorStop(.3, '#ffffffb0');
    pool.addColorStop(.67, '#ffffff32');
    pool.addColorStop(1, '#ffffff00');
    ctx.fillStyle = pool;
    ctx.fillRect(x - radius, z - radius, 2 * radius, 2 * radius);
  }
  streetLight.value?.dispose();
  streetLight.value = new THREE.CanvasTexture(canvas);
  streetLight.value.flipY = false;
  return on => { streetPower.value = on ? 1 : 0; };
}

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
uniform sampler2D uStreetLight;
uniform vec2 uStreetScale;
uniform float uStreetPower;
float lcNoise(vec3 p) {
  // Project onto two axes so grain also varies on vertical and horizontal faces.
  return texture2D(uPaperGrain, (p.xz + p.y * vec2(0.37, 0.81)) / 64.0).r;
}
// Pixel coverage of a periodic joint, given its half-width in grid units.
float lcJoint(float coord, float halfWidth, float footprint) {
  float aa = max(0.005, footprint * 0.5);
  float dist = abs(fract(coord + 0.5) - 0.5);
  float coverage = 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, dist);
  return mix(coverage, 2.0 * halfWidth, smoothstep(0.25, 1.0, footprint));
}
float lcGroove(vec3 p, float pat) {
  if (pat < 0.5) return 1.0;
  if (pat < 1.5) {
    float tile = p.x * 3.2 + 0.5;
    return 1.0 - lcJoint(tile, 0.05, fwidth(tile));
  }
  if (pat < 2.5) {
    vec2 grid = p.xz * 1.6, span = fwidth(grid);
    return (1.0 - lcJoint(grid.x, 0.085, span.x)) * (1.0 - lcJoint(grid.y, 0.085, span.y));
  }
  if (pat < 3.5) {
    float row = p.y * 4.2, col = (p.x + p.z) * 2.1;
    return (1.0 - lcJoint(row, 0.065, fwidth(row))) *
           (1.0 - lcJoint(col + 0.5 * mod(floor(row), 2.0), 0.065, fwidth(col)));
  }
  float board = p.z * 3.0;
  return 1.0 - lcJoint(board, 0.055, fwidth(board));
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
    shader.uniforms.uStreetLight = streetLight;
    shader.uniforms.uStreetScale = streetScale;
    shader.uniforms.uStreetPower = streetPower;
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
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        if (uStreetPower > 0.0) {
          float pool = texture2D(uStreetLight, vLcPos.xz * uStreetScale + 0.5).a;
          float heightFade = 1.0 - smoothstep(0.3, 3.1, vLcPos.y);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.85, 1.05, 0.36) * pool * heightFade;
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        // lcG already uses screen derivatives for antialiasing. Differentiating
        // it again for the bump normal is undefined and can speckle narrow joints.
        float lcH = lcN * 0.6;
        if (uLc.y > 0.0) normal = lcPerturb(-vViewPosition, normal, vec2(dFdx(lcH), dFdy(lcH)) * uLc.y, faceDirection);`);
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

// Matte paper and cloth. Grain follows each piece through animation and instancing.
// Use two projections to keep the fibres visible around the sides as well.
export function fibre(scale, strength) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fibreNoise = { value: grain };
    shader.uniforms.fibreSettings = { value: new THREE.Vector2(scale, strength) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 fibrePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfibrePos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 fibrePos;
        uniform sampler2D fibreNoise;
        uniform vec2 fibreSettings;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 p = fibrePos * (fibreSettings.x / 64.0);
        float fuzz = texture2D(fibreNoise, p.xy + p.z * vec2(.49,.74)).r;
        float streak = texture2D(fibreNoise, vec2(p.x - p.z, p.y + .62*p.z) * vec2(.28,.91)).r;
        float dye = texture2D(fibreNoise, (p.xy + p.z * .5) * .081).r;
        diffuseColor.rgb *= 1.0 + fibreSettings.y * (fuzz + .52*streak + .27*dye - .895);`);
  };
  return material;
}
