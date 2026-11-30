import * as THREE from 'three';
import { CONFIG, computePondSdf, isDockFootprint, type Vec2 } from './koiConfig.ts';

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createLilyPadTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  grad.addColorStop(0, '#5a8255');
  grad.addColorStop(0.65, '#466f45');
  grad.addColorStop(0.92, '#3a5d3b');
  grad.addColorStop(1, '#58523d');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Delicate radial lily veins
  ctx.strokeStyle = 'rgba(176, 206, 148, 0.24)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.08) * r * 0.52,
      cy + Math.sin(a + 0.08) * r * 0.52,
      cx + Math.cos(a) * r * 0.9,
      cy + Math.sin(a) * r * 0.9
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNotchedLilyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const notchHalf = 0.24;
  shape.moveTo(0, 0);
  shape.absarc(0, 0, 0.5, notchHalf, Math.PI * 2 - notchHalf, false);
  shape.lineTo(0, 0);

  const geo = new THREE.ShapeGeometry(shape, 24);
  geo.rotateX(-Math.PI / 2);

  // Normalize UVs to [0, 1] over [-0.5, 0.5]
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) + 0.5, pos.getZ(i) + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createLotusBlossomGroup(): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const petalGeo = new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 0.65, 0, Math.PI * 0.8);
  petalGeo.scale(0.65, 1.15, 0.35);
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xf4c7ce,
    roughness: 0.68,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xfbe5ea,
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const stamenGeo = new THREE.SphereGeometry(0.055, 10, 8);
  stamenGeo.scale(1, 0.55, 1);
  const stamenMat = new THREE.MeshStandardMaterial({
    color: 0xe6bf55,
    roughness: 0.55,
  });

  // Outer petal ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, outerMat);
    petal.position.set(Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1);
    petal.rotation.y = -a + Math.PI * 0.5;
    petal.rotation.x = 0.85;
    group.add(petal);
  }

  // Inner petal ring
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const petal = new THREE.Mesh(petalGeo, innerMat);
    petal.scale.setScalar(0.76);
    petal.position.set(Math.cos(a) * 0.06, 0.065, Math.sin(a) * 0.06);
    petal.rotation.y = -a + Math.PI * 0.5;
    petal.rotation.x = 0.52;
    group.add(petal);
  }

  const center = new THREE.Mesh(stamenGeo, stamenMat);
  center.position.y = 0.065;
  group.add(center);

  return {
    group,
    dispose: () => {
      petalGeo.dispose();
      stamenGeo.dispose();
      outerMat.dispose();
      innerMat.dispose();
      stamenMat.dispose();
    },
  };
}

function createMapleLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.07);
  shape.lineTo(0.02, -0.02);
  shape.lineTo(0.08, -0.03);
  shape.lineTo(0.04, 0.01);
  shape.lineTo(0.065, 0.06);
  shape.lineTo(0.018, 0.035);
  shape.lineTo(0, 0.09);
  shape.lineTo(-0.018, 0.035);
  shape.lineTo(-0.065, 0.06);
  shape.lineTo(-0.04, 0.01);
  shape.lineTo(-0.08, -0.03);
  shape.lineTo(-0.02, -0.02);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export interface RippleImpulse {
  x: number;
  z: number;
  startTime: number;
  amp: number;
}

interface LilyPadState {
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  scale: number;
  phase: number;
}

interface DriftingLeafState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  spin: number;
  scale: number;
}

export interface PondFoliageHandle {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    ripples: readonly RippleImpulse[],
    reducedMotion: boolean
  ) => void;
  setDockCenter: (dockCenter: Vec2) => void;
  dispose: () => void;
}

export function createPondFoliage(initialDockCenter: Vec2): PondFoliageHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const rand = createSeededRandom(3109);

  const padTex = createLilyPadTexture();
  const padGeo = createNotchedLilyGeometry();
  const padMat = new THREE.MeshStandardMaterial({
    map: padTex,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(padTex, padGeo, padMat);

  const padClusters: Array<{ cx: number; cz: number; count: number }> = [
    { cx: 3.1, cz: -2.0, count: 6 },
    { cx: -1.8, cz: -2.25, count: 5 },
    { cx: 3.55, cz: 1.75, count: 5 },
    { cx: -3.2, cz: -1.9, count: 3 },
  ];

  const pads: LilyPadState[] = [];
  for (const cluster of padClusters) {
    for (let i = 0; i < cluster.count; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 0.28 + rand() * 0.95;
      const x = cluster.cx + Math.cos(a) * dist;
      const z = cluster.cz + Math.sin(a) * dist;
      if (computePondSdf(x, z) < -0.25 && !isDockFootprint(x, z, initialDockCenter, undefined, undefined, 0.55)) {
        pads.push({
          homeX: x,
          homeZ: z,
          x,
          z,
          vx: 0,
          vz: 0,
          rotY: rand() * Math.PI * 2,
          scale: 0.56 + rand() * 0.52,
          phase: rand() * Math.PI * 2,
        });
      }
    }
  }

  const padInstanced = new THREE.InstancedMesh(padGeo, padMat, pads.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  pads.forEach((pad, idx) => {
    const gShift = 0.85 + rand() * 0.25;
    color.setRGB(gShift * 0.94, gShift, gShift * 0.9);
    padInstanced.setColorAt(idx, color);
  });
  if (padInstanced.instanceColor) padInstanced.instanceColor.needsUpdate = true;
  group.add(padInstanced);

  // 3 calm pink lotus blossoms nestled near lily clusters
  const lotusCoords: Vec2[] = [
    { x: 3.25, z: -1.88 },
    { x: -1.68, z: -2.18 },
    { x: 3.45, z: 1.62 },
  ];
  const lotuses: Array<{ group: THREE.Group; base: Vec2; phase: number }> = [];
  lotusCoords.forEach((coord, i) => {
    const lotus = createLotusBlossomGroup();
    lotus.group.position.set(coord.x, 0.015, coord.z);
    lotus.group.scale.setScalar(i === 0 ? 1.05 : 0.88);
    group.add(lotus.group);
    disposables.push(lotus);
    lotuses.push({ group: lotus.group, base: coord, phase: i * 1.9 });
  });

  // Gentle drifting autumn/maple leaves skimming slowly across water
  const leafGeo = createMapleLeafGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xb95f3c,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(leafGeo, leafMat);

  const leafCount = 9;
  const leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leaves: DriftingLeafState[] = [];
  for (let i = 0; i < leafCount; i++) {
    const x = (rand() - 0.5) * (CONFIG.pond.halfWidth * 1.5);
    const z = (rand() - 0.5) * (CONFIG.pond.halfDepth * 1.5);
    leaves.push({
      x,
      z,
      vx: 0.045 + rand() * 0.035,
      vz: (rand() - 0.5) * 0.028,
      rotY: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.14,
      scale: 0.85 + rand() * 0.45,
    });
    const isPetal = i % 3 === 0;
    color.setHex(isPetal ? 0xe7b6be : i % 2 === 0 ? 0xc0633e : 0xa56d42);
    leafInstanced.setColorAt(i, color);
  }
  if (leafInstanced.instanceColor) leafInstanced.instanceColor.needsUpdate = true;
  group.add(leafInstanced);

  let currentDock = { ...initialDockCenter };

  const update = (
    dt: number,
    elapsed: number,
    ripples: readonly RippleImpulse[],
    reducedMotion: boolean
  ) => {
    const safeDt = Math.min(dt, 0.1);

    // Update lily pads: gentle bob + subtle ripple nudge + elastic return home
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!reducedMotion) {
        // Spring back toward home
        pad.vx += (pad.homeX - pad.x) * 0.45 * safeDt;
        pad.vz += (pad.homeZ - pad.z) * 0.45 * safeDt;

        // Subtle push from active ripples passing near the pad
        for (let rIdx = 0; rIdx < ripples.length; rIdx++) {
          const rp = ripples[rIdx];
          if (rp.amp <= 0.0001) continue;
          const age = elapsed - rp.startTime;
          if (age < 0 || age > CONFIG.ripples.lifeSec) continue;
          const waveR = CONFIG.ripples.waveSpeed * age;
          const dx = pad.x - rp.x;
          const dz = pad.z - rp.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05 && Math.abs(dist - waveR) < 0.42) {
            const push = rp.amp * 2.2 * (1 - age / CONFIG.ripples.lifeSec);
            pad.vx += (dx / dist) * push * safeDt;
            pad.vz += (dz / dist) * push * safeDt;
          }
        }

        // Keep clear of dock footprint
        if (isDockFootprint(pad.x, pad.z, currentDock, undefined, undefined, 0.45)) {
          pad.vx += (pad.x - currentDock.x) * 0.8 * safeDt;
          pad.vz += (pad.z - currentDock.z) * 0.8 * safeDt;
        }

        pad.vx *= Math.pow(0.28, safeDt);
        pad.vz *= Math.pow(0.28, safeDt);
        pad.x += pad.vx * safeDt;
        pad.z += pad.vz * safeDt;
      }

      const bob = reducedMotion ? 0 : Math.sin(elapsed * 0.9 + pad.phase) * 0.008;
      const tiltX = reducedMotion ? 0 : Math.sin(elapsed * 0.7 + pad.phase) * 0.025;
      const tiltZ = reducedMotion ? 0 : Math.cos(elapsed * 0.6 + pad.phase) * 0.025;

      dummy.position.set(pad.x, 0.012 + bob, pad.z);
      dummy.rotation.set(tiltX, pad.rotY, tiltZ);
      dummy.scale.setScalar(pad.scale);
      dummy.updateMatrix();
      padInstanced.setMatrixAt(i, dummy.matrix);
    }
    padInstanced.instanceMatrix.needsUpdate = true;

    // Gentle bobbing for lotus blossoms
    for (let i = 0; i < lotuses.length; i++) {
      const lotus = lotuses[i];
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 0.85 + lotus.phase) * 0.009;
      lotus.group.position.y = 0.015 + bob;
      lotus.group.rotation.z = reducedMotion ? 0 : Math.sin(elapsed * 0.55 + lotus.phase) * 0.025;
    }

    // Slow drifting maple leaves (paused when reducedMotion)
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      if (!reducedMotion) {
        leaf.x += leaf.vx * safeDt;
        leaf.z += leaf.vz * safeDt;
        leaf.rotY += leaf.spin * safeDt;
        if (computePondSdf(leaf.x, leaf.z) > -0.22) {
          // Gently re-enter from upwind left/top water
          leaf.x = -CONFIG.pond.halfWidth * 0.78 + rand() * 1.1;
          leaf.z = (rand() - 0.5) * CONFIG.pond.halfDepth * 1.4;
        }
      }
      dummy.position.set(leaf.x, 0.018, leaf.z);
      dummy.rotation.set(0, leaf.rotY, 0);
      dummy.scale.setScalar(leaf.scale);
      dummy.updateMatrix();
      leafInstanced.setMatrixAt(i, dummy.matrix);
    }
    leafInstanced.instanceMatrix.needsUpdate = true;
  };

  const setDockCenter = (dockCenter: Vec2) => {
    currentDock = { ...dockCenter };
  };

  // Run one initial layout pass so matrices are populated immediately
  update(0, 0, [], true);

  return {
    group,
    update,
    setDockCenter,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
