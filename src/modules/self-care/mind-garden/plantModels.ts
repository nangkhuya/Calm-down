import * as THREE from 'three';
import type { GardenPlant } from './types.ts';
import { getFlowerWiltState } from './gardenEngine.ts';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const FLOWER_PALETTE_HUES = [0.95, 0.04, 0.11, 0.56, 0.78, 0.88]; // rose, coral, warm gold, sky-lotus, lavender, blossom

export class PlantMeshFactory {
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  // Reusable shared geometries
  private readonly geoSeed = this.trackGeo(new THREE.SphereGeometry(0.085, 10, 8));
  private readonly geoCrackClod = this.trackGeo(new THREE.DodecahedronGeometry(0.07, 0));
  private readonly geoStem = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.032, 1, 7));
  private readonly geoLeaf = this.trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  private readonly geoBud = this.trackGeo(new THREE.ConeGeometry(0.085, 0.18, 7));
  private readonly geoPetal = this.trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  private readonly geoCenter = this.trackGeo(new THREE.SphereGeometry(0.075, 10, 8));
  private readonly geoFruit = this.trackGeo(new THREE.DodecahedronGeometry(0.115, 1));
  private readonly geoWeedBlade = this.trackGeo(new THREE.ConeGeometry(0.035, 0.36, 5));
  private readonly geoWeedRunner = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.018, 0.45, 5));
  private readonly geoWeedFloret = this.trackGeo(new THREE.OctahedronGeometry(0.045, 0));
  private readonly geoHumusMound = this.trackGeo(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5));

  // Shared foliage & soil materials
  private readonly matSoilClod = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c4736, roughness: 0.94, metalness: 0.0 })
  );
  private readonly matHumus = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.96, metalness: 0.0 })
  );
  private readonly matStemFresh = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5f8254, roughness: 0.82, metalness: 0.0 })
  );
  private readonly matStemDroop = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7b8356, roughness: 0.86, metalness: 0.0 })
  );
  private readonly matStemDried = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8f7954, roughness: 0.9, metalness: 0.0 })
  );
  private readonly matLeafFresh = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f9960, roughness: 0.76, metalness: 0.0 })
  );
  private readonly matLeafDroop = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8d955b, roughness: 0.82, metalness: 0.0 })
  );
  private readonly matLeafDried = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa6895b, roughness: 0.89, metalness: 0.0 })
  );
  private readonly matGoldenSeed = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      emissive: 0x52370a,
      emissiveIntensity: 0.45,
      roughness: 0.34,
      metalness: 0.08,
    })
  );
  private readonly matCenter = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4c452,
      emissive: 0x452d05,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.05,
    })
  );
  private readonly matFruit = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd98a52,
      emissive: 0x381d0a,
      emissiveIntensity: 0.25,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  private readonly matWeedYoung = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x55633a, roughness: 0.85, metalness: 0.0 })
  );
  private readonly matWeedDense = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x485231, roughness: 0.88, metalness: 0.0 })
  );
  private readonly matWeedFloret = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x84626e, roughness: 0.65, metalness: 0.0 })
  );
  private readonly matWeedWithered = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa38e6c, roughness: 0.93, metalness: 0.0 })
  );

  private petalMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

  private getPetalMaterial(seedKey: string, wilt: 'fresh' | 'drooping' | 'dried' | 'humus'): THREE.MeshStandardMaterial {
    const cacheKey = `${seedKey}:${wilt}`;
    const cached = this.petalMaterialCache.get(cacheKey);
    if (cached) return cached;

    const hSeed = hashString(seedKey);
    const baseHue = FLOWER_PALETTE_HUES[Math.floor(hSeed * FLOWER_PALETTE_HUES.length)] ?? 0.95;
    const color = new THREE.Color();
    if (wilt === 'dried') {
      color.setHSL(baseHue, 0.28, 0.68);
    } else if (wilt === 'drooping') {
      color.setHSL(baseHue, 0.45, 0.72);
    } else {
      color.setHSL(baseHue, 0.62, 0.74);
    }

    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness: wilt === 'dried' ? 0.75 : 0.46,
        metalness: 0.02,
      })
    );
    this.petalMaterialCache.set(cacheKey, mat);
    return mat;
  }

  public buildPlantGroup(plant: GardenPlant): THREE.Group {
    const group = new THREE.Group();
    const seed = hashString(plant.name);
    group.rotation.y = seed * Math.PI * 2;
    group.userData.plantType = plant.type;
    group.userData.stage = plant.stage;

    if (plant.type === 'weed') {
      this.populateWeedGroup(group, plant, seed);
    } else {
      this.populateFlowerGroup(group, plant);
    }

    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    return group;
  }

  private addLeaf(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    rotY: number,
    tiltZ: number,
    scale: number,
    mat: THREE.Material
  ) {
    const leaf = new THREE.Mesh(this.geoLeaf, mat);
    leaf.scale.set(scale * 1.35, scale * 0.34, scale * 0.78);
    leaf.position.set(x, y, z);
    leaf.rotation.set(0, rotY, tiltZ);
    parent.add(leaf);
  }

  private populateFlowerGroup(group: THREE.Group, plant: GardenPlant) {
    const wilt = getFlowerWiltState(plant);
    const stemMat =
      wilt === 'dried'
        ? this.matStemDried
        : wilt === 'drooping'
          ? this.matStemDroop
          : this.matStemFresh;
    const leafMat =
      wilt === 'dried'
        ? this.matLeafDried
        : wilt === 'drooping'
          ? this.matLeafDroop
          : this.matLeafFresh;
    const petalMat = this.getPetalMaterial(plant.name, wilt);

    const leanAngle = wilt === 'dried' ? 0.28 : wilt === 'drooping' ? 0.14 : 0.02;
    const leafDroopTilt = wilt === 'dried' ? -0.45 : wilt === 'drooping' ? -0.22 : 0.28;

    if (plant.stage === 'humus' || wilt === 'humus') {
      const mound = new THREE.Mesh(this.geoHumusMound, this.matHumus);
      mound.scale.set(1.1, 0.42, 1.1);
      mound.position.y = 0;
      group.add(mound);

      this.addLeaf(group, -0.09, 0.04, 0.06, 0.5, -0.15, 0.55, this.matLeafDried);
      this.addLeaf(group, 0.08, 0.035, -0.05, 2.2, -0.12, 0.45, this.matLeafDried);
      return;
    }

    if (plant.stage === 'seed') {
      const seedMesh = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      seedMesh.scale.set(0.95, 0.72, 1.25);
      seedMesh.position.set(0, 0.045, 0);
      group.add(seedMesh);

      for (let i = 0; i < 4; i += 1) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        const clod = new THREE.Mesh(this.geoCrackClod, this.matSoilClod);
        clod.position.set(Math.cos(ang) * 0.14, 0.035, Math.sin(ang) * 0.14);
        clod.scale.setScalar(0.65 + (i % 2) * 0.25);
        group.add(clod);
      }
      return;
    }

    if (plant.stage === 'sprout') {
      const stem = new THREE.Mesh(this.geoStem, stemMat);
      stem.scale.set(0.85, 0.24, 0.85);
      stem.position.set(0, 0.12, 0);
      stem.rotation.z = leanAngle * 0.6;
      group.add(stem);

      this.addLeaf(group, 0.08, 0.22, 0, 0, leafDroopTilt, 0.65, leafMat);
      this.addLeaf(group, -0.08, 0.22, 0, Math.PI, leafDroopTilt, 0.65, leafMat);
      return;
    }

    const stalkPivot = new THREE.Group();
    stalkPivot.rotation.z = leanAngle;
    group.add(stalkPivot);

    const height =
      plant.stage === 'sapling'
        ? 0.44
        : plant.stage === 'mature'
          ? 0.62
          : plant.stage === 'seeds-fallen'
            ? 0.56
            : 0.68;

    const stem = new THREE.Mesh(this.geoStem, stemMat);
    stem.scale.set(1, height, 1);
    stem.position.set(0, height * 0.5, 0);
    stalkPivot.add(stem);

    // 4-6 lá dọc thân
    const leafPairs = plant.stage === 'sapling' ? 2 : 3;
    for (let i = 0; i < leafPairs; i += 1) {
      const ly = height * (0.28 + i * 0.22);
      const rot = i * 1.45;
      const sc = 0.85 - i * 0.1;
      this.addLeaf(
        stalkPivot,
        Math.cos(rot) * 0.1,
        ly,
        Math.sin(rot) * 0.1,
        -rot,
        leafDroopTilt,
        sc,
        leafMat
      );
      this.addLeaf(
        stalkPivot,
        -Math.cos(rot) * 0.1,
        ly + 0.02,
        -Math.sin(rot) * 0.1,
        -rot + Math.PI,
        leafDroopTilt,
        sc * 0.95,
        leafMat
      );
    }

    if (plant.stage === 'sapling') {
      const tinyBud = new THREE.Mesh(this.geoBud, leafMat);
      tinyBud.scale.setScalar(0.55);
      tinyBud.position.set(0, height + 0.04, 0);
      stalkPivot.add(tinyBud);
      return;
    }

    if (plant.stage === 'mature') {
      const bud = new THREE.Mesh(this.geoBud, petalMat);
      bud.scale.set(1.05, 1.15, 1.05);
      bud.position.set(0, height + 0.08, 0);
      stalkPivot.add(bud);

      for (let i = 0; i < 3; i += 1) {
        const ang = (i / 3) * Math.PI * 2;
        const sepal = new THREE.Mesh(this.geoPetal, leafMat);
        sepal.scale.set(0.45, 0.72, 0.25);
        sepal.position.set(Math.cos(ang) * 0.06, height + 0.04, Math.sin(ang) * 0.06);
        sepal.rotation.y = -ang;
        sepal.rotation.z = 0.35;
        stalkPivot.add(sepal);
      }
      return;
    }

    if (plant.stage === 'blooming') {
      const crown = new THREE.Group();
      crown.position.set(0, height + 0.04, 0);
      crown.rotation.x = 0.16;
      stalkPivot.add(crown);

      const center = new THREE.Mesh(this.geoCenter, this.matCenter);
      center.scale.set(1.05, 0.72, 1.05);
      crown.add(center);

      const petalCount = 8;
      for (let i = 0; i < petalCount; i += 1) {
        const ang = (i / petalCount) * Math.PI * 2;
        const petal = new THREE.Mesh(this.geoPetal, petalMat);
        const openScale = wilt === 'dried' ? 0.8 : 1.05;
        petal.scale.set(1.15 * openScale, 0.28, 0.62 * openScale);
        petal.position.set(Math.cos(ang) * 0.13, 0.02, Math.sin(ang) * 0.13);
        petal.rotation.y = -ang;
        petal.rotation.z = wilt === 'dried' ? -0.35 : 0.22;
        crown.add(petal);
      }
      return;
    }

    if (plant.stage === 'fruiting') {
      const crown = new THREE.Group();
      crown.position.set(0, height + 0.05, 0);
      stalkPivot.add(crown);

      const fruit = new THREE.Mesh(this.geoFruit, this.matFruit);
      fruit.scale.set(1, 1.15, 1);
      crown.add(fruit);

      for (let i = 0; i < 4; i += 1) {
        const ang = (i / 4) * Math.PI * 2;
        const petal = new THREE.Mesh(this.geoPetal, petalMat);
        petal.scale.set(0.8, 0.22, 0.45);
        petal.position.set(Math.cos(ang) * 0.11, -0.04, Math.sin(ang) * 0.11);
        petal.rotation.y = -ang;
        petal.rotation.z = -0.3;
        crown.add(petal);
      }
      return;
    }

    // seeds-fallen: thân hơi nghiêng thanh thản + hạt vàng rơi phát sáng bên gốc
    stalkPivot.rotation.z = 0.34;
    const pod = new THREE.Mesh(this.geoBud, this.matStemDried);
    pod.scale.set(0.75, 0.8, 0.75);
    pod.position.set(0, height + 0.04, 0);
    stalkPivot.add(pod);

    const fallenSeed1 = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
    fallenSeed1.scale.set(0.78, 0.62, 1.05);
    fallenSeed1.position.set(0.18, 0.038, 0.12);
    group.add(fallenSeed1);

    const fallenSeed2 = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
    fallenSeed2.scale.set(0.62, 0.5, 0.85);
    fallenSeed2.position.set(-0.14, 0.032, 0.17);
    fallenSeed2.rotation.y = 0.8;
    group.add(fallenSeed2);
  }

  private populateWeedGroup(group: THREE.Group, plant: GardenPlant, seed: number) {
    if (plant.stage === 'weed-withered') {
      for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2 + seed;
        const blade = new THREE.Mesh(this.geoWeedBlade, this.matWeedWithered);
        blade.scale.set(0.85, 0.65, 0.85);
        blade.position.set(Math.cos(ang) * 0.1, 0.05, Math.sin(ang) * 0.1);
        blade.rotation.y = -ang;
        blade.rotation.z = -1.15;
        group.add(blade);
      }
      const tinySeed = new THREE.Mesh(this.geoSeed, this.matSoilClod);
      tinySeed.scale.setScalar(0.5);
      tinySeed.position.set(0.12, 0.025, 0.08);
      group.add(tinySeed);
      return;
    }

    const bladeCount =
      plant.stage === 'weed-sprout'
        ? 3
        : plant.stage === 'weed-young'
          ? 6
          : plant.stage === 'weed-dense'
            ? 10
            : 12;

    const bladeMat =
      plant.stage === 'weed-sprout' || plant.stage === 'weed-young'
        ? this.matWeedYoung
        : this.matWeedDense;

    const heightBase =
      plant.stage === 'weed-sprout'
        ? 0.55
        : plant.stage === 'weed-young'
          ? 0.85
          : plant.stage === 'weed-dense'
            ? 1.15
            : 1.3;

    for (let i = 0; i < bladeCount; i += 1) {
      const ang = (i / bladeCount) * Math.PI * 2 + (i % 2) * 0.25;
      const radius = plant.stage === 'weed-sprout' ? 0.04 : 0.06 + (i % 3) * 0.045;
      const hScale = heightBase * (0.75 + ((i * 37) % 10) * 0.05);

      const blade = new THREE.Mesh(this.geoWeedBlade, bladeMat);
      blade.scale.set(1.0, hScale, 1.0);
      blade.position.set(Math.cos(ang) * radius, hScale * 0.15, Math.sin(ang) * radius);
      blade.rotation.y = -ang;
      blade.rotation.z = -0.28 - (i % 3) * 0.18;
      group.add(blade);
    }

    if (plant.stage === 'weed-dense' || plant.stage === 'weed-spreading') {
      for (let i = 0; i < 3; i += 1) {
        const ang = (i / 3) * Math.PI * 2 + 0.5;
        const floret = new THREE.Mesh(this.geoWeedFloret, this.matWeedFloret);
        floret.position.set(
          Math.cos(ang) * 0.12,
          0.34 + (i % 2) * 0.08,
          Math.sin(ang) * 0.12
        );
        group.add(floret);
      }
    }

    if (plant.stage === 'weed-spreading') {
      // Các nhánh cỏ bò lan về phía xung quanh
      for (let i = 0; i < 3; i += 1) {
        const ang = (i / 3) * Math.PI * 2 + seed * 3.1;
        const runner = new THREE.Mesh(this.geoWeedRunner, this.matWeedDense);
        runner.rotation.z = Math.PI / 2;
        runner.rotation.y = -ang;
        runner.position.set(Math.cos(ang) * 0.26, 0.025, Math.sin(ang) * 0.26);
        group.add(runner);
      }
    }
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.petalMaterialCache.clear();
  }
}
