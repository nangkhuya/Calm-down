import * as THREE from 'three';
import {
  CONFIG,
  computeArriveVelocity,
  computePondGradient,
  computePondSdf,
  isDockFootprint,
  shortestAngleDiff,
  type Vec2,
} from './koiConfig.ts';
import {
  createKoiMeshBundle,
  createSharedKoiGeometries,
  type KoiMeshBundle,
} from './koiGeometry.ts';
import type { KoiPatternVariant } from './koiTextures.ts';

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

export interface KoiAgent {
  id: number;
  variant: KoiPatternVariant;
  scale: number;
  baseDepthY: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
  targetSpeed: number;
  wanderAngle: number;
  swimPhase: number;
  flickCooldown: number;
  flickBoost: number;
  assignedPelletId: number | null;
  peckTimer: number;
  bundle: KoiMeshBundle;
}

export interface SimulationCallbacks {
  onSpawnRipple: (x: number, z: number, amp: number, wavelength?: number) => void;
  onPelletEaten: (x: number, z: number) => void;
  onActivePelletsChanged: (activeCount: number) => void;
}

const KOI_ROSTER: Array<{ variant: KoiPatternVariant; seed: number; scale: number; depth: number }> = [
  { variant: 'kohaku', seed: 1011, scale: 1.16, depth: -0.26 },
  { variant: 'sanke', seed: 2029, scale: 0.96, depth: -0.34 },
  { variant: 'ogon', seed: 3041, scale: 1.08, depth: -0.29 },
  { variant: 'showa', seed: 4073, scale: 1.02, depth: -0.41 },
  { variant: 'platinum', seed: 5099, scale: 0.88, depth: -0.32 },
  { variant: 'kohaku', seed: 6113, scale: 0.84, depth: -0.44 },
  { variant: 'sanke', seed: 7127, scale: 1.12, depth: -0.37 },
];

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

  // Clear assignments for gone pellets
  for (let i = 0; i < activeAgentLimit; i++) {
    const agent = agents[i];
    if (agent.assignedPelletId !== null && !activePelletIds.has(agent.assignedPelletId)) {
      agent.assignedPelletId = null;
    }
  }

  if (activePellets.length === 0) return;

  // Count existing valid assignments per pellet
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

  // Assign unassigned free agents to nearest pellet that still has room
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
  public readonly fishGroup = new THREE.Group();
  public readonly shadowGroup = new THREE.Group();
  public readonly pelletGroup = new THREE.Group();

  private readonly sharedGeos = createSharedKoiGeometries();
  private readonly pelletGeo = new THREE.SphereGeometry(0.052, 10, 8);
  private readonly pelletMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CONFIG.feeding.pelletColorHex),
    roughness: 0.72,
    metalness: 0.04,
  });

  private readonly agents: KoiAgent[] = [];
  private readonly pellets: PelletEntity[] = [];
  private nextPelletId = 1;
  private activeFishLimit: number = CONFIG.fish.count;
  private dockCenter: Vec2;
  private swipeRepel: { x: number; z: number; expiresAt: number } | null = null;
  private callbacks: SimulationCallbacks;

  constructor(initialDockCenter: Vec2, callbacks: SimulationCallbacks) {
    this.dockCenter = { ...initialDockCenter };
    this.callbacks = callbacks;

    this.pelletGeo.scale(1.15, 0.78, 1.0);

    KOI_ROSTER.forEach((spec, idx) => {
      const bundle = createKoiMeshBundle(
        spec.variant,
        spec.seed,
        this.sharedGeos.bodyGeo,
        this.sharedGeos.finGeo,
        this.sharedGeos.shadowGeo
      );

      const angle = (idx / KOI_ROSTER.length) * Math.PI * 2 + 0.4;
      const startX = Math.cos(angle) * 2.1 + 0.65;
      const startZ = Math.sin(angle) * 1.45;
      const heading = angle + Math.PI * 0.55;

      bundle.root.scale.setScalar(spec.scale);
      bundle.root.position.set(startX, spec.depth, startZ);
      bundle.root.rotation.y = heading;

      bundle.shadowMesh.scale.setScalar(spec.scale);
      bundle.shadowMesh.position.set(
        startX + CONFIG.fish.shadowOffset.x,
        CONFIG.pond.floorY + 0.025,
        startZ + CONFIG.fish.shadowOffset.z
      );
      bundle.shadowMesh.rotation.y = heading;

      this.fishGroup.add(bundle.root);
      this.shadowGroup.add(bundle.shadowMesh);

      this.agents.push({
        id: idx,
        variant: spec.variant,
        scale: spec.scale,
        baseDepthY: spec.depth,
        x: startX,
        z: startZ,
        heading,
        speed: CONFIG.fish.speedMin + (idx % 3) * 0.08,
        targetSpeed: CONFIG.fish.speedMin + (idx % 3) * 0.08,
        wanderAngle: idx * 1.7,
        swimPhase: idx * 1.3,
        flickCooldown: 3.5 + idx * 1.4,
        flickBoost: 0,
        assignedPelletId: null,
        peckTimer: 0,
        bundle,
      });
    });
  }

  public setActiveFishCount(count: number): void {
    const clamped = Math.max(1, Math.min(this.agents.length, count));
    this.activeFishLimit = clamped;
    for (let i = 0; i < this.agents.length; i++) {
      const visible = i < clamped;
      this.agents[i].bundle.root.visible = visible;
      this.agents[i].bundle.shadowMesh.visible = visible;
      if (!visible) {
        this.agents[i].assignedPelletId = null;
      }
    }
  }

  public setDockCenter(center: Vec2): void {
    this.dockCenter = { ...center };
  }

  public setLightingColors(keyHex: string, ambientHex: string): void {
    for (const agent of this.agents) {
      agent.bundle.uniforms.uLightColor.value.set(keyHex);
      agent.bundle.uniforms.uAmbientColor.value.set(ambientHex);
    }
  }

  public lerpLightingColors(
    keyFrom: THREE.Color,
    keyTo: THREE.Color,
    ambFrom: THREE.Color,
    ambTo: THREE.Color,
    t: number
  ): void {
    for (const agent of this.agents) {
      agent.bundle.uniforms.uLightColor.value.copy(keyFrom).lerp(keyTo, t);
      agent.bundle.uniforms.uAmbientColor.value.copy(ambFrom).lerp(ambTo, t);
    }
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

  public update(dt: number, elapsedSec: number, reducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.08);
    const speedMult = reducedMotion ? 0.45 : 1.0;

    // Assign nearest 1-2 fish per active pellet
    assignPelletsToAgents(this.agents, this.pellets, this.activeFishLimit);

    // Update pellets (gentle bobbing + natural dissolve after timeout)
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

    // Update active koi agents
    for (let i = 0; i < this.activeFishLimit; i++) {
      const fish = this.agents[i];

      // Occasional gentle tail flick when wandering peacefully
      if (!reducedMotion) {
        fish.flickCooldown -= safeDt;
        if (fish.flickCooldown <= 0) {
          fish.flickBoost = 0.35;
          fish.flickCooldown = 4.2 + ((fish.id * 1.9 + elapsedSec) % 5.5);
        }
      }
      fish.flickBoost = Math.max(0, fish.flickBoost - safeDt * 0.7);

      // Update peck animation timer
      if (fish.peckTimer > 0) {
        fish.peckTimer = Math.max(0, fish.peckTimer - safeDt);
      }

      // Compute desired direction vector (vx, vz)
      let desiredVx = Math.sin(fish.heading);
      let desiredVz = Math.cos(fish.heading);
      let desiredSpeed =
        (CONFIG.fish.speedMin +
          ((Math.sin(elapsedSec * 0.22 + fish.id * 1.4) + 1) * 0.5) *
            (CONFIG.fish.speedMax - CONFIG.fish.speedMin) +
          fish.flickBoost) *
        speedMult;

      // Check pellet target
      const targetPellet =
        fish.assignedPelletId !== null
          ? this.pellets.find((p) => p.id === fish.assignedPelletId && !p.eaten) ?? null
          : null;

      if (targetPellet) {
        const distToPellet = Math.hypot(targetPellet.x - fish.x, targetPellet.z - fish.z);
        if (distToPellet <= CONFIG.fish.arriveRadius) {
          // Gentle peck and dissolve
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
            CONFIG.fish.feedSpeedMax * speedMult
          );
          const mag = Math.hypot(arriveVel.x, arriveVel.z);
          if (mag > 0.001) {
            desiredVx = arriveVel.x / mag;
            desiredVz = arriveVel.z / mag;
            desiredSpeed = Math.max(0.28 * speedMult, mag);
          }
        }
      } else {
        // Serene smooth wander using layered low-frequency curl noise
        fish.wanderAngle +=
          Math.sin(elapsedSec * 0.34 + fish.id * 2.17) * 0.55 * safeDt +
          Math.cos(elapsedSec * 0.19 - fish.id * 1.13) * 0.35 * safeDt;
        desiredVx = Math.sin(fish.heading + Math.sin(fish.wanderAngle) * 0.42);
        desiredVz = Math.cos(fish.heading + Math.sin(fish.wanderAngle) * 0.42);
      }

      // Pond SDF boundary avoidance (smooth inward push before reaching boulders)
      const sdf = computePondSdf(fish.x, fish.z);
      if (sdf > -0.78) {
        const grad = computePondGradient(fish.x, fish.z);
        const pushWeight = Math.min(2.6, Math.max(0, (sdf + 0.78) * 2.8));
        desiredVx -= grad.x * pushWeight;
        desiredVz -= grad.z * pushWeight;
      }

      // Gentle avoidance around dock pilings/footprint so koi swim cleanly around or skirt edge
      if (isDockFootprint(fish.x, fish.z, this.dockCenter, undefined, undefined, 0.28)) {
        const dx = fish.x - this.dockCenter.x;
        const dz = fish.z - this.dockCenter.z;
        const d = Math.hypot(dx, dz) || 1;
        desiredVx += (dx / d) * 1.4;
        desiredVz += (dz / d) * 1.4;
      }

      // Soft fish-to-fish separation
      for (let j = 0; j < this.activeFishLimit; j++) {
        if (i === j) continue;
        const other = this.agents[j];
        const dx = fish.x - other.x;
        const dz = fish.z - other.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < CONFIG.fish.separationRadius) {
          const strength =
            ((CONFIG.fish.separationRadius - dist) / CONFIG.fish.separationRadius) *
            CONFIG.fish.separationForce;
          desiredVx += (dx / dist) * strength;
          desiredVz += (dz / dist) * strength;
        }
      }

      // Gentle pointer/swipe repulsion (slowly veer away, never panic)
      if (this.swipeRepel && elapsedSec < this.swipeRepel.expiresAt) {
        const dx = fish.x - this.swipeRepel.x;
        const dz = fish.z - this.swipeRepel.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01 && dist < CONFIG.fish.avoidRadius) {
          const factor =
            ((CONFIG.fish.avoidRadius - dist) / CONFIG.fish.avoidRadius) *
            CONFIG.fish.avoidForce;
          desiredVx += (dx / dist) * factor;
          desiredVz += (dz / dist) * factor;
        }
      }

      // Capped angular turn rate toward desired heading
      const targetHeading = Math.atan2(desiredVx, desiredVz);
      const diff = shortestAngleDiff(fish.heading, targetHeading);
      const maxDelta = CONFIG.fish.turnRateRadPerSec * (targetPellet ? 1.35 : 1.0) * safeDt;
      fish.heading += Math.max(-maxDelta, Math.min(maxDelta, diff));

      fish.speed += (desiredSpeed - fish.speed) * Math.min(1, safeDt * 3.2);
      fish.x += Math.sin(fish.heading) * fish.speed * safeDt;
      fish.z += Math.cos(fish.heading) * fish.speed * safeDt;

      // Hard safety clamp inside pond basin
      const postSdf = computePondSdf(fish.x, fish.z);
      if (postSdf > -0.22) {
        const g = computePondGradient(fish.x, fish.z);
        fish.x -= g.x * (postSdf + 0.22);
        fish.z -= g.z * (postSdf + 0.22);
      }

      // Rise slightly near surface while chasing/pecking pellet, otherwise glide at baseDepthY
      const peckRatio = fish.peckTimer > 0 ? Math.sin((fish.peckTimer / CONFIG.fish.peckDurationSec) * Math.PI) : 0;
      const targetDepthY = targetPellet
        ? -0.16
        : fish.baseDepthY + peckRatio * 0.11;
      fish.bundle.root.position.y += (targetDepthY - fish.bundle.root.position.y) * Math.min(1, safeDt * 4.5);

      fish.bundle.root.position.x = fish.x;
      fish.bundle.root.position.z = fish.z;
      fish.bundle.root.rotation.y = fish.heading;

      // Advance swim wave phase proportional to actual speed
      const waveRate = CONFIG.fish.swimWaveFreqBase * (0.45 + fish.speed * 1.15);
      fish.swimPhase += waveRate * safeDt;
      const waveAmp = CONFIG.fish.swimWaveAmpBase * (0.72 + fish.speed * 0.48) * (reducedMotion ? 0.55 : 1.0);

      fish.bundle.uniforms.uSwimPhase.value = fish.swimPhase;
      fish.bundle.uniforms.uSwimAmp.value = waveAmp;
      fish.bundle.uniforms.uPeckPitch.value = peckRatio * 0.26;

      // Sync fake floor shadow offset by directional sunlight
      const depthBelowSurface = Math.max(0.18, fish.bundle.root.position.y - CONFIG.pond.floorY);
      fish.bundle.shadowMesh.position.set(
        fish.x + CONFIG.fish.shadowOffset.x * depthBelowSurface * 1.5,
        CONFIG.pond.floorY + 0.024,
        fish.z + CONFIG.fish.shadowOffset.z * depthBelowSurface * 1.5
      );
      fish.bundle.shadowMesh.rotation.y = fish.heading;
      fish.bundle.shadowUniforms.uSwimPhase.value = fish.swimPhase;
      fish.bundle.shadowUniforms.uSwimAmp.value = waveAmp;
    }
  }

  public dispose(): void {
    for (const agent of this.agents) {
      agent.bundle.dispose();
    }
    this.sharedGeos.dispose();
    this.pelletGeo.dispose();
    this.pelletMat.dispose();
  }
}
