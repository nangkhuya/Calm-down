import * as THREE from 'three';
import { CONFIG } from '../koiConfig.ts';

export interface PondFloorUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uStoneColor: THREE.IUniform<THREE.Color>;
  uMossColor: THREE.IUniform<THREE.Color>;
  uShallowTint: THREE.IUniform<THREE.Color>;
  uDeepTint: THREE.IUniform<THREE.Color>;
  uCausticColor: THREE.IUniform<THREE.Color>;
  uCausticIntensity: THREE.IUniform<number>;
  uCausticOctaves: THREE.IUniform<number>;
  uPondHalfSize: THREE.IUniform<THREE.Vector2>;
  uPondCornerRadius: THREE.IUniform<number>;
  uDockCenter: THREE.IUniform<THREE.Vector2>;
  uDockHalfSize: THREE.IUniform<THREE.Vector2>;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vWorldXZ;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldXZ = worldPos.xz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vWorldXZ;

  uniform float uTime;
  uniform vec3 uStoneColor;
  uniform vec3 uMossColor;
  uniform vec3 uShallowTint;
  uniform vec3 uDeepTint;
  uniform vec3 uCausticColor;
  uniform float uCausticIntensity;
  uniform float uCausticOctaves;
  uniform vec2 uPondHalfSize;
  uniform float uPondCornerRadius;
  uniform vec2 uDockCenter;
  uniform vec2 uDockHalfSize;

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Returns (f1 distance, f2-f1 edge distance, cellId hash)
  vec3 voronoi(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    float md1 = 8.0;
    float md2 = 8.0;
    float cellHash = 0.0;

    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md1) {
          md2 = md1;
          md1 = d;
          cellHash = o.x * 0.63 + o.y * 0.37;
        } else if (d < md2) {
          md2 = d;
        }
      }
    }
    return vec3(sqrt(md1), sqrt(md2) - sqrt(md1), cellHash);
  }

  float causticPattern(vec2 p, float t) {
    vec2 warp = vec2(
      sin(p.y * 1.3 + t * 0.52) + cos(p.x * 0.9 - t * 0.41),
      cos(p.x * 1.2 - t * 0.47) + sin(p.y * 0.85 + t * 0.36)
    ) * 0.28;
    vec3 v = voronoi(p + warp);
    float ridge = 1.0 - smoothstep(0.0, 0.24, v.y);
    return pow(ridge, 2.2);
  }

  float pondSdf(vec2 p) {
    vec2 inner = max(vec2(0.2), uPondHalfSize - vec2(uPondCornerRadius));
    vec2 q = abs(p) - inner;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uPondCornerRadius;
  }

  void main() {
    vec2 p = vWorldXZ;
    float sdf = pondSdf(p);
    // Depth smoothly deepens away from stone edges
    float shoreMask = clamp(-sdf / 2.2, 0.0, 1.0);
    float depthFactor = smoothstep(0.0, 1.0, shoreMask);

    // Multi-scale pebble mosaic on pond floor
    vec3 pebbleLarge = voronoi(p * 3.1 + vec2(4.2, -1.7));
    vec3 pebbleFine = voronoi(p * 7.8 + vec2(-2.1, 6.4));

    float edgeLarge = smoothstep(0.02, 0.14, pebbleLarge.y);
    float edgeFine = smoothstep(0.02, 0.15, pebbleFine.y);

    vec3 warmStone = uStoneColor * (0.82 + 0.32 * pebbleLarge.z);
    vec3 coolStone = mix(uStoneColor, vec3(0.38, 0.46, 0.42), 0.42) * (0.82 + 0.28 * pebbleFine.z);
    vec3 bedColor = mix(coolStone, warmStone, 0.58 * edgeLarge + 0.22 * edgeFine);

    // Subtle mossy stone patches especially near banks
    float mossNoise = valueNoise(p * 1.4 + 2.3) * 0.65 + valueNoise(p * 3.7 - 1.1) * 0.35;
    float mossMask = smoothstep(0.42, 0.76, mossNoise + (1.0 - depthFactor) * 0.22);
    bedColor = mix(bedColor, uMossColor * (0.86 + 0.32 * pebbleLarge.z), mossMask * 0.65);

    // Subtle dark silt in crevices
    float crevice = (1.0 - edgeLarge) * 0.48 + (1.0 - edgeFine) * 0.22;
    bedColor *= (1.0 - crevice * 0.22);

    // Ambient occlusion beneath dock
    vec2 dockDelta = abs(p - uDockCenter) - uDockHalfSize;
    float dockDist = length(max(dockDelta, 0.0)) + min(max(dockDelta.x, dockDelta.y), 0.0);
    float dockShadow = 1.0 - 0.48 * (1.0 - smoothstep(-0.2, 0.9, dockDist));
    bedColor *= dockShadow;

    // Shoreline perimeter darkening
    float rimAo = smoothstep(-0.25, 0.75, -sdf);
    bedColor *= mix(0.62, 1.0, rimAo);

    // Dual-layer animated caustics attenuated softly in deep center and under dock
    float c1 = causticPattern(p * 1.55 + vec2(uTime * 0.11, -uTime * 0.08), uTime);
    float c2 = 0.0;
    if (uCausticOctaves > 1.5) {
      c2 = causticPattern(p * 2.25 - vec2(uTime * 0.09, uTime * 0.12) + 5.7, uTime * 0.85);
    }
    float caustics = (uCausticOctaves > 1.5) ? (c1 * 0.6 + c2 * 0.55) : (c1 * 0.88);
    float causticAtten = mix(0.95, 0.58, depthFactor) * dockShadow * smoothstep(-0.15, 0.45, -sdf);
    bedColor += uCausticColor * caustics * uCausticIntensity * causticAtten;

    // Gentle underwater color absorption before surface refraction pass
    vec3 waterAbsorb = mix(uShallowTint, uDeepTint, depthFactor * 0.68);
    vec3 finalFloor = mix(bedColor, bedColor * waterAbsorb * 1.48 + waterAbsorb * 0.22, 0.34 + 0.28 * depthFactor);

    gl_FragColor = vec4(finalFloor, 1.0);
  }
`;

export function createPondFloorMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: PondFloorUniforms;
} {
  const day = CONFIG.presets.day;
  const uniforms: PondFloorUniforms = {
    uTime: { value: 0 },
    uStoneColor: { value: new THREE.Color(day.floorStoneHex) },
    uMossColor: { value: new THREE.Color(day.floorMossHex) },
    uShallowTint: { value: new THREE.Color(day.pondShallowHex) },
    uDeepTint: { value: new THREE.Color(day.pondDeepHex) },
    uCausticColor: { value: new THREE.Color(day.causticColorHex) },
    uCausticIntensity: { value: day.causticIntensity },
    uCausticOctaves: { value: 2 },
    uPondHalfSize: { value: new THREE.Vector2(CONFIG.pond.halfWidth, CONFIG.pond.halfDepth) },
    uPondCornerRadius: { value: CONFIG.pond.cornerRadius },
    uDockCenter: {
      value: new THREE.Vector2(CONFIG.pond.dockOffsetDesktop.x, CONFIG.pond.dockOffsetDesktop.z),
    },
    uDockHalfSize: {
      value: new THREE.Vector2(CONFIG.pond.dockWidth * 0.5, CONFIG.pond.dockLength * 0.5),
    },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthWrite: true,
    toneMapped: true,
  });

  return { material, uniforms };
}
