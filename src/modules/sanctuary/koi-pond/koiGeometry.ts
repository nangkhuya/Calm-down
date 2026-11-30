import * as THREE from 'three';
import { CONFIG } from './koiConfig.ts';
import { createKoiPatternTexture, type KoiPatternVariant } from './koiTextures.ts';

export interface KoiMeshBundle {
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  uniforms: {
    uSwimPhase: THREE.IUniform<number>;
    uSwimAmp: THREE.IUniform<number>;
    uPeckPitch: THREE.IUniform<number>;
    uLightColor: THREE.IUniform<THREE.Color>;
    uAmbientColor: THREE.IUniform<THREE.Color>;
  };
  shadowUniforms: {
    uSwimPhase: THREE.IUniform<number>;
    uSwimAmp: THREE.IUniform<number>;
    uShadowOpacity: THREE.IUniform<number>;
  };
  dispose: () => void;
}

function koiHalfWidthProfile(t: number): number {
  // t = 0 (nose) -> 1 (tail peduncle)
  if (t < 0.22) {
    const s = t / 0.22;
    return 0.145 * Math.sin(s * Math.PI * 0.5);
  }
  const tailT = (t - 0.22) / 0.78;
  return 0.145 * Math.pow(1 - tailT * 0.88, 1.38);
}

function koiHalfHeightProfile(t: number): number {
  if (t < 0.25) {
    const s = t / 0.25;
    return 0.118 * Math.sin(s * Math.PI * 0.5);
  }
  const tailT = (t - 0.25) / 0.75;
  return 0.118 * Math.pow(1 - tailT * 0.82, 1.25);
}

/**
 * Tapered koi body aligned along local Z: +0.52 (head) -> -0.48 (tail), facing +Z.
 * Spine coordinate `aSpineT` (0 at nose -> 1 at tail tip) drives traveling sinusoidal swim wave.
 */
function buildKoiBodyGeometry(): THREE.BufferGeometry {
  const spineSegs = CONFIG.fish.spineSegments;
  const radialSegs = 14;
  const length = 0.96;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const spineTs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= spineSegs; i++) {
    const t = i / spineSegs; // 0 = nose, 1 = tail end
    const z = 0.48 - t * length;
    const rx = Math.max(0.004, koiHalfWidthProfile(t));
    const ry = Math.max(0.004, koiHalfHeightProfile(t));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs; // 0..1 around circumference, 0.5 = dorsal ridge
      // Start at belly (theta = -PI/2) -> side -> dorsal ridge (theta = +PI/2) -> other side -> belly
      const theta = -Math.PI * 0.5 + u * Math.PI * 2;
      const x = Math.cos(theta) * rx;
      // Slightly fuller dorsal arch
      const y = Math.sin(theta) * ry * (Math.sin(theta) > 0 ? 1.08 : 0.82);

      positions.push(x, y, z);
      const nx = Math.cos(theta) / rx;
      const ny = Math.sin(theta) / ry;
      const len = Math.hypot(nx, ny) || 1;
      normals.push(nx / len, ny / len, 0);
      uvs.push(u, t);
      spineTs.push(t);
    }
  }

  const ringStride = radialSegs + 1;
  for (let i = 0; i < spineSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = a + ringStride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSpineT', new THREE.Float32BufferAttribute(spineTs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFinsGeometry(): THREE.BufferGeometry {
  // Translucent caudal (tail) fin + left & right pectoral fins in one lightweight geometry
  const positions: number[] = [];
  const uvs: number[] = [];
  const spineTs: number[] = [];
  const indices: number[] = [];

  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    s0: number,
    s1: number,
    s2: number,
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number]
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2);
    uvs.push(...uv0, ...uv1, ...uv2);
    spineTs.push(s0, s1, s2);
    indices.push(base, base + 1, base + 2);
  };

  // Caudal tail fan (forked organic silhouette)
  pushTri([0, 0.015, -0.45], [-0.16, 0.04, -0.74], [-0.03, 0.01, -0.66], 0.94, 1.24, 1.15, [0.5, 0], [0, 1], [0.4, 0.8]);
  pushTri([0, 0.015, -0.45], [-0.03, 0.01, -0.66], [0.03, 0.01, -0.66], 0.94, 1.15, 1.15, [0.5, 0], [0.4, 0.8], [0.6, 0.8]);
  pushTri([0, 0.015, -0.45], [0.03, 0.01, -0.66], [0.16, 0.04, -0.74], 0.94, 1.15, 1.24, [0.5, 0], [0.6, 0.8], [1, 1]);

  // Left pectoral fin
  pushTri([-0.12, -0.02, 0.22], [-0.30, -0.04, 0.06], [-0.18, -0.03, -0.01], 0.28, 0.42, 0.48, [0, 0], [1, 0.5], [0.5, 1]);
  pushTri([-0.12, -0.02, 0.22], [-0.18, -0.03, -0.01], [-0.10, -0.02, 0.04], 0.28, 0.48, 0.42, [0, 0], [0.5, 1], [0.1, 0.9]);

  // Right pectoral fin
  pushTri([0.12, -0.02, 0.22], [0.18, -0.03, -0.01], [0.30, -0.04, 0.06], 0.28, 0.48, 0.42, [0, 0], [0.5, 1], [1, 0.5]);
  pushTri([0.12, -0.02, 0.22], [0.10, -0.02, 0.04], [0.18, -0.03, -0.01], 0.28, 0.42, 0.48, [0, 0], [0.1, 0.9], [0.5, 1]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSpineT', new THREE.Float32BufferAttribute(spineTs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const KOI_BODY_VERTEX = /* glsl */ `
  attribute float aSpineT;

  uniform float uSwimPhase;
  uniform float uSwimAmp;
  uniform float uPeckPitch;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying float vSpineT;

  void main() {
    vUv = uv;
    vSpineT = aSpineT;

    vec3 p = position;
    // Traveling sinusoidal spine wave (near zero at nose, increasing cleanly toward tail)
    float waveMask = smoothstep(0.06, 1.0, aSpineT);
    float bend = sin(aSpineT * 4.8 - uSwimPhase) * uSwimAmp * waveMask * waveMask;
    p.x += bend;

    // Gentle upward head tilt during feeding peck
    if (abs(uPeckPitch) > 0.001) {
      float noseWeight = clamp(1.0 - aSpineT * 1.4, 0.0, 1.0);
      p.y += uPeckPitch * noseWeight * 0.28;
    }

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const KOI_BODY_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform vec3 uLightColor;
  uniform vec3 uAmbientColor;

  varying vec2 vUv;
  varying vec3 vNormalWorld;

  void main() {
    vec3 albedo = texture2D(uMap, vUv).rgb;
    vec3 lightDir = normalize(vec3(0.42, 0.85, -0.32));
    float diff = max(dot(normalize(vNormalWorld), lightDir), 0.0);
    // Soft underwater diffuse + dorsal sheen
    float topMask = clamp(vNormalWorld.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 lit = albedo * (uAmbientColor * 0.68 + uLightColor * (0.28 + 0.68 * diff)) * (0.85 + 0.2 * topMask);
    gl_FragColor = vec4(lit, 1.0);
  }
`;

const KOI_FIN_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform vec3 uFinColor;
  uniform vec3 uLightColor;
  varying vec2 vUv;

  void main() {
    float edgeFade = 1.0 - smoothstep(0.35, 1.0, vUv.y);
    float alpha = 0.26 + 0.42 * edgeFade;
    vec3 col = uFinColor * (0.7 + 0.3 * uLightColor);
    gl_FragColor = vec4(col, alpha);
  }
`;

const SHADOW_VERTEX = /* glsl */ `
  uniform float uSwimPhase;
  uniform float uSwimAmp;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    // Plane local Z runs from +0.55 (head) to -0.65 (tail)
    float spineT = clamp((0.55 - p.z) / 1.2, 0.0, 1.0);
    float bend = sin(spineT * 4.8 - uSwimPhase) * uSwimAmp * spineT * spineT;
    p.x += bend;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const SHADOW_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uShadowOpacity;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * vec2(2.2, 1.75);
    // Taper silhouette gently toward tail (vUv.y near 0)
    float taper = mix(1.55, 0.85, smoothstep(0.1, 0.85, vUv.y));
    centered.x *= taper;
    float d = length(centered);
    float alpha = (1.0 - smoothstep(0.15, 0.95, d)) * uShadowOpacity;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(0.03, 0.08, 0.07, alpha);
  }
`;

export function createKoiMeshBundle(
  variant: KoiPatternVariant,
  seed: number,
  sharedBodyGeo: THREE.BufferGeometry,
  sharedFinGeo: THREE.BufferGeometry,
  sharedShadowGeo: THREE.BufferGeometry
): KoiMeshBundle {
  const root = new THREE.Group();
  const texture = createKoiPatternTexture(variant, seed);

  const uniforms = {
    uSwimPhase: { value: 0 },
    uSwimAmp: { value: CONFIG.fish.swimWaveAmpBase },
    uPeckPitch: { value: 0 },
    uLightColor: { value: new THREE.Color(CONFIG.presets.day.keyLightHex) },
    uAmbientColor: { value: new THREE.Color(CONFIG.presets.day.ambientLightHex) },
  };

  const bodyMat = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      uMap: { value: texture },
    },
    vertexShader: KOI_BODY_VERTEX,
    fragmentShader: KOI_BODY_FRAGMENT,
    toneMapped: true,
  });

  const finColorHex =
    variant === 'ogon' ? '#e7c97a' : variant === 'showa' ? '#2c2b29' : '#f4efe6';
  const finMat = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      uFinColor: { value: new THREE.Color(finColorHex) },
    },
    vertexShader: KOI_BODY_VERTEX,
    fragmentShader: KOI_FIN_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });

  const bodyMesh = new THREE.Mesh(sharedBodyGeo, bodyMat);
  const finMesh = new THREE.Mesh(sharedFinGeo, finMat);
  root.add(bodyMesh, finMesh);

  const shadowUniforms = {
    uSwimPhase: { value: 0 },
    uSwimAmp: { value: CONFIG.fish.swimWaveAmpBase },
    uShadowOpacity: { value: CONFIG.fish.shadowOpacity },
  };
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: shadowUniforms,
    vertexShader: SHADOW_VERTEX,
    fragmentShader: SHADOW_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(sharedShadowGeo, shadowMat);

  const dispose = () => {
    texture.dispose();
    bodyMat.dispose();
    finMat.dispose();
    shadowMat.dispose();
  };

  return {
    root,
    shadowMesh,
    uniforms,
    shadowUniforms,
    dispose,
  };
}

export function createSharedKoiGeometries(): {
  bodyGeo: THREE.BufferGeometry;
  finGeo: THREE.BufferGeometry;
  shadowGeo: THREE.BufferGeometry;
  dispose: () => void;
} {
  const bodyGeo = buildKoiBodyGeometry();
  const finGeo = buildFinsGeometry();
  const shadowGeo = new THREE.PlaneGeometry(0.62, 1.24, 4, 10);
  shadowGeo.rotateX(-Math.PI / 2);

  return {
    bodyGeo,
    finGeo,
    shadowGeo,
    dispose: () => {
      bodyGeo.dispose();
      finGeo.dispose();
      shadowGeo.dispose();
    },
  };
}
