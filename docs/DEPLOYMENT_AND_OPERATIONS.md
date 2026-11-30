# دليل النشر والتشغيل — Karya

يوضح هذا الدليل الخطوات العملية لتهيئة مشروع **Supabase** الجديد ونشر التطبيق على **Vercel** أو **Node.js 22+**.

---

## 1. إعداد قاعدة بيانات Supabase الجديدة
1. إنشاء مشروع Supabase جديد ومستقل.
2. تنفيذ ملفات الترحيل بالترتيب من `supabase/migrations/`:
   * `0001_extensions_and_core_tables.sql`
   * `0002_triggers_and_lifecycle_engine.sql`
   * `0003_rls_and_storage_hardening.sql`
   * `0004_public_and_customer_rpcs.sql`
   * `0005_agency_session_and_admin_rpcs.sql`
   * `0006_realtime_and_cron_jobs.sql`
   * `0007_financial_hardening.sql`
   * `0008_security_and_rls_verification.sql`
3. تنفيذ `supabase/seed.sql` لتعبئة المدن، الإعدادات الافتراضية، البنوك، والكتالوج الأساسي.
4. **مهم جداً قبل استقبال أول تحويل:** تحديث أرقام الحسابات التجريبية (العمود `rib` / رقم الحساب) في جدول `public.platform_banks` وتفعيل الحسابات الحقيقية من لوحة الإدارة.
5. إضافة سجل المدير الرئيسي في `public.platform_admins` (البريد الإلكتروني أو `user_id` عند استخدام دخول Supabase).

---

## 2. متغيرات البيئة المطلوبة (Environment Variables)

```env
# متغيرات الواجهة الأمامية (Vite)
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
VITE_SUPPORT_WHATSAPP=0772865632

# متغيرات الخادم (Vercel Serverless / Express)
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
ADMIN_PIN=<strong-admin-pin>
ADMIN_SESSION_SECRET=<random-64-char-hex-secret>
AGENCY_SESSION_SECRET=<random-64-char-hex-secret>
CRON_SECRET=<random-cron-bearer-secret>
```

---

## 3. النشر على Vercel أو خادم Node.js
* **على Vercel:**
  * يقرأ `vercel.json` إعادة توجيه مسارات الـ SPA إلى `/index.html` مع استثناء `/api/*` و`/assets/*`.
  * يشغّل Vercel Cron مسار `/api/cron/expire-bookings` كل 10 دقائق (`*/10 * * * *`) — يلزم ضبط `CRON_SECRET` في إعدادات المشروع على Vercel.
* **على خادم Node.js (22+):**
  * البناء: `npm run build`
  * التشغيل الإنتاجي: `npm start` (`NODE_ENV=production node server.ts` على المنفذ `3000`).

---

## 4. بوابة القبول قبل الإطلاق الفعلي (Pre-Launch Checklist)
1. التحقق من استجابة `/api/health` (`200 OK`) و`/api/admin/session`.
2. اختبار حجزين متزامنين على نفس السيارة ونفس التاريخ والتأكد من قبول واحد ورفض الآخر.
3. اختبار رفع وصل الدفع والتأكد من فشل الوصول المباشر لحاوية `payment-receipts` بدون Signed URL، ونجاح المعاينة عبر لوحة الإدارة.
4. اختبار دورة الحجز الكاملة (العميل ← الإدارة ← الوكالة) والتأكد من وصول التحديثات لحظياً واختفاء مسودة الدفع المنتهية عبر Cron.
5. التأكد من خلو المتصفح (`localStorage` / `sessionStorage`) وحزمة `dist/` من أي أسرار أو رموز `PIN`.
