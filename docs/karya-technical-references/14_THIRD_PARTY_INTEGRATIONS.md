# 🔌 المرجع 14 — التكاملات الخارجية وواجهات الربط (Third-Party Integrations)

> **وثيقة رسمية مزدوجة:** تدقيق التكاملات الفعلية في المستودع + التصور الهندسي المستهدف (PLANNED Blueprint).

| البند | القيمة |
|---|---|
| **اسم الوثيقة** | التكاملات الخارجية وواجهات الربط |
| **رقم المرجع** | 14 (`docs/karya-technical-references/14_THIRD_PARTY_INTEGRATIONS.md`) |
| **الحالة** | 🟡 حالة مزدوجة: تدقيق التكاملات الفعلية + Blueprint مستهدف |
| **الجمهور** | المطورون · مهندسو البنية التحتية · مسؤولو الأمن · فريق التشغيل |
| **الغرض** | توثيق الحالة الفعلية لكل تكامل خارجي في مشروع Karya استناداً إلى الشيفرة المصدرية وإعدادات النشر وهجرات قاعدة البيانات فقط |
| **النطاق** | Supabase · Vercel · WhatsApp · خدمات الدفع والبنوك · الخرائط · البريد · التحليلات · AI |
| **تنبيه مرجعي** | تقرير الأدلة في المرجع [`20_ENGINEERING_EVIDENCE_COLLECTION.md`](./20_ENGINEERING_EVIDENCE_COLLECTION.md) ومصفوفة المرجع `05` يؤكدان أن حالة التشغيل في البيئة الحية لا تزال مصنفة كـ `UNVERIFIED`. |

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:---:|---|---|
| 0 | لوحة حالة التكاملات | 8 تكاملات بنسب الإنجاز |
| 1 | منهجية التصنيف | 5 حالات إلزامية |
| 2 | Supabase | DB · Auth · Storage · Realtime |
| 3 | Vercel | Hosting · Serverless · Cron |
| 4 | WhatsApp | `wa.me` يدوي + Cloud API مفقود |
| 5 | خدمات الدفع والبنوك | تحويل يدوي + بوابات مفقودة |
| 6 | الخرائط والموقع | GPS + Haversine فقط |
| 7 | البريد الإلكتروني | MISSING |
| 8 | التحليلات والمراقبة | داخلي فقط |
| 9 | الذكاء الاصطناعي | تعارض Metadata |
| 10 | متغيرات البيئة | 12 متغيراً |
| 11 | Fallback والاختبارات | Fail-Closed + 67 اختباراً |

---

## 0. 🚦 لوحة حالة التكاملات

> [!TIP]
> **8 تكاملات:** 1 IMPLEMENTED (Supabase) · 5 PARTIAL (Vercel · WhatsApp · الدفع · الخرائط · التحليلات) · 2 MISSING (البريد · AI) — **Supabase هو التكامل الوحيد المكتمل برمجياً**.

| # | التكامل | الحالة في الكود | البيئة الحية | الملخص |
|:---:|---|:---:|:---:|---|
| 1 | **Supabase** (DB, Auth, Storage, Realtime) | 🟢 IMPLEMENTED | ⚠️ UNVERIFIED | `@supabase/supabase-js ^2.119.0` · 0001..0010 + `seed.sql` · 2 Buckets · قناة `karya:booking-events` |
| 2 | **Vercel** (Hosting, Serverless, Cron) | 🟡 PARTIAL | ⚠️ UNVERIFIED | `vercel.json` (SPA + Cron كل 10د) · 14 مساراً في `api/` · كوكيز Partitioned · Rate Limit بالذاكرة |
| 3 | **WhatsApp** | 🟡 PARTIAL (`wa.me` فقط) | N/A (يدوي) | روابط `https://wa.me/...` فقط · غياب كامل لـ Meta Cloud API وOTP |
| 4 | **خدمات الدفع والبنوك** | 🟡 PARTIAL (تحويل يدوي) | ⚠️ UNVERIFIED | `platform_banks` (6 قنوات) · رفع وصولات موقّع · `payouts` · فجوات UI في 0007 · لا بوابات آلية |
| 5 | **الخرائط والموقع** | 🟡 PARTIAL (GPS + Haversine) | N/A | `navigator.geolocation` · `MOROCCAN_CITIES` · فرز المسافة · لا خرائط تفاعلية ولا PostGIS |
| 6 | **البريد الإلكتروني** | 🔴 MISSING | N/A | لا مكتبات بريد/SMTP · البريد مستخدم فقط في تسجيل دخول مشرفي `platform_admins` عبر Supabase Auth |
| 7 | **التحليلات والمراقبة** | 🟡 PARTIAL (داخلي) | ⚠️ UNVERIFIED | `/api/health` · `X-Correlation-Id` · `audit_logs` · `get_operational_metrics` · غياب Analytics/APM/Redis |
| 8 | **الذكاء الاصطناعي** | 🔴 MISSING (تعارض Metadata) | N/A | `metadata.json` يعلن `GEMINI_API` دون أي حزمة أو مفتاح أو استدعاء |

### 🎯 ملخص بصري

| الحالة | العدد | التكاملات |
|:---:|:---:|---|
| 🟢 **IMPLEMENTED** | 1 | Supabase |
| 🟡 **PARTIAL** | 5 | Vercel · WhatsApp · الدفع · الخرائط · التحليلات |
| 🔴 **MISSING** | 2 | البريد · AI |

> [!NOTE]
> **الفرق الجوهري:** Supabase هو التكامل **الوحيد المكتمل** — الباقي إما جزئي (يعتمد على تحويل يدوي أو روابط خارجية) أو غائب تماماً. هذا **طبيعي** لمنصة في مرحلة P4، لكنه يُبرز **أولوية Stage 4**: إغلاق فجوات Vercel (Rate Limit موزع) + WhatsApp Cloud API + بوابة دفع.

---

## 1. 🏷️ منهجية التصنيف الإلزامية

| الرمز | الحالة | الدلالة الهندسية |
|:---:|---|---|
| 🟢 | **IMPLEMENTED** | التكامل مبني ومربوط فعلياً في الشيفرة المصدرية وملفات الإعداد/SQL |
| 🟡 | **PARTIAL** | التكامل موجود جزئياً (روابط خارجية أو بنية عميل/SQL أولية دون ربط API خارجي) |
| 🔴 | **MISSING** | لا يوجد أي تنفيذ أو مكتبة أو استدعاء API |
| 🔵 | **PLANNED** | تصميم أو متطلب مستقبلي مقترح (Blueprint) |
| ⚠️ | **UNVERIFIED** | حالة التشغيل الحية في حسابات الاستضافة أو المفاتيح الإنتاجية |

---

## 2. 🗄️ Supabase

### 2.1 🟢 الحالة والأدلة الفعلية (IMPLEMENTED برمجياً / UNVERIFIED تشغيلياً)

#### الحزمة والاتصال في المتصفح

| البند | التفصيل |
|---|---|
| **الحزمة** | `@supabase/supabase-js ^2.119.0` |
| **متغيرات العميل** | `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` مع فحص صلاحية يمنع عناوين القوالب (`your-project`, `example.com`, `unconfigured`) |
| **Fail-Safe** | عند الغياب → `https://unconfigured.karya.invalid` · بيانات تجريبية محلية فقط في `!import.meta.env.PROD` |

#### الاتصال في الخادم

| البند | التفصيل |
|---|---|
| **الملف** | `src/server/supabaseAdmin.ts` |
| **المتغيرات** | `SUPABASE_URL` (أو `VITE_SUPABASE_URL` احتياطياً) + `SUPABASE_SERVICE_ROLE_KEY` |
| **الإعداد** | `persistSession: false` — لإدارة RPCs الإدارية وتوقيع روابط التخزين |
| **الاحتياطي** | `SUPABASE_ANON_KEY` كخيار بديل لـ `verify_admin_pin` |

#### قاعدة البيانات والأمان

| البند | التفصيل |
|---|---|
| **الإضافات** | `pgcrypto` (تجزئة/رموز/PINs) + `btree_gist` (منع تداخل الحجوزات) |
| **RLS** | 15 جدولاً (0003) · `REVOKE SELECT` عن `pin_hash`, `bank_rib`, `customer_refund_rib`, `recipient_rib`, `customer_access_token_hash` |
| **حصر الدوال الحرجة** | `transition_booking_status`, `settle_booking_internal`, `verify_admin_pin`, دوال `agency_*`/`admin_*`/الجلسات وCron — على `service_role` (`0008`, `0010`) |

#### التخزين (Storage Buckets)

| البكت | الوصول | الحد | الصيغ | آلية الرفع/القراءة |
|---|---|---|---|---|
| **`payment-receipts`** | 🔒 خاص (`public = false`) | 5MB | `image/jpeg`, `image/png`, `application/pdf` | رفع بـ `createSignedUploadUrl` عبر `/api/bookings/receipt-upload` · معاينة بـ `createSignedUrl` (90 ثانية) عبر `/api/admin/receipt-url` |
| **`car-photos`** | 🌐 عام (`public = true`) | 5MB | `image/jpeg`, `image/png`, `image/webp` | الكتابة والحذف محصوران بالإدارة (`service_role` أو `public.is_admin()`) |

#### المزامنة اللحظية (Realtime)

| البند | التفصيل |
|---|---|
| **الزناد** | `trg_bookings_broadcast_event` يرسل `booking_updated` (خالٍ من PII) إلى قناة `karya:booking-events` |
| **الاستقبال** | البوابات الثلاث + استطلاع احتياطي كل 25 ثانية |

#### المهام المجدولة داخل DB (pg_cron — اختياري/UNVERIFIED)

- `0006` تتضمن كتلة `DO $$` تسجل `karya-expire-pending-bookings` كل 10 دقائق **فقط إذا كانت `pg_cron` مثبتة**.

### 2.2 ⚠️ غير موثق ومطلوب مستقبلاً

| البند | الحالة |
|---|:---:|
| معرف مشروع Supabase الإنتاجي الفعلي | ⚠️ UNVERIFIED |
| سياسة النسخ الاحتياطي التلقائي واختبارات الاستعادة (RPO/RTO) | ⚠️ UNVERIFIED |
| إعدادات Connection Pooling (PgBouncer) | ⚠️ UNVERIFIED |
| تفعيل `pg_cron` فعلياً (أم Vercel Cron فقط) | ⚠️ UNVERIFIED |
| **متطلبات مستقبلية** | 🔵 PLANNED: Recovery Runbook · تدوير `SUPABASE_SERVICE_ROLE_KEY` دورياً · مراجعة Connection Pooling |

---

## 3. ☁️ Vercel

### 3.1 🟡 الحالة والأدلة الفعلية (PARTIAL في الإعدادات / UNVERIFIED في الاستضافة)

#### التوجيه والمهام المجدولة

| البند | التفصيل |
|---|---|
| **SPA Rewrite** | `/((?!api/|assets/|.*\..*).*) -> /index.html` |
| **Cron** | `*/10 * * * *` يستدعي `/api/cron/expire-bookings` |

#### نقاط الدخول Serverless (14 ملفاً في `/api/*`)

| الفئة | الملفات |
|---|---|
| **الإدارة** | `admin/{session,verify-pin,logout,dashboard,action,receipt-url}.ts` |
| **الوكالات** | `agency/{session,auth,logout,data,action}.ts` |
| **الحجوزات** | `bookings/receipt-upload.ts` |
| **Cron** | `cron/expire-bookings.ts` |
| **الصحة** | `health.ts` |

#### الكوكيز والتحقق

| البند | التفصيل |
|---|---|
| **كشف البيئة** | `VERCEL === '1'` + `x-forwarded-proto` + `x-forwarded-for` |
| **سمات الكوكي** | `Secure; SameSite=None; Partitioned` (للتوافق مع إطارات المعاينة وHTTPS) |
| **حماية Cron** | `Authorization: Bearer <CRON_SECRET>` + `safeSecretCompare` |

### 3.2 ⚠️ القيود التشغيلية والمتطلبات المستقبلية

| # | القيد | التفصيل | التوصية |
|:---:|---|---|---|
| 1 | **Rate Limit في الذاكرة** | `rateLimitStore` في `security.ts` — Map محلي داخل Lambda · لا يشارك عبر المثيلات · يُصفَّر عند Cold Start | 🔵 PLANNED: مخزن موزع (Upstash Redis) |
| 2 | **سر جلسة الإدارة** | غياب `ADMIN_SESSION_SECRET` → `crypto.randomBytes(32)` لكل Cold Start → تسجيل خروج عشوائي | 🔵 إلزام وجوده في الإنتاج دون قيمة افتراضية |
| 3 | **إعدادات Vercel الفعلية** | النطاقات · SSL · `maxDuration` · سجلات Cron | ⚠️ UNVERIFIED |
| 4 | **تنبيهات فشل Cron** | غير موجودة | 🔵 PLANNED |

---

## 4. 📱 WhatsApp

### 4.1 🟡 الحالة والأدلة الفعلية (PARTIAL — روابط `wa.me` يدوية فقط)

| البند | التفصيل |
|---|---|
| **زر الدعم العائم** | `FloatingWhatsAppButton.tsx` + `Footer.tsx` — يبنيان `https://wa.me/${phone}?text=...` باستخدام `VITE_SUPPORT_WHATSAPP` (افتراضي `0772865632` → `212772865632`) |
| **إشعار الوكالة من الإدارة** | `AdminConsole.tsx` — `buildAgencyWhatsAppUrl` ينشئ رابط `wa.me` برسالة عربية منسقة (تفاصيل الحجز · الضمانة · بيانات العميل · المبلغ المتبقي 90%) يفتحها المشرف ويرسلها يدوياً |

### 4.2 🔴 المفقود والمتطلبات المستقبلية (MISSING / PLANNED — Meta WhatsApp Cloud API)

#### ما هو مفقود حالياً

| البند | الحالة |
|---|:---:|
| مكتبات مراسلة في `package.json` | 🔴 MISSING |
| `WHATSAPP_ACCESS_TOKEN` في `.env.example` | 🔴 MISSING |
| Webhooks لاستقبال حالات التسليم | 🔴 MISSING |
| قوالب معتمدة من Meta | 🔴 MISSING |
| نظام WhatsApp OTP للتحقق من الأرقام | 🔴 MISSING |

#### متطلبات وضوابط التنفيذ المستقبلي (PLANNED)

| # | الضابط |
|:---:|---|
| 1 | حصر استدعاءات Meta Graph API في الخادم فقط باستخدام System User Token مخزن كسر خادمي مع خطة تدوير رموز |
| 2 | قوالب رسائل معتمدة من Meta لأحداث: OTP (بصلاحية قصيرة وسقف محاولات) · إشعارات الحجز · استعادة PIN المؤقت · تذكيرات الإرجاع |
| 3 | التعامل مع أخطاء Meta الدائمة مقابل المؤقتة · تطبيق Exponential Backoff with Jitter عند رمز `#130429` |
| 4 | التحقق التوقيعي من Webhooks عند تفعيل مراقبة حالة الرسائل |
| 5 | Fallback: عدم تعطيل مسار الحجز الأساسي عند تعطل الإشعارات غير الحرجة |

---

## 5. 💳 خدمات الدفع والبنوك

### 5.1 🟡 الحالة والأدلة الفعلية (PARTIAL — تحويلات يدوية دون بوابات إلكترونية)

| البند | التفصيل |
|---|---|
| **بنوك المنصة** | `platform_banks` (0001, 0007, `seed.sql`) — 6 حسابات تجريبية: CIH · ATTIJARI · BMCE · BP · BMCI · CASHPLUS |
| **واجهة الدفع للعميل** | `BankTransferCheckout.tsx`: ملخص 5 أسطر · بطاقات البنوك مع نسخ RIB · رفع وصل (JPG/PNG/PDF ≤ 5MB) |
| **سجل الاستردادات** | `payouts` + `0007`: `customer_refund` · `bank_transfer_reference` · `bookings_settlement_equation_check` (`retained + refunded = commission`) |
| **سياسة قبول مرجع الاسترداد** | حساب بنكي (8..34 خانة) أو رقم هاتف مغربي (06/07) — لمرونة CashPlus أو البنوك (المرجع 07 و`MyBookingsView.tsx`) |

#### ⚠️ فجوات التنفيذ بين الخادم والواجهة

| # | الفجوة |
|:---:|---|
| 1 | أعمدة `transfer_reference`, `sender_account_name`, `transfer_channel_type`, وفهرس `uniq_booking_bank_transfer_ref` **مضافة في SQL 0007** وتُعرض في لوحة الإدارة — لكن `BookingModal.tsx` **لا يرسلها** بعد |
| 2 | بيانات حساب الوكالة البنكي (`agencies.bank_name`, `agencies.bank_rib`) **غير مستخدمة** — لأن الوكالة تحصل 90% مباشرة من العميل (بينما إدارة بنوك المنصة `AdminPlatformBanksManager` ورفض الوصولات ومرجع صرف الاسترجاع `bankTransferReference` كلها منفذة بالكامل في لوحة الإدارة) |

### 5.2 🔴 المفقود والمتطلبات المستقبلية (MISSING / PLANNED)

#### ما هو مفقود حالياً

| البند | الحالة |
|---|:---:|
| بوابات الدفع الإلكتروني بالبطاقات (CMI · Stripe · Payzone) | 🔴 MISSING |
| ربط APIs بنكية مباشرة للتحقق اللحظي من الرصيد | 🔴 MISSING |
| التحويلات البنكية الآلية للاستردادات | 🔴 MISSING |
| محلل ملفات التسوية البنكية بصيغة CFONB | 🔴 MISSING |

#### متطلبات مستقبلية (PLANNED)

| # | المتطلب |
|:---:|---|
| 1 | التحقق الصارم من سلامة الملفات ومنع إعادة الاستيراد (`Idempotency`) |
| 2 | عزل المحلل سطراً بسطر |
| 3 | تأمين التحقق من RIB الوكالات بمراجعة إدارية مسبقة |
| 4 | توفير مسار التحويل اليدوي كخطة بديلة (Fallback) عند تعطل بوابة الدفع الإلكتروني |

---

## 6. 🗺️ الخرائط والموقع الجغرافي

### 6.1 🟡 الحالة والأدلة الفعلية (PARTIAL — GPS + Haversine فقط)

| البند | التفصيل |
|---|---|
| **صلاحية المتصفح** | `metadata.json`: `"requestFramePermissions": ["geolocation"]` |
| **التقاط الموقع** | `BookingModal.tsx` و`AgencyPortal.tsx` — `navigator.geolocation.getCurrentPosition` |
| **المدن المغربية** | `MOROCCAN_CITIES` (12 مدينة) + `findNearestMoroccanCity` (Haversine) في `supabase.ts` |
| **البحث الخادمي** | `get_nearby_cars` (0004) — تحسب `distance_km` بـ Haversine وترتب النتائج |

#### ⚠️ ملاحظة تقنية دقيقة (PARTIAL)

| الملاحظة | التفصيل |
|---|---|
| **`p_radius_km`** | تقبل الدالة المعامل (افتراضي 50 كم في SQL · 80 كم في `CustomerPortal.tsx`) — لكن `WHERE` **لا يطبق تصفية بنصف القطر فعلياً** · يكتفي بمطابقة اسم المدينة نصياً: `LOWER(c.city) = LOWER(p_city)` |

### 6.2 🔴 المفقود والمتطلبات المستقبلية

#### ما هو مفقود حالياً

| البند | الحالة |
|---|:---:|
| مكتبات خرائط تفاعلية (Google Maps · Mapbox · Leaflet) | 🔴 MISSING |
| إكمال تلقائي للعناوين (Geocoding/Reverse Geocoding) | 🔴 MISSING |
| امتداد PostGIS | 🔴 MISSING |
| تكامل مع أجهزة تتبع المركبات (Teltonika · Concox · Flespi) | 🔴 MISSING |

#### متطلبات مستقبلية (PLANNED)

| # | المتطلب |
|:---:|---|
| 1 | تفعيل تصفية فعلية بنصف القطر (`distance_km <= p_radius_km`) أو PostGIS للبحث عبر المدن المتجاورة |
| 2 | دمج خريطة تفاعلية لاختيار نقطة التسليم بدلاً من النص الحر (`pickup_location`) |
| 3 | تقييم ربط أجهزة GPS في المراحل المتقدمة للأسطول |

---

## 7. 📧 البريد الإلكتروني

### 7.1 🔴 الحالة والأدلة الفعلية (MISSING لإرسال الرسائل)

| البند | التفصيل |
|---|---|
| **مزود البريد** | لا `resend`/`nodemailer`/`sendgrid`/`postmark` · لا إعدادات SMTP · لا `.env.example` |
| **الظهور المحدود** | تسجيل دخول المسؤول عبر Supabase Auth (`platform_admins.email`) · عمود `bookings.customer_email` موجود (0001) لكن **غير مستخدم** في `BookingModal.tsx` · تسجيل الوكالات يعتمد على الهاتف + PIN |
| **الحالة** | 🔴 MISSING |

### 7.2 🔵 المتطلبات المستقبلية (PLANNED)

| # | المتطلب |
|:---:|---|
| 1 | اختيار مزود بريد معاملات (Resend/Postmark عبر API خادمي) |
| 2 | إعداد سجلات النطاق (SPF · DKIM · DMARC) |
| 3 | إرسال إيصالات تأكيد الحجز وإشعارات الاسترداد والفواتير عند جمع البريد اختيارياً أو إلزامياً |

---

## 8. 📊 التحليلات والمراقبة

### 8.1 🟡 الحالة والأدلة الفعلية (PARTIAL — داخلية فقط)

| البند | التفصيل |
|---|---|
| **`/api/health`** | `{ status: 'ok', service: 'karya-morocco-spa', timestamp }` — **لا يفحص اتصال Supabase** |
| **`X-Correlation-Id`** | `getCorrelationId` (UUID أو التحقق من الترويسة الواردة) + `X-Content-Type-Options: nosniff` + `Referrer-Policy: strict-origin-when-cross-origin` |
| **`audit_logs` + `booking_status_history`** | تسجيل حركات الحجوزات والوكالات والإدارة مع `correlation_id` (مستخدم جزئياً في `transition_booking_status` · **لم يُمرَّر دائماً من `adminHandlers.ts`**) |
| **`get_operational_metrics()`** | 5 مؤشرات: `pending_receipts_over_15m` · `pending_actions_over_30m` · `stale_drafts_to_expire` · `open_complaints` · `pending_payouts` — شارة تنبيه في لوحة الإدارة |

### 8.2 🔴 المفقود والمتطلبات المستقبلية

#### ما هو مفقود حالياً

| البند | الحالة |
|---|:---:|
| أدوات تحليلات المنتج/الزوار (PostHog · Plausible · GA4 · Search Console) | 🔴 MISSING |
| أدوات تتبع أخطاء أو APM (Sentry · Datadog · Logtail) | 🔴 MISSING |
| سجلات مهيكلة (Structured JSON Logging) مركزية | 🔴 MISSING |
| تنبيهات آلية للخادم خارج واجهة الإدارة | 🔴 MISSING |
| جدول `system_events` المقترح في المراجع التخطيطية | 🔴 MISSING |

#### متطلبات مستقبلية (PLANNED)

| # | المتطلب |
|:---:|---|
| 1 | دمج تتبع الأخطاء (Sentry) بمشاركة `X-Correlation-Id` وتنقيح PII |
| 2 | ربط تحليلات مسار التحويل (Funnel Analytics) محترمة للخصوصية |
| 3 | إطلاق تنبيهات فورية عند تعطل `/api/cron/expire-bookings` أو ارتفاع أخطاء 5xx |

---

## 9. 🤖 تكاملات الذكاء الاصطناعي (AI)

### 9.1 🔴 الحالة والأدلة الفعلية (MISSING مع إعلان غير مطابق)

| البند | التفصيل |
|---|---|
| **الإعلان في `metadata.json:5`** | `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]` |
| **الواقع الفعلي** | لا `@google/genai` في `package.json` · لا `GEMINI_API_KEY` في `.env.example` · لا استدعاءات نماذج أو OCR أو توصيات أو مساعدين أذكياء في `src/`, `api/`, `server.ts` |
| **الحالة** | 🔴 MISSING — مع ضرورة تحديث `metadata.json` أو استكماله بتنفيذ فعلي خادمي حسب قرار المنتج |

### 9.2 🔵 المتطلبات المستقبلية (PLANNED)

| # | المتطلب |
|:---:|---|
| 1 | أي دمج مستقبلي لـ Gemini أو OCR لقراءة وصولات التحويل أو مراجعة جودة الأسعار — **يعمل حصراً عبر مسارات الخادم** (`/api/*`) دون تعريض مفاتيح API في المتصفح |
| 2 | إبقاء القرار المالي النهائي تحت مراجعة وتأكيد بشري/خادمي صارم |

---

## 10. 🔑 مصفوفة متغيرات البيئة الفعلية

| المتغير | النطاق | الحالة | الغرض الفعلي |
|---|:---:|:---:|---|
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | عميل (عام) | 🟢 IMPLEMENTED | اتصال المتصفح بـ Supabase تحت حماية RLS |
| `VITE_SUPPORT_WHATSAPP` | عميل (عام) | 🟢 IMPLEMENTED | رقم الواتساب لدعم العملاء (افتراضي `0772865632`) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` | خادم (سري جداً) | 🟢 IMPLEMENTED | تنفيذ RPCs الإدارة والوكالات وإصدار روابط Storage الموقعة |
| `ADMIN_PIN` | خادم (سري) | 🟢 IMPLEMENTED | التحقق من دخول لوحة الإدارة (مع احتياطي `verify_admin_pin`) |
| `ADMIN_SESSION_SECRET` | خادم (سري) | 🟢 IMPLEMENTED / 🔴 حساس | توقيع HMAC لجلسات الإدارة والوكالات — **يتولد عشوائياً إن غاب!** |
| `CRON_SECRET` | خادم (سري) | 🟢 IMPLEMENTED | حماية مسار `/api/cron/expire-bookings` |
| `WHATSAPP_*` / `GEMINI_API_KEY` / `SMTP_*` / `SENTRY_DSN` | خادم (مستقبلي) | 🔴 MISSING | تُضاف عند تفعيل تكاملاتها |

---

## 11. 🛡️ Fallback والاختبارات

### 11.1 🟢 ما هو منفذ (IMPLEMENTED / PARTIAL)

| البند | التفصيل |
|---|---|
| **Fail-Safe Supabase** | غياب إعدادات Supabase في الإنتاج → `isSupabaseConfigured = false` → الواجهة تتجنب البيانات التجريبية وتعرض رسائل خطأ عربية دون كشف الأسرار · خادمياً 503 `notConfigured` |
| **منع التكرار** | `idempotency_keys` لـ: `create_booking`, `submit_payment_receipt`, `request_full_refund`, `admin_verify_payment`, `admin_mark_payout_sent` |
| **الاختبارات** | `src/lib/__tests__/*` (`vitest`) — 67 اختباراً للسياسات والأمان والكتالوج والواجهات المالية والـ Cron والتحقق النصي من بنية `0001..0010` |
| **⚠️ فجوة** | **تغيب تماماً اختبارات التكامل الحية** (Integration/E2E) مع Supabase أو Vercel Cron أو أي مزود خارجي · نتائج تشغيل الاختبارات في هذه البيئة **UNVERIFIED** |

### 11.2 🔵 متطلبات مستقبلية (PLANNED)

| # | المتطلب |
|:---:|---|
| 1 | اعتماد نمط قاطع الدائرة (Circuit Breaker) |
| 2 | مهل انتظار صارمة (Strict Timeouts) للاتصالات الخارجية |
| 3 | اختبارات تكامل شاملة مع محاكاة الأعطال |
| 4 | فحص الأسرار الآلي (Secret Scanning) |
| 5 | تعميق فحص `/api/health` ليشمل جاهزية الاتصال الخادمي عند الطلب المصرح به |

---

> **حالة الوثيقة:** 🟡 **حالة مزدوجة** — تدقيق التكاملات الفعلية (IMPLEMENTED / PARTIAL / MISSING) + Blueprint مستهدف (PLANNED).
> **مصدر الحقيقة:** `package.json` · `vercel.json` · `.env.example` · `supabase/migrations/` · `src/server/` · `src/lib/supabase.ts` · `metadata.json`.
> **ملاحظة:** **Supabase هو التكامل الوحيد المكتمل برمجياً**. الباقي إما جزئي (Vercel · WhatsApp · الدفع · الخرائط · التحليلات) أو غائب (البريد · AI). **أولوية Stage 4:** إغلاق فجوات Vercel (Rate Limit موزع + `ADMIN_SESSION_SECRET` إلزامي) + WhatsApp Cloud API + بوابة دفع.