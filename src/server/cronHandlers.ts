import { getCorrelationId, getHeader, type ApiRequest, type ApiResponse } from './http.ts';
import { safeSecretCompare } from './security.ts';
import { getSupabaseServiceClient } from './supabaseAdmin.ts';

export async function handleCronExpireBookings(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedSecret = (process.env.CRON_SECRET || '').trim();
  const authHeader = getHeader(req, 'authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!expectedSecret || !bearer || !safeSecretCompare(bearer, expectedSecret)) {
    return res.status(401).json({ error: 'Unauthorized cron execution', correlationId });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({ error: 'Supabase service client not configured', correlationId });
  }

  const { data, error } = await supabase.rpc('expire_stale_pending_bookings', { p_limit: 100 });
  if (error) {
    return res.status(500).json({ error: error.message, correlationId });
  }

  const autoCompleteRes = await supabase.rpc('auto_complete_returned_bookings', { p_limit: 100 });

  return res.json({
    ok: true,
    expiredCount: Number(data ?? 0),
    autoCompletedCount: !autoCompleteRes.error ? Number(autoCompleteRes.data ?? 0) : 0,
    correlationId,
    timestamp: new Date().toISOString(),
  });
}
