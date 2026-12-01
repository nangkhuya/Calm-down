import * as THREE from 'three';
import { KOI_CONFIG, type KoiPatternId, type KoiRosterSpec } from './koiConfig.ts';

export type KoiPatternVariant = KoiPatternId;

export interface KoiAtlasTile {
  uvRect: [number, number, number, number];
  finColorHex: string;
}

export interface KoiPatternAtlas {
  texture: THREE.CanvasTexture;
  tiles: KoiAtlasTile[];
  dispose: () => void;
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createValueNoise2D(seed: number, gridSize: number): (u: number, v: number) => number {
  const rand = createSeededRandom(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rand();
  }

  const sample = (gx: number, gy: number) => {
    const x = ((gx % gridSize) + gridSize) % gridSize;
    const y = ((gy % gridSize) + gridSize) % gridSize;
    return grid[y * gridSize + x];
  };

  return (u: number, v: number) => {
    const fx = u * gridSize;
    const fy = v * gridSize;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);

    const n00 = sample(ix, iy);
    const n10 = sample(ix + 1, iy);
    const n01 = sample(ix, iy + 1);
    const n11 = sample(ix + 1, iy + 1);

    const nx0 = n00 * (1 - sx) + n10 * sx;
    const nx1 = n01 * (1 - sx) + n11 * sx;
    return nx0 * (1 - sy) + nx1 * sy;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

const PALETTE = {
  cream: [243, 237, 224] as [number, number, number],
  platinum: [236, 233, 226] as [number, number, number],
  vermilion: [217, 72, 43] as [number, number, number], // #d9482b
  sumi: [27, 27, 27] as [number, number, number], // #1b1b1b
  gold: [217, 164, 65] as [number, number, number], // #d9a441
  goldSoft: [236, 206, 134] as [number, number, number],
};

function paintKoiTile(
  data: Uint8ClampedArray,
  atlasWidth: number,
  offsetX: number,
  offsetY: number,
  tileW: number,
  tileH: number,
  variant: KoiPatternVariant,
  seed: number
): void {
  const nRedA = createValueNoise2D(seed + 101, 6);
  const nRedB = createValueNoise2D(seed + 203, 12);
  const nBlackA = createValueNoise2D(seed + 409, 7);
  const nBlackB = createValueNoise2D(seed + 601, 14);
  const nScale = createValueNoise2D(seed + 887, 28);

  for (let y = 0; y < tileH; y++) {
    const v = y / (tileH - 1); // 0 = nose, 1 = tail (matches flipY=false directly)
    for (let x = 0; x < tileW; x++) {
      const u = x / (tileW - 1);
      // Symmetry bias near dorsal center so markings wrap organically over the back
      const dorsalSym = Math.abs(u - 0.5) * 2.0; // 0 at dorsal spine, 1 at belly
      const warpedU = 0.5 + (u - 0.5) * 0.85 + (nScale(u, v) - 0.5) * 0.08;

      const redField =
        nRedA(warpedU, v * 1.1) * 0.72 +
        nRedB(warpedU * 1.4, v * 1.5) * 0.28 -
        dorsalSym * 0.16;
      const blackField =
        nBlackA(warpedU + 0.15, v * 1.25) * 0.68 +
        nBlackB(warpedU * 1.6, v * 1.7) * 0.32 -
        dorsalSym * 0.12;
      const subtleScale = 0.94 + 0.07 * Math.sin(v * 72.0) * Math.sin(u * 38.0);

      let rgb: [number, number, number] = [...PALETTE.cream];

      if (variant === 'kohaku') {
        const redMask = smoothstep(0.45, 0.51, redField);
        rgb = mixRgb(PALETTE.cream, PALETTE.vermilion, redMask);
      } else if (variant === 'sanke') {
        const redMask = smoothstep(0.47, 0.53, redField);
        const blackMask =
          smoothstep(0.57, 0.62, blackField) * (1 - smoothstep(0.0, 0.14, 0.14 - v));
        rgb = mixRgb(PALETTE.cream, PALETTE.vermilion, redMask);
        rgb = mixRgb(rgb, PALETTE.sumi, blackMask * 0.95);
      } else if (variant === 'showa') {
        const whiteMask = smoothstep(0.48, 0.54, nBlackB(warpedU + 0.4, v));
        const redMask = smoothstep(0.46, 0.52, redField);
        rgb = mixRgb(PALETTE.sumi, PALETTE.cream, whiteMask);
        rgb = mixRgb(rgb, PALETTE.vermilion, redMask * 0.92);
      } else if (variant === 'ogon') {
        const shimmer = smoothstep(0.32, 0.7, nRedA(warpedU, v) * 0.6 + nScale(u, v) * 0.4);
        rgb = mixRgb(PALETTE.gold, PALETTE.goldSoft, shimmer * 0.55);
      } else {
        // platinum
        const pearl = smoothstep(0.3, 0.72, nScale(u, v));
        rgb = mixRgb(PALETTE.platinum, PALETTE.cream, pearl * 0.6);
      }

      // Subtle belly lightening
      const bellyFade = smoothstep(0.65, 1.0, dorsalSym) * 0.22;
      rgb = mixRgb(rgb, PALETTE.cream, bellyFade);

      // Gentle koi eye dots near head (v ~ 0.105, side u ~ 0.27 & 0.73)
      const eyeL = Math.hypot((u - 0.27) * 1.4, (v - 0.105) * 2.5);
      const eyeR = Math.hypot((u - 0.73) * 1.4, (v - 0.105) * 2.5);
      const eyeMask = 1 - smoothstep(0.025, 0.042, Math.min(eyeL, eyeR));
      rgb = mixRgb(rgb, [24, 24, 24], eyeMask * 0.92);

      const idx = ((offsetY + y) * atlasWidth + (offsetX + x)) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round(rgb[0] * subtleScale)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(rgb[1] * subtleScale)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(rgb[2] * subtleScale)));
      data[idx + 3] = 255;
    }
  }
}

export function getKoiFinColorHex(variant: KoiPatternVariant): string {
  if (variant === 'ogon') return '#e7c97a';
  if (variant === 'showa') return '#3c3a37';
  if (variant === 'platinum') return '#f5f2eb';
  return '#f4efe6';
}

/**
 * Generates a single 1024x512 mipmapped CanvasTexture atlas (4x2 tiles of 256x256)
 * preserving every fish's original variant and seeded pattern while saving texture binds.
 */
export function createKoiPatternAtlas(roster: readonly KoiRosterSpec[]): KoiPatternAtlas {
  const { width, height, cols, rows, tileInsetPx } = KOI_CONFIG.atlas;
  const tileW = Math.floor(width / cols);
  const tileH = Math.floor(height / rows);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);

  const tiles: KoiAtlasTile[] = [];
  const maxTiles = Math.min(roster.length, cols * rows);

  for (let i = 0; i < maxTiles; i++) {
    const spec = roster[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ox = col * tileW;
    const oy = row * tileH;

    paintKoiTile(imgData.data, width, ox, oy, tileW, tileH, spec.variant, spec.seed);

    const insetU = tileInsetPx / width;
    const insetV = tileInsetPx / height;
    tiles.push({
      uvRect: [
        ox / width + insetU,
        oy / height + insetV,
        tileW / width - insetU * 2,
        tileH / height - insetV * 2,
      ],
      finColorHex: getKoiFinColorHex(spec.variant),
    });
  }

  ctx.putImageData(imgData, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  return {
    texture,
    tiles,
    dispose: () => {
      texture.dispose();
    },
  };
}

/**
 * Generates an individual procedural 2D CanvasTexture (128x256, SRGBColorSpace) for a single koi.
 */
export function createKoiPatternTexture(
  variant: KoiPatternVariant,
  seed: number
): THREE.CanvasTexture {
  const width = 128;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);

  paintKoiTile(imgData.data, width, 0, 0, width, height, variant, seed);

  ctx.putImageData(imgData, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(8, 18, 16, 0.85)');
  grad.addColorStop(0.55, 'rgba(8, 18, 16, 0.36)');
  grad.addColorStop(1, 'rgba(8, 18, 16, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
