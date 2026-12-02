import { Router } from 'express';
import {
  ALLOWED_ONE_SUTRA_DOMAINS,
  ALLOWED_ONE_SUTRA_URLS,
  ONE_SUTRA_PAGE_CONFIG,
} from '../../src/config/oneSutraPageConfig.ts';
import { createRateLimiter } from '../middleware/rate-limit.ts';
import { resolveSutraFrameProxyPath } from './sutraFrameProxy.ts';

export type EmbeddableStatus = true | false | 'unknown';

interface EmbedCheckResult {
  embeddable: EmbeddableStatus;
  frameUrl?: string;
}

interface CacheEntry {
  result: EmbedCheckResult;
  expiresAt: number;
}

export const embedCheckRouter = Router();

const embedCheckLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

const ALLOWLIST_SET = new Set<string>(ALLOWED_ONE_SUTRA_URLS);
const ALLOWED_REDIRECT_HOSTS = new Set<string>(
  ALLOWED_ONE_SUTRA_DOMAINS.flatMap((domain) => [domain, `www.${domain}`])
);

const embedCache = new Map<string, CacheEntry>();

function parseFramingHeaders(headers: Headers, status: number): EmbeddableStatus {
  const cspHeader = headers.get('content-security-policy');
  const xfoHeader = headers.get('x-frame-options');

  if (cspHeader) {
    const directives = cspHeader
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean);
    const frameAncestorsDirective = directives.find((d) =>
      d.toLowerCase().startsWith('frame-ancestors')
    );

    if (frameAncestorsDirective) {
      const tokens = frameAncestorsDirective
        .slice('frame-ancestors'.length)
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

      if (tokens.includes("'none'") || (tokens.length === 1 && tokens[0] === "'self'")) {
        return false;
      }

      if (tokens.includes('*') || tokens.includes('https:')) {
        return true;
      }

      // Specific origin allowlist that does not allow arbitrary HTTPS embeds
      if (tokens.length > 0 && !tokens.includes('*') && !tokens.includes('https:')) {
        return false;
      }
    }
  }

  if (xfoHeader) {
    const normalized = xfoHeader.trim().toUpperCase();
    if (
      normalized.includes('DENY') ||
      normalized.includes('SAMEORIGIN') ||
      normalized.startsWith('ALLOW-FROM')
    ) {
      return false;
    }
  }

  // Bot-detection / challenge / upstream error -> unknown so client still attempts iframe
  if (status === 401 || status === 403 || status === 429 || status >= 500) {
    return 'unknown';
  }

  if (status >= 200 && status < 400) {
    return true;
  }

  return 'unknown';
}

async function probeUrlHeaders(
  initialUrl: string,
  method: 'HEAD' | 'GET'
): Promise<{ status: number; headers: Headers }> {
  let currentUrl = initialUrl;
  const maxRedirects = 2;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, ONE_SUTRA_PAGE_CONFIG.embedCheckTimeoutMs);

    try {
      const response = await fetch(currentUrl, {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'AnTamEmbedCheck/1.0',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });

      // Abort GET body immediately once headers are received (no scraping/downloading content)
      if (method === 'GET' && response.body) {
        try {
          await response.body.cancel();
        } catch {
          // Ignore body cancel errors
        }
      }

      const isRedirect = response.status >= 300 && response.status < 400;
      const location = response.headers.get('location');
      if (isRedirect && location && hop < maxRedirects) {
        const nextParsed = new URL(location, currentUrl);
        if (
          nextParsed.protocol === 'https:' &&
          ALLOWED_REDIRECT_HOSTS.has(nextParsed.hostname.toLowerCase())
        ) {
          currentUrl = nextParsed.toString();
          continue;
        }
      }

      return { status: response.status, headers: response.headers };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error('Max redirects exceeded');
}

async function checkEmbeddable(targetUrl: string): Promise<EmbedCheckResult> {
  const now = Date.now();
  const cached = embedCache.get(targetUrl);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  let embeddable: EmbeddableStatus = 'unknown';

  try {
    const headResp = await probeUrlHeaders(targetUrl, 'HEAD');
    const headParsed = parseFramingHeaders(headResp.headers, headResp.status);

    // Fallback to lightweight header-only GET if HEAD is disallowed or blocked by bot filter
    if (
      headResp.status === 405 ||
      headResp.status === 501 ||
      headParsed === 'unknown'
    ) {
      const getResp = await probeUrlHeaders(targetUrl, 'GET');
      embeddable = parseFramingHeaders(getResp.headers, getResp.status);
    } else {
      embeddable = headParsed;
    }
  } catch {
    embeddable = 'unknown';
  }

  const result: EmbedCheckResult = { embeddable };
  embedCache.set(targetUrl, {
    result,
    expiresAt: now + ONE_SUTRA_PAGE_CONFIG.embedCheckCacheTtlMs,
  });

  return result;
}

embedCheckRouter.get('/embed-check', embedCheckLimiter, async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';

  if (!rawUrl || !ALLOWLIST_SET.has(rawUrl)) {
    res.status(400).json({
      error: 'URL_NOT_ALLOWED',
      message: 'URL không nằm trong danh sách cho phép.',
    });
    return;
  }

  const result = await checkEmbeddable(rawUrl);
  const frameUrl =
    result.embeddable !== false ? resolveSutraFrameProxyPath(rawUrl) ?? undefined : undefined;
  res.setHeader(
    'Cache-Control',
    `public, max-age=${Math.floor(ONE_SUTRA_PAGE_CONFIG.embedCheckCacheTtlMs / 1000)}`
  );
  res.json(frameUrl ? { ...result, frameUrl } : result);
});
