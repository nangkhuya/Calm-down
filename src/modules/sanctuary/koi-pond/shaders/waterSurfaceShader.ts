import * as THREE from 'three';
import { CONFIG } from '../koiConfig.ts';

export const MAX_SHADER_RIPPLES = CONFIG.ripples.maxActive;

export interface WaterSurfaceUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uFloorTex: THREE.IUniform<THREE.Texture | null>;
  uResolution: THREE.IUniform<THREE.Vector2>;
  uShallowTint: THREE.IUniform<THREE.Color>;
  uDeepTint: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uGlintColor: THREE.IUniform<THREE.Color>;
  uLanternColor: THREE.IUniform<THREE.Color>;
  uFresnelStrength: THREE.IUniform<number>;
  uGlintIntensity: THREE.IUniform<number>;
  uLanternIntensity: THREE.IUniform<number>;
  uVignetteStrength: THREE.IUniform<number>;
  uRefractionStrength: THREE.IUniform<number>;
  uMicroWaveAmp: THREE.IUniform<number>;
  uMicroWaveSpeed: THREE.IUniform<number>;
  uPondHalfSize: THREE.IUniform<THREE.Vector2>;
  uPondCornerRadius: THREE.IUniform<number>;
  uDockCenter: THREE.IUniform<THREE.Vector2>;
  uActiveRippleCount: THREE.IUniform<number>;
  uRippleLife: THREE.IUniform<number>;
  uRippleSpeed: THREE.IUniform<number>;
  uRipplesA: THREE.IUniform<THREE.Vector4[]>;
  uRipplesWavelength: THREE.IUniform<number[]>;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vWorldXZ;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  #define MAX_RIPPLES ${MAX_SHADER_RIPPLES}

  varying vec2 vWorldXZ;
  varying vec3 vWorldPos;

  uniform float uTime;
  uniform sampler2D uFloorTex;
  uniform vec2 uResolution;
  uniform vec3 uShallowTint;
  uniform vec3 uDeepTint;
  uniform vec3 uSkyColor;
  uniform vec3 uGlintColor;
  uniform vec3 uLanternColor;
  uniform float uFresnelStrength;
  uniform float uGlintIntensity;
  uniform float uLanternIntensity;
  uniform float uVignetteStrength;
  uniform float uRefractionStrength;
  uniform float uMicroWaveAmp;
  uniform float uMicroWaveSpeed;
  uniform vec2 uPondHalfSize;
  uniform float uPondCornerRadius;
  uniform vec2 uDockCenter;
  uniform int uActiveRippleCount;
  uniform float uRippleLife;
  uniform float uRippleSpeed;
  uniform vec4 uRipplesA[MAX_RIPPLES]; // (x, z, startTime, amplitude)
  uniform float uRipplesWavelength[MAX_RIPPLES];

  float pondSdf(vec2 p) {
    vec2 inner = max(vec2(0.2), uPondHalfSize - vec2(uPondCornerRadius));
    vec2 q = abs(p) - inner;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uPondCornerRadius;
  }

  void main() {
    vec2 p = vWorldXZ;
    float sdf = pondSdf(p);
    // Soft clip around natural stone bank perimeter
    float pondAlpha = 1.0 - smoothstep(0.08, 0.34, sdf);
    if (pondAlpha <= 0.004) discard;

    // Gentle scrolling ambient micro-waves (analytic gradient)
    float mt = uTime * uMicroWaveSpeed;
    vec2 microGrad = vec2(
      cos(p.x * 2.1 + p.y * 0.9 + mt * 1.4) * 2.1 + sin(p.x * 3.7 - p.y * 1.6 - mt) * 1.2,
      cos(p.y * 2.3 - p.x * 1.1 - mt * 1.2) * 2.3 + cos(p.y * 3.2 + p.x * 1.4 + mt * 0.9) * 1.1
    ) * uMicroWaveAmp;

    // Sum analytic circular ripples (height gradient + ring highlight)
    vec2 rippleGrad = vec2(0.0);
    float ringCrest = 0.0;

    for (int i = 0; i < MAX_RIPPLES; i++) {
      if (i >= uActiveRippleCount) break;
      vec4 rp = uRipplesA[i];
      float amp = rp.w;
      if (amp <= 0.0001) continue;

      float age = uTime - rp.z;
      if (age < 0.0 || age > uRippleLife) continue;

      vec2 delta = p - rp.xy;
      float r = length(delta);
      if (r < 0.001) continue;

      float wl = max(0.18, uRipplesWavelength[i]);
      float waveRadius = uRippleSpeed * age;
      float dr = r - waveRadius;

      // Packet width expands slightly with age for realistic water dispersion
      float sigma = wl * (0.95 + age * 0.28);
      float packet = exp(-(dr * dr) / (sigma * sigma));
      float fadeIn = smoothstep(0.0, 0.12, age);
      float lifeT = age / uRippleLife;
      float fadeOut = (1.0 - lifeT) * (1.0 - lifeT) * exp(-r * 0.24);
      float env = amp * fadeIn * fadeOut * packet;

      if (env > 0.0001) {
        float k = 6.2831853 / wl;
        float phase = k * dr;
        // Exact dominant radial slope d/dr [env * sin(phase)]
        float dH_dr = env * (k * cos(phase) - (2.0 * dr / (sigma * sigma)) * sin(phase));
        vec2 dir = delta / r;
        rippleGrad += dir * dH_dr;
        ringCrest += env * max(0.0, sin(phase + 0.6)) * 11.0;
      }
    }

    vec2 totalGrad = microGrad + rippleGrad;
    vec3 normal = normalize(vec3(-totalGrad.x, 1.0, -totalGrad.y));

    // Refracted floor render target sample in screen space
    vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    vec2 refractedUv = clamp(screenUv + normal.xz * uRefractionStrength, vec2(0.002), vec2(0.998));
    vec3 underwater = texture2D(uFloorTex, refractedUv).rgb;

    // Depth-based teal/forest tint
    float depthFactor = smoothstep(0.0, 2.2, -sdf);
    vec3 tintColor = mix(uShallowTint, uDeepTint, depthFactor);
    vec3 tintedFloor = mix(underwater, underwater * 0.68 + tintColor * 0.44, 0.22 + 0.22 * depthFactor);

    // Subtle Fresnel sky reflection
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(normal, viewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.4) * uFresnelStrength;
    // Also mild upward grazing reflection from micro ripples
    float slopeReflect = clamp(length(totalGrad) * 0.38, 0.0, 0.28) * uFresnelStrength;
    vec3 color = mix(tintedFloor, uSkyColor, clamp(fresnel + slopeReflect, 0.0, 0.62));

    // Soft sparse specular glint from upper-right light
    vec3 lightDir = normalize(vec3(0.45, 0.84, -0.32));
    vec3 halfVec = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 34.0);
    float crestSpec = smoothstep(0.28, 0.9, spec) * uGlintIntensity;
    color += uGlintColor * (crestSpec + clamp(ringCrest, 0.0, 0.22) * uGlintIntensity * 0.34);

    // Gentle warm lantern pool near the dock (prominent in Chiều tối preset)
    float lanternDist = length(p - (uDockCenter + vec2(0.65, -0.55)));
    float lanternPool = exp(-lanternDist * lanternDist * 0.28) * uLanternIntensity;
    color += uLanternColor * lanternPool;

    // Gentle perimeter vignette inside screen
    vec2 vigUv = screenUv - 0.5;
    float vig = 1.0 - dot(vigUv, vigUv) * uVignetteStrength;
    color *= clamp(vig, 0.62, 1.0);

    gl_FragColor = vec4(color, pondAlpha);
  }
`;

export function createWaterSurfaceMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: WaterSurfaceUniforms;
} {
  const day = CONFIG.presets.day;
  const ripplesA: THREE.Vector4[] = [];
  const ripplesWavelength: number[] = [];
  for (let i = 0; i < MAX_SHADER_RIPPLES; i++) {
    ripplesA.push(new THREE.Vector4(0, 0, -100, 0));
    ripplesWavelength.push(CONFIG.ripples.wavelength);
  }

  const uniforms: WaterSurfaceUniforms = {
    uTime: { value: 0 },
    uFloorTex: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uShallowTint: { value: new THREE.Color(day.pondShallowHex) },
    uDeepTint: { value: new THREE.Color(day.pondDeepHex) },
    uSkyColor: { value: new THREE.Color(day.skyReflectionHex) },
    uGlintColor: { value: new THREE.Color(day.glintColorHex) },
    uLanternColor: { value: new THREE.Color(day.lanternGlowHex) },
    uFresnelStrength: { value: day.fresnelStrength },
    uGlintIntensity: { value: day.glintIntensity },
    uLanternIntensity: { value: day.lanternGlowIntensity },
    uVignetteStrength: { value: day.vignetteStrength },
    uRefractionStrength: { value: CONFIG.water.refractionStrength },
    uMicroWaveAmp: { value: CONFIG.water.microWaveAmp },
    uMicroWaveSpeed: { value: CONFIG.water.microWaveSpeed },
    uPondHalfSize: { value: new THREE.Vector2(CONFIG.pond.halfWidth, CONFIG.pond.halfDepth) },
    uPondCornerRadius: { value: CONFIG.pond.cornerRadius },
    uDockCenter: {
      value: new THREE.Vector2(CONFIG.pond.dockOffsetDesktop.x, CONFIG.pond.dockOffsetDesktop.z),
    },
    uActiveRippleCount: { value: MAX_SHADER_RIPPLES },
    uRippleLife: { value: CONFIG.ripples.lifeSec },
    uRippleSpeed: { value: CONFIG.ripples.waveSpeed },
    uRipplesA: { value: ripplesA },
    uRipplesWavelength: { value: ripplesWavelength },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
  });

  return { material, uniforms };
}
