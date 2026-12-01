import * as THREE from 'three';
import type { GardenPlant } from './types.ts';

type VisitorKind =
  | 'butterfly'
  | 'bee'
  | 'bird'
  | 'caterpillar'
  | 'beetle'
  | 'gnat';

interface PlotCoord {
  x: number;
  y?: number;
  z: number;
}

interface WingedRig {
  wingL: THREE.Object3D;
  wingR: THREE.Object3D;
}

interface CaterpillarRig {
  segments: THREE.Object3D[];
}

interface BirdRig extends WingedRig {
  headGroup: THREE.Object3D;
}

interface VisitorInstance {
  id: string;
  plotIndex: number;
  kind: VisitorKind;
  root: THREE.Group;
  phase: number;
  speed: number;
  orbitRadius: number;
  baseHeight: number;
  presence: number; // 0..1 smooth arrival & departure
  leaving: boolean;
  isSeedsFallen?: boolean;
  winged?: WingedRig;
  bird?: BirdRig;
  caterpillar?: CaterpillarRig;
}

const BUTTERFLY_PALETTE = [0xf2b5c4, 0xf2cb75, 0xa8cde0, 0xd4bae6, 0xf0a88b];
const BIRD_PALETTE = [0x87a6b8, 0xb89c78, 0x8ea885, 0xc79579];

// Scratch math objects at module scope (zero GC in render loop)
const _pos = new THREE.Vector3();
const _nextPos = new THREE.Vector3();

function createButterflyWingGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.06, 0.085, 0.105, 0.055);
  shape.quadraticCurveTo(0.115, 0.015, 0.062, -0.005);
  shape.quadraticCurveTo(0.095, -0.032, 0.065, -0.068);
  shape.quadraticCurveTo(0.025, -0.072, 0, -0.02);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 6);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createBirdWingGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.015);
  shape.quadraticCurveTo(0.065, 0.045, 0.135, 0.012);
  shape.quadraticCurveTo(0.11, -0.028, 0.05, -0.032);
  shape.quadraticCurveTo(0.015, -0.025, 0, -0.015);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 5);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export class GardenVisitorsManager {
  public readonly rootGroup = new THREE.Group();

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private visitors = new Map<string, VisitorInstance>();
  private plotCoords: ReadonlyArray<PlotCoord>;

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  // Shared geometries
  private readonly geoButterflyBody = this.trackGeo(new THREE.CylinderGeometry(0.008, 0.006, 0.078, 6));
  private readonly geoButterflyHead = this.trackGeo(new THREE.SphereGeometry(0.012, 7, 6));
  private readonly geoButterflyWing = this.trackGeo(createButterflyWingGeometry());

  private readonly geoBeeBody = this.trackGeo(new THREE.SphereGeometry(0.022, 8, 6));
  private readonly geoBeeStripe = this.trackGeo(new THREE.TorusGeometry(0.019, 0.0038, 5, 10));
  private readonly geoSmallWing = this.trackGeo(new THREE.CircleGeometry(0.02, 7));

  private readonly geoBirdBody = this.trackGeo(new THREE.SphereGeometry(0.052, 10, 8));
  private readonly geoBirdHead = this.trackGeo(new THREE.SphereGeometry(0.032, 9, 7));
  private readonly geoBirdBeak = this.trackGeo(new THREE.ConeGeometry(0.01, 0.026, 5));
  private readonly geoBirdTail = this.trackGeo(new THREE.ConeGeometry(0.022, 0.068, 4));
  private readonly geoBirdWing = this.trackGeo(createBirdWingGeometry());

  private readonly geoSegment = this.trackGeo(new THREE.SphereGeometry(0.019, 7, 6));
  private readonly geoAntenna = this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.02, 4));
  private readonly geoBeetleShell = this.trackGeo(
    new THREE.SphereGeometry(0.026, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)
  );
  private readonly geoGnatBody = this.trackGeo(new THREE.SphereGeometry(0.011, 6, 5));

  // Shared materials
  private readonly matDarkChitin = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x332b24, roughness: 0.72, metalness: 0.05 })
  );
  private readonly matBeeGold = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6b43c, roughness: 0.52, metalness: 0.04 })
  );
  private readonly matTranslucentWing = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7f2e4,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  private readonly matBirdBelly = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf0e4cf, roughness: 0.85, metalness: 0.0 })
  );
  private readonly matBirdBeak = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdf9b44, roughness: 0.45, metalness: 0.05 })
  );
  private readonly matCaterpillarGreen = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7aa352, roughness: 0.78, metalness: 0.0 })
  );
  private readonly matCaterpillarAccent = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9bbd60, roughness: 0.74, metalness: 0.0 })
  );
  private readonly matBeetleShell = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.34, metalness: 0.22 })
  );

  private butterflyWingMats: THREE.MeshStandardMaterial[];
  private birdPlumageMats: THREE.MeshStandardMaterial[];

  constructor(plotCoords: ReadonlyArray<PlotCoord>) {
    this.plotCoords = plotCoords;
    this.rootGroup.name = 'garden-visitors';

    this.geoButterflyBody.rotateX(Math.PI / 2);
    this.geoSmallWing.rotateX(-Math.PI / 2);
    this.geoBirdBeak.rotateX(Math.PI / 2);
    this.geoBirdTail.rotateX(-Math.PI / 2);

    this.butterflyWingMats = BUTTERFLY_PALETTE.map((hex) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.5,
          metalness: 0.04,
          side: THREE.DoubleSide,
        })
      )
    );

    this.birdPlumageMats = BIRD_PALETTE.map((hex) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.76,
          metalness: 0.02,
        })
      )
    );
  }

  public syncPlots(plots: ReadonlyArray<GardenPlant | null>): void {
    const desiredIds = new Set<string>();

    for (let i = 0; i < plots.length; i += 1) {
      const plant = plots[i];
      if (!plant) continue;

      // 1. Khi cây nở hoa: ong & bướm bay đến
      if (plant.type === 'flower' && plant.stage === 'blooming') {
        const bfId = `${i}:butterfly:${plant.id}`;
        const beeId = `${i}:bee:${plant.id}`;
        desiredIds.add(bfId);
        desiredIds.add(beeId);

        this.ensureVisitor(bfId, i, 'butterfly', 0);
        this.ensureVisitor(beeId, i, 'bee', 1);
      }

      // 2. Khi kết trái hoặc kết hạt: chim chóc bay đến
      if (
        plant.type === 'flower' &&
        (plant.stage === 'fruiting' || plant.stage === 'seeds-fallen')
      ) {
        const isSeedsFallen = plant.stage === 'seeds-fallen';
        const bird1Id = `${i}:bird1:${plant.id}`;
        const bird2Id = `${i}:bird2:${plant.id}`;
        desiredIds.add(bird1Id);
        desiredIds.add(bird2Id);

        const b1 = this.ensureVisitor(bird1Id, i, 'bird', 0);
        b1.isSeedsFallen = isSeedsFallen;
        const b2 = this.ensureVisitor(bird2Id, i, 'bird', 1);
        b2.isSeedsFallen = isSeedsFallen;
      }

      // 3. Khi cỏ lớn (cỏ dày / cỏ lan): sâu bọ & côn trùng đến
      if (
        plant.type === 'weed' &&
        (plant.stage === 'weed-dense' || plant.stage === 'weed-spreading')
      ) {
        const catId = `${i}:caterpillar:${plant.id}`;
        const beetleId = `${i}:beetle:${plant.id}`;
        const gnat1Id = `${i}:gnat1:${plant.id}`;
        const gnat2Id = `${i}:gnat2:${plant.id}`;

        desiredIds.add(catId);
        desiredIds.add(beetleId);
        desiredIds.add(gnat1Id);
        desiredIds.add(gnat2Id);

        this.ensureVisitor(catId, i, 'caterpillar', 0);
        this.ensureVisitor(beetleId, i, 'beetle', 1);
        this.ensureVisitor(gnat1Id, i, 'gnat', 0);
        this.ensureVisitor(gnat2Id, i, 'gnat', 1);
      }
    }

    // Mark visitors no longer belonging to an active stage as gently departing
    for (const [id, visitor] of this.visitors.entries()) {
      if (desiredIds.has(id)) {
        visitor.leaving = false;
      } else {
        visitor.leaving = true;
      }
    }
  }

  private ensureVisitor(
    id: string,
    plotIndex: number,
    kind: VisitorKind,
    variant: number
  ): VisitorInstance {
    const existing = this.visitors.get(id);
    if (existing) {
      existing.leaving = false;
      return existing;
    }

    const phase = plotIndex * 1.37 + variant * 2.41;
    let instance: VisitorInstance;

    if (kind === 'butterfly') {
      const { group, rig } = this.buildButterfly(plotIndex);
      instance = {
        id,
        plotIndex,
        kind,
        root: group,
        phase,
        speed: 1.05 + (plotIndex % 3) * 0.12,
        orbitRadius: 0.34 + (plotIndex % 2) * 0.06,
        baseHeight: 0.88,
        presence: 0.001,
        leaving: false,
        winged: rig,
      };
    } else if (kind === 'bee') {
      const { group, rig } = this.buildBee();
      instance = {
        id,
        plotIndex,
        kind,
        root: group,
        phase: phase + 1.8,
        speed: 1.85 + (plotIndex % 2) * 0.25,
        orbitRadius: 0.24 + (plotIndex % 3) * 0.04,
        baseHeight: 0.82,
        presence: 0.001,
        leaving: false,
        winged: rig,
      };
    } else if (kind === 'bird') {
      const { group, rig } = this.buildBird(plotIndex + variant);
      instance = {
        id,
        plotIndex,
        kind,
        root: group,
        phase: phase + variant * 4.5,
        speed: 0.72 + variant * 0.14,
        orbitRadius: 0.78 + variant * 0.18,
        baseHeight: 1.02 + variant * 0.16,
        presence: 0.001,
        leaving: false,
        bird: rig,
      };
    } else if (kind === 'caterpillar') {
      const { group, rig } = this.buildCaterpillar();
      instance = {
        id,
        plotIndex,
        kind,
        root: group,
        phase,
        speed: 0.42,
        orbitRadius: 0.28,
        baseHeight: 0.11,
        presence: 0.001,
        leaving: false,
        caterpillar: rig,
      };
    } else if (kind === 'beetle') {
      const group = this.buildBeetle();
      instance = {
        id,
        plotIndex,
        kind,
        root: group,
        phase: phase + 2.2,
        speed: 0.65,
        orbitRadius: 0.35,
        baseHeight: 0.1,
        presence: 0.001,
        leaving: false,
      };
    } else {
      const { group, rig } = this.buildGnat();
      instance = {
        id,
        plotIndex,
        kind: 'gnat',
        root: group,
        phase: phase + variant * 2.1,
        speed: 2.35 + variant * 0.3,
        orbitRadius: 0.22 + variant * 0.06,
        baseHeight: 0.44 + variant * 0.12,
        presence: 0.001,
        leaving: false,
        winged: rig,
      };
    }

    const coord = this.plotCoords[plotIndex];
    if (coord) {
      instance.root.position.set(coord.x, (coord.y ?? 0) + instance.baseHeight + 1.1, coord.z);
    }
    instance.root.scale.setScalar(0.01);
    this.rootGroup.add(instance.root);
    this.visitors.set(id, instance);
    return instance;
  }

  private buildButterfly(plotIndex: number): { group: THREE.Group; rig: WingedRig } {
    const group = new THREE.Group();
    const wingMat =
      this.butterflyWingMats[plotIndex % this.butterflyWingMats.length] ??
      this.butterflyWingMats[0];

    const body = new THREE.Mesh(this.geoButterflyBody, this.matDarkChitin);
    group.add(body);

    const head = new THREE.Mesh(this.geoButterflyHead, this.matDarkChitin);
    head.position.set(0, 0.004, 0.042);
    group.add(head);

    const wingL = new THREE.Group();
    wingL.position.set(0.006, 0.004, 0.005);
    const wingMeshL = new THREE.Mesh(this.geoButterflyWing, wingMat);
    wingL.add(wingMeshL);
    group.add(wingL);

    const wingR = new THREE.Group();
    wingR.position.set(-0.006, 0.004, 0.005);
    const wingMeshR = new THREE.Mesh(this.geoButterflyWing, wingMat);
    wingMeshR.scale.x = -1;
    wingR.add(wingMeshR);
    group.add(wingR);

    return { group, rig: { wingL, wingR } };
  }

  private buildBee(): { group: THREE.Group; rig: WingedRig } {
    const group = new THREE.Group();

    const body = new THREE.Mesh(this.geoBeeBody, this.matBeeGold);
    body.scale.set(0.85, 0.85, 1.32);
    group.add(body);

    const stripe1 = new THREE.Mesh(this.geoBeeStripe, this.matDarkChitin);
    stripe1.position.set(0, 0, -0.006);
    group.add(stripe1);

    const stripe2 = new THREE.Mesh(this.geoBeeStripe, this.matDarkChitin);
    stripe2.position.set(0, 0, 0.008);
    group.add(stripe2);

    const head = new THREE.Mesh(this.geoButterflyHead, this.matDarkChitin);
    head.position.set(0, 0, 0.03);
    group.add(head);

    const wingL = new THREE.Group();
    wingL.position.set(0.01, 0.018, 0.006);
    const wMeshL = new THREE.Mesh(this.geoSmallWing, this.matTranslucentWing);
    wMeshL.scale.set(1.25, 1, 0.85);
    wMeshL.position.set(0.018, 0, 0);
    wingL.add(wMeshL);
    group.add(wingL);

    const wingR = new THREE.Group();
    wingR.position.set(-0.01, 0.018, 0.006);
    const wMeshR = new THREE.Mesh(this.geoSmallWing, this.matTranslucentWing);
    wMeshR.scale.set(1.25, 1, 0.85);
    wMeshR.position.set(-0.018, 0, 0);
    wingR.add(wMeshR);
    group.add(wingR);

    return { group, rig: { wingL, wingR } };
  }

  private buildBird(variantSeed: number): { group: THREE.Group; rig: BirdRig } {
    const group = new THREE.Group();
    const plumageMat =
      this.birdPlumageMats[variantSeed % this.birdPlumageMats.length] ??
      this.birdPlumageMats[0];

    const body = new THREE.Mesh(this.geoBirdBody, plumageMat);
    body.scale.set(0.86, 0.82, 1.28);
    body.castShadow = true;
    group.add(body);

    const belly = new THREE.Mesh(this.geoBirdBody, this.matBirdBelly);
    belly.scale.set(0.7, 0.68, 1.0);
    belly.position.set(0, -0.012, 0.012);
    group.add(belly);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.036, 0.056);
    const head = new THREE.Mesh(this.geoBirdHead, plumageMat);
    headGroup.add(head);

    const beak = new THREE.Mesh(this.geoBirdBeak, this.matBirdBeak);
    beak.position.set(0, -0.003, 0.034);
    headGroup.add(beak);
    group.add(headGroup);

    const tail = new THREE.Mesh(this.geoBirdTail, plumageMat);
    tail.scale.set(1.1, 0.35, 1.0);
    tail.position.set(0, 0.012, -0.082);
    tail.rotation.x = 0.25;
    group.add(tail);

    const wingL = new THREE.Group();
    wingL.position.set(0.036, 0.016, 0.008);
    const wingMeshL = new THREE.Mesh(this.geoBirdWing, plumageMat);
    wingL.add(wingMeshL);
    group.add(wingL);

    const wingR = new THREE.Group();
    wingR.position.set(-0.036, 0.016, 0.008);
    const wingMeshR = new THREE.Mesh(this.geoBirdWing, plumageMat);
    wingMeshR.scale.x = -1;
    wingR.add(wingMeshR);
    group.add(wingR);

    return { group, rig: { wingL, wingR, headGroup } };
  }

  private buildCaterpillar(): { group: THREE.Group; rig: CaterpillarRig } {
    const group = new THREE.Group();
    const segments: THREE.Object3D[] = [];

    for (let i = 0; i < 6; i += 1) {
      const segMat = i % 2 === 0 ? this.matCaterpillarGreen : this.matCaterpillarAccent;
      const seg = new THREE.Mesh(this.geoSegment, i === 0 ? this.matDarkChitin : segMat);
      const scale = i === 0 ? 0.92 : 1.0 - i * 0.07;
      seg.scale.setScalar(scale);
      seg.position.set(0, 0, -i * 0.025);
      group.add(seg);
      segments.push(seg);
    }

    // Tiny feelers on head segment
    const antL = new THREE.Mesh(this.geoAntenna, this.matDarkChitin);
    antL.position.set(0.008, 0.016, 0.01);
    antL.rotation.set(0.35, 0, -0.3);
    segments[0].add(antL);

    const antR = new THREE.Mesh(this.geoAntenna, this.matDarkChitin);
    antR.position.set(-0.008, 0.016, 0.01);
    antR.rotation.set(0.35, 0, 0.3);
    segments[0].add(antR);

    return { group, rig: { segments } };
  }

  private buildBeetle(): THREE.Group {
    const group = new THREE.Group();

    const shell = new THREE.Mesh(this.geoBeetleShell, this.matBeetleShell);
    shell.scale.set(0.9, 0.9, 1.25);
    group.add(shell);

    const head = new THREE.Mesh(this.geoButterflyHead, this.matDarkChitin);
    head.position.set(0, 0.008, 0.032);
    group.add(head);

    const antL = new THREE.Mesh(this.geoAntenna, this.matDarkChitin);
    antL.position.set(0.008, 0.014, 0.042);
    antL.rotation.set(0.7, 0, -0.35);
    group.add(antL);

    const antR = new THREE.Mesh(this.geoAntenna, this.matDarkChitin);
    antR.position.set(-0.008, 0.014, 0.042);
    antR.rotation.set(0.7, 0, 0.35);
    group.add(antR);

    return group;
  }

  private buildGnat(): { group: THREE.Group; rig: WingedRig } {
    const group = new THREE.Group();

    const body = new THREE.Mesh(this.geoGnatBody, this.matDarkChitin);
    body.scale.set(0.85, 0.85, 1.35);
    group.add(body);

    const wingL = new THREE.Group();
    wingL.position.set(0.005, 0.009, 0.002);
    const wL = new THREE.Mesh(this.geoSmallWing, this.matTranslucentWing);
    wL.scale.setScalar(0.72);
    wL.position.set(0.012, 0, 0);
    wingL.add(wL);
    group.add(wingL);

    const wingR = new THREE.Group();
    wingR.position.set(-0.005, 0.009, 0.002);
    const wR = new THREE.Mesh(this.geoSmallWing, this.matTranslucentWing);
    wR.scale.setScalar(0.72);
    wR.position.set(-0.012, 0, 0);
    wingR.add(wR);
    group.add(wingR);

    return { group, rig: { wingL, wingR } };
  }

  private computeTargetPosition(
    v: VisitorInstance,
    t: number,
    coord: PlotCoord,
    out: THREE.Vector3
  ): void {
    const p = v.phase;

    if (v.kind === 'butterfly') {
      const a = t * v.speed + p;
      const r = v.orbitRadius + Math.sin(a * 1.7) * 0.09;
      out.set(
        coord.x + Math.cos(a) * r,
        v.baseHeight + Math.sin(a * 2.3) * 0.14 + Math.cos(a * 0.9) * 0.05,
        coord.z + Math.sin(a * 2) * r * 0.58
      );
      return;
    }

    if (v.kind === 'bee') {
      const a = t * v.speed + p;
      const hoverPause = Math.sin(a * 0.7) * 0.08;
      const r = v.orbitRadius + hoverPause;
      out.set(
        coord.x + Math.cos(a) * r,
        v.baseHeight + Math.sin(a * 3.1) * 0.07,
        coord.z + Math.sin(a) * r
      );
      return;
    }

    if (v.kind === 'bird') {
      // Smooth alternating cycle: swooping flight (~6.5s) -> brief gentle landing (~3.5s)
      const cycle = ((t * 0.1 + p * 0.17) % 1 + 1) % 1;
      const angle = t * v.speed + p;
      const flyX = coord.x + Math.cos(angle) * v.orbitRadius;
      const flyZ = coord.z + Math.sin(angle * 0.85) * v.orbitRadius * 0.72;
      const flyY = v.baseHeight + Math.sin(angle * 2.1) * 0.24;

      const perchX = coord.x + Math.cos(p) * 0.34;
      const perchZ = coord.z + Math.sin(p) * 0.34;
      const perchY = v.isSeedsFallen ? 0.145 : 0.76;

      let landBlend = 0;
      if (cycle > 0.62 && cycle < 0.94) {
        const local = (cycle - 0.62) / 0.32;
        if (local < 0.2) landBlend = local / 0.2;
        else if (local > 0.8) landBlend = (1 - local) / 0.2;
        else landBlend = 1;
        // Smoothstep easing
        landBlend = landBlend * landBlend * (3 - 2 * landBlend);
      }

      out.set(
        THREE.MathUtils.lerp(flyX, perchX, landBlend),
        THREE.MathUtils.lerp(flyY, perchY, landBlend),
        THREE.MathUtils.lerp(flyZ, perchZ, landBlend)
      );
      return;
    }

    if (v.kind === 'caterpillar') {
      const a = t * v.speed + p;
      const r = v.orbitRadius + Math.sin(a * 2) * 0.04;
      out.set(coord.x + Math.cos(a) * r, v.baseHeight, coord.z + Math.sin(a) * r);
      return;
    }

    if (v.kind === 'beetle') {
      // Scuttle with gentle micro-pauses
      const a = t * v.speed + Math.sin(t * v.speed) * 0.35 + p;
      const r = v.orbitRadius + Math.cos(a * 3) * 0.05;
      out.set(coord.x + Math.cos(a) * r, v.baseHeight, coord.z + Math.sin(a) * r);
      return;
    }

    // gnat
    const a = t * v.speed + p;
    const r = v.orbitRadius + Math.sin(a * 2.6) * 0.05;
    out.set(
      coord.x + Math.cos(a) * r,
      v.baseHeight + Math.sin(a * 3.4) * 0.09,
      coord.z + Math.sin(a * 1.5) * r
    );
  }

  public update(dt: number, elapsedSec: number, reducedMotion: boolean): void {
    const time = reducedMotion ? 1.2 : elapsedSec;

    for (const [id, v] of this.visitors.entries()) {
      const coord = this.plotCoords[v.plotIndex];
      if (!coord) continue;

      const targetPresence = v.leaving ? 0 : 1;
      v.presence = THREE.MathUtils.damp(v.presence, targetPresence, v.leaving ? 2.4 : 2.1, dt);

      if (v.leaving && v.presence < 0.015) {
        this.rootGroup.remove(v.root);
        this.visitors.delete(id);
        continue;
      }

      this.computeTargetPosition(v, time, coord, _pos);
      this.computeTargetPosition(v, time + 0.05, coord, _nextPos);

      // Gentle fly-in/out vertical lift offset based on arrival/departure progress
      const terrainY = coord.y ?? 0;
      const arrivalLift = (1 - v.presence) * (v.kind === 'caterpillar' || v.kind === 'beetle' ? 0.15 : 1.05);
      v.root.position.set(_pos.x, terrainY + _pos.y + arrivalLift, _pos.z);

      const scaleFactor = THREE.MathUtils.clamp(v.presence, 0.01, 1);
      v.root.scale.setScalar(scaleFactor);

      // Face tangent travel direction
      const dx = _nextPos.x - _pos.x;
      const dz = _nextPos.z - _pos.z;
      if (dx * dx + dz * dz > 1e-7) {
        v.root.rotation.y = Math.atan2(dx, dz);
      }

      // Per-species limb/body animation
      if (v.kind === 'butterfly' && v.winged) {
        const flap = reducedMotion
          ? 0.25
          : 0.15 + Math.sin(time * 9.5 + v.phase) * 0.78;
        v.winged.wingL.rotation.z = flap;
        v.winged.wingR.rotation.z = -flap;
      } else if (v.kind === 'bee' && v.winged) {
        const buzz = reducedMotion ? 0.35 : 0.25 + Math.sin(time * 34 + v.phase) * 0.65;
        v.winged.wingL.rotation.z = buzz;
        v.winged.wingR.rotation.z = -buzz;
      } else if (v.kind === 'gnat' && v.winged) {
        const buzz = reducedMotion ? 0.3 : 0.2 + Math.sin(time * 40 + v.phase) * 0.7;
        v.winged.wingL.rotation.z = buzz;
        v.winged.wingR.rotation.z = -buzz;
      } else if (v.kind === 'bird' && v.bird) {
        const cycle = ((time * 0.1 + v.phase * 0.17) % 1 + 1) % 1;
        const perched = !reducedMotion && cycle > 0.66 && cycle < 0.9;

        if (perched) {
          // Fold wings calmly & gentle curious head tilt/peck
          v.bird.wingL.rotation.z = -0.38;
          v.bird.wingR.rotation.z = 0.38;
          v.bird.headGroup.rotation.x = Math.max(0, Math.sin(time * 5.2 + v.phase) * 0.42);
          v.bird.headGroup.rotation.y = Math.sin(time * 2.1 + v.phase) * 0.22;
        } else {
          const wingBeat = reducedMotion
            ? 0.18
            : Math.sin(time * 10.5 + v.phase) * 0.62;
          v.bird.wingL.rotation.z = wingBeat;
          v.bird.wingR.rotation.z = -wingBeat;
          v.bird.headGroup.rotation.x = 0;
          v.bird.headGroup.rotation.y = 0;
        }
      } else if (v.kind === 'caterpillar' && v.caterpillar && !reducedMotion) {
        const segs = v.caterpillar.segments;
        for (let s = 0; s < segs.length; s += 1) {
          segs[s].position.y = Math.max(0, Math.sin(time * 5.5 - s * 0.8 + v.phase) * 0.008);
          segs[s].position.x = Math.sin(time * 3.2 - s * 0.6 + v.phase) * 0.005;
        }
      }
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.visitors.clear();
  }
}
