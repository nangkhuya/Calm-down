import * as THREE from 'three';

export interface TreeSceneAssets {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

export function trackGeo<T extends THREE.BufferGeometry>(assets: TreeSceneAssets, geo: T): T {
  assets.geometries.push(geo);
  return geo;
}

export function trackMat<T extends THREE.Material>(assets: TreeSceneAssets, mat: T): T {
  assets.materials.push(mat);
  return mat;
}

export function trackTex<T extends THREE.Texture>(assets: TreeSceneAssets, tex: T): T {
  assets.textures.push(tex);
  return tex;
}

export function disposeTreeSceneAssets(assets: TreeSceneAssets): void {
  for (const geo of assets.geometries) geo.dispose();
  for (const mat of assets.materials) mat.dispose();
  for (const tex of assets.textures) tex.dispose();
  assets.geometries.length = 0;
  assets.materials.length = 0;
  assets.textures.length = 0;
}

/**
 * Exact height of the gently domed meadow hillock at world (x, z),
 * so the tree roots, grass blades, flowers, rabbit, and squirrel all sit flush on the ground.
 */
export const MEADOW_RADIUS = 2.65;
export const MEADOW_PEAK_HEIGHT = 0.22;

export function groundHeightAt(x: number, z: number): number {
  const r2 = (x * x + z * z) / (MEADOW_RADIUS * MEADOW_RADIUS);
  if (r2 >= 1) return 0;
  return MEADOW_PEAK_HEIGHT * Math.pow(1 - r2, 1.35);
}

function createBarkTexture(assets: TreeSceneAssets, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6f503c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) {
      const x = (i * 19 + (i % 5) * 7) % 256;
      const w = 2 + (i % 4);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 37, 26, 0.34)' : 'rgba(142, 107, 82, 0.22)';
      ctx.fillRect(x, 0, w, 256);
    }
    for (let i = 0; i < 42; i++) {
      const x = (i * 37) % 244;
      const y = (i * 53) % 230;
      ctx.fillStyle = 'rgba(46, 30, 20, 0.25)';
      ctx.fillRect(x, y, 3, 18 + (i % 16));
    }
  }
  const tex = trackTex(assets, new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createMeadowTexture(assets: TreeSceneAssets, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#96c077');
    grad.addColorStop(0.65, '#a8cc8c');
    grad.addColorStop(1, '#bed9a7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle mossy soil mottling near roots & gentle clover speckles
    for (let i = 0; i < 420; i++) {
      const angle = i * 2.39996;
      const dist = Math.sqrt(i / 420) * 235;
      const x = 256 + Math.cos(angle) * dist;
      const y = 256 + Math.sin(angle) * dist;
      const r = 3 + (i % 7);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(116, 158, 92, 0.16)' : 'rgba(218, 236, 195, 0.14)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = trackTex(assets, new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface HeroTreeRig {
  root: THREE.Group;
  canopyGroup: THREE.Group;
  canopyClusters: Array<{ mesh: THREE.Object3D; basePos: THREE.Vector3; phase: number }>;
  barkMat: THREE.MeshStandardMaterial;
  foliageMats: THREE.MeshStandardMaterial[];
}

export function createHeroTree(assets: TreeSceneAssets, maxAnisotropy: number): HeroTreeRig {
  const root = new THREE.Group();
  root.name = 'hero-garden-tree';
  root.position.set(0, groundHeightAt(0, 0) - 0.02, 0);

  const barkTex = createBarkTexture(assets, maxAnisotropy);
  const barkMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: 0x7c5a44,
      map: barkTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  // Tapered organic main trunk (LatheGeometry with gentle curve/flare at roots)
  const trunkPoints = [
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.19, 0.55),
    new THREE.Vector2(0.17, 1.05),
    new THREE.Vector2(0.13, 1.48),
    new THREE.Vector2(0.06, 1.75),
    new THREE.Vector2(0.01, 1.82),
  ];
  const trunkGeo = trackGeo(assets, new THREE.LatheGeometry(trunkPoints, 16));
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  root.add(trunkMesh);

  // 4 organic surface roots gripping the mound
  const rootAngles = [0.3, 1.85, 3.45, 5.05];
  for (let i = 0; i < rootAngles.length; i++) {
    const a = rootAngles[i];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.14, 0.24, Math.sin(a) * 0.14),
      new THREE.Vector3(Math.cos(a) * 0.34, 0.09, Math.sin(a) * 0.34),
      new THREE.Vector3(Math.cos(a + 0.12) * 0.54, -0.02, Math.sin(a + 0.12) * 0.54),
    ]);
    const rGeo = trackGeo(assets, new THREE.TubeGeometry(curve, 10, 0.052 - i * 0.004, 7, false));
    const rMesh = new THREE.Mesh(rGeo, barkMat);
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    root.add(rMesh);
  }

  // 4 sculpted branches reaching upward into canopy
  const branchSpecs = [
    { startY: 1.15, endX: -0.62, endY: 1.78, endZ: 0.18, r: 0.068 },
    { startY: 1.24, endX: 0.64, endY: 1.82, endZ: -0.14, r: 0.066 },
    { startY: 1.32, endX: -0.18, endY: 1.96, endZ: -0.48, r: 0.056 },
    { startY: 1.36, endX: 0.22, endY: 1.94, endZ: 0.44, r: 0.054 },
  ];
  for (const b of branchSpecs) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, b.startY, 0),
      new THREE.Vector3(b.endX * 0.45, b.startY + (b.endY - b.startY) * 0.55, b.endZ * 0.45),
      new THREE.Vector3(b.endX, b.endY, b.endZ),
    ]);
    const bGeo = trackGeo(assets, new THREE.TubeGeometry(curve, 10, b.r, 8, false));
    const bMesh = new THREE.Mesh(bGeo, barkMat);
    bMesh.castShadow = true;
    root.add(bMesh);
  }

  // Layered lush foliage clusters
  const foliagePalette = [0x6e9d68, 0x7eae73, 0x8ec07e, 0xa2cf8e];
  const foliageMats = foliagePalette.map((hex) =>
    trackMat(
      assets,
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.8,
        metalness: 0.02,
      })
    )
  );

  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'tree-canopy';
  root.add(canopyGroup);

  const lobeGeo = trackGeo(assets, new THREE.IcosahedronGeometry(1, 2));
  const lobeSpecs: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    matIdx: number;
  }> = [
    { x: 0, y: 2.28, z: 0, sx: 0.92, sy: 0.72, sz: 0.88, matIdx: 1 },
    { x: -0.68, y: 1.88, z: 0.16, sx: 0.72, sy: 0.58, sz: 0.68, matIdx: 0 },
    { x: 0.7, y: 1.92, z: -0.1, sx: 0.7, sy: 0.56, sz: 0.66, matIdx: 0 },
    { x: -0.25, y: 2.08, z: 0.52, sx: 0.68, sy: 0.54, sz: 0.62, matIdx: 2 },
    { x: 0.34, y: 2.04, z: 0.48, sx: 0.62, sy: 0.52, sz: 0.58, matIdx: 2 },
    { x: -0.22, y: 2.05, z: -0.5, sx: 0.66, sy: 0.54, sz: 0.6, matIdx: 1 },
    { x: 0.32, y: 2.1, z: -0.46, sx: 0.62, sy: 0.52, sz: 0.56, matIdx: 1 },
    { x: -0.14, y: 2.58, z: 0.12, sx: 0.58, sy: 0.46, sz: 0.54, matIdx: 3 },
    { x: 0.24, y: 2.48, z: 0.18, sx: 0.52, sy: 0.44, sz: 0.48, matIdx: 3 },
  ];

  const canopyClusters: HeroTreeRig['canopyClusters'] = [];
  lobeSpecs.forEach((spec, idx) => {
    const mesh = new THREE.Mesh(lobeGeo, foliageMats[spec.matIdx]);
    mesh.position.set(spec.x, spec.y, spec.z);
    mesh.scale.set(spec.sx, spec.sy, spec.sz);
    mesh.rotation.set(idx * 0.4, idx * 0.85, idx * 0.2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    canopyGroup.add(mesh);
    canopyClusters.push({
      mesh,
      basePos: mesh.position.clone(),
      phase: idx * 0.9,
    });
  });

  // Subtle crown blossoms nestled inside sunlit upper canopy
  const blossomGeo = trackGeo(assets, new THREE.DodecahedronGeometry(0.055, 0));
  const blossomMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: 0xfff5d8,
      emissive: 0xfff0c4,
      emissiveIntensity: 0.18,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  const blossomOffsets = [
    [-0.36, 2.34, 0.58],
    [0.24, 2.52, 0.48],
    [0.54, 2.08, 0.52],
    [-0.56, 1.98, 0.46],
    [0.06, 2.66, 0.32],
  ];
  for (const [bx, by, bz] of blossomOffsets) {
    const b = new THREE.Mesh(blossomGeo, blossomMat);
    b.position.set(bx, by, bz);
    canopyGroup.add(b);
  }

  return { root, canopyGroup, canopyClusters, barkMat, foliageMats };
}

export interface MeadowFloraRig {
  root: THREE.Group;
  moundMat: THREE.MeshStandardMaterial;
  grassMesh: THREE.InstancedMesh;
  grassBaseTransforms: Array<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    scaleX: number;
    scaleY: number;
    phase: number;
  }>;
  flowers: Array<{
    group: THREE.Group;
    baseRotX: number;
    baseRotZ: number;
    phase: number;
  }>;
}

function createGrassBladeGeometry(assets: TreeSceneAssets): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.022, 0);
  shape.quadraticCurveTo(-0.015, 0.12, 0.012, 0.24);
  shape.quadraticCurveTo(0.015, 0.11, 0.022, 0);
  shape.closePath();
  const geo = trackGeo(assets, new THREE.ShapeGeometry(shape, 4));
  return geo;
}

function createPetalGeometry(assets: TreeSceneAssets): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.036, 0.035, 0.024, 0.088);
  shape.quadraticCurveTo(0, 0.105, -0.024, 0.088);
  shape.quadraticCurveTo(-0.036, 0.035, 0, 0);
  shape.closePath();
  const geo = trackGeo(assets, new THREE.ShapeGeometry(shape, 5));
  geo.rotateX(-Math.PI * 0.38);
  return geo;
}

export function createMeadowAndFlora(
  assets: TreeSceneAssets,
  maxAnisotropy: number
): MeadowFloraRig {
  const root = new THREE.Group();
  root.name = 'meadow-and-flora';

  // Custom radial domed meadow hillock
  const moundGeo = trackGeo(assets, new THREE.CircleGeometry(MEADOW_RADIUS, 48));
  moundGeo.rotateX(-Math.PI / 2);
  const posAttr = moundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  moundGeo.computeVertexNormals();

  const meadowTex = createMeadowTexture(assets, maxAnisotropy);
  const moundMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: meadowTex,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const moundMesh = new THREE.Mesh(moundGeo, moundMat);
  moundMesh.receiveShadow = true;
  root.add(moundMesh);

  // Soft decorative stepping pebbles near mound rim
  const pebbleGeo = trackGeo(assets, new THREE.DodecahedronGeometry(0.09, 1));
  const pebbleMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: 0xd5d0c4,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const pebbleCoords = [
    [-1.45, 0.78, 1.1, 0.55],
    [-1.62, 0.66, 0.72, 0.42],
    [1.58, 0.72, 1.05, 0.5],
    [1.76, 0.54, 0.65, 0.38],
    [0.88, 1.48, 0.75, 0.4],
  ];
  for (const [px, pz, sx, sy] of pebbleCoords) {
    const py = groundHeightAt(px, pz);
    const p = new THREE.Mesh(pebbleGeo, pebbleMat);
    p.position.set(px, py + 0.01, pz);
    p.scale.set(sx, sy, sx * 0.85);
    p.rotation.y = px * 1.4;
    p.receiveShadow = true;
    root.add(p);
  }

  // Instanced curved grass blades clustered naturally around roots and meadow
  const bladeGeo = createGrassBladeGeometry(assets);
  const bladeMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const BLADE_COUNT = 160;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, BLADE_COUNT);
  grassMesh.frustumCulled = false;
  grassMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const grassPalette = [0x6e9e56, 0x82b366, 0x93c173, 0x5f8f4d];
  const grassBaseTransforms: MeadowFloraRig['grassBaseTransforms'] = [];

  for (let i = 0; i < BLADE_COUNT; i++) {
    // Cluster blades near roots & mid-meadow ring, keeping rabbit/squirrel path clean yet lively
    const clusterIdx = Math.floor(i / 4);
    const baseAngle = clusterIdx * 2.399963;
    const ringBand = clusterIdx % 3 === 0 ? 0.52 + (clusterIdx % 5) * 0.06 : 1.18 + (clusterIdx % 7) * 0.14;
    const jitterAngle = ((i % 4) - 1.5) * 0.14;
    const jitterRad = ((i % 3) - 1) * 0.07;
    const angle = baseAngle + jitterAngle;
    const rad = Math.min(MEADOW_RADIUS - 0.25, ringBand + jitterRad);
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = groundHeightAt(x, z) - 0.01;
    const scaleY = 0.72 + ((i * 17) % 10) * 0.055;
    const scaleX = 0.85 + ((i * 13) % 5) * 0.08;
    const rotY = angle + ((i * 7) % 6) * 0.5;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scaleX, scaleY, 1);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);

    tint.setHex(grassPalette[i % grassPalette.length]);
    grassMesh.setColorAt(i, tint);

    grassBaseTransforms.push({
      x,
      y,
      z,
      rotY,
      scaleX,
      scaleY,
      phase: i * 0.37,
    });
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  root.add(grassMesh);

  // Carefully sculpted 3D multi-petal flowers nestled across the meadow
  const petalGeo = createPetalGeometry(assets);
  const stemMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x5d8d4a, roughness: 0.8, metalness: 0.0 })
  );
  const stamenMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: 0xf4c44e,
      roughness: 0.45,
      metalness: 0.04,
      emissive: 0x6e4f12,
      emissiveIntensity: 0.12,
    })
  );
  const petalColors = [0xf4afc0, 0xfaf3e3, 0xf6cf6b, 0xc3cef0];
  const petalMats = petalColors.map((hex) =>
    trackMat(
      assets,
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.42,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    )
  );
  const leafGeo = trackGeo(assets, new THREE.CircleGeometry(0.048, 8));
  leafGeo.scale(1.5, 0.62, 1);
  leafGeo.rotateX(-Math.PI / 2.6);
  const stemGeo = trackGeo(assets, new THREE.CylinderGeometry(0.008, 0.011, 0.19, 6));
  stemGeo.translate(0, 0.095, 0);
  const stamenGeo = trackGeo(assets, new THREE.SphereGeometry(0.024, 8, 6));

  const flowerCoords: Array<[number, number, number, number]> = [
    [-1.12, 1.05, 0, 1.05],
    [-1.48, 0.38, 1, 0.92],
    [-0.58, 1.38, 2, 0.98],
    [-0.28, 1.62, 0, 0.88],
    [0.34, 1.54, 1, 1.0],
    [0.72, 1.28, 3, 0.95],
    [1.34, 0.84, 0, 1.06],
    [1.56, 0.22, 2, 0.9],
    [-1.36, -0.46, 3, 0.92],
    [-0.98, -1.08, 1, 0.86],
    [0.92, -1.12, 2, 0.9],
    [1.42, -0.58, 3, 0.94],
    [-0.45, 0.56, 2, 0.78],
    [0.48, 0.54, 0, 0.8],
    [-1.78, 0.92, 1, 0.84],
    [1.76, 0.86, 0, 0.84],
  ];

  const flowers: MeadowFloraRig['flowers'] = [];
  flowerCoords.forEach(([fx, fz, colorIdx, scale], idx) => {
    const fGroup = new THREE.Group();
    const fy = groundHeightAt(fx, fz) - 0.006;
    fGroup.position.set(fx, fy, fz);
    fGroup.scale.setScalar(scale);

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = true;
    fGroup.add(stem);

    for (let l = 0; l < 2; l++) {
      const leaf = new THREE.Mesh(leafGeo, stemMat);
      leaf.position.set(0, 0.045 + l * 0.02, 0);
      leaf.rotation.y = l * Math.PI + idx * 0.6;
      leaf.position.x += Math.cos(leaf.rotation.y) * 0.032;
      leaf.position.z -= Math.sin(leaf.rotation.y) * 0.032;
      fGroup.add(leaf);
    }

    const head = new THREE.Group();
    head.position.set(0, 0.19, 0);
    head.rotation.x = 0.22;
    const petalCount = 5;
    for (let p = 0; p < petalCount; p++) {
      const petal = new THREE.Mesh(petalGeo, petalMats[colorIdx]);
      petal.rotation.y = (p / petalCount) * Math.PI * 2;
      petal.castShadow = true;
      head.add(petal);
    }
    const center = new THREE.Mesh(stamenGeo, stamenMat);
    center.position.y = 0.012;
    center.scale.set(1, 0.65, 1);
    head.add(center);

    fGroup.add(head);
    const baseRotX = ((idx % 3) - 1) * 0.06;
    const baseRotZ = ((idx % 5) - 2) * 0.04;
    fGroup.rotation.set(baseRotX, idx * 0.8, baseRotZ);
    root.add(fGroup);

    flowers.push({
      group: fGroup,
      baseRotX,
      baseRotZ,
      phase: idx * 0.75,
    });
  });

  return { root, moundMat, grassMesh, grassBaseTransforms, flowers };
}

export interface WhiteRabbitRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  earL: THREE.Object3D;
  earR: THREE.Object3D;
  hindLegL: THREE.Object3D;
  hindLegR: THREE.Object3D;
  frontLegL: THREE.Object3D;
  frontLegR: THREE.Object3D;
}

export function createWhiteRabbitRig(assets: TreeSceneAssets): WhiteRabbitRig {
  const root = new THREE.Group();
  root.name = 'garden-white-rabbit';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xfbf9f3, roughness: 0.86, metalness: 0.0 })
  );
  const furSoftMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xefe9dd, roughness: 0.9, metalness: 0.0 })
  );
  const pinkMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xf2b5b8, roughness: 0.62, metalness: 0.0 })
  );
  const eyeMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x262421, roughness: 0.16, metalness: 0.1 })
  );

  // Primary silhouette: plump torso facing +Z
  const torsoGeo = trackGeo(assets, new THREE.SphereGeometry(0.115, 14, 12));
  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.position.set(0, 0.11, -0.02);
  torso.scale.set(0.88, 0.86, 1.24);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Fluffy cotton tail
  const tailGeo = trackGeo(assets, new THREE.SphereGeometry(0.048, 10, 8));
  const tail = new THREE.Mesh(tailGeo, furMat);
  tail.position.set(0, 0.105, -0.155);
  tail.castShadow = true;
  bodyGroup.add(tail);

  // Hind legs & paws
  const haunchGeo = trackGeo(assets, new THREE.SphereGeometry(0.056, 10, 8));
  const pawGeo = trackGeo(assets, new THREE.SphereGeometry(0.032, 8, 6));
  const createHindLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.072, 0.065, -0.07);
    const thigh = new THREE.Mesh(haunchGeo, furSoftMat);
    thigh.scale.set(0.75, 0.95, 1.15);
    thigh.castShadow = true;
    leg.add(thigh);
    const foot = new THREE.Mesh(pawGeo, furMat);
    foot.position.set(0, -0.044, 0.045);
    foot.scale.set(0.8, 0.55, 1.55);
    leg.add(foot);
    bodyGroup.add(leg);
    return leg;
  };
  const hindLegL = createHindLeg(-1);
  const hindLegR = createHindLeg(1);

  // Front legs
  const frontLegGeo = trackGeo(assets, new THREE.CapsuleGeometry(0.022, 0.055, 4, 8));
  const createFrontLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.046, 0.068, 0.072);
    const limb = new THREE.Mesh(frontLegGeo, furMat);
    limb.position.y = -0.028;
    limb.castShadow = true;
    leg.add(limb);
    const paw = new THREE.Mesh(pawGeo, furSoftMat);
    paw.position.set(0, -0.055, 0.015);
    paw.scale.set(0.75, 0.52, 1.05);
    leg.add(paw);
    bodyGroup.add(leg);
    return leg;
  };
  const frontLegL = createFrontLeg(-1);
  const frontLegR = createFrontLeg(1);

  // Articulated head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.195, 0.095);
  bodyGroup.add(headGroup);

  const headGeo = trackGeo(assets, new THREE.SphereGeometry(0.082, 14, 12));
  const head = new THREE.Mesh(headGeo, furMat);
  head.scale.set(0.96, 0.92, 1.05);
  head.castShadow = true;
  headGroup.add(head);

  // Cheeks & nose
  const cheekGeo = trackGeo(assets, new THREE.SphereGeometry(0.032, 8, 6));
  const cheekL = new THREE.Mesh(cheekGeo, furSoftMat);
  cheekL.position.set(-0.042, -0.018, 0.056);
  headGroup.add(cheekL);
  const cheekR = new THREE.Mesh(cheekGeo, furSoftMat);
  cheekR.position.set(0.042, -0.018, 0.056);
  headGroup.add(cheekR);

  const noseGeo = trackGeo(assets, new THREE.SphereGeometry(0.014, 8, 6));
  const nose = new THREE.Mesh(noseGeo, pinkMat);
  nose.position.set(0, 0.002, 0.084);
  headGroup.add(nose);

  const eyeGeo = trackGeo(assets, new THREE.SphereGeometry(0.013, 8, 6));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.046, 0.02, 0.062);
  headGroup.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.046, 0.02, 0.062);
  headGroup.add(eyeR);

  // Long ears with inner pink shell
  const earOuterGeo = trackGeo(assets, new THREE.CapsuleGeometry(0.022, 0.115, 5, 8));
  const earInnerGeo = trackGeo(assets, new THREE.CapsuleGeometry(0.011, 0.085, 4, 6));
  const createEar = (side: -1 | 1) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.036, 0.068, -0.01);
    ear.rotation.set(-0.18, 0, side * -0.18);
    const outer = new THREE.Mesh(earOuterGeo, furMat);
    outer.position.y = 0.062;
    outer.scale.set(0.95, 1, 0.62);
    outer.castShadow = true;
    ear.add(outer);
    const inner = new THREE.Mesh(earInnerGeo, pinkMat);
    inner.position.set(0, 0.062, 0.011);
    inner.scale.set(0.95, 1, 0.45);
    ear.add(inner);
    headGroup.add(ear);
    return ear;
  };
  const earL = createEar(-1);
  const earR = createEar(1);

  return { root, bodyGroup, headGroup, earL, earR, hindLegL, hindLegR, frontLegL, frontLegR };
}

export interface BrownSquirrelRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  tailTipGroup: THREE.Group;
  hindLegL: THREE.Object3D;
  hindLegR: THREE.Object3D;
  frontLegL: THREE.Object3D;
  frontLegR: THREE.Object3D;
}

export function createBrownSquirrelRig(assets: TreeSceneAssets): BrownSquirrelRig {
  const root = new THREE.Group();
  root.name = 'garden-brown-squirrel';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const chestnutMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x9c6036, roughness: 0.82, metalness: 0.02 })
  );
  const deepBrownMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x6f3f21, roughness: 0.88, metalness: 0.02 })
  );
  const creamMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xecd4b6, roughness: 0.86, metalness: 0.0 })
  );
  const tailHighlightMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xc58550, roughness: 0.84, metalness: 0.0 })
  );
  const eyeMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x221812, roughness: 0.14, metalness: 0.12 })
  );

  // Agile torso
  const torsoGeo = trackGeo(assets, new THREE.SphereGeometry(0.092, 12, 10));
  const torso = new THREE.Mesh(torsoGeo, chestnutMat);
  torso.position.set(0, 0.1, -0.01);
  torso.scale.set(0.84, 0.92, 1.24);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Warm cream belly
  const bellyGeo = trackGeo(assets, new THREE.SphereGeometry(0.068, 10, 8));
  const belly = new THREE.Mesh(bellyGeo, creamMat);
  belly.position.set(0, 0.095, 0.035);
  belly.scale.set(0.76, 0.85, 0.92);
  bodyGroup.add(belly);

  // Hind & front legs
  const thighGeo = trackGeo(assets, new THREE.SphereGeometry(0.044, 8, 6));
  const pawGeo = trackGeo(assets, new THREE.SphereGeometry(0.024, 7, 5));
  const createHindLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.062, 0.055, -0.055);
    const thigh = new THREE.Mesh(thighGeo, deepBrownMat);
    thigh.scale.set(0.7, 0.95, 1.15);
    leg.add(thigh);
    const foot = new THREE.Mesh(pawGeo, chestnutMat);
    foot.position.set(0, -0.038, 0.035);
    foot.scale.set(0.75, 0.55, 1.45);
    leg.add(foot);
    bodyGroup.add(leg);
    return leg;
  };
  const hindLegL = createHindLeg(-1);
  const hindLegR = createHindLeg(1);

  const armGeo = trackGeo(assets, new THREE.CapsuleGeometry(0.017, 0.045, 4, 6));
  const createFrontLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.038, 0.068, 0.065);
    const arm = new THREE.Mesh(armGeo, chestnutMat);
    arm.position.y = -0.022;
    leg.add(arm);
    bodyGroup.add(leg);
    return leg;
  };
  const frontLegL = createFrontLeg(-1);
  const frontLegR = createFrontLeg(1);

  // Head + pointed ears + bright eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.185, 0.082);
  bodyGroup.add(headGroup);

  const headGeo = trackGeo(assets, new THREE.SphereGeometry(0.066, 12, 10));
  const head = new THREE.Mesh(headGeo, chestnutMat);
  head.scale.set(0.92, 0.92, 1.1);
  head.castShadow = true;
  headGroup.add(head);

  const snoutGeo = trackGeo(assets, new THREE.SphereGeometry(0.032, 8, 6));
  const snout = new THREE.Mesh(snoutGeo, creamMat);
  snout.position.set(0, -0.01, 0.052);
  snout.scale.set(0.85, 0.72, 0.9);
  headGroup.add(snout);

  const noseGeo = trackGeo(assets, new THREE.SphereGeometry(0.012, 6, 5));
  const nose = new THREE.Mesh(noseGeo, deepBrownMat);
  nose.position.set(0, -0.002, 0.076);
  headGroup.add(nose);

  const eyeGeo = trackGeo(assets, new THREE.SphereGeometry(0.012, 8, 6));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.04, 0.018, 0.045);
  headGroup.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.04, 0.018, 0.045);
  headGroup.add(eyeR);

  const earGeo = trackGeo(assets, new THREE.ConeGeometry(0.02, 0.055, 6));
  const earL = new THREE.Mesh(earGeo, deepBrownMat);
  earL.position.set(-0.036, 0.068, -0.01);
  earL.rotation.set(-0.1, 0, 0.16);
  headGroup.add(earL);
  const earR = new THREE.Mesh(earGeo, deepBrownMat);
  earR.position.set(0.036, 0.068, -0.01);
  earR.rotation.set(-0.1, 0, -0.16);
  headGroup.add(earR);

  // Signature bushy S-curved tail (3 plumed segments)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.11, -0.105);
  bodyGroup.add(tailGroup);

  const tailLowerGeo = trackGeo(assets, new THREE.SphereGeometry(0.062, 10, 8));
  const tailLower = new THREE.Mesh(tailLowerGeo, chestnutMat);
  tailLower.position.set(0, 0.045, -0.04);
  tailLower.scale.set(0.88, 1.35, 0.95);
  tailLower.rotation.x = -0.35;
  tailLower.castShadow = true;
  tailGroup.add(tailLower);

  const tailMid = new THREE.Mesh(tailLowerGeo, tailHighlightMat);
  tailMid.position.set(0, 0.135, -0.065);
  tailMid.scale.set(1.02, 1.35, 1.05);
  tailMid.rotation.x = 0.15;
  tailMid.castShadow = true;
  tailGroup.add(tailMid);

  const tailTipGroup = new THREE.Group();
  tailTipGroup.position.set(0, 0.195, -0.045);
  tailGroup.add(tailTipGroup);

  const tailTipGeo = trackGeo(assets, new THREE.SphereGeometry(0.058, 10, 8));
  const tailTip = new THREE.Mesh(tailTipGeo, tailHighlightMat);
  tailTip.position.set(0, 0.038, 0.032);
  tailTip.scale.set(0.92, 0.95, 1.25);
  tailTip.castShadow = true;
  tailTipGroup.add(tailTip);

  return {
    root,
    bodyGroup,
    headGroup,
    tailGroup,
    tailTipGroup,
    hindLegL,
    hindLegR,
    frontLegL,
    frontLegR,
  };
}

export interface SongbirdRig {
  root: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  tail: THREE.Mesh;
}

const SONGBIRD_PLUMAGE = [0x587771, 0xb57b5b, 0x6c8c68, 0x738fa6, 0x9b7e64];

function createBirdWingGeometry(assets: TreeSceneAssets, side: -1 | 1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.015);
  shape.quadraticCurveTo(side * 0.075, 0.045, side * 0.16, 0.008);
  shape.quadraticCurveTo(side * 0.125, -0.038, side * 0.05, -0.035);
  shape.quadraticCurveTo(side * 0.018, -0.024, 0, -0.014);
  shape.closePath();
  const geo = trackGeo(assets, new THREE.ShapeGeometry(shape, 6));
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createSongbirdRig(assets: TreeSceneAssets, paletteIndex: number): SongbirdRig {
  const root = new THREE.Group();
  root.name = `garden-songbird-${paletteIndex}`;

  const plumageHex = SONGBIRD_PLUMAGE[paletteIndex % SONGBIRD_PLUMAGE.length];
  const plumageMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({
      color: plumageHex,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const breastMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.85, metalness: 0.0 })
  );
  const beakMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0xe39e46, roughness: 0.42, metalness: 0.06 })
  );
  const eyeMat = trackMat(
    assets,
    new THREE.MeshStandardMaterial({ color: 0x201d19, roughness: 0.14, metalness: 0.1 })
  );

  // Sculpted body aligned along +Z
  const bodyGeo = trackGeo(assets, new THREE.SphereGeometry(0.056, 12, 10));
  const body = new THREE.Mesh(bodyGeo, plumageMat);
  body.scale.set(0.84, 0.82, 1.32);
  body.castShadow = true;
  root.add(body);

  const breastGeo = trackGeo(assets, new THREE.SphereGeometry(0.046, 10, 8));
  const breast = new THREE.Mesh(breastGeo, breastMat);
  breast.position.set(0, -0.012, 0.018);
  breast.scale.set(0.78, 0.78, 1.05);
  root.add(breast);

  // Head + beak + eyes
  const headGeo = trackGeo(assets, new THREE.SphereGeometry(0.036, 10, 8));
  const head = new THREE.Mesh(headGeo, plumageMat);
  head.position.set(0, 0.026, 0.062);
  root.add(head);

  const beakGeo = trackGeo(assets, new THREE.ConeGeometry(0.012, 0.032, 6));
  beakGeo.rotateX(Math.PI / 2);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, 0.022, 0.104);
  root.add(beak);

  const eyeGeo = trackGeo(assets, new THREE.SphereGeometry(0.0065, 6, 5));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.024, 0.034, 0.078);
  root.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.024, 0.034, 0.078);
  root.add(eyeR);

  // Fan tail
  const tailGeo = trackGeo(assets, new THREE.ConeGeometry(0.028, 0.085, 5));
  tailGeo.rotateX(-Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, plumageMat);
  tail.position.set(0, 0.008, -0.082);
  tail.scale.set(1.2, 0.35, 1);
  root.add(tail);

  // Articulated left & right wings
  const wingL = new THREE.Group();
  wingL.position.set(-0.036, 0.014, 0.01);
  const wingLMesh = new THREE.Mesh(createBirdWingGeometry(assets, -1), plumageMat);
  wingLMesh.castShadow = true;
  wingL.add(wingLMesh);
  root.add(wingL);

  const wingR = new THREE.Group();
  wingR.position.set(0.036, 0.014, 0.01);
  const wingRMesh = new THREE.Mesh(createBirdWingGeometry(assets, 1), plumageMat);
  wingRMesh.castShadow = true;
  wingR.add(wingRMesh);
  root.add(wingR);

  return { root, wingL, wingR, tail };
}
