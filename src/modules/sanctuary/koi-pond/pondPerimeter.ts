import * as THREE from 'three';
import { CONFIG, computePondSdf, type Vec2 } from './koiConfig.ts';

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createWoodPlankTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#73573d';
  ctx.fillRect(0, 0, 256, 256);

  const rand = createSeededRandom(9143);
  for (let i = 0; i < 180; i++) {
    const y = rand() * 256;
    const h = 1 + rand() * 2.6;
    const shade = Math.floor(84 + rand() * 44);
    ctx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.74)}, ${Math.floor(shade * 0.52)}, ${0.14 + rand() * 0.16})`;
    ctx.fillRect(0, y, 256, h);
  }

  // Soft knots and weathered grain streaks
  for (let i = 0; i < 12; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rx = 12 + rand() * 26;
    const ry = 2 + rand() * 3.5;
    ctx.fillStyle = 'rgba(42, 30, 19, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createMossyStoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6058';
  ctx.fillRect(0, 0, 256, 256);

  const rand = createSeededRandom(4421);
  for (let i = 0; i < 240; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 18;
    const isMoss = rand() < 0.34;
    if (isMoss) {
      ctx.fillStyle = `rgba(${68 + Math.floor(rand() * 30)}, ${96 + Math.floor(rand() * 32)}, ${62 + Math.floor(rand() * 20)}, ${0.18 + rand() * 0.22})`;
    } else {
      const g = 74 + Math.floor(rand() * 48);
      ctx.fillStyle = `rgba(${g}, ${g - 2}, ${g - 6}, ${0.18 + rand() * 0.18})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface PondPerimeterHandle {
  group: THREE.Group;
  dockGroup: THREE.Group;
  lanternLight: THREE.PointLight;
  setDockPosition: (center: Vec2) => void;
  setLanternIntensity: (intensity: number) => void;
  dispose: () => void;
}

export function createPondPerimeter(): PondPerimeterHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const woodTex = createWoodPlankTexture();
  const stoneTex = createMossyStoneTexture();
  disposables.push(woodTex, stoneTex);

  // Outer surrounding mossy slate garden ground so framing feels grounded in Day and Night
  const bankGeo = new THREE.PlaneGeometry(42, 34);
  bankGeo.rotateX(-Math.PI / 2);
  const bankTex = stoneTex.clone();
  bankTex.repeat.set(9, 7);
  bankTex.needsUpdate = true;
  const bankMat = new THREE.MeshStandardMaterial({
    map: bankTex,
    color: 0x5c6858,
    roughness: 0.96,
    metalness: 0.0,
  });
  const bankMesh = new THREE.Mesh(bankGeo, bankMat);
  bankMesh.position.y = -0.32;
  group.add(bankMesh);
  disposables.push(bankGeo, bankMat, bankTex);

  // Sculpted shoreline boulders along all 4 sides of the rounded-rectangle pond
  const rand = createSeededRandom(8291);
  const boulderBaseGeo = new THREE.IcosahedronGeometry(0.45, 2);
  const posAttr = boulderBaseGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const n = 0.84 + 0.28 * Math.sin(vx * 4.3 + vz * 3.1) * Math.cos(vy * 3.8);
    posAttr.setXYZ(i, vx * n, vy * 0.62 * n, vz * n);
  }
  boulderBaseGeo.computeVertexNormals();

  const boulderMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  disposables.push(boulderBaseGeo, boulderMat);

  const perimeterPoints: Vec2[] = [];
  const hw = CONFIG.pond.halfWidth + 0.34;
  const hd = CONFIG.pond.halfDepth + 0.34;
  const stepCount = 52;
  for (let i = 0; i < stepCount; i++) {
    const t = (i / stepCount) * Math.PI * 2;
    // Superellipse-like walk around rounded-rectangle shoreline
    const cx = Math.cos(t);
    const cz = Math.sin(t);
    const signX = Math.sign(cx);
    const signZ = Math.sign(cz);
    const rx = signX * Math.pow(Math.abs(cx), 0.56) * hw;
    const rz = signZ * Math.pow(Math.abs(cz), 0.56) * hd;
    perimeterPoints.push({ x: rx, z: rz });
  }

  const boulderMesh = new THREE.InstancedMesh(boulderBaseGeo, boulderMat, perimeterPoints.length);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  perimeterPoints.forEach((pt, idx) => {
    const jitterR = 0.92 + rand() * 0.22;
    const x = pt.x * jitterR;
    const z = pt.z * jitterR;
    dummy.position.set(x, -0.08 + rand() * 0.08, z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    const sx = 0.85 + rand() * 1.15;
    const sy = 0.65 + rand() * 0.75;
    const sz = 0.85 + rand() * 1.05;
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulderMesh.setMatrixAt(idx, dummy.matrix);

    const tint = 0.78 + rand() * 0.34;
    cColor.setRGB(tint * 0.92, tint, tint * 0.88);
    boulderMesh.setColorAt(idx, cColor);
  });
  boulderMesh.instanceMatrix.needsUpdate = true;
  if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
  group.add(boulderMesh);

  // Smaller shoreline river pebbles framing the water edge
  const pebbleGeo = new THREE.IcosahedronGeometry(0.16, 1);
  pebbleGeo.scale(1.15, 0.55, 0.9);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0x7a7e74,
    roughness: 0.78,
    metalness: 0.06,
  });
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, CONFIG.pond.pebbleCount);
  disposables.push(pebbleGeo, pebbleMat);

  let placedPebbles = 0;
  let attempts = 0;
  while (placedPebbles < CONFIG.pond.pebbleCount && attempts < 1000) {
    attempts++;
    const x = (rand() - 0.5) * (CONFIG.pond.halfWidth * 2 + 2.6);
    const z = (rand() - 0.5) * (CONFIG.pond.halfDepth * 2 + 2.4);
    const sdf = computePondSdf(x, z);
    if (sdf >= 0.04 && sdf <= 1.25) {
      dummy.position.set(x, -0.14 + rand() * 0.08, z);
      dummy.rotation.set(rand() * 0.25, rand() * Math.PI * 2, rand() * 0.25);
      const s = 0.65 + rand() * 0.95;
      dummy.scale.set(s, s * (0.7 + rand() * 0.4), s * (0.8 + rand() * 0.35));
      dummy.updateMatrix();
      pebbleMesh.setMatrixAt(placedPebbles, dummy.matrix);

      const shade = 0.68 + rand() * 0.44;
      cColor.setRGB(shade, shade * 0.99, shade * 0.93);
      pebbleMesh.setColorAt(placedPebbles, cColor);
      placedPebbles++;
    }
  }
  pebbleMesh.count = placedPebbles;
  pebbleMesh.instanceMatrix.needsUpdate = true;
  if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
  group.add(pebbleMesh);

  // Wooden Dock Group (composite weathered timber planks, beams, pilings, small warm lantern)
  const dockGroup = new THREE.Group();
  const dockW = CONFIG.pond.dockWidth;
  const dockL = CONFIG.pond.dockLength;
  const plankCount = 9;
  const plankGap = 0.025;
  const plankLength = (dockL - plankGap * (plankCount - 1)) / plankCount;

  const plankGeo = new THREE.BoxGeometry(dockW, 0.07, plankLength);
  disposables.push(plankGeo);

  for (let i = 0; i < plankCount; i++) {
    const shade = 0.84 + rand() * 0.26;
    const plankMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: new THREE.Color(shade, shade * 0.96, shade * 0.9),
      roughness: 0.78 + rand() * 0.14,
      metalness: 0.02,
    });
    disposables.push(plankMat);

    const plank = new THREE.Mesh(plankGeo, plankMat);
    const zOffset = -dockL * 0.5 + plankLength * 0.5 + i * (plankLength + plankGap);
    plank.position.set((rand() - 0.5) * 0.015, 0.14 + (rand() - 0.5) * 0.006, zOffset);
    plank.rotation.y = (rand() - 0.5) * 0.012;
    dockGroup.add(plank);
  }

  // Two longitudinal beams beneath the planks
  const beamGeo = new THREE.BoxGeometry(0.12, 0.11, dockL - 0.12);
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0x4b3826,
    roughness: 0.92,
    metalness: 0.02,
  });
  disposables.push(beamGeo, beamMat);

  [-dockW * 0.34, dockW * 0.34].forEach((bx) => {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(bx, 0.06, 0);
    dockGroup.add(beam);
  });

  // Corner wooden pilings standing into the shallow water
  const postGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.96, 10);
  const postMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0x5c4632,
    roughness: 0.88,
    metalness: 0.02,
  });
  disposables.push(postGeo, postMat);

  [
    [-dockW * 0.44, -dockL * 0.44],
    [dockW * 0.44, -dockL * 0.44],
    [-dockW * 0.44, dockL * 0.44],
    [dockW * 0.44, dockL * 0.44],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, -0.22, pz);
    dockGroup.add(post);
  });

  // Small stone/paper lantern placed calmly at the far corner of the dock (no fishing rod!)
  const lanternBaseGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.1, 8);
  const lanternBodyGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8);
  const lanternCapGeo = new THREE.ConeGeometry(0.15, 0.09, 8);
  const lanternStoneMat = new THREE.MeshStandardMaterial({
    color: 0x595b54,
    roughness: 0.88,
    metalness: 0.04,
  });
  const lanternPaperMat = new THREE.MeshStandardMaterial({
    color: 0xf7e7c8,
    emissive: new THREE.Color(0xe8a85a),
    emissiveIntensity: 0.25,
    roughness: 0.7,
  });
  disposables.push(
    lanternBaseGeo,
    lanternBodyGeo,
    lanternCapGeo,
    lanternStoneMat,
    lanternPaperMat
  );

  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(dockW * 0.34, 0.22, -dockL * 0.38);

  const lBase = new THREE.Mesh(lanternBaseGeo, lanternStoneMat);
  const lCore = new THREE.Mesh(lanternBodyGeo, lanternPaperMat);
  lCore.position.y = 0.13;
  const lCap = new THREE.Mesh(lanternCapGeo, lanternStoneMat);
  lCap.position.y = 0.26;
  lanternGroup.add(lBase, lCore, lCap);

  const lanternLight = new THREE.PointLight(0xf2ba72, 0.3, 4.5, 1.8);
  lanternLight.position.set(0, 0.24, 0);
  lanternGroup.add(lanternLight);

  dockGroup.add(lanternGroup);
  group.add(dockGroup);

  const setDockPosition = (center: Vec2) => {
    dockGroup.position.set(center.x, 0, center.z);
  };

  const setLanternIntensity = (intensity: number) => {
    lanternLight.intensity = intensity * 3.8;
    lanternPaperMat.emissiveIntensity = 0.12 + intensity * 2.2;
  };

  setDockPosition(CONFIG.pond.dockOffsetDesktop);

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    dockGroup,
    lanternLight,
    setDockPosition,
    setLanternIntensity,
    dispose,
  };
}
