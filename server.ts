import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ADMIN_COOKIE_NAME = 'karya_admin_session';
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const AGENCY_COOKIE_NAME = 'karya_agency_session';
const AGENCY_SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AdminCookiePayload {
  exp: number;
  nonce: string;
  adminUserId: string | null;
  dbSessionToken: string | null;
}

interface AgencyCookiePayload {
  exp: number;
  nonce: string;
  agencyId: string;
  phone: string;
  sessionToken: string;
  expiresAt: string | null;
  authMode: 'pin' | 'supabase_otp';
}

function getSupabaseServerConfig(): { url: string; anonKey: string } {
  const rawUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const rawKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const url =
    /^https?:\/\//i.test(rawUrl) && !rawUrl.includes('your-project')
      ? rawUrl
      : 'https://fvadhrdyxykromonpnoo.supabase.co';
  const anonKey =
    rawKey.length > 30 && !rawKey.includes('your-supabase-anon-key')
      ? rawKey
      : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ2YWRocmR5eHlrcm9tb25wbm9vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3MzE2NjgsImV4cCI6MjExMDMwNzY2OH0.Snu4HAl3pgxuHcaNMJCSzdKMbe4y6brSWo07hWDFozY';

  return { url, anonKey };
}

async function callSupabaseRpc(
  rpcName: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const { url, anonKey } = getSupabaseServerConfig();
  const rpcRes = await fetch(`${url}/rest/v1/rpc/${rpcName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify(body),
  });
  const data = (await rpcRes.json().catch(() => null)) as unknown;
  return { ok: rpcRes.ok, status: rpcRes.status, data };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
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

function signSessionPayload<T extends { exp: number }>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifySessionPayload<T extends { exp: number }>(token: string | undefined): T | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function buildCookieString(
  name: string,
  value: string,
  maxAgeSec: number,
  req: express.Request,
): string {
  const isHttps = isProduction || req.headers['x-forwarded-proto'] === 'https';
  const cookieAttrs = isHttps ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; Max-Age=${maxAgeSec}${cookieAttrs}`;
}

function isTrustedOrigin(req: express.Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'XMLHttpRequest' || requestedWith === 'karya-spa') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!origin || !host) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

function safePinCompare(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '1mb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      return res.status(400).json({ ok: false, error: 'صيغة الطلب غير صالحة.' });
    }
    return next(err);
  });

  // Health endpoint for Cloud Run / deployment readiness checks
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'karya-morocco-spa',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/admin/session', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const payload = verifySessionPayload<AdminCookiePayload>(cookies[ADMIN_COOKIE_NAME]);
    if (!payload) {
      return res.json({ authenticated: false, sessionToken: null, adminUserId: null });
    }

    if (payload.dbSessionToken) {
      try {
        const rpc = await callSupabaseRpc('verify_admin_session', {
          p_session_token: payload.dbSessionToken,
        });
        if (rpc.ok && rpc.data !== true) {
          res.setHeader('Set-Cookie', buildCookieString(ADMIN_COOKIE_NAME, '', 0, req));
          return res.json({ authenticated: false, sessionToken: null, adminUserId: null });
        }
      } catch {
        // Keep HMAC cookie valid if Supabase network is temporarily offline
      }
    }

    return res.json({
      authenticated: true,
      sessionToken: payload.dbSessionToken,
      adminUserId: payload.adminUserId,
    });
  });

  app.post('/api/admin/verify-pin', async (req, res) => {
    if (!isTrustedOrigin(req)) {
      return res.status(403).json({ ok: false, error: 'مصدر الطلب غير مصرح به.' });
    }

    const submittedPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const submittedUserId =
      typeof req.body?.userId === 'string' && UUID_REGEX.test(req.body.userId.trim())
        ? req.body.userId.trim()
        : null;
    const configuredPin = (process.env.ADMIN_PIN || '').trim();

    if (!submittedPin) {
      return res.status(400).json({ ok: false, error: 'يرجى إدخال الرمز السري للإدارة.' });
    }

    let dbSessionToken: string | null = null;
    let resolvedAdminUserId: string | null = submittedUserId;

    if (configuredPin) {
      const verified = safePinCompare(submittedPin, configuredPin);
      if (!verified) {
        return res.status(401).json({
          ok: false,
          error: 'الرمز السري غير صحيح. يرجى التحقق والمحاولة مرة أخرى.',
        });
      }
    } else {
      if (!submittedUserId) {
        return res.status(400).json({
          ok: false,
          error: 'يرجى إدخال معرّف المسؤول (User ID) أو تسجيل الدخول بحساب Supabase المرتبط بالرمز السري.',
        });
      }

      try {
        const rpc = await callSupabaseRpc('create_admin_session', {
          p_pin: submittedPin,
          p_user_id: submittedUserId,
        });

        if (rpc.ok && Array.isArray(rpc.data) && rpc.data[0]?.session_token) {
          dbSessionToken = String(rpc.data[0].session_token);
          resolvedAdminUserId = String(rpc.data[0].admin_user_id || submittedUserId);
        } else if (!rpc.ok) {
          const msg =
            rpc.data && typeof rpc.data === 'object' && 'message' in rpc.data
              ? String((rpc.data as { message?: string }).message || '')
              : '';
          if (rpc.status === 400 || rpc.status === 401 || msg.includes('الرمز السري')) {
            return res.status(401).json({
              ok: false,
              error: msg || 'الرمز السري أو معرّف المسؤول غير صحيح.',
            });
          }
        }
      } catch {
        // Fall through to 503
      }

      if (!dbSessionToken) {
        return res.status(503).json({
          ok: false,
          notConfigured: true,
          error:
            'تعذر إنشاء جلسة الإدارة (تأكد من تشغيل create_admin_session في Supabase أو ضبط ADMIN_PIN على الخادم).',
        });
      }
    }

    const cookiePayload: AdminCookiePayload = {
      exp: Date.now() + ADMIN_SESSION_TTL_MS,
      nonce: crypto.randomBytes(16).toString('hex'),
      adminUserId: resolvedAdminUserId,
      dbSessionToken,
    };
    const signedCookie = signSessionPayload(cookiePayload);

    res.setHeader(
      'Set-Cookie',
      buildCookieString(
        ADMIN_COOKIE_NAME,
        signedCookie,
        Math.floor(ADMIN_SESSION_TTL_MS / 1000),
        req,
      ),
    );
    return res.json({
      ok: true,
      sessionToken: dbSessionToken,
      adminUserId: resolvedAdminUserId,
    });
  });

  app.post('/api/admin/logout', async (req, res) => {
    if (!isTrustedOrigin(req)) {
      return res.status(403).json({ ok: false, error: 'مصدر الطلب غير مصرح به.' });
    }

    const cookies = parseCookies(req.headers.cookie);
    const payload = verifySessionPayload<AdminCookiePayload>(cookies[ADMIN_COOKIE_NAME]);
    const bodyToken =
      typeof req.body?.sessionToken === 'string' ? req.body.sessionToken.trim() : null;
    const tokenToRevoke = payload?.dbSessionToken || bodyToken;

    if (tokenToRevoke) {
      try {
        await callSupabaseRpc('revoke_admin_session', { p_session_token: tokenToRevoke });
      } catch {
        // Ignore network errors during logout revocation
      }
    }

    res.setHeader('Set-Cookie', buildCookieString(ADMIN_COOKIE_NAME, '', 0, req));
    return res.json({ ok: true });
  });

  app.get('/api/agency/session', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const payload = verifySessionPayload<AgencyCookiePayload>(cookies[AGENCY_COOKIE_NAME]);
    if (!payload) {
      return res.json({ authenticated: false });
    }

    try {
      const rpc = await callSupabaseRpc('agency_verify_session', {
        p_agency_id: payload.agencyId,
        p_session_token: payload.sessionToken,
      });
      if (!rpc.ok && (rpc.status === 400 || rpc.status === 401 || rpc.status === 403)) {
        res.setHeader('Set-Cookie', buildCookieString(AGENCY_COOKIE_NAME, '', 0, req));
        return res.json({ authenticated: false });
      }
    } catch {
      // Keep valid signed cookie when offline
    }

    return res.json({
      authenticated: true,
      agencyId: payload.agencyId,
      phone: payload.phone,
      sessionToken: payload.sessionToken,
      expiresAt: payload.expiresAt,
      authMode: payload.authMode,
    });
  });

  app.post('/api/agency/session', async (req, res) => {
    if (!isTrustedOrigin(req)) {
      return res.status(403).json({ ok: false, error: 'مصدر الطلب غير مصرح به.' });
    }

    const agencyId = typeof req.body?.agencyId === 'string' ? req.body.agencyId.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const sessionToken =
      typeof req.body?.sessionToken === 'string' ? req.body.sessionToken.trim() : '';
    const expiresAt = typeof req.body?.expiresAt === 'string' ? req.body.expiresAt.trim() : null;
    const authMode = req.body?.authMode === 'supabase_otp' ? 'supabase_otp' : 'pin';

    if (!UUID_REGEX.test(agencyId) || sessionToken.length < 16) {
      return res.status(400).json({ ok: false, error: 'بيانات جلسة الوكالة غير صالحة.' });
    }

    try {
      const rpc = await callSupabaseRpc('agency_verify_session', {
        p_agency_id: agencyId,
        p_session_token: sessionToken,
      });
      if (!rpc.ok && (rpc.status === 400 || rpc.status === 401 || rpc.status === 403)) {
        return res.status(401).json({ ok: false, error: 'تعذر التحقق من جلسة الوكالة.' });
      }
    } catch {
      // Allow cookie issuance if Supabase check temporarily unreachable
    }

    const cookiePayload: AgencyCookiePayload = {
      exp: Date.now() + AGENCY_SESSION_TTL_MS,
      nonce: crypto.randomBytes(16).toString('hex'),
      agencyId,
      phone,
      sessionToken,
      expiresAt,
      authMode,
    };
    const signedCookie = signSessionPayload(cookiePayload);

    res.setHeader(
      'Set-Cookie',
      buildCookieString(
        AGENCY_COOKIE_NAME,
        signedCookie,
        Math.floor(AGENCY_SESSION_TTL_MS / 1000),
        req,
      ),
    );
    return res.json({ ok: true });
  });

  app.post('/api/agency/logout', async (req, res) => {
    if (!isTrustedOrigin(req)) {
      return res.status(403).json({ ok: false, error: 'مصدر الطلب غير مصرح به.' });
    }

    const cookies = parseCookies(req.headers.cookie);
    const payload = verifySessionPayload<AgencyCookiePayload>(cookies[AGENCY_COOKIE_NAME]);
    const agencyId =
      payload?.agencyId ||
      (typeof req.body?.agencyId === 'string' && UUID_REGEX.test(req.body.agencyId.trim())
        ? req.body.agencyId.trim()
        : null);
    const sessionToken =
      payload?.sessionToken ||
      (typeof req.body?.sessionToken === 'string' ? req.body.sessionToken.trim() : null);

    if (sessionToken) {
      try {
        await callSupabaseRpc('agency_revoke_session', {
          p_agency_id: agencyId,
          p_session_token: sessionToken,
        });
      } catch {
        // Ignore network errors
      }
    }

    res.setHeader('Set-Cookie', buildCookieString(AGENCY_COOKIE_NAME, '', 0, req));
    return res.json({ ok: true });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          return res.status(404).json({ error: 'Not found' });
        }
        return res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Karya server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
