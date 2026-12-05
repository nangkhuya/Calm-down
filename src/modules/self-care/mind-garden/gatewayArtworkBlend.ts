import type { ResolvedTheme } from '../../../config/themeConfig.ts';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function softEllipse(
  u: number,
  v: number,
  cu: number,
  cv: number,
  ru: number,
  rv: number,
  innerRatio = 0.58
): number {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  const dist = Math.sqrt(du * du + dv * dv);
  return 1 - smoothstep(innerRatio, 1, dist);
}

/**
 * Computes the geometric mask [0..1] of the open glowing archway interior
 * in normalized image coordinates (u: 0..1, v: 0..1) for image_d27e3c37.png.
 */
export function evaluateArchPortalGeometry(u: number, v: number): number {
  if (v < 0.33 || v > 0.84 || u < 0.24 || u > 0.54) return 0;

  let horizDist: number;
  if (v < 0.52) {
    const du = (u - 0.39) / 0.122;
    const dv = (v - 0.52) / 0.17;
    horizDist = Math.sqrt(du * du + dv * dv);
  } else {
    const depth = (v - 0.52) / 0.30;
    const uCenter = 0.398 - 0.042 * Math.pow(clamp01(depth), 1.15);
    const halfWidth = 0.118 - 0.036 * Math.pow(clamp01(depth), 1.35);
    horizDist = Math.abs(u - uCenter) / halfWidth;
  }

  const radialMask = 1 - smoothstep(0.74, 1.03, horizDist);
  const floorFade = 1 - smoothstep(0.755, 0.835, v);
  return clamp01(radialMask * floorFade);
}

export interface BlendedRgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/**
 * Pure per-pixel theme blending & paper-background keying for the Mind Garden
 * stone-archway illustration (`image_d27e3c37.png`), removing the neutral gray
 * outer vignette/halo while preserving every vine leaf, ink detail, stone face,
 * and a theme-calibrated sanctuary glow inside the archway.
 */
export function blendGatewayPixel(
  rIn: number,
  gIn: number,
  bIn: number,
  aIn: number,
  u: number,
  v: number,
  theme: ResolvedTheme
): BlendedRgba {
  if (aIn <= 1) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  const rn = rIn / 255;
  const gn = gIn / 255;
  const bn = bIn / 255;

  const maxC = Math.max(rn, gn, bn);
  const minC = Math.min(rn, gn, bn);
  const chroma = maxC - minC;
  const luma = 0.299 * rn + 0.587 * gn + 0.114 * bn;
  const greenness = Math.max(0, gn - (rn * 0.55 + bn * 0.45));

  // Outer perimeter feathering (also cleanly removes bottom-right corner mark)
  const leftFade = smoothstep(0.02, 0.095, u);
  const rightFade = 1 - smoothstep(0.935, 0.99, u);
  const topFade = smoothstep(0.025, 0.09, v);
  const bottomFade = 1 - smoothstep(0.83, 0.905, v);
  const cornerGuard = 1 - smoothstep(0.66, 0.78, u) * smoothstep(0.83, 0.89, v);
  const marginFade = leftFade * rightFade * topFade * bottomFade * cornerGuard;

  if (marginFade <= 0.002) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  // Detect bright neutral interior of the archway portal
  const portalGeom = evaluateArchPortalGeometry(u, v);
  const brightNeutral =
    smoothstep(0.84, 0.955, luma) * (1 - smoothstep(0.035, 0.1, chroma));
  const portalFactor = portalGeom * brightNeutral;

  // Solid stone masonry zones so sunlit rock highlights stay opaque (never hollowed out)
  const leftPillarRock = softEllipse(u, v, 0.228, 0.645, 0.064, 0.165, 0.5);
  const topArchRock = softEllipse(u, v, 0.36, 0.34, 0.125, 0.055, 0.45);
  const rightWallRock = softEllipse(u, v, 0.605, 0.56, 0.115, 0.21, 0.55);
  const bottomBoulder = softEllipse(u, v, 0.535, 0.785, 0.155, 0.09, 0.56);
  const rockHold = Math.max(leftPillarRock, topArchRock, rightWallRock, bottomBoulder);

  // Pigment signal: separates dark ink & green foliage from outer grey watercolor wash
  const foliageSignal =
    smoothstep(0.025, 0.072, greenness) + smoothstep(0.055, 0.135, chroma) * 0.55;
  const inkSignal = smoothstep(0.715, 0.44, luma);
  const pigmentAlpha = clamp01(Math.max(foliageSignal, inkSignal));

  // Softly preserve watercolor wash only immediately adjacent to the stonework
  const stoneAura = Math.max(
    softEllipse(u, v, 0.25, 0.62, 0.13, 0.22, 0.45),
    softEllipse(u, v, 0.57, 0.55, 0.22, 0.3, 0.48),
    softEllipse(u, v, 0.63, 0.27, 0.24, 0.2, 0.45)
  );
  const auraWash = stoneAura * smoothstep(0.88, 0.66, luma) * 0.42;

  const subjectAlpha = clamp01(Math.max(pigmentAlpha, rockHold * 0.96, auraWash)) * marginFade;

  // De-contaminate semi-transparent outer edges from the scanned neutral paper (~0.87)
  // so no pale gray fringe appears around twigs/leaves on dark or tinted themes.
  const effectiveAlpha = Math.max(subjectAlpha, portalFactor * marginFade);
  if (effectiveAlpha <= 0.004) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  let rWork = rn;
  let gWork = gn;
  let bWork = bn;

  if (subjectAlpha > 0.03 && subjectAlpha < 0.94 && portalFactor < 0.2) {
    const paperRef = 0.865;
    const unmixStrength = (1 - subjectAlpha) * 0.78;
    const denom = Math.max(0.28, 1 - unmixStrength);
    rWork = clamp01((rWork - unmixStrength * paperRef) / denom);
    gWork = clamp01((gWork - unmixStrength * paperRef) / denom);
    bWork = clamp01((bWork - unmixStrength * (paperRef - 0.01)) / denom);
  }

  const neutralWeight = clamp01(1 - Math.max(greenness * 7.5, chroma * 4.5));
  const foliageWeight = clamp01(greenness * 6.5);

  // Apply theme-calibrated grading to non-portal stonework & foliage
  let rTone = rWork;
  let gTone = gWork;
  let bTone = bWork;

  if (theme === 'light') {
    // Harmonize cool ash-grey stone highlights toward warm #F6F1E7 rice paper
    const hiLift = smoothstep(0.32, 0.94, luma) * neutralWeight;
    rTone = clamp01(rTone + 0.026 * hiLift);
    gTone = clamp01(gTone + 0.011 * hiLift);
    bTone = clamp01(bTone - 0.026 * hiLift);
  } else if (theme === 'fresh') {
    // Harmonize stone tones with cool #EBF1F6 morning-mist porcelain
    const hiShift = smoothstep(0.26, 0.95, luma) * neutralWeight;
    rTone = clamp01(rTone - 0.024 * hiShift);
    gTone = clamp01(gTone + 0.004 * hiShift);
    bTone = clamp01(bTone + 0.036 * hiShift);
    // Crisp cool-jade clarity on leaves
    gTone = clamp01(gTone + 0.015 * foliageWeight);
    bTone = clamp01(bTone + 0.018 * foliageWeight);
  } else {
    // 'dark' (#1C1B18): calm moonlit stone & nocturnal moss (zero glaring white rocks)
    const moonStoneLuma = 0.08 + 0.44 * Math.pow(clamp01(luma), 0.92);
    const lumaScale = luma > 0.001 ? moonStoneLuma / luma : 1;
    const stoneR = clamp01(rWork * lumaScale * 0.97);
    const stoneG = clamp01(gWork * lumaScale * 0.96);
    const stoneB = clamp01(bWork * lumaScale * 0.91);

    const leafScale = 0.72 + 0.12 * foliageWeight;
    const leafR = clamp01(rWork * leafScale * 0.88);
    const leafG = clamp01(gWork * leafScale * 0.98);
    const leafB = clamp01(bWork * leafScale * 0.86);

    rTone = stoneR * neutralWeight + leafR * (1 - neutralWeight);
    gTone = stoneG * neutralWeight + leafG * (1 - neutralWeight);
    bTone = stoneB * neutralWeight + leafB * (1 - neutralWeight);
  }

  // Blend in theme-matched sanctuary portal light inside the doorway opening
  if (portalFactor > 0.001) {
    let portalR = 1;
    let portalG = 0.988;
    let portalB = 0.957;
    let portalAlpha = 0.88;

    if (theme === 'fresh') {
      portalR = 0.976;
      portalG = 0.992;
      portalB = 1.0;
      portalAlpha = 0.88;
    } else if (theme === 'dark') {
      // Soft moonlit sanctuary mist — calm on dark eyes, fading gracefully toward the threshold
      const centerGlow = 0.72 + 0.28 * portalGeom;
      portalR = 0.81 * centerGlow;
      portalG = 0.8 * centerGlow;
      portalB = 0.74 * centerGlow;
      portalAlpha = 0.54;
    }

    const pMix = portalFactor;
    rTone = rTone * (1 - pMix) + portalR * pMix;
    gTone = gTone * (1 - pMix) + portalG * pMix;
    bTone = bTone * (1 - pMix) + portalB * pMix;
    const finalAlpha = Math.max(subjectAlpha, portalGeom * portalAlpha * marginFade * brightNeutral);
    return {
      r: Math.round(clamp01(rTone) * 255),
      g: Math.round(clamp01(gTone) * 255),
      b: Math.round(clamp01(bTone) * 255),
      a: Math.round(clamp01(finalAlpha) * (aIn / 255) * 255),
    };
  }

  return {
    r: Math.round(clamp01(rTone) * 255),
    g: Math.round(clamp01(gTone) * 255),
    b: Math.round(clamp01(bTone) * 255),
    a: Math.round(clamp01(subjectAlpha) * (aIn / 255) * 255),
  };
}

const processedThemeUrlCache = new Map<string, string>();

/**
 * Generates (and caches) a theme-blended PNG data URL from the loaded source image.
 */
export function renderThemeBlendedGatewayUrl(
  img: HTMLImageElement,
  srcKey: string,
  theme: ResolvedTheme
): string | null {
  const cacheKey = `${srcKey}::${theme}`;
  const cached = processedThemeUrlCache.get(cacheKey);
  if (cached) return cached;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    return null;
  }

  const data = imageData.data;
  const invW = 1 / w;
  const invH = 1 / h;

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) * invH;
    const rowOffset = y * w * 4;
    for (let x = 0; x < w; x++) {
      const idx = rowOffset + x * 4;
      const u = (x + 0.5) * invW;
      const out = blendGatewayPixel(
        data[idx],
        data[idx + 1],
        data[idx + 2],
        data[idx + 3],
        u,
        v,
        theme
      );
      data[idx] = out.r;
      data[idx + 1] = out.g;
      data[idx + 2] = out.b;
      data[idx + 3] = out.a;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  try {
    const dataUrl = canvas.toDataURL('image/png');
    processedThemeUrlCache.set(cacheKey, dataUrl);
    return dataUrl;
  } catch {
    return null;
  }
}
