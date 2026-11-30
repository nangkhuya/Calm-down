import * as THREE from 'three';
import { CONFIG } from './koiConfig.ts';

function createNonLaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Warm sun-bleached palm leaf straw gradient
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, '#dfd0aa');
  grad.addColorStop(0.55, '#cbb688');
  grad.addColorStop(0.95, '#b19a6d');
  grad.addColorStop(1, '#8c7651');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric bamboo ring ribs
  ctx.strokeStyle = 'rgba(110, 88, 52, 0.24)';
  ctx.lineWidth = 1.4;
  for (let r = 16; r < size * 0.48; r += 16) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle radial weave rays
  ctx.strokeStyle = 'rgba(145, 118, 72, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * size * 0.49, cy + Math.sin(a) * size * 0.49);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface SeatedFigureHandle {
  group: THREE.Group;
  updateBreath: (expansion: number, reducedMotion: boolean) => void;
  setFacingAngle: (yawRad: number) => void;
  dispose: () => void;
}

/**
 * Top-down meditative seated figure on the wooden dock:
 * conical nón lá straw hat, draped linen/earth robe shoulders & torso,
 * crossed knees, hands resting gently on knees.
 * Strictly NO fishing rod, line, bobber, or fishing prop.
 */
export function createSeatedFigure(): SeatedFigureHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const nonLaTex = createNonLaTexture();
  disposables.push(nonLaTex);

  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x5c6d5f, // muted sage-linen robe
    roughness: 0.88,
    metalness: 0.02,
  });
  const sleeveTrimMat = new THREE.MeshStandardMaterial({
    color: 0x455348,
    roughness: 0.9,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdab898,
    roughness: 0.78,
    metalness: 0.01,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x463d33,
    roughness: 0.94,
    metalness: 0.01,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    map: nonLaTex,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(robeMat, sleeveTrimMat, skinMat, cushionMat, hatMat);

  // Soft meditation cushion on dock planks
  const cushionGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.08, 20);
  const cushion = new THREE.Mesh(cushionGeo, cushionMat);
  cushion.position.y = 0.04;
  group.add(cushion);
  disposables.push(cushionGeo);

  // Crossed legs & folded robe hem
  const legsGeo = new THREE.CylinderGeometry(0.33, 0.37, 0.14, 18);
  legsGeo.scale(1.12, 1, 0.92);
  const legs = new THREE.Mesh(legsGeo, sleeveTrimMat);
  legs.position.set(0, 0.11, 0.04);
  group.add(legs);
  disposables.push(legsGeo);

  // Left & right knees gently folded forward
  const kneeGeo = new THREE.SphereGeometry(0.12, 12, 10);
  kneeGeo.scale(1.1, 0.72, 1.35);
  disposables.push(kneeGeo);

  const leftKnee = new THREE.Mesh(kneeGeo, robeMat);
  leftKnee.position.set(-0.22, 0.14, 0.22);
  leftKnee.rotation.y = 0.35;
  const rightKnee = new THREE.Mesh(kneeGeo, robeMat);
  rightKnee.position.set(0.22, 0.14, 0.22);
  rightKnee.rotation.y = -0.35;
  group.add(leftKnee, rightKnee);

  // Breathing upper torso + shoulders group (scales +/-1.5% with breath expansion)
  const breathGroup = new THREE.Group();
  breathGroup.position.set(0, 0.16, -0.02);

  const torsoGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.34, 16);
  torsoGeo.scale(1.18, 1, 0.86);
  const torso = new THREE.Mesh(torsoGeo, robeMat);
  torso.position.y = 0.17;
  breathGroup.add(torso);
  disposables.push(torsoGeo);

  // Draped shoulder shawl
  const shoulderGeo = new THREE.SphereGeometry(0.24, 16, 12);
  shoulderGeo.scale(1.22, 0.56, 0.88);
  const shoulders = new THREE.Mesh(shoulderGeo, robeMat);
  shoulders.position.set(0, 0.31, 0);
  breathGroup.add(shoulders);
  disposables.push(shoulderGeo);

  // Gentle arms descending to hands resting calmly on knees
  const armGeo = new THREE.CapsuleGeometry(0.068, 0.22, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.048, 10, 8);
  disposables.push(armGeo, handGeo);

  const leftArm = new THREE.Mesh(armGeo, robeMat);
  leftArm.position.set(-0.22, 0.15, 0.13);
  leftArm.rotation.set(0.55, 0.12, -0.22);

  const rightArm = new THREE.Mesh(armGeo, robeMat);
  rightArm.position.set(0.22, 0.15, 0.13);
  rightArm.rotation.set(0.55, -0.12, 0.22);

  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(-0.21, 0.06, 0.25);

  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0.21, 0.06, 0.25);

  breathGroup.add(leftArm, rightArm, leftHand, rightHand);

  // Head + Nón lá conical straw hat (subtle slight forward contemplative tilt)
  const headGeo = new THREE.SphereGeometry(0.115, 14, 12);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 0.45, 0.02);
  breathGroup.add(head);
  disposables.push(headGeo);

  const hatGeo = new THREE.ConeGeometry(0.36, 0.22, 32, 1, true);
  // Subtle conical nón lá rim
  const hat = new THREE.Mesh(hatGeo, hatMat);
  hat.position.set(0, 0.56, 0.03);
  hat.rotation.x = 0.09; // gentle downward contemplative tilt toward water
  breathGroup.add(hat);
  disposables.push(hatGeo);

  // Tiny apex knot on nón lá
  const apexGeo = new THREE.SphereGeometry(0.022, 8, 6);
  const apex = new THREE.Mesh(apexGeo, sleeveTrimMat);
  apex.position.set(0, 0.67, 0.04);
  breathGroup.add(apex);
  disposables.push(apexGeo);

  group.add(breathGroup);

  const updateBreath = (expansion: number, reducedMotion: boolean) => {
    const amp = reducedMotion ? 0 : CONFIG.breath.figureScaleAmp;
    // expansion goes 0..1 -> centered +/- 1.5%
    const centered = (expansion - 0.5) * 2; // -1 .. +1
    const scaleXZ = 1 + centered * amp;
    const scaleY = 1 + centered * amp * 0.85;
    breathGroup.scale.set(scaleXZ, scaleY, scaleXZ);
  };

  const setFacingAngle = (yawRad: number) => {
    group.rotation.y = yawRad;
  };

  return {
    group,
    updateBreath,
    setFacingAngle,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
