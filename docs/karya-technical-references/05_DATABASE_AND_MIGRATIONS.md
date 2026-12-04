---
project: Karya
document_status: APPROVED
version: 2.3
last_verified: 2026-12-03
source_of_truth: actual_code
---

# 📚 مرجع قاعدة البيانات والترحيلات — Karya (Database & Migrations Reference)

> **المرجع الشامل والمعتمد لمخطط قاعدة بيانات PostgreSQL (Supabase)، تسلسل الترحيلات (0001–0010)، القيود الذرية، الدوال، وسياسات الأمان.**

| البند | القيمة |
|---|---|
| المشروع | Karya — منصة وساطة كراء السيارات بالمغرب |
| الحالة | ✅ **APPROVED** |
| الإصدار | 2.3 (تصميم محسن، جداول ذكية متقدمة، وترتيب منهجي لمراحل المحتوى) |
| مصدر الحقيقة | `supabase/migrations/0001..0010` · `supabase/seed.sql` · `supabase/test/01..06` |

---

## 📑 خريطة المراحل والمحاور التقنية
1. **المرحلة الأولى: هندسة المخطط والجداول الـ 15 (الجداول الذكية للأعمدة والعلاقات)**
2. **المرحلة الثانية: تسلسل الترحيلات (0001–0010) وقابلية التشغيل**
3. **المرحلة الثالثة: القيود الذرية ومنع الحجز المزدوج (`GiST`)**
4. **المرحلة الرابعة: الدوال (RPCs)، المشغلات، ومحرك الحالات (14 حالة)**
5. **المرحلة الخامسة: سياسات الأمان (RLS)، حجب الأعمدة (`PII`)، وحوايا التخزين**
6. **المرحلة السادسة: التدفق المالي والمحاسبي والملاحق الهندسية والاختبارات**

---

# المرحلة الأولى: هندسة المخطط والجداول الـ 15 (الجداول الذكية)

تعتمد المنصة على **15 جدولاً أساسياً** موزعة على 4 فئات وظيفية متكاملة تضمن أعلى معايير النزاهة وسرعة الاستعلام:

## الجدول الذكي الأول: فئات الجداول والترابط المعماري
| الفئة الوظيفية | الجداول التابعة | الدور الأساسي ونطاق المسؤولية | سلوك الحذف المرتبط (`ON DELETE`) |
|---|---|---|---|
| **مرجعية المنصة** | `cities`, `platform_admins`, `platform_banks`, `platform_settings` | إعدادات النظام، المشرفون، المدن، والقنوات البنكية | `RESTRICT` / حماية مطلقة |
| **الوكالات والأسطول** | `agencies`, `agency_sessions`, `car_catalog`, `agency_cars` | إدارة الوكالات، جلسات الدخول، كتالوج النماذج، والأسطول | `CASCADE` للسيارات، `RESTRICT` للكتالوج |
| **الحجوزات والمالية** | `bookings`, `booking_status_history`, `idempotency_keys`, `payouts` | إدارة الحجوزات، سجل الحالات، مفاتيح منع التكرار، والمدفوعات | `CASCADE` للحجوزات والسجلات |
| **الثقة والتدقيق** | `agency_reviews`, `booking_complaints`, `audit_logs` | تقييمات العملاء، شكاوى النزاعات، وسجل التدقيق الأمني | `CASCADE` للبلاغات والتقييمات |

## الجدول الذكي الثاني: تفاصيل الأعمدة الأساسية للجداول الـ 15
| اسم الجدول | المفتاح الأساسي (PK) | المفاتيح الأجنبية (FKs) | الأعمدة المميزة والرئيسية |
|---|---|---|---|
| `cities` | `slug` (VARCHAR) | — | `name_ar`, `name_fr`, `is_active`, `display_order` |
| `platform_admins` | `id` (UUID) | — | `username`, `pin_hash`, `role` (`super_admin`/`ops_admin`) |
| `platform_banks` | `id` (UUID) | — | `name`, `rib`, `holder_name`, `channel_type`, `is_active` |
| `platform_settings` | `id` (INT) | — | `default_commission_rate`, `max_deposit_amount`, `min_license_years` |
| `agencies` | `id` (UUID) | — | `name`, `phone`, `pin_hash`, `trust_score`, `commission_override` |
| `agency_sessions` | `id` (UUID) | `agency_id` → `agencies(id)` | `token_hash`, `expires_at` |
| `car_catalog` | `id` (UUID) | — | `brand`, `model`, `category`, `image_url` (سقف 50 موديلاً) |
| `agency_cars` | `id` (UUID) | `agency_id`, `catalog_id` | `daily_price`, `deposit_amount`, `is_available` |
| `bookings` | `id` (UUID) | `agency_id`, `agency_car_id`, `platform_bank_id` | `booking_ref`, `customer_phone`, `delivery_at`, `days`, `status`, `total_amount` |
| `booking_status_history` | `id` (UUID) | `booking_id` → `bookings(id)` | `old_status`, `new_status`, `changed_by`, `notes` |
| `idempotency_keys` | `id` (UUID) | — | `key` (UNIQUE), `response` (JSONB) |
| `payouts` | `id` (UUID) | `booking_id`, `agency_id` | `amount`, `status`, `transfer_type`, `recipient_rib` |
| `agency_reviews` | `id` (UUID) | `booking_id` (UNIQUE), `agency_id` | `rating` (1–5), `comment` |
| `booking_complaints` | `id` (UUID) | `booking_id`, `agency_id` | `complaint_type`, `details`, `status` |
| `audit_logs` | `id` (UUID) | — | `actor_id`, `action`, `entity_type`, `details`, `correlation_id` |

---

# المرحلة الثانية: تسلسل الترحيلات (0001–0010) وقابلية التشغيل

يتم نشر قاعدة البيانات عبر 10 مراحل ترقية متسلسلة متبوعة بملف التأسيس (`seed.sql`):

## الجدول الذكي الثالث: خريطة الترحيلات ونظام التشغيل
| رقم الترحيل | اسم الملف | النطاق الوظيفي | حالة الأمان وإعادة التشغيل (Re-run) |
|:---:|---|---|---|
| **M01** | `0001_extensions_and_core_tables.sql` | الامتدادات (`pgcrypto`, `btree_gist`) + الجداول الـ 15 | 🟡 إنشاء أولي (يحتاج جداول فارغة) |
| **M02** | `0002_triggers_and_lifecycle_engine.sql` | المشغلات الـ 10 ومحرك الحالات الأساسي | 🟢 آمنة كلياً (`DROP TRIGGER IF EXISTS`) |
| **M03** | `0003_rls_and_storage_hardening.sql` | سياسات RLS (29 سياسة) وحاويات التخزين | 🟡 تتطلب توخي الحذر عند إعادة التشغيل |
| **M04** | `0004_public_and_customer_rpcs.sql` | دوال البحث والحجز للزبون | 🟢 مستقرة |
| **M05** | `0005_agency_session_and_admin_rpcs.sql` | جلسات الوكالة ودوال الإدارة | 🟢 مستقرة (أُؤمِنت لاحقاً في `0010`) |
| **M06** | `0006_realtime_and_cron_jobs.sql` | بث Realtime وجدولة انتهاء المسودات | 🟢 آمنة ومتحققة |
| **M07** | `0007_financial_hardening.sql` | التحصين المالي، حسم النزاعات، ومعادلة التسوية | 🟢 آمنة (`DROP FUNCTION IF EXISTS`) |
| **M08** | `0008_security_and_rls_verification.sql` | تدقيق الأمان وفحص الصلاحيات | 🟢 آمنة |
| **M09** | `0009_enforce_catalog_source_and_agency_car_integrity.sql` | إلزامية `catalog_id` ونزاهة السيارات | 🟢 آمنة (`CONSTRAINT IF EXISTS`) |
| **M10** | `0010_lockdown_permissions_and_rls_grants.sql` | إقفال الصلاحيات الشامل (`REVOKE ALL`) للـ BFF | 🟢 آمنة وتكرارية بالكامل |
| **SEED** | `supabase/seed.sql` | 12 مدينة، 6 بنوك، إعدادات المنصة، و15 موديلاً | 🟢 آمنة (`ON CONFLICT DO NOTHING`) |

---

# المرحلة الثالثة: القيود الذرية ومنع الحجز المزدوج (`GiST`)

تستخدم المنصة قيد استبعاد ذري متقدم لضمان استحالة حجز نفس السيارة في نفس الفترة الزمنية:
- **اسم القيد:** `bookings_no_overlapping_active_dates`
- **الصيغة البرمجية:** `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)`
- **الحالات النشطة المشمولة:** الفترات التي تحجز السيارة فعلياً (`pending_payment`, `payment_verified`, `confirmed`, `ready_for_pickup`, `car_delivered`, `rental_in_progress`).
- **حساب الإرجاع التلقائي:** يُحسب `return_at` تلقائياً كـ `delivery_at + (days * 24 hours)` عبر مشغل قاعدة البيانات لضمان ثبات النطاق الزمني.

---

# المرحلة الرابعة: الدوال (RPCs)، المشغلات، ومحرك الحالات

- **الدوال (`RPCs`):** **66 دالة متميزة** تغطي عمليات البحث، حجز الزبناء، جلسات الوكالات، الإدارة، والتسوية المالية.
- **المشغلات (`Triggers`):** **10 مشغلات** مسؤولة عن تحديث الطوابع الزمنية، حساب المواعيد، مراقبة حد الكتالوج (50 موديلاً)، وحراسة نزاهة حالة الحجز والتسوية.
- **محرك الحالات (14 حالة):** يدير دورة حياة الحجز بدقة عبر `transition_booking_status` بدءاً من `pending_payment` مروراً بـ `confirmed`, `car_delivered`, `rental_in_progress`, `returned`, وصولاً إلى `completed` أو الحالات الاستثنائية (`disputed`, `cancelled`, `refunded`).

---

# المرحلة الخامسة: سياسات الأمان (RLS)، حجب الأعمدة (`PII`)، وحوايا التخزين

1. **تفعيل RLS الشامل:** مُفعّل على جميع الجداول الـ 15 عبر **29 سياسة أمان** تضمن عدم وصول أي طرف لبيانات غير مصرح بها.
2. **عزل البيانات الحساسة (`PII`):** سحب صلاحيات `SELECT` عن أعمدة الأمان الحساسة مثل `pin_hash`، أرقام الحسابات البنكية (`bank_rib`), والبريد والهواتف عن أدوار `anon` و`authenticated`، مع حصر الوصول حصراً عبر واجهات خادمية آمنة (`service_role`).
3. **حاويات التخزين (`Storage Buckets`):**
   - **`payment-receipts`:** خاصة وخفية (`public = false`) مع حماية صارمة ووصول عبر روابط موقعة (Signed URLs).
   - **`car-photos`:** عامة للقراءة (`public = true`) مع تقييد الإضافة والحذف لصلاحيات الإدارة والخدمة فقط.

---

# المرحلة السادسة: التدفق المالي والمحاسبي والملاحق الهندسية

### أ. معادلة التسوية المالية (`10% / 90%`)
تضمن المنصة التزاماً صارماً بالشفافية المالية حيث تُدفع نسبة 10% كعربون/عمولة عبر المنصة وتُسدد ال90% المتبقية عند التسليم، وتخضع حالات النزاع للمعادلة الحتمية:
$$\text{retained\_commission\_amount} + \text{refunded\_amount} = \text{commission\_amount}$$

### ب. تغطية الاختبارات الآلية
- **67 اختباراً آلياً ناجحاً (`100%`)** عبر `vitest` تغطي سياسات الأمان والتسوية والبوابات.
- **فحوصات الـ Lint والبناء:** نجاح تام (`npm run lint` صفر أخطاء و `npm run build` سليم).

---

> **حالة الوثيقة:** ✅ **APPROVED** — الإصدار 2.3 — 2026-12-03.