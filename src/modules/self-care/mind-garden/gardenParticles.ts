import * as THREE from 'three';

export const MAX_GARDEN_PARTICLES = 240;

interface ParticleSlot {
  active: boolean;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
  ambient: boolean;
}

function createSoftGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.65)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class GardenParticleSystem {
  public readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly texture: THREE.CanvasTexture | null;
  private readonly positions = new Float32Array(MAX_GARDEN_PARTICLES * 3);
  private readonly colors = new Float32Array(MAX_GARDEN_PARTICLES * 3);
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;

  constructor() {
    for (let i = 0; i < MAX_GARDEN_PARTICLES; i += 1) {
      this.slots.push({
        active: false,
        age: 0,
        maxAge: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        r: 1,
        g: 1,
        b: 1,
        ambient: false,
      });
      this.positions[i * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.texture = createSoftGlowTexture();
    this.material = new THREE.PointsMaterial({
      size: 0.16,
      sizeAttenuation: true,
      map: this.texture ?? undefined,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    maxAge: number,
    colorHex: number,
    ambient = false
  ) {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_GARDEN_PARTICLES;
    const slot = this.slots[idx];

    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.ambient = ambient;

    const c = new THREE.Color(colorHex);
    slot.r = c.r;
    slot.g = c.g;
    slot.b = c.b;

    this.positions[idx * 3] = x;
    this.positions[idx * 3 + 1] = y;
    this.positions[idx * 3 + 2] = z;

    this.colors[idx * 3] = c.r;
    this.colors[idx * 3 + 1] = c.g;
    this.colors[idx * 3 + 2] = c.b;
  }

  public emitSeedDrop(x: number, y: number, z: number, isFlower: boolean) {
    const color = isFlower ? 0xf2c96b : 0xb59c74;
    for (let i = 0; i < 18; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spread = 0.08 + Math.random() * 0.2;
      this.spawn(
        x + Math.cos(ang) * 0.06,
        y + 0.55 + Math.random() * 0.3,
        z + Math.sin(ang) * 0.06,
        Math.cos(ang) * spread,
        -0.55 - Math.random() * 0.35,
        Math.sin(ang) * spread,
        -0.5,
        0.9 + Math.random() * 0.4,
        color
      );
    }
  }

  public emitWaterMist(x: number, y: number, z: number) {
    for (let i = 0; i < 24; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.25;
      this.spawn(
        x + Math.cos(ang) * r,
        y + 0.65 + Math.random() * 0.25,
        z + Math.sin(ang) * r,
        Math.cos(ang) * 0.12,
        -0.45 - Math.random() * 0.25,
        Math.sin(ang) * 0.12,
        -0.65,
        0.85 + Math.random() * 0.35,
        i % 3 === 0 ? 0xf7e6a8 : 0x9bd6e0
      );
    }
  }

  public emitBloomSparkle(x: number, y: number, z: number) {
    for (let i = 0; i < 28; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.15 + Math.random() * 0.25;
      this.spawn(
        x + Math.cos(ang) * 0.1,
        y + 0.45 + Math.random() * 0.2,
        z + Math.sin(ang) * 0.1,
        Math.cos(ang) * spd,
        0.25 + Math.random() * 0.35,
        Math.sin(ang) * spd,
        -0.06,
        1.4 + Math.random() * 0.7,
        i % 2 === 0 ? 0xf7d87c : 0xf4b6c2
      );
    }
  }

  public emitDissolveAscend(x: number, y: number, z: number, isFlower: boolean) {
    const colorA = isFlower ? 0xfae29c : 0xc7bba4;
    const colorB = isFlower ? 0xd9f0dc : 0x9aa68f;
    for (let i = 0; i < 42; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.26;
      this.spawn(
        x + Math.cos(ang) * r,
        y + 0.12 + Math.random() * 0.5,
        z + Math.sin(ang) * r,
        Math.cos(ang) * 0.16,
        0.38 + Math.random() * 0.55,
        Math.sin(ang) * 0.16,
        0.04,
        1.8 + Math.random() * 0.9,
        i % 2 === 0 ? colorA : colorB
      );
    }
  }

  public maybeEmitAmbient(x: number, y: number, z: number, colorHex: number) {
    const ang = Math.random() * Math.PI * 2;
    this.spawn(
      x + Math.cos(ang) * 0.22,
      y + 0.3 + Math.random() * 0.25,
      z + Math.sin(ang) * 0.22,
      Math.cos(ang) * 0.04,
      0.16 + Math.random() * 0.12,
      Math.sin(ang) * 0.04,
      0.01,
      2.2 + Math.random() * 0.8,
      colorHex,
      true
    );
  }

  public update(dt: number, reducedMotion: boolean) {
    const step = reducedMotion ? Math.min(dt, 0.05) * 0.45 : Math.min(dt, 0.05);
    let dirty = false;

    for (let i = 0; i < MAX_GARDEN_PARTICLES; i += 1) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      dirty = true;
      slot.age += step;

      if (slot.age >= slot.maxAge) {
        slot.active = false;
        this.positions[i * 3 + 1] = -999;
        this.colors[i * 3] = 0;
        this.colors[i * 3 + 1] = 0;
        this.colors[i * 3 + 2] = 0;
        continue;
      }

      slot.vy += slot.gravity * step;
      this.positions[i * 3] += slot.vx * step;
      this.positions[i * 3 + 1] += slot.vy * step;
      this.positions[i * 3 + 2] += slot.vz * step;

      if (this.positions[i * 3 + 1] < 0.02 && slot.vy < 0) {
        this.positions[i * 3 + 1] = 0.02;
        slot.vy = 0;
        slot.vx *= 0.6;
        slot.vz *= 0.6;
      }

      const lifeT = slot.age / slot.maxAge;
      const fade = lifeT < 0.2 ? lifeT / 0.2 : Math.max(0, 1 - (lifeT - 0.2) / 0.8);
      this.colors[i * 3] = slot.r * fade;
      this.colors[i * 3 + 1] = slot.g * fade;
      this.colors[i * 3 + 2] = slot.b * fade;
    }

    if (dirty) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
    }
  }

  public dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.texture?.dispose();
  }
}
