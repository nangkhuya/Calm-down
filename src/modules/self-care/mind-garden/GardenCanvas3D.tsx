import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronUp,
  Flower2,
  Layers,
  LayoutGrid,
  Leaf,
  Mountain,
  Sparkles,
  Sprout,
  SunMoon,
  Trees,
  Waves,
} from 'lucide-react';
import type {
  DharmaLandscapeCategory,
  GardenPlant,
  GardenVisualFxEvent,
} from './types.ts';
import {
  GARDEN_PLOT_COUNT,
  getCategoryStageLabel,
  getCategoryWiltLabel,
  getDisplayPlantLabel,
  getFlowerWiltState,
  getPlantLandscapeCategory,
} from './gardenEngine.ts';
import { PlantMeshFactory } from './plantModels.ts';
import { GardenParticleSystem } from './gardenParticles.ts';
import { GardenVisitorsManager } from './gardenVisitors.ts';
import {
  computeOvergrowthProgress,
  type GardenOvergrowthState,
} from './gardenOvergrowth.ts';
import {
  DEFAULT_TRIM_RADIUS,
  GardenOvergrowth3DManager,
  MEADOW_TOP_Y,
} from './gardenOvergrowth3D.ts';
import { GardenShearsIcon } from './GardenShearsIcon.tsx';
import { playGardenSnip } from './gardenAudio.ts';

interface GardenCanvas3DProps {
  plots: Array<GardenPlant | null>;
  selectedPlotIndex: number | null;
  isDark: boolean;
  reducedMotion: boolean;
  lastFx: GardenVisualFxEvent | null;
  overgrowth?: GardenOvergrowthState;
  trimMode?: boolean;
  sweepTriggerId?: number;
  onToggleTrimMode?: (next: boolean) => void;
  onTrimCells?: (clearedIndices: number[]) => void;
  onRequestQuickSweep?: () => void;
  onCompleteOvergrowth?: () => void;
  onSelectPlot: (plotIndex: number) => void;
  onOpenMindDiagram?: () => void;
  onWebGLUnavailable: () => void;
}

// 8 ô đất trải đều trên thảm cỏ mở (2 hàng x 4 cột khớp với getAdjacentPlotIndices)
export const PLOT_COORDS: ReadonlyArray<{ x: number; y: number; z: number }> = [
  // Hàng sau (Ô 1–4)
  { x: -2.15, y: 0.09, z: -1.45 },
  { x: -0.72, y: 0.09, z: -1.65 },
  { x: 0.75, y: 0.09, z: -1.55 },
  { x: 2.15, y: 0.09, z: -1.25 },
  // Hàng trước (Ô 5–8)
  { x: -2.1, y: 0.09, z: 1.2 },
  { x: -0.7, y: 0.09, z: 1.45 },
  { x: 0.85, y: 0.09, z: 1.35 },
  { x: 2.2, y: 0.09, z: 1.05 },
];

const THEME_LIGHT = {
  bg: new THREE.Color(0xdbe8d3),
  fog: new THREE.Color(0xdbe8d3),
  ground: new THREE.Color(0xc2d8b6),
  stoneRim: new THREE.Color(0xede7da),
  stoneGroove: new THREE.Color(0xd6cfc0),
  meadow: new THREE.Color(0x8bb652),
  hemiSky: new THREE.Color(0xfff8e8),
  hemiGround: new THREE.Color(0x8d9b79),
  hemiIntensity: 0.92,
  dirColor: new THREE.Color(0xfff4dd),
  dirIntensity: 1.35,
  rimColor: new THREE.Color(0xdff0e3),
  rimIntensity: 0.45,
  envIntensity: 0.44,
};

const THEME_DARK = {
  bg: new THREE.Color(0x16221a),
  fog: new THREE.Color(0x16221a),
  ground: new THREE.Color(0x131d16),
  stoneRim: new THREE.Color(0x3a4239),
  stoneGroove: new THREE.Color(0x282f27),
  meadow: new THREE.Color(0x2e4c32),
  hemiSky: new THREE.Color(0x88a89a),
  hemiGround: new THREE.Color(0x212920),
  hemiIntensity: 0.68,
  dirColor: new THREE.Color(0xf0dec0),
  dirIntensity: 1.05,
  rimColor: new THREE.Color(0x527468),
  rimIntensity: 0.36,
  envIntensity: 0.24,
};

// Pre-allocated scratch math objects (zero allocations inside animation loop)
const _vec3 = new THREE.Vector3();
const _hitPt = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _meadowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -MEADOW_TOP_Y);
const _tempColorA = new THREE.Color();
const _tempColorB = new THREE.Color();

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
    return (
      renderer.includes('swiftshader') ||
      renderer.includes('llvmpipe') ||
      renderer.includes('software')
    );
  } catch {
    return false;
  }
}

export function isWebGLSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      testCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const half = size / 2;
  shape.moveTo(-half + radius, -half);
  shape.lineTo(half - radius, -half);
  shape.quadraticCurveTo(half, -half, half, -half + radius);
  shape.lineTo(half, half - radius);
  shape.quadraticCurveTo(half, half, half - radius, half);
  shape.lineTo(-half + radius, half);
  shape.quadraticCurveTo(-half, half, -half, half - radius);
  shape.lineTo(-half, -half + radius);
  shape.quadraticCurveTo(-half, -half, -half + radius, -half);
  return shape;
}

function renderCategoryMenuIcon(plant: GardenPlant | null) {
  if (!plant) {
    return <Sprout className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />;
  }
  if (plant.type === 'weed') {
    return <Leaf className="h-3.5 w-3.5 text-tea-deep" strokeWidth={1.6} aria-hidden="true" />;
  }
  const cat: DharmaLandscapeCategory = getPlantLandscapeCategory(plant);
  switch (cat) {
    case 'mountain':
      return <Mountain className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />;
    case 'celestial':
      return <SunMoon className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />;
    case 'water':
      return <Waves className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />;
    case 'tree':
      return <Trees className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />;
    case 'flower':
    default:
      return <Flower2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />;
  }
}

export const GardenCanvas3D: React.FC<GardenCanvas3DProps> = ({
  plots,
  selectedPlotIndex,
  isDark,
  reducedMotion,
  lastFx,
  overgrowth,
  trimMode = false,
  sweepTriggerId = 0,
  onToggleTrimMode,
  onTrimCells,
  onRequestQuickSweep,
  onCompleteOvergrowth,
  onSelectPlot,
  onOpenMindDiagram,
  onWebGLUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const plotMenuRef = useRef<HTMLDivElement | null>(null);
  const [hoveredPlot, setHoveredPlot] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [shearsHoverPos, setShearsHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [plotMenuOpen, setPlotMenuOpen] = useState(false);
  const [isSweepingUi, setIsSweepingUi] = useState(false);

  const plotsRef = useRef(plots);
  plotsRef.current = plots;
  const selectedRef = useRef(selectedPlotIndex);
  selectedRef.current = selectedPlotIndex;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const overgrowthRef = useRef(overgrowth);
  overgrowthRef.current = overgrowth;
  const trimModeRef = useRef(trimMode);
  trimModeRef.current = trimMode;
  const onToggleTrimModeRef = useRef(onToggleTrimMode);
  onToggleTrimModeRef.current = onToggleTrimMode;
  const onTrimCellsRef = useRef(onTrimCells);
  onTrimCellsRef.current = onTrimCells;
  const onCompleteOvergrowthRef = useRef(onCompleteOvergrowth);
  onCompleteOvergrowthRef.current = onCompleteOvergrowth;
  const onSelectPlotRef = useRef(onSelectPlot);
  onSelectPlotRef.current = onSelectPlot;
  const onUnavailableRef = useRef(onWebGLUnavailable);
  onUnavailableRef.current = onWebGLUnavailable;
  const prevOvergrowthActiveRef = useRef<boolean>(Boolean(overgrowth?.active));
  const lastSweepIdRef = useRef<number>(sweepTriggerId);

  const sceneSyncRef = useRef<{
    syncPlants: () => void;
    syncOvergrowth: () => void;
    syncTrimMode: () => void;
    startSweep: () => void;
    emitCleanSparkles: () => void;
    triggerFx: (fx: GardenVisualFxEvent) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLSupported()) {
      onUnavailableRef.current();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
        alpha: false,
      });
    } catch {
      onUnavailableRef.current();
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    const maxDpr = isSoftwareGl ? 1 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const initialBlend = isDarkRef.current ? 1 : 0;
    let themeBlend = initialBlend;

    const initBg = initialBlend === 1 ? THEME_DARK.bg : THEME_LIGHT.bg;
    scene.background = initBg.clone();
    scene.fog = new THREE.FogExp2(initBg.getHex(), 0.022);

    const rect = container.getBoundingClientRect();
    const initW = Math.max(260, rect.width || 640);
    const initH = Math.max(240, rect.height || 380);
    const initAspect = initW / initH;
    const computeAdaptiveFov = (aspect: number) =>
      aspect < 1.5
        ? Math.min(
            52,
            THREE.MathUtils.radToDeg(
              2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(36 / 2)) * (1.5 / Math.max(0.85, aspect)))
            )
          )
        : 36;

    renderer.setSize(initW, initH, false);

    // Classic 3/4 isometric diamond framing matching reference model
    const camera = new THREE.PerspectiveCamera(computeAdaptiveFov(initAspect), initAspect, 0.1, 70);
    camera.position.set(6.75, 6.1, 6.75);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.3, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl && !reducedMotionRef.current;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = 0.38;
    controls.maxPolarAngle = 1.15;
    controls.minDistance = 6.6;
    controls.maxDistance = 14.5;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.7;
    controls.update();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initialBlend === 1 ? THEME_DARK.envIntensity : THEME_LIGHT.envIntensity;

    const hemiLight = new THREE.HemisphereLight(
      initialBlend === 1 ? THEME_DARK.hemiSky : THEME_LIGHT.hemiSky,
      initialBlend === 1 ? THEME_DARK.hemiGround : THEME_LIGHT.hemiGround,
      initialBlend === 1 ? THEME_DARK.hemiIntensity : THEME_LIGHT.hemiIntensity
    );
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(
      initialBlend === 1 ? THEME_DARK.dirColor : THEME_LIGHT.dirColor,
      initialBlend === 1 ? THEME_DARK.dirIntensity : THEME_LIGHT.dirIntensity
    );
    dirLight.position.set(4.8, 9.2, 5.2);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 26;
    dirLight.shadow.camera.left = -6.2;
    dirLight.shadow.camera.right = 6.2;
    dirLight.shadow.camera.top = 6.2;
    dirLight.shadow.camera.bottom = -6.2;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.025;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(
      initialBlend === 1 ? THEME_DARK.rimColor : THEME_LIGHT.rimColor,
      initialBlend === 1 ? THEME_DARK.rimIntensity : THEME_LIGHT.rimIntensity
    );
    rimLight.position.set(-5.0, 5.2, -5.0);
    scene.add(rimLight);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMats.push(m);
      return m;
    };

    // -------------------------------------------------------------------------
    // 1. NỀN ĐẤT MỞ & BỆ ĐÁ VUÔNG ĐẲNG CỰ (ISOMETRIC STONE PLINTH)
    // -------------------------------------------------------------------------
    const groundGeo = trackGeo(new THREE.CircleGeometry(22, 40));
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: initialBlend === 1 ? THEME_DARK.ground : THEME_LIGHT.ground,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -0.34;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const plinthShape = createRoundedSquareShape(7.72, 0.24);
    const plinthGeo = trackGeo(
      new THREE.ExtrudeGeometry(plinthShape, {
        depth: 0.3,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.06,
        bevelSegments: 2,
      })
    );
    plinthGeo.rotateX(Math.PI / 2);
    const stoneRimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: initialBlend === 1 ? THEME_DARK.stoneRim : THEME_LIGHT.stoneRim,
        roughness: 0.84,
        metalness: 0.02,
      })
    );
    const plinthMesh = new THREE.Mesh(plinthGeo, stoneRimMat);
    plinthMesh.position.y = 0.0;
    plinthMesh.receiveShadow = true;
    plinthMesh.castShadow = true;
    scene.add(plinthMesh);

    // Các mạch đá dọc 4 cạnh viền
    const grooveMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: initialBlend === 1 ? THEME_DARK.stoneGroove : THEME_LIGHT.stoneGroove,
        roughness: 0.88,
        metalness: 0.0,
      })
    );
    const grooveGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.34, 0.14));
    const grooveInst = new THREE.InstancedMesh(grooveGeo, grooveMat, 24);
    const dummy = new THREE.Object3D();
    let gIdx = 0;
    for (let s = 0; s < 6; s += 1) {
      const offset = -2.6 + s * 1.04;
      dummy.position.set(offset, -0.15, 3.88);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      grooveInst.setMatrixAt(gIdx++, dummy.matrix);

      dummy.position.set(offset, -0.15, -3.88);
      dummy.updateMatrix();
      grooveInst.setMatrixAt(gIdx++, dummy.matrix);

      dummy.position.set(3.88, -0.15, offset);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      grooveInst.setMatrixAt(gIdx++, dummy.matrix);

      dummy.position.set(-3.88, -0.15, offset);
      dummy.updateMatrix();
      grooveInst.setMatrixAt(gIdx++, dummy.matrix);
    }
    grooveInst.instanceMatrix.needsUpdate = true;
    scene.add(grooveInst);

    // Đá cuội trắng nhỏ ngoài viền dưới
    const outerPebbleGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.035, 10));
    const outerPebbleCoords = [
      [1.75, 4.35],
      [2.65, 4.25],
      [2.3, 4.65],
      [4.35, 1.95],
      [4.55, 2.5],
      [-2.15, 4.45],
      [-2.65, 4.2],
    ];
    const outerPebbles = new THREE.InstancedMesh(outerPebbleGeo, stoneRimMat, outerPebbleCoords.length);
    outerPebbles.receiveShadow = true;
    outerPebbleCoords.forEach(([px, pz], idx) => {
      dummy.position.set(px, -0.32, pz);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.scale.setScalar(0.75 + (idx % 3) * 0.2);
      dummy.updateMatrix();
      outerPebbles.setMatrixAt(idx, dummy.matrix);
    });
    outerPebbles.instanceMatrix.needsUpdate = true;
    scene.add(outerPebbles);

    // -------------------------------------------------------------------------
    // 2. THẢM CỎ XANH TRỐNG MỞ (MỌI NÚI, TRĂNG, SUỐI, CÂY, HOA ĐỀU DO NGƯỜI DÙNG GIEO)
    // -------------------------------------------------------------------------
    const meadowShape = createRoundedSquareShape(6.95, 0.18);
    const meadowGeo = trackGeo(
      new THREE.ExtrudeGeometry(meadowShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.05,
        bevelSegments: 2,
      })
    );
    meadowGeo.rotateX(Math.PI / 2);
    const meadowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: initialBlend === 1 ? THEME_DARK.meadow : THEME_LIGHT.meadow,
        roughness: 0.88,
        metalness: 0.0,
      })
    );
    const meadowMesh = new THREE.Mesh(meadowGeo, meadowMat);
    meadowMesh.position.y = 0.09;
    meadowMesh.receiveShadow = true;
    meadowMesh.castShadow = true;
    scene.add(meadowMesh);

    // Bậc thang đá nhỏ ở cạnh trước (+Z) và 2 viên đá bước vào thảm cỏ
    const stairStoneMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9b9589, roughness: 0.86, metalness: 0.02 })
    );
    const stairGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.1, 0.26));
    for (let st = 0; st < 4; st += 1) {
      const stair = new THREE.Mesh(stairGeo, st % 2 === 0 ? stoneRimMat : stairStoneMat);
      stair.position.set(0.0, -0.22 + st * 0.095, 3.82 - st * 0.16);
      stair.castShadow = true;
      stair.receiveShadow = true;
      scene.add(stair);
    }

    const stepTileGeo = trackGeo(new THREE.BoxGeometry(0.4, 0.036, 0.24));
    const entryStepCoords: Array<[number, number, number]> = [
      [0.0, 3.02, 0.04],
      [0.02, 2.58, -0.05],
    ];
    const stepInst = new THREE.InstancedMesh(stepTileGeo, stoneRimMat, entryStepCoords.length);
    stepInst.receiveShadow = true;
    stepInst.castShadow = true;
    entryStepCoords.forEach(([sx, sz, rotY], idx) => {
      dummy.position.set(sx, 0.105, sz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stepInst.setMatrixAt(idx, dummy.matrix);
    });
    stepInst.instanceMatrix.needsUpdate = true;
    scene.add(stepInst);

    // -------------------------------------------------------------------------
    // 3. 8 Ô ĐẤT TƯƠNG TÁC TRÊN THẢM CỎ MỞ
    // -------------------------------------------------------------------------
    const plotPadGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.035, 20));
    const plotRimGeo = trackGeo(new THREE.RingGeometry(0.48, 0.54, 24));
    plotRimGeo.rotateX(-Math.PI / 2);
    const hitboxGeo = trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 1.55, 12));
    const hitboxMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    interface PlotRuntime {
      index: number;
      anchor: THREE.Group;
      padMesh: THREE.Mesh;
      padMat: THREE.MeshStandardMaterial;
      rimMesh: THREE.Mesh;
      rimMat: THREE.MeshBasicMaterial;
      plantSlot: THREE.Group;
      hitbox: THREE.Mesh;
      pulseTimer: number;
      plantKey: string;
    }

    const plotRuntimes: PlotRuntime[] = [];
    const hitboxes: THREE.Mesh[] = [];

    PLOT_COORDS.forEach((coord, idx) => {
      const anchor = new THREE.Group();
      anchor.position.set(coord.x, coord.y, coord.z);
      scene.add(anchor);

      const padMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x765c42,
          roughness: 0.94,
          metalness: 0.0,
        })
      );
      const padMesh = new THREE.Mesh(plotPadGeo, padMat);
      padMesh.position.y = 0.018;
      padMesh.receiveShadow = true;
      anchor.add(padMesh);

      const rimMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xebe4d1,
          transparent: true,
          opacity: 0.42,
        })
      );
      const rimMesh = new THREE.Mesh(plotRimGeo, rimMat);
      rimMesh.position.y = 0.038;
      anchor.add(rimMesh);

      const plantSlot = new THREE.Group();
      plantSlot.position.y = 0.036;
      anchor.add(plantSlot);

      const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
      hitbox.position.y = 0.75;
      hitbox.userData.plotIndex = idx;
      anchor.add(hitbox);
      hitboxes.push(hitbox);

      plotRuntimes.push({
        index: idx,
        anchor,
        padMesh,
        padMat,
        rimMesh,
        rimMat,
        plantSlot,
        hitbox,
        pulseTimer: 0,
        plantKey: 'empty',
      });
    });

    // -------------------------------------------------------------------------
    // 4. PLANT FACTORY, PARTICLE SYSTEM & VISITORS
    // -------------------------------------------------------------------------
    const plantFactory = new PlantMeshFactory();
    const particles = new GardenParticleSystem();
    const visitors = new GardenVisitorsManager(PLOT_COORDS);
    const overgrowth3D = new GardenOvergrowth3DManager(isSoftwareGl);
    scene.add(particles.points);
    scene.add(visitors.rootGroup);
    scene.add(overgrowth3D.rootGroup);

    const syncPlants = () => {
      const currentPlots = plotsRef.current;
      visitors.syncPlots(currentPlots);

      for (let i = 0; i < plotRuntimes.length; i += 1) {
        const runtime = plotRuntimes[i];
        const plant = currentPlots[i];

        const catKey = plant ? getPlantLandscapeCategory(plant) : 'none';
        const wiltKey = plant ? getFlowerWiltState(plant) : 'none';
        const nextKey = plant
          ? `${plant.id}:${catKey}:${plant.stage}:${wiltKey}:${plant.joyConfirmed}`
          : 'empty';

        if (runtime.plantKey === nextKey) continue;
        runtime.plantKey = nextKey;

        while (runtime.plantSlot.children.length > 0) {
          runtime.plantSlot.remove(runtime.plantSlot.children[0]);
        }

        if (plant) {
          const model = plantFactory.buildPlantGroup(plant);
          runtime.plantSlot.add(model);
          if (plant.type === 'flower') {
            if (plant.stage === 'humus' || wiltKey === 'humus') {
              runtime.padMat.color.setHex(0x4b3a2b);
            } else if (catKey === 'water') {
              runtime.padMat.color.setHex(wiltKey === 'dried' ? 0x6b5642 : 0x52807a);
            } else if (catKey === 'mountain') {
              runtime.padMat.color.setHex(wiltKey === 'dried' ? 0x7c705d : 0x667855);
            } else if (catKey === 'celestial') {
              runtime.padMat.color.setHex(wiltKey === 'dried' ? 0x6d695e : 0x878374);
            } else {
              runtime.padMat.color.setHex(wiltKey === 'dried' ? 0x755f49 : 0x67503a);
            }
          } else {
            runtime.padMat.color.setHex(0x5b4634);
          }
        } else {
          runtime.padMat.color.setHex(0x785f46);
        }
      }
    };

    const triggerFx = (fx: GardenVisualFxEvent) => {
      const runtime = plotRuntimes[fx.plotIndex];
      if (!runtime) return;
      const coord = PLOT_COORDS[fx.plotIndex];
      if (!coord) return;

      runtime.pulseTimer = 1.0;
      if (fx.kind === 'seed-drop') {
        particles.emitSeedDrop(coord.x, coord.y + 0.08, coord.z, fx.plantType === 'flower');
      } else if (fx.kind === 'water') {
        particles.emitWaterMist(coord.x, coord.y + 0.12, coord.z);
      } else if (fx.kind === 'bloom') {
        particles.emitBloomSparkle(coord.x, coord.y + 0.15, coord.z);
      } else if (fx.kind === 'dissolve') {
        particles.emitDissolveAscend(coord.x, coord.y + 0.1, coord.z, fx.plantType === 'flower');
      } else if (fx.kind === 'recognize') {
        particles.emitDissolveAscend(coord.x, coord.y + 0.08, coord.z, false);
      }
    };

    const syncOvergrowth = () => {
      const og = overgrowthRef.current;
      if (og) {
        overgrowth3D.syncState(og.active, og.seed, og.cellMask);
      } else {
        overgrowth3D.syncState(false, 1, []);
      }
      overgrowth3D.setThemeBlend(themeBlend);
    };

    const syncTrimMode = () => {
      const activeTrim = Boolean(trimModeRef.current && overgrowthRef.current?.active);
      overgrowth3D.setTrimMode(activeTrim);
      controls.enabled = !activeTrim;
      canvas.style.cursor = activeTrim ? 'crosshair' : 'grab';
      if (activeTrim) {
        setHoveredPlot(null);
        setHoverPos(null);
        setShearsHoverPos(null);
      }
    };

    const emitCleanSparkles = () => {
      const spots: ReadonlyArray<readonly [number, number]> = [
        [-1.8, -1.2],
        [0, -1.6],
        [1.8, -1.0],
        [-1.6, 1.3],
        [0.2, 0.2],
        [1.7, 1.4],
      ];
      for (const [sx, sz] of spots) {
        particles.emitBloomSparkle(sx, MEADOW_TOP_Y + 0.14, sz);
      }
    };

    const startSweep = () => {
      if (!overgrowthRef.current?.active) return;
      setIsSweepingUi(true);
      overgrowth3D.startSweepClear(
        () => playGardenSnip(0.75),
        () => {
          setIsSweepingUi(false);
          emitCleanSparkles();
          onCompleteOvergrowthRef.current?.();
        }
      );
    };

    syncPlants();
    syncOvergrowth();
    syncTrimMode();
    sceneSyncRef.current = {
      syncPlants,
      syncOvergrowth,
      syncTrimMode,
      startSweep,
      emitCleanSparkles,
      triggerFx,
    };

    // -------------------------------------------------------------------------
    // 5. RAYCASTER INTERACTION (hỗ trợ chạm trực tiếp ô đất hoặc chạm vùng cỏ gần nhất)
    // -------------------------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    let localHoveredIndex: number | null = null;
    let localShearsHovered = false;
    let pointerDownPos: { x: number; y: number } | null = null;
    let isPointerTrimming = false;
    let activeTrimPointerId: number | null = null;
    let lastTrimX = 0;
    let lastTrimZ = 0;
    let hasLastTrimPt = false;
    let lastHapticAt = 0;
    let lastHoverCheck = 0;

    const updateNdcFromPointer = (clientX: number, clientY: number) => {
      const box = canvas.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return false;
      _ndc.x = ((clientX - box.left) / box.width) * 2 - 1;
      _ndc.y = -((clientY - box.top) / box.height) * 2 + 1;
      return true;
    };

    const intersectMeadowPlane = (clientX: number, clientY: number): boolean => {
      if (!updateNdcFromPointer(clientX, clientY)) return false;
      raycaster.setFromCamera(_ndc, camera);
      const hit = raycaster.ray.intersectPlane(_meadowPlane, _hitPt);
      if (!hit) return false;
      return Math.abs(_hitPt.x) <= 4.15 && Math.abs(_hitPt.z) <= 4.15;
    };

    const hitTestRestingShears = (clientX: number, clientY: number): boolean => {
      if (!overgrowthRef.current?.active || trimModeRef.current) return false;
      if (!updateNdcFromPointer(clientX, clientY)) return false;
      raycaster.setFromCamera(_ndc, camera);
      return raycaster.intersectObject(overgrowth3D.shearsHitbox, false).length > 0;
    };

    const projectShearsLabelPos = () => {
      const box = canvas.getBoundingClientRect();
      _vec3.copy(overgrowth3D.shearsHitbox.position);
      _vec3.y += 0.58;
      _vec3.project(camera);
      const x = ((_vec3.x + 1) / 2) * box.width;
      const y = ((-_vec3.y + 1) / 2) * box.height;
      return {
        x: Math.max(76, Math.min(box.width - 76, x)),
        y: Math.max(36, Math.min(box.height - 40, y)),
      };
    };

    const triggerSoftHaptic = (pointerType: string) => {
      if (pointerType !== 'touch' && pointerType !== 'pen') return;
      const now = performance.now();
      if (now - lastHapticAt < 120) return;
      lastHapticAt = now;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(7);
        }
      } catch {
        // Ignore unsupported haptics
      }
    };

    const applyTrimStrokeTo = (tx: number, tz: number, pointerType: string, forceSingle: boolean) => {
      if (!overgrowthRef.current?.active || overgrowth3D.isSweeping()) return;
      const clearedAll: number[] = [];
      let totalCut = 0;

      if (forceSingle || !hasLastTrimPt) {
        const res = overgrowth3D.trimAt(tx, tz, DEFAULT_TRIM_RADIUS);
        totalCut += res.cutBladeCount;
        for (let i = 0; i < res.newlyClearedCells.length; i += 1) {
          clearedAll.push(res.newlyClearedCells[i]);
        }
      } else {
        const dx = tx - lastTrimX;
        const dz = tz - lastTrimZ;
        const dist = Math.hypot(dx, dz);
        const steps = Math.min(12, Math.max(1, Math.ceil(dist / 0.36)));
        for (let s = 1; s <= steps; s += 1) {
          const f = s / steps;
          const res = overgrowth3D.trimAt(lastTrimX + dx * f, lastTrimZ + dz * f, DEFAULT_TRIM_RADIUS);
          totalCut += res.cutBladeCount;
          for (let i = 0; i < res.newlyClearedCells.length; i += 1) {
            clearedAll.push(res.newlyClearedCells[i]);
          }
        }
      }

      lastTrimX = tx;
      lastTrimZ = tz;
      hasLastTrimPt = true;

      if (totalCut > 0) {
        playGardenSnip(Math.min(1.15, 0.55 + totalCut * 0.04));
        triggerSoftHaptic(pointerType);
      }
      if (clearedAll.length > 0) {
        onTrimCellsRef.current?.(clearedAll);
      }
    };

    const pickPlot = (clientX: number, clientY: number, allowMeadowSnap: boolean): number | null => {
      if (!updateNdcFromPointer(clientX, clientY)) return null;
      raycaster.setFromCamera(_ndc, camera);

      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.plotIndex;
        return typeof idx === 'number' ? idx : null;
      }

      if (!allowMeadowSnap) return null;

      // Chạm vào khoảng cỏ trống quanh ô đất -> chọn ô gần điểm chạm nhất trên thảm cỏ
      const lawnHits = raycaster.intersectObject(meadowMesh, false);
      if (lawnHits.length === 0) return null;

      const pt = lawnHits[0].point;
      let nearestIdx: number | null = null;
      let nearestDist = 1.65;
      for (let i = 0; i < PLOT_COORDS.length; i += 1) {
        const c = PLOT_COORDS[i];
        const d = Math.hypot(pt.x - c.x, pt.z - c.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      }
      return nearestIdx;
    };

    const projectPlotLabelPos = (idx: number) => {
      const coord = PLOT_COORDS[idx];
      if (!coord) return null;
      const box = canvas.getBoundingClientRect();
      _vec3.set(coord.x, coord.y + 0.96, coord.z).project(camera);
      const x = ((_vec3.x + 1) / 2) * box.width;
      const y = ((-_vec3.y + 1) / 2) * box.height;
      return {
        x: Math.max(76, Math.min(box.width - 76, x)),
        y: Math.max(36, Math.min(box.height - 40, y)),
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (trimModeRef.current && overgrowthRef.current?.active) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        isPointerTrimming = true;
        activeTrimPointerId = e.pointerId;
        hasLastTrimPt = false;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is rejected
        }
        if (intersectMeadowPlane(e.clientX, e.clientY)) {
          overgrowth3D.setPointerWorld(_hitPt.x, _hitPt.z, true);
          applyTrimStrokeTo(_hitPt.x, _hitPt.z, e.pointerType, true);
        }
        return;
      }
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (trimModeRef.current && overgrowthRef.current?.active) {
        if (intersectMeadowPlane(e.clientX, e.clientY)) {
          overgrowth3D.setPointerWorld(_hitPt.x, _hitPt.z, true);
          if (isPointerTrimming && (activeTrimPointerId === null || activeTrimPointerId === e.pointerId)) {
            applyTrimStrokeTo(_hitPt.x, _hitPt.z, e.pointerType, false);
          }
        } else {
          overgrowth3D.setPointerWorld(0, 0, false);
          hasLastTrimPt = false;
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      if (hitTestRestingShears(e.clientX, e.clientY)) {
        if (!localShearsHovered) {
          localShearsHovered = true;
          overgrowth3D.setShearsHovered(true);
          canvas.style.cursor = 'pointer';
        }
        if (localHoveredIndex !== null) {
          localHoveredIndex = null;
          setHoveredPlot(null);
          setHoverPos(null);
        }
        setShearsHoverPos(projectShearsLabelPos());
        return;
      } else if (localShearsHovered) {
        localShearsHovered = false;
        overgrowth3D.setShearsHovered(false);
        setShearsHoverPos(null);
      }

      const idx = pickPlot(e.clientX, e.clientY, false);
      if (idx !== localHoveredIndex) {
        localHoveredIndex = idx;
        setHoveredPlot(idx);
        canvas.style.cursor = idx !== null ? 'pointer' : 'grab';
      }
      if (idx !== null) {
        setHoverPos(projectPlotLabelPos(idx));
      } else {
        setHoverPos(null);
      }
    };

    const endTrimPointer = (pointerId?: number) => {
      if (pointerId !== undefined && activeTrimPointerId === pointerId) {
        try {
          if (canvas.hasPointerCapture(pointerId)) {
            canvas.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore
        }
      }
      isPointerTrimming = false;
      activeTrimPointerId = null;
      hasLastTrimPt = false;
    };

    const onPointerLeave = () => {
      localHoveredIndex = null;
      localShearsHovered = false;
      overgrowth3D.setShearsHovered(false);
      overgrowth3D.setPointerWorld(0, 0, false);
      setHoveredPlot(null);
      setHoverPos(null);
      setShearsHoverPos(null);
      if (!isPointerTrimming) {
        canvas.style.cursor = trimModeRef.current && overgrowthRef.current?.active ? 'crosshair' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isPointerTrimming) {
        endTrimPointer(e.pointerId);
        return;
      }
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 7) return;

      if (hitTestRestingShears(e.clientX, e.clientY)) {
        localShearsHovered = false;
        overgrowth3D.setShearsHovered(false);
        setShearsHoverPos(null);
        onToggleTrimModeRef.current?.(true);
        return;
      }

      const idx = pickPlot(e.clientX, e.clientY, true);
      if (idx !== null) {
        localHoveredIndex = idx;
        setHoveredPlot(idx);
        setHoverPos(projectPlotLabelPos(idx));
        onSelectPlotRef.current(idx);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      endTrimPointer(e.pointerId);
      pointerDownPos = null;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const width = Math.max(260, Math.floor(entry.contentRect.width));
      const height = Math.max(240, Math.floor(entry.contentRect.height));
      const nextAspect = width / height;
      camera.aspect = nextAspect;
      camera.fov = computeAdaptiveFov(nextAspect);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height, false);
    });
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastFrameTime = performance.now();
    let ambientTimer = 0;
    let lowFpsCounter = 0;
    let shadowsDowngraded = isSoftwareGl;

    const applyThemeLerp = (blend: number) => {
      _tempColorA.copy(THEME_LIGHT.bg).lerp(THEME_DARK.bg, blend);
      (scene.background as THREE.Color).copy(_tempColorA);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_tempColorA);
      }

      hemiLight.color.copy(THEME_LIGHT.hemiSky).lerp(THEME_DARK.hemiSky, blend);
      hemiLight.groundColor.copy(THEME_LIGHT.hemiGround).lerp(THEME_DARK.hemiGround, blend);
      hemiLight.intensity = THREE.MathUtils.lerp(
        THEME_LIGHT.hemiIntensity,
        THEME_DARK.hemiIntensity,
        blend
      );

      dirLight.color.copy(THEME_LIGHT.dirColor).lerp(THEME_DARK.dirColor, blend);
      dirLight.intensity = THREE.MathUtils.lerp(
        THEME_LIGHT.dirIntensity,
        THEME_DARK.dirIntensity,
        blend
      );

      rimLight.color.copy(THEME_LIGHT.rimColor).lerp(THEME_DARK.rimColor, blend);
      rimLight.intensity = THREE.MathUtils.lerp(
        THEME_LIGHT.rimIntensity,
        THEME_DARK.rimIntensity,
        blend
      );

      scene.environmentIntensity = THREE.MathUtils.lerp(
        THEME_LIGHT.envIntensity,
        THEME_DARK.envIntensity,
        blend
      );

      _tempColorB.copy(THEME_LIGHT.ground).lerp(THEME_DARK.ground, blend);
      groundMat.color.copy(_tempColorB);

      stoneRimMat.color.copy(THEME_LIGHT.stoneRim).lerp(THEME_DARK.stoneRim, blend);
      grooveMat.color.copy(THEME_LIGHT.stoneGroove).lerp(THEME_DARK.stoneGroove, blend);
      meadowMat.color.copy(THEME_LIGHT.meadow).lerp(THEME_DARK.meadow, blend);
      overgrowth3D.setThemeBlend(blend);
    };

    applyThemeLerp(themeBlend);

    const stepFrame = () => {
      if (disposed || document.hidden) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      if (!shadowsDowngraded && dt > 0.048) {
        lowFpsCounter += 1;
        if (lowFpsCounter > 30) {
          shadowsDowngraded = true;
          renderer.shadowMap.enabled = false;
          dirLight.castShadow = false;
        }
      } else {
        lowFpsCounter = Math.max(0, lowFpsCounter - 1);
      }

      const targetBlend = isDarkRef.current ? 1 : 0;
      if (Math.abs(themeBlend - targetBlend) > 0.002) {
        const stepDelta = dt / 0.4;
        themeBlend =
          themeBlend < targetBlend
            ? Math.min(1, themeBlend + stepDelta)
            : Math.max(0, themeBlend - stepDelta);
        applyThemeLerp(themeBlend);
      }

      const reduced = reducedMotionRef.current;
      controls.enableDamping = !isSoftwareGl && !reduced;
      controls.update();

      const elapsedSec = now * 0.001;

      for (let i = 0; i < plotRuntimes.length; i += 1) {
        const runtime = plotRuntimes[i];
        const plant = plotsRef.current[i];
        const isHovered = localHoveredIndex === i;
        const isSelected = selectedRef.current === i;

        if (!plant) {
          const gentlePulse = reduced
            ? 0.36
            : 0.32 + Math.sin(elapsedSec * 1.8 + i * 0.8) * 0.09;
          runtime.rimMat.opacity = isSelected ? 0.92 : isHovered ? 0.78 : gentlePulse;
          runtime.rimMat.color.setHex(isHovered || isSelected ? 0xf7df94 : 0xebe4d1);
        } else {
          runtime.rimMat.opacity = isSelected ? 0.85 : isHovered ? 0.56 : 0.2;
          runtime.rimMat.color.setHex(plant.type === 'flower' ? 0xb5d6ba : 0xc9a98b);
        }

        if (runtime.pulseTimer > 0) {
          runtime.pulseTimer = Math.max(0, runtime.pulseTimer - dt * 1.6);
          const bounce = 1 + Math.sin(runtime.pulseTimer * Math.PI) * (reduced ? 0.05 : 0.18);
          runtime.plantSlot.scale.set(1, bounce, 1);
        } else {
          runtime.plantSlot.scale.set(1, 1, 1);
        }

        const cat = plant ? getPlantLandscapeCategory(plant) : 'flower';
        const swaysInBreeze =
          !reduced &&
          plant &&
          plant.stage !== 'humus' &&
          plant.stage !== 'seed' &&
          (plant.type === 'weed' || cat === 'flower' || cat === 'tree');
        if (swaysInBreeze) {
          const swayAmp = cat === 'tree' ? 0.015 : 0.025;
          runtime.plantSlot.rotation.z = Math.sin(elapsedSec * 1.15 + i * 1.3) * swayAmp;
          runtime.plantSlot.rotation.x = Math.cos(elapsedSec * 0.9 + i * 0.7) * swayAmp * 0.6;
        } else {
          runtime.plantSlot.rotation.z = 0;
          runtime.plantSlot.rotation.x = 0;
        }

        if (!reduced && plant && plant.type === 'flower' && cat === 'celestial' && plant.stage !== 'humus') {
          runtime.plantSlot.position.y = 0.036 + Math.sin(elapsedSec * 1.3 + i) * 0.02;
        } else {
          runtime.plantSlot.position.y = 0.036;
        }
      }

      if (!reduced) {
        ambientTimer += dt;
        if (ambientTimer >= 0.42) {
          ambientTimer = 0;
          for (let i = 0; i < plotsRef.current.length; i += 1) {
            const p = plotsRef.current[i];
            if (p && p.type === 'flower' && (p.stage === 'blooming' || p.stage === 'seeds-fallen')) {
              const wilt = getFlowerWiltState(p);
              if (wilt === 'dried' || wilt === 'humus') continue;
              const coord = PLOT_COORDS[i];
              if (coord && Math.random() < 0.45) {
                const cat = getPlantLandscapeCategory(p);
                const sparkColor =
                  p.stage === 'seeds-fallen' || cat === 'celestial'
                    ? 0xf2ca6d
                    : cat === 'water'
                      ? 0x9bdce0
                      : 0xf4c4d0;
                particles.maybeEmitAmbient(coord.x, coord.y + 0.14, coord.z, sparkColor);
              }
            }
          }
        }
      }

      particles.update(dt, reduced);
      visitors.update(dt, elapsedSec, reduced);
      overgrowth3D.update(dt, elapsedSec, reduced);

      if (localHoveredIndex !== null) {
        const pos = projectPlotLabelPos(localHoveredIndex);
        if (pos) {
          setHoverPos((prev) =>
            prev && Math.abs(prev.x - pos.x) < 1 && Math.abs(prev.y - pos.y) < 1 ? prev : pos
          );
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = window.setTimeout(stepFrame, 120);
      } else {
        rafId = window.requestAnimationFrame(stepFrame);
      }
    };

    const startLoop = () => {
      if (disposed || document.hidden) return;
      lastFrameTime = performance.now();
      if (isSoftwareGl) {
        timerId = window.setTimeout(stepFrame, 32);
      } else {
        rafId = window.requestAnimationFrame(stepFrame);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = 0;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      sceneSyncRef.current = null;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      plantFactory.dispose();
      particles.dispose();
      visitors.dispose();
      overgrowth3D.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  useEffect(() => {
    sceneSyncRef.current?.syncPlants();
  }, [plots]);

  useEffect(() => {
    if (lastFx) {
      sceneSyncRef.current?.triggerFx(lastFx);
    }
  }, [lastFx]);

  useEffect(() => {
    const isNowActive = Boolean(overgrowth?.active);
    if (prevOvergrowthActiveRef.current && !isNowActive) {
      sceneSyncRef.current?.emitCleanSparkles();
      setIsSweepingUi(false);
    }
    prevOvergrowthActiveRef.current = isNowActive;
    sceneSyncRef.current?.syncOvergrowth();
    sceneSyncRef.current?.syncTrimMode();
  }, [overgrowth]);

  useEffect(() => {
    sceneSyncRef.current?.syncTrimMode();
  }, [trimMode]);

  useEffect(() => {
    if (sweepTriggerId > 0 && sweepTriggerId !== lastSweepIdRef.current) {
      lastSweepIdRef.current = sweepTriggerId;
      sceneSyncRef.current?.startSweep();
    }
  }, [sweepTriggerId]);

  useEffect(() => {
    if (!plotMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (plotMenuRef.current && !plotMenuRef.current.contains(e.target as Node)) {
        setPlotMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setPlotMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [plotMenuOpen]);

  const activeHoverPlant = hoveredPlot !== null ? plots[hoveredPlot] : null;
  const activeHoverWilt = activeHoverPlant ? getFlowerWiltState(activeHoverPlant) : null;
  const isOvergrown = Boolean(overgrowth?.active);
  const overgrowthProgress = overgrowth?.active
    ? computeOvergrowthProgress(overgrowth.cellMask)
    : null;

  return (
    <div
      ref={mountRef}
      className="relative h-[320px] w-full select-none overflow-hidden rounded-[22px] border border-hairline bg-[#DBE8D3] dark:bg-[#16221A] sm:h-[395px] md:h-[435px]"
    >
      {/* Floating minimal label when hovering the 3D garden shears on the stone rim */}
      {shearsHoverPos && isOvergrown && !trimMode && !contextLost && (
        <div
          style={{
            left: `${shearsHoverPos.x}px`,
            top: `${shearsHoverPos.y}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-hairline bg-surface/95 px-2.5 py-1 text-xs font-medium text-ink shadow-sm"
        >
          Chạm để cầm kéo cắt cỏ
        </div>
      )}

      {/* Floating minimal label ONLY on hover/touch */}
      {hoveredPlot !== null && hoverPos && !trimMode && !contextLost && (
        <div
          style={{
            left: `${hoverPos.x}px`,
            top: `${hoverPos.y}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className="pointer-events-none absolute z-10 rounded-lg border border-hairline bg-surface/95 px-2.5 py-1 text-xs shadow-sm"
        >
          {activeHoverPlant ? (
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-medium text-ink">
                {getDisplayPlantLabel(activeHoverPlant)}
              </span>
              <span className="text-ink-faint">·</span>
              <span className="text-ink-soft">
                {getCategoryStageLabel(activeHoverPlant)}
                {activeHoverPlant.type === 'flower' &&
                activeHoverWilt &&
                activeHoverWilt !== 'fresh' &&
                activeHoverPlant.stage !== 'humus'
                  ? ` (${getCategoryWiltLabel(activeHoverPlant)})`
                  : ''}
              </span>
            </div>
          ) : (
            <span className="whitespace-nowrap text-ink-soft">
              Ô đất {hoveredPlot + 1} · Chạm để gieo hạt
            </span>
          )}
        </div>
      )}

      {/* Kéo cắt cỏ đặt gọn bên cạnh khu vườn khi cỏ dại mọc phủ sau >= 7 ngày */}
      {isOvergrown && !contextLost && onToggleTrimMode && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="absolute top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col items-end gap-1.5"
        >
          <button
            type="button"
            disabled={isSweepingUi}
            onClick={() => onToggleTrimMode(!trimMode)}
            aria-pressed={trimMode}
            aria-label={
              trimMode
                ? 'Cất kéo cắt cỏ để quay lại xoay vườn'
                : 'Cầm kéo cắt cỏ dọn vườn tâm'
            }
            title={
              trimMode
                ? 'Nhấn để cất kéo (Esc)'
                : 'Cầm kéo cắt cỏ dọn vườn'
            }
            className={`group flex cursor-pointer flex-col items-center gap-1 rounded-2xl border px-2.5 py-2 text-xs font-medium shadow-sm transition-colors ${
              trimMode
                ? 'border-sage bg-mist text-ink'
                : 'border-sage/55 bg-surface/95 text-ink hover:border-sage'
            } ${!trimMode && !reducedMotion && !isSweepingUi ? 'garden-shears-nudge-btn' : ''}`}
          >
            <GardenShearsIcon
              className="h-5 w-5 text-sage-deep sm:h-6 sm:w-6"
              nudging={!trimMode && !reducedMotion && !isSweepingUi}
              active={trimMode}
            />
            <span className="whitespace-nowrap text-[11px] leading-none">
              {isSweepingUi ? 'Đang dọn' : trimMode ? 'Cất kéo' : 'Cắt cỏ'}
            </span>
            {overgrowthProgress && (trimMode || overgrowthProgress.clearedPercent > 0) && (
              <span className="w-full space-y-0.5 pt-0.5">
                <span className="block text-center font-mono-tabular text-[10px] leading-none text-sage-deep">
                  {overgrowthProgress.clearedPercent}%
                </span>
                <span className="block h-1 w-full overflow-hidden rounded-full bg-hairline">
                  <span
                    style={{ width: `${overgrowthProgress.clearedPercent}%` }}
                    className="block h-full rounded-full bg-sage transition-[width] duration-150"
                  />
                </span>
              </span>
            )}
          </button>

          {trimMode && !isSweepingUi && onRequestQuickSweep && (
            <button
              type="button"
              onClick={onRequestQuickSweep}
              aria-label="Dọn nhanh phần cỏ còn lại"
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-hairline bg-surface/95 px-2 py-1 text-[10.5px] font-medium text-ink-soft shadow-sm transition-colors hover:border-sage/45 hover:text-ink"
            >
              <Sparkles className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Dọn nhanh</span>
            </button>
          )}
        </div>
      )}

      {/* Nút Tâm thức ở góc trên bên trái khu vườn */}
      {onOpenMindDiagram && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="absolute top-2.5 left-3 z-20"
        >
          <button
            type="button"
            onClick={onOpenMindDiagram}
            aria-label="Mở sơ đồ Tâm thức"
            className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-surface/95 px-2.5 py-1.5 text-xs font-medium text-ink shadow-sm transition-colors hover:border-sage/45"
          >
            <Layers className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
            <span>Tâm thức</span>
          </button>
        </div>
      )}

      {/* Nút menu chọn nhanh 8 ô đất (Ô 1–8) ở góc dưới bên trái khu vườn */}
      <div
        ref={plotMenuRef}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="absolute bottom-2.5 left-3 z-20"
      >
        {plotMenuOpen && (
          <div
            role="menu"
            aria-label="Chọn nhanh ô đất từ 1 đến 8"
            className="mb-2 max-h-[245px] w-[256px] overflow-y-auto rounded-2xl border border-hairline bg-surface p-2 shadow-[0_12px_28px_-8px_rgba(43,42,38,0.24)] zen-scrollbar dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.58)] sm:w-[278px]"
          >
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-ink-faint">
                Chọn ô đất (1–8)
              </span>
              <span className="text-[10.5px] text-ink-faint">Chạm để mở</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {Array.from({ length: GARDEN_PLOT_COUNT }, (_, idx) => {
                const plant = plots[idx];
                const isSelected = selectedPlotIndex === idx;
                const wilt = plant ? getFlowerWiltState(plant) : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPlotMenuOpen(false);
                      onSelectPlot(idx);
                    }}
                    className={`flex items-start gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-colors ${
                      isSelected
                        ? 'border-sage bg-mist/75 text-ink'
                        : 'border-hairline bg-paper/70 text-ink-soft hover:border-sage/45 hover:text-ink'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">{renderCategoryMenuIcon(plant)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono-tabular text-[11px] font-medium text-ink">
                        Ô {idx + 1}
                        {plant ? ` · ${plant.name}` : ''}
                      </span>
                      <span className="block truncate text-[10px] text-ink-faint">
                        {plant
                          ? `${getCategoryStageLabel(plant)}${
                              plant.type === 'flower' &&
                              wilt &&
                              wilt !== 'fresh' &&
                              plant.stage !== 'humus'
                                ? ` · ${getCategoryWiltLabel(plant)}`
                                : ''
                            }`
                          : 'Đất trống'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setPlotMenuOpen((open) => !open)}
          aria-expanded={plotMenuOpen}
          aria-haspopup="menu"
          aria-label="Mở menu chọn nhanh ô đất 1 đến 8"
          className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-surface/95 px-2.5 py-1.5 text-xs font-medium text-ink shadow-sm transition-colors hover:border-sage/45"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
          <span>
            {selectedPlotIndex !== null ? `Ô đất · Ô ${selectedPlotIndex + 1}` : 'Ô đất (1–8)'}
          </span>
          <ChevronUp
            className={`h-3.5 w-3.5 text-ink-faint transition-transform duration-200 ${
              plotMenuOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface p-6 text-center">
          <p className="text-sm text-ink-soft">
            Khung hình 3D tạm nghỉ để tiết kiệm tài nguyên. Bạn vẫn có thể chăm sóc vườn ở danh sách 8 ô đất bên dưới.
          </p>
        </div>
      )}
    </div>
  );
};
