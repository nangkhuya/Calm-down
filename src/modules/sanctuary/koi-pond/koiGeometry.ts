import * as THREE from 'three';
import { CONFIG, KOI_CONFIG } from './koiConfig.ts';
import { createKoiPatternAtlas, type KoiPatternAtlas } from './koiTextures.ts';

export interface KoiInstancedSystem {
  fishGroup: THREE.Group;
  shadowGroup: THREE.Group;
  bodyInstanced: THREE.InstancedMesh;
  finInstanced: THREE.InstancedMesh;
  shadowInstanced: THREE.InstancedMesh;
  atlas: KoiPatternAtlas;
  bodySwimA: THREE.InstancedBufferAttribute;
  finSwimA: THREE.InstancedBufferAttribute;
  finSwimB: THREE.InstancedBufferAttribute;
  shadowSwimA: THREE.InstancedBufferAttribute;
  shadowOpacityAttr: THREE.InstancedBufferAttribute;
  sharedUniforms: {
    uLightColor: THREE.IUniform<THREE.Color>;
    uAmbientColor: THREE.IUniform<THREE.Color>;
    uWavelength: THREE.IUniform<number>;
    uBodyLength: THREE.IUniform<number>;
    uHeadPivotS: THREE.IUniform<number>;
  };
  dispose: () => void;
}

/**
 * Koi top-view half-width profile (in BL units) along normalized spine s in [0, 1]:
 * - Rounded blunt snout (0 -> 0.30)
 * - Widest ~0.22 BL full width (0.11 BL half-width) at 28–32% from nose
 * - Smooth taper to caudal peduncle ~0.05 BL full width (0.025 BL half-width) at 72%
 * - Taper to tail base ~0.032 BL full width at 100%
 */
export function koiHalfWidthBL(s: number): number {
  const peakS = KOI_CONFIG.geometry.peakWidthS;
  const maxR = KOI_CONFIG.geometry.maxWidthBL * 0.5; // 0.11
  const pedS = KOI_CONFIG.geometry.peduncleS; // 0.72
  const pedR = KOI_CONFIG.geometry.peduncleWidthBL * 0.5; // 0.025
  const tipR = KOI_CONFIG.geometry.tailTipWidthBL * 0.5; // 0.016

  if (s <= peakS) {
    const u = Math.max(0, s / peakS);
    return Math.max(0.0022, maxR * Math.pow(Math.sin(u * Math.PI * 0.5), 0.62));
  }
  if (s <= pedS) {
    const t = (s - peakS) / (pedS - peakS);
    const t2 = t * t;
    const t3 = t2 * t;
    // Cubic Hermite: zero slope at peakS, smooth inward taper at pedS
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return maxR * h00 + pedR * h01 + -0.04 * h11;
  }
  const t = Math.min(1, (s - pedS) / (1 - pedS));
  const smooth = t * t * (3 - 2 * t);
  return pedR + (tipR - pedR) * smooth;
}

/**
 * Koi half-height profile (in BL units): ~0.85 of width on main body,
 * slightly flatter on the head ("đầu tròn hơi dẹt"), slightly taller laterally at tail peduncle.
 */
export function koiHalfHeightBL(s: number): number {
  const rx = koiHalfWidthBL(s);
  const ratio = KOI_CONFIG.geometry.heightToWidthRatio;
  if (s < 0.25) {
    const t = s / 0.25;
    const headFlat = 0.76 + 0.24 * (t * t * (3 - 2 * t));
    return rx * ratio * headFlat;
  }
  if (s > 0.7) {
    const t = (s - 0.7) / 0.3;
    return rx * (ratio + 0.32 * t);
  }
  return rx * ratio;
}

/**
 * Builds 1 unified oval-cross-section koi body mesh:
 * 28 longitudinal segments x 10 radial rings = 560 triangles.
 * Local Z = 0 is placed at s = 0.20 (head/shoulders pivot) so heading rotates around the head.
 */
export function buildKoiBodyGeometry(): THREE.BufferGeometry {
  const spineSegs = KOI_CONFIG.geometry.bodyLengthSegments; // 28
  const radialSegs = KOI_CONFIG.geometry.bodyRadialSegments; // 10
  const length = KOI_CONFIG.geometry.baseBodyLength; // 1.0
  const headPivotS = KOI_CONFIG.geometry.headPivotS; // 0.20

  const positions: number[] = [];
  const uvs: number[] = [];
  const spineSs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= spineSegs; i++) {
    const s = i / spineSegs;
    const z = (headPivotS - s) * length;
    const rx = koiHalfWidthBL(s);
    const ry = koiHalfHeightBL(s);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      // u = 0 belly -> 0.25 +X side -> 0.5 dorsal ridge -> 0.75 -X side -> 1.0 belly
      const theta = -Math.PI * 0.5 + u * Math.PI * 2;
      const x = Math.cos(theta) * rx;
      const sinT = Math.sin(theta);
      const y = sinT * ry * (sinT > 0 ? 1.05 : 0.88);

      positions.push(x, y, z);
      uvs.push(u, s);
      spineSs.push(s);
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSpineS', new THREE.Float32BufferAttribute(spineSs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld seam normals between j = 0 and j = radialSegs along belly
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i <= spineSegs; i++) {
    const i0 = i * ringStride;
    const i1 = i0 + radialSegs;
    const nx = normAttr.getX(i0) + normAttr.getX(i1);
    const ny = normAttr.getY(i0) + normAttr.getY(i1);
    const nz = normAttr.getZ(i0) + normAttr.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;

  return geo;
}

/**
 * Builds all fins into one lightweight BufferGeometry (144 triangles total):
 * - Bilobed Caudal tail fan (6x4 = 48 tris)
 * - 2 Pectoral fins at 22% body (4x3 x 2 = 48 tris)
 * - 2 Pelvic fins at 48% body (3x2 x 2 = 24 tris)
 * - 1 Dorsal fin along 34%-64% spine (6x2 = 24 tris)
 */
export function buildKoiFinsGeometry(): THREE.BufferGeometry {
  const L = KOI_CONFIG.geometry.baseBodyLength;
  const pivotS = KOI_CONFIG.geometry.headPivotS;

  const positions: number[] = [];
  const uvs: number[] = [];
  const spineSs: number[] = [];
  const finParts: number[] = [];
  const finCoords: number[] = []; // (uReach 0..1, vEdge -1..1)
  const finHinges: number[] = []; // (hx, hy, hz)
  const finHingeSs: number[] = [];
  const indices: number[] = [];

  const pushVertex = (
    x: number,
    y: number,
    z: number,
    s: number,
    part: number,
    uReach: number,
    vEdge: number,
    hx: number,
    hy: number,
    hz: number,
    hingeS: number
  ): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    uvs.push(uReach, vEdge * 0.5 + 0.5);
    spineSs.push(s);
    finParts.push(part);
    finCoords.push(uReach, vEdge);
    finHinges.push(hx, hy, hz);
    finHingeSs.push(hingeS);
    return idx;
  };

  // 1. Caudal fin (6 span segs x 4 length segs = 48 tris), part = 0
  {
    const spanSegs = KOI_CONFIG.geometry.caudalSegmentsSpan; // 6
    const lenSegs = KOI_CONFIG.geometry.caudalSegmentsLength; // 4
    const maxLen = KOI_CONFIG.geometry.caudalLengthBL; // 0.22
    const halfWidth = KOI_CONFIG.geometry.caudalWidthBL * 0.5; // 0.15
    const hingeS = 1.0;
    const hz = (pivotS - hingeS) * L;
    const base = positions.length / 3;

    for (let iu = 0; iu <= lenSegs; iu++) {
      const uReach = iu / lenSegs; // 0 at peduncle -> 1 at tail trailing edge
      for (let iv = 0; iv <= spanSegs; iv++) {
        const vEdge = (iv / spanSegs) * 2 - 1; // -1 .. +1
        const absV = Math.abs(vEdge);

        // Two rounded bilobed lobes peaking around |v| = 0.65, forked notch at center
        const lobeCurve = 0.52 + 0.48 * Math.pow(Math.sin(absV * Math.PI * 0.78), 1.05);
        const reach = maxLen * lobeCurve * uReach;
        const s = hingeS + reach / L;
        const z = hz - reach;

        const rootHalfX = koiHalfWidthBL(1.0) * 0.45;
        const tipHalfX = halfWidth * (0.28 + 0.72 * Math.sin(absV * Math.PI * 0.5));
        const x = Math.sign(vEdge) * (rootHalfX + (tipHalfX - rootHalfX) * Math.pow(uReach, 0.78)) * Math.max(absV, 0.001);
        const y = (absV * 0.048 - (1 - absV) * 0.014) * uReach + 0.004;

        pushVertex(x, y, z, s, 0, uReach, vEdge, 0, 0, hz, hingeS);
      }
    }

    const stride = spanSegs + 1;
    for (let iu = 0; iu < lenSegs; iu++) {
      for (let iv = 0; iv < spanSegs; iv++) {
        const a = base + iu * stride + iv;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  // Helper for rounded paddle-fan lateral fins (pectoral & pelvic)
  const addLateralFan = (
    partId: number,
    sideSign: 1 | -1,
    hingeS: number,
    yOffset: number,
    insetFactor: number,
    reachLen: number,
    chordSpan: number,
    sweepBack: number,
    segOut: number,
    segChord: number
  ) => {
    const hx = sideSign * koiHalfWidthBL(hingeS) * insetFactor;
    const hy = yOffset;
    const hz = (pivotS - hingeS) * L;
    const base = positions.length / 3;

    for (let iu = 0; iu <= segOut; iu++) {
      const uReach = iu / segOut; // 0 at body hinge -> 1 at outer fin margin
      for (let iv = 0; iv <= segChord; iv++) {
        const vEdge = (iv / segChord) * 2 - 1; // -1 = leading edge, +1 = trailing edge
        // Rounded fan envelope (widest in middle, curved leading/trailing margins)
        const roundEdge = Math.sqrt(Math.max(0.08, 1 - vEdge * vEdge * 0.65));
        const rOut = reachLen * uReach * roundEdge;
        const lateralX = sideSign * rOut * (0.92 - 0.18 * vEdge);
        const chordZ =
          -uReach * sweepBack * (0.65 + 0.35 * vEdge) -
          vEdge * chordSpan * (0.16 + 0.84 * Math.pow(uReach, 0.72));
        const droopY = -uReach * reachLen * 0.14 + (1 - Math.abs(vEdge)) * uReach * 0.012;

        const x = hx + lateralX;
        const y = hy + droopY;
        const z = hz + chordZ;
        const s = hingeS - chordZ / L;

        pushVertex(x, y, z, s, partId, uReach, vEdge, hx, hy, hz, hingeS);
      }
    }

    const stride = segChord + 1;
    for (let iu = 0; iu < segOut; iu++) {
      for (let iv = 0; iv < segChord; iv++) {
        const a = base + iu * stride + iv;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        if (sideSign > 0) {
          indices.push(a, b, d);
          indices.push(b, c, d);
        } else {
          indices.push(a, d, b);
          indices.push(b, d, c);
        }
      }
    }
  };

  // 2. Pectoral fins (4x3 each = 48 tris total) at 22% body
  addLateralFan(
    1,
    1,
    KOI_CONFIG.geometry.pectoralHingeS,
    -0.024,
    0.86,
    KOI_CONFIG.geometry.pectoralLengthBL,
    0.095,
    0.075,
    4,
    3
  );
  addLateralFan(
    2,
    -1,
    KOI_CONFIG.geometry.pectoralHingeS,
    -0.024,
    0.86,
    KOI_CONFIG.geometry.pectoralLengthBL,
    0.095,
    0.075,
    4,
    3
  );

  // 3. Pelvic fins (3x2 each = 24 tris total) at 48% body
  addLateralFan(
    3,
    1,
    KOI_CONFIG.geometry.pelvicHingeS,
    -0.052,
    0.66,
    KOI_CONFIG.geometry.pelvicLengthBL,
    0.055,
    0.055,
    3,
    2
  );
  addLateralFan(
    4,
    -1,
    KOI_CONFIG.geometry.pelvicHingeS,
    -0.052,
    0.66,
    KOI_CONFIG.geometry.pelvicLengthBL,
    0.055,
    0.055,
    3,
    2
  );

  // 4. Dorsal fin (6 along spine x 2 vertical = 24 tris), part = 5
  {
    const segLen = 6;
    const segH = 2;
    const startS = KOI_CONFIG.geometry.dorsalStartS; // 0.34
    const dorsalSpanS = KOI_CONFIG.geometry.dorsalLengthBL / L; // 0.30
    const maxH = KOI_CONFIG.geometry.dorsalHeightBL; // 0.105
    const base = positions.length / 3;

    for (let ih = 0; ih <= segH; ih++) {
      const uReach = ih / segH; // 0 at dorsal ridge -> 1 at upper crest
      for (let il = 0; il <= segLen; il++) {
        const t = il / segLen; // 0 front -> 1 rear
        const vEdge = t * 2 - 1;
        const s = startS + t * dorsalSpanS;
        const ridgeY = koiHalfHeightBL(s) * 0.94;
        // Graceful curved sail silhouette rising smoothly from front and trailing softly back
        const crestShape = Math.sin(t * Math.PI * 0.88 + 0.18);
        const h = maxH * uReach * crestShape;
        const sweepZ = -uReach * 0.035 * (0.4 + 0.6 * t);
        const z = (pivotS - s) * L + sweepZ;
        const y = ridgeY + h;

        pushVertex(0, y, z, s, 5, uReach, vEdge, 0, ridgeY, (pivotS - s) * L, s);
      }
    }

    const stride = segLen + 1;
    for (let ih = 0; ih < segH; ih++) {
      for (let il = 0; il < segLen; il++) {
        const a = base + ih * stride + il;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSpineS', new THREE.Float32BufferAttribute(spineSs, 1));
  geo.setAttribute('aFinPart', new THREE.Float32BufferAttribute(finParts, 1));
  geo.setAttribute('aFinCoord', new THREE.Float32BufferAttribute(finCoords, 2));
  geo.setAttribute('aFinHinge', new THREE.Float32BufferAttribute(finHinges, 3));
  geo.setAttribute('aFinHingeS', new THREE.Float32BufferAttribute(finHingeSs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const SPINE_DEFORM_GLSL = /* glsl */ `
  void evalSpineDeform(
    float s,
    float phase,
    float aMax,
    float kappa,
    float wavelength,
    out float xOff,
    out float dxDs
  ) {
    float sClamp = clamp(s, 0.0, 1.0);
    float amp = aMax * (0.08 + 0.12 * sClamp + 0.80 * sClamp * sClamp);
    float dAmp = (s < 1.0 && s > 0.0) ? aMax * (0.12 + 1.60 * sClamp) : 0.0;
    float k = 6.2831853 / max(wavelength, 0.1);
    float arg = k * s - phase;
    float waveX = amp * sin(arg);
    float dWaveX = dAmp * sin(arg) + amp * k * cos(arg);

    float d = max(s - 0.15, 0.0);
    float turnX = 0.5 * kappa * d * d;
    float dTurnX = kappa * d;

    xOff = waveX + turnX;
    dxDs = dWaveX + dTurnX;
  }

  float evalInvArcStretch(
    float s,
    float phase,
    float aMax,
    float kappa,
    float wavelength,
    float bodyLen
  ) {
    float xDummy;
    float dMid;
    float dCur;
    evalSpineDeform(s * 0.5, phase, aMax, kappa, wavelength, xDummy, dMid);
    evalSpineDeform(s, phase, aMax, kappa, wavelength, xDummy, dCur);
    float sMid = dMid / max(bodyLen, 0.1);
    float sCur = dCur / max(bodyLen, 0.1);
    return inversesqrt(1.0 + 0.45 * (sMid * sMid + sCur * sCur));
  }
`;

const KOI_BODY_VERTEX = /* glsl */ `
  attribute float aSpineS;
  attribute vec4 aSwimA;    // (phase, aMax, kappa, finFlapPhase)
  attribute vec4 aAtlasRect;

  uniform float uWavelength;
  uniform float uBodyLength;
  uniform float uHeadPivotS;

  varying vec2 vAtlasUv;
  varying vec2 vBodyUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  ${SPINE_DEFORM_GLSL}

  void main() {
    vBodyUv = uv;
    vAtlasUv = aAtlasRect.xy + uv * aAtlasRect.zw;

    float phase = aSwimA.x;
    float aMax = aSwimA.y;
    float kappa = aSwimA.z;

    float xOff;
    float dxDs;
    evalSpineDeform(aSpineS, phase, aMax, kappa, uWavelength, xOff, dxDs);
    float invStretch = evalInvArcStretch(aSpineS, phase, aMax, kappa, uWavelength, uBodyLength);

    vec3 tangentFwd = normalize(vec3(-dxDs, 0.0, max(uBodyLength, 0.1)));
    vec3 localX = vec3(tangentFwd.z, 0.0, -tangentFwd.x);

    float spineZ = (uHeadPivotS - aSpineS * invStretch) * uBodyLength;
    vec3 deformedPos = vec3(xOff, 0.0, spineZ) + localX * position.x + vec3(0.0, position.y, 0.0);
    vec3 deformedNormal = normalize(
      localX * normal.x + vec3(0.0, normal.y, 0.0) + tangentFwd * normal.z
    );

    #ifdef USE_INSTANCING
      vec4 worldPos = modelMatrix * instanceMatrix * vec4(deformedPos, 1.0);
      vNormalWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * deformedNormal);
    #else
      vec4 worldPos = modelMatrix * vec4(deformedPos, 1.0);
      vNormalWorld = normalize(mat3(modelMatrix) * deformedNormal);
    #endif

    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const KOI_BODY_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uAtlas;
  uniform vec3 uLightColor;
  uniform vec3 uAmbientColor;

  varying vec2 vAtlasUv;
  varying vec2 vBodyUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec3 albedo = texture2D(uAtlas, vAtlasUv).rgb;
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(vec3(0.42, 0.85, -0.32));

    float diff = max(dot(N, lightDir), 0.0);
    float topMask = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    // Subtle iridescent scale highlight via grazing Fresnel
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
    float scaleShimmer = 0.84 + 0.16 * sin(vBodyUv.y * 155.0) * sin(vBodyUv.x * 64.0);
    float highlight = fresnel * topMask * scaleShimmer * 0.24;

    vec3 lit = albedo * (uAmbientColor * 0.68 + uLightColor * (0.30 + 0.66 * diff)) * (0.86 + 0.18 * topMask);
    lit += uLightColor * highlight;

    gl_FragColor = vec4(lit, 1.0);
  }
`;

const KOI_FIN_VERTEX = /* glsl */ `
  attribute float aSpineS;
  attribute float aFinPart;
  attribute vec2 aFinCoord;
  attribute vec3 aFinHinge;
  attribute float aFinHingeS;

  attribute vec4 aSwimA;     // (phase, aMax, kappa, finFlapPhase)
  attribute vec4 aSwimB;     // (spreadPosX, spreadNegX, burstTuck, finScale)
  attribute vec3 aFinColor;

  uniform float uWavelength;
  uniform float uBodyLength;
  uniform float uHeadPivotS;
  uniform float uCaudalLag;
  uniform float uPectoralIdleAmp;

  varying vec2 vFinCoord;
  varying float vFinPart;
  varying vec3 vFinColor;
  varying vec3 vNormalWorld;

  ${SPINE_DEFORM_GLSL}

  void main() {
    vFinCoord = aFinCoord;
    vFinPart = aFinPart;
    vFinColor = aFinColor;

    float phase = aSwimA.x;
    float aMax = aSwimA.y;
    float kappa = aSwimA.z;
    float finFlapPhase = aSwimA.w;

    float spreadPosX = aSwimB.x;
    float spreadNegX = aSwimB.y;
    float burstTuck = aSwimB.z;
    float finScale = max(aSwimB.w, 0.5);

    float uReach = aFinCoord.x;
    float vEdge = aFinCoord.y;

    vec3 localArm = position - aFinHinge;
    float effS = aFinHingeS;
    float effPhase = phase;
    float extraX = 0.0;
    vec3 rotNorm = normal;

    if (aFinPart < 0.5) {
      // Caudal tail fan: phase lag +0.5 rad from body wave + 2nd-order trailing-edge flutter
      localArm *= finScale;
      effS = aFinHingeS + (aSpineS - aFinHingeS) * finScale;
      effPhase = phase - uCaudalLag * uReach;
      float k = 6.2831853 / max(uWavelength, 0.1);
      extraX = sin(k * effS * 1.35 - phase * 2.0 + vEdge * 1.5) * uReach * uReach * 0.022 * (0.4 + aMax * 5.0);
    } else if (aFinPart < 2.5) {
      // Pectoral fins (part 1 = +X side, part 2 = -X side)
      float sideSign = (aFinPart < 1.5) ? 1.0 : -1.0;
      float spreadMod = (aFinPart < 1.5) ? spreadPosX : spreadNegX;
      localArm *= finScale;

      float flap = sin(finFlapPhase) * uPectoralIdleAmp * (1.0 - burstTuck * 0.82);
      float sweep = sideSign * (flap + spreadMod - burstTuck * 0.72);
      float scullY = sin(finFlapPhase - uReach * 1.1) * 0.018 * uReach * (1.0 - burstTuck * 0.7);

      // Rotate localArm in XZ around shoulder hinge
      float cs = cos(sweep);
      float sn = sin(sweep);
      float rx = localArm.x * cs + localArm.z * sn;
      float rz = -localArm.x * sn + localArm.z * cs;
      localArm.x = rx;
      localArm.z = rz;
      localArm.y += scullY;

      rotNorm = vec3(normal.x * cs + normal.z * sn, normal.y, -normal.x * sn + normal.z * cs);
      effS = aFinHingeS;
    } else if (aFinPart < 4.5) {
      // Pelvic fins (part 3 = +X side, part 4 = -X side)
      float sideSign = (aFinPart < 3.5) ? 1.0 : -1.0;
      localArm *= mix(1.0, finScale, 0.65);
      float sweep = sideSign * (sin(finFlapPhase + 0.9) * 0.14 - burstTuck * 0.42);
      float cs = cos(sweep);
      float sn = sin(sweep);
      localArm = vec3(localArm.x * cs + localArm.z * sn, localArm.y, -localArm.x * sn + localArm.z * cs);
      effS = aFinHingeS;
    } else {
      // Dorsal fin (part 5)
      localArm.y *= mix(1.0, finScale, 0.55);
      localArm.z *= mix(1.0, finScale, 0.25);
      effS = aSpineS;
      float k = 6.2831853 / max(uWavelength, 0.1);
      extraX = sin(k * effS - phase - 0.35) * uReach * aMax * 0.28;
    }

    float xOff;
    float dxDs;
    evalSpineDeform(effS, effPhase, aMax, kappa, uWavelength, xOff, dxDs);
    float invStretch = evalInvArcStretch(effS, effPhase, aMax, kappa, uWavelength, uBodyLength);

    vec3 tangentFwd = normalize(vec3(-dxDs, 0.0, max(uBodyLength, 0.1)));
    vec3 localX = vec3(tangentFwd.z, 0.0, -tangentFwd.x);

    float spineZ = (uHeadPivotS - effS * invStretch) * uBodyLength;
    float armZ = (aFinPart < 0.5) ? 0.0 : localArm.z;
    vec3 anchorOffset = vec3(aFinHinge.x + localArm.x + extraX, aFinHinge.y + localArm.y, armZ);

    vec3 deformedPos =
      vec3(xOff, 0.0, spineZ) +
      localX * anchorOffset.x +
      vec3(0.0, anchorOffset.y, 0.0) +
      tangentFwd * anchorOffset.z;

    vec3 deformedNormal = normalize(
      localX * rotNorm.x + vec3(0.0, rotNorm.y, 0.0) + tangentFwd * rotNorm.z
    );

    #ifdef USE_INSTANCING
      vec4 worldPos = modelMatrix * instanceMatrix * vec4(deformedPos, 1.0);
      vNormalWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * deformedNormal);
    #else
      vec4 worldPos = modelMatrix * vec4(deformedPos, 1.0);
      vNormalWorld = normalize(mat3(modelMatrix) * deformedNormal);
    #endif

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const KOI_FIN_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform vec3 uLightColor;
  uniform vec3 uAmbientColor;
  uniform float uFinAlphaBase;

  varying vec2 vFinCoord;
  varying float vFinPart;
  varying vec3 vFinColor;
  varying vec3 vNormalWorld;

  void main() {
    float uReach = vFinCoord.x;
    float vEdge = abs(vFinCoord.y);

    // Soft feathered fade toward outer fin margin and lateral edges (zero sharp triangles)
    float outerFade = 1.0 - smoothstep(0.32, 1.0, uReach);
    float sideFade = 1.0 - smoothstep(0.58, 1.0, vEdge);
    float rays = 0.88 + 0.12 * cos(vFinCoord.y * 20.0);

    float alpha = uFinAlphaBase * outerFade * sideFade * rays;
    if (alpha < 0.012) discard;

    vec3 N = normalize(vNormalWorld);
    float topMask = clamp(abs(N.y) * 0.45 + 0.55, 0.0, 1.0);
    vec3 lit = vFinColor * (uAmbientColor * 0.55 + uLightColor * 0.55) * topMask;

    gl_FragColor = vec4(lit, alpha);
  }
`;

const SHADOW_VERTEX = /* glsl */ `
  attribute vec4 aSwimA;      // (phase, aMax, kappa, unused)
  attribute float aShadowAlpha;

  uniform float uWavelength;
  uniform float uBodyLength;
  uniform float uHeadPivotS;

  varying vec2 vUv;
  varying float vShadowAlpha;

  ${SPINE_DEFORM_GLSL}

  void main() {
    vUv = uv;
    vShadowAlpha = aShadowAlpha;

    // Shadow plane local Z runs from +0.28 (head) to -1.04 (tail)
    float s = clamp((uHeadPivotS * uBodyLength - position.z) / max(uBodyLength, 0.1), 0.0, 1.25);
    float xOff;
    float dxDs;
    evalSpineDeform(s, aSwimA.x, aSwimA.y, aSwimA.z, uWavelength, xOff, dxDs);

    vec3 p = position;
    p.x += xOff;

    #ifdef USE_INSTANCING
      vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
    #else
      vec4 worldPos = modelMatrix * vec4(p, 1.0);
    #endif

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SHADOW_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying float vShadowAlpha;

  void main() {
    vec2 centered = (vUv - 0.5) * vec2(2.2, 1.75);
    float taper = mix(1.6, 0.85, smoothstep(0.12, 0.85, vUv.y));
    centered.x *= taper;
    float d = length(centered);
    float alpha = (1.0 - smoothstep(0.15, 0.95, d)) * vShadowAlpha;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(0.03, 0.08, 0.07, alpha);
  }
`;

export function createKoiInstancedSystem(maxFishCount: number): KoiInstancedSystem {
  const roster = KOI_CONFIG.roster;
  const atlas = createKoiPatternAtlas(roster);

  const bodyGeo = buildKoiBodyGeometry();
  const finGeo = buildKoiFinsGeometry();
  const shadowGeo = new THREE.PlaneGeometry(0.62, 1.32, 4, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  // Shift shadow center so head aligns near +0.28 and tail near -1.04
  shadowGeo.translate(0, 0, -0.38);

  const bodySwimA = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount * 4), 4);
  const atlasRectAttr = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount * 4), 4);

  const finSwimA = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount * 4), 4);
  const finSwimB = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount * 4), 4);
  const finColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount * 3), 3);

  const shadowSwimA = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount * 4), 4);
  const shadowOpacityAttr = new THREE.InstancedBufferAttribute(new Float32Array(maxFishCount), 1);

  bodySwimA.setUsage(THREE.DynamicDrawUsage);
  finSwimA.setUsage(THREE.DynamicDrawUsage);
  finSwimB.setUsage(THREE.DynamicDrawUsage);
  shadowSwimA.setUsage(THREE.DynamicDrawUsage);
  shadowOpacityAttr.setUsage(THREE.DynamicDrawUsage);

  const tmpColor = new THREE.Color();
  for (let i = 0; i < maxFishCount; i++) {
    const tile = atlas.tiles[i % atlas.tiles.length];
    atlasRectAttr.setXYZW(i, tile.uvRect[0], tile.uvRect[1], tile.uvRect[2], tile.uvRect[3]);
    tmpColor.set(tile.finColorHex);
    finColorAttr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    shadowOpacityAttr.setX(i, CONFIG.fish.shadowOpacity);
  }
  atlasRectAttr.needsUpdate = true;
  finColorAttr.needsUpdate = true;
  shadowOpacityAttr.needsUpdate = true;

  bodyGeo.setAttribute('aSwimA', bodySwimA);
  bodyGeo.setAttribute('aAtlasRect', atlasRectAttr);

  finGeo.setAttribute('aSwimA', finSwimA);
  finGeo.setAttribute('aSwimB', finSwimB);
  finGeo.setAttribute('aFinColor', finColorAttr);

  shadowGeo.setAttribute('aSwimA', shadowSwimA);
  shadowGeo.setAttribute('aShadowAlpha', shadowOpacityAttr);

  const sharedUniforms = {
    uLightColor: { value: new THREE.Color(CONFIG.presets.day.keyLightHex) },
    uAmbientColor: { value: new THREE.Color(CONFIG.presets.day.ambientLightHex) },
    uWavelength: { value: KOI_CONFIG.swim.wavelengthBL },
    uBodyLength: { value: KOI_CONFIG.geometry.baseBodyLength },
    uHeadPivotS: { value: KOI_CONFIG.geometry.headPivotS },
  };

  const bodyMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uAtlas: { value: atlas.texture },
    },
    vertexShader: KOI_BODY_VERTEX,
    fragmentShader: KOI_BODY_FRAGMENT,
    toneMapped: true,
  });

  const finMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uCaudalLag: { value: KOI_CONFIG.swim.caudalPhaseLagRad },
      uPectoralIdleAmp: { value: KOI_CONFIG.swim.pectoralIdleAmpRad },
      uFinAlphaBase: { value: KOI_CONFIG.geometry.finAlphaBase },
    },
    vertexShader: KOI_FIN_VERTEX,
    fragmentShader: KOI_FIN_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });

  const shadowMat = new THREE.ShaderMaterial({
    uniforms: {
      uWavelength: sharedUniforms.uWavelength,
      uBodyLength: sharedUniforms.uBodyLength,
      uHeadPivotS: sharedUniforms.uHeadPivotS,
    },
    vertexShader: SHADOW_VERTEX,
    fragmentShader: SHADOW_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });

  const bodyInstanced = new THREE.InstancedMesh(bodyGeo, bodyMat, maxFishCount);
  const finInstanced = new THREE.InstancedMesh(finGeo, finMat, maxFishCount);
  const shadowInstanced = new THREE.InstancedMesh(shadowGeo, shadowMat, maxFishCount);

  bodyInstanced.frustumCulled = false;
  finInstanced.frustumCulled = false;
  shadowInstanced.frustumCulled = false;
  bodyInstanced.renderOrder = 1;
  finInstanced.renderOrder = 2;

  const fishGroup = new THREE.Group();
  fishGroup.add(bodyInstanced, finInstanced);

  const shadowGroup = new THREE.Group();
  shadowGroup.add(shadowInstanced);

  return {
    fishGroup,
    shadowGroup,
    bodyInstanced,
    finInstanced,
    shadowInstanced,
    atlas,
    bodySwimA,
    finSwimA,
    finSwimB,
    shadowSwimA,
    shadowOpacityAttr,
    sharedUniforms,
    dispose: () => {
      atlas.dispose();
      bodyGeo.dispose();
      finGeo.dispose();
      shadowGeo.dispose();
      bodyMat.dispose();
      finMat.dispose();
      shadowMat.dispose();
    },
  };
}
