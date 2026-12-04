---
project: Karya
document_status: APPROVED
version: 2.2
last_verified: 2026-12-03
source_of_truth: actual_code
---

# 📚 مرجع قاعدة البيانات والترحيلات — Karya (Database & Migrations Reference)

> **المرجع الشامل والمعتمد لمخطط قاعدة بيانات PostgreSQL (Supabase)، تسلسل الترحيلات (0001–0010)، القيود الذرية، الدوال، وسياسات الأمان.**

| البند | القيمة |
|---|---|
| المشروع | Karya — منصة وساطة كراء السيارات بالمغرب |
| الحالة | ✅ **APPROVED** |
| الإصدار | 2.2 (إعادة صياغة، تبسيط، وإضافة الجداول التفصيلية الشاملة للجداول الـ 15) |
| مصدر الحقيقة | `supabase/migrations/0001..0010` · `supabase/seed.sql` · `supabase/test/01..06` |

---

## 📑 فهارس المحاور التقنية
1. **هيكل الجداول الـ 15 ومخطط الأعمدة:** التفصيل الكامل لجداول المنصة الأربعة (المرجعية، الوكالات، الحجوزات والمالية، الثقة والتدقيق).
2. **تسلسل الترحيلات (0001–0010) وملف التأسيس:** خريطة التنفيذ، حالة Re-run، وملف `seed.sql`.
3. **القيود الذرية ومنع التداخل (`GiST`):** القيد الزمني الذري وحساب مواعيد التسليم والإرجاع.
4. **الدوال (RPCs)، المشغلات (Triggers)، ومحرك الحالات:** جرد الدوال ومحرك انتقال الحالات (14 حالة).
5. **الأمان، سياسات RLS، حجب الأعمدة والتخزين:** سياسات الوصول، عزل البيانات الحساسة (`PII`)، وحوايا الملفات (`payment-receipts`, `car-photos`).
6. **التدقيق، خطة الإصلاح والملاحق الهندسية:** مصفوفة الصلاحيات، التدفق المالي، ومراجع الاختبارات.

---

# 1. 🗄️ هيكل الجداول الـ 15 في قاعدة البيانات ومخطط الأعمدة

تتكون بنية قاعدة البيانات من **15 جدولاً أساسياً** موزعة على 4 فئات رئيسية لضمان فصل المسؤوليات والنزاهة الكاملة:

## الجدول الشامل لتفاصيل الجداول الـ 15 وأعمدتها الأساسية

| الفئة | اسم الجدول | الأعمدة الأساسية والأنواع | المفاتيح والقيود الرئيسية | الدور الوظيفي |
|---|---|---|---|---|
| **مرجعية المنصة** | `cities` | `slug` (PK), `name_ar`, `name_fr`, `is_active`, `display_order`, `created_at` | PK (`slug`) | تخزين المدن المدعومة في المنصة |
| | `platform_admins` | `id` (PK), `username`, `pin_hash`, `role`, `created_at`, `updated_at` | PK (`id`), Unique (`username`) | حسابات مسؤولي المنصة وحماية PIN |
| | `platform_banks` | `id` (PK), `name`, `rib`, `holder_name`, `is_active`, `channel_type`, `created_at`, `updated_at` | PK (`id`) | قنوات وأحساب الأداء البنكية للمنصة |
| | `platform_settings` | `id` (PK), `default_commission_rate`, `max_deposit_amount`, `min_license_years`, `min_rental_days`, `max_rental_days`, `updated_at` | PK (`id`, قيمته دائماً `1`) | إعدادات المنصة المركزية وقواعد العمل |
| **الوكالات والأسطول** | `agencies` | `id` (PK), `name`, `city`, `phone`, `whatsapp_phone`, `commercial_register`, `bank_name`, `bank_account_holder`, `bank_rib`, `pin_hash`, `verification_status`, `trust_score`, `commission_override`, `restriction_level`, `created_at`, `updated_at` | PK (`id`), Unique (`phone`) | بيانات الوكالات الشريكة ومستويات الموثوقية |
| | `agency_sessions` | `id` (PK), `agency_id`, `token_hash`, `expires_at`, `created_at` | PK (`id`), FK (`agency_id`) | إدارة جلسات الوكالات الآمنة |
| | `car_catalog` | `id` (PK), `brand`, `model`, `category`, `image_url`, `is_active`, `created_at`, `updated_at` | PK (`id`) | الكتالوج المركزي المعتمد للسيارات (بحد أقصى 50 موديلاً) |
| | `agency_cars` | `id` (PK), `agency_id`, `catalog_id`, `daily_price`, `deposit_amount`, `is_available`, `created_at`, `updated_at` | PK (`id`), FK (`agency_id`, `catalog_id` مع `RESTRICT`) | أسطول السيارات المعروض فعلياً من الوكالات |
| **الحجوزات والمالية** | `bookings` | `id` (PK), `booking_ref`, `agency_id`, `agency_car_id`, `customer_name`, `customer_phone`, `customer_license`, `customer_license_years`, `delivery_city`, `delivery_address`, `delivery_at`, `days`, `return_at`, `total_amount`, `commission_amount`, `agency_payout_amount`, `status`, `payment_receipt_url`, `payment_status`, `transfer_reference`, `sender_account_name`, `transfer_channel_type`, `payment_rejection_reason`, `settled_at`, `retained_commission_amount`, `refunded_amount`, `customer_refund_rib`, `customer_access_token_hash`, `platform_bank_id`, `created_at`, `updated_at` | PK (`id`), FKs متعددة | جدول الحجوزات المركزي وحالة الدفع والتسوية المالية |
| | `booking_status_history` | `id` (PK), `booking_id`, `old_status`, `new_status`, `changed_by`, `notes`, `created_at` | PK (`id`), FK (`booking_id`) | سجل تتبع تغير حالات الحجز بدقة |
| | `idempotency_keys` | `id` (PK), `key`, `response`, `created_at` | PK (`id`), Unique (`key`) | منع تكرار العمليات الحرجة |
| | `payouts` | `id` (PK), `booking_id`, `agency_id`, `amount`, `status`, `transfer_type`, `bank_transfer_reference`, `recipient_rib`, `created_at`, `updated_at` | PK (`id`), FKs | أوامر الاسترداد المالي والتحويلات |
| **الثقة والتدقيق** | `agency_reviews` | `id` (PK), `booking_id`, `agency_id`, `rating`, `comment`, `created_at` | PK (`id`), Unique (`booking_id`), FKs | تقييمات العملاء للوكالات (1 إلى 5 نجوم) |
| | `booking_complaints` | `id` (PK), `booking_id`, `agency_id`, `complaint_type`, `details`, `status`, `created_at`, `updated_at` | PK (`id`), FKs | بلاغات وشكاوى النزاعات للعملاء |
| | `audit_logs` | `id` (PK), `actor_id`, `action`, `entity_type`, `entity_id`, `details`, `correlation_id`, `created_at` | PK (`id`) | سجل التدقيق الإداري والأمني الشامل للمنصة |

---

# 2. 🔄 تسلسل الترحيلات (0001–0010) وملف التأسيس

يتم بناء ونشر قاعدة البيانات حصراً عبر سلسلة الترحيلات المرتبة في `supabase/migrations/`:

| المرحلة | الملف | الوظيفة الأساسية |
|:---:|---|---|
| **M01** | `0001_extensions_and_core_tables.sql` | تفعيل الامتدادات (`pgcrypto`, `btree_gist`)، إنشاء الجداول الـ 15، وقيود `GiST`. |
| **M02** | `0002_triggers_and_lifecycle_engine.sql` | إنشاء المشغلات الـ 10، محرك الحالات الأساسي، وقواعد حساب المواعيد والضمانات. |
| **M03** | `0003_rls_and_storage_hardening.sql` | تفعيل RLS (29 سياسة)، تأمين حاويات التخزين (`payment-receipts`, `car-photos`). |
| **M04** | `0004_public_and_customer_rpcs.sql` | توفير واجهات البحث للجمهور ودوال حجز الزبون (`create_booking`). |
| **M05** | `0005_agency_session_and_admin_rpcs.sql` | إعداد جلسات الوكالات ودوال لوحة التحكم والإدارة. |
| **M06** | `0006_realtime_and_cron_jobs.sql` | تفعيل بث Realtime وتطهير المسودات منتهية الصلاحية (`expire_stale`). |
| **M07** | `0007_financial_hardening.sql` | التحصين المالي، معادلة التسوية، حسم النزاعات، وبنوك المنصة. |
| **M08** | `0008_security_and_rls_verification.sql` | تدقيق سياسات الأمان وتأكيد عزل الصلاحيات. |
| **M09** | `0009_enforce_catalog_source_and_agency_car_integrity.sql` | إلزامية `catalog_id` لسيارات الأหลول ومنع التزوير عبر `RESTRICT`. |
| **M10** | `0010_lockdown_permissions_and_rls_grants.sql` | إقفال الصلاحيات (`REVOKE ALL`)، قصر دوال الإدارة والوكالة على `service_role`، ومنح الأعمدة الآمنة. |
| **SEED** | `supabase/seed.sql` | إدراج 12 مدينة، 6 بنوك رئيسية، إعدادات المنصة، و15 موديلاً في الكتالوج. |

---

# 3. 🔒 القيود الذرية ومنع الحجز المزدوج (`GiST`)

تستخدم المنصة قيد استبعاد ذري متقدم في جدول `bookings` لمنع تداخل الحجوزات لنفس السيارة في نفس الفترة الزمنية:
- **اسم القيد:** `bookings_no_overlapping_active_dates`
- **آلية العمل:** `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)`
- **الحالات النشطة المشمولة:** الحجوزات التي تحجز الفترة (مثل `pending_payment`, `payment_verified`, `confirmed`, `ready_for_pickup`, `car_delivered`, `rental_in_progress`).
- **حساب الإرجاع التلقائي:** يتم حساب `return_at` تلقائياً عبر مشغل قاعدة البيانات:
  $$\text{return\_at} = \text{delivery\_at} + (\text{days} \times 24 \text{ hours})$$

---

# 4. ⚙️ الدوال (RPCs)، المشغلات، ومحرك الحالات

- **الدوال (`RPCs`):** يبلغ إجمالي الدوال المتميزة في المنصة **66 دالة** تدير عمليات البحث، حجز الزبناء، جلسات الوكالات، الإدارة، والتسوية المالية.
- **المشغلات (`Triggers`):** **10 مشغلات** مسؤولة عن تحديث الطوابع الزمنية (`updated_at`)، حساب `return_at`، مراقبة حد الكتالوج (50 موديلاً)، وحراسة نزاهة حالة الحجز والتسوية.
- **حركات الحالة (14 حالة):** يمر الحجز بدورة حياة محكومة بدقة عبر `transition_booking_status` بدءاً من `pending_payment` مروراً بـ `payment_uploaded`، `confirmed`, `car_delivered`, `rental_in_progress`, `returned`, وصولاً إلى `completed` أو الحالات الاستثنائية (`disputed`, `cancelled`, `refunded`).

---

# 5. 🛡️ الأمان، سياسات RLS، وحجب الأعمدة والتخزين

1. **تفعيل RLS الشامل:** مُفعّل على جميع الجداول الـ 15 عبر **29 سياسة أمان** تضمن عدم وصول أي طرف لبيانات غير مصرح بها.
2. **عزل البيانات الحساسة (`PII`):** تم سحب صلاحيات `SELECT` عن أعمدة الأمان الحساسة مثل `pin_hash`، أرقام الحسابات البنكية (`bank_rib`), والبريد والهواتف عن أدوار `anon` و`authenticated`، مع حصر الوصول عبر واجهات خادمية آمنة (`service_role`).
3. **حاويات التخزين (`Storage Buckets`):**
   - **`payment-receipts`:** خاصة وخفية (`public = false`) مع حماية صارمة ووصول عبر روابط موقعة (Signed URLs).
   - **`car-photos`:** عامة للقراءة (`public = true`) مع تقييد الإضافة والحذف لصلاحيات الإدارة والخدمة فقط.

---

# 6. 📎 الملاحق التدقيقية والهندسية

### أ. معادلة التسوية المالية (`10% / 90%`)
تضمن المنصة التزاماً صارماً بالشفافية المالية حيث تُدفع نسبة 10% كعربون/عمولة عبر المنصة وتُسدد ال90% المتبقية عند التسليم، وتخضع حالات النزاع للمعادلة الحتمية:
$$\text{retained\_commission\_amount} + \text{refunded\_amount} = \text{commission\_amount}$$

### ب. نتائج الاختبارات والجودة
- **67 اختباراً آلياً ناجحاً (`100%`)** عبر `vitest` تغطي سياسات الأمان والتسوية والبوابات.
- **فحوصات الـ Lint والبناء:** نجاح تام (`npm run lint` صفر أخطاء و `npm run build` سليم).

---

> **حالة الوثيقة:** ✅ **APPROVED** — الإصدار 2.2 — 2026-12-03.