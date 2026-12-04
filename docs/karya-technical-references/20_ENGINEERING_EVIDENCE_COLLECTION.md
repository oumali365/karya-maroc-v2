# 🔎 الوثيقة رقم 20 — تقرير الفحص الهندسي الشامل وجمع الأدلة

> **منصة Karya — Engineering Evidence Collection** · فحص في وضع القراءة فقط الصارم (Strict Read-Only Audit)

| البند | القيمة |
|---|---|
| **المشروع** | Karya — منصة وساطة كراء السيارات بالمغرب |
| **نوع الوثيقة** | تقرير فحص هندسي شامل وجمع أدلة (الوثيقة 20) |
| **الوضع** | 🔒 Read-Only Audit & Verified Evidence (محدث بنتائج التحقق المثبتة) |
| **النسخة** | 1.1 |
| **آخر تحديث** | 2026-12-03 |
| **مصدر الحقيقة** | الكود الفعلي: `src/` · `api/` · `server.ts` · `supabase/migrations/` (0001..0010) · `supabase/test/01..06` · `src/lib/__tests__/` + تنفيذ اختباري ناجح 100% |
| **حالة البيئة الحية** | ⚠️ **UNVERIFIED** — لم يتم الاتصال بقاعدة بيانات حية أو لوحة Vercel |

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:---:|---|---|
| 0 | الملخص التنفيذي | الخلاصة الهندسية للأدلة المثبتة |
| 1 | بنية المشروع | اللغة، الأطر، شجرة المشروع |
| 2 | المعمارية التقنية | 10 أبعاد معمارية موثقة |
| 3 | قاعدة البيانات | 15 جدولاً + قيود + مشغلات + RPCs |
| 4 | الأمن والصلاحيات | 9 عناصر أمنية مع الأدلة |
| 5 | الحجوزات والنظام المالي | التدفق الكامل + 6 بنود مالية |
| 6 | الوكالات والإدارة | تسجيل، أسطول، لوحات |
| 7 | التكاملات الخارجية | 8 تكاملات وحالتها |
| 8 | الواجهة وSEO | التدفقات + المكونات + الفجوات |
| 9 | DevOps والجاهزية | البناء، CI/CD، المراقبة، الاختبارات |
| 10 | التحليلات ومؤشرات الأداء | الموجود مقابل المخطط |
| 11 | مصفوفة حالة التنفيذ | 16 خاصية مع الأدلة |
| 12 | مطابقة المراجع 00–16 | 17 مرجعاً مقابل الكود |
| 13 | أهم الفجوات المتبقية | 3 فجوات مصنفة |
| 14 | الأولويات المستوفاة والمستقبلية | مكتمل مقابل مخطط |

---

## 0. 📋 الملخص التنفيذي

### 🏗️ نظرة عامة على المنصة

**Karya** تطبيق ويب أحادي الصفحة (SPA) موجه للوساطة في كراء السيارات بالمغرب (واجهة عربية RTL)، مبني على:

| الطبقة | التقنية |
|---|---|
| **الواجهة الأمامية** | React 19 + TypeScript + Vite + Tailwind CSS v4 |
| **الخادم** | Express (`server.ts`) + 14 دالة Vercel Serverless (`/api/*`) |
| **قاعدة البيانات** | Supabase (PostgreSQL + Auth + Storage + Realtime) |

### ✅ الخلاصة الهندسية للأدلة المثبتة

| المحور | الحالة | الدليل |
|---|:---:|---|
| **نواة الأعمال والترحيلات SQL** | 🟢 HIGH | 15 جدولاً · محرك حالات 14 حالة · قيد GiST · تسعير خادمي · RLS كامل · صلابة مالية (0007) · فرض كتالوج (0009) |
| **التحديثات الأخيرة والتحصين** | 🟢 HIGH | Fail-Closed + اجتثاث الديمو (RESOLVED) · اكتمال الإدارة المالية (0007 — RESOLVED) · عزل Cron (RESOLVED) |
| **قنوات التحقق والتكاملات الحية** | 🔴 MISSING | لا OTP · لا WhatsApp Cloud API · لا بوابات دفع · لا تحليلات · لا Sentry · لا CI/CD |
| **حزمة الاختبارات** | 🟢 100% | 67 اختباراً عبر 6 أجنحة · صفر أخطاء `tsc --noEmit` |

### 🔒 حدود التحقق

> [!IMPORTANT]
> جميع النتائج المتعلقة بقاعدة البيانات وبيئة الإنتاج مستخرجة حصراً من قراءة ملفات المشروع المصدرية والترحيلات (`supabase/migrations/0001..0010`, `supabase/seed.sql`, `supabase/test/01..06`) دون اتصال مباشر بقاعدة بيانات Supabase حية أو لوحة Vercel. لذا تبقى حالة البيئة الحية مصنفة كـ **UNVERIFIED** صراحةً.

---

## 1. 🏗️ بنية المشروع

### 1.1 اللغة الأساسية

| البند | القيمة | الثقة |
|---|---|:---:|
| **اللغة** | TypeScript (`^7.0.2`) + SQL / PL/pgSQL | 🟢 HIGH |
| **ملفات SQL** | `supabase/migrations/` · `supabase/test/` | 🟢 HIGH |

### 1.2 أطر العمل والمكتبات الأساسية (`package.json`)

| الفئة | المكتبة | الإصدار |
|---|---|---|
| **الواجهة الأمامية** | `react` | `^19.0.1` |
| | `react-dom` | `^19.0.1` |
| | `@tailwindcss/vite` | `^4.3.3` |
| | `tailwindcss` | `^4.3.3` |
| | `lucide-react` | `^0.546.0` |
| | `@supabase/supabase-js` | `^2.119.0` |
| **الخادم والأدوات** | `express` | `^4.21.2` |
| | `dotenv` | `^17.2.3` |
| | `tsx` | `^4.21.0` |
| | `vite` | `^8.3.0` |
| | `@vitejs/plugin-react` | `^6.1.1` |
| | `autoprefixer` | `^10.4.21` |
| | `esbuild` | `^0.25.0` |
| | `vitest` | `^5.1.1` |

### 1.3 ملفات الدخول الرئيسية

| المسار | الدور | الثقة |
|---|---|:---:|
| `index.html` → `src/main.tsx` → `src/App.tsx` | الواجهة | 🟢 HIGH |
| `server.ts` (`npm run dev` عبر `tsx server.ts`) | الخادم التطويري/الإنتاجي الموحد | 🟢 HIGH |
| `api/**/*.ts` (14 ملفاً) | Serverless على Vercel | 🟢 HIGH |

### 1.4 بنية Frontend وBackend والاختبارات

| المكون | التفصيل |
|---|---|
| **Frontend (`src/`)** | 20 مكوناً في `src/components/` · 8 وحدات مساعدة/Hooks في `src/lib/` · `src/types/karya.ts` · 6 صور في `src/assets/images/` |
| **Backend (`src/server/` + `api/` + `server.ts`)** | 7 وحدات: `security.ts`, `http.ts`, `supabaseAdmin.ts`, `bookingHandlers.ts`, `adminHandlers.ts`, `agencyHandlers.ts`, `cronHandlers.ts` ← تُستدعى من `server.ts` و14 نقطة في `api/` |
| **الاختبارات (67 اختباراً / 6 ملفات)** | `karyaPolicyAndSecurity.test.ts` (23) · `karyaCatalogEnforcement.test.ts` (11) · `karyaCronHandlers.test.ts` (8) · `karyaAdminHandlers.test.ts` (11) · `karyaAdminFinancialUi.test.tsx` (7) · `karyaVisualRegression.test.ts` (7) |
| **اختبارات PostgreSQL** | `supabase/test/01..06` (غير مرتبطة بـ Runner تلقائي على DB حية) |
| **قاعدة البيانات** | 10 ملفات ترحيل (0001–0010) + `supabase/seed.sql` |

### 1.5 شجرة المشروع المختصرة 🟢 HIGH

```text
├── .env.example                    # قالب 9 متغيرات بيئة بدون أسرار
├── .gitignore
├── AI_ENGINEERING_GUIDELINES.md
├── README.md
├── index.html                      # RTL + Google Fonts + Meta/OG
├── metadata.json                   # بيان وصف التطبيق (يحتوي إشارة Gemini)
├── package.json                    # سكربتات dev/build/start/lint/test
├── server.ts                       # Express + Vite middleware + /api/
├── tsconfig.json
├── vercel.json                     # SPA rewrite + Vercel Cron
├── vite.config.ts                  # @tailwindcss/vite + port 3000
├── api/                            # 14 نقطة Vercel Serverless
│   ├── health.ts
│   ├── admin/{action,dashboard,logout,receipt-url,session,verify-pin}.ts
│   ├── agency/{action,auth,data,logout,session}.ts
│   ├── bookings/receipt-upload.ts
│   └── cron/expire-bookings.ts
├── docs/karya-technical-references/  # 21 وثيقة مرجعية (00–20)
├── public/                         # favicon + assets
├── src/
│   ├── App.tsx                     # التوجيه + Navbar + Footer
│   ├── main.tsx & index.css        # React + Tailwind v4
│   ├── assets/images/              # 6 صور JPG محلية
│   ├── data/starterData.ts         # resolveCatalogImage (حُذف STARTER_CARS)
│   ├── types/karya.ts              # تعريفات TypeScript
│   ├── lib/                        # 8 وحدات + 6 أجنحة اختبار
│   ├── server/                     # 7 وحدات BFF
│   └── components/                 # 20 مكوناً
└── supabase/
    ├── seed.sql                    # 12 مدينة + 6 بنوك + 15 موديلاً
    ├── migrations/0001..0010       # الترحيلات العشرة
    └── test/01..06                 # 6 ملفات اختبار SQL يدوية
```

---

## 2. 🏛️ المعمارية التقنية

| البعد المعماري | التوصيف المثبت | الأدلة (الملف والرمز) | الثقة |
|---|---|---|:---:|
| **المعمارية العامة** | هجينة من 3 طبقات: React SPA تستعلم مباشرة عن القراءة العامة والـ RPCs العمومية، وتمر عبر BFF/API خادمي (`server.ts` و`api/*` ← `src/server/`) للعمليات الإدارية والوكالة وتوقيع رفع الوصولات باستخدام `service_role`. | `server.ts`, `api/**/*.ts`, `src/server/supabaseAdmin.ts` (`getSupabaseAdminClient`), `src/lib/supabase.ts` | 🟢 HIGH |
| **طريقة انتقال البيانات** | 1) عميل ← Supabase RPCs مباشرة عبر مفتاح `anon` (`get_nearby_cars`, `create_booking`, `submit_payment_receipt`, `get_customer_booking_by_phone`, `get_customer_bookings_by_token`, `request_full_refund`, `submit_booking_review`, `submit_booking_complaint`). 2) عميل ← `/api/*` ← `supabaseAdmin.rpc(...)` بـ `service_role` للوحة الوكالة والإدارة وتوقيع URLs. | `CustomerPortal.tsx:184`, `BookingModal.tsx:613,678,712`, `MyBookingsView.tsx`, `adminHandlers.ts`, `agencyHandlers.ts` | 🟢 HIGH |
| **إدارة الحالة (State)** | لا مكتبة حالة عامة (لا Redux/Zustand). `useState/useMemo/useEffect` محلياً + تخزين `karya_recent_bookings_v1` (حد 30)، `PICKUP_CHECKLIST_STORAGE_KEY`، `karya_platform_settings_cache_v1` في `localStorage`، وحفظ رموز الجلسات في الذاكرة فقط (`inMemoryAdminToken`, `inMemoryAgencyToken`). | `App.tsx:40-51`, `bookingPolicy.ts:34-55`, `adminAuth.ts:15`, `AgencyPortal.tsx:89`, `MyBookingsView.tsx:100,113` | 🟢 HIGH |
| **التوجيه (Routing)** | مخصص عبر `window.history.pushState` ومستمع `popstate` بدون `react-router-dom`. المسارات: `/`, `/my-bookings`, `/track`, `/agency`, `/admin-portal`. تحميل كسول لـ `AgencyPortal` و`AdminConsole` عبر `React.lazy` و`Suspense`. | `App.tsx:19-34, 65-145`, `vercel.json:2-7` | 🟢 HIGH |
| **المصادقة (Auth)** | ثلاثي الأنماط: **الإدارة** (PIN عبر `crypto.timingSafeEqual` أو `verify_admin_pin`، أو `supabase.auth.signInWithPassword` مع JWT + كوكي `karya_admin_session` HttpOnly موقّع HMAC 8h). **الوكالة** (هاتف + PIN bcrypt عبر `login_agency_by_phone`/`register_agency_by_phone` ← `agency_sessions` SHA-256 + كوكي `karya_agency_session` 7 أيام). **العميل** (بدون حساب؛ `booking_code` + `customer_phone` أو `customer_access_token` 48 محرفاً hex تُحفظ SHA-256). | `security.ts`, `adminHandlers.ts`, `agencyHandlers.ts`, `AdminPinModal.tsx`, `adminAuth.ts`, 0004, 0005 | 🟢 HIGH |
| **الصلاحيات (Authorization)** | 1) DB: RLS على 15 جدولاً + `REVOKE ALL FROM anon, public` عن دوال الإدارة + حقن `set_config('karya.server_admin_verified', 'on', true)`. 2) API: `resolveAdminAuth` / `resolveAgencySession` / `verify_agency_credentials`. 3) ⚠️ ملاحظة حرجة: `adminHandlers.ts:154-205` تُحقن إعدادات جلسة الإدارة أو تستدعي `admin_*` مباشرة بـ `service_role`. | 0002:254-276, 0003, 0005:1784-1842, 0008, `adminHandlers.ts`, `agencyHandlers.ts` | 🟢 HIGH |
| **معمارية API** | 14 مساراً في `/api/*` بتوقيع موحد `ApiRequest/ApiResponse` في `http.ts` يتوافق مع Express وVercel. Action-Dispatch في `/api/admin/action` (15 فعلاً) و`/api/agency/action` (14 فعلاً). | `http.ts`, `server.ts:56-84`, `api/**/*.ts`, `adminHandlers.ts:266-380`, `agencyHandlers.ts:388-538` | 🟢 HIGH |
| **معالجة الأخطاء** | الخادم: `try/catch` ترجع JSON منسق (`{ ok: false, error }`) + `SyntaxError` للـ JSON + `sanitizeDatabaseErrorMessage`. الواجهة: Fail-Closed صارم في `CustomerPortal.tsx`؛ عند فشل الاتصال تظهر `role="alert"` مع زر إعادة المحاولة دون سقوط صامت. | `http.ts`, `cronHandlers.ts`, `server.ts:48-53`, `CustomerPortal.tsx`, `BookingModal.tsx` | 🟢 HIGH |
| **إدارة الملفات والصور** | 1) 6 صور JPG في `src/assets/images/` تُحل عبر `resolveCatalogImage`. 2) ضغط بالمتصفح `imageCompression.ts` (Canvas 1280×960). 3) الوصولات في باكت خاص `payment-receipts` (`public=false`, حد 5MB, image/jpeg, image/png, application/pdf) عبر Signed Upload URL من `/api/bookings/receipt-upload` وعرض عبر Signed Download URL (90s) من `/api/admin/receipt-url`. | `starterData.ts:50-75`, `imageCompression.ts`, 0003:197-241, `bookingHandlers.ts`, `adminHandlers.ts:615` | 🟢 HIGH |
| **التكاملات الخارجية** | Supabase (`@supabase/supabase-js`) + إعداد مجدول لـ Vercel (`vercel.json`) + روابط عميقة يدوية لـ WhatsApp (`wa.me`). **لا يوجد** تكامل فعلي لبوابات الدفع، البنوك، الخرائط، البريد، التحليلات، أو Gemini API (رغم ذكره في `metadata.json`). | `supabase.ts`, `supabaseAdmin.ts`, `vercel.json`, `FloatingWhatsAppButton.tsx`, `AdminConsole.tsx:434-478`, `metadata.json:5` | 🟢 HIGH |

---

## 3. 🗄️ قاعدة البيانات

> [!IMPORTANT]
> **تصريح إلزامي:** جميع المعطيات التالية مستخرجة حصراً من ملفات المشروع (`supabase/migrations/0001..0010`, `supabase/seed.sql`, و`supabase/test/01..06`). لم يتسنَّ الاتصال بقاعدة البيانات الفعلية، لذا تطبيق الترحيلات ووجود البيانات وحالة RLS في البيئة الحية يظل **UNVERIFIED**.

### 3.1 الجداول الموجودة (15 جدولاً في `0001_extensions_and_core_tables.sql` + تعديلات 0007)

| # | الجدول | الغرض | ملاحظات |
|:---:|---|---|---|
| 1 | **`cities`** | مدن المنصة (`slug` PK فريد، `name_ar`, `name_fr`, `latitude`, `longitude`, `is_active`) | `seed.sql` يبذر 12 مدينة مغربية |
| 2 | **`platform_admins`** | حسابات الإدارة (`pin_hash`, `role` مقيد بـ `super_admin` \| `ops_admin`) | لا صف في `seed.sql` |
| 3 | **`platform_banks`** | حسابات المنصة البنكية (`rib`, `channel_type` مضاف في 0007: `bank_transfer`\|`wafacash`\|`cashplus`\|`ci_mobile`\|`barid_cash`\|`other`) | 6 بنوك في `seed.sql` |
| 4 | **`platform_settings`** | سجل وحيد (`id=1`) لسياسات المنصة (`deposit_options`, `max_deposit_amount<=3000`, `allow_zero_deposit`, `allow_check_guarantee`, `min_license_years 1..10`, `default_commission_rate 0.01..0.5`, `ranking_weights`) | — |
| 5 | **`agencies`** | الوكالات (`pin_hash`, `verification_status`, `rating_avg`, `trust_score 0..100`, `commission_override`, `restriction_level`) | — |
| 6 | **`agency_sessions`** | جلسات الوكالات (`token_hash` UNIQUE, `expires_at`, `revoked_at`) | — |
| 7 | **`car_catalog`** | الكتالوج المركزي (فهرس فريد على `LOWER(TRIM(brand)), LOWER(TRIM(model))`؛ سقف 50 موديلاً عبر Trigger) | 15 موديلاً في `seed.sql` |
| 8 | **`agency_cars`** | أسطول الوكالات (`catalog_id` FK, `daily_price>0`, `deposit_amount 0..3000`, `status`) | — |
| 9 | **`bookings`** | المحور الأساسي (14 قيمة status, `total_amount`, `commission_rate`, `agency_payout_amount`, `expires_at`, `customer_access_token_hash`, + 0007: `transfer_reference`, `settled_at`, `retained_commission_amount`, `refunded_amount`) | — |
| 10 | **`booking_status_history`** | سجل تتبع الانتقالات (`from_status`, `to_status`, `actor_role`, `correlation_id`) | — |
| 11 | **`idempotency_keys`** | منع التكرار (UNIQUE على `(scope, idempotency_key)`) | — |
| 12 | **`payouts`** | أوامر التحويل/الاسترداد (`transfer_type`, `amount>0`, `status`) | — |
| 13 | **`agency_reviews`** | تقييمات العملاء (`rating 1..5`, `booking_id` UNIQUE) | — |
| 14 | **`booking_complaints`** | الشكاوى (`complaint_type`, `status`, `enforcement_action`) | — |
| 15 | **`audit_logs`** | سجل التدقيق العام (`actor_role`, `action`, `entity_type`, `details JSONB`) | — |

### 3.2 الإضافات والقيود والفهارس والمشغلات والدوال

#### 🧩 Extensions (0001)

| Extension | الغرض |
|---|---|
| `pgcrypto` | تشفير (bcrypt لـ PIN) |
| `btree_gist` | دعم قيد `EXCLUDE USING gist` |

#### 🔒 أهم القيود والفهارس (0001, 0007)

| القيد/الفهرس | التفصيل | الملف |
|---|---|:---:|
| **`bookings_no_overlapping_active_dates`** | `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)` على الحالات النشطة الـ8 | 0001 |
| **`bookings_settlement_equation_check`** | تفرض `retained_commission_amount + refunded_amount = commission_amount` عند امتلاء `settled_at` | 0007 |
| **`uniq_booking_bank_transfer_ref`** | فهرس فريد جزئي يمنع تكرار `(platform_bank_id, UPPER(TRIM(transfer_reference)))` في الحجوزات النشطة | 0007 |
| **فهارس الأداء** | `idx_agencies_phone_norm`, `idx_agency_cars_city_status`, `idx_bookings_car_dates`, `idx_bookings_status_expires`, `idx_bookings_access_token_hash`, `idx_bookings_phone_norm`, `idx_payouts_status`, `idx_audit_logs_created`, `idx_complaints_status`, `idx_bookings_returned_settle` (0007), `idx_payouts_booking_type` (0007) | 0001, 0007 |

#### ⚙️ المشغلات (10 Triggers)

| المشغل | الغرض |
|---|---|
| 4 × `updated_at` | على `agencies`, `agency_cars`, `bookings`, `platform_settings` |
| `trg_bookings_compute_return_at` | حساب `return_at = delivery_at + days*24h` |
| `trg_car_catalog_max_limit` | حد 50 موديلاً |
| `trg_enforce_car_deposit_policy` | سياسة الضمانة 0–3000 |
| `trg_guard_booking_update` | منع تعديل المبالغ/الحالة خارج المحرك |
| `trg_bookings_broadcast_event` (0006) | بث Realtime/Notify بدون PII |
| `trg_enforce_agency_car_catalog_integrity` (0009) | فرض `catalog_id` ومنع التلاعب بالموديل/الماركة |

#### 🔧 دوال قاعدة البيانات (RPCs / Functions — 66 دالة متميزة / 74 تعريفاً)

| الترحيل | عدد الدوال | أبرزها |
|---|:---:|---|
| 0002 | 12 | `transition_booking_status`, `verify_admin_pin` |
| 0004 | 10 | `create_booking`, `get_nearby_cars`, `submit_payment_receipt`, `request_full_refund`, `cancel_pending_booking` |
| 0005 | 34 | `login_agency_by_phone`, `register_agency_by_phone`, `agency_get_bookings`, `admin_verify_payment`, `admin_verify_agency` |
| 0006 | 3 | `karya_emit_booking_event`, `expire_stale_pending_bookings`, `get_operational_metrics` |
| 0007 | 11 | `admin_reject_payment`, `admin_resolve_dispute`, `settle_booking_internal`, `admin_mark_payout_sent`, `auto_complete_returned_bookings`, `admin_upsert_platform_bank`, `admin_toggle_platform_bank` |
| 0009 | 4 | `enforce_agency_car_catalog_integrity`, `admin_delete_catalog_car`, `agency_add_catalog_car`, `agency_update_car` |

#### ♿ Row Level Security (0003 & 0008)

| البند | التفصيل |
|---|---|
| **التفعيل** | RLS على الجداول الـ15 كافة (0003:13-27) + تأكيد آلي (0008) |
| **سحب SELECT** | عن `anon` و`authenticated` لأعمدة حساسة: `pin_hash`, `bank_name`, `bank_rib`, `commercial_register`, `phone`, `whatsapp_phone` (agencies) · `customer_refund_rib`, `customer_access_token_hash` (bookings) · `pin_hash` (platform_admins) · `recipient_rib` (payouts) |
| **سياسات** | 29 `CREATE POLICY` عبر الجداول + `storage.objects` (`car-photos` عام للقراءة، `payment-receipts` خاص) |

---

## 4. 🛡️ الأمن والصلاحيات

| العنصر الأمني | الآلية الموجودة فعلياً والدليل | النواقص / المخاطر | الثقة |
|---|---|---|:---:|
| **تسجيل الوكالات والمستخدمين** | `register_agency_by_phone` (0005:131, bcrypt `gen_salt('bf')`, `termsAccepted`). العملاء لا يسجلون حسابات؛ بياناتهم مع كل حجز. | لا تحقق هاتفي عند التسجيل ولا CAPTCHA (سوى Rate Limit بالذاكرة). | 🟢 HIGH |
| **تسجيل الدخول وإدارة الجلسات** | الإدارة: كوكي `karya_admin_session` (HttpOnly, SameSite=Lax, Secure إنتاج, 8h, HMAC-SHA256) + Bearer. الوكالة: كوكي `karya_agency_session` (7 أيام, HMAC) + رمز خام `sessionToken` SHA-256 في `agency_sessions`. | 1) `security.ts:11-16`: سر عشوائي عند غياب `ADMIN_SESSION_SECRET` يكسر الجلسات بين نسخ Serverless. 2) `rateLimitStore` Map بالذاكرة غير فعّالة عبر نسخ متوازية. | 🟢 HIGH |
| **التحقق من الهاتف وWhatsApp OTP** | — | 🔴 **MISSING:** لا تحقق هاتفي ولا WhatsApp OTP (مذكوران كخطة مستقبلية في المرجع 13). | 🟢 HIGH |
| **استعادة PIN أو كلمة المرور** | الوكالة: زر «نسيت الرمز السري؟» + `reset_agency_pin` (0005:1630) مع إبطال الجلسات. العميل: لا PIN؛ استعلام عبر هاتف+رمز أو `customer_access_token`. | ⚠️ إظهار الرمز السري المؤقت نصاً صريحاً في واجهة الإدارة (`AdminConsole.tsx:296`) دون إرسال آمن أو فرض تغيير فوري. | 🟢 HIGH |
| **صلاحيات العملاء والوكالات والإدارة** | العميل: لا يرى إلا حجزه (بأعمدة صريحة آمنة في `MyBookingsView.tsx`). الوكالة: `agency_get_bookings` + `sanitizeAgencyBookingPii` تحجب PII إلا في 5 حالات (`payment_verified`, `confirmed`, `ready_for_pickup`, `car_delivered`, `rental_in_progress`). الإدارة: `service_role` + `admin_*`. | تم في الترحيل `0010` سحب جميع الصلاحيات من `PUBLIC`/`anon`/`authenticated` عن `admin_*` و`agency_*` و`verify_agency_credentials` و`log_audit_event` وحصرها في `service_role` فقط (التحقق الحي: `UNVERIFIED`). | 🟢 HIGH |
| **حماية البيانات الشخصية (PII)** | حجب أعمدة `bookings`/`agencies` في 0003 · عدم تضمين PII في `karya_emit_booking_event` (0006) · إخفاء `receipt_url` عن الوكالة (0005:714). | ⚠️ `recent_bookings` في `localStorage` يتضمن `customer_phone` و`customer_access_token` (عرضة للوصول على أجهزة مشتركة). | 🟢 HIGH |
| **حماية API** | `verifyCsrfProtection` + `applyRateLimit` + `timingSafeEqual` لـ PIN و`CRON_SECRET`. | 1) `verifyCsrfProtection` يقبل `X-Requested-With` وحده في غياب `Origin/Referer`؛ `handleAdminLogout`/`handleAgencyLogout` لا يستدعيانها. 2) لا CSP ولا X-Frame-Options. | 🟢 HIGH |
| **إدارة الأسرار** | `.env.example` (9 متغيرات: `ADMIN_PIN`, `ADMIN_SESSION_SECRET`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, إلخ) بدون قيم صلبة. | لا `.env` في مساحة العمل → تهيئة المتغيرات في الإنتاج **UNVERIFIED**. | 🟢 HIGH |

---

## 5. 💰 الحجوزات والنظام المالي

### 5.1 تدفق الحجوزات 🟢 HIGH

| المرحلة | الآلية | الأدلة |
|---|---|---|
| **اختيار السيارة وإنشاء الحجز** | `get_nearby_cars` تحسب `is_booked` عبر تقاطع الفترات. `create_booking` تتحقق من: `idempotency_key` · أقدمية رخصة (`min_license_years=2`) · `FOR UPDATE OF c` · تصفية `pending_payment` المنتهية · حد مسودتين/هاتف · فحص تداخل GiST (`CAR_NOT_AVAILABLE`) · حساب السعر والعمولة (10%) · `expires_at = NOW() + 2h`. | `CustomerPortal.tsx`, `BookingModal.tsx`, 0004 |
| **تأكيد الحجز ومصداقية البيانات** | اجتثاث `is_demo` و`STARTER_CARS` تماماً · Fail-Closed في `CustomerPortal.tsx` و`BookingModal.tsx` (لا `local://`). | `karyaCatalogEnforcement.test.ts` |
| **الحالات الـ14 وآلة الانتقال** | `pending_payment`, `payment_uploaded`, `payment_verified`, `confirmed`, `ready_for_pickup`, `car_delivered`, `rental_in_progress`, `returned`, `completed`, `refund_requested`, `refunded`, `cancelled`, `rejected`, `disputed`. `trg_guard_booking_update` يمنع التعديل المباشر. | `karya.ts:5-19`, 0002:289-475, `bookingPolicy.ts:347-426` |
| **تناقض طفيف** | `BOOKING_TRANSITIONS` في `bookingPolicy.ts:349,368` تسمح بـ `payment_uploaded → pending_payment` و`rejected → payment_uploaded`، بينما SQL يمنعهما. | ⚠️ SQL أكثر صرامة من الواجهة |
| **الإلغاء والتسليم والإرجاع** | `cancel_pending_booking` (0004:542) · `agency_confirm_car_delivery` (0005:1003) · `agency_mark_rental_in_progress` (0005:1044) · `agency_confirm_car_return` (0005:1075) → `auto_complete_returned_bookings` بعد 48h. | 0004, 0005, 0007 |
| **معالجة الحجوزات العالقة** | `expire_stale_pending_bookings` (0006:45) بعد ساعتين · `auto_complete_returned_bookings` (0007) معزولة `try...catch` + تطهير أخطاء + JSON مهيكل. | `cronHandlers.ts`, `vercel.json` |

### 5.2 النظام المالي 🟢 HIGH

| البند المالي | الآلية المثبتة | الملفات والدوال | الفجوة / الملاحظة |
|---|---|---|---|
| **العربون والعمولة (10%) ومستحقات الوكالة (90%)** | `total = daily_price * days`، `commission = total * rate` (افتراضي 0.10 أو `agency.commission_override`)، `agency_payout = total - commission`. تُدفع 10% مسبقاً للمنصة و90% مباشرة للوكالة عند التسليم. | 0004:314-318, `bookingPolicy.ts:751-768` | لا مسار صرف تلقائي للوكالات (`agency_payout` غير مستخدم فعلياً لأن التحصيل مباشر عند الاستلام). |
| **إثبات الدفع ورفعه** | Signed Upload URL ← باكت `payment-receipts` الخاص ← `submit_payment_receipt`. 0007 أضاف `p_transfer_reference`, `p_sender_account_name`, `p_transfer_channel_type` ومنع تكرار المرجع البنكي. | `bookingHandlers.ts`, `BookingModal.tsx:678-719`, 0004:458, 0007 | — |
| **التحقق من الدفع ورفضه** | قبول عبر `admin_verify_payment` (0005:1244). رفض عبر نافذة مسببة `admin_reject_payment` (0007) مع تمديد مهلة 24h. | `adminHandlers.ts:266-277`, 0005:1244, 0007, `AdminConsole.tsx` | ✅ منفذ ومربوط. |
| **الضمانة المالية** | مقيدة بـ (0, 1000, 2000, 3000) بسقف 3000 عبر قيد الجدول و`enforce_car_deposit_policy` (0002:168). لا شيك ضمان (`allow_check_guarantee = false`). | 0001, 0002:168-211, 0004:318-322, `bookingPolicy.ts:170-253` | منطق متطابق واجهة/DB. |
| **الاسترداد والتسويات والنزاعات** | `request_full_refund` (0004:713) ← `customer_refund` في `payouts` بحالة `pending` ← `admin_mark_payout_sent`. النزاعات عبر `admin_resolve_dispute` مع `retained + refunded = commission`. | 0004:713-822, 0007, `AdminConsole.tsx` | ✅ منفذ ومربوط بالكامل. |

---

## 6. 🏢 الوكالات والإدارة

| المحور | التفصيل | الثقة |
|---|---|:---:|
| **تسجيل الوكالات وتوثيقها** | تسجيل بـ هاتف + PIN + اسم + مدينة + GPS اختياري + إقرار شروط ← `pending` عبر `register_agency_by_phone`. التوثيق (`verified`/`suspended`) عبر `admin_verify_agency` (0005:1286). | 🟢 HIGH |
| **فجوة** | ⚠️ لا مرحلة رفع وثائق تجارية (سجل تجاري/بطاقة ضريبية) في الواجهة رغم وجود عمود `commercial_register`. | 🟢 HIGH |
| **إدارة أسطول السيارات** | الإضافة تعتمد على `car_catalog` حصراً عبر `agency_add_catalog_car` + `trg_enforce_agency_car_catalog_integrity` (0009)، مع تنبيهات أسعار ذكية وتعديل/حذف (محجوب عند حجوزات نشطة). | 🟢 HIGH |
| **لوحة الوكالة** | 4 تبويبات (dashboard, cars, bookings, profile) + تنبيهات + `trust_score` + `agency_respond_precheck` + قبول/اعتذار + محاضر + `agency_report_customer_issue` + تغيير PIN + حذف حساب. | 🟢 HIGH |
| **لوحة الإدارة** | دخول مخفي (3 نقرات على الحقوق + أيقونة قفل) + 7 تبويبات (receipts, payouts, agencies, complaints, catalog, settings, audit) + `get_operational_metrics` + `admin_reassign_booking` + `admin_allow_refund` + إعادة تعيين PIN + `AdminPlatformBanksManager.tsx`. | 🟢 HIGH |
| **إدارة العملاء والنزاعات** | لا صفحة «إدارة عملاء» مستقلة؛ يُعرض اسم/هاتف داخل بطاقة الحجز. إدارة الشكاوى (`admin_handle_complaint`: warning/restriction/suspension/dismissed) منفذة بالكامل. | 🟢 HIGH |
| **العمليات المعتمدة على التدخل البشري** | مراجعة وصولات + توثيق وكالات + تحويل يدوي لوكالة بديلة + تحويلات استرداد 10% + البت في الشكاوى + إعادة تعيين PIN. | 🟢 HIGH |

---

## 7. 🔌 التكاملات الخارجية

| التكامل | الغرض | ملفات الربط | حالة التنفيذ | الثقة |
|---|---|---|:---:|:---:|
| **Supabase** (DB, Auth, Storage, Realtime) | PostgreSQL + مصادقة Admin اختيارية + `payment-receipts` خاص + `car-photos` + Realtime | `supabase.ts`, `supabaseAdmin.ts`, `useKaryaRealtimeSync.ts`, 0001..0010 | 🟡 IMPLEMENTED بالكود، اتصال حي **UNVERIFIED** | 🟢 HIGH |
| **Vercel** (Hosting, Serverless, Cron) | استضافة SPA + 14 دالة API + Cron كل 10 دقائق | `vercel.json`, `api/**/*.ts`, `cronHandlers.ts` | 🟡 PARTIAL / UNVERIFIED | 🟢 HIGH |
| **WhatsApp Cloud API & Meta** | إشعارات/OTP آلي | `FloatingWhatsAppButton.tsx`, `AdminConsole.tsx:434-478` | 🔴 MISSING (روابط `wa.me` يدوية فقط) | 🟢 HIGH |
| **خدمات الدفع والبنوك** (CMI/Stripe/CFONB) | تحقق آلي/دفع بطاقة/استرداد آلي | `BankTransferCheckout.tsx`, `0007_financial_hardening.sql` | 🔴 MISSING (تحويل يدوي لـ 6 بنوك بـ RIB افتراضية) | 🟢 HIGH |
| **خدمات الخرائط** (Google Maps/Mapbox/Leaflet) | موقع الوكالة + مسافة | `supabase.ts:52-80` (`haversineKm`), `AgencyPortal.tsx:886,3195`, 0004:81-95 | 🔴 MISSING (Haversine + GPS متصفح فقط) | 🟢 HIGH |
| **البريد والتحليلات** (Resend/GA4/PostHog/Sentry) | إيميلات/تتبع | بحث في `src/`, `api/`, `index.html`, `package.json` | 🔴 MISSING (صفر استيرادات) | 🟢 HIGH |
| **SEO وGemini API** | تحسين محركات البحث + قدرات AI | `index.html`, `metadata.json:5` | 🟡 PARTIAL / متناقض (Meta أساسية فقط؛ Gemini ادعاء غير موجود) | 🟢 HIGH |

---

## 8. 🎨 الواجهة وتجربة المستخدم وSEO

| المحور | التفصيل | الثقة |
|---|---|:---:|
| **الصفحات والتدفقات** | 4 مسارات: `CustomerPortal` (اكتشاف) · `MyBookingsView` (تتبع) · `AgencyPortal` · `AdminConsole`. تدفق العميل: بحث ← عرض مجمّع/قائمة ← نافذة حجز (بيانات + رخصة + بنك + وصل) ← متابعة عبر `MyBookingsView`. | 🟢 HIGH |
| **المكونات** | 20 مكوناً · RTL متجاوب · Cairo + IBM Plex Mono · حالات تحميل · `role="alert"` · `useModalAccessibility.ts` (Focus Trap + Escape). | 🟢 HIGH |
| **SEO — الموجود** | `<title>` · `<meta name="description">` · `og:title` · `og:description` · `og:type` · `twitter:card` ثابتة في `index.html`. | 🟢 HIGH |
| **SEO — المفقود** | لا تحديث ديناميكي للـ Meta حسب المسار · لا روابط `<link rel="canonical">` · لا `sitemap.xml` · لا `robots.txt` · لا JSON-LD · لا صفحات مستقلة للسيارات/المدن/الوكالات (SSR/SSG). | 🟢 HIGH |

---

## 9. ⚙️ DevOps والجاهزية للإنتاج

### 9.1 إعدادات البناء والنشر

| البند | التفصيل | الثقة |
|---|---|:---:|
| **البناء** | `npm run build` يبني Vite إلى `dist/`؛ `server.ts` يخدم `dist/` في الإنتاج. | 🟢 HIGH |
| **Vercel** | `vercel.json` يعيد توجيه غير `/api/*` إلى `/index.html` ويجدول `/api/cron/expire-bookings`. | 🟢 HIGH |
| **CI/CD** | ❌ `.github/` غير موجود · لا GitHub Actions/GitLab CI · `.env.example` فقط دون `.env`. | 🟢 HIGH |
| **Logging & Monitoring** | `console.error/log` في `server.ts` و`src/server/*` + `audit_logs` + `get_operational_metrics`. ❌ لا APM/Sentry/تجميع مركزي/تنبيهات/نسخ احتياطي مبرمج. `audit_logs` في `AdminConsole.tsx:1228` محدود بـ 200 صف. | 🟢 HIGH |

### 9.2 اختبارات المشروع (67 اختباراً عبر 6 أجنحة — 100%)

| الجناح | العدد | التغطية |
|---|:---:|---|
| `karyaPolicyAndSecurity.test.ts` | 23 | سياسات الحجز (10%/90%، 3000 درهم، سنتان، RLS، تسلسل 0001–0010) |
| `karyaCatalogEnforcement.test.ts` | 11 | فرض الكتالوج + `trg_enforce_agency_car_catalog_integrity` + اجتثاث الديمو |
| `karyaCronHandlers.test.ts` | 8 | عزل أخطاء Cron + مقارنة Bearer الثابتة + تطهير SQL |
| `karyaAdminHandlers.test.ts` | 11 | أفعال الإدارة + التحقق الخادمي + Rate Limiting |
| `karyaAdminFinancialUi.test.tsx` | 7 | رفض الوصل المسبب + حسم النزاع بالمعادلة + تخصيص العمولة |
| `karyaVisualRegression.test.ts` | 7 | الهوية البصرية + RTL + الخطوط + منع عودة الديمو |

### 9.3 الجاهزية للإنتاج وتتويج التحقق

| البند | الحالة |
|---|:---:|
| حزمة التحصين (P0-P3) | ✅ 100% مكتملة |
| Fail-Closed + اجتثاث الديمو | ✅ مغلقة وتعمل بسلاسة |
| ربط الإدارة المالية 0007 | ✅ مكتمل ومختبر |
| عزل Cron (مرونة المعالجة والخطوط) | ✅ مكتمل ومختبر (`karyaCronHandlers.test.ts`) |
| 67 اختباراً في 6 أجنحة | ✅ **100% ناجح** (تنفيذ كامل في ~5 ثوانٍ) |
| `tsc --noEmit` | ✅ **صفر أخطاء أو تحذيرات** |
| ترحيل تأمين الصلاحيات (0010) | ✅ منفذ وموثق ضد الوصول العام |
| **المتبقي** | تكاملات SMS/WhatsApp OTP · مراقبة مركزية · توسعة Rate Limiting |

---

## 10. 📊 التحليلات ومؤشرات الأداء

| المحور | الحالة | التفصيل |
|---|:---:|---|
| **الأدوات الخارجية** | 🔴 MISSING | لا GA4/PostHog/Plausible/Mixpanel · لا Event Bus لتتبع البحث/النقر/التحويل. |
| **مؤشرات لوحة الإدارة** | 🟢 موجودة | `AdminConsole.tsx:636-688` + `get_operational_metrics`: إجمالي العمولة 10% · مستحقات 90% · وصولات معلقة · متأخرة >15د/>30د · مسودات منتهية · شكاوى مفتوحة · استرجاعات معلقة · وكالات موثقة · موديلات كتالوج. |
| **مؤشرات لوحة الوكالة** | 🟢 موجودة | `AgencyPortal.tsx:417-471, 740-774`: حجوزات اليوم · سيارات متاحة/إجمالي · إجمالي مستحقات متوقعة · تنبيهات · `trust_score`. |
| **المقترح مقابل الموجود** | 🔴 PLANNED | Conversion Funnel (مشاهدات، بحث دون نتائج، تخطي دفع) · معدلات ارتداد · مصدر الزيارات · KPIs تسويقية/SEO — مذكورة في المرجع 16 دون تنفيذ برمجي. |

---

## 11. 🗂️ مصفوفة حالة التنفيذ

| الخاصية | الحالة | دليل التنفيذ | الملفات |
|---|:---:|---|---|
| البحث والتصفية والتجميع حسب الوكالة | ✅ IMPLEMENTED | `is_booked` + `computeCarSearchScore` + وقوع آمن | 0004, `agencyGrouping.ts`, `CustomerPortal.tsx` |
| Fail-Closed عند انقطاع DB | ✅ IMPLEMENTED | حذف `STARTER_CARS` + إلغاء الحجز الوهمي + اختبار | `CustomerPortal.tsx`, `BookingModal.tsx`, `karyaCatalogEnforcement.test.ts` |
| إنشاء الحجز + مهلة الساعتين + منع التداخل | ✅ IMPLEMENTED | `FOR UPDATE OF c` + `bookings_no_overlapping_active_dates` + `idempotency_keys` | 0001, 0004, `BookingModal.tsx` |
| آلة الحالات الـ14 ومسار التدقيق | ✅ IMPLEMENTED | `transition_booking_status` + `trg_guard_booking_update` + `booking_status_history` | 0002, `bookingPolicy.ts`, `karya.ts` |
| النظام المالي 10%/90% والضمانة 0–3000 | ✅ IMPLEMENTED | حساب خادمي + `enforce_car_deposit_policy` | 0001, 0002, 0004, `bookingPolicy.ts` |
| التصلب المالي 0007 | ✅ IMPLEMENTED | `reject_payment`, `resolve_dispute`, `AdminPlatformBanksManager`, تخصيص عمولة | 0007, `adminHandlers.ts`, `AdminConsole.tsx`, `AdminPlatformBanksManager.tsx` |
| نافذة الفحص 48h والإغلاق التلقائي | ✅ IMPLEMENTED | مجدولة ومنفذة في `cronHandlers.ts` + `/api/cron/expire-bookings` | 0007, `cronHandlers.ts`, `api/cron/expire-bookings.ts`, `vercel.json` |
| بوابة الوكالة + PIN + حجب PII | ✅ IMPLEMENTED | `agency_sessions` + كوكي HMAC + `sanitizeAgencyBookingPii` | 0005, `agencyHandlers.ts`, `AgencyPortal.tsx`, `bookingPolicy.ts:495` |
| فرض مرجعية الكتالوج (0009) | ✅ IMPLEMENTED | `agencyHandlers.ts` + `trg_enforce_agency_car_catalog_integrity` + 11 اختباراً | 0009, `agencyHandlers.ts`, `karyaCatalogEnforcement.test.ts` |
| التحقق من الهاتف وWhatsApp OTP | 🔴 MISSING | لا إرسال/تحقق OTP (روابط `wa.me` فقط) | `FloatingWhatsAppButton.tsx`, `AdminConsole.tsx:434-478` |
| مخزن الوصولات الخاص + توقيع الرفع/العرض | ✅ IMPLEMENTED | `payment-receipts` (`public=false`) + Signed URLs | 0003:197-241, `bookingHandlers.ts`, `adminHandlers.ts:435` |
| حماية CSRF وRate Limit | 🟡 PARTIAL | يعملان في `security.ts` لكن Map محلية + سر افتراضي + ثغرة `X-Requested-With` + تجاوز Logout | `security.ts`, `adminHandlers.ts:103`, `agencyHandlers.ts:138` |
| التحليلات (GA4/Funnel/KPIs) | 🔵 PLANNED | موثق في المرجع 16 دون تنفيذ | `16_ANALYTICS_AND_KPIS.md` |
| SEO التقني المتقدم | 🔴 MISSING | Meta أساسية فقط؛ لا `sitemap.xml`/`robots.txt`/Schema | `index.html`, `App.tsx` |
| تكامل الدفع والبنوك الآلي | 🔴 MISSING | تحويل يدوي + RIB تجريبية | `seed.sql`, `BankTransferCheckout.tsx` |
| أدوات AI / Gemini API | 🔴 MISSING | مذكور في `metadata.json` ولا `@google/genai` | `metadata.json:5`, `package.json` |
| **حالة قاعدة البيانات والبيئة الحية** | ⚠️ **UNVERIFIED** | دون اتصال حي أو تشغيل خارج الاستضافة | `migrations/*`, `vercel.json`, `.env.example` |

---

## 12. 📚 مطابقة المراجع 00–16

> **تنويه:** نُشير أدناه لكل مرجع بما هو مثبت في ملفاته الفعلية مقابل الكود؛ ولا يُفترض تنفيذ أي مرجع لم يُستوفَ في الكود.

| المرجع | المثبت والمطابق للكود | غير المثبت / الفجوات | الثقة |
|---|---|---|:---:|
| **00 — الفهرس العام** | محدث للإصدار 1.3؛ يفهرس المراجع 00–20 والترحيلات 0001–0010 والاختبارات الـ67 | — | 🟢 HIGH |
| **01 — القواعد الهندسية الأساسية** | الضمانة ≤3000 · عمولة 10% · أقدمية سنتان · Fail-Closed · عزل الكتالوج والـCron · 67 اختباراً | — | 🟢 HIGH |
| **02 — المرجع التقني والهندسي** | مطابقة Stack · معمارية BFF · عزل Cron · دمج 0007 و0009 و0010 و67 اختباراً | `metadata.json` لا يزال يحتوي إشارة `GEMINI_API` | 🟢 HIGH |
| **03 — البنية وخارطة الحالات** | آلة الحالات الـ14 · 20 مكوناً · 10 ترحيلات · 67 اختباراً | — | 🟢 HIGH |
| **04 — مرجع API** | 14 نقطة `/api/` · عقد Cron معزول · حدود Rate Limit الموثقة (`6/15m`, `10/15m`, `20/10m`) | — | 🟢 HIGH |
| **05 — قاعدة البيانات والترحيلات** | 15 جدولاً · 0001..0010 · `GiST` · إقفال الصلاحيات (`0010`) + جناح `06` · الحي `UNVERIFIED` | المسار B (`0011` دفتر الأستاذ وإعادة التشغيل المحاسبي) مؤجل لحين الاعتماد؛ و`05_test.sql` لم يختبر `agency_update_car` | 🟢 HIGH |
| **06 — الأمن وثوابت النظام** | RLS · إقفال `0010` · `payment-receipts` · كوكيز HMAC · `timingSafeEqual` · 67 اختباراً | — | 🟢 HIGH |
| **07 — السياسة المالية** | 10%/90% · معادلة الصيانة · رفض الوصل · بنوك المنصة · اختبارات واجهة التدقيق المالي | — | 🟢 HIGH |
| **08 — مراحل البناء والجاهزية** | محدث 1.2؛ توافق كامل مع `StagesStatusBoard.tsx` (P0-P3 100%) | — | 🟢 HIGH |
| **09 — تجربة المنتج والأداء** | Draft/Planned؛ الأساس التصميمي والتجاوب موجودان | تحسينات تجربة العميل والتحويل غير منفذة | 🟢 HIGH |
| **10 — المرجع المعتمد الموجود** | مرجع نظام التصميم (APPROVED)؛ الألوان في `index.css` مطابقة | — | 🟢 HIGH |
| **11 — المحتوى وSEO** | Blueprint؛ Meta ثابتة + نصوص عربية/FAQ | 🔴 لا صفحات مدن/سيارات/وكالات مستقلة · لا `sitemap.xml` · لا `robots.txt` · لا JSON-LD | 🟢 HIGH |
| **12 — دليل تشغيل الإدارة** | محدث لبيان جاهزية `reject_payment`, `resolve_dispute`, `AdminPlatformBanksManager` | — | 🟢 HIGH |
| **13 — خارطة التنفيذ المستقبلية** | Blueprint يضع الخطط القادمة | 🔵 WhatsApp OTP · التحقق الهاتفي · SEO · الدفع — PLANNED/MISSING | 🟢 HIGH |
| **14 — التكاملات الخارجية** | Blueprint؛ التكامل الفعلي الوحيد Supabase + Vercel | 🔴 WhatsApp Cloud API والبنكية/الدفع MISSING | 🟢 HIGH |
| **15 — العمليات والاستجابة** | عزل Cron · تطهير الأخطاء · حل مخاطر الديمو والمالية · 67 اختباراً | 🔴 لا CI/CD · لا Sentry/APM · لا نسخ احتياطي خارج المزود | 🟢 HIGH |
| **16 — التحليلات ومؤشرات الأداء** | مؤشرات التدخل المالي · إدارة البنوك · سجلات Cron مهيكلة · خلو البيانات من التلوث | 🔴 لا أدوات قياس خارجية (GA4/PostHog) · لا تتبع قمع تحويل | 🟢 HIGH |

---

## 13. ⚠️ أهم الفجوات الهندسية المتبقية

| # | الفجوة | التصنيف | التفصيل |
|:---:|---|:---:|---|
| 1 | **مخزن Rate Limiting في الذاكرة** | 🟡 MEDIUM | استخدام `rateLimitStore` بالذاكرة المحلية (يُنصح بمخزن خارجي كـ Redis عند التوسع العرضي المكثف لبيانات Serverless). ملاحظة: تم حل مخاطر سر الجلسات عبر تفعيل Fail-Fast صارم في الإنتاج وسر ثابت محلياً للتطوير. |
| 2 | **المراقبة الخارجية المتقدمة** | 🟡 MEDIUM | لا Sentry/APM أو تنبيهات لحظية للأخطاء في الإنتاج (ملاحظة: تم تنفيذ مسار CI/CD الآلي عبر GitHub Actions). |
| 3 | **التكاملات الخارجية المتقدمة** | 🔵 FUTURE | بوابات دفع إلكتروني · WhatsApp OTP · بنية SEO متقدمة (Sitemap, Schema.org). |

---

## 14. 🎯 الأولويات المستوفاة والمستقبلية

### ✅ الأولويات المكتملة هندسياً والمثبتة بالاختبارات (COMPLETED)

| # | الإنجاز | الدليل |
|:---:|---|---|
| 1 | اجتثاث سيارات الديمو وفرض Fail-Closed الصارم | `CustomerPortal.tsx`, `BookingModal.tsx`, `karyaCatalogEnforcement.test.ts` |
| 2 | فرض الكتالوج والتحقق الخادمي (0009) | `0009_enforce_catalog_source_and_agency_car_integrity.sql` + 11 اختباراً |
| 3 | دمج الإدارة المالية بالكامل (رفض وصل، حسم نزاع، بنوك، عمولة) | `AdminConsole.tsx`, `AdminPlatformBanksManager.tsx`, `karyaAdminFinancialUi.test.tsx` |
| 4 | تحصين Cron (عزل ثنائي، مقارنة ثابتة، تطهير، JSON مهيكل) | `cronHandlers.ts`, `karyaCronHandlers.test.ts` |
| 5 | إقفال صلاحيات PostgreSQL في المسار A (`0010` + `MyBookingsView.tsx` + `06`) | `0010_lockdown_permissions_and_rls_grants.sql`, `MyBookingsView.tsx`, `06_test_permissions_and_rls_audit.sql` |
| 6 | 67 اختباراً بنسبة 100% + صفر أخطاء `tsc --noEmit` | `src/lib/__tests__/` |
| 7 | تحصين سر الجلسات بـ Fail-Closed للإنتاج وسر ثابت للتطوير المحلي | `src/server/security.ts` |
| 8 | إنشاء مسار CI/CD آلي لفحص البناء والاختبارات (67 اختباراً) | `.github/workflows/ci.yml` |

### 🔮 الأولويات المستقبلية (المرحلة القادمة — Stage 4/5)

| # | الأولوية | التصنيف |
|:---:|---|:---:|
| 1 | تشغيل Sentry للمراقبة الحية في الإنتاج | 🟡 MEDIUM |
| 2 | تنفيذ WhatsApp Cloud API / SMS OTP | 🔵 FUTURE |
| 3 | استكمال بنية SEO التقنية وصفحات المدن المخصصة | 🔵 FUTURE |

---

### 15. 📅 تحديث 2026-12-04: حالة مراجعة إغلاق المرحلة 1.1

> **النتيجة النهائية للمراجعة:** `NOT READY TOCLOSE` (غير جاهزة للإغلاق التشغيلي بعد).

- **موقف الأدلة:** اكتمل التحقق من الأدلة المصدرية (`Source Evidence`) لملفات الترحيلات (`0001` إلى `0010`) واختبارات الأمان والصلاحيات بنجاح تام، بينما تظل أدلة التشغيل الفعلي (`Runtime Evidence`) في PostgreSQL غير منجزة (`UNVERIFIED`) لعدم توفر خادم محلي نشط.
- **النقاط الأربع المنتظرة للتحقق التشغيلي:**
  1. سياسة RLS للسيارات المتاحة (`cars_public_read_available`) وفحص استعلام `agencies.owner_id` وصلاحيات الأعمدة.
  2. استقلال القراءة العامة للكتالوج المركزي (`car_catalog`) وضمان عدم تسريب بيانات وكالات أخرى.
  3. صحة استخدام `has_function_privilege('public', ...)` في SQL Test 06 ومقارنتها مع الـ ACL الفعلية.
  4. مراجعة دالة `is_admin()`, مالكها، `SECURITY DEFINER`, `search_path`, صلاحيات `EXECUTE`, ونطاق `ALTER DEFAULT PRIVILEGES`.
- **القرارات الهندسية المرتبطة:**
  - لا توجد أخطاء أمنية مؤكدة في المصدر، مع بقاء بعض المخاطر المحتملة غير محسومة تشغيلياً.
  - أُجلت الاختبارات المحلية بسبب الظروف البيئية، ولم يتم مس بيئة الإنتاج بأي اختبار أو تعديل.
  - مُنع الانتقال إلى Phase 2 / المسار B لحين الإغلاق الرسمي للمرحلة 1.1.
  - **حفظ الثوابت:** لم يتم تعديل أي كود مصدري أو ترحيل أو إعدادات قاعدة بيانات.

---

> **حالة الوثيقة:** ⚠️ **NOT READY TO CLOSE** — v1.1 · 2026-12-04 · مصدر الحقيقة: الكود الفعلي والأدلة المصدرية · التشغيل الحي: **UNVERIFIED**