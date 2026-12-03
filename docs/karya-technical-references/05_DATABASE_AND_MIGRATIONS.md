# 📚 مرجع قاعدة البيانات والترحيلات — Karya

> **الوثيقة الرسمية المعتمدة** لمرجع قاعدة البيانات والترحيلات والهيكل الأمني والمحاسبي للمنصة.

| البند | القيمة |
|---|---|
| **المشروع** | Karya — منصة وساطة كراء السيارات بالمغرب |
| **الحالة** | ✅ APPROVED |
| **الإصدار** | 1.2 |
| **آخر تحقق** | 2026-12-03 |
| **مصدر الحقيقة** | الكود الفعلي: `supabase/migrations/` (0001..0009) · `supabase/seed.sql` |
| **قاعدة البيانات** | PostgreSQL (Supabase) — تُنشأ حصراً عبر سلسلة الترحيلات المرتبة |

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:---:|---|---|
| 0 | لوحة حالة المراحل | 9 ترحيلات + ملف التأسيس بنسب الإنجاز |
| 1 | ترتيب التنفيذ الإلزامي | تسلسل 0001 → 0009 + seed.sql |
| 2 | الجداول الـ15 | 4 فئات وظيفية |
| 3 | القيد الذري | منع الحجز المزدوج (GiST) |
| 4 | الدوال والمحركات | 6 ترحيلات وظيفية (0002–0009) |
| 5 | سياسات RLS والتخزين | 29 سياسة + 2 bucket |

---

## 0. 🚦 لوحة حالة المراحل

> [!TIP]
> **9 ترحيلات SQL مكتملة 100%** + ملف تأسيس واحد — جميعها محاطة بمعاملات `BEGIN...COMMIT` وآمنة لإعادة التطبيق (`IF NOT EXISTS` / `CREATE OR REPLACE`).
> **الجاهزية البرمجية للترحيلات: 100%** · **حالة التطبيق على البيئة الحية: UNVERIFIED**.

| المرحلة | الترحيل | الفئة الوظيفية | الإنجاز | الحالة | الملخص التقني |
|:---:|---|---|:---:|:---:|---|
| **M01** | `0001_extensions_and_core_tables.sql` | الأساس والامتدادات | 100% | 🟢 مغلقة | `pgcrypto` + `btree_gist` · 15 جدولاً · قيد `EXCLUDE USING gist` لمنع الحجز المزدوج |
| **M02** | `0002_triggers_and_lifecycle_engine.sql` | محرك الحالات والمشغلات | 100% | 🟢 مغلقة | `transition_booking_status` · `guard_booking_update` · `is_admin_or_pin` · `compute_booking_return_at` |
| **M03** | `0003_rls_and_storage_hardening.sql` | RLS والتخزين | 100% | 🟢 مغلقة | 29 سياسة RLS على 15 جدولاً · سحب SELECT عن أعمدة PII · bucket `payment-receipts` خاص + `car-photos` عام |
| **M04** | `0004_public_and_customer_rpcs.sql` | RPCs الزبون والبحث | 100% | 🟢 مغلقة | `get_nearby_cars` · `create_booking` (FOR UPDATE + 23P01) · `submit_payment_receipt` · `request_full_refund` |
| **M05** | `0005_agency_session_and_admin_rpcs.sql` | جلسات الوكالة والإدارة | 100% | 🟢 مغلقة | `create_agency_session` · 16 عملية وكالة · لوحة إدارة كاملة (`admin_get_dashboard_data` + 11 دالة تنفيذية) |
| **M06** | `0006_realtime_and_cron_jobs.sql` | التزامن والجدولة | 100% | 🟢 مغلقة | `karya_emit_booking_event` (بث بدون PII) · `expire_stale_pending_bookings` · `get_operational_metrics` |
| **M07** | `0007_financial_hardening.sql` | التحصين المالي | 100% | 🟢 مغلقة | `admin_reject_payment` · `admin_resolve_dispute` (معادلة الصيانة) · `admin_upsert/toggle_platform_bank` · `auto_complete_returned_bookings` |
| **M08** | `0008_security_and_rls_verification.sql` | التحقق الأمني | 100% | 🟢 مغلقة | `REVOKE ALL FROM PUBLIC, anon, authenticated` على دوال الانتقالات/التسوية/الجدولة/التحقق — حصرها بـ `service_role` |
| **M09** | `0009_enforce_catalog_source_and_agency_car_integrity.sql` | نزاهة الكتالوج | 100% | 🟢 مغلقة | `ON DELETE RESTRICT` · 4 قيود فحص · `enforce_agency_car_catalog_integrity()` · حظر حذف موديل له سيارات |
| **SEED** | `seed.sql` | ملف التأسيس | 100% | 🟢 مغلقة | 12 مدينة · 6 بنوك · إعدادات المنصة · 15 موديل كتالوج |

### 🎯 ملخص بصري

| الحالة | العدد | المراحل |
|:---:|:---:|---|
| 🟢 **مكتملة 100%** | **10** | M01 · M02 · M03 · M04 · M05 · M06 · M07 · M08 · M09 · SEED |
| 🟡 قيد التطبيق الحي | 0 | — (الترحيلات جاهزة، التطبيق على Supabase الإنتاجي = UNVERIFIED) |
| 🔵 مستقبلية | 0 | — |

> [!NOTE]
> **الفرق الجوهري بين "مكتمل برمجياً" و"مطبق حياً":** جميع الترحيلات التسعة مكتوبة وجاهزة ومختبرة في الكود، لكن تطبيقها على قاعدة بيانات Supabase الإنتاجية لم يُتحقق منه في هذه الوثيقة (يُرجى الرجوع إلى الوثيقة 17 §0 للتفاصيل).

---

## 1. 🔢 ترتيب التنفيذ الإلزامي

> [!IMPORTANT]
> **التسلسل غير قابل للتغيير** — كل ترحيل يعتمد على سابقه. أي إعادة ترتيب تكسر التبعيات (خاصة M02 الذي يفعل المشغلات التي تعتمد على جداول M01).

| # | الملف | الدور |
|:---:|---|---|
| 1 | `supabase/migrations/0001_extensions_and_core_tables.sql` | الامتدادات + 15 جدولاً |
| 2 | `supabase/migrations/0002_triggers_and_lifecycle_engine.sql` | المشغلات + محرك الحالات |
| 3 | `supabase/migrations/0003_rls_and_storage_hardening.sql` | RLS + التخزين |
| 4 | `supabase/migrations/0004_public_and_customer_rpcs.sql` | RPCs العميل |
| 5 | `supabase/migrations/0005_agency_session_and_admin_rpcs.sql` | RPCs الوكالة والإدارة |
| 6 | `supabase/migrations/0006_realtime_and_cron_jobs.sql` | التزامن + الجدولة |
| 7 | `supabase/migrations/0007_financial_hardening.sql` | التحصين المالي |
| 8 | `supabase/migrations/0008_security_and_rls_verification.sql` | التحقق الأمني |
| 9 | `supabase/migrations/0009_enforce_catalog_source_and_agency_car_integrity.sql` | نزاهة الكتالوج |
| 10 | `supabase/seed.sql` | التأسيس |

> [!NOTE]
> جميع ملفات الترحيل محاطة بكتلة معاملة (`BEGIN; ... COMMIT;`) ومكتوبة بصيغة آمنة لإعادة التطبيق (`IF NOT EXISTS` / `CREATE OR REPLACE`).

---

## 2. 🗄️ الجداول الـ15 (`0001_extensions_and_core_tables.sql`)

| الفئة | الجداول | الدور |
|---|---|---|
| **مرجعية المنصة** | `cities`, `platform_admins`, `platform_banks`, `platform_settings` | المدن المغربية · حسابات الإدارة · حسابات التحويل البنكي للمنصة · إعدادات السياسة العامة |
| **الوكالات والأسطول** | `agencies`, `agency_sessions`, `car_catalog`, `agency_cars` | حسابات الوكالات وتقييماتها · جلسات الوكالات (`token_hash`) · الكتالوج المركزي (حد 50 موديلاً) · عروض السيارات |
| **الحجوزات والمالية** | `bookings`, `booking_status_history`, `idempotency_keys`, `payouts` | الحجوزات مع عمود `return_at` المحسوب · سجل تغير الحالات · مفاتيح عدم التكرار · سجل العمولات |
| **الثقة والتدقيق** | `agency_reviews`, `booking_complaints`, `audit_logs` | تقييمات الزبناء · الشكاوى · سجل التدقيق الشامل |

---

## 3. 🔒 القيد الذري لمنع الحجز المزدوج

| البند | التفصيل |
|---|---|
| **الامتداد المطلوب** | `btree_gist` (مفعّل في `0001`) |
| **القيد** | `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)` |
| **النطاق** | الحالات غير المنتهية: `WHERE status NOT IN ('cancelled', 'completed', 'refunded')` |
| **حساب `return_at`** | تلقائياً عبر Trigger `compute_booking_return_at` في `0002` — لضمان أن عمود النطاق **IMMUTABLE** |
| **النتيجة** | استحالة إنشاء حجزين متداخلين لنفس السيارة على مستوى قاعدة البيانات (وليس فقط على مستوى التطبيق) |

---

## 4. ⚙️ الدوال والمحركات (0002 → 0009)

### 4.1 🛡️ الحماية والتدقيق (`0002`)

| الدالة | الدور |
|---|---|
| `guard_booking_update()` | يمنع تعديل سجل الحجز خارج السياق الداخلي (`karya.allow_internal_booking_mutation = 'on'`) ويحمي `deposit_policy_snapshot` من التعديل |
| `transition_booking_status(...)` | **المرجع الوحيد** لانتقالات حالات الحجز — يتحقق من مصفوفة الانتقالات القانونية ويسجل في `booking_status_history` و`audit_logs` |
| `is_admin_or_pin(...)` | يتحقق من هوية الإدارة عبر `auth.uid()` أو `service_role` أو `pin_hash` |

### 4.2 👤 دوال الزبون والبحث (`0004`)

| الدالة | الدور |
|---|---|
| `get_platform_settings()` | قراءة إعدادات المنصة |
| `get_nearby_cars(...)` | البحث الجغرافي عن السيارات |
| `create_booking(...)` | يغلق مسودات `pending_payment` المنتهية أولاً · يقفل صف السيارة عبر `FOR UPDATE OF c` · يعالج تصادم التواريخ (`23P01`) |
| `submit_payment_receipt(...)` | رفع وصل الدفع |
| `cancel_pending_booking(...)` | إلغاء حجز معلق |
| `get_customer_booking_by_phone(...)` | استعلام العميل بالهاتف |
| `get_customer_bookings_by_token(...)` | استعلام العميل بالرمز |
| `request_full_refund(...)` | طلب استرداد كامل |
| `submit_booking_review(...)` | إرسال تقييم |
| `submit_booking_complaint(...)` | إرسال شكوى (بالمعامل الموحد `p_customer_phone`) |

### 4.3 🏢 دوال الوكالة والإدارة (`0005`)

#### جلسات الوكالة (5 دوال)

| الدالة | الدور |
|---|---|
| `create_agency_session` | إنشاء جلسة وكالة |
| `verify_agency_session_token` | التحقق من رمز الجلسة |
| `revoke_agency_session` | إبطال الجلسة |
| `register_agency_by_phone` | تسجيل وكالة جديدة |
| `login_agency_by_phone` | تسجيل دخول وكالة |

#### إدارة الوكالة (16 عملية)

| الفئة | العمليات |
|---|---|
| **الأسطول** (4) | `agency_get_cars` · `agency_add_catalog_car` · `agency_update_car` · `agency_delete_car` |
| **الملف الشخصي** (3) | `agency_update_profile` · `agency_change_pin` · `agency_delete_account` |
| **الحجوزات** (6) | `agency_get_bookings` · `agency_respond_precheck` · `agency_confirm_booking` · `agency_reject_booking` · `agency_mark_ready_for_pickup` · `agency_report_customer_issue` |
| **دورة حياة التسليم** (3) | `agency_confirm_car_delivery` · `agency_mark_rental_in_progress` · `agency_confirm_car_return` |

#### لوحة الإدارة

| الفئة | الدوال |
|---|---|
| **القراءة** | `admin_get_dashboard_data` |
| **التنفيذية** (11) | `verify_payment` · `allow_refund` · `mark_payout_sent` · `verify_agency` · `reset_agency_pin` · `reassign_booking` · `manage_agency_perks` · `handle_complaint` · `update_platform_settings` · `upsert_catalog_car` · `delete_catalog_car` |

### 4.4 🔄 التزامن والجدولة (`0006`)

| الدالة | الدور |
|---|---|
| `karya_emit_booking_event()` | Trigger يرسل بثاً **غير حامل لبيانات شخصية** (`karya:booking-events`) |
| `expire_stale_pending_bookings(p_limit)` | يلغي مسودات الدفع المعلقة التي تجاوزت صلاحيتها ويحرر السيارة |
| `get_operational_metrics()` | يحسب التنبيهات التشغيلية المتأخرة ومؤشرات لوحة الإدارة |

### 4.5 💰 التحصين المالي والمحاسبي (`0007`)

| الدالة | الدور |
|---|---|
| `admin_reject_payment(...)` | رفض وصل الدفع مع توضيح السبب وتمديد صلاحية الحجز لتصحيح الدفع (إعادة إلى `pending_payment` وتمديد +24 ساعة) |
| `admin_resolve_dispute(...)` | تسوية النزاعات وفق معادلة الصيانة المحاسبية (`retained + refunded = commission`) للأنماط الثلاثة: `full_refund` · `full_agency_payout` · `split_custom` |
| `admin_upsert_platform_bank(...)` | إدارة ديناميكية لحسابات المنصة البنكية مع دعم رفع الشعارات |
| `admin_toggle_platform_bank(...)` | تفعيل/تعطيل بنك المنصة |
| `auto_complete_returned_bookings(...)` | إتمام تلقائي للحجوزات المعادة المستقرة بعد 48 ساعة دون نزاعات مفتوحة |

### 4.6 🔐 التحصين الأمني الإلزامي (`0008`)

| الإجراء | التفصيل |
|---|---|
| **سحب الصلاحيات العامة** | `REVOKE ALL FROM PUBLIC, anon, authenticated` |
| **النطاق** | دوال الانتقالات · التسوية · الجدولة · التحقق |
| **الحصر** | `service_role` فقط |

### 4.7 📦 فرض مصدر الكتالوج وسلامة الأسطول (`0009`)

| البند | التفصيل |
|---|---|
| **ربط الكتالوج** | ربط `agency_cars.catalog_id` إجبارياً بـ `car_catalog(id)` مع `ON DELETE RESTRICT` + فهرس `idx_agency_cars_catalog` |
| **`agency_cars_catalog_id_not_null`** | منع أي سجل سيارة بدون موديل كتالوج |
| **`agency_cars_seats_range_check`** | عدد المقاعد بين 2 و9 |
| **`agency_cars_model_year_range_check`** | سنة الصنع بين 2015 و2100 |
| **`agency_cars_daily_price_valid_check`** | السعر اليومي > 0 وأقل أو يساوي 100,000 درهم وليس `NaN` |
| **زناد النزاهة المركزي** | `enforce_agency_car_catalog_integrity()` مفعل بـ `BEFORE INSERT OR UPDATE ON public.agency_cars` لمنع تزييف الماركة/الموديل وتطبيع التسميات الرسمية من الكتالوج |
| **حماية الكتالوج من الحذف الهدام** | حظر `admin_delete_catalog_car` حذف أي موديل له سيارات تابعة لدى الوكالات الشريكة |
| **تشديد RPCs الإضافة/التعديل** | `agency_add_catalog_car` و`agency_update_car` تفرضان فحص الهوية والتحقق الخادمي الصارم من الأسعار والضمانة وسنة الصنع والوقود وناقل الحركة والمقاعد — مع تجاهل أي محاولات تزييف للماركة أو الموديل |

---

## 5. 🔐 سياسات RLS والتخزين (`0003_rls_and_storage_hardening.sql`)

### 5.1 تفعيل RLS

| البند | القيمة |
|---|---|
| **الجداول المغطاة** | 15 جدولاً (تغطية 100%) |
| **عدد السياسات** | 29 سياسة |

### 5.2 سحب صلاحيات القراءة الحساسة (`REVOKE SELECT`)

| الجدول | الأعمدة المحجوبة | عن الدور |
|---|---|---|
| `agencies` | `pin_hash`, `bank_name`, `bank_account_holder`, `bank_rib` | `anon`, `authenticated` |
| `agencies` | `phone`, `whatsapp_phone`, `commercial_register` | `anon` |
| `platform_admins` | `pin_hash` | `anon`, `authenticated` |
| `bookings` | `customer_refund_rib` | `anon`, `authenticated` |
| `payouts` | `recipient_rib` | `anon`, `authenticated` |

### 5.3 حاويات التخزين (Storage Buckets)

| البكت | الوصول | آلية الرفع/القراءة |
|---|---|---|
| **`payment-receipts`** | 🔒 خاصة (`public = false`) | الرفع فقط عبر Signed Upload URL من `/api/bookings/receipt-upload` · القراءة فقط عبر Signed URL مؤقت من `/api/admin/receipt-url` |
| **`car-photos`** | 🌐 قراءة عامة | الكتابة والحذف مقصورة على الإدارة والخادم |

---

> **حالة الوثيقة:** ✅ **APPROVED** — v1.2 · 2026-12-03 · مصدر الحقيقة: الكود الفعلي (`supabase/migrations/` 0001..0009 + `seed.sql`).
> **ملاحظة:** جميع الترحيلات التسعة وملف التأسيس **مكتملة برمجياً 100%**؛ تطبيقها على البيئة الحية **UNVERIFIED** (يُرجى الرجوع إلى الوثيقة 17 §0).