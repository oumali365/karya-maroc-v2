# البنية الهندسية الجديدة لمنصة Karya

توثق هذه الوثيقة المعمارية النهائية لمنصة **Karya** بعد إعادة البناء لتأمين الحجوزات، الجلسات الخادمية، التخزين الخاص، والتزامن اللحظي على **Vercel / Node.js** مع **Supabase PostgreSQL**.

---

## 1. المبادئ والثوابت الحاكمة (Invariants)
* **تقسيم الدفع:** **10%** عربون تأكيد عبر المنصة و**90%** تُدفع مباشرة للوكالة عند الاستلام وتوقيع العقد.
* **سقف الضمانة المالية:** الفئات المعتمدة فقط `0 / 1000 / 2000 / 3000 DH` بحد أقصى **3000 درهم**، ومنع شيك الضمان (`allow_check_guarantee = false`).
* **ضوابط الأهلية والمدة:** مدة الكراء من **3 إلى 90 يوماً**، وأقدمية رخصة السياقة لا تقل عن **سنتين (24 شهراً)**.
* **حماية بيانات الزبون (PII Masking):** إخفاء هاتف الزبون وبياناته المباشرة عن الوكالة قبل التحقق من الدفع (`payment_verified` إلى `rental_in_progress`).
* **الرفض الآمن (Fail-Closed):** في بيئة الإنتاج (`PROD`) لا تُعرض سيارات تجريبية وهمية ولا تُقبل حالات نجاح محلية دون تأكيد قاعدة البيانات.

---

## 2. طبقات النظام ومسار البيانات

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ الواجهة الأمامية (React 19 + Vite + Tailwind CSS) — src/components/*   │
│  • الزبون: بحث GPS، حجز ذري، رفع وصل عبر Signed URL، تتبع ?track=      │
│  • الوكالة: إدارة الأسطول والحجوزات عبر جلسة خادمية                    │
│  • الإدارة: مراجعة الوصولات والشكاوى والتحويلات والكتالوج               │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │ Public RPCs & Non-PII Broadcast         │ Protected HTTP API (/api/*)
                ▼                                         ▼
┌───────────────────────────────┐        ┌────────────────────────────────┐
│  Supabase Client (anon)       │        │ طبقة الخادم (Node / Vercel)    │
│  • get_nearby_cars            │        │  • server.ts (Express + Vite)  │
│  • create_booking             │        │  • api/**/*.ts (14 Serverless) │
│  • submit_payment_receipt     │        │  • src/server/* (7 وحدات)      │
│  • تتبع الحجز والشكاوى       │        │  • توقيع HMAC + Service Role   │
└───────────────┬───────────────┘        └────────────────┬───────────────┘
                │                                         │
                └────────────────────┬────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ قاعدة البيانات والتخزين — Supabase (migrations/0001..0008 + seed.sql)    │
│  • 15 جدولاً + 65 دالة/RPC + 29 سياسة RLS + 9 Triggers                  │
│  • قفل ذري FOR UPDATE + قيد EXCLUDE USING gist (btree_gist)             │
│  • محرك الحالات الموحد transition_booking_status + سجل التدقيق          │
│  • حاوية payment-receipts خاصة (public = false) + حاوية car-photos     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. هيكلة الملفات

### أ. طبقة الخادم المشتركة ونقاط الـ API
تعمل جميع المسارات عبر منطق مشترك في `src/server/` يخدم كلاً من التشغيل المحلي/الخادم (`server.ts`) ووظائف Vercel Serverless (`api/**/*.ts`):

| الوحدة / المسار | الدور الهندسي |
|---|---|
| `server.ts` | خادم Express موحد للتطوير (`tsx server.ts`) والإنتاج (`node server.ts` على المنفذ `3000`). |
| `src/server/security.ts` | التحقق من جلسات الإدارة (HMAC-SHA256 HttpOnly Cookie + Bearer)، وجلسات الوكالات، وتقييد المعدل (Rate Limiting)، وفحص أصل الطلب. |
| `src/server/supabaseAdmin.ts` | عميل Supabase الخادمي عبر `SUPABASE_SERVICE_ROLE_KEY`. |
| `src/server/http.ts` | تجريد موحد لكائنات `ApiRequest` / `ApiResponse` بين Express وVercel. |
| `src/server/bookingHandlers.ts` | `POST /api/bookings/receipt-upload` — التحقق من الحجز وإصدار Signed Upload URL للحاوية الخاصة `payment-receipts`. |
| `src/server/adminHandlers.ts` | مسارات الإدارة: `session`, `verify-pin`, `logout`, `dashboard`, `action`, `receipt-url` (روابط معاينة مؤقتة لـ 90 ثانية). |
| `src/server/agencyHandlers.ts` | مسارات الوكالة: `session`, `auth`, `logout`, `data`, `action` (مع تخزين `token_hash` في `agency_sessions`). |
| `src/server/cronHandlers.ts` | `GET/POST /api/cron/expire-bookings` — تنظيف مسودات `pending_payment` المنتهية (محمي بـ `CRON_SECRET`). |
| `api/health.ts` | فحص جاهزية الخادم `GET /api/health`. |

> **العدد الكلي لنقاط الـ API:** 14 نقطة في `api/` (`admin/*`، `agency/*`، `bookings/receipt-upload`، `cron/expire-bookings`، `health`).

### ب. قاعدة البيانات والترحيلات (`supabase/`)
المرجع الوحيد لبناء قاعدة البيانات هو تسلسل الترحيلات في `supabase/migrations/` متبوعاً بملف `supabase/seed.sql`:

| الملف | المسؤولية |
|---|---|
| `0001_extensions_and_core_tables.sql` | تفعيل `pgcrypto` و`btree_gist`، إنشاء الـ 15 جدولاً، الفهارس، وقيد `EXCLUDE USING gist` على `tstzrange(delivery_at, return_at, '[)')` لمنع التداخل الزمني للحجوزات النشطة. |
| `0002_triggers_and_lifecycle_engine.sql` | حساب `return_at`، تجميد `deposit_policy_snapshot`، حماية جدول `bookings` (`guard_booking_update`)، صلاحيات `is_admin_or_pin` (شاملة `service_role`)، ومحرك الحالات `transition_booking_status` مع `audit_logs`. |
| `0003_rls_and_storage_hardening.sql` | تفعيل RLS (29 سياسة)، حجب الأعمدة الحساسة (`REVOKE SELECT` على `pin_hash` و`bank_*` وهواتف الوكالات لـ `anon`)، تهيئة حاوية `payment-receipts` كـ **خاصة (`public = false`)** وحاوية `car-photos` بحذف مقصور على الإدارة/الخادم. |
| `0004_public_and_customer_rpcs.sql` | دوال البحث والحجز الذري (`get_nearby_cars`, `create_booking` مع `FOR UPDATE OF c`، `submit_payment_receipt`, `cancel_pending_booking`, استرجاع الحجوزات بالهاتف أو `customer_access_token`, الشكاوى والتقييمات). |
| `0005_agency_session_and_admin_rpcs.sql` | مصادقة الوكالة وجلساتها (`agency_sessions`) وجميع دوال `agency_*` و`admin_*` وتدقيق حجب حذف السيارات/الحسابات أثناء الحجوزات أو المسودات النشطة. |
| `0006_realtime_and_cron_jobs.sql` | بث إشعارات تغير الحالة غير الحاملة لبيانات شخصية، دالة `expire_stale_pending_bookings`، ومؤشرات التشغيل `get_operational_metrics`. |
| `0007_financial_hardening.sql` | حظر تكرار مراجع التحويل البنكي، معادلة صيانة أموال العمولات والنزاعات، قنوات وبنوك المنصة المتعددة، والإتمام التلقائي للكراء المعار بعد 48 ساعة. |
| `0008_security_and_rls_verification.sql` | حظر استدعاء الدوال الداخلية من `PUBLIC` وحصرها في `service_role` للتحصين الأمني التام. |
| `seed.sql` | بيانات التأسيس الأولية للمدن المغربية، البنوك، الإعدادات الافتراضية، والكتالوج الأساسي (15 موديلاً). |

### ج. الواجهة الأمامية (`src/`)
* **المكتبات الأساسية (`src/lib/`):**
  * `supabase.ts`: عميل المتصفح الآمن (بدون أي مفاتيح احتياطية قديمة؛ يفرض `unconfigured.karya.invalid` عند غياب المتغيرات)، وحساب المسافات والمدن.
  * `adminAuth.ts`: التواصل مع `/api/admin/*` عبر HttpOnly Cookie وتمرير رمز الذاكرة عند اللزوم دون لمس `localStorage` أو `sessionStorage`.
  * `bookingPolicy.ts`: حساب التقسيم (10% / 90%)، التحقق من الضمانة، أقدمية الرخصة (24 شهراً)، وحفظ آخر حجوزات الزبون وروابط التتبع.
  * `useKaryaRealtimeSync.ts`: الاشتراك في قناة Broadcast (`karya:booking-events`) + المزامنة عند التركيز (`focus`/`visibilitychange`) + Smart Polling كل 25 ثانية.
  * `agencyGrouping.ts` و`imageCompression.ts`: تجميع العروض حسب الوكالة وضغط الصور قبل الرفع.
* **المكونات (`src/components/` — 14 مكوّناً):**
  * بوابة العميل: `CustomerPortal.tsx`, `CitySelector.tsx`, `AgencyGroupList.tsx`, `CarOfferCard.tsx`, `CarImage.tsx`, `BookingModal.tsx`, `BankTransferCheckout.tsx`, `BankLogo.tsx`, `MyBookingsView.tsx`, `FaqSection.tsx`, `FloatingWhatsAppButton.tsx`.
  * بوابة الوكالة: `AgencyPortal.tsx`.
  * لوحة الإدارة: `AdminConsole.tsx`, `AdminPinModal.tsx`.
* **الاختبارات الآلية (`src/lib/__tests__/karyaPolicyAndSecurity.test.ts`):**
  * 22 اختباراً آلياً للتحقق من سياسات التسعير والأهلية، تسلسل الترحيلات، وجود أقفال التزامن وRLS، وخلو المتصفح من رموز الدخول والروابط القديمة.

---

## 4. دورة حياة الحجز (State Machine — 14 حالة)
تُدار جميع الانتقالات عبر `public.transition_booking_status(...)`:
* `pending_payment` ← `payment_uploaded` | `cancelled` (تُلغى تلقائياً بعد ساعتين عبر Cron إذا لم يُرفع وصل).
* `payment_uploaded` ← `payment_verified` | `confirmed` | `rejected` | `refund_requested` | `cancelled`.
* `payment_verified` ← `confirmed` | `ready_for_pickup` | `car_delivered` | `rejected` | `refund_requested` | `disputed` | `cancelled`.
* `confirmed` ← `ready_for_pickup` | `car_delivered` | `rejected` | `refund_requested` | `disputed` | `cancelled`.
* `ready_for_pickup` ← `car_delivered` | `disputed` | `refund_requested` | `cancelled`.
* `car_delivered` ← `rental_in_progress` | `returned` | `completed` | `disputed`.
* `rental_in_progress` ← `returned` | `completed` | `disputed`.
* `returned` ← `completed` | `disputed`.
* `completed` ← `disputed` (حالة مغلقة باستثناء فتح نزاع لاحق).
* `rejected` ← `payment_verified` (عند إعادة التعيين لوكالة بديلة) | `refund_requested` | `refunded`.
* `refund_requested` ← `refunded` | `payment_verified` | `disputed`.
* `disputed` ← `completed` | `refund_requested` | `refunded` | `cancelled`.
* الحالات النهائية المغلقة: `refunded` و`cancelled`.

---

## 5. خارطة طريق ومراحل بناء المنصة (Comprehensive Build Stages Table)

يوضح الجدول أدناه المراحل الهندسية للبناء، حالتها الفعلية، ما تم إنجازه، المتبقي، والاعتماديات:

| المرحلة | الوصف | الحالة الحالية | ما تم إنجازه | المتبقي | الاعتماديات |
|---|---|---|---|---|---|
| **المرحلة 0: الأساس الجذري وقاعدة البيانات** | تهيئة الجداول الـ 15، ملحقات `btree_gist`/`pgcrypto`، قيود الاستبعاد، وسياسات RLS. | منجزة بالكامل (100%) | ترحيلات `0001` إلى `0008` وملف `seed.sql` مع 5 اختبارات SQL. | التنفيذ الميداني على مشروع Supabase الإنتاجي. | لا توجد (الأساس). |
| **المرحلة 1: طبقة الخادم ومعالجات API** | بناء خادم Express ومسارات Vercel Serverless (14 نقطة API) مع جلسات HMAC وحماية CSRF. | منجزة بالكامل (100%) | `server.ts` ومجلد `api/` ووحدات `src/server/`. | ربط متغيرات البيئة السرية بالاستضافة. | المرحلة 0 (قاعدة البيانات). |
| **المرحلة 2: بوابة العملاء، الوكالات، والإدارة** | تطوير واجهات المستخدمين (العملاء، الوكالات، الإدارة) مع البحث الجغرافي والتحقق من الحجوزات والدفع. | منجزة بالكامل (100%) | مكونات `CustomerPortal`, `AgencyPortal`, `AdminConsole` ورفع الإيصالات الآمن. | اختبارات قبول المستخدم الحي (E2E). | المرحلة 1 (API). |
| **المرحلة 3: التحصين المالي والمحاسبي والتدقيق** | تفعيل تسوية النزاعات، منع تكرار التحويلات، رفض الوصولات الإداري، ومعادلة 10% / 90%. | منجزة برمجياً (100%) | ترحيل `0007` وتحديثات لوحة الإدارة والتحقق. | إدخال أرقام الحسابات البنكية الفعلية من قبل الإدارة. | المرحلة 0 و 1. |
| **المرحلة 4: المزامنة اللحظية والأمان المتقدم** | تفعيل Broadcast للحجوزات، Smart Polling، وتقييد محدد المعدل (Rate Limiting). | منجزة محلياً (100%) | `useKaryaRealtimeSync.ts` و`0008_security_and_rls_verification.sql`. | ربط Redis الموزع عند الحاجة للحمولات الفائقة. | المرحلة 1. |
| **المرحلة 5 (مستقبلية): العقود الرقمية والتتبع الذكي** | توليد عقود PDF رقمية، توقيع باللمس، فحص الصور بـ EXIF GPS، والربط مع أنظمة التتبع. | غير مبدومة / مرتقبة | توثيق المواصفات الهندسية والتصميمية في المراجع. | التطوير والتنفيذ المستقبلي بحسب الطلب. | استقرار المراحل 0 إلى 4 بالكامل. |

---

## 6. متغيرات البيئة المطلوبة للنشر

```env
# إعدادات الواجهة الأمامية (Vite)
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_SUPPORT_WHATSAPP=

# إعدادات الخادم (Serverless / Express)
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_PIN=
ADMIN_SESSION_SECRET=
CRON_SECRET=
```

---

## 7. أوامر التشغيل والفحص
* `npm run dev` — تشغيل خادم التطوير (`tsx server.ts` على المنفذ `3000`).
* `npm run lint` — فحص TypeScript (`tsc --noEmit`).
* `npm test` — تشغيل اختبارات السياسات والأمان (`vitest run`).
* `npm run build` — بناء حزمة الإنتاج (`vite build`).
* `npm start` — تشغيل خادم الإنتاج (`NODE_ENV=production node server.ts`).
