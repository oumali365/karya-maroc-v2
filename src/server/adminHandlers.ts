import crypto from 'node:crypto';
import {
  getClientIp,
  getCorrelationId,
  getHeader,
  getQueryParam,
  parseJsonBody,
  type ApiRequest,
  type ApiResponse,
} from './http.ts';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_MS,
  appendSetCookie,
  buildCookieAttributes,
  checkRateLimit,
  createSignedToken,
  parseCookies,
  resetRateLimit,
  safeSecretCompare,
  verifyCsrfProtection,
  verifySignedToken,
} from './security.ts';
import { getServerSupabaseConfig, getSupabaseServiceClient } from './supabaseAdmin.ts';

interface AdminAuthContext {
  authenticated: boolean;
  mode: 'pin' | 'supabase' | null;
  email: string | null;
}

async function resolveAdminContext(req: ApiRequest): Promise<AdminAuthContext> {
  const cookies = parseCookies(getHeader(req, 'cookie'));
  const authHeader = getHeader(req, 'authorization');
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  // 1. Check HMAC-signed admin cookie or signed bearer token
  const cookieValid = verifySignedToken(cookies[ADMIN_COOKIE_NAME], 'admin').valid;
  const bearerSignedValid = verifySignedToken(bearerToken, 'admin').valid;
  if (cookieValid || bearerSignedValid) {
    return { authenticated: true, mode: 'pin', email: null };
  }

  // 2. Check Supabase JWT Bearer token against platform_admins
  if (bearerToken) {
    const supabase = getSupabaseServiceClient();
    if (supabase) {
      const { data: userRes, error: userErr } = await supabase.auth.getUser(bearerToken);
      const email = userRes?.user?.email?.trim().toLowerCase();
      const userId = userRes?.user?.id;
      if (!userErr && userId && email) {
        const { data: adminRow } = await supabase
          .from('platform_admins')
          .select('user_id, email')
          .eq('user_id', userId)
          .ilike('email', email)
          .maybeSingle();
        if (adminRow && adminRow.user_id === userId) {
          return { authenticated: true, mode: 'supabase', email };
        }
      }
    }
  }

  return { authenticated: false, mode: null, email: null };
}

export async function handleAdminSession(req: ApiRequest, res: ApiResponse) {
  getCorrelationId(req, res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const ctx = await resolveAdminContext(req);
  return res.json(ctx);
}

export async function handleAdminVerifyPin(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (!verifyCsrfProtection(req)) {
    return res.status(403).json({ ok: false, error: 'طلب غير موثق المصدر.' });
  }

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`admin-pin:${clientIp}`, 6, 15 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({
      ok: false,
      error: `تم تجاوز عدد محاولات الدخول المسموح بها. يرجى الانتظار ${rl.retryAfterSec} ثانية.`,
    });
  }

  const body = parseJsonBody<{ pin?: unknown }>(req);
  const submittedPin = typeof body.pin === 'string' ? body.pin.trim() : '';
  if (!submittedPin) {
    return res.status(400).json({ ok: false, error: 'يرجى إدخال الرمز السري للإدارة.' });
  }

  const configuredPin = (process.env.ADMIN_PIN || '').trim();
  let verified = false;

  if (configuredPin) {
    verified = safeSecretCompare(submittedPin, configuredPin);
    if (!verified) {
      return res.status(401).json({
        ok: false,
        error: 'الرمز السري غير صحيح. يرجى التحقق والمحاولة مرة أخرى.',
      });
    }
  } else {
    const supabase = getSupabaseServiceClient();
    const { url, anonKey } = getServerSupabaseConfig();

    if (supabase) {
      const { data, error } = await supabase.rpc('verify_admin_pin', { p_pin: submittedPin });
      if (!error) {
        if (data === true) {
          verified = true;
        } else {
          return res.status(401).json({
            ok: false,
            error: 'الرمز السري غير صحيح. يرجى التحقق والمحاولة مرة أخرى.',
          });
        }
      }
    } else if (url && anonKey) {
      try {
        const rpcRes = await fetch(`${url}/rest/v1/rpc/verify_admin_pin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
          body: JSON.stringify({ p_pin: submittedPin }),
        });
        if (rpcRes.ok) {
          const rpcData = (await rpcRes.json()) as unknown;
          if (rpcData === true) {
            verified = true;
          } else {
            return res.status(401).json({
              ok: false,
              error: 'الرمز السري غير صحيح. يرجى التحقق والمحاولة مرة أخرى.',
            });
          }
        }
      } catch {
        // Fall through to 503
      }
    }

    if (!verified) {
      return res.status(503).json({
        ok: false,
        notConfigured: true,
        correlationId,
        error:
          'لم يتم تفعيل الرمز السري للإدارة بعد (عبر متغير الخادم ADMIN_PIN أو دالة verify_admin_pin في قاعدة Supabase الجديدة).',
      });
    }
  }

  resetRateLimit(`admin-pin:${clientIp}`);
  const token = createSignedToken('admin', ADMIN_SESSION_TTL_MS);
  appendSetCookie(
    res,
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; ${buildCookieAttributes(req, Math.floor(ADMIN_SESSION_TTL_MS / 1000))}`,
  );
  return res.json({ ok: true, token });
}

export async function handleAdminLogout(req: ApiRequest, res: ApiResponse) {
  getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  appendSetCookie(res, `${ADMIN_COOKIE_NAME}=; ${buildCookieAttributes(req, 0)}`);
  return res.json({ ok: true });
}

export async function handleAdminDashboard(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ctx = await resolveAdminContext(req);
  if (!ctx.authenticated) {
    return res.status(401).json({ error: 'جلسة الإدارة غير صالحة أو منتهية.' });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({
      notConfigured: true,
      error: 'متغيرات الخادم SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY غير مضبوطة بعد.',
    });
  }

  const configuredPin = (process.env.ADMIN_PIN || '').trim();
  const [{ data, error }, metricsRes] = await Promise.all([
    supabase.rpc('admin_get_dashboard_data', {
      p_admin_pin: configuredPin || null,
    }),
    supabase.rpc('get_operational_metrics'),
  ]);

  if (error) {
    return res.status(400).json({ error: error.message, correlationId });
  }

  const payload = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  return res.json({
    ...payload,
    operational_metrics: !metricsRes.error ? metricsRes.data : null,
    correlationId,
  });
}

export async function handleAdminAction(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!verifyCsrfProtection(req)) {
    return res.status(403).json({ error: 'طلب غير موثق المصدر.' });
  }

  const ctx = await resolveAdminContext(req);
  if (!ctx.authenticated) {
    return res.status(401).json({ error: 'غير مصرح لك بهذه العملية.' });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({
      notConfigured: true,
      error: 'متغيرات الخادم SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY غير مضبوطة بعد.',
    });
  }

  const body = parseJsonBody<{ action?: string; payload?: Record<string, any> }>(req);
  const action = body.action;
  const p = body.payload || {};
  const adminPin = (process.env.ADMIN_PIN || '').trim() || null;

  try {
    switch (action) {
      case 'verify_payment': {
        const { data, error } = await supabase.rpc('admin_verify_payment', {
          p_booking_id: p.bookingId,
          p_admin_pin: adminPin,
          p_idempotency_key: p.idempotencyKey || null,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'reject_payment': {
        const { data, error } = await supabase.rpc('admin_reject_payment', {
          p_booking_id: p.bookingId,
          p_reason: p.reason,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'resolve_dispute': {
        const { data, error } = await supabase.rpc('admin_resolve_dispute', {
          p_booking_id: p.bookingId,
          p_resolution: p.resolution,
          p_refund_amount: Number(p.refundAmount ?? 0),
          p_reason: p.reason ?? null,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'allow_refund': {
        const { data, error } = await supabase.rpc('admin_allow_refund', {
          p_booking_id: p.bookingId,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'mark_payout_sent': {
        const { data, error } = await supabase.rpc('admin_mark_payout_sent', {
          p_payout_id: p.payoutId,
          p_admin_pin: adminPin,
          p_idempotency_key: p.idempotencyKey || null,
          p_bank_transfer_reference: p.bankTransferReference || null,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'upsert_platform_bank': {
        const { data, error } = await supabase.rpc('admin_upsert_platform_bank', {
          p_id: p.id ?? null,
          p_code: p.code,
          p_short_name: p.shortName,
          p_display_name_ar: p.displayNameAr,
          p_account_holder_name: p.accountHolderName,
          p_rib: p.rib,
          p_logo_url: p.logoUrl ?? null,
          p_channel_type: p.channelType || 'bank',
          p_sort_order: Number(p.sortOrder ?? 0),
          p_is_active: p.isActive ?? true,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'toggle_platform_bank': {
        const { data, error } = await supabase.rpc('admin_toggle_platform_bank', {
          p_bank_id: p.bankId,
          p_is_active: Boolean(p.isActive),
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'verify_agency': {
        const { data, error } = await supabase.rpc('admin_verify_agency', {
          p_agency_id: p.agencyId,
          p_status: p.status,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'reset_agency_pin': {
        const { data, error } = await supabase.rpc('admin_reset_agency_pin', {
          p_agency_id: p.agencyId,
          p_new_pin: p.newPin,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'reassign_booking': {
        const { data, error } = await supabase.rpc('admin_reassign_booking', {
          p_booking_id: p.bookingId,
          p_target_car_id: p.targetCarId,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'manage_agency_perks': {
        const { data, error } = await supabase.rpc('admin_manage_agency_perks', {
          p_agency_id: p.agencyId,
          p_admin_pin: adminPin,
          p_is_trusted_badge: p.is_trusted_badge ?? null,
          p_boost_priority: p.boost_priority ?? null,
          p_commission_override: p.commission_override ?? null,
          p_restriction_level: p.restriction_level ?? null,
          p_reset_warnings: Boolean(p.reset_warnings),
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'handle_complaint': {
        const { data, error } = await supabase.rpc('admin_handle_complaint', {
          p_complaint_id: p.complaintId,
          p_enforcement_action: p.enforcementAction,
          p_admin_note: p.adminNote || null,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'update_platform_settings': {
        const { data, error } = await supabase.rpc('admin_update_platform_settings', {
          p_settings: p.settings,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'upsert_catalog_car': {
        let finalImageUrl: string | null =
          typeof p.imageUrl === 'string' && p.imageUrl.trim() ? p.imageUrl.trim() : null;

        if (typeof p.imageBase64 === 'string' && p.imageBase64.length > 0) {
          const mime =
            typeof p.imageMime === 'string' &&
            ['image/jpeg', 'image/png', 'image/webp'].includes(p.imageMime)
              ? p.imageMime
              : 'image/jpeg';
          const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
          const buffer = Buffer.from(p.imageBase64, 'base64');
          if (buffer.byteLength > 5 * 1024 * 1024) {
            return res.status(400).json({ error: 'حجم الصورة يتجاوز الحد المسموح به (5 ميجابايت).' });
          }
          const slugBrand = String(p.brand || 'car')
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '');
          const objectPath = `catalog/${slugBrand || 'car'}-${crypto.randomUUID()}.${ext}`;
          const { error: uploadErr } = await supabase.storage
            .from('car-photos')
            .upload(objectPath, buffer, { contentType: mime, upsert: false });
          if (uploadErr) {
            return res.status(400).json({ error: `تعذر رفع الصورة: ${uploadErr.message}` });
          }
          const { data: pubData } = supabase.storage.from('car-photos').getPublicUrl(objectPath);
          finalImageUrl = pubData.publicUrl;
        }

        const { data, error } = await supabase.rpc('admin_upsert_catalog_car', {
          p_brand: p.brand,
          p_model: p.model,
          p_category: p.category || 'Économique',
          p_seats: Number(p.seats || 5),
          p_default_fuel: p.defaultFuel || 'diesel',
          p_default_transmission: p.defaultTransmission || 'manual',
          p_image_url: finalImageUrl,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'delete_catalog_car': {
        const { data, error } = await supabase.rpc('admin_delete_catalog_car', {
          p_catalog_id: p.catalogId,
          p_admin_pin: adminPin,
        });
        if (error) return res.status(400).json({ error: error.message, correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      default:
        return res.status(400).json({ error: 'عملية الإدارة غير معروفة.', correlationId });
    }
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'حدث خطأ غير متوقع في الخادم.',
      correlationId,
    });
  }
}

export async function handleAdminReceiptUrl(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ctx = await resolveAdminContext(req);
  if (!ctx.authenticated) {
    return res.status(401).json({ error: 'غير مصرح لك بمعاينة وصولات الدفع.' });
  }

  const bookingId = getQueryParam(req, 'bookingId')?.trim();
  if (!bookingId || !/^[0-9a-fA-F-]{36}$/.test(bookingId)) {
    return res.status(400).json({ error: 'معرف الحجز غير صالح.' });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({ error: 'بيئة الخادم غير مربوطة بـ Supabase.' });
  }

  const { data: booking, error: fetchErr } = await supabase
    .from('bookings')
    .select('id, booking_code, receipt_url')
    .eq('id', bookingId)
    .maybeSingle();

  if (fetchErr || !booking) {
    return res.status(404).json({ error: 'الحجز غير موجود.' });
  }

  const receiptPath = typeof booking.receipt_url === 'string' ? booking.receipt_url.trim() : '';
  if (!receiptPath || receiptPath.includes('..') || !receiptPath.startsWith('receipts/')) {
    return res.status(404).json({ error: 'لا يوجد وصل دفع صالح لهذا الحجز.' });
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from('payment-receipts')
    .createSignedUrl(receiptPath, 90);

  if (signErr || !signed?.signedUrl) {
    return res.status(500).json({ error: 'تعذر إنشاء رابط معاينة مؤقت للوصل.', correlationId });
  }

  return res.json({
    ok: true,
    signedUrl: signed.signedUrl,
    expiresInSeconds: 90,
    isPdf: receiptPath.toLowerCase().endsWith('.pdf'),
  });
}
