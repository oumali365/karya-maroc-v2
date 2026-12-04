import {
  getClientIp,
  getCorrelationId,
  getHeader,
  parseJsonBody,
  type ApiRequest,
  type ApiResponse,
} from './http.ts';
import {
  AGENCY_COOKIE_NAME,
  AGENCY_SESSION_TTL_MS,
  appendSetCookie,
  buildCookieAttributes,
  checkRateLimit,
  createSignedToken,
  parseCookies,
  resetRateLimit,
  sanitizeDatabaseErrorMessage,
  verifyCsrfProtection,
  verifySignedToken,
} from './security.ts';
import { getSupabaseServiceClient } from './supabaseAdmin.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_FUEL_TYPES = new Set(['diesel', 'essence', 'hybrid', 'electric']);
const ALLOWED_TRANSMISSIONS = new Set(['manual', 'automatic']);
const ALLOWED_CAR_STATUSES = new Set(['available', 'unavailable']);

interface AgencyCookiePayload {
  agencyId: string;
  sessionToken: string;
}

function encodeAgencyCookie(payload: AgencyCookiePayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createSignedToken(b64, AGENCY_SESSION_TTL_MS);
  return sig;
}

function decodeAgencyCookie(cookieValue: string | undefined): AgencyCookiePayload | null {
  if (!cookieValue) return null;
  const firstDot = cookieValue.indexOf('.');
  if (firstDot <= 0) return null;
  const b64 = cookieValue.slice(0, firstDot);
  const { valid } = verifySignedToken(cookieValue, b64);
  if (!valid) return null;

  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as AgencyCookiePayload;
    if (parsed?.agencyId && parsed?.sessionToken) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveAgencySession(req: ApiRequest): Promise<AgencyCookiePayload | null> {
  const cookies = parseCookies(getHeader(req, 'cookie'));
  const authHeader = getHeader(req, 'authorization');
  const bearer =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  return decodeAgencyCookie(cookies[AGENCY_COOKIE_NAME]) || decodeAgencyCookie(bearer);
}

export async function handleAgencySession(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sess = await resolveAgencySession(req);
  if (!sess) {
    return res.json({ authenticated: false, agency: null });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({
      authenticated: false,
      notConfigured: true,
      error: 'متغيرات الخادم غير مضبوطة لقاعدة Supabase الجديدة.',
    });
  }

  const { data, error } = await supabase.rpc('verify_agency_session_token', {
    p_session_token: sess.sessionToken,
  });

  if (error || !data) {
    appendSetCookie(res, `${AGENCY_COOKIE_NAME}=; ${buildCookieAttributes(req, 0)}`);
    return res.json({ authenticated: false, agency: null, correlationId });
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.id) {
    return res.json({ authenticated: false, agency: null });
  }

  return res.json({
    authenticated: true,
    agency: {
      id: row.id,
      name: row.name,
      phone: row.phone,
      city: row.city,
      latitude: row.latitude,
      longitude: row.longitude,
      verification_status: row.verification_status,
      rating_avg: Number(row.rating_avg ?? 5),
      rating_count: Number(row.rating_count ?? 0),
      terms_accepted_at: row.terms_accepted_at,
      trust_score: Number(row.trust_score ?? 70),
      is_trusted_badge: Boolean(row.is_trusted_badge),
      restriction_level: row.restriction_level || 'none',
      warning_count: Number(row.warning_count ?? 0),
      additional_terms: row.additional_terms ?? null,
    },
  });
}

export async function handleAgencyAuth(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (!verifyCsrfProtection(req)) {
    return res.status(403).json({ ok: false, error: 'طلب غير موثق المصدر.' });
  }

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`agency-auth:${clientIp}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({
      ok: false,
      error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${rl.retryAfterSec} ثانية.`,
    });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({
      ok: false,
      notConfigured: true,
      error: 'متغيرات الخادم SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY غير مضبوطة بعد.',
    });
  }

  const body = parseJsonBody<{
    mode?: 'login' | 'register';
    phone?: string;
    pin?: string;
    name?: string;
    city?: string;
    lat?: number | null;
    lng?: number | null;
    termsAccepted?: boolean;
  }>(req);

  const mode = body.mode === 'register' ? 'register' : 'login';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

  if (!phone || !pin) {
    return res.status(400).json({ ok: false, error: 'يرجى إدخال رقم الهاتف والرمز السري.' });
  }

  const rpcResult =
    mode === 'login'
      ? await supabase.rpc('login_agency_by_phone', { p_phone: phone, p_pin: pin })
      : await supabase.rpc('register_agency_by_phone', {
          p_name: (body.name || '').trim(),
          p_phone: phone,
          p_city: (body.city || 'Casablanca').trim(),
          p_pin: pin,
          p_lat: body.lat ?? null,
          p_lng: body.lng ?? null,
          p_terms_accepted: Boolean(body.termsAccepted),
        });

  if (rpcResult.error) {
    return res.status(401).json({
      ok: false,
      error: sanitizeDatabaseErrorMessage(
        rpcResult.error.message,
        'تعذر التحقق من بيانات الوكالة.',
      ),
      correlationId,
    });
  }

  const rows = Array.isArray(rpcResult.data) ? rpcResult.data : [rpcResult.data];
  const row = rows[0] as Record<string, any> | undefined;
  if (!row || !row.id || !row.session_token) {
    return res.status(401).json({ ok: false, error: 'رقم الهاتف أو الرمز السري غير صحيح.' });
  }

  resetRateLimit(`agency-auth:${clientIp}`);
  const cookieToken = encodeAgencyCookie({
    agencyId: String(row.id),
    sessionToken: String(row.session_token),
  });

  appendSetCookie(
    res,
    `${AGENCY_COOKIE_NAME}=${encodeURIComponent(cookieToken)}; ${buildCookieAttributes(req, Math.floor(AGENCY_SESSION_TTL_MS / 1000))}`,
  );

  const { session_token: _omit, ...agencyProfile } = row;
  return res.json({
    ok: true,
    agency: agencyProfile,
    sessionToken: cookieToken,
    correlationId,
  });
}

export async function handleAgencyLogout(req: ApiRequest, res: ApiResponse) {
  getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const sess = await resolveAgencySession(req);
  const supabase = getSupabaseServiceClient();
  if (sess && supabase) {
    await supabase.rpc('revoke_agency_session', { p_session_token: sess.sessionToken });
  }

  appendSetCookie(res, `${AGENCY_COOKIE_NAME}=; ${buildCookieAttributes(req, 0)}`);
  return res.json({ ok: true });
}

export async function handleAgencyData(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sess = await resolveAgencySession(req);
  if (!sess) {
    return res.status(401).json({ error: 'جلسة الوكالة منتهية أو غير صالحة.' });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({ error: 'بيئة الخادم غير مربوطة بـ Supabase.' });
  }

  const [verifyRes, carsRes, bookingsRes] = await Promise.all([
    supabase.rpc('verify_agency_session_token', { p_session_token: sess.sessionToken }),
    supabase.rpc('agency_get_cars', {
      p_agency_id: sess.agencyId,
      p_pin: null,
      p_session_token: sess.sessionToken,
    }),
    supabase.rpc('agency_get_bookings', {
      p_agency_id: sess.agencyId,
      p_pin: null,
      p_session_token: sess.sessionToken,
    }),
  ]);

  if (verifyRes.error || !verifyRes.data) {
    appendSetCookie(res, `${AGENCY_COOKIE_NAME}=; ${buildCookieAttributes(req, 0)}`);
    return res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.' });
  }

  const agencyRow = Array.isArray(verifyRes.data) ? verifyRes.data[0] : verifyRes.data;
  if (carsRes.error || bookingsRes.error) {
    return res.status(400).json({
      error: sanitizeDatabaseErrorMessage(
        carsRes.error?.message || bookingsRes.error?.message,
        'تعذر جلب بيانات الوكالة.',
      ),
      correlationId,
    });
  }

  return res.json({
    ok: true,
    agency: {
      id: agencyRow.id,
      name: agencyRow.name,
      phone: agencyRow.phone,
      city: agencyRow.city,
      latitude: agencyRow.latitude,
      longitude: agencyRow.longitude,
      verification_status: agencyRow.verification_status,
      rating_avg: Number(agencyRow.rating_avg ?? 5),
      rating_count: Number(agencyRow.rating_count ?? 0),
      terms_accepted_at: agencyRow.terms_accepted_at,
      trust_score: Number(agencyRow.trust_score ?? 70),
      is_trusted_badge: Boolean(agencyRow.is_trusted_badge),
      restriction_level: agencyRow.restriction_level || 'none',
      warning_count: Number(agencyRow.warning_count ?? 0),
      additional_terms: agencyRow.additional_terms ?? null,
    },
    cars: carsRes.data || [],
    bookings: bookingsRes.data || [],
    correlationId,
  });
}

export async function handleAgencyAction(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!verifyCsrfProtection(req)) {
    return res.status(403).json({ error: 'طلب غير موثق المصدر.' });
  }

  const sess = await resolveAgencySession(req);
  if (!sess) {
    return res.status(401).json({ error: 'جلسة الوكالة منتهية أو غير صالحة.' });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({ error: 'بيئة الخادم غير مربوطة بـ Supabase.' });
  }

  const body = parseJsonBody<{ action?: string; payload?: Record<string, any> }>(req);
  const action = body.action;
  const p = body.payload || {};

  try {
    switch (action) {
      case 'add_car': {
        const catalogId = typeof p.catalogId === 'string' ? p.catalogId.trim() : '';
        if (!UUID_REGEX.test(catalogId)) {
          return res.status(400).json({
            error: 'يجب اختيار موديل صالح من الكتالوج المركزي للمنصة.',
            correlationId,
          });
        }

        const dailyPrice =
          typeof p.dailyPrice === 'number' ? p.dailyPrice : Number(p.dailyPrice);
        if (!Number.isFinite(dailyPrice) || dailyPrice <= 0 || dailyPrice > 100000) {
          return res.status(400).json({
            error: 'يرجى إدخال سعر يومي صالح أكبر من 0 درهم.',
            correlationId,
          });
        }

        const rawDeposit =
          p.depositAmount === undefined || p.depositAmount === null
            ? 0
            : Number(p.depositAmount);
        if (!Number.isFinite(rawDeposit) || rawDeposit < 0 || rawDeposit > 3000) {
          return res.status(400).json({
            error: 'قيمة الضمانة المالية يجب أن تكون بين 0 و 3000 درهم.',
            correlationId,
          });
        }

        const maxModelYear = new Date().getUTCFullYear() + 2;
        const rawModelYear =
          p.modelYear === undefined || p.modelYear === null
            ? 2025
            : Number(p.modelYear);
        if (
          !Number.isInteger(rawModelYear) ||
          rawModelYear < 2015 ||
          rawModelYear > maxModelYear
        ) {
          return res.status(400).json({
            error: `سنة الصنع يجب أن تكون بين 2015 و ${maxModelYear}.`,
            correlationId,
          });
        }

        const fuelType =
          typeof p.fuelType === 'string' ? p.fuelType.trim().toLowerCase() : '';
        if (!ALLOWED_FUEL_TYPES.has(fuelType)) {
          return res.status(400).json({
            error: 'نوع الوقود المختار غير مدعوم.',
            correlationId,
          });
        }

        const transmission =
          typeof p.transmission === 'string' ? p.transmission.trim().toLowerCase() : '';
        if (!ALLOWED_TRANSMISSIONS.has(transmission)) {
          return res.status(400).json({
            error: 'ناقل الحركة المختار غير مدعوم.',
            correlationId,
          });
        }

        const rawSeats =
          p.seats === undefined || p.seats === null ? null : Number(p.seats);
        if (
          rawSeats !== null &&
          (!Number.isInteger(rawSeats) || rawSeats < 2 || rawSeats > 9)
        ) {
          return res.status(400).json({
            error: 'عدد المقاعد يجب أن يكون بين 2 و 9 مقاعد.',
            correlationId,
          });
        }

        const color =
          typeof p.color === 'string' && p.color.trim()
            ? p.color.trim().slice(0, 40)
            : null;

        const { data, error } = await supabase.rpc('agency_add_catalog_car', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_catalog_id: catalogId,
          p_brand: null,
          p_model: null,
          p_image_url: null,
          p_fuel_type: fuelType,
          p_transmission: transmission,
          p_daily_price: dailyPrice,
          p_model_year: rawModelYear,
          p_seats: rawSeats,
          p_color: color,
          p_deposit_amount: rawDeposit,
          p_session_token: sess.sessionToken,
        });
        if (error) {
          return res.status(400).json({
            error: sanitizeDatabaseErrorMessage(
              error.message,
              'تعذر إضافة السيارة من الكتالوج المركزي.',
            ),
            correlationId,
          });
        }
        return res.json({ ok: true, data, correlationId });
      }

      case 'update_car': {
        const carId = typeof p.carId === 'string' ? p.carId.trim() : '';
        if (!UUID_REGEX.test(carId)) {
          return res.status(400).json({ error: 'معرف السيارة غير صالح.', correlationId });
        }

        const dailyPrice =
          p.dailyPrice === undefined || p.dailyPrice === null
            ? null
            : Number(p.dailyPrice);
        if (
          dailyPrice !== null &&
          (!Number.isFinite(dailyPrice) || dailyPrice <= 0 || dailyPrice > 100000)
        ) {
          return res.status(400).json({
            error: 'السعر اليومي يجب أن يكون رقماً صالحاً أكبر من 0 درهم.',
            correlationId,
          });
        }

        const depositAmount =
          p.depositAmount === undefined || p.depositAmount === null
            ? null
            : Number(p.depositAmount);
        if (
          depositAmount !== null &&
          (!Number.isFinite(depositAmount) || depositAmount < 0 || depositAmount > 3000)
        ) {
          return res.status(400).json({
            error: 'قيمة الضمانة المالية يجب أن تكون بين 0 و 3000 درهم.',
            correlationId,
          });
        }

        const status =
          p.status === undefined || p.status === null
            ? null
            : String(p.status).trim().toLowerCase();
        if (status !== null && !ALLOWED_CAR_STATUSES.has(status)) {
          return res.status(400).json({ error: 'حالة السيارة غير صالحة.', correlationId });
        }

        const { data, error } = await supabase.rpc('agency_update_car', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_car_id: carId,
          p_daily_price: dailyPrice,
          p_status: status,
          p_deposit_amount: depositAmount,
          p_session_token: sess.sessionToken,
        });
        if (error) {
          return res.status(400).json({
            error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تحديث بيانات السيارة.'),
            correlationId,
          });
        }
        return res.json({ ok: true, data, correlationId });
      }

      case 'delete_car': {
        const carId = typeof p.carId === 'string' ? p.carId.trim() : '';
        if (!UUID_REGEX.test(carId)) {
          return res.status(400).json({ error: 'معرف السيارة غير صالح.', correlationId });
        }
        const { data, error } = await supabase.rpc('agency_delete_car', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_car_id: carId,
          p_session_token: sess.sessionToken,
        });
        if (error) {
          return res.status(400).json({
            error: sanitizeDatabaseErrorMessage(error.message, 'تعذر حذف السيارة.'),
            correlationId,
          });
        }
        return res.json({ ok: true, data, correlationId });
      }

      case 'update_profile': {
        const { data, error } = await supabase.rpc('agency_update_profile', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_name: p.name,
          p_phone: p.phone,
          p_city: p.city,
          p_lat: p.lat ?? null,
          p_lng: p.lng ?? null,
          p_additional_terms: p.additionalTerms ?? null,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'change_pin': {
        const { data: newSessionToken, error } = await supabase.rpc('agency_change_pin', {
          p_agency_id: sess.agencyId,
          p_current_pin: p.currentPin,
          p_new_pin: p.newPin,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });

        if (typeof newSessionToken === 'string' && newSessionToken) {
          const nextCookie = encodeAgencyCookie({
            agencyId: sess.agencyId,
            sessionToken: newSessionToken,
          });
          appendSetCookie(
            res,
            `${AGENCY_COOKIE_NAME}=${encodeURIComponent(nextCookie)}; ${buildCookieAttributes(req, Math.floor(AGENCY_SESSION_TTL_MS / 1000))}`,
          );
          return res.json({ ok: true, sessionToken: nextCookie, correlationId });
        }
        return res.json({ ok: true, correlationId });
      }

      case 'delete_account': {
        const { error } = await supabase.rpc('agency_delete_account', {
          p_agency_id: sess.agencyId,
          p_pin: p.pin,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        appendSetCookie(res, `${AGENCY_COOKIE_NAME}=; ${buildCookieAttributes(req, 0)}`);
        return res.json({ ok: true, correlationId });
      }

      case 'respond_precheck': {
        const { data, error } = await supabase.rpc('agency_respond_precheck', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_ack_status: p.ackStatus,
          p_note: p.note ?? null,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'confirm_booking': {
        const { data, error } = await supabase.rpc('agency_confirm_booking', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_note: p.note ?? null,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'reject_booking': {
        const { data, error } = await supabase.rpc('agency_reject_booking', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_reason: p.reason ?? null,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'ready_for_pickup': {
        const { data, error } = await supabase.rpc('agency_mark_ready_for_pickup', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'report_customer_issue': {
        const { data, error } = await supabase.rpc('agency_report_customer_issue', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_issue_type: p.issueType,
          p_note: p.note ?? null,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'confirm_car_delivery': {
        const { data, error } = await supabase.rpc('agency_confirm_car_delivery', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_checklist: p.checklist ?? null,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'mark_rental_in_progress': {
        const { data, error } = await supabase.rpc('agency_mark_rental_in_progress', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      case 'confirm_car_return': {
        const { data, error } = await supabase.rpc('agency_confirm_car_return', {
          p_agency_id: sess.agencyId,
          p_pin: null,
          p_booking_id: p.bookingId,
          p_return_checklist: p.checklist ?? null,
          p_complete_immediately: p.completeImmediately ?? true,
          p_session_token: sess.sessionToken,
        });
        if (error) return res.status(400).json({ error: sanitizeDatabaseErrorMessage(error.message, 'تعذر تنفيذ عملية الوكالة.'), correlationId });
        return res.json({ ok: true, data, correlationId });
      }

      default:
        return res.status(400).json({ error: 'عملية الوكالة غير معروفة.', correlationId });
    }
  } catch (err) {
    return res.status(500).json({
      error: sanitizeDatabaseErrorMessage(
        err instanceof Error ? err.message : undefined,
        'حدث خطأ غير متوقع في الخادم.',
      ),
      correlationId,
    });
  }
}
