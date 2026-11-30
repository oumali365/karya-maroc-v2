import crypto from 'node:crypto';

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string | undefined };
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
  setHeader(name: string, value: string | string[]): unknown;
}

export function getHeader(req: ApiRequest, name: string): string | undefined {
  const lower = name.toLowerCase();
  const val = req.headers[lower] ?? req.headers[name];
  if (Array.isArray(val)) return val[0];
  return typeof val === 'string' ? val : undefined;
}

export function getQueryParam(req: ApiRequest, name: string): string | undefined {
  const val = req.query?.[name];
  if (Array.isArray(val)) return val[0];
  return typeof val === 'string' ? val : undefined;
}

export function getCorrelationId(req: ApiRequest, res: ApiResponse): string {
  const existing = getHeader(req, 'x-correlation-id')?.trim();
  const correlationId =
    existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)
      ? existing
      : crypto.randomUUID();
  res.setHeader('X-Correlation-Id', correlationId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  return correlationId;
}

export function getClientIp(req: ApiRequest): string {
  const forwarded = getHeader(req, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function parseJsonBody<T = Record<string, unknown>>(req: ApiRequest): T {
  if (!req.body) return {} as T;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as T;
    } catch {
      return {} as T;
    }
  }
  if (typeof req.body === 'object') {
    return req.body as T;
  }
  return {} as T;
}
