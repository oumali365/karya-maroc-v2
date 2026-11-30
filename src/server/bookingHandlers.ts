import crypto from 'node:crypto';
import {
  getClientIp,
  getCorrelationId,
  parseJsonBody,
  type ApiRequest,
  type ApiResponse,
} from './http.ts';
import { checkRateLimit } from './security.ts';
import { getSupabaseServiceClient } from './supabaseAdmin.ts';

const ALLOWED_RECEIPT_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
};

const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function handleReceiptUploadUrl(req: ApiRequest, res: ApiResponse) {
  const correlationId = getCorrelationId(req, res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`receipt-upload:${clientIp}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return res.status(429).json({
      error: `محاولات كثيرة متتالية. يرجى الانتظار ${rl.retryAfterSec} ثانية.`,
      correlationId,
    });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return res.status(503).json({
      notConfigured: true,
      error: 'متغيرات الخادم SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY غير مضبوطة بعد.',
    });
  }

  const body = parseJsonBody<{
    bookingId?: string;
    bookingCode?: string;
    contentType?: string;
    fileSize?: number;
  }>(req);

  const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
  const bookingCode = typeof body.bookingCode === 'string' ? body.bookingCode.trim().toUpperCase() : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType.trim().toLowerCase() : '';
  const fileSize = Number(body.fileSize || 0);

  if (!/^[0-9a-fA-F-]{36}$/.test(bookingId) || !/^KRY-[A-Z0-9]{4,12}$/.test(bookingCode)) {
    return res.status(400).json({ error: 'بيانات الحجز غير صالحة لرفع الوصل.', correlationId });
  }

  const ext = ALLOWED_RECEIPT_MIME_EXT[contentType];
  if (!ext) {
    return res.status(400).json({
      error: 'نوع الملف غير مدعوم. يُسمح فقط بـ JPG أو PNG أو PDF.',
      correlationId,
    });
  }

  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_RECEIPT_SIZE_BYTES) {
    return res.status(400).json({
      error: 'حجم ملف الوصل غير صالح (الحد الأقصى 5 ميجابايت).',
      correlationId,
    });
  }

  const { data: booking, error: fetchErr } = await supabase
    .from('bookings')
    .select('id, booking_code, status')
    .eq('id', bookingId)
    .maybeSingle();

  if (fetchErr || !booking || booking.booking_code.toUpperCase() !== bookingCode) {
    return res.status(404).json({ error: 'الحجز غير موجود أو الرمز غير مطابق.', correlationId });
  }

  if (!['pending_payment', 'payment_uploaded', 'rejected'].includes(booking.status)) {
    return res.status(409).json({
      error: 'لا يمكن رفع وصل دفع لهذا الحجز في مرحلته الحالية.',
      correlationId,
    });
  }

  const objectPath = `receipts/${bookingCode}/${crypto.randomUUID()}.${ext}`;
  const { data: signed, error: signErr } = await supabase.storage
    .from('payment-receipts')
    .createSignedUploadUrl(objectPath);

  if (signErr || !signed?.token || !signed?.signedUrl) {
    return res.status(500).json({
      error: 'تعذر تجهيز رابط الرفع الآمن، يرجى المحاولة مرة أخرى.',
      correlationId,
    });
  }

  return res.json({
    ok: true,
    path: objectPath,
    token: signed.token,
    signedUrl: signed.signedUrl,
    correlationId,
  });
}
