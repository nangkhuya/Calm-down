import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ResolvedTheme } from '../../../config/themeConfig.ts';
import { resolveAssetSrc } from '../../../utils/standaloneAssets.ts';
import { isWebGLSupported } from './GardenCanvas3D.tsx';
import { renderThemeBlendedGatewayUrl } from './gatewayArtworkBlend.ts';
import {
  createBrownSquirrelRig,
  createWhiteRabbitRig,
  disposeTreeSceneAssets,
  type BrownSquirrelRig,
  type TreeSceneAssets,
  type WhiteRabbitRig,
} from './mindGardenTreeModels.ts';

interface MindGardenTreeCoverProps {
  onEnterGarden: () => void;
  theme?: ResolvedTheme;
  isDark?: boolean;
  reducedMotion?: boolean;
}

const GATEWAY_IMAGE_SRC = '/assets/aistudio/image_d27e3c37.webp';
const IMAGE_ASPECT = 736 / 977;

// Scratch math objects at module scope (zero GC inside animation loop)
const _ndcVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _tanA = new THREE.Vector3();
const _tanB = new THREE.Vector3();

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const renderer = String(gl.getParameter(param) ?? '').toLowerCase();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

function createSoftShadowTexture(assets: TreeSceneAssets): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(38, 44, 38, 0.34)');
    grad.addColorStop(0.5, 'rgba(48, 54, 48, 0.16)');
    grad.addColorStop(1, 'rgba(48, 54, 48, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  assets.textures.push(tex);
  return tex;
}

function imageUvToWorld(
  u: number,
  v: number,
  targetZ: number,
  canvasW: number,
  canvasH: number,
  camera: THREE.PerspectiveCamera,
  out: THREE.Vector3
): THREE.Vector3 {
  const imgW = Math.min(canvasW, canvasH * IMAGE_ASPECT);
  const imgH = imgW / IMAGE_ASPECT;
  const px = (canvasW - imgW) * 0.5 + u * imgW;
  const py = (canvasH - imgH) * 0.5 + v * imgH;
  const ndcX = (px / canvasW) * 2 - 1;
  const ndcY = 1 - (py / canvasH) * 2;
  _ndcVec.set(ndcX, ndcY, 0.5).unproject(camera);
  _rayDir.copy(_ndcVec).sub(camera.position).normalize();
  const t = (targetZ - camera.position.z) / _rayDir.z;
  return out.copy(camera.position).addScaledVector(_rayDir, t);
}

function evalQuadBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const inv = 1 - t;
  const a = inv * inv;
  const b = 2 * inv * t;
  const c = t * t;
  return out.set(
    a * p0.x + b * p1.x + c * p2.x,
    a * p0.y + b * p1.y + c * p2.y,
    a * p0.z + b * p1.z + c * p2.z
  );
}

interface HopSample {
  pathT: number;
  hopY: number;
  pitch: number;
  squashY: number;
  squashXZ: number;
  stridePhase: number;
  isAirborne: boolean;
}

/**
 * Evaluates 3 discrete, natural hops with ground crouch, parabolic flight,
 * and soft landing absorption so critters never slide across the ground.
 */
function sampleNaturalHops(
  progress: number,
  hopHeights: readonly [number, number, number]
): HopSample {
  const u = THREE.MathUtils.clamp(progress, 0, 1);
  if (u <= 0) {
    return {
      pathT: 0,
      hopY: 0,
      pitch: 0,
      squashY: 1,
      squashXZ: 1,
      stridePhase: 0,
      isAirborne: false,
    };
  }
  if (u >= 1) {
    return {
      pathT: 1,
      hopY: 0,
      pitch: 0,
      squashY: 1,
      squashXZ: 1,
      stridePhase: 0,
      isAirborne: false,
    };
  }

  const hopCount = 3;
  const scaled = u * hopCount;
  const hopIdx = Math.min(hopCount - 1, Math.floor(scaled));
  const local = scaled - hopIdx;

  let hopFactor = 0;
  let hopY = 0;
  let pitch = 0;
  let squashY = 1;
  let squashXZ = 1;
  let stridePhase = 0;
  let isAirborne = false;

  if (local < 0.16) {
    // Anticipation crouch before spring
    const crouch = Math.sin((local / 0.16) * Math.PI);
    hopFactor = 0;
    squashY = 1 - 0.12 * crouch;
    squashXZ = 1 + 0.06 * crouch;
    pitch = 0.16 * crouch;
  } else if (local < 0.84) {
    // Parabolic airborne leap
    isAirborne = true;
    const air = (local - 0.16) / 0.68;
    hopFactor = air * air * (3 - 2 * air);
    const arc = 4 * air * (1 - air);
    hopY = arc * hopHeights[hopIdx];
    pitch = THREE.MathUtils.lerp(-0.28, 0.22, air);
    squashY = 1 + 0.08 * arc;
    squashXZ = 1 - 0.03 * arc;
    stridePhase = air * Math.PI;
  } else {
    // Soft landing cushion
    const land = Math.sin(((local - 0.84) / 0.16) * Math.PI);
    hopFactor = 1;
    squashY = 1 - 0.11 * land;
    squashXZ = 1 + 0.06 * land;
    pitch = 0.1 * land;
  }

  return {
    pathT: (hopIdx + hopFactor) / hopCount,
    hopY,
    pitch,
    squashY,
    squashXZ,
    stridePhase,
    isAirborne,
  };
}

interface ImagePoint {
  u: number;
  v: number;
  z: number;
}

type CaveCritterMode = 'outside' | 'entering' | 'inside' | 'exiting';

interface CaveCritterActor {
  kind: 'rabbit' | 'squirrel';
  mode: CaveCritterMode;
  progress: number; // 0..1 along current active direction
  delayTimer: number;
  enterDelay: number;
  exitDelay: number;
  enterDuration: number;
  exitDuration: number;
  outsideSpot: ImagePoint;
  midSpot: ImagePoint;
  insideSpot: ImagePoint;
  restScale: number;
  insideScale: number;
  restFaceYaw: number;
  currentYaw: number;
  enterHopHeights: readonly [number, number, number];
  exitHopHeights: readonly [number, number, number];
  materials: THREE.MeshStandardMaterial[];
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  smoothedPos: THREE.Vector3;
  hasSmoothedPos: boolean;
  reversalBlendTimer: number;
}

export const MindGardenTreeCover: React.FC<MindGardenTreeCoverProps> = ({
  onEnterGarden,
  theme,
  isDark = false,
  reducedMotion = false,
}) => {
  const effectiveTheme: ResolvedTheme = theme ?? (isDark ? 'dark' : 'light');
  const effectiveDark = effectiveTheme === 'dark';
  const baseImageSrc = resolveAssetSrc(GATEWAY_IMAGE_SRC);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLSupported());
  const [isHovered, setIsHovered] = useState(false);
  const [blendedImageSrc, setBlendedImageSrc] = useState<string | null>(null);
  const [blendFallbackReady, setBlendFallbackReady] = useState(false);

  const isHoveredRef = useRef(false);
  isHoveredRef.current = isHovered;
  const themeRef = useRef<ResolvedTheme>(effectiveTheme);
  themeRef.current = effectiveTheme;
  const isDarkRef = useRef(effectiveDark);
  isDarkRef.current = effectiveDark;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const hoverSyncRef = useRef<((hovered: boolean) => void) | null>(null);

  useEffect(() => {
    hoverSyncRef.current?.(isHovered);
  }, [isHovered]);

  useEffect(() => {
    let cancelled = false;
    setBlendFallbackReady(false);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      const processed = renderThemeBlendedGatewayUrl(img, baseImageSrc, effectiveTheme);
      if (processed) {
        setBlendedImageSrc(processed);
      } else {
        setBlendedImageSrc(null);
        setBlendFallbackReady(true);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setBlendedImageSrc(null);
        setBlendFallbackReady(true);
      }
    };
    img.src = baseImageSrc;

    return () => {
      cancelled = true;
    };
  }, [baseImageSrc, effectiveTheme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLSupported()) {
      setWebglReady(false);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = false;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = isDarkRef.current ? 0.34 : 0.45;
    pmremGenerator.dispose();

    const rect = container.getBoundingClientRect();
    let stageW = Math.max(240, rect.width || 620);
    let stageH = Math.max(220, rect.height || 360);

    const camera = new THREE.PerspectiveCamera(34, stageW / stageH, 0.1, 30);
    camera.position.set(0, 1.15, 6.2);
    camera.lookAt(0, 0.86, 0);
    camera.updateMatrixWorld();
    renderer.setSize(stageW, stageH, false);

    // Soft natural daylight rig to model fur volume over the ink illustration
    const hemiLight = new THREE.HemisphereLight(0xfffdf6, 0x9aa896, 1.02);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e3, 1.38);
    keyLight.position.set(3.8, 5.6, 5.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9eee2, 0.46);
    rimLight.position.set(-4.0, 3.2, -3.5);
    scene.add(rimLight);

    const assets: TreeSceneAssets = { geometries: [], materials: [], textures: [] };
    const shadowTex = createSoftShadowTexture(assets);
    const shadowGeo = new THREE.CircleGeometry(0.18, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    assets.geometries.push(shadowGeo);

    const rabbitMatStart = assets.materials.length;
    const rabbitRig = createWhiteRabbitRig(assets);
    const rabbitMaterials = assets.materials
      .slice(rabbitMatStart)
      .filter((m): m is THREE.MeshStandardMaterial => m instanceof THREE.MeshStandardMaterial);
    scene.add(rabbitRig.root);

    const squirrelMatStart = assets.materials.length;
    const squirrelRig = createBrownSquirrelRig(assets);
    const squirrelMaterials = assets.materials
      .slice(squirrelMatStart)
      .filter((m): m is THREE.MeshStandardMaterial => m instanceof THREE.MeshStandardMaterial);
    scene.add(squirrelRig.root);

    const createCritterShadow = (scaleX: number, scaleZ: number) => {
      const mat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      assets.materials.push(mat);
      const mesh = new THREE.Mesh(shadowGeo, mat);
      mesh.scale.set(scaleX, 1, scaleZ);
      scene.add(mesh);
      return { mesh, mat };
    };

    const squirrelShadow = createCritterShadow(0.95, 1.15);
    const rabbitShadow = createCritterShadow(1.12, 1.28);

    // Squirrel rests outside on the left foreground, Rabbit on the right foreground near the stone;
    // when hovered they hop in staggered turns into the glowing stone archway.
    const squirrelActor: CaveCritterActor = {
      kind: 'squirrel',
      mode: 'outside',
      progress: 0,
      delayTimer: 0,
      enterDelay: 0.05,
      exitDelay: 0.56, // returns after rabbit peeks back out
      enterDuration: 1.24,
      exitDuration: 1.28,
      outsideSpot: { u: 0.23, v: 0.825, z: 0.38 },
      midSpot: { u: 0.34, v: 0.805, z: 0.14 },
      insideSpot: { u: 0.385, v: 0.76, z: -0.92 },
      restScale: 1.16,
      insideScale: 0.72,
      restFaceYaw: 0.74,
      currentYaw: 0.74,
      enterHopHeights: [0.16, 0.22, 0.14],
      exitHopHeights: [0.14, 0.21, 0.15],
      materials: squirrelMaterials,
      shadowMesh: squirrelShadow.mesh,
      shadowMat: squirrelShadow.mat,
      smoothedPos: new THREE.Vector3(),
      hasSmoothedPos: false,
      reversalBlendTimer: 0,
    };

    const rabbitActor: CaveCritterActor = {
      kind: 'rabbit',
      mode: 'outside',
      progress: 0,
      delayTimer: 0,
      enterDelay: 0.5, // starts visibly after squirrel
      exitDelay: 0.08, // hops out first on mouse leave
      enterDuration: 1.52,
      exitDuration: 1.56,
      outsideSpot: { u: 0.54, v: 0.845, z: 0.45 },
      midSpot: { u: 0.435, v: 0.81, z: 0.15 },
      insideSpot: { u: 0.4, v: 0.76, z: -0.92 },
      restScale: 1.2,
      insideScale: 0.74,
      restFaceYaw: -0.58,
      currentYaw: -0.58,
      enterHopHeights: [0.22, 0.27, 0.17],
      exitHopHeights: [0.17, 0.26, 0.2],
      materials: rabbitMaterials,
      shadowMesh: rabbitShadow.mesh,
      shadowMat: rabbitShadow.mat,
      smoothedPos: new THREE.Vector3(),
      hasSmoothedPos: false,
      reversalBlendTimer: 0,
    };

    const updateActorTargets = (hovered: boolean) => {
      if (hovered) {
        if (squirrelActor.mode === 'outside') {
          squirrelActor.mode = 'entering';
          squirrelActor.progress = 0;
          squirrelActor.delayTimer = squirrelActor.enterDelay;
        } else if (squirrelActor.mode === 'exiting') {
          squirrelActor.mode = 'entering';
          squirrelActor.progress = Math.max(0.05, 1 - squirrelActor.progress);
          squirrelActor.delayTimer = 0;
          squirrelActor.reversalBlendTimer = 0.18;
        }

        if (rabbitActor.mode === 'outside') {
          rabbitActor.mode = 'entering';
          rabbitActor.progress = 0;
          rabbitActor.delayTimer = rabbitActor.enterDelay;
        } else if (rabbitActor.mode === 'exiting') {
          rabbitActor.mode = 'entering';
          rabbitActor.progress = Math.max(0.05, 1 - rabbitActor.progress);
          rabbitActor.delayTimer = 0.14;
          rabbitActor.reversalBlendTimer = 0.18;
        }
      } else {
        if (rabbitActor.mode === 'inside') {
          rabbitActor.mode = 'exiting';
          rabbitActor.progress = 0;
          rabbitActor.delayTimer = rabbitActor.exitDelay;
        } else if (rabbitActor.mode === 'entering') {
          rabbitActor.mode = 'exiting';
          rabbitActor.progress = Math.max(0.05, 1 - rabbitActor.progress);
          rabbitActor.delayTimer = 0;
          rabbitActor.reversalBlendTimer = 0.18;
        }

        if (squirrelActor.mode === 'inside') {
          squirrelActor.mode = 'exiting';
          squirrelActor.progress = 0;
          squirrelActor.delayTimer = squirrelActor.exitDelay;
        } else if (squirrelActor.mode === 'entering') {
          squirrelActor.mode = 'exiting';
          squirrelActor.progress = Math.max(0.05, 1 - squirrelActor.progress);
          squirrelActor.delayTimer = 0.16;
          squirrelActor.reversalBlendTimer = 0.18;
        }
      }
    };

    hoverSyncRef.current = updateActorTargets;
    if (isHoveredRef.current) {
      updateActorTargets(true);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let frameId = 0;
    let contextLost = false;
    const clock = new THREE.Clock();

    const applyOpacity = (actor: CaveCritterActor, alpha: number) => {
      const clamped = THREE.MathUtils.clamp(alpha, 0, 1);
      const isTransparent = clamped < 0.995;
      for (const mat of actor.materials) {
        mat.opacity = clamped;
        if (mat.transparent !== isTransparent) {
          mat.transparent = isTransparent;
          mat.depthWrite = !isTransparent;
          mat.needsUpdate = true;
        }
      }
    };

    const updateCritter = (
      actor: CaveCritterActor,
      rig: WhiteRabbitRig | BrownSquirrelRig,
      dt: number,
      elapsed: number,
      reduced: boolean
    ) => {
      if (actor.mode === 'inside') {
        rig.root.visible = false;
        actor.shadowMesh.visible = false;
        return;
      }

      if (actor.delayTimer > 0) {
        actor.delayTimer = Math.max(0, actor.delayTimer - dt);
        if (actor.mode === 'exiting' && actor.progress === 0) {
          rig.root.visible = false;
          actor.shadowMesh.visible = false;
          return;
        }
      } else if (actor.mode === 'entering') {
        const step = reduced ? 1 : dt / actor.enterDuration;
        actor.progress = Math.min(1, actor.progress + step);
        if (actor.progress >= 1) {
          actor.mode = 'inside';
          rig.root.visible = false;
          actor.shadowMesh.visible = false;
          return;
        }
      } else if (actor.mode === 'exiting') {
        const step = reduced ? 1 : dt / actor.exitDuration;
        actor.progress = Math.min(1, actor.progress + step);
        if (actor.progress >= 1) {
          actor.mode = 'outside';
          actor.progress = 0;
        }
      }

      rig.root.visible = true;
      actor.shadowMesh.visible = true;

      if (actor.mode === 'entering') {
        imageUvToWorld(
          actor.outsideSpot.u,
          actor.outsideSpot.v,
          actor.outsideSpot.z,
          stageW,
          stageH,
          camera,
          _p0
        );
        imageUvToWorld(
          actor.midSpot.u,
          actor.midSpot.v,
          actor.midSpot.z,
          stageW,
          stageH,
          camera,
          _p1
        );
        imageUvToWorld(
          actor.insideSpot.u,
          actor.insideSpot.v,
          actor.insideSpot.z,
          stageW,
          stageH,
          camera,
          _p2
        );
      } else if (actor.mode === 'exiting') {
        imageUvToWorld(
          actor.insideSpot.u,
          actor.insideSpot.v,
          actor.insideSpot.z,
          stageW,
          stageH,
          camera,
          _p0
        );
        imageUvToWorld(
          actor.midSpot.u,
          actor.midSpot.v,
          actor.midSpot.z,
          stageW,
          stageH,
          camera,
          _p1
        );
        imageUvToWorld(
          actor.outsideSpot.u,
          actor.outsideSpot.v,
          actor.outsideSpot.z,
          stageW,
          stageH,
          camera,
          _p2
        );
      } else {
        imageUvToWorld(
          actor.outsideSpot.u,
          actor.outsideSpot.v,
          actor.outsideSpot.z,
          stageW,
          stageH,
          camera,
          _p0
        );
        _p1.copy(_p0);
        _p2.copy(_p0);
      }

      let hopY = 0;
      let pitch = 0;
      let squashY = 1;
      let squashXZ = 1;
      let stridePhase = 0;
      let isAirborne = false;
      let scale = actor.restScale;
      let alpha = 1;
      let desiredYaw = actor.restFaceYaw;

      if (actor.mode === 'outside') {
        _pos.copy(_p0);
        if (!reduced) {
          const breathe = Math.sin(elapsed * 2.2 + (actor.kind === 'rabbit' ? 0 : 1.6));
          squashY = 1 + breathe * 0.015;
          squashXZ = 1 - breathe * 0.008;
        }
      } else {
        const hopHeights =
          actor.mode === 'entering' ? actor.enterHopHeights : actor.exitHopHeights;
        const hop = sampleNaturalHops(actor.progress, hopHeights);
        evalQuadBezier(_p0, _p1, _p2, hop.pathT, _pos);

        hopY = hop.hopY;
        pitch = hop.pitch;
        squashY = hop.squashY;
        squashXZ = hop.squashXZ;
        stridePhase = hop.stridePhase;
        isAirborne = hop.isAirborne;

        const caveDepthFactor = actor.mode === 'entering' ? hop.pathT : 1 - hop.pathT;
        scale = THREE.MathUtils.lerp(actor.restScale, actor.insideScale, caveDepthFactor);

        // Fade softly into the glowing white cave entrance once past the stone threshold
        if (caveDepthFactor > 0.62) {
          alpha = 1 - THREE.MathUtils.smoothstep(caveDepthFactor, 0.62, 0.98);
        }

        const tA = Math.min(0.96, hop.pathT);
        const tB = Math.min(1, tA + 0.04);
        evalQuadBezier(_p0, _p1, _p2, tA, _tanA);
        evalQuadBezier(_p0, _p1, _p2, tB, _tanB);
        const dx = _tanB.x - _tanA.x;
        const dz = _tanB.z - _tanA.z;
        if (dx * dx + dz * dz > 1e-6) {
          desiredYaw = Math.atan2(dx, dz);
        }

        if (actor.mode === 'exiting' && actor.progress > 0.84) {
          const settle = (actor.progress - 0.84) / 0.16;
          let diff = actor.restFaceYaw - desiredYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          desiredYaw += diff * settle;
        }
      }

      if (actor.reversalBlendTimer > 0 && actor.hasSmoothedPos) {
        actor.reversalBlendTimer = Math.max(0, actor.reversalBlendTimer - dt);
        actor.smoothedPos.lerp(_pos, Math.min(1, dt * 14));
      } else {
        actor.smoothedPos.copy(_pos);
        actor.hasSmoothedPos = true;
      }

      rig.root.position.set(
        actor.smoothedPos.x,
        actor.smoothedPos.y + hopY,
        actor.smoothedPos.z
      );
      rig.root.scale.set(scale * squashXZ, scale * squashY, scale * squashXZ);

      let yawDiff = desiredYaw - actor.currentYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      actor.currentYaw += yawDiff * Math.min(1, dt * 13);
      rig.root.rotation.y = actor.currentYaw;
      rig.bodyGroup.rotation.x = pitch;

      applyOpacity(actor, alpha);

      // Ground contact shadow stays anchored on ground plane and dims when leaping or inside mist
      actor.shadowMesh.position.set(
        actor.smoothedPos.x,
        actor.smoothedPos.y + 0.004,
        actor.smoothedPos.z
      );
      const hopShrink = Math.max(0.55, 1 - hopY * 1.6);
      actor.shadowMesh.scale.set(
        (actor.kind === 'rabbit' ? 1.12 : 0.95) * (scale / actor.restScale) * hopShrink,
        1,
        (actor.kind === 'rabbit' ? 1.28 : 1.15) * (scale / actor.restScale) * hopShrink
      );
      const baseShadowOpacity = themeRef.current === 'dark' ? 0.86 : 0.62;
      actor.shadowMat.opacity = baseShadowOpacity * alpha * Math.max(0.35, 1 - hopY * 2.1);

      // Expressive secondary limb, ear & tail motion
      if (actor.kind === 'rabbit' && 'earL' in rig) {
        if (actor.mode === 'outside') {
          const sniff = reduced ? 0 : Math.sin(elapsed * 4.5) * 0.06;
          rig.headGroup.rotation.x = 0.05 + sniff;
          rig.headGroup.rotation.y = reduced ? 0 : Math.sin(elapsed * 1.1) * 0.12;
          rig.earL.rotation.x = -0.18 + Math.sin(elapsed * 2.3) * 0.08;
          rig.earR.rotation.x = -0.18 + Math.cos(elapsed * 2.3) * 0.08;
          rig.hindLegL.rotation.x = 0;
          rig.hindLegR.rotation.x = 0;
          rig.frontLegL.rotation.x = 0;
          rig.frontLegR.rotation.x = 0;
        } else if (isAirborne) {
          const kick = Math.sin(stridePhase) * 0.62;
          rig.hindLegL.rotation.x = -kick;
          rig.hindLegR.rotation.x = -kick;
          rig.frontLegL.rotation.x = kick * 0.85;
          rig.frontLegR.rotation.x = kick * 0.85;
          rig.earL.rotation.x = -0.38 - Math.sin(stridePhase) * 0.25;
          rig.earR.rotation.x = -0.38 - Math.sin(stridePhase) * 0.25;
        } else {
          rig.hindLegL.rotation.x = 0.18;
          rig.hindLegR.rotation.x = 0.18;
          rig.frontLegL.rotation.x = -0.15;
          rig.frontLegR.rotation.x = -0.15;
          rig.earL.rotation.x = -0.22;
          rig.earR.rotation.x = -0.22;
        }
      } else if (actor.kind === 'squirrel' && 'tailGroup' in rig) {
        if (actor.mode === 'outside') {
          const twitch = reduced ? 0 : Math.sin(elapsed * 3.8) * 0.14;
          rig.tailGroup.rotation.x = twitch;
          rig.tailTipGroup.rotation.x = reduced ? 0 : Math.cos(elapsed * 4.4) * 0.16;
          rig.headGroup.rotation.y = reduced ? 0 : Math.sin(elapsed * 1.6) * 0.2;
          rig.hindLegL.rotation.x = 0;
          rig.hindLegR.rotation.x = 0;
          rig.frontLegL.rotation.x = 0;
          rig.frontLegR.rotation.x = 0;
        } else if (isAirborne) {
          const kick = Math.sin(stridePhase) * 0.72;
          rig.hindLegL.rotation.x = -kick;
          rig.hindLegR.rotation.x = -kick;
          rig.frontLegL.rotation.x = kick * 0.9;
          rig.frontLegR.rotation.x = kick * 0.9;
          rig.tailGroup.rotation.x = -0.24 + Math.sin(stridePhase) * 0.34;
          rig.tailTipGroup.rotation.x = Math.cos(stridePhase) * 0.26;
        } else {
          rig.hindLegL.rotation.x = 0.2;
          rig.hindLegR.rotation.x = 0.2;
          rig.frontLegL.rotation.x = -0.16;
          rig.frontLegR.rotation.x = -0.16;
          rig.tailGroup.rotation.x = 0.08;
        }
      }
    };

    const tick = () => {
      if (disposed || contextLost) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const reduced = reducedMotionRef.current;

      const activeTheme = themeRef.current;
      if (activeTheme === 'dark') {
        hemiLight.color.setHex(0xd2dbd0);
        hemiLight.groundColor.setHex(0x3a3d35);
        hemiLight.intensity = 0.72;
        keyLight.color.setHex(0xece4cf);
        keyLight.intensity = 0.96;
        rimLight.color.setHex(0x8ea69a);
        rimLight.intensity = 0.42;
        scene.environmentIntensity = 0.28;
      } else if (activeTheme === 'fresh') {
        hemiLight.color.setHex(0xf3faff);
        hemiLight.groundColor.setHex(0x8fa8b8);
        hemiLight.intensity = 1.04;
        keyLight.color.setHex(0xf8fcff);
        keyLight.intensity = 1.32;
        rimLight.color.setHex(0xd0e9f7);
        rimLight.intensity = 0.52;
        scene.environmentIntensity = 0.44;
      } else {
        hemiLight.color.setHex(0xfffdf6);
        hemiLight.groundColor.setHex(0x9aa896);
        hemiLight.intensity = 1.02;
        keyLight.color.setHex(0xfff6e3);
        keyLight.intensity = 1.38;
        rimLight.color.setHex(0xd9eee2);
        rimLight.intensity = 0.46;
        scene.environmentIntensity = 0.45;
      }

      updateCritter(squirrelActor, squirrelRig, dt, elapsed, reduced);
      updateCritter(rabbitActor, rabbitRig, dt, elapsed, reduced);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const ctx = renderer.getContext() as WebGL2RenderingContext;
        const sync = ctx.fenceSync?.(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        if (sync) {
          const poll = () => {
            if (disposed) return;
            const status = ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
            if (status === ctx.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              ctx.deleteSync(sync);
              frameId = window.setTimeout(tick, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(tick, 80);
        }
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      if (disposed) return;
      const r = container.getBoundingClientRect();
      stageW = Math.max(240, r.width || 620);
      stageH = Math.max(220, r.height || 360);
      camera.aspect = stageW / stageH;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.setSize(stageW, stageH, false);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      clock.getDelta();
      tick();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    tick();

    return () => {
      disposed = true;
      hoverSyncRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      envTarget.dispose();
      disposeTreeSceneAssets(assets);
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const handleEnterHover = () => setIsHovered(true);
  const handleLeaveHover = () => setIsHovered(false);

  const portalAuraBackground =
    effectiveTheme === 'dark'
      ? 'radial-gradient(ellipse 25% 32% at 39% 55%, rgba(206, 210, 194, 0.14) 0%, rgba(168, 178, 160, 0.05) 52%, transparent 100%)'
      : effectiveTheme === 'fresh'
        ? 'radial-gradient(ellipse 27% 34% at 39% 55%, rgba(255, 255, 255, 0.72) 0%, rgba(226, 240, 249, 0.24) 55%, transparent 100%)'
        : 'radial-gradient(ellipse 27% 34% at 39% 55%, rgba(255, 252, 240, 0.72) 0%, rgba(246, 241, 231, 0.2) 55%, transparent 100%)';

  const thresholdShadowBackground =
    effectiveTheme === 'dark'
      ? 'radial-gradient(ellipse 36% 100% at 45% 50%, rgba(8, 8, 6, 0.52) 0%, rgba(8, 8, 6, 0.18) 56%, transparent 100%)'
      : effectiveTheme === 'fresh'
        ? 'radial-gradient(ellipse 36% 100% at 45% 50%, rgba(43, 75, 92, 0.10) 0%, rgba(43, 75, 92, 0.03) 58%, transparent 100%)'
        : 'radial-gradient(ellipse 36% 100% at 45% 50%, rgba(82, 72, 54, 0.11) 0%, rgba(82, 72, 54, 0.03) 58%, transparent 100%)';

  const displaySrc = blendedImageSrc ?? baseImageSrc;
  const imageVisible = Boolean(blendedImageSrc) || blendFallbackReady;
  const usingFallbackCssBlend = !blendedImageSrc && blendFallbackReady;

  return (
    <div
      onMouseEnter={handleEnterHover}
      onMouseLeave={handleLeaveHover}
      onFocus={handleEnterHover}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          handleLeaveHover();
        }
      }}
      className="relative flex w-full flex-col items-center justify-between bg-transparent text-center"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onEnterGarden}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onEnterGarden();
          }
        }}
        aria-label="Cổng đá Vườn Tâm — bấm để vào thăm vườn tâm"
        className="group relative flex h-[310px] w-full cursor-pointer select-none items-center justify-center overflow-visible rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] sm:h-[365px] md:h-[410px]"
      >
        <div className="pointer-events-none relative flex h-full items-center justify-center">
          {/* Subtle atmospheric glow breathing behind the stone archway opening */}
          <div
            aria-hidden="true"
            style={{ background: portalAuraBackground }}
            className="absolute inset-0 z-0 transition-opacity duration-500 group-hover:opacity-100 opacity-90"
          />

          {/* Theme-blended watercolor & ink artwork preserving full aspect alignment for 3D critters */}
          <img
            src={displaySrc}
            alt="Cổng vòm đá phủ dây leo xanh dẫn vào Vườn Tâm"
            draggable={false}
            referrerPolicy="no-referrer"
            style={
              usingFallbackCssBlend
                ? {
                    WebkitMaskImage:
                      'radial-gradient(ellipse 46% 45% at 50% 48%, rgba(0,0,0,1) 34%, rgba(0,0,0,0.75) 60%, rgba(0,0,0,0) 94%)',
                    maskImage:
                      'radial-gradient(ellipse 46% 45% at 50% 48%, rgba(0,0,0,1) 34%, rgba(0,0,0,0.75) 60%, rgba(0,0,0,0) 94%)',
                  }
                : undefined
            }
            className={`relative z-[1] mx-auto h-full w-auto max-w-full select-none object-contain transition-[opacity,transform,filter] duration-300 ease-out group-hover:scale-[1.008] ${
              imageVisible ? 'opacity-100' : 'opacity-0'
            } ${usingFallbackCssBlend && effectiveDark ? 'brightness-[0.76] contrast-[1.08]' : ''}`}
          />

          {/* Soft ground contact anchor + smooth bottom threshold mist into var(--paper) */}
          <div
            aria-hidden="true"
            style={{ background: thresholdShadowBackground }}
            className="pointer-events-none absolute inset-x-[12%] bottom-[11.5%] z-[2] h-5 blur-[6px]"
          />
          <div
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(to top, var(--paper) 0%, color-mix(in srgb, var(--paper) 55%, transparent) 42%, transparent 100%)',
            }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-[13%]"
          />
        </div>

        {webglReady ? (
          <div ref={mountRef} className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
        ) : (
          /* Lightweight 2D fallback when WebGL is unavailable */
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center pb-12"
          >
            <div className="relative h-20 w-56">
              <span
                className={`absolute bottom-1 left-6 inline-block h-6 w-6 rounded-full bg-[#8D5632] shadow-sm transition-all duration-700 ease-out ${
                  isHovered
                    ? 'translate-x-14 -translate-y-4 scale-75 opacity-0'
                    : 'translate-x-0 translate-y-0 scale-100 opacity-100'
                }`}
              />
              <span
                className={`absolute bottom-0 right-10 inline-block h-7 w-7 rounded-full border border-[#D8D3C7] bg-[#FBF9F3] shadow-sm transition-all delay-300 duration-700 ease-out ${
                  isHovered
                    ? '-translate-x-14 -translate-y-5 scale-75 opacity-0'
                    : 'translate-x-0 translate-y-0 scale-100 opacity-100'
                }`}
              />
            </div>
          </div>
        )}
      </div>

      <div className="relative z-10 -mt-3 pb-2 sm:-mt-4">
        <button
          type="button"
          onClick={onEnterGarden}
          className="min-h-[44px] cursor-pointer rounded-full px-5 py-2 font-serif-zen text-base italic text-sage-deep transition-colors hover:bg-surface/75 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] sm:text-lg"
        >
          (vào thăm vườn tâm)
        </button>
      </div>
    </div>
  );
};
