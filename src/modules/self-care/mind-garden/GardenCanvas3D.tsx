import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronUp, Flower2, Layers, LayoutGrid, Leaf, Sprout } from 'lucide-react';
import type { GardenPlant, GardenVisualFxEvent } from './types.ts';
import { GARDEN_PLOT_COUNT, getDisplayPlantLabel, STAGE_LABELS } from './gardenEngine.ts';
import { PlantMeshFactory } from './plantModels.ts';
import { GardenParticleSystem } from './gardenParticles.ts';
import { GardenVisitorsManager } from './gardenVisitors.ts';

interface GardenCanvas3DProps {
  plots: Array<GardenPlant | null>;
  selectedPlotIndex: number | null;
  isDark: boolean;
  reducedMotion: boolean;
  lastFx: GardenVisualFxEvent | null;
  onSelectPlot: (plotIndex: number) => void;
  onOpenMindDiagram?: () => void;
  onWebGLUnavailable: () => void;
}

// 8 ô đất xếp thành 2 hàng nhẹ nhàng (4 cột x 2 hàng) trên nền Đất Tâm bo tròn
export const PLOT_COORDS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -2.25, z: -0.95 },
  { x: -0.75, z: -1.1 },
  { x: 0.75, z: -1.1 },
  { x: 2.25, z: -0.95 },
  { x: -2.25, z: 0.95 },
  { x: -0.75, z: 1.1 },
  { x: 0.75, z: 1.1 },
  { x: 2.25, z: 0.95 },
];

const THEME_LIGHT = {
  bg: new THREE.Color(0xf4efe3),
  fog: new THREE.Color(0xf4efe3),
  hemiSky: new THREE.Color(0xfff5e0),
  hemiGround: new THREE.Color(0x9a8870),
  hemiIntensity: 0.82,
  dirColor: new THREE.Color(0xfff1d6),
  dirIntensity: 1.35,
  rimColor: new THREE.Color(0xdce8dc),
  rimIntensity: 0.42,
  envIntensity: 0.42,
};

const THEME_DARK = {
  bg: new THREE.Color(0x162019), // Xanh rêu đậm dịu mắt
  fog: new THREE.Color(0x162019),
  hemiSky: new THREE.Color(0x88a392),
  hemiGround: new THREE.Color(0x28261e),
  hemiIntensity: 0.62,
  dirColor: new THREE.Color(0xf5dfba), // Ánh trăng ấm
  dirIntensity: 1.05,
  rimColor: new THREE.Color(0x557564),
  rimIntensity: 0.35,
  envIntensity: 0.24,
};

// Pre-allocated scratch math objects (no allocations inside animation loop)
const _vec3 = new THREE.Vector3();
const _ndc = new THREE.Vector2();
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

export const GardenCanvas3D: React.FC<GardenCanvas3DProps> = ({
  plots,
  selectedPlotIndex,
  isDark,
  reducedMotion,
  lastFx,
  onSelectPlot,
  onOpenMindDiagram,
  onWebGLUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const plotMenuRef = useRef<HTMLDivElement | null>(null);
  const [hoveredPlot, setHoveredPlot] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [plotMenuOpen, setPlotMenuOpen] = useState(false);

  // Refs synced cleanly into the WebGL loop without re-creating renderer/context
  const plotsRef = useRef(plots);
  plotsRef.current = plots;
  const selectedRef = useRef(selectedPlotIndex);
  selectedRef.current = selectedPlotIndex;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const onSelectPlotRef = useRef(onSelectPlot);
  onSelectPlotRef.current = onSelectPlot;
  const onUnavailableRef = useRef(onWebGLUnavailable);
  onUnavailableRef.current = onWebGLUnavailable;

  // Imperative bridge so plot or FX updates reflect immediately inside the live scene
  const sceneSyncRef = useRef<{
    syncPlants: () => void;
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
    scene.fog = new THREE.FogExp2(initBg.getHex(), 0.032);

    const rect = container.getBoundingClientRect();
    const initW = Math.max(260, rect.width || 640);
    const initH = Math.max(240, rect.height || 380);
    const initAspect = initW / initH;
    const computeAdaptiveFov = (aspect: number) =>
      aspect < 1.5
        ? Math.min(
            54,
            THREE.MathUtils.radToDeg(
              2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(38 / 2)) * (1.5 / Math.max(0.85, aspect)))
            )
          )
        : 38;

    renderer.setSize(initW, initH, false);

    const camera = new THREE.PerspectiveCamera(computeAdaptiveFov(initAspect), initAspect, 0.1, 60);
    camera.position.set(0, 5.4, 7.6);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.15, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl && !reducedMotionRef.current;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = 0.42;
    controls.maxPolarAngle = 1.15;
    controls.minDistance = 6.0;
    controls.maxDistance = 12.6;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.7;
    controls.update();

    // Subtle PBR environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initialBlend === 1 ? THEME_DARK.envIntensity : THEME_LIGHT.envIntensity;

    // Warm/cool Zen lighting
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
    dirLight.position.set(4.5, 8.2, 4.2);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 24;
    dirLight.shadow.camera.left = -5.5;
    dirLight.shadow.camera.right = 5.5;
    dirLight.shadow.camera.top = 5.5;
    dirLight.shadow.camera.bottom = -5.5;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.025;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(
      initialBlend === 1 ? THEME_DARK.rimColor : THEME_LIGHT.rimColor,
      initialBlend === 1 ? THEME_DARK.rimIntensity : THEME_LIGHT.rimIntensity
    );
    rimLight.position.set(-4.5, 4.2, -5.0);
    scene.add(rimLight);

    // Track disposable scene resources
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    // 1. Nền đất mở rộng dịu mắt & gò "Đất tâm"
    const groundGeo = new THREE.CircleGeometry(14, 36);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x8ea083,
      roughness: 0.96,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -0.14;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);
    disposableGeos.push(groundGeo);
    disposableMats.push(groundMat);

    // Gò đất tâm bo tròn mềm mại (ExtrudeGeometry từ rounded rect)
    const moundShape = new THREE.Shape();
    const mw = 6.9;
    const mh = 3.9;
    const mr = 1.25;
    moundShape.moveTo(-mw / 2 + mr, -mh / 2);
    moundShape.lineTo(mw / 2 - mr, -mh / 2);
    moundShape.quadraticCurveTo(mw / 2, -mh / 2, mw / 2, -mh / 2 + mr);
    moundShape.lineTo(mw / 2, mh / 2 - mr);
    moundShape.quadraticCurveTo(mw / 2, mh / 2, mw / 2 - mr, mh / 2);
    moundShape.lineTo(-mw / 2 + mr, mh / 2);
    moundShape.quadraticCurveTo(-mw / 2, mh / 2, -mw / 2, mh / 2 - mr);
    moundShape.lineTo(-mw / 2, -mh / 2 + mr);
    moundShape.quadraticCurveTo(-mw / 2, -mh / 2, -mw / 2 + mr, -mh / 2);

    const moundGeo = new THREE.ExtrudeGeometry(moundShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.16,
      bevelSegments: 4,
    });
    moundGeo.rotateX(Math.PI / 2);
    const moundMat = new THREE.MeshStandardMaterial({
      color: 0x7b634b,
      roughness: 0.93,
      metalness: 0.0,
    });
    const moundMesh = new THREE.Mesh(moundGeo, moundMat);
    moundMesh.position.y = 0.02;
    moundMesh.receiveShadow = true;
    moundMesh.castShadow = true;
    scene.add(moundMesh);
    disposableGeos.push(moundGeo);
    disposableMats.push(moundMat);

    // 2. Viền đá cuội & cỏ rìa bằng InstancedMesh (hiệu năng cao)
    const pebbleGeo = new THREE.DodecahedronGeometry(0.18, 1);
    const pebbleMat = new THREE.MeshStandardMaterial({
      color: 0x9b978c,
      roughness: 0.88,
      metalness: 0.02,
    });
    const pebbleCount = 26;
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    pebbleInst.receiveShadow = true;
    pebbleInst.castShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pebbleCount; i += 1) {
      const ang = (i / pebbleCount) * Math.PI * 2;
      const rx = 3.72 + Math.sin(i * 2.3) * 0.14;
      const rz = 2.22 + Math.cos(i * 1.7) * 0.12;
      dummy.position.set(Math.cos(ang) * rx, -0.05, Math.sin(ang) * rz);
      dummy.rotation.set(i * 0.3, i * 1.1, i * 0.2);
      dummy.scale.set(1.1 + (i % 3) * 0.22, 0.55 + (i % 2) * 0.15, 0.95);
      dummy.updateMatrix();
      pebbleInst.setMatrixAt(i, dummy.matrix);
    }
    pebbleInst.instanceMatrix.needsUpdate = true;
    scene.add(pebbleInst);
    disposableGeos.push(pebbleGeo);
    disposableMats.push(pebbleMat);

    // Cỏ ven gò đất (InstancedMesh 96 cụm)
    const grassGeo = new THREE.ConeGeometry(0.032, 0.24, 4);
    grassGeo.translate(0, 0.12, 0);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x6e8a62,
      roughness: 0.84,
      metalness: 0.0,
    });
    const grassCount = 96;
    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    for (let i = 0; i < grassCount; i += 1) {
      const ang = (i / grassCount) * Math.PI * 2 + (i % 5) * 0.05;
      const rx = 3.88 + (i % 4) * 0.32;
      const rz = 2.35 + ((i * 7) % 4) * 0.28;
      dummy.position.set(Math.cos(ang) * rx, -0.14, Math.sin(ang) * rz);
      dummy.rotation.set(0.1 * Math.sin(i), ang, 0.12 * Math.cos(i));
      dummy.scale.setScalar(0.65 + (i % 5) * 0.16);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    scene.add(grassInst);
    disposableGeos.push(grassGeo);
    disposableMats.push(grassMat);

    // Vài chiếc lá khô nhỏ nằm yên trên đất trống
    const fallenLeafGeo = new THREE.SphereGeometry(0.085, 6, 5);
    fallenLeafGeo.scale(1.4, 0.2, 0.75);
    const fallenLeafMat = new THREE.MeshStandardMaterial({
      color: 0xb68a5c,
      roughness: 0.88,
      metalness: 0.0,
    });
    const leafInst = new THREE.InstancedMesh(fallenLeafGeo, fallenLeafMat, 12);
    for (let i = 0; i < 12; i += 1) {
      const lx = -2.8 + (i % 6) * 1.1 + Math.sin(i * 3) * 0.25;
      const lz = i < 6 ? -1.6 + Math.cos(i) * 0.18 : 1.6 + Math.sin(i) * 0.18;
      dummy.position.set(lx, 0.032, lz);
      dummy.rotation.set(0, i * 1.3, 0);
      dummy.scale.setScalar(0.7 + (i % 3) * 0.15);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
    }
    leafInst.instanceMatrix.needsUpdate = true;
    scene.add(leafInst);
    disposableGeos.push(fallenLeafGeo);
    disposableMats.push(fallenLeafMat);

    // 3. 8 ô đất tương tác (plot soil pads + glowing rim + plant container + raycast proxy)
    const plotPadGeo = new THREE.CylinderGeometry(0.5, 0.56, 0.06, 16);
    const plotRimGeo = new THREE.RingGeometry(0.49, 0.545, 24);
    plotRimGeo.rotateX(-Math.PI / 2);
    const hitboxGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.85, 12);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    disposableGeos.push(plotPadGeo, plotRimGeo, hitboxGeo);
    disposableMats.push(hitboxMat);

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
      anchor.position.set(coord.x, 0.02, coord.z);
      scene.add(anchor);

      const padMat = new THREE.MeshStandardMaterial({
        color: 0x624c38,
        roughness: 0.94,
        metalness: 0.0,
      });
      disposableMats.push(padMat);
      const padMesh = new THREE.Mesh(plotPadGeo, padMat);
      padMesh.position.y = 0.03;
      padMesh.receiveShadow = true;
      anchor.add(padMesh);

      const rimMat = new THREE.MeshBasicMaterial({
        color: 0xd9c28f,
        transparent: true,
        opacity: 0.14,
      });
      disposableMats.push(rimMat);
      const rimMesh = new THREE.Mesh(plotRimGeo, rimMat);
      rimMesh.position.y = 0.064;
      anchor.add(rimMesh);

      const plantSlot = new THREE.Group();
      plantSlot.position.y = 0.06;
      anchor.add(plantSlot);

      const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
      hitbox.position.y = 0.42;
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

    // 4. Plant factory, particle system & ecology visitors
    const plantFactory = new PlantMeshFactory();
    const particles = new GardenParticleSystem();
    const visitors = new GardenVisitorsManager(PLOT_COORDS);
    scene.add(particles.points);
    scene.add(visitors.rootGroup);

    const syncPlants = () => {
      const currentPlots = plotsRef.current;
      visitors.syncPlots(currentPlots);
      for (let i = 0; i < plotRuntimes.length; i += 1) {
        const runtime = plotRuntimes[i];
        const plant = currentPlots[i];
        const nextKey = plant
          ? `${plant.id}:${plant.stage}:${Math.floor(plant.vitality / 15)}:${plant.joyConfirmed}`
          : 'empty';

        if (runtime.plantKey === nextKey) continue;
        runtime.plantKey = nextKey;

        while (runtime.plantSlot.children.length > 0) {
          runtime.plantSlot.remove(runtime.plantSlot.children[0]);
        }

        if (plant) {
          const model = plantFactory.buildPlantGroup(plant);
          runtime.plantSlot.add(model);
          runtime.padMat.color.setHex(plant.stage === 'humus' ? 0x453526 : 0x56412f);
        } else {
          runtime.padMat.color.setHex(0x644f3b);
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
        particles.emitSeedDrop(coord.x, 0.08, coord.z, fx.plantType === 'flower');
      } else if (fx.kind === 'water') {
        particles.emitWaterMist(coord.x, 0.12, coord.z);
      } else if (fx.kind === 'bloom') {
        particles.emitBloomSparkle(coord.x, 0.15, coord.z);
      } else if (fx.kind === 'dissolve') {
        particles.emitDissolveAscend(coord.x, 0.1, coord.z, fx.plantType === 'flower');
      } else if (fx.kind === 'recognize') {
        particles.emitDissolveAscend(coord.x, 0.08, coord.z, false);
      }
    };

    syncPlants();
    sceneSyncRef.current = { syncPlants, triggerFx };

    // 5. Raycaster interaction (mouse hover + click vs drag discrimination)
    const raycaster = new THREE.Raycaster();
    let localHoveredIndex: number | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;
    let lastHoverCheck = 0;

    const updateNdcFromPointer = (clientX: number, clientY: number) => {
      const box = canvas.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return false;
      _ndc.x = ((clientX - box.left) / box.width) * 2 - 1;
      _ndc.y = -((clientY - box.top) / box.height) * 2 + 1;
      return true;
    };

    const pickPlot = (clientX: number, clientY: number): number | null => {
      if (!updateNdcFromPointer(clientX, clientY)) return null;
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length === 0) return null;
      const idx = hits[0].object.userData.plotIndex;
      return typeof idx === 'number' ? idx : null;
    };

    const projectPlotLabelPos = (idx: number) => {
      const coord = PLOT_COORDS[idx];
      if (!coord) return null;
      const box = canvas.getBoundingClientRect();
      _vec3.set(coord.x, 0.85, coord.z).project(camera);
      const x = ((_vec3.x + 1) / 2) * box.width;
      const y = ((-_vec3.y + 1) / 2) * box.height;
      return {
        x: Math.max(76, Math.min(box.width - 76, x)),
        y: Math.max(36, Math.min(box.height - 40, y)),
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const idx = pickPlot(e.clientX, e.clientY);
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

    const onPointerLeave = () => {
      localHoveredIndex = null;
      setHoveredPlot(null);
      setHoverPos(null);
      canvas.style.cursor = 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 7) return; // User was orbiting/zooming, not clicking

      const idx = pickPlot(e.clientX, e.clientY);
      if (idx !== null) {
        localHoveredIndex = idx;
        setHoveredPlot(idx);
        setHoverPos(projectPlotLabelPos(idx));
        onSelectPlotRef.current(idx);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerup', onPointerUp);

    // 6. ResizeObserver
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

    // 7. Context lost / restored + visibility pause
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

      _tempColorB.setHex(0x8ea083).lerp(new THREE.Color(0x233126), blend);
      groundMat.color.copy(_tempColorB);
    };

    const stepFrame = () => {
      if (disposed || document.hidden) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      // Dynamic FPS check: downgrade shadows smoothly if device struggles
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

      // Smooth 0.4s theme transition
      const targetBlend = isDarkRef.current ? 1 : 0;
      if (Math.abs(themeBlend - targetBlend) > 0.002) {
        const stepDelta = dt / 0.4;
        if (themeBlend < targetBlend) {
          themeBlend = Math.min(1, themeBlend + stepDelta);
        } else {
          themeBlend = Math.max(0, themeBlend - stepDelta);
        }
        applyThemeLerp(themeBlend);
      }

      const reduced = reducedMotionRef.current;
      controls.enableDamping = !isSoftwareGl && !reduced;
      controls.update();

      const elapsedSec = now * 0.001;

      // Update plot highlights, gentle breeze sway & growth pulses
      for (let i = 0; i < plotRuntimes.length; i += 1) {
        const runtime = plotRuntimes[i];
        const plant = plotsRef.current[i];
        const isHovered = localHoveredIndex === i;
        const isSelected = selectedRef.current === i;

        // Subtle rim glow for empty plots on hover/touch or selected
        if (!plant) {
          const gentlePulse = reduced
            ? 0.16
            : 0.14 + Math.sin(elapsedSec * 1.8 + i * 0.8) * 0.05;
          runtime.rimMat.opacity = isSelected ? 0.85 : isHovered ? 0.65 : gentlePulse;
          runtime.rimMat.color.setHex(isHovered || isSelected ? 0xf2d488 : 0xcbc0a5);
        } else {
          runtime.rimMat.opacity = isSelected ? 0.75 : isHovered ? 0.45 : 0.1;
          runtime.rimMat.color.setHex(
            plant.type === 'flower' ? 0x99bfa0 : 0xb3947a
          );
        }

        // Upward growth pulse on care/sow
        if (runtime.pulseTimer > 0) {
          runtime.pulseTimer = Math.max(0, runtime.pulseTimer - dt * 1.6);
          const bounce = 1 + Math.sin(runtime.pulseTimer * Math.PI) * (reduced ? 0.05 : 0.18);
          runtime.plantSlot.scale.set(1, bounce, 1);
        } else {
          runtime.plantSlot.scale.set(1, 1, 1);
        }

        // Gentle breeze sway (disabled when reducedMotion)
        if (!reduced && plant && plant.stage !== 'humus' && plant.stage !== 'seed') {
          runtime.plantSlot.rotation.z = Math.sin(elapsedSec * 1.15 + i * 1.3) * 0.025;
          runtime.plantSlot.rotation.x = Math.cos(elapsedSec * 0.9 + i * 0.7) * 0.015;
        } else {
          runtime.plantSlot.rotation.z = 0;
          runtime.plantSlot.rotation.x = 0;
        }
      }

      // Ambient gentle sparkles for blooming / seeds-fallen flowers
      if (!reduced) {
        ambientTimer += dt;
        if (ambientTimer >= 0.42) {
          ambientTimer = 0;
          for (let i = 0; i < plotsRef.current.length; i += 1) {
            const p = plotsRef.current[i];
            if (p && p.type === 'flower' && (p.stage === 'blooming' || p.stage === 'seeds-fallen')) {
              const coord = PLOT_COORDS[i];
              if (coord && Math.random() < 0.45) {
                particles.maybeEmitAmbient(
                  coord.x,
                  0.12,
                  coord.z,
                  p.stage === 'seeds-fallen' ? 0xf2ca6d : 0xf4c4d0
                );
              }
            }
          }
        }
      }

      particles.update(dt, reduced);
      visitors.update(dt, elapsedSec, reduced);

      // Update projected label position smoothly if active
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
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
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
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      plantFactory.dispose();
      particles.dispose();
      visitors.dispose();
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

  return (
    <div
      ref={mountRef}
      className="relative h-[310px] w-full select-none overflow-hidden rounded-[22px] border border-hairline bg-[#F4EFE3] dark:bg-[#162019] sm:h-[380px] md:h-[420px]"
    >
      {/* Floating minimal label ONLY on hover/touch */}
      {hoveredPlot !== null && hoverPos && !contextLost && (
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
              <span className="text-ink-soft">{STAGE_LABELS[activeHoverPlant.stage]}</span>
            </div>
          ) : (
            <span className="whitespace-nowrap text-ink-soft">
              Ô đất {hoveredPlot + 1} · Chạm để gieo hạt
            </span>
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
                    <span className="mt-0.5 shrink-0">
                      {plant ? (
                        plant.type === 'flower' ? (
                          <Flower2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                        ) : (
                          <Leaf className="h-3.5 w-3.5 text-tea-deep" strokeWidth={1.6} aria-hidden="true" />
                        )
                      ) : (
                        <Sprout className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono-tabular text-[11px] font-medium text-ink">
                        Ô {idx + 1}
                        {plant ? ` · ${plant.name}` : ''}
                      </span>
                      <span className="block truncate text-[10px] text-ink-faint">
                        {plant ? STAGE_LABELS[plant.stage] : 'Đất trống'}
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

      {/* Subtle corner orientation hint (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 rounded-md bg-surface/90 px-2 py-0.5 text-[11px] text-ink-faint">
        Kéo xoay nhẹ · Chạm vào ô đất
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
