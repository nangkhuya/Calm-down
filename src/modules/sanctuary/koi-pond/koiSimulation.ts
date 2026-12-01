import * as THREE from 'three';
import {
  CONFIG,
  KOI_CONFIG,
  computeArriveVelocity,
  computePondGradient,
  computePondSdf,
  isDockFootprint,
  shortestAngleDiff,
  type KoiPatternId,
  type Vec2,
} from './koiConfig.ts';
import { createKoiInstancedSystem, type KoiInstancedSystem } from './koiGeometry.ts';

export interface PelletEntity {
  id: number;
  x: number;
  z: number;
  createdAt: number;
  phase: number;
  mesh: THREE.Mesh;
  eaten: boolean;
  dissolveTimer: number;
}

export type KoiSwimState = 'CRUISE' | 'IDLE' | 'GLIDE' | 'BURST';

export interface KoiAgent {
  id: number;
  variant: KoiPatternId;
  scale: number; // 1 BL in world units
  finScale: number;
  baseDepthY: number;
  x: number;
  z: number;
  y: number;
  heading: number;
  speedBL: number;
  targetSpeedBL: number;
  turnRate: number;
  targetTurnRate: number;
  roll: number;
  swimPhase: number;
  finPhase: number;
  ampMax: number;
  freqHz: number;
  kappa: number;
  finSpreadPosX: number;
  finSpreadNegX: number;
  burstTuck: number;
  swimState: KoiSwimState;
  stateTimer: number;
  cStartTimer: number;
  cStartDir: number;
  wanderAngle: number;
  noiseSeed: number;
  assignedPelletId: number | null;
  peckTimer: number;
}

export interface SimulationCallbacks {
  onSpawnRipple: (x: number, z: number, amp: number, wavelength?: number) => void;
  onPelletEaten: (x: number, z: number) => void;
  onActivePelletsChanged: (activeCount: number) => void;
}

// Reusable math objects (zero GC allocations inside update loop)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

function damp(current: number, target: number, tau: number, dt: number): number {
  if (tau <= 1e-5) return target;
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

/** Smooth 1D jitter in [-1, 1] using irrational frequency ratios to prevent robotic repetition. */
function noise1D(t: number, seed: number): number {
  return (
    (Math.sin(t * 1.13 + seed) +
      0.65 * Math.sin(t * 1.91 + seed * 1.73) +
      0.35 * Math.sin(t * 3.17 + seed * 2.89)) *
    0.5
  );
}

function seededUnit(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Pure assignment helper: assigns up to `maxFishPerPellet` (1-2) closest available koi per active pellet
 * so koi never clump awkwardly on one pellet.
 */
export function assignPelletsToAgents<
  TAgent extends { id: number; x: number; z: number; assignedPelletId: number | null; peckTimer: number },
  TPellet extends { id: number; x: number; z: number; eaten: boolean },
>(
  agents: readonly TAgent[],
  pellets: readonly TPellet[],
  activeAgentLimit: number,
  maxFishPerPellet: number = CONFIG.feeding.maxFishPerPellet
): void {
  const activePellets = pellets.filter((p) => !p.eaten);
  const activePelletIds = new Set(activePellets.map((p) => p.id));

  for (let i = 0; i < activeAgentLimit; i++) {
    const agent = agents[i];
    if (agent.assignedPelletId !== null && !activePelletIds.has(agent.assignedPelletId)) {
      agent.assignedPelletId = null;
    }
  }

  if (activePellets.length === 0) return;

  const countByPellet = new Map<number, number>();
  for (const pellet of activePellets) {
    countByPellet.set(pellet.id, 0);
  }
  for (let i = 0; i < activeAgentLimit; i++) {
    const pid = agents[i].assignedPelletId;
    if (pid !== null && countByPellet.has(pid)) {
      countByPellet.set(pid, (countByPellet.get(pid) ?? 0) + 1);
    }
  }

  for (let i = 0; i < activeAgentLimit; i++) {
    const agent = agents[i];
    if (agent.assignedPelletId !== null || agent.peckTimer > 0) continue;

    let bestPelletId: number | null = null;
    let bestDistSq = Infinity;

    for (const pellet of activePellets) {
      const assignedCount = countByPellet.get(pellet.id) ?? 0;
      const cap = activePellets.length === 1 ? Math.min(2, maxFishPerPellet) : maxFishPerPellet;
      if (assignedCount >= cap) continue;

      const dx = pellet.x - agent.x;
      const dz = pellet.z - agent.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPelletId = pellet.id;
      }
    }

    if (bestPelletId !== null) {
      agent.assignedPelletId = bestPelletId;
      countByPellet.set(bestPelletId, (countByPellet.get(bestPelletId) ?? 0) + 1);
    }
  }
}

export class KoiSimulation {
  public readonly fishGroup: THREE.Group;
  public readonly shadowGroup: THREE.Group;
  public readonly pelletGroup = new THREE.Group();

  private readonly instanced: KoiInstancedSystem;
  private readonly pelletGeo = new THREE.SphereGeometry(0.052, 10, 8);
  private readonly pelletMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CONFIG.feeding.pelletColorHex),
    roughness: 0.72,
    metalness: 0.04,
  });

  private readonly agents: KoiAgent[] = [];
  private readonly pellets: PelletEntity[] = [];
  private nextPelletId = 1;
  private activeFishLimit: number = KOI_CONFIG.roster.length;
  private dockCenter: Vec2;
  private swipeRepel: { x: number; z: number; expiresAt: number } | null = null;
  private callbacks: SimulationCallbacks;

  constructor(initialDockCenter: Vec2, callbacks: SimulationCallbacks) {
    this.dockCenter = { ...initialDockCenter };
    this.callbacks = callbacks;

    this.pelletGeo.scale(1.15, 0.78, 1.0);

    const roster = KOI_CONFIG.roster;
    this.instanced = createKoiInstancedSystem(roster.length);
    this.fishGroup = this.instanced.fishGroup;
    this.shadowGroup = this.instanced.shadowGroup;

    roster.forEach((spec, idx) => {
      const angle = (idx / roster.length) * Math.PI * 2 + 0.4;
      const startX = Math.cos(angle) * 2.1 + 0.65;
      const startZ = Math.sin(angle) * 1.45;
      const heading = angle + Math.PI * 0.55;
      const initCruiseSpeed =
        KOI_CONFIG.swim.states.CRUISE.speedMinBL +
        seededUnit(spec.seed + 3) *
          (KOI_CONFIG.swim.states.CRUISE.speedMaxBL - KOI_CONFIG.swim.states.CRUISE.speedMinBL);

      const agent: KoiAgent = {
        id: idx,
        variant: spec.variant,
        scale: spec.scale,
        finScale: spec.finScale,
        baseDepthY: spec.depth,
        x: startX,
        z: startZ,
        y: spec.depth,
        heading,
        speedBL: initCruiseSpeed,
        targetSpeedBL: initCruiseSpeed,
        turnRate: 0,
        targetTurnRate: 0,
        roll: 0,
        swimPhase: seededUnit(spec.seed + 7) * Math.PI * 2,
        finPhase: seededUnit(spec.seed + 11) * Math.PI * 2,
        ampMax: 0.11,
        freqHz: 1.45,
        kappa: 0,
        finSpreadPosX: 0,
        finSpreadNegX: 0,
        burstTuck: 0,
        swimState: idx % 4 === 3 ? 'IDLE' : 'CRUISE',
        stateTimer: 2.5 + seededUnit(spec.seed + 19) * 6.5,
        cStartTimer: 0,
        cStartDir: idx % 2 === 0 ? 1 : -1,
        wanderAngle: idx * 1.7,
        noiseSeed: spec.seed * 0.013,
        assignedPelletId: null,
        peckTimer: 0,
      };
      this.agents.push(agent);
      this.syncAgentInstance(idx, agent, 0);
    });

    this.flushInstanceBuffers();
  }

  private syncAgentInstance(idx: number, fish: KoiAgent, yawJitter: number): void {
    _euler.set(0, fish.heading + yawJitter, fish.roll, 'YXZ');
    _quat.setFromEuler(_euler);
    _pos.set(fish.x, fish.y, fish.z);
    _scale.setScalar(fish.scale);
    _mat4.compose(_pos, _quat, _scale);

    this.instanced.bodyInstanced.setMatrixAt(idx, _mat4);
    this.instanced.finInstanced.setMatrixAt(idx, _mat4);

    this.instanced.bodySwimA.setXYZW(idx, fish.swimPhase, fish.ampMax, fish.kappa, fish.finPhase);
    this.instanced.finSwimA.setXYZW(idx, fish.swimPhase, fish.ampMax, fish.kappa, fish.finPhase);
    this.instanced.finSwimB.setXYZW(
      idx,
      fish.finSpreadPosX,
      fish.finSpreadNegX,
      fish.burstTuck,
      fish.finScale
    );

    const depthBelowSurface = Math.max(0.18, fish.y - CONFIG.pond.floorY);
    _euler.set(0, fish.heading + yawJitter * 0.5, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    _pos.set(
      fish.x + CONFIG.fish.shadowOffset.x * depthBelowSurface * 1.4,
      CONFIG.pond.floorY + 0.024,
      fish.z + CONFIG.fish.shadowOffset.z * depthBelowSurface * 1.4
    );
    _scale.setScalar(fish.scale);
    _mat4.compose(_pos, _quat, _scale);
    this.instanced.shadowInstanced.setMatrixAt(idx, _mat4);
    this.instanced.shadowSwimA.setXYZW(idx, fish.swimPhase, fish.ampMax, fish.kappa, 0);
  }

  private flushInstanceBuffers(): void {
    this.instanced.bodyInstanced.instanceMatrix.needsUpdate = true;
    this.instanced.finInstanced.instanceMatrix.needsUpdate = true;
    this.instanced.shadowInstanced.instanceMatrix.needsUpdate = true;
    this.instanced.bodySwimA.needsUpdate = true;
    this.instanced.finSwimA.needsUpdate = true;
    this.instanced.finSwimB.needsUpdate = true;
    this.instanced.shadowSwimA.needsUpdate = true;
  }

  public setActiveFishCount(count: number): void {
    const clamped = Math.max(1, Math.min(this.agents.length, count));
    this.activeFishLimit = clamped;
    this.instanced.bodyInstanced.count = clamped;
    this.instanced.finInstanced.count = clamped;
    this.instanced.shadowInstanced.count = clamped;
    for (let i = clamped; i < this.agents.length; i++) {
      this.agents[i].assignedPelletId = null;
    }
  }

  public setDockCenter(center: Vec2): void {
    this.dockCenter = { ...center };
  }

  public setLightingColors(keyHex: string, ambientHex: string): void {
    this.instanced.sharedUniforms.uLightColor.value.set(keyHex);
    this.instanced.sharedUniforms.uAmbientColor.value.set(ambientHex);
  }

  public lerpLightingColors(
    keyFrom: THREE.Color,
    keyTo: THREE.Color,
    ambFrom: THREE.Color,
    ambTo: THREE.Color,
    t: number
  ): void {
    this.instanced.sharedUniforms.uLightColor.value.copy(keyFrom).lerp(keyTo, t);
    this.instanced.sharedUniforms.uAmbientColor.value.copy(ambFrom).lerp(ambTo, t);
  }

  public registerSwipe(x: number, z: number, nowSec: number): void {
    this.swipeRepel = {
      x,
      z,
      expiresAt: nowSec + 0.9,
    };
  }

  public getActivePelletCount(): number {
    return this.pellets.filter((p) => !p.eaten).length;
  }

  public getClosestFishAnchor(): Vec2 {
    const active = this.agents.slice(0, this.activeFishLimit);
    if (active.length === 0) return { x: 0.6, z: 0 };
    let best = active[0];
    let bestScore = Infinity;
    for (const fish of active) {
      const d = Math.hypot(fish.x - 0.6, fish.z);
      if (d < bestScore) {
        bestScore = d;
        best = fish;
      }
    }
    return {
      x: best.x + Math.sin(best.heading) * 0.85,
      z: best.z + Math.cos(best.heading) * 0.85,
    };
  }

  public spawnPellet(x: number, z: number, elapsedSec: number): boolean {
    if (this.getActivePelletCount() >= CONFIG.feeding.maxActivePellets) {
      return false;
    }
    if (computePondSdf(x, z) > -0.25 || isDockFootprint(x, z, this.dockCenter, undefined, undefined, 0.25)) {
      return false;
    }

    const mesh = new THREE.Mesh(this.pelletGeo, this.pelletMat);
    mesh.position.set(x, 0.014, z);
    this.pelletGroup.add(mesh);

    this.pellets.push({
      id: this.nextPelletId++,
      x,
      z,
      createdAt: elapsedSec,
      phase: elapsedSec * 2.1,
      mesh,
      eaten: false,
      dissolveTimer: 0,
    });
    this.callbacks.onActivePelletsChanged(this.getActivePelletCount());
    return true;
  }

  public clearAllPellets(): void {
    for (const pellet of this.pellets) {
      this.pelletGroup.remove(pellet.mesh);
    }
    this.pellets.length = 0;
    for (const agent of this.agents) {
      agent.assignedPelletId = null;
    }
    this.callbacks.onActivePelletsChanged(0);
  }

  private transitionStep1State(fish: KoiAgent, elapsedSec: number): void {
    const states = KOI_CONFIG.swim.states;
    const r = seededUnit(elapsedSec * 7.1 + fish.id * 13.7 + fish.swimPhase);

    if (fish.swimState === 'CRUISE') {
      // Transition cleanly into GLIDE (kick-and-glide) or restful IDLE
      if (r < 0.62) {
        fish.swimState = 'GLIDE';
        fish.stateTimer =
          states.GLIDE.durationMinSec +
          seededUnit(r + 1.1) * (states.GLIDE.durationMaxSec - states.GLIDE.durationMinSec);
      } else {
        fish.swimState = 'IDLE';
        fish.stateTimer =
          states.IDLE.durationMinSec +
          seededUnit(r + 2.3) * (states.IDLE.durationMaxSec - states.IDLE.durationMinSec);
      }
    } else if (fish.swimState === 'GLIDE') {
      fish.swimState = 'CRUISE';
      fish.stateTimer =
        states.CRUISE.durationMinSec +
        seededUnit(r + 3.7) * (states.CRUISE.durationMaxSec - states.CRUISE.durationMinSec);
    } else {
      // IDLE or BURST -> CRUISE
      fish.swimState = 'CRUISE';
      fish.stateTimer =
        states.CRUISE.durationMinSec +
        seededUnit(r + 5.1) * (states.CRUISE.durationMaxSec - states.CRUISE.durationMinSec);
    }
  }

  public update(dt: number, elapsedSec: number, reducedMotion: boolean): void {
    const safeDt = Math.min(Math.max(dt, 0.001), KOI_CONFIG.steering.maxDtSec);
    const speedMult = reducedMotion ? 0.45 : 1.0;

    // Assign nearest 1-2 fish per active pellet
    assignPelletsToAgents(this.agents, this.pellets, this.activeFishLimit);

    // Update pellets
    let pelletListChanged = false;
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const pellet = this.pellets[i];
      if (!pellet.eaten && elapsedSec - pellet.createdAt > CONFIG.feeding.pelletDissolveSec) {
        pellet.eaten = true;
        pelletListChanged = true;
      }
      if (pellet.eaten) {
        pellet.dissolveTimer += safeDt;
        const fade = Math.max(0, 1 - pellet.dissolveTimer / 0.28);
        pellet.mesh.scale.setScalar(fade);
        if (fade <= 0.01) {
          this.pelletGroup.remove(pellet.mesh);
          this.pellets.splice(i, 1);
        }
      } else {
        const bob = reducedMotion ? 0 : Math.sin(elapsedSec * 2.3 + pellet.phase) * 0.006;
        pellet.mesh.position.y = 0.014 + bob;
      }
    }
    if (pelletListChanged) {
      this.callbacks.onActivePelletsChanged(this.getActivePelletCount());
    }

    const states = KOI_CONFIG.swim.states;
    const smoothTau = KOI_CONFIG.swim.smoothTau;

    // Update active koi agents
    for (let i = 0; i < this.activeFishLimit; i++) {
      const fish = this.agents[i];
      const jitter = noise1D(elapsedSec * 0.85, fish.noiseSeed) * KOI_CONFIG.swim.jitterPercent;

      if (fish.peckTimer > 0) {
        fish.peckTimer = Math.max(0, fish.peckTimer - safeDt);
      }

      // Locomotion state timer (CRUISE <-> GLIDE / IDLE)
      fish.stateTimer -= safeDt;
      if (fish.stateTimer <= 0) {
        this.transitionStep1State(fish, elapsedSec);
      }

      // Check pellet target
      const targetPellet =
        fish.assignedPelletId !== null
          ? this.pellets.find((p) => p.id === fish.assignedPelletId && !p.eaten) ?? null
          : null;

      let desiredVx = Math.sin(fish.heading);
      let desiredVz = Math.cos(fish.heading);
      let desiredSpeedBL = fish.targetSpeedBL;
      let targetAmpMax: number = states.CRUISE.ampMinBL;
      let targetFreqHz: number = states.CRUISE.freqMinHz;
      let maxTurnRate: number = KOI_CONFIG.steering.maxTurnRateCruise;
      let targetBurstTuck = 0;

      if (targetPellet) {
        const distToPellet = Math.hypot(targetPellet.x - fish.x, targetPellet.z - fish.z);
        if (distToPellet <= CONFIG.fish.arriveRadius) {
          targetPellet.eaten = true;
          fish.assignedPelletId = null;
          fish.peckTimer = CONFIG.fish.peckDurationSec;
          this.callbacks.onSpawnRipple(targetPellet.x, targetPellet.z, 0.036, 0.38);
          this.callbacks.onPelletEaten(targetPellet.x, targetPellet.z);
          this.callbacks.onActivePelletsChanged(this.getActivePelletCount());
        } else {
          const arriveVel = computeArriveVelocity(
            { x: fish.x, z: fish.z },
            { x: targetPellet.x, z: targetPellet.z },
            (CONFIG.fish.feedSpeedMax / fish.scale) * speedMult
          );
          const mag = Math.hypot(arriveVel.x, arriveVel.z);
          if (mag > 0.001) {
            desiredVx = arriveVel.x / mag;
            desiredVz = arriveVel.z / mag;
            desiredSpeedBL = Math.max(0.32 * speedMult, mag);
          }
          fish.swimState = 'CRUISE';
        }
      } else {
        // Gentle wander heading
        fish.wanderAngle += noise1D(elapsedSec * 0.42, fish.noiseSeed + 4.1) * 0.65 * safeDt;
        const steerAngle = fish.heading + Math.sin(fish.wanderAngle) * 0.45;
        desiredVx = Math.sin(steerAngle);
        desiredVz = Math.cos(steerAngle);

        const speedMix = 0.5 + 0.5 * noise1D(elapsedSec * 0.28, fish.noiseSeed + 9.2);
        if (fish.swimState === 'IDLE') {
          desiredSpeedBL =
            (states.IDLE.speedMinBL + speedMix * (states.IDLE.speedMaxBL - states.IDLE.speedMinBL)) *
            speedMult;
          targetAmpMax = states.IDLE.ampMaxBL;
          targetFreqHz = states.IDLE.freqHz;
          maxTurnRate = KOI_CONFIG.steering.maxTurnRateIdle;
        } else if (fish.swimState === 'GLIDE') {
          // Coast on momentum with minimal tail undulation
          desiredSpeedBL =
            (states.CRUISE.speedMinBL * 0.72 + speedMix * 0.18) * speedMult;
          targetAmpMax = states.GLIDE.ampMaxBL;
          targetFreqHz = states.GLIDE.freqHz;
          maxTurnRate = KOI_CONFIG.steering.maxTurnRateCruise;
        } else if (fish.swimState === 'BURST') {
          desiredSpeedBL =
            (states.BURST.speedMinBL +
              speedMix * (states.BURST.speedMaxBL - states.BURST.speedMinBL)) *
            speedMult;
          targetAmpMax = states.BURST.ampMaxBL;
          targetFreqHz =
            states.BURST.freqMinHz +
            speedMix * (states.BURST.freqMaxHz - states.BURST.freqMinHz);
          maxTurnRate =
            fish.cStartTimer > 0
              ? KOI_CONFIG.steering.maxTurnRateCStart
              : KOI_CONFIG.steering.maxTurnRateCruise * 1.4;
          targetBurstTuck = 1.0;
        } else {
          // CRUISE
          desiredSpeedBL =
            (states.CRUISE.speedMinBL +
              speedMix * (states.CRUISE.speedMaxBL - states.CRUISE.speedMinBL)) *
            speedMult;
          targetAmpMax =
            states.CRUISE.ampMinBL +
            speedMix * (states.CRUISE.ampMaxBL - states.CRUISE.ampMinBL);
          targetFreqHz =
            states.CRUISE.freqMinHz +
            speedMix * (states.CRUISE.freqMaxHz - states.CRUISE.freqMinHz);
          maxTurnRate = KOI_CONFIG.steering.maxTurnRateCruise;
        }
      }

      if (targetPellet) {
        targetAmpMax = states.CRUISE.ampMaxBL;
        targetFreqHz = THREE.MathUtils.lerp(
          states.CRUISE.freqMinHz,
          states.CRUISE.freqMaxHz,
          Math.min(1, desiredSpeedBL / 1.2)
        );
      }

      // Pond SDF boundary avoidance (keeps fish smoothly inside pond during Step 1)
      const sdf = computePondSdf(fish.x, fish.z);
      if (sdf > -0.95 * fish.scale) {
        const grad = computePondGradient(fish.x, fish.z);
        const pushWeight = Math.min(2.8, Math.max(0, (sdf + 0.95 * fish.scale) * 2.6));
        desiredVx -= grad.x * pushWeight;
        desiredVz -= grad.z * pushWeight;
      }

      // Dock avoidance
      if (isDockFootprint(fish.x, fish.z, this.dockCenter, undefined, undefined, 0.38 * fish.scale)) {
        const dx = fish.x - this.dockCenter.x;
        const dz = fish.z - this.dockCenter.z;
        const d = Math.hypot(dx, dz) || 1;
        desiredVx += (dx / d) * 1.5;
        desiredVz += (dz / d) * 1.5;
      }

      // Soft separation
      for (let j = 0; j < this.activeFishLimit; j++) {
        if (i === j) continue;
        const other = this.agents[j];
        const dx = fish.x - other.x;
        const dz = fish.z - other.z;
        const dist = Math.hypot(dx, dz);
        const sepRadius = 0.85 * Math.max(fish.scale, other.scale);
        if (dist > 0.001 && dist < sepRadius) {
          const strength = ((sepRadius - dist) / sepRadius) * 0.65;
          desiredVx += (dx / dist) * strength;
          desiredVz += (dz / dist) * strength;
        }
      }

      // Swipe gentle repulsion -> short burst away
      if (this.swipeRepel && elapsedSec < this.swipeRepel.expiresAt) {
        const dx = fish.x - this.swipeRepel.x;
        const dz = fish.z - this.swipeRepel.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01 && dist < CONFIG.fish.avoidRadius) {
          const factor =
            ((CONFIG.fish.avoidRadius - dist) / CONFIG.fish.avoidRadius) * CONFIG.fish.avoidForce;
          desiredVx += (dx / dist) * factor;
          desiredVz += (dz / dist) * factor;
        }
      }

      // Smooth damped turnRate & heading (always curved arcs, never instant pivot)
      const targetHeading = Math.atan2(desiredVx, desiredVz);
      const headingError = shortestAngleDiff(fish.heading, targetHeading);
      fish.targetTurnRate = THREE.MathUtils.clamp(headingError * 2.4, -maxTurnRate, maxTurnRate);

      if (fish.cStartTimer > 0) {
        fish.cStartTimer = Math.max(0, fish.cStartTimer - safeDt);
      }

      fish.turnRate = damp(
        fish.turnRate,
        fish.targetTurnRate,
        KOI_CONFIG.steering.turnTauSec,
        safeDt
      );
      fish.heading += fish.turnRate * safeDt;

      // Damped speed: faster acceleration, longer gliding deceleration
      const speedTau =
        desiredSpeedBL >= fish.speedBL
          ? KOI_CONFIG.steering.accelTauSec
          : KOI_CONFIG.steering.decelTauSec;
      fish.speedBL = damp(fish.speedBL, desiredSpeedBL, speedTau, safeDt);

      // Apply ±10% organic jitter & speed-proportional swim modulation
      const effectiveAmpTarget = targetAmpMax * (1 + jitter) * (reducedMotion ? 0.55 : 1.0);
      const effectiveFreqTarget = targetFreqHz * (1 + jitter * 0.8) * (reducedMotion ? 0.55 : 1.0);

      fish.ampMax = damp(fish.ampMax, effectiveAmpTarget, smoothTau.ampSec, safeDt);
      fish.freqHz = damp(fish.freqHz, effectiveFreqTarget, smoothTau.freqSec, safeDt);

      // Accumulate phase at CPU (phase += 2 * PI * f * dt) to guarantee zero phase jump when f changes
      fish.swimPhase = (fish.swimPhase + Math.PI * 2 * fish.freqHz * safeDt) % (Math.PI * 2);

      // Pectoral fin phase (~0.9 Hz idle, gentle acceleration with movement)
      const finFreqHz =
        KOI_CONFIG.swim.pectoralIdleFreqHz +
        Math.min(0.65, fish.speedBL * 0.32) * (reducedMotion ? 0.5 : 1.0);
      fish.finPhase = (fish.finPhase + Math.PI * 2 * finFreqHz * safeDt) % (Math.PI * 2);

      // Curvature kappa = clamp(turnRate / max(speedBL, eps), ±1.6 / BL)
      const rawKappa = THREE.MathUtils.clamp(
        fish.turnRate / Math.max(fish.speedBL, 0.25),
        -KOI_CONFIG.swim.kappaClampPerBL,
        KOI_CONFIG.swim.kappaClampPerBL
      );
      fish.kappa = damp(fish.kappa, rawKappa, smoothTau.kappaSec, safeDt);

      // Bank roll into turns: clamp(-turnRate * 0.12, ±0.25 rad)
      const targetRoll = THREE.MathUtils.clamp(
        -fish.turnRate * KOI_CONFIG.swim.rollGain,
        -KOI_CONFIG.swim.rollMaxRad,
        KOI_CONFIG.swim.rollMaxRad
      );
      fish.roll = damp(fish.roll, targetRoll, smoothTau.rollSec, safeDt);

      // Pectoral fin turn-braking asymmetry: inner fin spreads out (+), outer fin tucks (-)
      const turnNorm = THREE.MathUtils.clamp(fish.turnRate / 1.2, -1, 1);
      const targetSpreadPosX = turnNorm > 0 ? turnNorm * 0.34 : turnNorm * 0.24;
      const targetSpreadNegX = turnNorm < 0 ? -turnNorm * 0.34 : -turnNorm * 0.24;
      fish.finSpreadPosX = damp(fish.finSpreadPosX, targetSpreadPosX, smoothTau.finSec, safeDt);
      fish.finSpreadNegX = damp(fish.finSpreadNegX, targetSpreadNegX, smoothTau.finSec, safeDt);
      fish.burstTuck = damp(fish.burstTuck, targetBurstTuck, smoothTau.finSec, safeDt);

      // Speed pulse per tail beat: v *= 1 + 0.06 * sin(2 * phase)
      const pulseWeight = Math.min(1, fish.ampMax / 0.08);
      const speedPulse = reducedMotion
        ? 1.0
        : 1.0 + KOI_CONFIG.swim.speedPulseAmp * Math.sin(2 * fish.swimPhase) * pulseWeight;

      const worldStep = fish.speedBL * speedPulse * fish.scale * safeDt;
      fish.x += Math.sin(fish.heading) * worldStep;
      fish.z += Math.cos(fish.heading) * worldStep;

      // Hard safety clamp inside pond perimeter
      const postSdf = computePondSdf(fish.x, fish.z);
      const wallMargin = 0.25 * fish.scale;
      if (postSdf > -wallMargin) {
        const g = computePondGradient(fish.x, fish.z);
        fish.x -= g.x * (postSdf + wallMargin);
        fish.z -= g.z * (postSdf + wallMargin);
      }

      // Vertical position (feeding peck rises smoothly)
      const peckRatio =
        fish.peckTimer > 0 ? Math.sin((fish.peckTimer / CONFIG.fish.peckDurationSec) * Math.PI) : 0;
      const targetDepthY = targetPellet ? -0.16 : fish.baseDepthY + peckRatio * 0.11;
      fish.y = damp(fish.y, targetDepthY, 0.22, safeDt);

      // Subtle yaw oscillation coupled with tail beat (±0.04 rad)
      const yawJitter = reducedMotion
        ? 0
        : KOI_CONFIG.swim.yawJitterMaxRad *
          Math.min(1, fish.ampMax / 0.12) *
          Math.sin(fish.swimPhase);

      this.syncAgentInstance(i, fish, yawJitter);
    }

    this.flushInstanceBuffers();
  }

  public dispose(): void {
    this.instanced.dispose();
    this.pelletGeo.dispose();
    this.pelletMat.dispose();
  }
}
