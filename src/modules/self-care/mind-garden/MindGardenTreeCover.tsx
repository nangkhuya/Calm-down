import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isWebGLSupported } from './GardenCanvas3D.tsx';
import {
  createBrownSquirrelRig,
  createHeroTree,
  createMeadowAndFlora,
  createSongbirdRig,
  createWhiteRabbitRig,
  disposeTreeSceneAssets,
  groundHeightAt,
  type SongbirdRig,
  type TreeSceneAssets,
} from './mindGardenTreeModels.ts';

interface MindGardenTreeCoverProps {
  onEnterGarden: () => void;
  isDark?: boolean;
  reducedMotion?: boolean;
}

const LIGHT_BG = new THREE.Color(0xe7f0e1);
const DARK_BG = new THREE.Color(0x16221a);
const LIGHT_MOUND_TINT = new THREE.Color(0xffffff);
const DARK_MOUND_TINT = new THREE.Color(0x3a583d);

// Scratch math objects at module scope (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _bgColor = new THREE.Color();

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

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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

interface BirdFlightActor {
  rig: SongbirdRig;
  origin: THREE.Vector3;
  mid: THREE.Vector3;
  exit: THREE.Vector3;
  enterDelay: number;
  exitDelay: number;
  duration: number;
  flapSpeed: number;
  phase: number;
  baseScale: number;
  // Runtime state: 0 = inside canopy (hidden), 1 = flown off-screen (hidden)
  progress: number;
  delayTimer: number;
  targetState: 0 | 1;
}

type CritterMode = 'hidden' | 'entering' | 'resting' | 'exiting';

interface CritterOrbitActor {
  kind: 'rabbit' | 'squirrel';
  mode: CritterMode;
  delayTimer: number;
  progress: number;
  enterDelay: number;
  exitDelay: number;
  enterDuration: number;
  exitDuration: number;
  baseRadius: number;
  direction: 1 | -1;
  restAngle: number;
  hiddenAngle: number;
  hopCount: number;
  hopHeight: number;
  restFaceYaw: number;
  currentYaw: number;
}

const BIRD_FLIGHT_CONFIGS = [
  // Wave 1 (lead birds)
  {
    origin: [-0.25, 2.38, 0.35],
    mid: [-1.8, 3.15, 0.9],
    exit: [-9.2, 4.8, 2.0],
    enterDelay: 0.0,
    exitDelay: 0.14,
    duration: 1.65,
    flapSpeed: 15.5,
    scale: 1.05,
  },
  {
    origin: [0.32, 2.44, 0.25],
    mid: [1.85, 3.25, 0.8],
    exit: [9.4, 4.95, 1.8],
    enterDelay: 0.16,
    exitDelay: 0.28,
    duration: 1.7,
    flapSpeed: 14.2,
    scale: 0.96,
  },
  // Wave 2 (mid-canopy birds)
  {
    origin: [-0.52, 2.02, 0.28],
    mid: [-2.6, 2.55, 1.15],
    exit: [-9.8, 3.2, 2.4],
    enterDelay: 0.34,
    exitDelay: 0.42,
    duration: 1.78,
    flapSpeed: 16.4,
    scale: 0.92,
  },
  {
    origin: [0.05, 2.58, 0.1],
    mid: [-0.8, 3.9, 0.5],
    exit: [-3.8, 7.2, 1.2],
    enterDelay: 0.46,
    exitDelay: 0.06,
    duration: 1.62,
    flapSpeed: 15.0,
    scale: 1.0,
  },
  {
    origin: [0.58, 1.98, 0.22],
    mid: [2.7, 2.58, 1.05],
    exit: [9.8, 3.3, 2.2],
    enterDelay: 0.58,
    exitDelay: 0.54,
    duration: 1.82,
    flapSpeed: 14.8,
    scale: 0.94,
  },
  // Wave 3 (trailing birds)
  {
    origin: [0.22, 2.52, -0.15],
    mid: [1.5, 3.95, -0.35],
    exit: [4.8, 7.1, -1.2],
    enterDelay: 0.74,
    exitDelay: 0.68,
    duration: 1.72,
    flapSpeed: 15.8,
    scale: 0.88,
  },
  {
    origin: [-0.42, 2.18, -0.25],
    mid: [-2.3, 3.35, -0.6],
    exit: [-9.2, 5.5, -1.5],
    enterDelay: 0.88,
    exitDelay: 0.84,
    duration: 1.85,
    flapSpeed: 13.9,
    scale: 0.9,
  },
  {
    origin: [0.46, 2.16, 0.42],
    mid: [2.3, 2.2, 1.7],
    exit: [9.4, 2.65, 3.4],
    enterDelay: 1.02,
    exitDelay: 0.98,
    duration: 1.7,
    flapSpeed: 16.0,
    scale: 0.86,
  },
] as const;

export const MindGardenTreeCover: React.FC<MindGardenTreeCoverProps> = ({
  onEnterGarden,
  isDark = false,
  reducedMotion = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLSupported());
  const [isHovered, setIsHovered] = useState(false);

  const isHoveredRef = useRef(false);
  isHoveredRef.current = isHovered;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const hoverSyncRef = useRef<((hovered: boolean) => void) | null>(null);

  useEffect(() => {
    hoverSyncRef.current?.(isHovered);
  }, [isHovered]);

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
        alpha: false,
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    const maxAnisotropy = isSoftwareGl
      ? 1
      : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    let themeBlend = isDarkRef.current ? 1 : 0;
    const initBg = themeBlend === 1 ? DARK_BG : LIGHT_BG;
    scene.background = initBg.clone();
    scene.fog = new THREE.FogExp2(initBg.getHex(), 0.024);

    // Studio environment reflections (PMREM + RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = themeBlend === 1 ? 0.25 : 0.42;
    pmremGenerator.dispose();

    const rect = container.getBoundingClientRect();
    const initW = Math.max(240, rect.width || 620);
    const initH = Math.max(220, rect.height || 340);
    const computeFov = (aspect: number) =>
      aspect < 1.45
        ? Math.min(
            50,
            THREE.MathUtils.radToDeg(
              2 *
                Math.atan(
                  Math.tan(THREE.MathUtils.degToRad(37 / 2)) * (1.45 / Math.max(0.82, aspect))
                )
            )
          )
        : 37;

    const camera = new THREE.PerspectiveCamera(computeFov(initW / initH), initW / initH, 0.1, 45);
    camera.position.set(0, 2.55, 7.6);
    camera.lookAt(0, 1.35, 0);
    renderer.setSize(initW, initH, false);

    // 3-point warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x7c976b, themeBlend === 1 ? 0.72 : 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4da, themeBlend === 1 ? 1.05 : 1.4);
    keyLight.position.set(4.5, 6.8, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -3.6;
    keyLight.shadow.camera.right = 3.6;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9efe2, themeBlend === 1 ? 0.35 : 0.48);
    rimLight.position.set(-4.2, 3.8, -4.5);
    scene.add(rimLight);

    // Build all procedural Three.js assets
    const assets: TreeSceneAssets = { geometries: [], materials: [], textures: [] };

    const meadow = createMeadowAndFlora(assets, maxAnisotropy);
    scene.add(meadow.root);

    const heroTree = createHeroTree(assets, maxAnisotropy);
    scene.add(heroTree.root);

    const rabbitRig = createWhiteRabbitRig(assets);
    rabbitRig.root.visible = false;
    scene.add(rabbitRig.root);

    const squirrelRig = createBrownSquirrelRig(assets);
    squirrelRig.root.visible = false;
    scene.add(squirrelRig.root);

    const birds: BirdFlightActor[] = BIRD_FLIGHT_CONFIGS.map((cfg, idx) => {
      const rig = createSongbirdRig(assets, idx);
      rig.root.visible = false;
      scene.add(rig.root);
      return {
        rig,
        origin: new THREE.Vector3(...cfg.origin),
        mid: new THREE.Vector3(...cfg.mid),
        exit: new THREE.Vector3(...cfg.exit),
        enterDelay: cfg.enterDelay,
        exitDelay: cfg.exitDelay,
        duration: cfg.duration,
        flapSpeed: cfg.flapSpeed,
        phase: idx * 1.15,
        baseScale: cfg.scale,
        progress: 0,
        delayTimer: 0,
        targetState: 0,
      };
    });

    const rabbitActor: CritterOrbitActor = {
      kind: 'rabbit',
      mode: 'hidden',
      delayTimer: 0,
      progress: 0,
      enterDelay: 0.28, // emerges after first wave of birds
      exitDelay: 0.44, // leaves after squirrel starts returning
      enterDuration: 2.25,
      exitDuration: 2.05,
      baseRadius: 0.92,
      direction: 1, // counter-clockwise
      restAngle: Math.PI * 0.68, // sunny front-left
      hiddenAngle: -Math.PI * 0.5, // directly behind tree trunk
      hopCount: 6,
      hopHeight: 0.22,
      restFaceYaw: 0.38,
      currentYaw: Math.PI,
    };

    const squirrelActor: CritterOrbitActor = {
      kind: 'squirrel',
      mode: 'hidden',
      delayTimer: 0,
      progress: 0,
      enterDelay: 0.62, // appears cleanly after rabbit starts
      exitDelay: 0.04, // squirrel darts back first on mouse leave
      enterDuration: 2.05,
      exitDuration: 1.9,
      baseRadius: 1.12,
      direction: -1, // clockwise opposite orbit
      restAngle: Math.PI * 0.3, // sunny front-right
      hiddenAngle: -Math.PI * 0.5, // behind trunk
      hopCount: 7,
      hopHeight: 0.25,
      restFaceYaw: -0.42,
      currentYaw: -Math.PI,
    };

    const updateActorTargets = (hovered: boolean) => {
      for (const bird of birds) {
        if (hovered) {
          bird.targetState = 1;
          bird.delayTimer = bird.progress <= 0.001 ? bird.enterDelay : 0;
        } else {
          bird.targetState = 0;
          bird.delayTimer = bird.progress >= 0.999 ? bird.exitDelay : bird.exitDelay * 0.35;
        }
      }

      if (hovered) {
        if (rabbitActor.mode === 'hidden') {
          rabbitActor.mode = 'entering';
          rabbitActor.progress = 0;
          rabbitActor.delayTimer = rabbitActor.enterDelay;
        } else if (rabbitActor.mode === 'exiting') {
          rabbitActor.mode = 'entering';
          rabbitActor.progress = Math.max(0.15, 1 - rabbitActor.progress);
          rabbitActor.delayTimer = 0;
        }

        if (squirrelActor.mode === 'hidden') {
          squirrelActor.mode = 'entering';
          squirrelActor.progress = 0;
          squirrelActor.delayTimer = squirrelActor.enterDelay;
        } else if (squirrelActor.mode === 'exiting') {
          squirrelActor.mode = 'entering';
          squirrelActor.progress = Math.max(0.15, 1 - squirrelActor.progress);
          squirrelActor.delayTimer = 0;
        }
      } else {
        if (squirrelActor.mode === 'resting' || squirrelActor.mode === 'entering') {
          squirrelActor.delayTimer = squirrelActor.mode === 'resting' ? squirrelActor.exitDelay : 0;
          squirrelActor.progress =
            squirrelActor.mode === 'resting'
              ? 0
              : Math.max(0, 1 - squirrelActor.progress);
          squirrelActor.mode = 'exiting';
        }
        if (rabbitActor.mode === 'resting' || rabbitActor.mode === 'entering') {
          rabbitActor.delayTimer = rabbitActor.mode === 'resting' ? rabbitActor.exitDelay : 0.15;
          rabbitActor.progress =
            rabbitActor.mode === 'resting'
              ? 0
              : Math.max(0, 1 - rabbitActor.progress);
          rabbitActor.mode = 'exiting';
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

    const updateCritterOrbit = (
      actor: CritterOrbitActor,
      rig: ReturnType<typeof createWhiteRabbitRig> | ReturnType<typeof createBrownSquirrelRig>,
      dt: number,
      elapsed: number,
      reduced: boolean
    ) => {
      if (actor.mode === 'hidden') {
        rig.root.visible = false;
        return;
      }

      if (actor.delayTimer > 0) {
        actor.delayTimer = Math.max(0, actor.delayTimer - dt);
        if (actor.mode === 'entering' && actor.progress === 0) {
          rig.root.visible = false;
          return;
        }
      } else if (actor.mode === 'entering') {
        const step = reduced ? 1 : dt / actor.enterDuration;
        actor.progress = Math.min(1, actor.progress + step);
        if (actor.progress >= 1) {
          actor.mode = 'resting';
        }
      } else if (actor.mode === 'exiting') {
        const step = reduced ? 1 : dt / actor.exitDuration;
        actor.progress = Math.min(1, actor.progress + step);
        if (actor.progress >= 1) {
          actor.mode = 'hidden';
          actor.progress = 0;
          rig.root.visible = false;
          return;
        }
      }

      rig.root.visible = true;

      let theta: number;
      let radius = actor.baseRadius;
      let hopY = 0;
      let hopPitch = 0;
      let stridePhase = 0;
      let scale = 1;
      let desiredYaw = actor.restFaceYaw;

      if (actor.mode === 'entering') {
        const p = easeInOutCubic(actor.progress);
        // Full 1-circle scenic sweep around trunk from hidden back (-PI/2) to front rest position
        const angleToRest =
          actor.direction === 1
            ? Math.PI * 2 + (actor.restAngle - actor.hiddenAngle)
            : -(Math.PI * 2 + (actor.hiddenAngle - actor.restAngle + Math.PI * 2) % (Math.PI * 2));
        theta = actor.hiddenAngle + angleToRest * p;
        // Start tucked tightly behind bark, swing smoothly onto meadow orbit
        radius = THREE.MathUtils.lerp(0.42, actor.baseRadius, Math.min(1, p * 3.5));
        scale = THREE.MathUtils.lerp(0.7, 1.0, Math.min(1, p * 4));

        const hopSine = Math.sin(actor.progress * actor.hopCount * Math.PI);
        hopY = Math.abs(hopSine) * actor.hopHeight;
        stridePhase = actor.progress * actor.hopCount * Math.PI;
        hopPitch = -Math.cos(stridePhase) * 0.22;

        // Tangent direction along circle
        const dx = -Math.sin(theta) * actor.direction;
        const dz = Math.cos(theta) * actor.direction;
        desiredYaw = Math.atan2(dx, dz);
        if (p > 0.85) {
          const settleBlend = (p - 0.85) / 0.15;
          // Shortest angular blend toward friendly front-3/4 pose
          let diff = actor.restFaceYaw - desiredYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          desiredYaw += diff * settleBlend;
        }
      } else if (actor.mode === 'exiting') {
        const p = easeInOutCubic(actor.progress);
        // Continue around the tree for 1 full circle back behind the trunk
        const angleBackToHide =
          actor.direction === 1
            ? Math.PI * 2 + ((actor.hiddenAngle - actor.restAngle + Math.PI * 2) % (Math.PI * 2))
            : -(Math.PI * 2 + ((actor.restAngle - actor.hiddenAngle + Math.PI * 2) % (Math.PI * 2)));
        theta = actor.restAngle + angleBackToHide * p;
        radius =
          p > 0.78
            ? THREE.MathUtils.lerp(actor.baseRadius, 0.42, (p - 0.78) / 0.22)
            : actor.baseRadius;
        scale = p > 0.8 ? THREE.MathUtils.lerp(1.0, 0.68, (p - 0.8) / 0.2) : 1.0;

        const hopSine = Math.sin(actor.progress * actor.hopCount * Math.PI);
        hopY = Math.abs(hopSine) * actor.hopHeight;
        stridePhase = actor.progress * actor.hopCount * Math.PI;
        hopPitch = -Math.cos(stridePhase) * 0.22;

        const dx = -Math.sin(theta) * actor.direction;
        const dz = Math.cos(theta) * actor.direction;
        desiredYaw = Math.atan2(dx, dz);
      } else {
        // Resting softly on front meadow grass
        theta = actor.restAngle;
        desiredYaw = actor.restFaceYaw;
        hopY = reduced ? 0 : Math.max(0, Math.sin(elapsed * 2.1 + (actor.kind === 'rabbit' ? 0 : 1.7))) * 0.014;
      }

      const wx = Math.cos(theta) * radius;
      const wz = Math.sin(theta) * radius;
      const wy = groundHeightAt(wx, wz) + hopY;

      rig.root.position.set(wx, wy, wz);
      rig.root.scale.setScalar(scale);

      let yawDiff = desiredYaw - actor.currentYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      actor.currentYaw += yawDiff * Math.min(1, dt * 12);
      rig.root.rotation.y = actor.currentYaw;
      rig.bodyGroup.rotation.x = hopPitch;

      // Expressive secondary rig motion
      if (actor.kind === 'rabbit' && 'earL' in rig) {
        if (actor.mode === 'resting') {
          const sniff = reduced ? 0 : Math.sin(elapsed * 4.8) * 0.06;
          rig.headGroup.rotation.x = 0.05 + sniff;
          rig.earL.rotation.x = -0.18 + Math.sin(elapsed * 2.4) * 0.08;
          rig.earR.rotation.x = -0.18 + Math.cos(elapsed * 2.4) * 0.08;
          rig.hindLegL.rotation.x = 0;
          rig.hindLegR.rotation.x = 0;
          rig.frontLegL.rotation.x = 0;
          rig.frontLegR.rotation.x = 0;
        } else {
          const kick = Math.sin(stridePhase) * 0.55;
          rig.hindLegL.rotation.x = -kick;
          rig.hindLegR.rotation.x = -kick;
          rig.frontLegL.rotation.x = kick * 0.8;
          rig.frontLegR.rotation.x = kick * 0.8;
          rig.earL.rotation.x = -0.35 - Math.abs(Math.sin(stridePhase)) * 0.25;
          rig.earR.rotation.x = -0.35 - Math.abs(Math.sin(stridePhase)) * 0.25;
        }
      } else if (actor.kind === 'squirrel' && 'tailGroup' in rig) {
        if (actor.mode === 'resting') {
          const twitch = reduced ? 0 : Math.sin(elapsed * 3.6) * 0.14;
          rig.tailGroup.rotation.x = twitch;
          rig.tailTipGroup.rotation.x = Math.cos(elapsed * 4.2) * 0.16;
          rig.headGroup.rotation.y = reduced ? 0 : Math.sin(elapsed * 1.4) * 0.18;
          rig.hindLegL.rotation.x = 0;
          rig.hindLegR.rotation.x = 0;
          rig.frontLegL.rotation.x = 0;
          rig.frontLegR.rotation.x = 0;
        } else {
          const kick = Math.sin(stridePhase) * 0.65;
          rig.hindLegL.rotation.x = -kick;
          rig.hindLegR.rotation.x = -kick;
          rig.frontLegL.rotation.x = kick * 0.85;
          rig.frontLegR.rotation.x = kick * 0.85;
          rig.tailGroup.rotation.x = -0.2 + Math.sin(stridePhase * 2) * 0.28;
          rig.tailTipGroup.rotation.x = Math.cos(stridePhase * 2) * 0.25;
        }
      }
    };

    const tick = () => {
      if (disposed || contextLost) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const reduced = reducedMotionRef.current;

      // Smooth theme transition
      const targetBlend = isDarkRef.current ? 1 : 0;
      themeBlend = THREE.MathUtils.damp(themeBlend, targetBlend, 6, dt);
      _bgColor.copy(LIGHT_BG).lerp(DARK_BG, themeBlend);
      (scene.background as THREE.Color).copy(_bgColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_bgColor);
      }
      meadow.moundMat.color.copy(LIGHT_MOUND_TINT).lerp(DARK_MOUND_TINT, themeBlend);
      hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.72, themeBlend);
      keyLight.intensity = THREE.MathUtils.lerp(1.4, 1.05, themeBlend);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.42, 0.25, themeBlend);

      // Gentle living breeze on canopy, instanced grass blades, and flowers
      if (!reduced) {
        heroTree.canopyGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.016;
        heroTree.canopyGroup.rotation.x = Math.cos(elapsed * 0.7) * 0.012;
        for (const cluster of heroTree.canopyClusters) {
          cluster.mesh.position.y =
            cluster.basePos.y + Math.sin(elapsed * 1.4 + cluster.phase) * 0.015;
        }

        for (let i = 0; i < meadow.grassBaseTransforms.length; i++) {
          const g = meadow.grassBaseTransforms[i];
          const sway = Math.sin(elapsed * 1.9 + g.phase + g.x * 0.7) * 0.14;
          _dummy.position.set(g.x, g.y, g.z);
          _dummy.rotation.set(sway, g.rotY, sway * 0.4);
          _dummy.scale.set(g.scaleX, g.scaleY, 1);
          _dummy.updateMatrix();
          meadow.grassMesh.setMatrixAt(i, _dummy.matrix);
        }
        meadow.grassMesh.instanceMatrix.needsUpdate = true;

        for (const flower of meadow.flowers) {
          flower.group.rotation.x = flower.baseRotX + Math.sin(elapsed * 1.6 + flower.phase) * 0.06;
          flower.group.rotation.z = flower.baseRotZ + Math.cos(elapsed * 1.3 + flower.phase) * 0.05;
        }
      }

      // Staggered off-screen bird flock flights
      for (const bird of birds) {
        if (bird.delayTimer > 0) {
          bird.delayTimer = Math.max(0, bird.delayTimer - dt);
        } else if (bird.progress !== bird.targetState) {
          const step = reduced ? 1 : dt / bird.duration;
          if (bird.targetState === 1) {
            bird.progress = Math.min(1, bird.progress + step);
          } else {
            bird.progress = Math.max(0, bird.progress - step);
          }
        }

        if (bird.progress <= 0.002 || bird.progress >= 0.998) {
          // Hidden inside canopy (0) OR flown completely off-screen & disappeared (1)
          bird.rig.root.visible = false;
        } else {
          bird.rig.root.visible = true;
          const u = easeInOutCubic(bird.progress);
          evalQuadBezier(bird.origin, bird.mid, bird.exit, u, _vecA);

          // Gentle natural flutter bob in mid-air
          if (!reduced) {
            _vecA.y += Math.sin(elapsed * 4.4 + bird.phase) * 0.06 * Math.sin(u * Math.PI);
          }

          // Direction tangent: forward when leaving canopy, inward when flying back from off-screen
          const dirSign = bird.targetState === 1 ? 1 : -1;
          const lookU = Math.max(0, Math.min(1, u + dirSign * 0.03));
          evalQuadBezier(bird.origin, bird.mid, bird.exit, lookU, _vecB);
          _vecLook.copy(_vecA).add(_vecB.sub(_vecA).multiplyScalar(10));

          bird.rig.root.position.copy(_vecA);
          bird.rig.root.lookAt(_vecLook);

          // Smooth canopy emerge scale (0 -> 0.14)
          const emergeScale = u < 0.14 ? THREE.MathUtils.lerp(0.35, 1, u / 0.14) : 1;
          bird.rig.root.scale.setScalar(bird.baseScale * emergeScale);

          // Brisk flapping wing cycle
          if (!reduced) {
            const flap = Math.sin(elapsed * bird.flapSpeed + bird.phase) * 0.85;
            bird.rig.wingL.rotation.z = flap;
            bird.rig.wingR.rotation.z = -flap;
            bird.rig.tail.rotation.x = Math.cos(elapsed * 6 + bird.phase) * 0.12;
          }
        }
      }

      // Staggered 1-circle ground hops for white rabbit & brown squirrel
      updateCritterOrbit(rabbitActor, rabbitRig, dt, elapsed, reduced);
      updateCritterOrbit(squirrelActor, squirrelRig, dt, elapsed, reduced);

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
      const w = Math.max(240, r.width || 620);
      const h = Math.max(220, r.height || 340);
      const aspect = w / h;
      camera.fov = computeFov(aspect);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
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
      className="relative flex w-full flex-col items-center justify-between overflow-hidden rounded-[22px] border border-hairline bg-[#E7F0E1] text-center transition-colors dark:bg-[#16221A]"
    >
      {webglReady ? (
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
          aria-label="Cây Vườn Tâm 3D — bấm để vào thăm vườn tâm"
          className="relative h-[275px] w-full cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--sage-deep)] sm:h-[330px] md:h-[365px]"
        >
          <div ref={mountRef} className="h-full w-full" />
        </div>
      ) : (
        <button
          type="button"
          onClick={onEnterGarden}
          aria-label="Cây Vườn Tâm — bấm để vào thăm vườn tâm"
          className="flex h-[240px] w-full cursor-pointer items-center justify-center p-6 sm:h-[290px]"
        >
          <svg viewBox="0 0 220 220" fill="none" aria-hidden="true" className="h-48 w-48">
            <ellipse cx="110" cy="184" rx="68" ry="12" className="fill-[#BBD3AC] dark:fill-[#284231]" />
            <path
              d="M104 182 L106 116 L84 96 L88 92 L106 108 L108 76 L112 76 L114 108 L134 92 L138 96 L116 116 L118 182 Z"
              className="fill-[#7A5B47] dark:fill-[#8F6E58]"
            />
            <circle cx="82" cy="96" r="32" className="fill-[#7DA974] dark:fill-[#446D4B]" />
            <circle cx="138" cy="96" r="30" className="fill-[#74A16D] dark:fill-[#3D6445]" />
            <circle cx="110" cy="70" r="38" className="fill-[#8BB67F] dark:fill-[#4D7A54]" />
            <circle cx="110" cy="86" r="34" className="fill-[#A8CF98] dark:fill-[#65966B]" />
          </svg>
        </button>
      )}

      <div className="relative z-10 pb-5 pt-0.5">
        <button
          type="button"
          onClick={onEnterGarden}
          className="cursor-pointer rounded-full px-4 py-1.5 font-serif-zen text-base italic text-sage-deep transition-colors hover:bg-surface/65 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] sm:text-lg"
        >
          (vào thăm vườn tâm)
        </button>
      </div>
    </div>
  );
};
