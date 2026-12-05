import * as THREE from 'three';
import {
  MEADOW_CELL_STEP,
  MEADOW_HALF_SPAN,
  OVERGROWTH_CELL_COUNT,
  OVERGROWTH_GRID_SIZE,
  createSeededRng,
  getCellWorldCenter,
  sampleWeedPatchNoise,
  worldToCellIndex,
} from './gardenOvergrowth.ts';

/** Top surface of meadowMesh (position.y 0.09 + bevelThickness 0.04) */
export const MEADOW_TOP_Y = 0.13;
/** Slightly embedded root Y so zero weed blades ever float above the meadow */
const WEED_ROOT_Y = 0.118;
/** Top surface of stone plinth rim (position.y 0.0 + bevelThickness 0.05) */
const PLINTH_RIM_TOP_Y = 0.05;

/** Plot positions matching PLOT_COORDS in GardenCanvas3D.tsx (soft feather around planted pots) */
const SOFT_PLOT_CENTERS: ReadonlyArray<readonly [number, number]> = [
  [-2.15, -1.45],
  [-0.72, -1.65],
  [0.75, -1.55],
  [2.15, -1.25],
  [-2.1, 1.2],
  [-0.7, 1.45],
  [0.85, 1.35],
  [2.2, 1.05],
];

/** Resting position of the 3D garden shears on the front-right cream stone rim */
const SHEARS_REST_X = 3.74;
const SHEARS_REST_Y = PLINTH_RIM_TOP_Y + 0.075;
const SHEARS_REST_Z = 0.15;
const SHEARS_REST_YAW = 0.08;

/** Default mowing radius in world units (generous & satisfying on desktop & mobile touch) */
export const DEFAULT_TRIM_RADIUS = 0.88;

// Pre-allocated scratch math objects — ZERO GC inside animation or pointer loops
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _color = new THREE.Color();
const _baseLightTint = new THREE.Color(0xffffff);
const _baseDarkTint = new THREE.Color(0x889d8b);

interface WindUniforms {
  uTime: { value: number };
  uWindAmp: { value: number };
}

/**
 * Injects GPU rolling-meadow breeze sway into MeshStandardMaterial via onBeforeCompile.
 * Zero per-frame CPU matrix updates when weeds are swaying idly.
 */
function applyMeadowWindShader(
  material: THREE.MeshStandardMaterial,
  uniforms: WindUniforms,
  swayScale = 1.0
): void {
  const key = `meadow-weed-wind-v1-${swayScale.toFixed(2)}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindAmp = uniforms.uWindAmp;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uWindAmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float weedH = max(transformed.y, 0.0);
float bendFactor = pow(weedH, 1.55) * uWindAmp * ${swayScale.toFixed(3)};
float wx = 0.0;
float wz = 0.0;
#ifdef USE_INSTANCING
wx = instanceMatrix[3].x;
wz = instanceMatrix[3].z;
#endif
float primaryWave = sin(uTime * 1.48 + wx * 0.72 + wz * 0.56);
float gustWave = cos(uTime * 2.65 + wx * 1.62 - wz * 1.18) * 0.34;
float swayX = (primaryWave + gustWave) * 0.14 * bendFactor;
float swayZ = (cos(uTime * 1.24 + wz * 0.78 - wx * 0.42) + gustWave * 0.5) * 0.095 * bendFactor;
transformed.x += swayX;
transformed.z += swayZ;
transformed.y -= (swayX * swayX + swayZ * swayZ) * 0.38;`
      );
  };
}

/** Builds a curved, tapered, V-creased 5-segment wild grass blade with root-to-tip vertex colors */
function buildWildGrassBladeGeometry(): THREE.BufferGeometry {
  const segments = 5;
  const baseHalfW = 0.036;
  const creaseDepth = 0.011;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rootCol = new THREE.Color(0x4c6131);
  const midCol = new THREE.Color(0xa6bd78);
  const tipCol = new THREE.Color(0xe5edc4);
  const tmp = new THREE.Color();

  for (let s = 0; s <= segments; s += 1) {
    const t = s / segments;
    const y = t;
    const curveZ = t * t * 0.24 + t * t * t * 0.11;
    const halfW = baseHalfW * Math.pow(1 - t, 0.88);
    const crease = creaseDepth * (1 - t * 0.85);

    if (t < 0.48) {
      tmp.copy(rootCol).lerp(midCol, t / 0.48);
    } else {
      tmp.copy(midCol).lerp(tipCol, (t - 0.48) / 0.52);
    }

    if (s < segments) {
      // Left edge, center ridge, right edge
      positions.push(-halfW, y, curveZ - crease);
      colors.push(tmp.r * 0.92, tmp.g * 0.94, tmp.b * 0.9);

      positions.push(0, y, curveZ + crease * 0.7);
      colors.push(tmp.r * 1.04, tmp.g * 1.04, tmp.b * 1.02);

      positions.push(halfW, y, curveZ - crease);
      colors.push(tmp.r * 0.92, tmp.g * 0.94, tmp.b * 0.9);
    } else {
      // Single pointed tip vertex
      positions.push(0, y, curveZ);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let s = 0; s < segments - 1; s += 1) {
    const r0 = s * 3;
    const r1 = (s + 1) * 3;
    // Left strip
    indices.push(r0, r0 + 1, r1);
    indices.push(r0 + 1, r1 + 1, r1);
    // Right strip
    indices.push(r0 + 1, r0 + 2, r1 + 1);
    indices.push(r0 + 2, r1 + 2, r1 + 1);
  }
  // Tip fan
  const lastRow = (segments - 1) * 3;
  const tipIdx = segments * 3;
  indices.push(lastRow, lastRow + 1, tipIdx);
  indices.push(lastRow + 1, lastRow + 2, tipIdx);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a curved lanceolate broadleaf weed leaf for low bushy clumps */
function buildBroadleafGeometry(): THREE.BufferGeometry {
  const segments = 5;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rootCol = new THREE.Color(0x41592c);
  const midCol = new THREE.Color(0x95b16a);
  const tipCol = new THREE.Color(0xcbd89f);
  const tmp = new THREE.Color();

  for (let s = 0; s <= segments; s += 1) {
    const t = s / segments;
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const halfW = 0.088 * widthProfile;
    const y = t * 0.64 - t * t * 0.14;
    const z = t * 0.34 + t * t * 0.2;
    const cup = 0.018 * widthProfile;

    if (t < 0.5) tmp.copy(rootCol).lerp(midCol, t / 0.5);
    else tmp.copy(midCol).lerp(tipCol, (t - 0.5) / 0.5);

    if (s === 0) {
      positions.push(0, 0, 0);
      colors.push(rootCol.r, rootCol.g, rootCol.b);
    } else if (s < segments) {
      positions.push(-halfW, y + cup, z);
      colors.push(tmp.r * 0.94, tmp.g * 0.95, tmp.b * 0.92);

      positions.push(0, y - cup * 0.45, z);
      colors.push(tmp.r * 1.05, tmp.g * 1.05, tmp.b * 1.0);

      positions.push(halfW, y + cup, z);
      colors.push(tmp.r * 0.94, tmp.g * 0.95, tmp.b * 0.92);
    } else {
      positions.push(0, y, z + 0.03);
      colors.push(tipCol.r, tipCol.g, tipCol.b);
    }
  }

  // Stem base fan
  indices.push(0, 1, 2);
  indices.push(0, 2, 3);
  for (let s = 1; s < segments - 1; s += 1) {
    const r0 = 1 + (s - 1) * 3;
    const r1 = 1 + s * 3;
    indices.push(r0, r1, r0 + 1);
    indices.push(r0 + 1, r1, r1 + 1);
    indices.push(r0 + 1, r1 + 1, r0 + 2);
    indices.push(r0 + 2, r1 + 1, r1 + 2);
  }
  const lastRow = 1 + (segments - 2) * 3;
  const tipIdx = 1 + (segments - 1) * 3;
  indices.push(lastRow, tipIdx, lastRow + 1);
  indices.push(lastRow + 1, tipIdx, lastRow + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Merges multiple indexed/non-indexed colored geometries into one BufferGeometry */
function mergeSimpleGeos(
  parts: Array<{ geo: THREE.BufferGeometry; color: number }>
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const col = new THREE.Color();

  for (const part of parts) {
    const nonIdx = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    const posAttr = nonIdx.getAttribute('position');
    const normAttr = nonIdx.getAttribute('normal');
    col.setHex(part.color);

    for (let i = 0; i < posAttr.count; i += 1) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      colors.push(col.r, col.g, col.b);
    }
    if (nonIdx !== part.geo) nonIdx.dispose();
    part.geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return merged;
}

/** Builds tall arched foxtail stalk topped with a soft buff-gold seed plume */
function buildFoxtailGeometry(): THREE.BufferGeometry {
  const stalk = new THREE.CylinderGeometry(0.008, 0.015, 0.74, 5, 4);
  stalk.translate(0, 0.37, 0);
  const sPos = stalk.getAttribute('position');
  for (let i = 0; i < sPos.count; i += 1) {
    const y = sPos.getY(i);
    sPos.setZ(i, sPos.getZ(i) + y * y * 0.22);
  }
  stalk.computeVertexNormals();

  const plumeLow = new THREE.CylinderGeometry(0.036, 0.018, 0.14, 6);
  plumeLow.rotateX(0.32);
  plumeLow.translate(0, 0.78, 0.145);

  const plumeMid = new THREE.CylinderGeometry(0.03, 0.036, 0.12, 6);
  plumeMid.rotateX(0.42);
  plumeMid.translate(0, 0.89, 0.195);

  const plumeTip = new THREE.ConeGeometry(0.03, 0.11, 6);
  plumeTip.rotateX(0.5);
  plumeTip.translate(0, 0.99, 0.245);

  return mergeSimpleGeos([
    { geo: stalk, color: 0x768d4b },
    { geo: plumeLow, color: 0xbcb17d },
    { geo: plumeMid, color: 0xd1c591 },
    { geo: plumeTip, color: 0xe3d8aa },
  ]);
}

/** Builds a delicate tiny wild dandelion / seed-puff bloom on a slender stem */
function buildWildBloomGeometry(): THREE.BufferGeometry {
  const stem = new THREE.CylinderGeometry(0.007, 0.011, 0.42, 4, 2);
  stem.translate(0, 0.21, 0);
  const stPos = stem.getAttribute('position');
  for (let i = 0; i < stPos.count; i += 1) {
    const y = stPos.getY(i);
    stPos.setZ(i, stPos.getZ(i) + y * y * 0.16);
  }
  stem.computeVertexNormals();

  const calyx = new THREE.ConeGeometry(0.026, 0.032, 6);
  calyx.rotateX(Math.PI + 0.18);
  calyx.translate(0, 0.415, 0.03);

  const head = new THREE.DodecahedronGeometry(0.048, 0);
  head.scale(1.15, 0.66, 1.15);
  head.translate(0, 0.45, 0.036);

  return mergeSimpleGeos([
    { geo: stem, color: 0x677f42 },
    { geo: calyx, color: 0x556c35 },
    { geo: head, color: 0xffffff }, // Tinted by per-instance dandelion yellow or seed-puff ivory
  ]);
}

/** Builds a tiny curved clipped grass snippet for the flying particle pool */
function buildClippingSnippetGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.036, 0.15, 1, 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    pos.setZ(i, y * y * 1.4);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Per-instance data array for a single instanced weed layer */
interface WeedLayerData {
  mesh: THREE.InstancedMesh;
  material: THREE.MeshStandardMaterial;
  count: number;
  x: Float32Array;
  z: Float32Array;
  rotY: Float32Array;
  leanX: Float32Array;
  leanZ: Float32Array;
  baseScaleXZ: Float32Array;
  baseScaleY: Float32Array;
  currentCut: Float32Array; // 1 = uncut full height, 0 = cut down
  targetCut: Float32Array;
  stubbleScaleY: number; // 0.075 for grass/broadleaf (neat cut stubble), 0 for tall plumes/blooms
  cellBuckets: number[][];
  animQueue: number[];
  inAnimQueue: Uint8Array;
}

interface ClippingParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
}

type InsectKind = 'caterpillar' | 'ladybug' | 'beetle' | 'gnat' | 'grasshopper';

interface InsectAgent {
  kind: InsectKind;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  phase: number;
  speed: number;
  radius: number;
  cellIndex: number;
  fleeing: boolean;
  fleeProgress: number; // 0 = present, 1 = departed
  fleeDirX: number;
  fleeDirZ: number;
  hopTimer: number;
  hopDuration: number;
  hopHeight: number;
  hopStartX: number;
  hopStartZ: number;
  hopEndX: number;
  hopEndZ: number;
  // Sub-part references for smooth animation
  segments?: THREE.Object3D[];
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  legs?: THREE.Object3D[];
}

export interface TrimActionResult {
  newlyClearedCells: number[];
  cutBladeCount: number;
  scaredBugCount: number;
}

const GRASS_PALETTE = [0x6e8b43, 0x7c974a, 0x5c7a38, 0x919852, 0x678349, 0x85994d];
const BROADLEAF_PALETTE = [0x517034, 0x5f7c3c, 0x47652e, 0x6a8243];
const FOXTAIL_PALETTE = [0xf2edd6, 0xe8dfc0, 0xdfd8b8, 0xeae5cc];
const BLOOM_PALETTE = [0xe4cb6d, 0xdcc05c, 0xefeae0, 0xe8d078, 0xf2efe4];

/**
 * Ultra-optimized 3D Overgrowth subsystem for Mind Garden:
 * - 4 GPU-instanced wild weed layers (~1,160 meshes, 4 draw calls) with vertex-shader breeze
 * - O(1) 8×8 spatial bucket trimming with damped collapse animation & neat stubble
 * - 140-instance pooled tumbling grass clipping particles
 * - 21 multi-part 3D insects (caterpillars, ladybugs, beetles, darting gnats, hopping grasshoppers)
 * - Articulated 3D brushed-steel & walnut garden shears resting beside the plinth with rhythmic nudge
 */
export class GardenOvergrowth3DManager {
  public readonly rootGroup = new THREE.Group();
  public readonly shearsHitbox: THREE.Mesh;

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly windUniforms: WindUniforms = {
    uTime: { value: 0 },
    uWindAmp: { value: 1 },
  };

  private readonly layers: WeedLayerData[] = [];
  private readonly clippingInst: THREE.InstancedMesh;
  private readonly clippingMat: THREE.MeshStandardMaterial;
  private readonly clippings: ClippingParticle[] = [];
  private activeClippingCount = 0;

  private readonly insectsGroup = new THREE.Group();
  private readonly insects: InsectAgent[] = [];
  private readonly insectDisposables: Array<{ dispose: () => void }> = [];
  private readonly insectMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseHex: number }> = [];

  private readonly shearsGroup = new THREE.Group();
  private readonly shearsHalfA = new THREE.Group();
  private readonly shearsHalfB = new THREE.Group();
  private readonly shearsShadowMesh: THREE.Mesh;
  private readonly guideRingMesh: THREE.Mesh;
  private readonly guideRingMat: THREE.MeshBasicMaterial;

  private readonly cellBladeTotal = new Uint16Array(OVERGROWTH_CELL_COUNT);
  private readonly cellBladeRemaining = new Uint16Array(OVERGROWTH_CELL_COUNT);
  private readonly cellCleared = new Uint8Array(OVERGROWTH_CELL_COUNT);

  private active = false;
  private currentSeed = -1;
  private isSoftwareGl = false;
  private trimMode = false;
  private pointerWorldX = 0;
  private pointerWorldZ = 0;
  private pointerVisible = false;
  private lastShearsX = SHEARS_REST_X;
  private lastShearsZ = SHEARS_REST_Z;
  private snipEnergy = 0;
  private nudgeClock = 0;
  private completionFade = 1; // 1 = visible, fades gently to 0 when garden cleared
  private fadingOut = false;

  // Animated diagonal wave sweep ("Dọn nhanh" or auto-finish >= 94%)
  private sweeping = false;
  private sweepProgress = 0;
  private sweepLastBand = -10;
  private sweepOnSnip?: () => void;
  private sweepOnComplete?: () => void;

  private themeBlend = 0;
  private shearsHovered = false;

  constructor(isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
    this.rootGroup.name = 'mind-garden-overgrowth';
    this.rootGroup.visible = false;

    // 1. Build 4 GPU-instanced weed layers
    const densityScale = isSoftwareGl ? 0.42 : 1.0;
    const grassCount = Math.round(740 * densityScale);
    const broadleafCount = Math.round(240 * densityScale);
    const foxtailCount = Math.round(115 * densityScale);
    const bloomCount = Math.round(65 * densityScale);

    this.layers.push(
      this.createWeedLayer(buildWildGrassBladeGeometry(), grassCount, 0.08, 1.05, true),
      this.createWeedLayer(buildBroadleafGeometry(), broadleafCount, 0.07, 0.55, true),
      this.createWeedLayer(buildFoxtailGeometry(), foxtailCount, 0.0, 1.25, false),
      this.createWeedLayer(buildWildBloomGeometry(), bloomCount, 0.0, 0.85, false)
    );

    // 2. Pooled GPU-instanced tumbling cut grass clippings
    const clipPoolSize = isSoftwareGl ? 56 : 140;
    const clipGeo = this.track(buildClippingSnippetGeometry());
    this.clippingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    this.clippingInst = new THREE.InstancedMesh(clipGeo, this.clippingMat, clipPoolSize);
    this.clippingInst.frustumCulled = false;
    this.clippingInst.visible = false;
    for (let i = 0; i < clipPoolSize; i += 1) {
      this.clippings.push({
        active: false,
        age: 0,
        life: 0.65,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.clippingInst.setMatrixAt(i, _mat4);
      _color.setHex(GRASS_PALETTE[i % GRASS_PALETTE.length]);
      this.clippingInst.setColorAt(i, _color);
    }
    this.clippingInst.instanceMatrix.needsUpdate = true;
    if (this.clippingInst.instanceColor) this.clippingInst.instanceColor.needsUpdate = true;
    this.rootGroup.add(this.clippingInst);

    // 3. Insects group
    this.rootGroup.add(this.insectsGroup);

    // 4. Trim radius subtle ground guide ring
    const ringGeo = this.track(new THREE.RingGeometry(DEFAULT_TRIM_RADIUS - 0.045, DEFAULT_TRIM_RADIUS, 36));
    ringGeo.rotateX(-Math.PI / 2);
    this.guideRingMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xf4eac8,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        side: THREE.DoubleSide,
      })
    );
    this.guideRingMesh = new THREE.Mesh(ringGeo, this.guideRingMat);
    this.guideRingMesh.position.y = MEADOW_TOP_Y + 0.022;
    this.guideRingMesh.visible = false;
    this.rootGroup.add(this.guideRingMesh);

    // 5. Soft shadow disc under resting 3D shears
    const shadowGeo = this.track(new THREE.CircleGeometry(0.68, 20));
    shadowGeo.rotateX(-Math.PI / 2);
    shadowGeo.scale(0.62, 1, 1.38);
    const shadowMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x1d261b,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    this.shearsShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shearsShadowMesh.position.set(SHEARS_REST_X, PLINTH_RIM_TOP_Y + 0.008, SHEARS_REST_Z);
    this.shearsShadowMesh.rotation.y = SHEARS_REST_YAW;
    this.rootGroup.add(this.shearsShadowMesh);

    // 6. Composite 3D articulated garden shears + generous invisible click hitbox
    this.buildCompositeShears();
    this.shearsGroup.position.set(SHEARS_REST_X, SHEARS_REST_Y, SHEARS_REST_Z);
    this.shearsGroup.rotation.set(0, SHEARS_REST_YAW, 0);
    this.rootGroup.add(this.shearsGroup);

    const hitGeo = this.track(new THREE.BoxGeometry(1.35, 0.85, 1.95));
    const hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));
    this.shearsHitbox = new THREE.Mesh(hitGeo, hitMat);
    this.shearsHitbox.position.set(SHEARS_REST_X, SHEARS_REST_Y + 0.16, SHEARS_REST_Z);
    this.shearsHitbox.rotation.y = SHEARS_REST_YAW;
    this.shearsHitbox.userData.isOvergrowthShears = true;
    this.rootGroup.add(this.shearsHitbox);
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private createWeedLayer(
    geometry: THREE.BufferGeometry,
    count: number,
    stubbleScaleY: number,
    swayScale: number,
    doubleSided: boolean
  ): WeedLayerData {
    this.track(geometry);
    const material = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.0,
        side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      })
    );
    applyMeadowWindShader(material, this.windUniforms, swayScale);

    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = false; // Crisp, fast; meadow catches directional light naturally
    mesh.receiveShadow = !this.isSoftwareGl;
    this.rootGroup.add(mesh);

    const cellBuckets: number[][] = Array.from({ length: OVERGROWTH_CELL_COUNT }, () => []);
    return {
      mesh,
      material,
      count,
      x: new Float32Array(count),
      z: new Float32Array(count),
      rotY: new Float32Array(count),
      leanX: new Float32Array(count),
      leanZ: new Float32Array(count),
      baseScaleXZ: new Float32Array(count),
      baseScaleY: new Float32Array(count),
      currentCut: new Float32Array(count),
      targetCut: new Float32Array(count),
      stubbleScaleY,
      cellBuckets,
      animQueue: [],
      inAnimQueue: new Uint8Array(count),
    };
  }

  private buildCompositeShears(): void {
    const steelMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd9e0e3,
        metalness: 0.86,
        roughness: 0.24,
      })
    );
    const edgeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f6,
        metalness: 0.92,
        roughness: 0.14,
      })
    );
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xcba65a,
        metalness: 0.82,
        roughness: 0.28,
      })
    );
    const ferruleMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x3b443e,
        metalness: 0.52,
        roughness: 0.42,
      })
    );
    const walnutMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x8f5d3b,
        metalness: 0.04,
        roughness: 0.68,
      })
    );
    const gripRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x567458,
        metalness: 0.05,
        roughness: 0.62,
      })
    );

    // Tapered hedge-shear blade shape extruded cleanly
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.025);
    bladeShape.lineTo(0.065, -0.08);
    bladeShape.quadraticCurveTo(0.08, -0.44, 0.012, -0.68);
    bladeShape.lineTo(0.0, -0.71);
    bladeShape.lineTo(-0.004, 0.04);
    bladeShape.closePath();

    const bladeGeo = this.track(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.005,
        bevelSegments: 2,
      })
    );
    bladeGeo.rotateX(Math.PI / 2);

    const handleGeo = this.track(new THREE.CylinderGeometry(0.036, 0.046, 0.48, 12));
    handleGeo.rotateX(Math.PI / 2);
    const pommelGeo = this.track(new THREE.SphereGeometry(0.046, 10, 8));
    const ferruleGeo = this.track(new THREE.CylinderGeometry(0.034, 0.038, 0.08, 10));
    ferruleGeo.rotateX(Math.PI / 2);
    const gripBandGeo = this.track(new THREE.CylinderGeometry(0.042, 0.044, 0.14, 12));
    gripBandGeo.rotateX(Math.PI / 2);
    const tangGeo = this.track(new THREE.BoxGeometry(0.032, 0.018, 0.14));
    const bevelEdgeGeo = this.track(new THREE.BoxGeometry(0.01, 0.008, 0.62));

    const buildHalf = (target: THREE.Group, mirror: 1 | -1, yOffset: number) => {
      const blade = new THREE.Mesh(bladeGeo, steelMat);
      blade.scale.x = mirror;
      blade.position.y = yOffset;
      blade.castShadow = !this.isSoftwareGl;
      target.add(blade);

      const cuttingEdge = new THREE.Mesh(bevelEdgeGeo, edgeMat);
      cuttingEdge.position.set(mirror * 0.004, yOffset - 0.004, -0.34);
      target.add(cuttingEdge);

      const tang = new THREE.Mesh(tangGeo, ferruleMat);
      tang.position.set(mirror * 0.038, yOffset, 0.09);
      tang.rotation.y = mirror * -0.22;
      target.add(tang);

      const ferrule = new THREE.Mesh(ferruleGeo, ferruleMat);
      ferrule.position.set(mirror * 0.072, yOffset, 0.19);
      ferrule.rotation.y = mirror * -0.18;
      target.add(ferrule);

      const handle = new THREE.Mesh(handleGeo, walnutMat);
      handle.position.set(mirror * 0.125, yOffset + 0.01, 0.44);
      handle.rotation.y = mirror * -0.18;
      handle.castShadow = !this.isSoftwareGl;
      target.add(handle);

      const grip = new THREE.Mesh(gripBandGeo, gripRingMat);
      grip.position.set(mirror * 0.138, yOffset + 0.01, 0.50);
      grip.rotation.y = mirror * -0.18;
      target.add(grip);

      const pommel = new THREE.Mesh(pommelGeo, walnutMat);
      pommel.position.set(mirror * 0.168, yOffset + 0.012, 0.67);
      target.add(pommel);
    };

    buildHalf(this.shearsHalfA, 1, 0.012);
    buildHalf(this.shearsHalfB, -1, -0.012);

    // Default slightly open angle so the X-silhouette reads immediately as garden shears
    this.shearsHalfA.rotation.y = 0.22;
    this.shearsHalfB.rotation.y = -0.22;

    this.shearsGroup.add(this.shearsHalfA);
    this.shearsGroup.add(this.shearsHalfB);

    // Brass pivot rivet & washer
    const washerGeo = this.track(new THREE.CylinderGeometry(0.052, 0.052, 0.044, 14));
    const washer = new THREE.Mesh(washerGeo, brassMat);
    this.shearsGroup.add(washer);

    const rivetGeo = this.track(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 12));
    const rivet = new THREE.Mesh(rivetGeo, ferruleMat);
    this.shearsGroup.add(rivet);

    // Crisp inviting size beside the meadow plinth
    this.shearsGroup.scale.setScalar(1.22);
  }

  private trackInsect<T extends { dispose: () => void }>(item: T): T {
    this.insectDisposables.push(item);
    return item;
  }

  private trackInsectMat(mat: THREE.MeshStandardMaterial, baseHex: number): THREE.MeshStandardMaterial {
    this.trackInsect(mat);
    this.insectMaterials.push({ mat, baseHex });
    return mat;
  }

  private clearInsects(): void {
    while (this.insectsGroup.children.length > 0) {
      this.insectsGroup.remove(this.insectsGroup.children[0]);
    }
    this.insects.length = 0;
    this.insectMaterials.length = 0;
    for (let i = 0; i < this.insectDisposables.length; i += 1) {
      this.insectDisposables[i].dispose();
    }
    this.insectDisposables.length = 0;
  }

  private buildInsects(seed: number, cellMask: readonly number[]): void {
    this.clearInsects();
    const rng = createSeededRng(seed ^ 0x51a7c3);

    // Collect uncut cells for spawning
    const liveCells: number[] = [];
    for (let i = 0; i < OVERGROWTH_CELL_COUNT; i += 1) {
      if (cellMask[i]) liveCells.push(i);
    }
    if (liveCells.length === 0) return;

    const pickSpawn = () => {
      const cellIdx = liveCells[Math.floor(rng() * liveCells.length)];
      const c = getCellWorldCenter(cellIdx);
      const x = Math.max(-3.05, Math.min(3.05, c.x + (rng() - 0.5) * MEADOW_CELL_STEP * 0.72));
      const z = Math.max(-3.05, Math.min(3.05, c.z + (rng() - 0.5) * MEADOW_CELL_STEP * 0.72));
      return { x, z, cellIdx };
    };

    // Shared insect geometries & calm natural botanical materials
    const segGeo = this.trackInsect(new THREE.SphereGeometry(0.042, 8, 6));
    const headEyeGeo = this.trackInsect(new THREE.SphereGeometry(0.011, 5, 5));
    const antennaGeo = this.trackInsect(new THREE.CylinderGeometry(0.003, 0.005, 0.065, 4));
    const wingGeo = this.trackInsect(new THREE.CircleGeometry(0.048, 7));
    wingGeo.scale(1.65, 0.62, 1);
    wingGeo.rotateX(-Math.PI / 2);
    const domeGeo = this.trackInsect(new THREE.SphereGeometry(0.068, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const spotGeo = this.trackInsect(new THREE.CircleGeometry(0.015, 6));
    spotGeo.rotateX(-Math.PI / 2);
    const legGeo = this.trackInsect(new THREE.BoxGeometry(0.04, 0.009, 0.011));

    const catGreenMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0x99b84c, roughness: 0.62 }),
      0x99b84c
    );
    const catStripeMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0xc2d66b, roughness: 0.58 }),
      0xc2d66b
    );
    const darkChitinMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0x262924, roughness: 0.35, metalness: 0.2 }),
      0x262924
    );
    const ladybugShellMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0xc4513f, roughness: 0.24, metalness: 0.16 }),
      0xc4513f
    );
    const beetleShellMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0x3b4d42, roughness: 0.22, metalness: 0.35 }),
      0x3b4d42
    );
    const hopperMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0x899a48, roughness: 0.54, metalness: 0.05 }),
      0x899a48
    );
    const hopperWingMat = this.trackInsectMat(
      new THREE.MeshStandardMaterial({ color: 0xaab468, roughness: 0.48 }),
      0xaab468
    );
    const gnatWingMat = this.trackInsect(
      new THREE.MeshBasicMaterial({
        color: 0xf4f6ee,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const catCount = this.isSoftwareGl ? 3 : 5;
    const bugCount = this.isSoftwareGl ? 3 : 5;
    const gnatCount = this.isSoftwareGl ? 4 : 8;
    const hopperCount = this.isSoftwareGl ? 2 : 3;

    // A. Segmented undulating caterpillars (6 segments + eyes + curved antennae)
    for (let i = 0; i < catCount; i += 1) {
      const sp = pickSpawn();
      const g = new THREE.Group();
      const segments: THREE.Object3D[] = [];
      for (let s = 0; s < 6; s += 1) {
        const seg = new THREE.Mesh(segGeo, s % 2 === 0 ? catGreenMat : catStripeMat);
        const taper = s === 0 ? 1.05 : s === 5 ? 0.72 : 0.94 - s * 0.03;
        seg.scale.set(taper * 0.92, taper, taper * 1.05);
        seg.position.set(0, 0.04, -s * 0.062);
        g.add(seg);
        segments.push(seg);
      }
      // Cute dark eyes & antennae on head segment
      const head = segments[0];
      const eyeL = new THREE.Mesh(headEyeGeo, darkChitinMat);
      eyeL.position.set(-0.022, 0.016, 0.032);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.022;
      head.add(eyeL, eyeR);

      const antL = new THREE.Mesh(antennaGeo, darkChitinMat);
      antL.position.set(-0.016, 0.042, 0.025);
      antL.rotation.set(0.45, 0, 0.35);
      const antR = antL.clone();
      antR.position.x = 0.016;
      antR.rotation.z = -0.35;
      head.add(antL, antR);

      g.scale.setScalar(0.95 + rng() * 0.32);
      g.position.set(sp.x, MEADOW_TOP_Y + 0.04, sp.z);
      this.insectsGroup.add(g);
      this.insects.push({
        kind: 'caterpillar',
        group: g,
        x: sp.x,
        y: MEADOW_TOP_Y + 0.04,
        z: sp.z,
        homeX: sp.x,
        homeZ: sp.z,
        yaw: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        speed: 0.22 + rng() * 0.14,
        radius: 0.42 + rng() * 0.28,
        cellIndex: sp.cellIdx,
        fleeing: false,
        fleeProgress: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hopTimer: 0,
        hopDuration: 0,
        hopHeight: 0,
        hopStartX: 0,
        hopStartZ: 0,
        hopEndX: 0,
        hopEndZ: 0,
        segments,
      });
    }

    // B. Glossy terracotta ladybugs & bronze-green garden beetles
    for (let i = 0; i < bugCount; i += 1) {
      const isLadybug = i % 2 === 0;
      const sp = pickSpawn();
      const g = new THREE.Group();

      const shell = new THREE.Mesh(domeGeo, isLadybug ? ladybugShellMat : beetleShellMat);
      shell.scale.set(0.92, 0.88, 1.18);
      shell.position.y = 0.024;
      g.add(shell);

      const head = new THREE.Mesh(segGeo, darkChitinMat);
      head.scale.set(0.75, 0.62, 0.68);
      head.position.set(0, 0.032, 0.072);
      g.add(head);

      const antL = new THREE.Mesh(antennaGeo, darkChitinMat);
      antL.scale.setScalar(0.75);
      antL.position.set(-0.018, 0.048, 0.095);
      antL.rotation.set(0.72, 0, 0.4);
      const antR = antL.clone();
      antR.position.x = 0.018;
      antR.rotation.z = -0.4;
      g.add(antL, antR);

      if (isLadybug) {
        const spotCoords: ReadonlyArray<readonly [number, number, number]> = [
          [-0.026, 0.072, 0.018],
          [0.026, 0.072, 0.018],
          [-0.028, 0.064, -0.028],
          [0.028, 0.064, -0.028],
        ];
        for (const [sx, sy, sz] of spotCoords) {
          const spot = new THREE.Mesh(spotGeo, darkChitinMat);
          spot.position.set(sx, sy, sz);
          spot.rotation.z = sx > 0 ? -0.35 : 0.35;
          spot.rotation.x = sz < 0 ? -0.35 : 0.2;
          g.add(spot);
        }
      }

      const legs: THREE.Object3D[] = [];
      for (let l = -1; l <= 1; l += 1) {
        const legL = new THREE.Mesh(legGeo, darkChitinMat);
        legL.position.set(-0.062, 0.015, l * 0.038);
        const legR = new THREE.Mesh(legGeo, darkChitinMat);
        legR.position.set(0.062, 0.015, l * 0.038);
        g.add(legL, legR);
        legs.push(legL, legR);
      }

      g.scale.setScalar(1.0 + rng() * 0.25);
      g.position.set(sp.x, MEADOW_TOP_Y + 0.02, sp.z);
      this.insectsGroup.add(g);
      this.insects.push({
        kind: isLadybug ? 'ladybug' : 'beetle',
        group: g,
        x: sp.x,
        y: MEADOW_TOP_Y + 0.02,
        z: sp.z,
        homeX: sp.x,
        homeZ: sp.z,
        yaw: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        speed: 0.42 + rng() * 0.24,
        radius: 0.55 + rng() * 0.35,
        cellIndex: sp.cellIdx,
        fleeing: false,
        fleeProgress: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hopTimer: 0,
        hopDuration: 0,
        hopHeight: 0,
        hopStartX: 0,
        hopStartZ: 0,
        hopEndX: 0,
        hopEndZ: 0,
        legs,
      });
    }

    // C. Hovering / darting winged midges & gnats above tall weed tufts
    for (let i = 0; i < gnatCount; i += 1) {
      const sp = pickSpawn();
      const g = new THREE.Group();
      const body = new THREE.Mesh(segGeo, darkChitinMat);
      body.scale.set(0.32, 0.32, 0.78);
      g.add(body);

      const leftWing = new THREE.Mesh(wingGeo, gnatWingMat);
      leftWing.position.set(-0.045, 0.012, 0);
      const rightWing = new THREE.Mesh(wingGeo, gnatWingMat);
      rightWing.position.set(0.045, 0.012, 0);
      g.add(leftWing, rightWing);

      const baseY = MEADOW_TOP_Y + 0.72 + rng() * 0.48;
      g.position.set(sp.x, baseY, sp.z);
      g.scale.setScalar(0.85 + rng() * 0.38);
      this.insectsGroup.add(g);
      this.insects.push({
        kind: 'gnat',
        group: g,
        x: sp.x,
        y: baseY,
        z: sp.z,
        homeX: sp.x,
        homeZ: sp.z,
        yaw: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        speed: 1.55 + rng() * 0.85,
        radius: 0.35 + rng() * 0.42,
        cellIndex: sp.cellIdx,
        fleeing: false,
        fleeProgress: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hopTimer: 0,
        hopDuration: 0,
        hopHeight: 0,
        hopStartX: 0,
        hopStartZ: 0,
        hopEndX: 0,
        hopEndZ: 0,
        leftWing,
        rightWing,
      });
    }

    // D. Hopping meadow grasshoppers
    const thighGeo = this.trackInsect(new THREE.BoxGeometry(0.02, 0.095, 0.028));
    for (let i = 0; i < hopperCount; i += 1) {
      const sp = pickSpawn();
      const g = new THREE.Group();

      const body = new THREE.Mesh(segGeo, hopperMat);
      body.scale.set(0.72, 0.68, 2.35);
      body.position.set(0, 0.075, 0);
      g.add(body);

      const wingBack = new THREE.Mesh(segGeo, hopperWingMat);
      wingBack.scale.set(0.58, 0.42, 2.05);
      wingBack.position.set(0, 0.1, -0.02);
      g.add(wingBack);

      const head = new THREE.Mesh(segGeo, hopperMat);
      head.scale.set(0.68, 0.78, 0.65);
      head.position.set(0, 0.095, 0.095);
      g.add(head);

      const eyeL = new THREE.Mesh(headEyeGeo, darkChitinMat);
      eyeL.position.set(-0.024, 0.115, 0.11);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.024;
      g.add(eyeL, eyeR);

      const antL = new THREE.Mesh(antennaGeo, darkChitinMat);
      antL.scale.setScalar(1.3);
      antL.position.set(-0.016, 0.135, 0.125);
      antL.rotation.set(0.62, 0, 0.35);
      const antR = antL.clone();
      antR.position.x = 0.016;
      antR.rotation.z = -0.35;
      g.add(antL, antR);

      // Bent hind legs
      const legL = new THREE.Mesh(thighGeo, hopperMat);
      legL.position.set(-0.044, 0.088, -0.032);
      legL.rotation.x = -0.55;
      const legR = legL.clone();
      legR.position.x = 0.044;
      g.add(legL, legR);

      g.scale.setScalar(1.0 + rng() * 0.18);
      g.position.set(sp.x, MEADOW_TOP_Y + 0.02, sp.z);
      this.insectsGroup.add(g);
      this.insects.push({
        kind: 'grasshopper',
        group: g,
        x: sp.x,
        y: MEADOW_TOP_Y + 0.02,
        z: sp.z,
        homeX: sp.x,
        homeZ: sp.z,
        yaw: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        speed: 0.4,
        radius: 0.6,
        cellIndex: sp.cellIdx,
        fleeing: false,
        fleeProgress: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hopTimer: 1.4 + rng() * 2.6,
        hopDuration: 0,
        hopHeight: 0,
        hopStartX: sp.x,
        hopStartZ: sp.z,
        hopEndX: sp.x,
        hopEndZ: sp.z,
      });
    }

    this.applyThemeTint();
  }

  /** Populates deterministic height-varied wild weed instances across the full meadow */
  private populateWeeds(seed: number, cellMask: readonly number[]): void {
    const rng = createSeededRng(seed);
    this.cellBladeTotal.fill(0);
    this.cellBladeRemaining.fill(0);
    for (let c = 0; c < OVERGROWTH_CELL_COUNT; c += 1) {
      this.cellCleared[c] = cellMask[c] ? 0 : 1;
    }

    const computePatchHeightFactor = (wx: number, wz: number): number => {
      // Multi-octave organic patches: dramatic tall tufts + low creeping zones
      const n1 = sampleWeedPatchNoise(wx * 0.58 + 3.1, wz * 0.58 - 1.7, seed);
      const n2 = sampleWeedPatchNoise(wx * 1.45 - 5.2, wz * 1.45 + 4.3, seed + 17);
      let h = 0.34 + (n1 * 0.72 + n2 * 0.28) * 0.92;

      // Keep the 2 front stone entry step tiles slightly shorter so the entry reads warmly
      if (Math.abs(wx) < 0.36 && wz > 2.38) {
        h *= 0.42;
      }

      // Soften slightly right around the 8 plot centers so existing plants peek out gracefully
      for (let p = 0; p < SOFT_PLOT_CENTERS.length; p += 1) {
        const dx = wx - SOFT_PLOT_CENTERS[p][0];
        const dz = wz - SOFT_PLOT_CENTERS[p][1];
        const d2 = dx * dx + dz * dz;
        if (d2 < 0.22) {
          h *= 0.55 + (d2 / 0.22) * 0.45;
          break;
        }
      }

      return h;
    };

    const margin = 3.22; // Covers entire 6.95 meadow right up toward the cream stone rim

    const fillLayer = (
      layer: WeedLayerData,
      palette: readonly number[],
      minH: number,
      maxH: number,
      minW: number,
      maxW: number,
      clusterBias: number,
      countTowardCell: boolean
    ) => {
      for (let c = 0; c < OVERGROWTH_CELL_COUNT; c += 1) {
        layer.cellBuckets[c].length = 0;
      }
      layer.animQueue.length = 0;
      layer.inAnimQueue.fill(0);

      let clusterX = 0;
      let clusterZ = 0;

      for (let i = 0; i < layer.count; i += 1) {
        let wx: number;
        let wz: number;

        // First guarantee even base coverage across every cell so no bald rectangle appears
        if (i < OVERGROWTH_CELL_COUNT * 2 && countTowardCell) {
          const cell = getCellWorldCenter(i % OVERGROWTH_CELL_COUNT);
          wx = cell.x + (rng() - 0.5) * MEADOW_CELL_STEP * 0.9;
          wz = cell.z + (rng() - 0.5) * MEADOW_CELL_STEP * 0.9;
        } else if (clusterBias > 0 && i % 4 !== 0 && rng() < clusterBias) {
          wx = clusterX + (rng() - 0.5) * 0.34;
          wz = clusterZ + (rng() - 0.5) * 0.34;
        } else {
          wx = (rng() * 2 - 1) * margin;
          wz = (rng() * 2 - 1) * margin;
          clusterX = wx;
          clusterZ = wz;
        }

        // Respect rounded meadow corners
        wx = Math.max(-margin, Math.min(margin, wx));
        wz = Math.max(-margin, Math.min(margin, wz));
        const cornerDx = Math.max(0, Math.abs(wx) - (margin - 0.24));
        const cornerDz = Math.max(0, Math.abs(wz) - (margin - 0.24));
        if (cornerDx * cornerDx + cornerDz * cornerDz > 0.24 * 0.24) {
          wx *= 0.92;
          wz *= 0.92;
        }

        const cellIdx = worldToCellIndex(wx, wz);
        const isUncut = cellMask[cellIdx] === 1;
        const patchH = computePatchHeightFactor(wx, wz);

        const scaleY = THREE.MathUtils.lerp(minH, maxH, Math.min(1, patchH * (0.68 + rng() * 0.46)));
        const scaleXZ = THREE.MathUtils.lerp(minW, maxW, rng()) * (0.85 + patchH * 0.22);

        layer.x[i] = wx;
        layer.z[i] = wz;
        layer.rotY[i] = rng() * Math.PI * 2;
        layer.leanX[i] = (rng() - 0.5) * 0.36;
        layer.leanZ[i] = (rng() - 0.5) * 0.36;
        layer.baseScaleXZ[i] = scaleXZ;
        layer.baseScaleY[i] = scaleY;
        layer.currentCut[i] = isUncut ? 1 : 0;
        layer.targetCut[i] = isUncut ? 1 : 0;

        layer.cellBuckets[cellIdx].push(i);
        if (countTowardCell) {
          this.cellBladeTotal[cellIdx] += 1;
          if (isUncut) this.cellBladeRemaining[cellIdx] += 1;
        }

        this.writeInstanceMatrix(layer, i);

        // Subtle botanical shade variation per blade
        const hex = palette[Math.floor(rng() * palette.length)];
        _color.setHex(hex);
        const shade = 0.88 + rng() * 0.24;
        _color.multiplyScalar(shade);
        layer.mesh.setColorAt(i, _color);
      }

      layer.mesh.instanceMatrix.needsUpdate = true;
      if (layer.mesh.instanceColor) layer.mesh.instanceColor.needsUpdate = true;
    };

    fillLayer(this.layers[0], GRASS_PALETTE, 0.24, 1.06, 0.85, 1.48, 0.58, true);
    fillLayer(this.layers[1], BROADLEAF_PALETTE, 0.34, 0.92, 0.78, 1.38, 0.72, false);
    fillLayer(this.layers[2], FOXTAIL_PALETTE, 0.62, 1.18, 0.85, 1.24, 0.52, false);
    fillLayer(this.layers[3], BLOOM_PALETTE, 0.58, 1.16, 0.85, 1.28, 0.45, false);
  }

  private writeInstanceMatrix(layer: WeedLayerData, i: number): void {
    const cut = layer.currentCut[i];
    const fade = this.completionFade;
    const effY =
      layer.stubbleScaleY > 0
        ? (layer.stubbleScaleY + (1 - layer.stubbleScaleY) * cut) * fade
        : cut * fade;

    if (effY <= 0.002) {
      _mat4.makeScale(0, 0, 0);
      layer.mesh.setMatrixAt(i, _mat4);
      return;
    }

    const sXZ = layer.baseScaleXZ[i] * (0.7 + 0.3 * cut) * fade;
    const sY = layer.baseScaleY[i] * effY;
    _pos.set(layer.x[i], WEED_ROOT_Y, layer.z[i]);
    _euler.set(layer.leanX[i] * cut, layer.rotY[i], layer.leanZ[i] * cut);
    _quat.setFromEuler(_euler);
    _scale.set(sXZ, sY, sXZ);
    _mat4.compose(_pos, _quat, _scale);
    layer.mesh.setMatrixAt(i, _mat4);
  }

  private spawnClipping(wx: number, wz: number, height: number): void {
    // Ring scan for inactive particle slot
    const len = this.clippings.length;
    for (let i = 0; i < len; i += 1) {
      const p = this.clippings[i];
      if (p.active) continue;
      p.active = true;
      p.age = 0;
      p.life = 0.48 + Math.random() * 0.38;
      p.x = wx + (Math.random() - 0.5) * 0.14;
      p.y = MEADOW_TOP_Y + Math.min(0.65, height * (0.35 + Math.random() * 0.42));
      p.z = wz + (Math.random() - 0.5) * 0.14;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.85 + Math.random() * 1.45;
      p.vx = Math.cos(angle) * spd;
      p.vy = 1.35 + Math.random() * 1.65;
      p.vz = Math.sin(angle) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 11;
      p.vry = (Math.random() - 0.5) * 9;
      p.vrz = (Math.random() - 0.5) * 11;
      p.scale = 0.75 + Math.random() * 0.65;
      this.activeClippingCount += 1;
      this.clippingInst.visible = true;
      return;
    }
  }

  private scareInsectsNear(wx: number, wz: number, radius: number): number {
    let scared = 0;
    const r2 = radius * radius;
    for (let i = 0; i < this.insects.length; i += 1) {
      const bug = this.insects[i];
      if (bug.fleeing) continue;
      const dx = bug.x - wx;
      const dz = bug.z - wz;
      if (dx * dx + dz * dz <= r2) {
        bug.fleeing = true;
        const len = Math.hypot(dx, dz) || 1;
        bug.fleeDirX = dx / len;
        bug.fleeDirZ = dz / len;
        scared += 1;
      }
    }
    return scared;
  }

  private scareAllRemainingInsects(): void {
    for (let i = 0; i < this.insects.length; i += 1) {
      const bug = this.insects[i];
      if (bug.fleeing) continue;
      bug.fleeing = true;
      const len = Math.hypot(bug.x, bug.z) || 1;
      bug.fleeDirX = bug.x / len;
      bug.fleeDirZ = bug.z / len;
    }
  }

  public syncState(active: boolean, seed: number, cellMask: readonly number[]): void {
    if (!active) {
      if (this.active && !this.fadingOut) {
        // Begin graceful fade-out of remaining stubble & depart bugs
        this.fadingOut = true;
        this.trimMode = false;
        this.pointerVisible = false;
        this.sweeping = false;
        this.scareAllRemainingInsects();
      } else if (!this.active && !this.fadingOut) {
        this.rootGroup.visible = false;
        this.shearsHitbox.visible = false;
      }
      this.active = false;
      return;
    }

    const needsRebuild = !this.active || this.currentSeed !== seed || this.fadingOut;
    this.active = true;
    this.fadingOut = false;
    this.completionFade = 1;
    this.rootGroup.visible = true;
    this.shearsGroup.visible = true;
    this.shearsShadowMesh.visible = !this.trimMode;
    this.shearsHitbox.visible = true;

    if (needsRebuild) {
      this.currentSeed = seed;
      this.nudgeClock = 0;
      this.sweeping = false;
      this.populateWeeds(seed, cellMask);
      this.buildInsects(seed, cellMask);
      this.applyThemeTint();
      return;
    }

    // Sync any cells cleared externally (e.g., from 2D fallback toggle)
    for (let c = 0; c < OVERGROWTH_CELL_COUNT; c += 1) {
      if (cellMask[c] === 0 && this.cellCleared[c] === 0) {
        this.cellCleared[c] = 1;
        this.cellBladeRemaining[c] = 0;
        for (let l = 0; l < this.layers.length; l += 1) {
          const layer = this.layers[l];
          const bucket = layer.cellBuckets[c];
          for (let b = 0; b < bucket.length; b += 1) {
            const idx = bucket[b];
            if (layer.targetCut[idx] > 0) {
              layer.targetCut[idx] = 0;
              if (!layer.inAnimQueue[idx]) {
                layer.inAnimQueue[idx] = 1;
                layer.animQueue.push(idx);
              }
            }
          }
        }
      }
    }
  }

  public setTrimMode(enabled: boolean): void {
    this.trimMode = enabled && this.active;
    if (!this.trimMode) {
      this.pointerVisible = false;
      this.guideRingMesh.visible = false;
    }
    this.shearsShadowMesh.visible = this.active && !this.trimMode;
  }

  public setShearsHovered(hovered: boolean): void {
    this.shearsHovered = hovered;
  }

  public setPointerWorld(x: number, z: number, visible: boolean): void {
    this.pointerWorldX = Math.max(-3.45, Math.min(3.45, x));
    this.pointerWorldZ = Math.max(-3.45, Math.min(3.45, z));
    this.pointerVisible = visible && this.trimMode && this.active;
  }

  /**
   * Trims wild weeds inside `radius` around `(wx, wz)` using O(1) 8×8 spatial cell lookup.
   * Only queues freshly-cut instances into `animQueue` for damped collapse animation.
   */
  public trimAt(wx: number, wz: number, radius = DEFAULT_TRIM_RADIUS): TrimActionResult {
    if (!this.active) {
      return { newlyClearedCells: [], cutBladeCount: 0, scaredBugCount: 0 };
    }

    const minGx = Math.max(
      0,
      Math.floor((wx - radius + MEADOW_HALF_SPAN) / MEADOW_CELL_STEP)
    );
    const maxGx = Math.min(
      OVERGROWTH_GRID_SIZE - 1,
      Math.floor((wx + radius + MEADOW_HALF_SPAN) / MEADOW_CELL_STEP)
    );
    const minGz = Math.max(
      0,
      Math.floor((wz - radius + MEADOW_HALF_SPAN) / MEADOW_CELL_STEP)
    );
    const maxGz = Math.min(
      OVERGROWTH_GRID_SIZE - 1,
      Math.floor((wz + radius + MEADOW_HALF_SPAN) / MEADOW_CELL_STEP)
    );

    const r2 = radius * radius;
    let cutBladeCount = 0;
    let clipBudget = this.isSoftwareGl ? 6 : 14;
    const newlyClearedCells: number[] = [];

    for (let gz = minGz; gz <= maxGz; gz += 1) {
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const cellIdx = gz * OVERGROWTH_GRID_SIZE + gx;
        for (let l = 0; l < this.layers.length; l += 1) {
          const layer = this.layers[l];
          const bucket = layer.cellBuckets[cellIdx];
          for (let b = 0; b < bucket.length; b += 1) {
            const idx = bucket[b];
            if (layer.targetCut[idx] === 0) continue;
            const dx = layer.x[idx] - wx;
            const dz = layer.z[idx] - wz;
            if (dx * dx + dz * dz <= r2) {
              layer.targetCut[idx] = 0;
              cutBladeCount += 1;
              if (!layer.inAnimQueue[idx]) {
                layer.inAnimQueue[idx] = 1;
                layer.animQueue.push(idx);
              }
              if (l === 0 && this.cellBladeRemaining[cellIdx] > 0) {
                this.cellBladeRemaining[cellIdx] -= 1;
              }
              if (clipBudget > 0 && (l === 0 || l === 2) && Math.random() < 0.42) {
                this.spawnClipping(layer.x[idx], layer.z[idx], layer.baseScaleY[idx]);
                clipBudget -= 1;
              }
            }
          }
        }

        // Mark cell logically cleared once >= 68% of its grass blades are trimmed
        if (this.cellCleared[cellIdx] === 0) {
          const total = this.cellBladeTotal[cellIdx];
          const rem = this.cellBladeRemaining[cellIdx];
          if (total === 0 || rem <= Math.floor(total * 0.32)) {
            this.cellCleared[cellIdx] = 1;
            newlyClearedCells.push(cellIdx);
            // Snap any tiny leftover blades in that same cleared cell cleanly down
            for (let l = 0; l < this.layers.length; l += 1) {
              const layer = this.layers[l];
              const bucket = layer.cellBuckets[cellIdx];
              for (let b = 0; b < bucket.length; b += 1) {
                const idx = bucket[b];
                if (layer.targetCut[idx] > 0) {
                  layer.targetCut[idx] = 0;
                  if (!layer.inAnimQueue[idx]) {
                    layer.inAnimQueue[idx] = 1;
                    layer.animQueue.push(idx);
                  }
                }
              }
            }
            this.cellBladeRemaining[cellIdx] = 0;
          }
        }
      }
    }

    // Trigger shears crisp snip animation whenever user swipes over blades
    if (cutBladeCount > 0) {
      this.snipEnergy = Math.min(1, this.snipEnergy + 0.72);
    }

    const scaredBugCount = this.scareInsectsNear(wx, wz, radius + 0.75);
    return { newlyClearedCells, cutBladeCount, scaredBugCount };
  }

  /** Animated diagonal wave sweep across all remaining uncut weeds ("Dọn nhanh") */
  public startSweepClear(onSnip?: () => void, onComplete?: () => void): void {
    if (!this.active || this.sweeping) return;
    this.sweeping = true;
    this.sweepProgress = 0;
    this.sweepLastBand = -10;
    this.sweepOnSnip = onSnip;
    this.sweepOnComplete = onComplete;
  }

  public isSweeping(): boolean {
    return this.sweeping;
  }

  public setThemeBlend(blend: number): void {
    if (Math.abs(this.themeBlend - blend) < 0.004) return;
    this.themeBlend = blend;
    this.applyThemeTint();
  }

  private applyThemeTint(): void {
    _color.copy(_baseLightTint).lerp(_baseDarkTint, this.themeBlend);
    for (let i = 0; i < this.layers.length; i += 1) {
      this.layers[i].material.color.copy(_color);
    }
    this.clippingMat.color.copy(_color);

    const insectDim = THREE.MathUtils.lerp(1.0, 0.72, this.themeBlend);
    for (let i = 0; i < this.insectMaterials.length; i += 1) {
      const entry = this.insectMaterials[i];
      entry.mat.color.setHex(entry.baseHex).multiplyScalar(insectDim);
    }
  }

  public update(dt: number, elapsedSec: number, reducedMotion: boolean): void {
    if (!this.rootGroup.visible) return;

    // 1. GPU wind shader uniform (zero CPU matrix cost!)
    this.windUniforms.uTime.value = elapsedSec;
    this.windUniforms.uWindAmp.value = reducedMotion ? 0.0 : 1.0;

    // 2. Diagonal wave sweep progression ("Dọn nhanh")
    if (this.sweeping && this.active) {
      const duration = reducedMotion ? 0.25 : 1.05;
      this.sweepProgress = Math.min(1, this.sweepProgress + dt / duration);
      // Sweep band along (gx + gz) from 0 to 14
      const targetBand = Math.floor(this.sweepProgress * 15);
      let bandCut = 0;
      while (this.sweepLastBand < targetBand && this.sweepLastBand < 15) {
        this.sweepLastBand += 1;
        for (let gz = 0; gz < OVERGROWTH_GRID_SIZE; gz += 1) {
          for (let gx = 0; gx < OVERGROWTH_GRID_SIZE; gx += 1) {
            if (gx + gz !== this.sweepLastBand) continue;
            const c = getCellWorldCenter(gz * OVERGROWTH_GRID_SIZE + gx);
            const res = this.trimAt(c.x, c.z, 0.78);
            bandCut += res.cutBladeCount;
          }
        }
      }
      if (bandCut > 0) {
        this.sweepOnSnip?.();
      }
      // Glide the 3D shears along the cutting diagonal wave
      const waveCoord = THREE.MathUtils.lerp(-2.8, 2.8, this.sweepProgress);
      this.pointerWorldX = waveCoord;
      this.pointerWorldZ = waveCoord * 0.72 + Math.sin(this.sweepProgress * Math.PI * 5) * 1.1;

      if (this.sweepProgress >= 1) {
        this.sweeping = false;
        this.scareAllRemainingInsects();
        const doneCb = this.sweepOnComplete;
        this.sweepOnComplete = undefined;
        this.sweepOnSnip = undefined;
        doneCb?.();
      }
    }

    // 3. Animate ONLY freshly-cut blades collapsing downward smoothly
    for (let l = 0; l < this.layers.length; l += 1) {
      const layer = this.layers[l];
      if (layer.animQueue.length === 0) continue;

      let writeCursor = 0;
      const dampRate = reducedMotion ? 28 : 14;
      for (let q = 0; q < layer.animQueue.length; q += 1) {
        const idx = layer.animQueue[q];
        const nextVal = THREE.MathUtils.damp(layer.currentCut[idx], layer.targetCut[idx], dampRate, dt);
        if (Math.abs(nextVal - layer.targetCut[idx]) < 0.012) {
          layer.currentCut[idx] = layer.targetCut[idx];
          layer.inAnimQueue[idx] = 0;
        } else {
          layer.currentCut[idx] = nextVal;
          layer.animQueue[writeCursor++] = idx;
        }
        this.writeInstanceMatrix(layer, idx);
      }
      layer.animQueue.length = writeCursor;
      layer.mesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Graceful stubble & shears fade-out right after full cleanup
    if (this.fadingOut) {
      this.completionFade = Math.max(0, this.completionFade - dt * (reducedMotion ? 4.5 : 1.65));
      for (let l = 0; l < this.layers.length; l += 1) {
        const layer = this.layers[l];
        for (let i = 0; i < layer.count; i += 1) {
          this.writeInstanceMatrix(layer, i);
        }
        layer.mesh.instanceMatrix.needsUpdate = true;
      }
      this.shearsGroup.scale.setScalar(1.22 * this.completionFade);
      this.shearsShadowMesh.visible = false;
      this.guideRingMesh.visible = false;

      if (this.completionFade <= 0.002 && this.activeClippingCount === 0) {
        this.fadingOut = false;
        this.rootGroup.visible = false;
        this.shearsHitbox.visible = false;
        this.shearsGroup.scale.setScalar(1.22);
        return;
      }
    }

    // 5. Update tumbling clipped grass particle pool
    if (this.activeClippingCount > 0) {
      let alive = 0;
      for (let i = 0; i < this.clippings.length; i += 1) {
        const p = this.clippings[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          _mat4.makeScale(0, 0, 0);
          this.clippingInst.setMatrixAt(i, _mat4);
          continue;
        }
        alive += 1;
        p.vy -= 5.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        // Soft bounce off meadow surface
        if (p.y < MEADOW_TOP_Y + 0.02) {
          p.y = MEADOW_TOP_Y + 0.02;
          p.vy = Math.abs(p.vy) * 0.22;
          p.vx *= 0.65;
          p.vz *= 0.65;
        }

        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        const lifeT = p.age / p.life;
        const shrink = lifeT > 0.62 ? Math.max(0, 1 - (lifeT - 0.62) / 0.38) : 1;
        _pos.set(p.x, p.y, p.z);
        _euler.set(p.rx, p.ry, p.rz);
        _quat.setFromEuler(_euler);
        _scale.setScalar(p.scale * shrink);
        _mat4.compose(_pos, _quat, _scale);
        this.clippingInst.setMatrixAt(i, _mat4);
      }
      this.activeClippingCount = alive;
      this.clippingInst.instanceMatrix.needsUpdate = true;
      if (alive === 0) this.clippingInst.visible = false;
    }

    // 6. Update composite 3D insects (idle foraging + scatter/flee)
    this.updateInsects(dt, elapsedSec, reducedMotion);

    // 7. Update articulated 3D garden shears (rhythmic resting nudge vs active mowing glide)
    this.updateShears(dt, reducedMotion);
  }

  private updateInsects(dt: number, elapsedSec: number, reducedMotion: boolean): void {
    for (let i = 0; i < this.insects.length; i += 1) {
      const bug = this.insects[i];
      if (!bug.group.visible) continue;

      if (bug.fleeing) {
        bug.fleeProgress = Math.min(1, bug.fleeProgress + dt * (bug.kind === 'gnat' ? 1.55 : 1.18));
        const t = bug.fleeProgress;
        if (bug.kind === 'gnat') {
          bug.x += bug.fleeDirX * dt * 2.4;
          bug.z += bug.fleeDirZ * dt * 2.4;
          bug.y += dt * 2.2;
          if (bug.leftWing && bug.rightWing) {
            const flap = Math.sin(elapsedSec * 46 + bug.phase) * 0.85;
            bug.leftWing.rotation.z = flap;
            bug.rightWing.rotation.z = -flap;
          }
        } else if (bug.kind === 'grasshopper') {
          bug.x += bug.fleeDirX * dt * 2.8;
          bug.z += bug.fleeDirZ * dt * 2.8;
          bug.y = MEADOW_TOP_Y + 0.02 + Math.sin(t * Math.PI) * 1.15;
          bug.group.rotation.y = Math.atan2(bug.fleeDirX, bug.fleeDirZ);
        } else {
          // Caterpillar & beetles scurry briskly outward and shrink beneath grass
          const spd = bug.kind === 'caterpillar' ? 0.95 : 1.75;
          bug.x += bug.fleeDirX * dt * spd;
          bug.z += bug.fleeDirZ * dt * spd;
          bug.group.rotation.y = Math.atan2(bug.fleeDirX, bug.fleeDirZ);
        }
        const fadeScale = Math.max(0.001, 1 - t * t);
        bug.group.position.set(bug.x, bug.y, bug.z);
        bug.group.scale.setScalar(fadeScale);
        if (t >= 1) {
          bug.group.visible = false;
        }
        continue;
      }

      if (reducedMotion) continue;

      if (bug.kind === 'caterpillar') {
        const ang = elapsedSec * bug.speed * 0.45 + bug.phase;
        const nextX = Math.max(-3.0, Math.min(3.0, bug.homeX + Math.cos(ang) * bug.radius));
        const nextZ = Math.max(-3.0, Math.min(3.0, bug.homeZ + Math.sin(ang * 0.85) * bug.radius));
        const dx = nextX - bug.x;
        const dz = nextZ - bug.z;
        if (dx * dx + dz * dz > 1e-7) {
          bug.yaw = Math.atan2(dx, dz);
        }
        bug.x = nextX;
        bug.z = nextZ;
        bug.group.position.set(bug.x, MEADOW_TOP_Y + 0.035, bug.z);
        bug.group.rotation.y = bug.yaw;

        // Peristaltic inchworm undulation wave across segments
        if (bug.segments) {
          for (let s = 0; s < bug.segments.length; s += 1) {
            const wave = Math.max(0, Math.sin(elapsedSec * 4.4 - s * 0.72 + bug.phase));
            bug.segments[s].position.y = 0.04 + wave * 0.034;
          }
        }
      } else if (bug.kind === 'ladybug' || bug.kind === 'beetle') {
        const ang = elapsedSec * bug.speed * 0.7 + bug.phase;
        const nextX = Math.max(-3.05, Math.min(3.05, bug.homeX + Math.cos(ang) * bug.radius));
        const nextZ = Math.max(
          -3.05,
          Math.min(3.05, bug.homeZ + Math.sin(ang * 1.45) * bug.radius * 0.72)
        );
        const dx = nextX - bug.x;
        const dz = nextZ - bug.z;
        if (dx * dx + dz * dz > 1e-7) {
          bug.yaw = Math.atan2(dx, dz);
        }
        bug.x = nextX;
        bug.z = nextZ;
        bug.group.position.set(bug.x, MEADOW_TOP_Y + 0.022, bug.z);
        bug.group.rotation.y = bug.yaw;

        if (bug.legs) {
          for (let l = 0; l < bug.legs.length; l += 1) {
            const sign = l % 2 === 0 ? 1 : -1;
            bug.legs[l].rotation.y = Math.sin(elapsedSec * 14 + l * 1.4 + bug.phase) * 0.28 * sign;
          }
        }
      } else if (bug.kind === 'gnat') {
        const t = elapsedSec * bug.speed + bug.phase;
        bug.x = bug.homeX + Math.sin(t) * bug.radius + Math.cos(t * 2.3) * 0.09;
        bug.z = bug.homeZ + Math.cos(t * 0.87) * bug.radius + Math.sin(t * 1.9) * 0.08;
        const bobY = bug.y + Math.sin(t * 2.7) * 0.09;
        bug.group.position.set(bug.x, bobY, bug.z);
        bug.group.rotation.y = Math.cos(t) * 1.2;
        if (bug.leftWing && bug.rightWing) {
          const flap = Math.sin(elapsedSec * 38 + bug.phase) * 0.78;
          bug.leftWing.rotation.z = flap;
          bug.rightWing.rotation.z = -flap;
        }
      } else if (bug.kind === 'grasshopper') {
        if (bug.hopDuration > 0) {
          bug.hopTimer += dt;
          const p = Math.min(1, bug.hopTimer / bug.hopDuration);
          bug.x = THREE.MathUtils.lerp(bug.hopStartX, bug.hopEndX, p);
          bug.z = THREE.MathUtils.lerp(bug.hopStartZ, bug.hopEndZ, p);
          bug.y = MEADOW_TOP_Y + 0.02 + Math.sin(p * Math.PI) * bug.hopHeight;
          bug.group.position.set(bug.x, bug.y, bug.z);
          bug.group.rotation.x = Math.cos(p * Math.PI) * -0.35;
          if (p >= 1) {
            bug.hopDuration = 0;
            bug.hopTimer = 1.9 + Math.random() * 2.8;
            bug.group.rotation.x = 0;
          }
        } else {
          bug.hopTimer -= dt;
          // Subtle breathing bob
          bug.group.position.set(
            bug.x,
            MEADOW_TOP_Y + 0.02 + Math.sin(elapsedSec * 3.1 + bug.phase) * 0.008,
            bug.z
          );
          if (bug.hopTimer <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 0.55 + Math.random() * 0.65;
            bug.hopStartX = bug.x;
            bug.hopStartZ = bug.z;
            bug.hopEndX = Math.max(-2.95, Math.min(2.95, bug.homeX + Math.cos(ang) * dist));
            bug.hopEndZ = Math.max(-2.95, Math.min(2.95, bug.homeZ + Math.sin(ang) * dist));
            bug.hopDuration = 0.42;
            bug.hopHeight = 0.36 + Math.random() * 0.24;
            bug.hopTimer = 0;
            bug.yaw = Math.atan2(bug.hopEndX - bug.hopStartX, bug.hopEndZ - bug.hopStartZ);
            bug.group.rotation.y = bug.yaw;
          }
        }
      }
    }
  }

  private updateShears(dt: number, reducedMotion: boolean): void {
    if (!this.active || this.fadingOut) return;

    this.snipEnergy = Math.max(0, this.snipEnergy - dt * 5.2);

    const inAction = (this.trimMode && this.pointerVisible) || this.sweeping;
    if (inAction) {
      const targetX = this.pointerWorldX;
      const targetY = MEADOW_TOP_Y + 0.44;
      const targetZ = this.pointerWorldZ;

      this.shearsGroup.position.x = THREE.MathUtils.damp(this.shearsGroup.position.x, targetX, 20, dt);
      this.shearsGroup.position.y = THREE.MathUtils.damp(this.shearsGroup.position.y, targetY, 18, dt);
      this.shearsGroup.position.z = THREE.MathUtils.damp(this.shearsGroup.position.z, targetZ, 20, dt);

      // Smooth forward tilt & yaw aligned with swipe direction
      const vx = this.shearsGroup.position.x - this.lastShearsX;
      const vz = this.shearsGroup.position.z - this.lastShearsZ;
      this.lastShearsX = this.shearsGroup.position.x;
      this.lastShearsZ = this.shearsGroup.position.z;

      const targetYaw = Math.hypot(vx, vz) > 0.008 ? Math.atan2(-vx, -vz) : 0.72;
      this.shearsGroup.rotation.y = THREE.MathUtils.damp(this.shearsGroup.rotation.y, targetYaw, 10, dt);
      this.shearsGroup.rotation.x = THREE.MathUtils.damp(this.shearsGroup.rotation.x, 0.28, 12, dt);
      this.shearsGroup.rotation.z = THREE.MathUtils.damp(this.shearsGroup.rotation.z, 0, 12, dt);

      // Rapid rhythmic open/close snip while trimming
      const snipCycle =
        this.snipEnergy > 0.02
          ? Math.abs(Math.sin(this.snipEnergy * Math.PI * 2.2)) * 0.36
          : this.sweeping
            ? Math.abs(Math.sin(this.sweepProgress * Math.PI * 16)) * 0.34
            : 0.28;
      this.shearsHalfA.rotation.y = 0.06 + snipCycle;
      this.shearsHalfB.rotation.y = -(0.06 + snipCycle);

      // Update ground guide ring
      this.guideRingMesh.visible = this.trimMode && !this.sweeping;
      this.guideRingMesh.position.x = this.shearsGroup.position.x;
      this.guideRingMesh.position.z = this.shearsGroup.position.z;
      this.guideRingMat.opacity = THREE.MathUtils.damp(this.guideRingMat.opacity, 0.56, 12, dt);
      return;
    }

    // Resting gently beside the front-right stone rim — rhythmic 3-beat suggestive vibration!
    this.guideRingMat.opacity = THREE.MathUtils.damp(this.guideRingMat.opacity, 0, 14, dt);
    if (this.guideRingMat.opacity < 0.01) this.guideRingMesh.visible = false;

    this.nudgeClock += dt;
    let wiggleYaw = 0;
    let wiggleRoll = 0;
    let liftY = this.shearsHovered ? 0.06 : 0;
    let bladeOpen = this.shearsHovered ? 0.32 : 0.2;

    if (!reducedMotion && !this.trimMode) {
      // Initial calm beat (0.55s), then 3 crisp inviting wiggle + snip beats over ~1.1s, repeating every 4.2s
      const cycle = this.nudgeClock < 0.55 ? -1 : (this.nudgeClock - 0.55) % 4.2;
      if (cycle >= 0 && cycle < 1.14) {
        const beat = cycle / 0.38; // 0..3
        const localT = beat - Math.floor(beat); // 0..1 per beat
        const env = Math.sin(localT * Math.PI);
        const dir = Math.floor(beat) % 2 === 0 ? 1 : -1;
        wiggleYaw = Math.sin(localT * Math.PI * 2) * 0.14 * dir;
        wiggleRoll = env * 0.11 * dir;
        liftY += env * 0.055;
        bladeOpen = 0.08 + env * 0.32; // Articulated double-blade snip!
      }
    }

    this.shearsGroup.position.x = THREE.MathUtils.damp(this.shearsGroup.position.x, SHEARS_REST_X, 10, dt);
    this.shearsGroup.position.y = THREE.MathUtils.damp(
      this.shearsGroup.position.y,
      SHEARS_REST_Y + liftY,
      14,
      dt
    );
    this.shearsGroup.position.z = THREE.MathUtils.damp(this.shearsGroup.position.z, SHEARS_REST_Z, 10, dt);
    this.shearsGroup.rotation.y = THREE.MathUtils.damp(
      this.shearsGroup.rotation.y,
      SHEARS_REST_YAW + wiggleYaw,
      18,
      dt
    );
    this.shearsGroup.rotation.x = THREE.MathUtils.damp(this.shearsGroup.rotation.x, 0, 12, dt);
    this.shearsGroup.rotation.z = THREE.MathUtils.damp(this.shearsGroup.rotation.z, wiggleRoll, 18, dt);

    this.shearsHalfA.rotation.y = THREE.MathUtils.damp(this.shearsHalfA.rotation.y, bladeOpen, 18, dt);
    this.shearsHalfB.rotation.y = THREE.MathUtils.damp(this.shearsHalfB.rotation.y, -bladeOpen, 18, dt);
    this.lastShearsX = this.shearsGroup.position.x;
    this.lastShearsZ = this.shearsGroup.position.z;
  }

  public dispose(): void {
    this.clearInsects();
    for (let i = 0; i < this.disposables.length; i += 1) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}
