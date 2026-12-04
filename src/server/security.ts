import crypto from 'node:crypto';
import { getHeader, type ApiRequest, type ApiResponse } from './http.ts';

export const ADMIN_COOKIE_NAME = 'karya_admin_session';
export const AGENCY_COOKIE_NAME = 'karya_agency_session';
export const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const AGENCY_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const getSessionSecret = (): string => {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (secret) {
    return secret;
  }

  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

  if (isProduction) {
    throw new Error(
      '[CRITICAL SECURITY ERROR] ADMIN_SESSION_SECRET environment variable is missing in production! Serverless session validation requires a persistent secret.',
    );
  }

  return 'karya-local-dev-fallback-secret-key-32bytes-min';
};

const SESSION_SECRET = getSessionSecret();

interface RateLimitBucket {
  count: number;
  resetAt: number;
  blockedUntil: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  key: string,
  maxAttempts = 8,
  windowMs = 15 * 60 * 1000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateLimitStore.get(key);

  if (existing && existing.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((existing.blockedUntil - now) / 1000),
    };
  }

  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + windowMs,
      blockedUntil: 0,
    });
    return { allowed: true, retryAfterSec: 0 };
  }

  existing.count += 1;
  if (existing.count > maxAttempts) {
    const excess = existing.count - maxAttempts;
    const cooldownMs = Math.min(30 * 60 * 1000, 30_000 * Math.pow(2, Math.min(5, excess - 1)));
    existing.blockedUntil = now + cooldownMs;
    return {
      allowed: false,
      retryAfterSec: Math.ceil(cooldownMs / 1000),
    };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimit(key: string): void {
  rateLimitStore.delete(key);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function createSignedToken(subject: string, ttlMs: number): string {
  const expiresAt = Date.now() + ttlMs;
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = `${subject}.${expiresAt}.${nonce}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySignedToken(
  token: string | undefined,
  expectedSubject: string,
): { valid: boolean; subject: string | null } {
  if (!token) return { valid: false, subject: null };
  const parts = token.split('.');
  if (parts.length !== 4) return { valid: false, subject: null };
  const [subject, expiresStr, nonce, sig] = parts;
  if (subject !== expectedSubject) return { valid: false, subject: null };

  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return { valid: false, subject: null };
  }

  const payload = `${subject}.${expiresStr}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return { valid: false, subject: null };
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, subject: null };
  }

  return { valid: true, subject };
}

export function safeSecretCompare(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function buildCookieAttributes(req: ApiRequest, maxAgeSeconds: number): string {
  const isHttps =
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL === '1' ||
    getHeader(req, 'x-forwarded-proto') === 'https';

  return isHttps
    ? `HttpOnly; Path=/; Max-Age=${maxAgeSeconds}; Secure; SameSite=None; Partitioned`
    : `HttpOnly; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
}

export function appendSetCookie(res: ApiResponse, cookieString: string): void {
  res.setHeader('Set-Cookie', cookieString);
}

export function verifyCsrfProtection(req: ApiRequest): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const xRequestedWith = getHeader(req, 'x-requested-with');
  if (xRequestedWith === 'XMLHttpRequest') {
    return true;
  }

  const origin = getHeader(req, 'origin');
  const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }

  return false;
}

export function sanitizeDatabaseErrorMessage(
  message: string | undefined,
  fallback: string,
): string {
  if (!message) return fallback;
  const lower = message.toLowerCase();
  if (
    lower.includes('jwt') ||
    lower.includes('secret') ||
    lower.includes('password') ||
    lower.includes('apikey') ||
    lower.includes('service_role') ||
    lower.includes('postgres://') ||
    lower.includes('postgresql://') ||
    lower.includes('econnrefused') ||
    lower.includes('syntax error') ||
    lower.includes('permission denied')
  ) {
    return fallback;
  }
  return message;
}

