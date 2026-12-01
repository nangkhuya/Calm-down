import * as THREE from 'three';
import type { DharmaLandscapeCategory, GardenPlant } from './types.ts';
import { getFlowerWiltState, getPlantLandscapeCategory } from './gardenEngine.ts';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const FLOWER_PALETTE_HUES = [0.95, 0.04, 0.11, 0.56, 0.78, 0.88]; // rose, coral, warm gold, sky-lotus, lavender, blossom

const _upAxis = new THREE.Vector3(0, 1, 0);
const _frontAxis = new THREE.Vector3(0, 0, 1);
const _surfaceNormal = new THREE.Vector3();

function createSunRayGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.044, -0.012);
  shape.quadraticCurveTo(-0.022, 0.048, -0.004, 0.098);
  shape.quadraticCurveTo(0, 0.106, 0.004, 0.098);
  shape.quadraticCurveTo(0.022, 0.048, 0.044, -0.012);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.01);
  return geo;
}

function createSmileMouthGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.036, 0.004);
  shape.quadraticCurveTo(0, 0.008, 0.036, 0.004);
  shape.quadraticCurveTo(0.034, -0.034, 0, -0.034);
  shape.quadraticCurveTo(-0.034, -0.034, -0.036, 0.004);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.005);
  return geo;
}

function createFourPointStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const outer = 0.038;
  const inner = 0.011;
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? outer : inner;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.005);
  return geo;
}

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

  // Shared primitive geometries
  private readonly geoSeed = this.trackGeo(new THREE.SphereGeometry(0.085, 10, 8));
  private readonly geoCrackClod = this.trackGeo(new THREE.DodecahedronGeometry(0.07, 0));
  private readonly geoStem = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.032, 1, 7));
  private readonly geoTrunk = this.trackGeo(new THREE.CylinderGeometry(0.046, 0.086, 1, 8));
  private readonly geoLeaf = this.trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  private readonly geoBud = this.trackGeo(new THREE.ConeGeometry(0.085, 0.18, 7));
  private readonly geoPetal = this.trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  private readonly geoCenter = this.trackGeo(new THREE.SphereGeometry(0.075, 10, 8));
  private readonly geoFruit = this.trackGeo(new THREE.DodecahedronGeometry(0.115, 1));

  // Mountain / Boulder / Tree / Water / Celestial shared geometries
  private readonly geoDome = this.trackGeo(
    new THREE.SphereGeometry(0.38, 16, 11, 0, Math.PI * 2, 0, Math.PI * 0.56)
  );
  private readonly geoBoulder = this.trackGeo(new THREE.DodecahedronGeometry(0.145, 1));
  private readonly geoPineTier = this.trackGeo(new THREE.ConeGeometry(0.35, 0.42, 12));
  private readonly geoCanopyDome = this.trackGeo(new THREE.SphereGeometry(0.29, 13, 10));
  private readonly geoWaterPool = this.trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 0.048, 22));
  private readonly geoWaterDrop = this.trackGeo(new THREE.SphereGeometry(0.085, 10, 8));
  private readonly geoCascade = this.trackGeo(
    new THREE.CylinderGeometry(0.1, 0.14, 0.34, 12, 1, false, 0, Math.PI)
  );
  private readonly geoPlinth = this.trackGeo(new THREE.CylinderGeometry(0.19, 0.25, 0.1, 14));
  private readonly geoHalo = this.trackGeo(new THREE.TorusGeometry(0.245, 0.012, 8, 28));
  private readonly geoCelestialOrb = this.trackGeo(new THREE.SphereGeometry(0.185, 28, 22));
  private readonly geoSunRay = this.trackGeo(createSunRayGeometry());
  private readonly geoMoonCrater = this.trackGeo(new THREE.CylinderGeometry(1, 0.9, 0.2, 20));
  private readonly geoCelestialEye = this.trackGeo(new THREE.SphereGeometry(0.017, 10, 8));
  private readonly geoCelestialCheek = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16));
  private readonly geoCelestialSmile = this.trackGeo(createSmileMouthGeometry());
  private readonly geoCelestialTongue = this.trackGeo(new THREE.SphereGeometry(0.014, 10, 8));
  private readonly geoStar4 = this.trackGeo(createFourPointStarGeometry());
  private readonly geoCloudPuff = this.trackGeo(new THREE.SphereGeometry(0.115, 12, 10));

  // Weed shared geometries
  private readonly geoWeedBlade = this.trackGeo(new THREE.ConeGeometry(0.035, 0.36, 5));
  private readonly geoWeedRunner = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.018, 0.45, 5));
  private readonly geoWeedFloret = this.trackGeo(new THREE.OctahedronGeometry(0.045, 0));
  private readonly geoHumusMound = this.trackGeo(
    new THREE.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)
  );

  // Shared materials
  private readonly matSoilClod = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c4736, roughness: 0.94, metalness: 0.0 })
  );
  private readonly matHumus = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.96, metalness: 0.0 })
  );
  private readonly matDryBed = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b5642, roughness: 0.95, metalness: 0.0 })
  );
  private readonly matTrunk = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x734a2e, roughness: 0.9, metalness: 0.0 })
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
    new THREE.MeshStandardMaterial({ color: 0x6f9e53, roughness: 0.74, metalness: 0.0 })
  );
  private readonly matLeafDeep = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4f7d41, roughness: 0.76, metalness: 0.0 })
  );
  private readonly matLeafDroop = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x959956, roughness: 0.83, metalness: 0.0 })
  );
  private readonly matLeafDried = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa6895b, roughness: 0.9, metalness: 0.0 })
  );
  private readonly matMountainBase = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x76a248, roughness: 0.85, metalness: 0.0 })
  );
  private readonly matMountainDroop = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8f9458, roughness: 0.88, metalness: 0.0 })
  );
  private readonly matMountainDried = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8e7c63, roughness: 0.92, metalness: 0.0 })
  );
  private readonly matSnowCap = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.6, metalness: 0.02 })
  );
  private readonly matSnowDroop = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8d2c3, roughness: 0.72, metalness: 0.01 })
  );
  private readonly matStoneLight = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.78, metalness: 0.02 })
  );
  private readonly matStoneGrey = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x959084, roughness: 0.86, metalness: 0.02 })
  );
  private readonly matWaterFresh = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x66c9cf,
      emissive: 0x184b52,
      emissiveIntensity: 0.22,
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.92,
    })
  );
  private readonly matWaterDroop = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x79a4a8,
      emissive: 0x122b2e,
      emissiveIntensity: 0.06,
      roughness: 0.34,
      metalness: 0.02,
      transparent: true,
      opacity: 0.58,
    })
  );
  private readonly matWaterFoam = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef9fa,
      roughness: 0.35,
      metalness: 0.02,
      transparent: true,
      opacity: 0.86,
    })
  );

  // Celestial fresh / drooping / dried materials (matched to golden Sun & icy-blue cratered Moon)
  private readonly matSunFresh = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe259,
      emissive: 0xeb9e1a,
      emissiveIntensity: 0.34,
      roughness: 0.36,
      metalness: 0.04,
    })
  );
  private readonly matSunRayFresh = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff8f1c,
      emissive: 0xd95f08,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.06,
    })
  );
  private readonly matSunDroop = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3bd64,
      emissive: 0x946822,
      emissiveIntensity: 0.16,
      roughness: 0.5,
      metalness: 0.03,
    })
  );
  private readonly matSunRayDroop = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd67c33,
      emissive: 0x7d3f12,
      emissiveIntensity: 0.1,
      roughness: 0.56,
      metalness: 0.03,
    })
  );
  private readonly matSunDried = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa69473,
      emissive: 0x3b3120,
      emissiveIntensity: 0.04,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  private readonly matMoonFresh = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9eeff,
      emissive: 0x78aee0,
      emissiveIntensity: 0.28,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  private readonly matMoonCraterFresh = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x97bce2,
      emissive: 0x4b74a3,
      emissiveIntensity: 0.14,
      roughness: 0.6,
      metalness: 0.02,
    })
  );
  private readonly matMoonDroop = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbacadc,
      emissive: 0x526b87,
      emissiveIntensity: 0.14,
      roughness: 0.54,
      metalness: 0.02,
    })
  );
  private readonly matMoonCraterDroop = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x869db8,
      emissive: 0x384b63,
      emissiveIntensity: 0.08,
      roughness: 0.66,
      metalness: 0.01,
    })
  );
  private readonly matMoonDried = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x90969e,
      emissive: 0x292f38,
      emissiveIntensity: 0.03,
      roughness: 0.78,
      metalness: 0.01,
    })
  );
  private readonly matSunFaceInk = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x381912, roughness: 0.28, metalness: 0.05 })
  );
  private readonly matSunCheek = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6a13b,
      emissive: 0xd47617,
      emissiveIntensity: 0.18,
      roughness: 0.56,
      metalness: 0.0,
    })
  );
  private readonly matSunTongue = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9643a, roughness: 0.45, metalness: 0.0 })
  );
  private readonly matMoonFaceInk = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x222a54, roughness: 0.28, metalness: 0.05 })
  );
  private readonly matMoonCheek = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3bedb,
      emissive: 0xb080a8,
      emissiveIntensity: 0.12,
      roughness: 0.62,
      metalness: 0.0,
    })
  );
  private readonly matMoonTongue = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b84ba, roughness: 0.45, metalness: 0.0 })
  );
  private readonly matMoonStar = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c8ae6,
      emissive: 0x4c58b8,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.08,
    })
  );
  private readonly matCloudFresh = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    })
  );
  private readonly matCloudDroop = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9ccc5,
      roughness: 0.88,
      metalness: 0.0,
      transparent: true,
      opacity: 0.9,
    })
  );
  private readonly matCloudDried = this.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f928c,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.94,
    })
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
      color: 0xe68c45,
      emissive: 0x381d0a,
      emissiveIntensity: 0.25,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  private readonly matLotusWhite = this.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfaf4eb, roughness: 0.44, metalness: 0.02 })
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

  private getPetalMaterial(
    seedKey: string,
    wilt: 'fresh' | 'drooping' | 'dried' | 'humus'
  ): THREE.MeshStandardMaterial {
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
      color.setHSL(baseHue, 0.64, 0.75);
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
      const category: DharmaLandscapeCategory = getPlantLandscapeCategory(plant);
      group.userData.landscapeCategory = category;

      if (plant.stage === 'humus' || getFlowerWiltState(plant) === 'humus') {
        this.populateHumus(group);
      } else {
        switch (category) {
          case 'mountain':
            this.populateMountainGroup(group, plant);
            break;
          case 'celestial':
            this.populateCelestialGroup(group, plant, seed);
            break;
          case 'water':
            this.populateWaterGroup(group, plant);
            break;
          case 'tree':
            this.populateTreeGroup(group, plant, seed);
            break;
          case 'flower':
          default:
            this.populateFlowerGroup(group, plant);
            break;
        }
      }
    }

    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = !obj.userData.skipShadow;
        obj.receiveShadow = !obj.userData.skipReceiveShadow;
      }
    });

    return group;
  }

  private populateHumus(group: THREE.Group) {
    const mound = new THREE.Mesh(this.geoHumusMound, this.matHumus);
    mound.scale.set(1.1, 0.42, 1.1);
    mound.position.y = 0;
    group.add(mound);

    this.addLeaf(group, -0.09, 0.04, 0.06, 0.5, -0.15, 0.55, this.matLeafDried);
    this.addLeaf(group, 0.08, 0.035, -0.05, 2.2, -0.12, 0.45, this.matLeafDried);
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

  // 1. NÚI ĐỒI (Kham nhẫn, Tinh tấn) — phát triển thành dãy đỉnh tuyết & xói mòn/tan tuyết khi thiếu chăm sóc
  private populateMountainGroup(group: THREE.Group, plant: GardenPlant) {
    const wilt = getFlowerWiltState(plant);
    const hillMat =
      wilt === 'dried'
        ? this.matMountainDried
        : wilt === 'drooping'
          ? this.matMountainDroop
          : this.matMountainBase;
    const cypressMat =
      wilt === 'dried'
        ? this.matStemDried
        : wilt === 'drooping'
          ? this.matLeafDroop
          : this.matLeafDeep;
    const cypressAccentMat =
      wilt === 'dried'
        ? this.matLeafDried
        : wilt === 'drooping'
          ? this.matLeafDroop
          : this.matLeafFresh;
    const heightMod = wilt === 'dried' ? 0.72 : wilt === 'drooping' ? 0.88 : 1.0;

    if (plant.stage === 'seed') {
      const stone = new THREE.Mesh(
        this.geoBoulder,
        wilt === 'dried' ? this.matStoneGrey : this.matStoneLight
      );
      stone.scale.set(1.15, 0.82 * heightMod, 1.05);
      stone.position.set(0, 0.08, 0);
      group.add(stone);

      const pebble = new THREE.Mesh(this.geoBoulder, this.matStoneGrey);
      pebble.scale.set(0.62, 0.5, 0.58);
      pebble.position.set(0.18, 0.045, 0.11);
      group.add(pebble);
      return;
    }

    if (plant.stage === 'sprout') {
      const hill = new THREE.Mesh(this.geoDome, hillMat);
      hill.scale.set(1.0, 0.68 * heightMod, 0.94);
      hill.position.y = 0;
      group.add(hill);

      const rock = new THREE.Mesh(this.geoBoulder, this.matStoneGrey);
      rock.scale.set(0.78, 0.65, 0.75);
      rock.position.set(-0.18, 0.06, 0.14);
      group.add(rock);
      return;
    }

    if (plant.stage === 'sapling') {
      const base = new THREE.Mesh(this.geoDome, hillMat);
      base.scale.set(1.18, 0.95 * heightMod, 1.12);
      group.add(base);

      const shoulder = new THREE.Mesh(this.geoDome, hillMat);
      shoulder.scale.set(0.75, 0.66 * heightMod, 0.75);
      shoulder.position.set(0.22, 0, 0.1);
      group.add(shoulder);

      const stone = new THREE.Mesh(this.geoBoulder, this.matStoneLight);
      stone.scale.set(0.72, 0.6, 0.7);
      stone.position.set(-0.24, 0.07, 0.16);
      group.add(stone);
      return;
    }

    // mature, blooming, fruiting, seeds-fallen
    const mainHill = new THREE.Mesh(this.geoDome, hillMat);
    mainHill.scale.set(1.26, 1.32 * heightMod, 1.18);
    group.add(mainHill);

    if (wilt !== 'dried') {
      const snowCap = new THREE.Mesh(
        this.geoDome,
        wilt === 'drooping' ? this.matSnowDroop : this.matSnowCap
      );
      const capYMod = wilt === 'drooping' ? 0.66 : 1.0;
      snowCap.scale.set(0.78, 0.94 * capYMod, 0.75);
      snowCap.position.set(0, 0.34 * heightMod, 0);
      group.add(snowCap);
    } else {
      // Exposed weathered summit crag when eroded/dry
      const crag = new THREE.Mesh(this.geoBoulder, this.matStoneGrey);
      crag.scale.set(1.05, 0.72, 0.95);
      crag.position.set(0, 0.34, 0);
      group.add(crag);
    }

    if (plant.stage === 'mature') {
      const cypress = new THREE.Mesh(this.geoPineTier, cypressMat);
      cypress.scale.set(0.32, wilt === 'dried' ? 0.5 : 0.76, 0.32);
      cypress.position.set(0.31, 0.2, 0.16);
      if (wilt !== 'fresh') cypress.rotation.z = 0.08;
      group.add(cypress);
      return;
    }

    // Twin side peaks matching sculpted mountain cluster in reference image
    const peakLeft = new THREE.Mesh(this.geoDome, hillMat);
    peakLeft.scale.set(0.78, 0.92 * heightMod, 0.74);
    peakLeft.position.set(-0.26, 0, 0.13);
    group.add(peakLeft);

    if (wilt !== 'dried') {
      const capLeft = new THREE.Mesh(
        this.geoDome,
        wilt === 'drooping' ? this.matSnowDroop : this.matSnowCap
      );
      const capYMod = wilt === 'drooping' ? 0.62 : 1.0;
      capLeft.scale.set(0.48, 0.65 * capYMod, 0.46);
      capLeft.position.set(-0.26, 0.22 * heightMod, 0.13);
      group.add(capLeft);
    }

    const peakRight = new THREE.Mesh(this.geoDome, hillMat);
    peakRight.scale.set(0.72, 0.78 * heightMod, 0.68);
    peakRight.position.set(0.28, 0, -0.1);
    group.add(peakRight);

    // Flank cypresses
    const cyp1 = new THREE.Mesh(this.geoPineTier, cypressMat);
    cyp1.scale.set(0.28, wilt === 'dried' ? 0.44 : 0.7, 0.28);
    cyp1.position.set(0.32, 0.17, 0.2);
    if (wilt !== 'fresh') cyp1.rotation.z = wilt === 'dried' ? 0.16 : 0.07;
    group.add(cyp1);

    const cyp2 = new THREE.Mesh(this.geoPineTier, cypressAccentMat);
    cyp2.scale.set(0.24, wilt === 'dried' ? 0.38 : 0.6, 0.24);
    cyp2.position.set(-0.33, 0.15, -0.16);
    if (wilt !== 'fresh') cyp2.rotation.z = wilt === 'dried' ? -0.14 : -0.06;
    group.add(cyp2);

    if (plant.stage === 'fruiting' && wilt !== 'dried') {
      const summitGem = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      summitGem.scale.setScalar(0.92);
      summitGem.position.set(0, 0.72 * heightMod, 0);
      group.add(summitGem);
    }

    if (plant.stage === 'seeds-fallen') {
      const s1 = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      s1.scale.set(0.78, 0.58, 0.96);
      s1.position.set(0.26, 0.04, 0.28);
      group.add(s1);
    }
  }

  // 2. MẶT TRĂNG / MẶT TRỜI (Chánh kiến, Chánh tư duy, Trí tuệ, Trạch pháp)
  // Mặt trời vàng ấm với vành tia cam nhọn đều; Mặt trăng xanh băng dịu với miệng hố trũng & sao nhỏ
  private populateCelestialGroup(group: THREE.Group, plant: GardenPlant, seed: number) {
    const wilt = getFlowerWiltState(plant);
    const isMoon =
      plant.name.toLowerCase().includes('tư duy') ||
      plant.name.toLowerCase().includes('trạch pháp') ||
      (seed > 0.5 && !plant.name.toLowerCase().includes('kiến'));

    const orbMat = isMoon
      ? wilt === 'dried'
        ? this.matMoonDried
        : wilt === 'drooping'
          ? this.matMoonDroop
          : this.matMoonFresh
      : wilt === 'dried'
        ? this.matSunDried
        : wilt === 'drooping'
          ? this.matSunDroop
          : this.matSunFresh;

    const rayMat =
      wilt === 'dried'
        ? this.matSunDried
        : wilt === 'drooping'
          ? this.matSunRayDroop
          : this.matSunRayFresh;

    const craterMat =
      wilt === 'dried'
        ? this.matStoneGrey
        : wilt === 'drooping'
          ? this.matMoonCraterDroop
          : this.matMoonCraterFresh;

    const cloudMat =
      wilt === 'dried'
        ? this.matCloudDried
        : wilt === 'drooping'
          ? this.matCloudDroop
          : this.matCloudFresh;

    // Stone lotus anchor on ground
    const plinth = new THREE.Mesh(
      this.geoPlinth,
      wilt === 'dried' ? this.matStoneGrey : this.matStoneLight
    );
    plinth.scale.set(0.88, 0.75, 0.88);
    plinth.position.y = 0.038;
    group.add(plinth);

    const lotusMat = wilt === 'dried' ? this.matLeafDried : this.matLotusWhite;
    const petalTilt = wilt === 'dried' ? -0.25 : wilt === 'drooping' ? 0.08 : 0.35;
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(this.geoPetal, lotusMat);
      petal.scale.set(0.75, 0.2, 0.45);
      petal.position.set(Math.cos(ang) * 0.14, 0.095, Math.sin(ang) * 0.14);
      petal.rotation.y = -ang;
      petal.rotation.z = petalTilt;
      group.add(petal);
    }

    const stageHeightMap: Record<string, number> = {
      seed: 0.72,
      sprout: 0.79,
      sapling: 0.86,
      mature: 0.93,
      blooming: 0.99,
      fruiting: 1.05,
      'seeds-fallen': 0.9,
    };
    const stageScaleMap: Record<string, number> = {
      seed: 0.78,
      sprout: 0.88,
      sapling: 0.96,
      mature: 1.05,
      blooming: 1.16,
      fruiting: 1.24,
      'seeds-fallen': 0.98,
    };

    const baseHeight = stageHeightMap[plant.stage] ?? 0.9;
    const orbHeight =
      wilt === 'dried' ? baseHeight * 0.8 : wilt === 'drooping' ? baseHeight * 0.92 : baseHeight;
    const baseScale = stageScaleMap[plant.stage] ?? 1.0;
    const orbScale =
      wilt === 'dried' ? baseScale * 0.82 : wilt === 'drooping' ? baseScale * 0.92 : baseScale;

    // Celestial rig faces default 3/4 isometric camera (+X, +Z at 45deg) cleanly
    const celestialRig = new THREE.Group();
    celestialRig.position.set(0, orbHeight, 0);
    celestialRig.rotation.y = Math.PI * 0.25 - group.rotation.y;
    celestialRig.rotation.x = -0.24;
    celestialRig.scale.setScalar(orbScale);
    group.add(celestialRig);

    const orbRadius = 0.185;
    const orb = new THREE.Mesh(this.geoCelestialOrb, orbMat);
    orb.userData.skipReceiveShadow = true;
    celestialRig.add(orb);

    // Helper: orient surface decal on sphere at azimuth/elevation
    const placeOnOrb = (
      mesh: THREE.Object3D,
      az: number,
      el: number,
      radialFactor: number,
      alignAxis: 'y' | 'z'
    ) => {
      _surfaceNormal.set(
        Math.cos(el) * Math.sin(az),
        Math.sin(el),
        Math.cos(el) * Math.cos(az)
      );
      mesh.position.copy(_surfaceNormal).multiplyScalar(orbRadius * radialFactor);
      mesh.quaternion.setFromUnitVectors(alignAxis === 'y' ? _upAxis : _frontAxis, _surfaceNormal);
    };

    // Sculpted gentle expression (hidden only when completely dried/tucked away)
    if (wilt !== 'dried') {
      const inkMat = isMoon ? this.matMoonFaceInk : this.matSunFaceInk;
      const cheekMat = isMoon ? this.matMoonCheek : this.matSunCheek;
      const tongueMat = isMoon ? this.matMoonTongue : this.matSunTongue;

      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(this.geoCelestialEye, inkMat);
        eye.userData.skipShadow = true;
        eye.userData.skipReceiveShadow = true;
        placeOnOrb(eye, side * 0.35, 0.1, 0.985, 'z');
        if (wilt === 'drooping') {
          eye.scale.set(1.05, 0.38, 0.72);
        } else {
          eye.scale.set(0.95, 1.05, 0.72);
        }
        celestialRig.add(eye);

        const cheek = new THREE.Mesh(this.geoCelestialCheek, cheekMat);
        cheek.userData.skipShadow = true;
        cheek.userData.skipReceiveShadow = true;
        placeOnOrb(cheek, side * 0.56, -0.13, 0.992, 'y');
        cheek.scale.set(1.1, 1, 0.85);
        celestialRig.add(cheek);
      });

      const mouth = new THREE.Mesh(this.geoCelestialSmile, inkMat);
      mouth.userData.skipShadow = true;
      mouth.userData.skipReceiveShadow = true;
      placeOnOrb(mouth, 0, -0.2, 0.995, 'z');
      mouth.scale.setScalar(wilt === 'drooping' ? 0.78 : 1.0);
      celestialRig.add(mouth);

      if (wilt === 'fresh') {
        const tongue = new THREE.Mesh(this.geoCelestialTongue, tongueMat);
        tongue.userData.skipShadow = true;
        tongue.userData.skipReceiveShadow = true;
        placeOnOrb(tongue, 0, -0.29, 1.004, 'z');
        tongue.scale.set(1.15, 0.65, 0.48);
        celestialRig.add(tongue);
      }
    }

    if (isMoon) {
      // Sculpted circular lunar craters matching reference moon
      const craterSpecs: Array<[number, number, number]> = [
        [-0.86, 0.36, 0.036],
        [-0.64, 0.68, 0.021],
        [-0.06, 0.82, 0.025],
        [0.44, 0.62, 0.028],
        [0.72, -0.42, 0.044],
        [-0.78, -0.44, 0.032],
        [-0.48, -0.68, 0.018],
        [0.25, 0.98, 0.022],
        [2.25, 0.24, 0.034],
        [-2.35, -0.18, 0.03],
      ];
      craterSpecs.forEach(([az, el, rad]) => {
        const crater = new THREE.Mesh(this.geoMoonCrater, craterMat);
        crater.userData.skipShadow = true;
        crater.userData.skipReceiveShadow = true;
        placeOnOrb(crater, az, el, 0.99, 'y');
        crater.scale.set(rad, 0.035, rad);
        celestialRig.add(crater);
      });

      // Subtle cool lunar halo & 4-point star sparkles on blooming / fruiting
      if (wilt !== 'dried' && (plant.stage === 'mature' || plant.stage === 'blooming' || plant.stage === 'fruiting')) {
        const starPositions: Array<[number, number, number, number]> =
          plant.stage === 'fruiting'
            ? [
                [-0.25, 0.16, 0.03, 1.05],
                [0.24, 0.18, -0.02, 0.85],
                [-0.23, -0.14, 0.04, 0.9],
                [0.25, -0.12, 0.03, 0.78],
              ]
            : plant.stage === 'blooming'
              ? [
                  [-0.24, -0.1, 0.04, 0.92],
                  [0.24, 0.16, -0.02, 0.82],
                ]
              : [[-0.23, -0.08, 0.03, 0.76]];

        starPositions.forEach(([sx, sy, sz, sc]) => {
          const star = new THREE.Mesh(this.geoStar4, this.matMoonStar);
          star.userData.skipShadow = true;
          star.position.set(sx, sy, sz);
          star.scale.setScalar(sc);
          celestialRig.add(star);
        });
      }

      if (plant.stage === 'fruiting' && wilt === 'fresh') {
        const lunarRing = new THREE.Mesh(this.geoHalo, this.matMoonFresh);
        lunarRing.scale.setScalar(1.16);
        lunarRing.rotation.x = Math.PI * 0.42;
        lunarRing.rotation.y = 0.25;
        celestialRig.add(lunarRing);
      }
    } else {
      // Sun: crisp 14-point orange sunburst corona hugging sphere equator
      const rayCount = 14;
      const rayLengthScale =
        plant.stage === 'fruiting'
          ? 1.15
          : plant.stage === 'blooming'
            ? 1.05
            : plant.stage === 'mature'
              ? 0.94
              : plant.stage === 'sapling'
                ? 0.84
                : plant.stage === 'sprout'
                  ? 0.74
                  : 0.62;
      const rayBaseRadius = orbRadius * 0.9;

      for (let i = 0; i < rayCount; i += 1) {
        const ang = (i / rayCount) * Math.PI * 2;
        const ray = new THREE.Mesh(this.geoSunRay, rayMat);
        ray.userData.skipReceiveShadow = true;
        ray.position.set(Math.cos(ang) * rayBaseRadius, Math.sin(ang) * rayBaseRadius, -0.008);
        ray.rotation.z = ang - Math.PI / 2;
        ray.scale.set(
          1.0,
          rayLengthScale * (wilt === 'drooping' ? 0.78 : wilt === 'dried' ? 0.65 : 1.0),
          1.0
        );
        celestialRig.add(ray);
      }

      if (plant.stage === 'fruiting' && wilt === 'fresh') {
        for (let i = 0; i < 4; i += 1) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
          const mote = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
          mote.scale.setScalar(0.36);
          mote.position.set(Math.cos(ang) * 0.31, Math.sin(ang) * 0.29, 0.04);
          celestialRig.add(mote);
        }
      }
    }

    // Soft clouds cradle bottom/sides so Sun/Moon silhouette and expression remain visible from sprout upward
    const addCloud = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const puff = new THREE.Mesh(this.geoCloudPuff, cloudMat);
      puff.position.set(x, y, z);
      puff.scale.set(sx, sy, sz);
      celestialRig.add(puff);
    };

    if (wilt === 'dried') {
      addCloud(0.11, -0.03, 0.14, 1.08, 0.74, 0.96);
      addCloud(-0.12, 0.01, 0.12, 1.0, 0.72, 0.92);
      addCloud(0.0, -0.07, 0.16, 1.14, 0.7, 0.94);
    } else if (plant.stage === 'seed') {
      // Mới gieo: mây êm nâng phía dưới và hai bên, vẫn hé lộ phần vầng sáng & tia/hố trăng
      addCloud(0.13, -0.1, 0.13, 1.05, 0.68, 0.92);
      addCloud(-0.13, -0.09, 0.12, 1.0, 0.65, 0.88);
      addCloud(0.0, -0.13, 0.15, 1.12, 0.62, 0.86);
    } else if (plant.stage === 'sprout') {
      addCloud(0.14, -0.11, 0.12, 0.95, 0.62, 0.82);
      addCloud(-0.14, -0.1, 0.11, 0.9, 0.6, 0.8);
    } else if (plant.stage === 'sapling') {
      addCloud(-0.16, -0.13, 0.1, 0.82, 0.54, 0.74);
      addCloud(0.17, -0.14, 0.08, 0.74, 0.5, 0.7);
    } else if (plant.stage === 'mature') {
      addCloud(-0.18, -0.15, 0.09, 0.72, 0.48, 0.66);
      if (wilt === 'drooping') {
        addCloud(0.16, -0.09, 0.12, 0.84, 0.56, 0.76);
      }
    } else if (wilt === 'drooping' && plant.stage !== 'seeds-fallen') {
      addCloud(0.15, -0.09, 0.12, 0.85, 0.58, 0.78);
      addCloud(-0.15, -0.11, 0.1, 0.78, 0.54, 0.74);
    }

    if (plant.stage === 'seeds-fallen') {
      const s1 = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      s1.scale.setScalar(0.75);
      s1.position.set(0.22, 0.04, 0.16);
      group.add(s1);
    }
  }

  // 3. SUỐI, THÁC (4 Vô lượng tâm: Từ, Bi, Hỷ, Xả) — nước dâng đầy khi tươi, vơi cạn dần khi thiếu chăm sóc
  private populateWaterGroup(group: THREE.Group, plant: GardenPlant) {
    const wilt = getFlowerWiltState(plant);
    const waterMat = wilt === 'drooping' ? this.matWaterDroop : this.matWaterFresh;

    if (plant.stage === 'seed') {
      const ring = new THREE.Mesh(this.geoPlinth, this.matStoneLight);
      ring.scale.set(0.85, 0.45, 0.85);
      ring.position.y = 0.02;
      group.add(ring);

      if (wilt !== 'dried') {
        const drop = new THREE.Mesh(this.geoWaterDrop, waterMat);
        drop.scale.set(0.95, wilt === 'drooping' ? 0.75 : 1.2, 0.95);
        drop.position.set(0, 0.1, 0);
        group.add(drop);
      } else {
        const dryPebble = new THREE.Mesh(this.geoBoulder, this.matDryBed);
        dryPebble.scale.set(0.6, 0.32, 0.6);
        dryPebble.position.set(0, 0.06, 0);
        group.add(dryPebble);
      }
      return;
    }

    const basePoolScale =
      plant.stage === 'sprout' ? 0.75 : plant.stage === 'sapling' ? 0.92 : 1.08;
    const poolScale =
      wilt === 'dried' ? basePoolScale * 0.88 : wilt === 'drooping' ? basePoolScale * 0.82 : basePoolScale;

    if (wilt === 'dried') {
      // Dry cracked earth riverbed when neglected
      const dryBasin = new THREE.Mesh(this.geoWaterPool, this.matDryBed);
      dryBasin.scale.set(poolScale, 0.65, poolScale);
      dryBasin.position.y = 0.016;
      group.add(dryBasin);

      const clod1 = new THREE.Mesh(this.geoCrackClod, this.matHumus);
      clod1.scale.set(1.1, 0.35, 0.9);
      clod1.position.set(-0.08, 0.035, 0.06);
      group.add(clod1);
    } else {
      const pool = new THREE.Mesh(this.geoWaterPool, waterMat);
      pool.scale.set(poolScale, wilt === 'drooping' ? 0.68 : 1, poolScale);
      pool.position.y = 0.024;
      group.add(pool);
    }

    // Smooth river pebbles around basin
    const stoneCount = plant.stage === 'sprout' ? 5 : 8;
    for (let i = 0; i < stoneCount; i += 1) {
      const ang = (i / stoneCount) * Math.PI * 2;
      const rad = 0.38 * basePoolScale;
      const pebble = new THREE.Mesh(
        this.geoBoulder,
        i % 2 === 0 && wilt !== 'dried' ? this.matStoneLight : this.matStoneGrey
      );
      pebble.scale.set(0.58 + (i % 3) * 0.14, 0.38, 0.52);
      pebble.position.set(Math.cos(ang) * rad, 0.045, Math.sin(ang) * rad);
      pebble.rotation.y = ang;
      group.add(pebble);
    }

    if (plant.stage === 'sprout') return;

    // Stepped rock waterfall ledge on back edge
    const ledge1 = new THREE.Mesh(this.geoBoulder, this.matStoneGrey);
    ledge1.scale.set(1.38, 1.25, 1.0);
    ledge1.position.set(-0.1, 0.17, -0.24);
    group.add(ledge1);

    const ledge2 = new THREE.Mesh(
      this.geoBoulder,
      wilt === 'dried' ? this.matStoneGrey : this.matStoneLight
    );
    ledge2.scale.set(1.02, 0.92, 0.85);
    ledge2.position.set(0.14, 0.13, -0.26);
    group.add(ledge2);

    if (plant.stage === 'sapling') return;

    // Cascading waterfall ribbon (thin trickle when drooping, vanished when dried)
    if (wilt !== 'dried') {
      const cascade = new THREE.Mesh(this.geoCascade, waterMat);
      const widthMod = wilt === 'drooping' ? 0.45 : 1.0;
      cascade.scale.set(widthMod, plant.stage === 'mature' ? 0.95 : 1.3, 0.85);
      cascade.position.set(0, 0.18, -0.13);
      cascade.rotation.x = 0.25;
      group.add(cascade);

      if (wilt === 'fresh') {
        const foam = new THREE.Mesh(this.geoWaterPool, this.matWaterFoam);
        foam.scale.set(0.48, 0.7, 0.4);
        foam.position.set(0, 0.045, -0.02);
        group.add(foam);
      }
    }

    if (plant.stage === 'blooming' || plant.stage === 'fruiting') {
      const lotusGroup = new THREE.Group();
      lotusGroup.position.set(0.1, 0.06, 0.14);
      const pad = new THREE.Mesh(
        this.geoLeaf,
        wilt === 'dried' ? this.matLeafDried : wilt === 'drooping' ? this.matLeafDroop : this.matLeafFresh
      );
      pad.scale.set(1.2, 0.18, 1.1);
      lotusGroup.add(pad);

      const petalMat = wilt === 'dried' ? this.matLeafDried : this.matLotusWhite;
      for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2;
        const lp = new THREE.Mesh(this.geoPetal, petalMat);
        lp.scale.set(0.62, 0.24, 0.36);
        lp.position.set(Math.cos(ang) * 0.07, 0.03, Math.sin(ang) * 0.07);
        lp.rotation.y = -ang;
        lp.rotation.z = wilt === 'dried' ? -0.25 : 0.38;
        lotusGroup.add(lp);
      }
      if (wilt !== 'dried') {
        const center = new THREE.Mesh(this.geoCenter, this.matCenter);
        center.scale.setScalar(0.55);
        center.position.y = 0.045;
        lotusGroup.add(center);
      }
      group.add(lotusGroup);
    }

    if (plant.stage === 'fruiting' && wilt === 'fresh') {
      const mistDrop = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      mistDrop.scale.setScalar(0.65);
      mistDrop.position.set(-0.16, 0.085, 0.12);
      group.add(mistDrop);
    }

    if (plant.stage === 'seeds-fallen') {
      const s1 = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      s1.scale.setScalar(0.75);
      s1.position.set(0.18, 0.055, 0.16);
      group.add(s1);
    }
  }

  // 4. CÂY TO (Các pháp còn lại của Bát Chánh Đạo) — tán rộng rậm khi tươi, úa rụng lá khi thiếu chăm sóc
  private populateTreeGroup(group: THREE.Group, plant: GardenPlant, seed: number) {
    const wilt = getFlowerWiltState(plant);
    const crownMat =
      wilt === 'dried'
        ? this.matLeafDried
        : wilt === 'drooping'
          ? this.matLeafDroop
          : this.matLeafFresh;
    const deepCrownMat =
      wilt === 'dried'
        ? this.matLeafDried
        : wilt === 'drooping'
          ? this.matLeafDroop
          : this.matLeafDeep;
    const isConifer = seed < 0.6;
    const treeLean = wilt === 'dried' ? 0.14 : wilt === 'drooping' ? 0.06 : 0;

    if (plant.stage === 'seed') {
      const acorn = new THREE.Mesh(this.geoSeed, this.matTrunk);
      acorn.scale.set(1.0, 1.2, 1.0);
      acorn.position.set(0, 0.06, 0);
      group.add(acorn);

      const cap = new THREE.Mesh(this.geoCrackClod, this.matSoilClod);
      cap.scale.set(0.85, 0.55, 0.85);
      cap.position.set(0, 0.12, 0);
      group.add(cap);
      return;
    }

    if (plant.stage === 'sprout') {
      const stem = new THREE.Mesh(this.geoStem, this.matTrunk);
      stem.scale.set(1.0, 0.28, 1.0);
      stem.position.y = 0.14;
      stem.rotation.z = treeLean * 0.5;
      group.add(stem);

      const tilt = wilt === 'dried' ? -0.32 : wilt === 'drooping' ? -0.1 : 0.32;
      this.addLeaf(group, 0.09, 0.25, 0, 0, tilt, 0.78, crownMat);
      this.addLeaf(group, -0.09, 0.25, 0, Math.PI, tilt, 0.78, crownMat);
      return;
    }

    const pivot = new THREE.Group();
    pivot.rotation.z = treeLean;
    group.add(pivot);

    if (plant.stage === 'sapling') {
      const trunk = new THREE.Mesh(this.geoTrunk, this.matTrunk);
      trunk.scale.set(0.7, 0.44, 0.7);
      trunk.position.y = 0.22;
      pivot.add(trunk);

      const canopyScale = wilt === 'dried' ? 0.65 : wilt === 'drooping' ? 0.88 : 1.0;
      if (isConifer) {
        const cone = new THREE.Mesh(this.geoPineTier, crownMat);
        cone.scale.set(0.68 * canopyScale, 0.92 * canopyScale, 0.68 * canopyScale);
        cone.position.y = 0.48;
        pivot.add(cone);
      } else {
        const dome = new THREE.Mesh(this.geoCanopyDome, crownMat);
        dome.scale.set(0.82 * canopyScale, 0.78 * canopyScale, 0.82 * canopyScale);
        dome.position.y = 0.48;
        pivot.add(dome);
      }
      return;
    }

    const trunkH = plant.stage === 'mature' ? 0.62 : 0.78;
    const trunk = new THREE.Mesh(this.geoTrunk, this.matTrunk);
    trunk.scale.set(1.05, trunkH, 1.05);
    trunk.position.y = trunkH * 0.5;
    pivot.add(trunk);

    const canopyShrink = wilt === 'dried' ? 0.6 : wilt === 'drooping' ? 0.88 : 1.08;

    if (isConifer) {
      const fullTiers = plant.stage === 'mature' ? 3 : 4;
      const tierCount = wilt === 'dried' ? Math.max(2, fullTiers - 1) : fullTiers;
      for (let t = 0; t < tierCount; t += 1) {
        const frac = t / Math.max(1, fullTiers - 1);
        const s = (1.1 - frac * 0.48) * canopyShrink;
        const cone = new THREE.Mesh(this.geoPineTier, t % 2 === 0 ? deepCrownMat : crownMat);
        cone.scale.set(s, (0.9 - frac * 0.12) * canopyShrink, s);
        cone.position.y = 0.4 + t * 0.21;
        pivot.add(cone);
      }
    } else {
      const mainCanopy = new THREE.Mesh(this.geoCanopyDome, crownMat);
      mainCanopy.scale.set(1.12 * canopyShrink, 0.96 * canopyShrink, 1.12 * canopyShrink);
      mainCanopy.position.set(0, trunkH + 0.15, 0);
      pivot.add(mainCanopy);

      if (plant.stage !== 'mature' && wilt !== 'dried') {
        const sideA = new THREE.Mesh(this.geoCanopyDome, deepCrownMat);
        sideA.scale.set(0.78 * canopyShrink, 0.72 * canopyShrink, 0.78 * canopyShrink);
        sideA.position.set(0.2, trunkH + 0.06, 0.1);
        pivot.add(sideA);

        const sideB = new THREE.Mesh(this.geoCanopyDome, crownMat);
        sideB.scale.set(0.72 * canopyShrink, 0.7 * canopyShrink, 0.72 * canopyShrink);
        sideB.position.set(-0.18, trunkH + 0.1, -0.1);
        pivot.add(sideB);
      }
    }

    // Fallen dry leaves beneath trunk when dried
    if (wilt === 'dried') {
      this.addLeaf(group, 0.18, 0.025, 0.14, 0.4, -0.1, 0.62, this.matLeafDried);
      this.addLeaf(group, -0.16, 0.025, 0.18, 2.1, -0.12, 0.56, this.matLeafDried);
      this.addLeaf(group, 0.06, 0.025, -0.2, 4.0, -0.08, 0.52, this.matLeafDried);
    }

    if (plant.stage === 'blooming' && wilt === 'fresh') {
      const petalMat = this.getPetalMaterial(plant.name, wilt);
      for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2;
        const bl = new THREE.Mesh(this.geoSeed, petalMat);
        bl.scale.setScalar(0.62);
        bl.position.set(Math.cos(ang) * 0.26, 0.55 + (i % 2) * 0.18, Math.sin(ang) * 0.26);
        pivot.add(bl);
      }
    }

    if (plant.stage === 'fruiting' && wilt !== 'dried') {
      for (let i = 0; i < 4; i += 1) {
        const ang = (i / 4) * Math.PI * 2;
        const fr = new THREE.Mesh(this.geoFruit, this.matFruit);
        fr.scale.setScalar(0.5);
        fr.position.set(Math.cos(ang) * 0.25, 0.58 + (i % 2) * 0.14, Math.sin(ang) * 0.25);
        pivot.add(fr);
      }
    }

    if (plant.stage === 'seeds-fallen') {
      const s1 = new THREE.Mesh(this.geoSeed, this.matGoldenSeed);
      s1.scale.set(0.8, 0.58, 1.0);
      s1.position.set(0.22, 0.038, 0.16);
      group.add(s1);
    }
  }

  // 5. HOA (37 phẩm trợ đạo còn lại, 5 giới, 8 giới, thập thiện...)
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
        ? 0.46
        : plant.stage === 'mature'
          ? 0.64
          : plant.stage === 'seeds-fallen'
            ? 0.58
            : 0.7;

    const stem = new THREE.Mesh(this.geoStem, stemMat);
    stem.scale.set(1, height, 1);
    stem.position.set(0, height * 0.5, 0);
    stalkPivot.add(stem);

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

      const sideBlossom = new THREE.Group();
      sideBlossom.position.set(0.18, 0.36, 0.12);
      const sideCenter = new THREE.Mesh(this.geoCenter, this.matCenter);
      sideCenter.scale.setScalar(0.55);
      sideBlossom.add(sideCenter);
      for (let j = 0; j < 5; j += 1) {
        const a = (j / 5) * Math.PI * 2;
        const sp = new THREE.Mesh(this.geoPetal, petalMat);
        sp.scale.set(0.62, 0.18, 0.36);
        sp.position.set(Math.cos(a) * 0.075, 0.01, Math.sin(a) * 0.075);
        sp.rotation.y = -a;
        sideBlossom.add(sp);
      }
      group.add(sideBlossom);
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

    // seeds-fallen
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
