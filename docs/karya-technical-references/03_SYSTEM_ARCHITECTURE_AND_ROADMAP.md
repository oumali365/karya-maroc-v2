# 🏗️ البنية الهندسية وخارطة النظام — منصة Karya

> **الوثيقة المعمارية النهائية** بعد إعادة البناء والتحصين — لتأمين الحجوزات، الجلسات الخادمية، التخزين الخاص، والتزامن اللحظي على **Vercel / Node.js** مع **Supabase PostgreSQL**، محدثة مع الترحيلين `0009` و`0010` ومرونة مهام Cron وإدارة المالية.

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>✅ معتمد</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>1.2</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-03</code></td></tr>
<tr><td><b>مصدر الحقيقة</b></td><td colspan="3">الكود الفعلي: <code>migrations/0001..0010</code> · <code>src/server/*</code> · <code>api/*</code> · <code>src/components/* (20 مكوناً)</code> · <code>67 اختباراً ناجحاً</code></td></tr>
</table>

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:-:|:------|:------|
| [1](#1-المبادئ-والثوابت-الحاكمة) | الثوابت الحاكمة | 5 قواعد لا تُخرق |
| [2](#2-طبقات-النظام-ومسار-البيانات) | طبقات النظام | المخطط المعماري |
| [3](#3-هيكلة-الملفات) | هيكلة الملفات | خادم · قاعدة بيانات · واجهة |
| [4](#4-دورة-حياة-الحجز) | دورة الحجز | 14 حالة + انتقالات |
| [5](#5-متغيرات-البيئة-المطلوبة) | متغيرات البيئة | 9 متغيرات |
| [6](#6-أوامر-التشغيل-والفحص) | أوامر التشغيل | 6 أوامر |
| [7](#7-بطاقة-المرجع-السريع) | المرجع السريع | أهم 12 معلومة |

---

## 1. المبادئ والثوابت الحاكمة

> [!IMPORTANT]
> **خمسة ثوابت لا تُخرق** — أي تعديل عليها يتطلب مراجعة معمارية كاملة.

| # | الثابت | القيمة / القاعدة |
|:-:|:---|:---|
| 1 | **تقسيم الدفع** | 10% عربون تأكيد عبر المنصة · 90% مباشرة للوكالة عند الاستلام وتوقيع العقد |
| 2 | **سقف الضمانة المالية** | الفئات المعتمدة: `0 / 1000 / 2000 / 3000 DH` — بحد أقصى **3000 درهم** · **منع شيك الضمان** (`allow_check_guarantee = false`) |
| 3 | **الأهلية والمدة** | مدة الكراء: **3 → 90 يوماً** · أقدمية رخصة السياقة: **≥ 24 شهراً** |
| 4 | **حماية PII** | إخفاء هاتف الزبون وبياناته المباشرة عن الوكالة قبل `payment_verified` → حتى `rental_in_progress` |
| 5 | **الرفض الآمن (Fail-Closed)** | في `PROD`: **لا** سيارات تجريبية وهمية · **لا** حالات نجاح محلية دون تأكيد قاعدة البيانات |

---

## 2. طبقات النظام ومسار البيانات

```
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
│ قاعدة البيانات والتخزين — Supabase (migrations/0001..0010 + seed.sql)    │
│  • 15 جدولاً + 66 دالة/RPC متميزة + 29 سياسة RLS + 10 Triggers         │
│  • قفل ذري FOR UPDATE + قيد EXCLUDE USING gist (btree_gist)             │
│  • محرك الحالات الموحد transition_booking_status + سجل التدقيق          │
│  • حاوية payment-receipts خاصة (public = false) + حاوية car-photos     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. هيكلة الملفات

### 3.أ 🖥️ طبقة الخادم المشتركة ونقاط الـ API

> **المنطق المشترك** في `src/server/` يخدم التشغيل المحلي/الخادم (`server.ts`) ووظائف Vercel Serverless (`api/**/*.ts`). **الإجمالي: 14 نقطة API**.

| الوحدة / المسار | الدور الهندسي |
|:---|:---|
| `server.ts` | خادم Express موحد — `tsx server.ts` (تطوير) · `node server.ts` (إنتاج، منفذ 3000) |
| `src/server/security.ts` | جلسات الإدارة (`HMAC-SHA256` + `HttpOnly Cookie` + `Bearer`) · جلسات الوكالات · Rate Limiting · فحص أصل الطلب |
| `src/server/supabaseAdmin.ts` | عميل Supabase الخادمي عبر `SUPABASE_SERVICE_ROLE_KEY` |
| `src/server/http.ts` | تجريد موحد `ApiRequest` / `ApiResponse` بين Express وVercel |
| `src/server/bookingHandlers.ts` | `POST /api/bookings/receipt-upload` — تحقق + `Signed Upload URL` للحاوية `payment-receipts` |
| `src/server/adminHandlers.ts` | الإدارة: `session`, `verify-pin`, `logout`, `dashboard`, `action`, `receipt-url` (روابط مؤقتة **90 ثانية**) |
| `src/server/agencyHandlers.ts` | الوكالة: `session`, `auth`, `logout`, `data`, `action` (+ `token_hash` في `agency_sessions`) |
| `src/server/cronHandlers.ts` | `GET/POST /api/cron/expire-bookings` — تنفيذ معزول لـ `expire_stale_pending_bookings` و`auto_complete_returned_bookings` مع تطهير الأخطاء ومراقبة مهيكلة ومصادقة بالزمن الثابت لـ `CRON_SECRET` |
| `api/health.ts` | `GET /api/health` — فحص جاهزية الخادم |

**توزيع نقاط `api/` (14)**: `admin/*` (6) · `agency/*` (5) · `bookings/receipt-upload` (1) · `cron/expire-bookings` (1) · `health` (1).

---

### 3.ب 🗄️ قاعدة البيانات والترحيلات

> **المرجع الوحيد لبناء قاعدة البيانات**: تسلسل `supabase/migrations/` + `supabase/seed.sql`.

| الملف | المسؤولية |
|:---|:---|
| `0001_extensions_and_core_tables.sql` | تفعيل `pgcrypto` + `btree_gist` · إنشاء **15 جدولاً** + الفهارس · قيد `EXCLUDE USING gist` على `tstzrange(delivery_at, return_at, '[)')` لمنع التداخل الزمني |
| `0002_triggers_and_lifecycle_engine.sql` | حساب `return_at` · تجميد `deposit_policy_snapshot` · `guard_booking_update` · صلاحيات `is_admin_or_pin` (شاملة `service_role`) · **محرك `transition_booking_status`** مع `audit_logs` |
| `0003_rls_and_storage_hardening.sql` | تفعيل RLS (**29 سياسة**) · `REVOKE SELECT` على `pin_hash`/`bank_*`/هواتف الوكالات لـ `anon` · حاوية `payment-receipts` **خاصة** (`public = false`) · `car-photos` بحذف مقصور على الإدارة/الخادم |
| `0004_public_and_customer_rpcs.sql` | `get_nearby_cars` · `create_booking` مع `FOR UPDATE OF c` · `submit_payment_receipt` · `cancel_pending_booking` · استرجاع الحجوزات بالهاتف/`customer_access_token` · الشكاوى والتقييمات |
| `0005_agency_session_and_admin_rpcs.sql` | `agency_sessions` + جميع دوال `agency_*` و`admin_*` · تدقيق حجب حذف السيارات/الحسابات أثناء الحجوزات أو المسودات النشطة |
| `0006_realtime_and_cron_jobs.sql` | بث إشعارات تغير الحالة **غير الحاملة لبيانات شخصية** · `expire_stale_pending_bookings` · `get_operational_metrics` |
| `0007_financial_hardening.sql` | حظر تكرار مراجع التحويل البنكي · معادلة صيانة أموال العمولات والنزاعات (`retained + refunded = commission`) · قنوات وبنوك المنصة المتعددة · الإتمام التلقائي للكراء المعار بعد **48 ساعة** |
| `0008_security_and_rls_verification.sql` | حظر استدعاء الدوال الداخلية من `PUBLIC` وحصرها في `service_role` |
| `0009_enforce_catalog_source_and_agency_car_integrity.sql` | فرض `catalog_id` إلزامي برابط `ON DELETE RESTRICT`، زناد `enforce_agency_car_catalog_integrity` لمنع التلاعب بالموديل، تشديد فحص المدخلات الخادمي، وحماية الكتالوج من الحذف الهدام |
| `0010_lockdown_permissions_and_rls_grants.sql` | إقفال الصلاحيات الجدولية والعمودية (`REVOKE ALL` ثم `GRANT SELECT` بأعمدة صريحة آمنة) وقصر `admin_*` و`agency_*` والدوال الداخلية على `service_role` |
| `seed.sql` | بيانات التأسيس: المدن المغربية · البنوك · الإعدادات الافتراضية · **كتالوج 15 موديلاً** |

**إحصاءات قاعدة البيانات**: 15 جدولاً · 66 دالة/RPC متميزة (`74` تعريفاً) · 29 سياسة RLS · 10 Triggers. *(للتدقيق الكامل راجع [`05`](./05_DATABASE_AND_MIGRATIONS.md)).*

---

### 3.ج ⚛️ الواجهة الأمامية

**المكتبات الأساسية (`src/lib/`)**

| الملف | الدور |
|:---|:---|
| `supabase.ts` | عميل المتصفح الآمن — يفرض `unconfigured.karya.invalid` عند غياب المتغيرات · حساب المسافات والمدن |
| `adminAuth.ts` | التواصل مع `/api/admin/*` عبر `HttpOnly Cookie` + رمز الذاكرة — **دون** `localStorage`/`sessionStorage` |
| `bookingPolicy.ts` | حساب 10%/90% · التحقق من الضمانة · أقدمية الرخصة (24 شهراً) · حفظ آخر حجوزات الزبون وروابط التتبع |
| `useKaryaRealtimeSync.ts` | Broadcast `karya:booking-events` + مزامنة `focus`/`visibilitychange` + **Smart Polling كل 25 ثانية** |
| `agencyGrouping.ts` · `imageCompression.ts` | تجميع العروض حسب الوكالة · ضغط الصور قبل الرفع |
| `useModalAccessibility.ts` | إدارة إمكانية الوصول A11y للنوافذ المنبثقة وحصر التركيز |

**المكونات (`src/components/` — 20 مكوّناً متجاوباً)**

| البوابة والوظيفة | المكونات |
|:---|:---|
| **العميل والهبوط** (15) | `CustomerPortal` · `CitySelector` · `AgencyGroupList` · `CarOfferCard` · `CarImage` · `BookingModal` · `BankTransferCheckout` · `BankLogo` · `MyBookingsView` · `FaqSection` · `FloatingWhatsAppButton` · `HowItWorksSection` · `TrustSafetySection` · `PartnerAgenciesSection` · `Footer` |
| **الوكالة الشريكة** (1) | `AgencyPortal` (إدارة الأسطول، إضافة سيارات الكتالوج، متابعة الحجوزات، تسليم وإرجاع) |
| **الإدارة والمالية** (3) | `AdminConsole` · `AdminPinModal` · `AdminPlatformBanksManager` (إدارة حسابات وبنوك المنصة والشعارات) |
| **مؤشرات النظام** (1) | `StagesStatusBoard` (لوحة متابعة مراحل P0–P5 ومؤشرات الجاهزية التشغيلية) |

**الاختبارات الآلية** (`src/lib/__tests__/` — 6 أجنحة اختبار برمجية)

> **67 اختباراً ناجحاً بنسبة 100%**:
> 1. `karyaPolicyAndSecurity.test.ts` (23 اختباراً): سياسات التسعير، الأهلية، سقف الضمانة، RLS، وتسلسل الترحيلات 0001–0010 وإقفال الصلاحيات.
> 2. `karyaCatalogEnforcement.test.ts` (11 اختباراً): فرض الكتالوج، إزالة سيارات الديمو، والتحقق الخادمي في `agencyHandlers.ts`.
> 3. `karyaAdminHandlers.test.ts` (11 اختباراً): المصادقة الإدارية، CSRF، Rate Limiting، وإجراءات الكتالوج والمالية.
> 4. `karyaCronHandlers.test.ts` (8 اختبارات): استقرار Cron، العزل المستقل للعمليتين، حجب الأخطاء الحساسة، ومصادقة Bearer.
> 5. `karyaAdminFinancialUi.test.tsx` (7 اختبارات): واجهات التدقيق المالي، رفض الوصل، حسم النزاع، إدارة البنوك، وتخصيص العمولة.
> 6. `karyaVisualRegression.test.ts` (7 اختبارات): الهوية البصرية، الرموز، الخطوط، وثبات نصوص الواجهات.

---

## 4. دورة حياة الحجز

> **14 حالة** · جميع الانتقالات عبر `public.transition_booking_status(...)`.

| الحالة | الانتقالات المسموحة |
|:---|:---|
| `pending_payment` | → `payment_uploaded` · `cancelled` *(تلقائياً بعد ساعتين عبر Cron إذا لم يُرفع وصل)* |
| `payment_uploaded` | → `pending_payment` *(عند رفض الوصل إدارياً مع مهلة +24h)* · `payment_verified` · `confirmed` · `rejected` · `refund_requested` · `cancelled` |
| `payment_verified` | → `confirmed` · `ready_for_pickup` · `car_delivered` · `rejected` · `refund_requested` · `disputed` · `cancelled` |
| `confirmed` | → `ready_for_pickup` · `car_delivered` · `rejected` · `refund_requested` · `disputed` · `cancelled` |
| `ready_for_pickup` | → `car_delivered` · `disputed` · `refund_requested` · `cancelled` |
| `car_delivered` | → `rental_in_progress` · `returned` · `completed` · `disputed` |
| `rental_in_progress` | → `returned` · `completed` · `disputed` |
| `returned` | → `completed` · `disputed` |
| `completed` | → `disputed` *(حالة مغلقة باستثناء فتح نزاع لاحق)* |
| `rejected` | → `payment_uploaded` *(إعادة رفع وصل مصحح)* · `payment_verified` *(عند إعادة التعيين لوكالة بديلة)* · `refund_requested` · `refunded` |
| `refund_requested` | → `refunded` · `payment_verified` · `disputed` |
| `disputed` | → `completed` · `refund_requested` · `refunded` · `cancelled` |

> **الحالات النهائية المغلقة**: `refunded` و`cancelled`.

---

## 5. متغيرات البيئة المطلوبة

```bash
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

> **الإجمالي**: 9 متغيرات (3 واجهة + 6 خادم).

---

## 6. أوامر التشغيل والفحص

| الأمر | الدور |
|:---|:---|
| `npm run dev` | خادم التطوير — `tsx server.ts` على المنفذ 3000 |
| `npm run lint` | فحص TypeScript — `tsc --noEmit` |
| `npm test` | اختبارات السياسات والأمان — `vitest run` |
| `npm run build` | بناء حزمة الإنتاج — `vite build` |
| `npm start` | خادم الإنتاج — `NODE_ENV=production node server.ts` |

---

## 7. بطاقة المرجع السريع

| السؤال | الجواب |
|:---|:---|
| **تقسيم الدفع؟** | 10% عبر المنصة / 90% عند الاستلام |
| **سقف الضمانة؟** | 3000 درهم — فئات: 0/1000/2000/3000 |
| **مدة الكراء؟** | 3 → 90 يوماً |
| **أقدمية الرخصة؟** | ≥ 24 شهراً |
| **منع الحجز المزدوج؟** | `FOR UPDATE OF c` + `EXCLUDE USING gist` على `tstzrange(delivery_at, return_at, '[)')` |
| **حاوية الوصولات؟** | `payment-receipts` خاصة (`public = false`) |
| **مدة رابط المعاينة؟** | 90 ثانية |
| **عدد حالات الحجز؟** | 14 حالة |
| **الحالات النهائية؟** | `refunded` · `cancelled` |
| **عدد الترحيلات؟** | **10 ملفات** (`0001` → `0010`) + `seed.sql` |
| **إحصاءات DB؟** | 15 جدولاً · 66 دالة/RPC متميزة · 29 RLS · 10 Triggers |
| **عدد نقاط API؟** | 14 نقطة |
| **عدد المكونات؟** | **20 مكوّناً** متجاوباً وفق نظام التصميم المعتمد |
| **عدد الاختبارات؟** | **67 اختباراً** بنسبة نجاح 100% عبر 6 أجنحة اختبار برمجية |
| **مدة Smart Polling؟** | 25 ثانية |
| **متى تُلغى `pending_payment`؟** | تلقائياً بعد ساعتين عبر Cron |
| **متى يُغلق `returned`؟** | تلقائياً بعد 48 ساعة عبر Cron |

---

> **حالة الوثيقة**: `✅ APPROVED` — `v1.2` · `2026-12-03` · مصدر الحقيقة: الكود الفعلي.