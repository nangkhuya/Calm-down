import * as THREE from 'three';
import {
  CONFIG,
  computeBreathState,
  computePondGradient,
  computePondSdf,
  getNextQualityTier,
  isDockFootprint,
  type BreathCadence,
  type KoiLightingPreset,
  type KoiMode,
  type LightingPalette,
  type Vec2,
} from './koiConfig.ts';
import { KoiAudioEngine } from './koiAudio.ts';
import { KoiSimulation } from './koiSimulation.ts';
import { createPondFoliage, type PondFoliageHandle, type RippleImpulse } from './pondFoliage.ts';
import { createPondPerimeter, type PondPerimeterHandle } from './pondPerimeter.ts';
import { createSeatedFigure, type SeatedFigureHandle } from './seatedFigure.ts';
import { createPondFloorMaterial, type PondFloorUniforms } from './shaders/pondFloorShader.ts';
import {
  MAX_SHADER_RIPPLES,
  createWaterSurfaceMaterial,
  type WaterSurfaceUniforms,
} from './shaders/waterSurfaceShader.ts';

export interface EngineCallbacks {
  onModeStateUpdate?: (patch: {
    activePellets?: number;
    pelletsUsedInSession?: number;
    sessionFull?: boolean;
    breathPhase?: 'in' | 'out';
    qualityLabel?: string;
    isSoftwareGl?: boolean;
  }) => void;
  onWebGLUnavailable?: () => void;
}

interface RippleSlot {
  x: number;
  z: number;
  startTime: number;
  amp: number;
  wavelength: number;
}

export class KoiPondEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer | null = null;
  private mainScene: THREE.Scene;
  private underwaterScene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private underwaterTarget: THREE.WebGLRenderTarget | null = null;

  private floorMaterial: THREE.ShaderMaterial | null = null;
  private floorUniforms: PondFloorUniforms | null = null;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private waterUniforms: WaterSurfaceUniforms | null = null;
  private floorMesh: THREE.Mesh | null = null;
  private waterMesh: THREE.Mesh | null = null;

  private mainAmbientLight: THREE.AmbientLight;
  private mainKeyLight: THREE.DirectionalLight;
  private underwaterAmbientLight: THREE.AmbientLight;

  private perimeter: PondPerimeterHandle | null = null;
  private seatedFigure: SeatedFigureHandle | null = null;
  private foliage: PondFoliageHandle | null = null;
  private simulation: KoiSimulation | null = null;
  public readonly audio = new KoiAudioEngine();

  private reticleMesh: THREE.Mesh | null = null;
  private reticlePos: Vec2 = { x: 0.75, z: 0.1 };
  private reticleVisible = false;
  private reticleHideTimer: number | null = null;

  private readonly ripples: RippleSlot[] = [];
  private rippleCursor = 0;
  private nextAmbientRippleAt = 2.4;

  // Dynamic runtime state
  private mode: KoiMode = 'sit';
  private reducedMotion = false;
  private breathEnabled = false;
  private breathCadence: BreathCadence = CONFIG.breath.defaultCadence;
  private breathStartSec = 0;
  private lastBreathPhase: 'in' | 'out' | undefined;

  private pelletsUsedInSession = 0;
  private lastDropMs = 0;
  private lastSwipeMs = 0;

  // Lighting preset smooth transition (1.2s)
  private fromPreset: LightingPalette = CONFIG.presets.day;
  private toPreset: LightingPalette = CONFIG.presets.day;
  private presetTransitionProgress = 1;

  // Camera framing & parallax
  private baseCamPos = new THREE.Vector3(0, 12.8, 3.0);
  private baseLookAt = new THREE.Vector3(-0.25, -0.1, 0.05);
  private pointerTarget = new THREE.Vector2(0, 0);
  private pointerSmooth = new THREE.Vector2(0, 0);
  private currentDockCenter: Vec2 = { ...CONFIG.pond.dockOffsetDesktop };
  private isPortraitLayout = false;

  // Loop, visibility, intersection, adaptive quality
  private isDisposed = false;
  private isPausedByVisibility = false;
  private isPausedByIntersection = false;
  private isSoftwareGl = false;
  private qualityTier = 0;
  private rafId: number | null = null;
  private softwareTimeoutId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private fpsSamples: number[] = [];
  private qualityWindowElapsed = 0;
  private lastDrawMs = 0;

  // Raycast & drag tracking
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pointerDownPos: { x: number; y: number } | null = null;
  private pointerMovedDuringPress = false;

  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  // Scratch color/vector objects to avoid GC churn per frame
  private readonly cA = new THREE.Color();
  private readonly cB = new THREE.Color();
  private readonly cKeyA = new THREE.Color();
  private readonly cKeyB = new THREE.Color();
  private readonly cAmbA = new THREE.Color();
  private readonly cAmbB = new THREE.Color();
  private readonly rayHit = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialPreset: KoiLightingPreset,
    reducedMotion: boolean,
    callbacks: EngineCallbacks = {}
  ) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.callbacks = callbacks;
    this.fromPreset = CONFIG.presets[initialPreset];
    this.toPreset = CONFIG.presets[initialPreset];

    for (let i = 0; i < MAX_SHADER_RIPPLES; i++) {
      this.ripples.push({
        x: 0,
        z: 0,
        startTime: -100,
        amp: 0,
        wavelength: CONFIG.ripples.wavelength,
      });
    }

    this.mainScene = new THREE.Scene();
    this.mainScene.background = new THREE.Color(this.toPreset.fogHex);

    this.underwaterScene = new THREE.Scene();
    this.underwaterScene.background = new THREE.Color(this.toPreset.pondDeepHex);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 60);

    this.mainAmbientLight = new THREE.AmbientLight(
      this.toPreset.ambientLightHex,
      this.toPreset.ambientLightIntensity
    );
    this.mainKeyLight = new THREE.DirectionalLight(
      this.toPreset.keyLightHex,
      this.toPreset.keyLightIntensity
    );
    this.mainKeyLight.position.set(5.5, 11.5, -4.0);
    this.mainScene.add(this.mainAmbientLight, this.mainKeyLight);

    this.underwaterAmbientLight = new THREE.AmbientLight(0xffffff, 0.9);
    this.underwaterScene.add(this.underwaterAmbientLight);

    this.initRendererAndWorld();
  }

  private initRendererAndWorld(): void {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      this.callbacks.onWebGLUnavailable?.();
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      this.callbacks.onWebGLUnavailable?.();
      return;
    }

    // Detect software WebGL (SwiftShader / llvmpipe) to keep rendering fluid & responsive
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rawRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      this.isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(rawRenderer);
    } catch {
      this.isSoftwareGl = false;
    }

    if (this.isSoftwareGl) {
      this.qualityTier = 1;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    this.renderer = renderer;
    this.container.appendChild(renderer.domElement);

    // 1. Half-resolution Underwater RenderTarget + Floor Shader
    this.underwaterTarget = new THREE.WebGLRenderTarget(512, 512, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });

    const floor = createPondFloorMaterial();
    this.floorMaterial = floor.material;
    this.floorUniforms = floor.uniforms;
    const floorGeo = new THREE.PlaneGeometry(16, 12);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMaterial);
    this.floorMesh.position.y = CONFIG.pond.floorY;
    this.underwaterScene.add(this.floorMesh);

    // 2. Water Surface Refractive Shader
    const water = createWaterSurfaceMaterial();
    this.waterMaterial = water.material;
    this.waterUniforms = water.uniforms;
    this.waterUniforms.uFloorTex.value = this.underwaterTarget.texture;
    const waterGeo = new THREE.PlaneGeometry(14, 10);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    this.waterMesh.position.y = CONFIG.pond.waterY;
    this.waterMesh.renderOrder = 2;
    this.mainScene.add(this.waterMesh);

    // 3. Perimeter (mossy boulders, pebbles, wooden dock, lantern)
    this.perimeter = createPondPerimeter();
    this.mainScene.add(this.perimeter.group);

    // 4. Meditative Seated Figure on the dock (zero fishing props!)
    this.seatedFigure = createSeatedFigure();
    this.mainScene.add(this.seatedFigure.group);

    // 5. Koi Simulation (fish go into underwaterScene, shadows into underwaterScene, pellets into mainScene)
    this.simulation = new KoiSimulation(this.currentDockCenter, {
      onSpawnRipple: (x, z, amp, wavelength) => {
        this.spawnRipple(x, z, amp, wavelength);
      },
      onPelletEaten: () => {
        this.audio.playPeckSound();
      },
      onActivePelletsChanged: (activeCount) => {
        this.callbacks.onModeStateUpdate?.({ activePellets: activeCount });
      },
    });
    this.underwaterScene.add(this.simulation.shadowGroup);
    this.underwaterScene.add(this.simulation.fishGroup);
    this.mainScene.add(this.simulation.pelletGroup);

    // 6. Floating Lily Pads, Lotus Blossoms & Drifting Leaves
    this.foliage = createPondFoliage(this.currentDockCenter);
    this.mainScene.add(this.foliage.group);

    // 7. Subtle Keyboard Drop Reticle (shown on Arrow-key movement in feeding mode)
    const reticleGeo = new THREE.RingGeometry(0.11, 0.145, 28);
    reticleGeo.rotateX(-Math.PI / 2);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0xf4efe4,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.reticleMesh = new THREE.Mesh(reticleGeo, reticleMat);
    this.reticleMesh.position.set(this.reticlePos.x, 0.022, this.reticlePos.z);
    this.reticleMesh.visible = false;
    this.mainScene.add(this.reticleMesh);

    this.applyPresetImmediately(this.toPreset);
    this.applyQualityTier(this.qualityTier);
    this.handleResize();
    this.bindEvents();

    this.callbacks.onModeStateUpdate?.({
      isSoftwareGl: this.isSoftwareGl,
      qualityLabel: CONFIG.qualityTiers[this.qualityTier].label,
    });

    this.lastFrameMs = performance.now();
    this.scheduleNextTick();
  }

  private bindEvents(): void {
    const dom = this.renderer?.domElement;
    if (!dom) return;

    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onWindowPointerMove, { passive: true });
    window.addEventListener('deviceorientation', this.onDeviceOrientation, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        const wasPaused = this.isPausedByIntersection;
        this.isPausedByIntersection = !visible;
        if (wasPaused && visible && !this.isPausedByVisibility) {
          this.lastFrameMs = performance.now();
          this.scheduleNextTick();
        }
      },
      { threshold: 0.05 }
    );
    this.intersectionObserver.observe(this.container);
  }

  private handleResize(): void {
    if (!this.renderer || !this.underwaterTarget || !this.waterUniforms) return;

    const width = Math.max(240, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    const aspect = width / height;
    const isPortrait = aspect < 0.88;
    this.isPortraitLayout = isPortrait;

    const isMobile = width < 768;
    const tier = CONFIG.qualityTiers[this.qualityTier];
    const baseDprCap = this.isSoftwareGl
      ? CONFIG.performance.dprCapSoftwareGl
      : isMobile
        ? CONFIG.performance.dprCapMobile
        : CONFIG.performance.dprCapDesktop;
    const effectiveDpr = Math.min(window.devicePixelRatio || 1, baseDprCap) * tier.maxDprScale;

    this.renderer.setPixelRatio(Math.max(1, effectiveDpr));
    this.renderer.setSize(width, height, false);

    // Update drawing buffer resolution uniform for screen-space refraction
    const drawSize = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(drawSize);
    this.waterUniforms.uResolution.value.copy(drawSize);

    // Resize half-res underwater render target
    const rtW = Math.max(128, Math.round(drawSize.x * tier.renderTargetScale));
    const rtH = Math.max(128, Math.round(drawSize.y * tier.renderTargetScale));
    this.underwaterTarget.setSize(rtW, rtH);

    // Responsive camera framing & dock placement
    this.currentDockCenter = isPortrait
      ? { ...CONFIG.pond.dockOffsetMobile }
      : { ...CONFIG.pond.dockOffsetDesktop };

    this.perimeter?.setDockPosition(this.currentDockCenter);
    this.foliage?.setDockCenter(this.currentDockCenter);
    this.simulation?.setDockCenter(this.currentDockCenter);
    this.floorUniforms?.uDockCenter.value.set(this.currentDockCenter.x, this.currentDockCenter.z);
    this.waterUniforms?.uDockCenter.value.set(this.currentDockCenter.x, this.currentDockCenter.z);

    if (this.seatedFigure) {
      if (isPortrait) {
        this.seatedFigure.group.position.set(
          this.currentDockCenter.x + 0.16,
          0.175,
          this.currentDockCenter.z - 0.18
        );
        // Facing slightly toward upper-right open pond
        this.seatedFigure.setFacingAngle(Math.PI * 0.78);
      } else {
        this.seatedFigure.group.position.set(
          this.currentDockCenter.x + 0.3,
          0.175,
          this.currentDockCenter.z + 0.06
        );
        // Facing gently right toward pond center
        this.seatedFigure.setFacingAngle(Math.PI * 0.52);
      }
    }

    // Compute camera FOV & distance so dock, figure, and 4-sided stone border remain nicely framed
    const fovDeg = isPortrait ? 42 : 33;
    this.camera.fov = fovDeg;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const halfFovRad = THREE.MathUtils.degToRad(fovDeg * 0.5);
    const tanHalf = Math.tan(halfFovRad);
    const targetHalfW = isPortrait ? 4.35 : 6.1;
    const targetHalfH = isPortrait ? 4.6 : 4.15;
    const distByH = targetHalfH / tanHalf;
    const distByW = targetHalfW / (tanHalf * Math.max(0.42, aspect));
    const camHeight = THREE.MathUtils.clamp(Math.max(distByH, distByW), 11.4, 22.8);

    if (isPortrait) {
      this.baseCamPos.set(-0.1, camHeight, camHeight * 0.22);
      this.baseLookAt.set(-0.1, -0.05, 0.2);
    } else {
      this.baseCamPos.set(-0.2, camHeight, camHeight * 0.23);
      this.baseLookAt.set(-0.2, -0.08, 0.05);
    }

    this.camera.position.set(
      this.baseCamPos.x,
      this.baseCamPos.y,
      this.baseCamPos.z
    );
    this.camera.lookAt(this.baseLookAt);
    this.camera.updateMatrixWorld();

    if (!this.isDisposed && !this.isPausedByVisibility && !this.isPausedByIntersection) {
      this.renderPasses();
    }
  }

  public setMode(mode: KoiMode): void {
    this.mode = mode;
    if (mode !== 'feed') {
      this.setReticleVisible(false);
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.pointerTarget.set(0, 0);
      this.pointerSmooth.set(0, 0);
    }
  }

  public setLightingPreset(preset: KoiLightingPreset): void {
    if (this.toPreset.id === preset) return;
    // Snapshot current interpolated state as new `fromPreset`
    this.fromPreset = this.sampleInterpolatedPalette();
    this.toPreset = CONFIG.presets[preset];
    this.presetTransitionProgress = 0;
  }

  public setBreathingGuide(enabled: boolean, cadence: BreathCadence): void {
    const changed = this.breathEnabled !== enabled || this.breathCadence !== cadence;
    this.breathEnabled = enabled;
    this.breathCadence = cadence;
    if (changed && enabled) {
      this.breathStartSec = this.elapsedSec;
      this.lastBreathPhase = undefined;
      const anchor = this.getBreathRippleOrigin();
      this.spawnRipple(anchor.x, anchor.z, CONFIG.ripples.strength * 0.9, 0.34);
    }
  }

  public resetFeedingSession(): void {
    this.pelletsUsedInSession = 0;
    this.simulation?.clearAllPellets();
    this.callbacks.onModeStateUpdate?.({
      pelletsUsedInSession: 0,
      activePellets: 0,
      sessionFull: false,
    });
  }

  public moveKeyboardReticle(dx: number, dz: number): void {
    const step = 0.55;
    let nextX = this.reticlePos.x + dx * step;
    let nextZ = this.reticlePos.z + dz * step;
    const sdf = computePondSdf(nextX, nextZ);
    if (sdf > -0.35) {
      const grad = computePondGradient(nextX, nextZ);
      nextX -= grad.x * (sdf + 0.35);
      nextZ -= grad.z * (sdf + 0.35);
    }
    this.reticlePos = { x: nextX, z: nextZ };
    if (this.reticleMesh) {
      this.reticleMesh.position.set(nextX, 0.022, nextZ);
    }
    this.setReticleVisible(true);
  }

  public triggerKeyboardDrop(): void {
    if (this.mode === 'feed') {
      const target = this.reticleVisible
        ? this.reticlePos
        : this.simulation?.getClosestFishAnchor() ?? { x: 0.8, z: 0 };
      this.reticlePos = { ...target };
      if (this.reticleMesh) {
        this.reticleMesh.position.set(target.x, 0.022, target.z);
      }
      this.setReticleVisible(true);
      this.attemptDropPellet(target.x, target.z);
    } else {
      const target = this.simulation?.getClosestFishAnchor() ?? { x: 0.8, z: 0 };
      this.spawnRipple(target.x, target.z, CONFIG.ripples.strength * 0.72);
    }
  }

  private setReticleVisible(visible: boolean): void {
    this.reticleVisible = visible;
    if (this.reticleMesh) {
      this.reticleMesh.visible = visible;
    }
    if (this.reticleHideTimer !== null) {
      window.clearTimeout(this.reticleHideTimer);
      this.reticleHideTimer = null;
    }
    if (visible) {
      this.reticleHideTimer = window.setTimeout(() => {
        this.reticleVisible = false;
        if (this.reticleMesh) this.reticleMesh.visible = false;
      }, 4500);
    }
  }

  private getBreathRippleOrigin(): Vec2 {
    if (this.isPortraitLayout) {
      return { x: this.currentDockCenter.x + 0.45, z: this.currentDockCenter.z - 0.95 };
    }
    return { x: this.currentDockCenter.x + 1.05, z: this.currentDockCenter.z + 0.08 };
  }

  private spawnRipple(x: number, z: number, amp: number, wavelength?: number): void {
    const tier = CONFIG.qualityTiers[this.qualityTier];
    const maxSlots = tier.maxRipples;
    const slot = this.ripples[this.rippleCursor % maxSlots];
    this.rippleCursor = (this.rippleCursor + 1) % maxSlots;

    slot.x = x;
    slot.z = z;
    slot.startTime = this.elapsedSec;
    slot.amp = this.reducedMotion ? amp * 0.45 : amp;
    slot.wavelength = wavelength ?? CONFIG.ripples.wavelength;
  }

  private attemptDropPellet(worldX: number, worldZ: number): void {
    const now = performance.now();
    if (now - this.lastDropMs < CONFIG.feeding.dropCooldownMs) return;
    if (this.pelletsUsedInSession >= CONFIG.feeding.maxPelletsPerSession) {
      this.callbacks.onModeStateUpdate?.({ sessionFull: true });
      return;
    }
    if (!this.simulation) return;

    const spawned = this.simulation.spawnPellet(worldX, worldZ, this.elapsedSec);
    if (!spawned) {
      // Even if pond bank/dock or active cap prevented pellet, gently ripple water if inside pond
      if (computePondSdf(worldX, worldZ) < -0.15) {
        this.spawnRipple(worldX, worldZ, CONFIG.ripples.strength * 0.65);
      }
      return;
    }

    this.lastDropMs = now;
    this.pelletsUsedInSession += 1;
    this.spawnRipple(worldX, worldZ, CONFIG.ripples.strength);
    this.audio.playPelletPlop();

    if (!this.reducedMotion && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore blocked vibrate
      }
    }

    this.callbacks.onModeStateUpdate?.({
      pelletsUsedInSession: this.pelletsUsedInSession,
      activePellets: this.simulation.getActivePelletCount(),
      sessionFull: this.pelletsUsedInSession >= CONFIG.feeding.maxPelletsPerSession,
    });
  }

  private raycastWater(clientX: number, clientY: number): Vec2 | null {
    const dom = this.renderer?.domElement;
    if (!dom) return null;
    const rect = dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.waterPlane, this.rayHit);
    if (!hit) return null;
    if (computePondSdf(hit.x, hit.z) > -0.08) return null;
    if (isDockFootprint(hit.x, hit.z, this.currentDockCenter, undefined, undefined, 0.15)) return null;
    return { x: hit.x, z: hit.z };
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.pointerMovedDuringPress = false;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDownPos) return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 8) {
      this.pointerMovedDuringPress = true;
    }

    if (this.pointerMovedDuringPress) {
      const now = performance.now();
      if (now - this.lastSwipeMs >= CONFIG.ripples.swipeThrottleMs) {
        const hit = this.raycastWater(e.clientX, e.clientY);
        if (hit) {
          this.lastSwipeMs = now;
          this.spawnRipple(hit.x, hit.z, CONFIG.ripples.strength * 0.58, 0.48);
          if (this.mode === 'feed') {
            this.simulation?.registerSwipe(hit.x, hit.z, this.elapsedSec);
          }
        }
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.pointerDownPos) return;
    const wasTap = !this.pointerMovedDuringPress;
    this.pointerDownPos = null;
    this.pointerMovedDuringPress = false;

    if (!wasTap) return;
    const hit = this.raycastWater(e.clientX, e.clientY);
    if (!hit) return;

    if (this.mode === 'feed') {
      this.attemptDropPellet(hit.x, hit.z);
    } else {
      // Gentle calm ripple when touching water in quiet mode
      this.spawnRipple(hit.x, hit.z, CONFIG.ripples.strength * 0.65);
    }
  };

  private onWindowPointerMove = (e: PointerEvent): void => {
    if (this.reducedMotion) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointerTarget.set((e.clientX / w - 0.5) * 2, (e.clientY / h - 0.5) * 2);
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (this.reducedMotion) return;
    if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
      const gx = THREE.MathUtils.clamp(e.gamma / 30, -1, 1);
      const gy = THREE.MathUtils.clamp((e.beta - 35) / 30, -1, 1);
      this.pointerTarget.set(gx * 0.7, gy * 0.7);
    }
  };

  private onVisibilityChange = (): void => {
    const hidden = document.hidden;
    const wasPaused = this.isPausedByVisibility;
    this.isPausedByVisibility = hidden;
    if (wasPaused && !hidden && !this.isPausedByIntersection) {
      this.lastFrameMs = performance.now();
      this.scheduleNextTick();
    }
  };

  private applyQualityTier(tierIdx: number): void {
    const tier = CONFIG.qualityTiers[tierIdx];
    this.qualityTier = tierIdx;
    if (this.floorUniforms) {
      this.floorUniforms.uCausticOctaves.value = tier.causticOctaves;
    }
    if (this.waterUniforms) {
      this.waterUniforms.uActiveRippleCount.value = tier.maxRipples;
    }
    this.simulation?.setActiveFishCount(tier.fishCount);
    this.handleResize();
    this.callbacks.onModeStateUpdate?.({ qualityLabel: tier.label });
  }

  private sampleInterpolatedPalette(): LightingPalette {
    const t =
      this.presetTransitionProgress >= 1
        ? 1
        : this.presetTransitionProgress *
          this.presetTransitionProgress *
          (3 - 2 * this.presetTransitionProgress);

    const lerpHex = (a: string, b: string) =>
      `#${this.cA.set(a).lerp(this.cB.set(b), t).getHexString()}`;
    const lerpNum = (a: number, b: number) => a + (b - a) * t;

    return {
      id: this.toPreset.id,
      label: this.toPreset.label,
      pondShallowHex: lerpHex(this.fromPreset.pondShallowHex, this.toPreset.pondShallowHex),
      pondDeepHex: lerpHex(this.fromPreset.pondDeepHex, this.toPreset.pondDeepHex),
      floorStoneHex: lerpHex(this.fromPreset.floorStoneHex, this.toPreset.floorStoneHex),
      floorMossHex: lerpHex(this.fromPreset.floorMossHex, this.toPreset.floorMossHex),
      causticColorHex: lerpHex(this.fromPreset.causticColorHex, this.toPreset.causticColorHex),
      causticIntensity: lerpNum(this.fromPreset.causticIntensity, this.toPreset.causticIntensity),
      skyReflectionHex: lerpHex(this.fromPreset.skyReflectionHex, this.toPreset.skyReflectionHex),
      fresnelStrength: lerpNum(this.fromPreset.fresnelStrength, this.toPreset.fresnelStrength),
      glintColorHex: lerpHex(this.fromPreset.glintColorHex, this.toPreset.glintColorHex),
      glintIntensity: lerpNum(this.fromPreset.glintIntensity, this.toPreset.glintIntensity),
      lanternGlowHex: lerpHex(this.fromPreset.lanternGlowHex, this.toPreset.lanternGlowHex),
      lanternGlowIntensity: lerpNum(
        this.fromPreset.lanternGlowIntensity,
        this.toPreset.lanternGlowIntensity
      ),
      ambientLightHex: lerpHex(this.fromPreset.ambientLightHex, this.toPreset.ambientLightHex),
      ambientLightIntensity: lerpNum(
        this.fromPreset.ambientLightIntensity,
        this.toPreset.ambientLightIntensity
      ),
      keyLightHex: lerpHex(this.fromPreset.keyLightHex, this.toPreset.keyLightHex),
      keyLightIntensity: lerpNum(this.fromPreset.keyLightIntensity, this.toPreset.keyLightIntensity),
      fogHex: lerpHex(this.fromPreset.fogHex, this.toPreset.fogHex),
      vignetteStrength: lerpNum(this.fromPreset.vignetteStrength, this.toPreset.vignetteStrength),
    };
  }

  private applyPresetImmediately(p: LightingPalette): void {
    if (this.mainScene.background instanceof THREE.Color) {
      this.mainScene.background.set(p.fogHex);
    }
    if (this.underwaterScene.background instanceof THREE.Color) {
      this.underwaterScene.background.set(p.pondDeepHex);
    }

    this.mainAmbientLight.color.set(p.ambientLightHex);
    this.mainAmbientLight.intensity = p.ambientLightIntensity;
    this.mainKeyLight.color.set(p.keyLightHex);
    this.mainKeyLight.intensity = p.keyLightIntensity;

    if (this.floorUniforms) {
      this.floorUniforms.uStoneColor.value.set(p.floorStoneHex);
      this.floorUniforms.uMossColor.value.set(p.floorMossHex);
      this.floorUniforms.uShallowTint.value.set(p.pondShallowHex);
      this.floorUniforms.uDeepTint.value.set(p.pondDeepHex);
      this.floorUniforms.uCausticColor.value.set(p.causticColorHex);
      this.floorUniforms.uCausticIntensity.value = p.causticIntensity;
    }

    if (this.waterUniforms) {
      this.waterUniforms.uShallowTint.value.set(p.pondShallowHex);
      this.waterUniforms.uDeepTint.value.set(p.pondDeepHex);
      this.waterUniforms.uSkyColor.value.set(p.skyReflectionHex);
      this.waterUniforms.uGlintColor.value.set(p.glintColorHex);
      this.waterUniforms.uLanternColor.value.set(p.lanternGlowHex);
      this.waterUniforms.uFresnelStrength.value = p.fresnelStrength;
      this.waterUniforms.uGlintIntensity.value = p.glintIntensity;
      this.waterUniforms.uLanternIntensity.value = p.lanternGlowIntensity;
      this.waterUniforms.uVignetteStrength.value = p.vignetteStrength;
    }

    this.perimeter?.setLanternIntensity(p.lanternGlowIntensity);
    this.simulation?.setLightingColors(p.keyLightHex, p.ambientLightHex);
  }

  private updatePresetTransition(dt: number): void {
    if (this.presetTransitionProgress >= 1) return;
    this.presetTransitionProgress = Math.min(
      1,
      this.presetTransitionProgress + dt / CONFIG.performance.presetTransitionSec
    );
    const t =
      this.presetTransitionProgress *
      this.presetTransitionProgress *
      (3 - 2 * this.presetTransitionProgress);

    const a = this.fromPreset;
    const b = this.toPreset;

    if (this.mainScene.background instanceof THREE.Color) {
      this.mainScene.background.copy(this.cA.set(a.fogHex)).lerp(this.cB.set(b.fogHex), t);
    }
    if (this.underwaterScene.background instanceof THREE.Color) {
      this.underwaterScene.background
        .copy(this.cA.set(a.pondDeepHex))
        .lerp(this.cB.set(b.pondDeepHex), t);
    }

    this.mainAmbientLight.color
      .copy(this.cAmbA.set(a.ambientLightHex))
      .lerp(this.cAmbB.set(b.ambientLightHex), t);
    this.mainAmbientLight.intensity = THREE.MathUtils.lerp(
      a.ambientLightIntensity,
      b.ambientLightIntensity,
      t
    );
    this.mainKeyLight.color
      .copy(this.cKeyA.set(a.keyLightHex))
      .lerp(this.cKeyB.set(b.keyLightHex), t);
    this.mainKeyLight.intensity = THREE.MathUtils.lerp(a.keyLightIntensity, b.keyLightIntensity, t);

    if (this.floorUniforms) {
      this.floorUniforms.uStoneColor.value
        .copy(this.cA.set(a.floorStoneHex))
        .lerp(this.cB.set(b.floorStoneHex), t);
      this.floorUniforms.uMossColor.value
        .copy(this.cA.set(a.floorMossHex))
        .lerp(this.cB.set(b.floorMossHex), t);
      this.floorUniforms.uShallowTint.value
        .copy(this.cA.set(a.pondShallowHex))
        .lerp(this.cB.set(b.pondShallowHex), t);
      this.floorUniforms.uDeepTint.value
        .copy(this.cA.set(a.pondDeepHex))
        .lerp(this.cB.set(b.pondDeepHex), t);
      this.floorUniforms.uCausticColor.value
        .copy(this.cA.set(a.causticColorHex))
        .lerp(this.cB.set(b.causticColorHex), t);
      this.floorUniforms.uCausticIntensity.value = THREE.MathUtils.lerp(
        a.causticIntensity,
        b.causticIntensity,
        t
      );
    }

    if (this.waterUniforms) {
      this.waterUniforms.uShallowTint.value
        .copy(this.cA.set(a.pondShallowHex))
        .lerp(this.cB.set(b.pondShallowHex), t);
      this.waterUniforms.uDeepTint.value
        .copy(this.cA.set(a.pondDeepHex))
        .lerp(this.cB.set(b.pondDeepHex), t);
      this.waterUniforms.uSkyColor.value
        .copy(this.cA.set(a.skyReflectionHex))
        .lerp(this.cB.set(b.skyReflectionHex), t);
      this.waterUniforms.uGlintColor.value
        .copy(this.cA.set(a.glintColorHex))
        .lerp(this.cB.set(b.glintColorHex), t);
      this.waterUniforms.uLanternColor.value
        .copy(this.cA.set(a.lanternGlowHex))
        .lerp(this.cB.set(b.lanternGlowHex), t);
      this.waterUniforms.uFresnelStrength.value = THREE.MathUtils.lerp(
        a.fresnelStrength,
        b.fresnelStrength,
        t
      );
      this.waterUniforms.uGlintIntensity.value = THREE.MathUtils.lerp(
        a.glintIntensity,
        b.glintIntensity,
        t
      );
      this.waterUniforms.uLanternIntensity.value = THREE.MathUtils.lerp(
        a.lanternGlowIntensity,
        b.lanternGlowIntensity,
        t
      );
      this.waterUniforms.uVignetteStrength.value = THREE.MathUtils.lerp(
        a.vignetteStrength,
        b.vignetteStrength,
        t
      );
    }

    const lantern = THREE.MathUtils.lerp(a.lanternGlowIntensity, b.lanternGlowIntensity, t);
    this.perimeter?.setLanternIntensity(lantern);
    this.simulation?.lerpLightingColors(this.cKeyA, this.cKeyB, this.cAmbA, this.cAmbB, t);
  }

  private scheduleNextTick(): void {
    if (this.isDisposed || this.isPausedByVisibility || this.isPausedByIntersection) return;
    if (this.isSoftwareGl) {
      this.softwareTimeoutId = window.setTimeout(() => this.tick(), 70);
    } else {
      this.rafId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer?.getContext() as WebGL2RenderingContext | undefined;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (!sync) {
          this.softwareTimeoutId = window.setTimeout(cb, 80);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
          gl.deleteSync(sync);
          this.softwareTimeoutId = window.setTimeout(cb, 80);
        } else {
          this.softwareTimeoutId = window.setTimeout(poll, 24);
        }
      };
      this.softwareTimeoutId = window.setTimeout(poll, 40);
      return;
    }
    this.softwareTimeoutId = window.setTimeout(cb, 80);
  }

  private tick(): void {
    if (this.isDisposed || this.isPausedByVisibility || this.isPausedByIntersection) return;

    const nowMs = performance.now();

    // Weak-device 30fps cap on lowest tier
    if (this.qualityTier >= CONFIG.qualityTiers.length - 1 && !this.isSoftwareGl) {
      if (nowMs - this.lastDrawMs < 1000 / CONFIG.performance.weakDeviceFpsCap) {
        this.scheduleNextTick();
        return;
      }
    }
    this.lastDrawMs = nowMs;

    const rawDt = (nowMs - this.lastFrameMs) * 0.001;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.1);
    this.elapsedSec += dt;

    // Adaptive quality check every 2s (hardware GPU only)
    if (!this.isSoftwareGl && rawDt > 0.0005) {
      this.fpsSamples.push(1 / rawDt);
      this.qualityWindowElapsed += rawDt;
      if (this.qualityWindowElapsed >= CONFIG.performance.qualityCheckIntervalSec) {
        const avgFps =
          this.fpsSamples.reduce((sum, val) => sum + val, 0) / Math.max(1, this.fpsSamples.length);
        const nextTier = getNextQualityTier(this.qualityTier, avgFps);
        if (nextTier !== this.qualityTier) {
          this.applyQualityTier(nextTier);
        }
        this.fpsSamples.length = 0;
        this.qualityWindowElapsed = 0;
      }
    }

    // 1. Update subtle pointer parallax camera offset (+/- 2.4 deg equivalent)
    if (this.reducedMotion) {
      this.pointerSmooth.set(0, 0);
    } else {
      this.pointerSmooth.lerp(this.pointerTarget, Math.min(1, dt * 3.5));
    }
    const maxOffset = Math.tan(THREE.MathUtils.degToRad(CONFIG.performance.parallaxMaxDeg)) * 12;
    this.camera.position.set(
      this.baseCamPos.x + this.pointerSmooth.x * maxOffset,
      this.baseCamPos.y,
      this.baseCamPos.z + this.pointerSmooth.y * maxOffset * 0.75
    );
    this.camera.lookAt(this.baseLookAt);
    this.camera.updateMatrixWorld();

    // 2. Smooth Day/Night lighting transition (wall-clock paced up to 0.5s per tick)
    this.updatePresetTransition(Math.min(Math.max(rawDt, 0.001), 0.5));

    // 3. Breathing guide & subtle chest motion on seated figure
    if (this.breathEnabled && this.mode === 'sit') {
      const b = computeBreathState(
        this.elapsedSec - this.breathStartSec,
        this.breathCadence,
        this.lastBreathPhase
      );
      this.seatedFigure?.updateBreath(b.expansion, this.reducedMotion);
      if (b.justTransitionedTo) {
        const anchor = this.getBreathRippleOrigin();
        this.spawnRipple(
          anchor.x,
          anchor.z,
          b.justTransitionedTo === 'in'
            ? CONFIG.ripples.strength * 0.88
            : CONFIG.ripples.strength * 0.72,
          0.34
        );
        this.callbacks.onModeStateUpdate?.({ breathPhase: b.phase });
      } else if (this.lastBreathPhase === undefined) {
        this.callbacks.onModeStateUpdate?.({ breathPhase: b.phase });
      }
      this.lastBreathPhase = b.phase;
    } else {
      // Natural slow resting breath (6s cycle) even when guide text is off
      const idleExp = 0.5 - 0.5 * Math.cos((this.elapsedSec * Math.PI * 2) / 6.2);
      this.seatedFigure?.updateBreath(idleExp, this.reducedMotion);
    }

    // 4. Occasional gentle random ambient ripple on pond surface
    if (!this.reducedMotion && this.elapsedSec >= this.nextAmbientRippleAt) {
      const rx = (Math.random() - 0.5) * (CONFIG.pond.halfWidth * 1.45);
      const rz = (Math.random() - 0.5) * (CONFIG.pond.halfDepth * 1.35);
      if (computePondSdf(rx, rz) < -0.45 && !isDockFootprint(rx, rz, this.currentDockCenter)) {
        this.spawnRipple(rx, rz, CONFIG.ripples.strength * 0.52, 0.42);
      }
      this.nextAmbientRippleAt =
        this.elapsedSec +
        CONFIG.ripples.ambientIntervalMinSec +
        Math.random() * (CONFIG.ripples.ambientIntervalMaxSec - CONFIG.ripples.ambientIntervalMinSec);
    }

    // 5. Update koi simulation & floating foliage
    this.simulation?.update(dt, this.elapsedSec, this.reducedMotion);
    this.foliage?.update(dt, this.elapsedSec, this.ripples, this.reducedMotion);

    // 6. Push uniforms to floor & water surface shaders
    if (this.floorUniforms) {
      this.floorUniforms.uTime.value = this.elapsedSec;
    }
    if (this.waterUniforms) {
      this.waterUniforms.uTime.value = this.elapsedSec;
      for (let i = 0; i < MAX_SHADER_RIPPLES; i++) {
        const slot = this.ripples[i];
        this.waterUniforms.uRipplesA.value[i].set(slot.x, slot.z, slot.startTime, slot.amp);
        this.waterUniforms.uRipplesWavelength.value[i] = slot.wavelength;
      }
    }

    // 7. Render Multi-Pass: Underwater -> half-res RT, then Main Scene
    this.renderPasses();

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.rafId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private renderPasses(): void {
    if (!this.renderer || !this.underwaterTarget) return;
    this.renderer.setRenderTarget(this.underwaterTarget);
    this.renderer.render(this.underwaterScene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.mainScene, this.camera);
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.softwareTimeoutId !== null) window.clearTimeout(this.softwareTimeoutId);
    if (this.reticleHideTimer !== null) window.clearTimeout(this.reticleHideTimer);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('pointermove', this.onPointerMove);
    }
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();

    this.audio.dispose();
    this.simulation?.dispose();
    this.foliage?.dispose();
    this.seatedFigure?.dispose();
    this.perimeter?.dispose();

    this.floorMesh?.geometry.dispose();
    this.floorMaterial?.dispose();
    this.waterMesh?.geometry.dispose();
    this.waterMaterial?.dispose();
    this.reticleMesh?.geometry.dispose();
    if (this.reticleMesh?.material instanceof THREE.Material) {
      this.reticleMesh.material.dispose();
    }
    this.underwaterTarget?.dispose();

    if (this.renderer) {
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
