# 📚 مرجع قاعدة البيانات والترحيلات — Karya

> **ملاحظة إعادة التنظيم:** حُوِّلت المقاطع النصية المتبقية إلى جداول، ووُحِّدت الجداول المتشابهة (جدول الترحيلات + ترتيب التنفيذ → جدول موحّد واحد؛ تحذيرات إعادة التشغيل → جدول؛ تغطية RLS → جدول؛ التحسينات المعمارية → جدول؛ التدفقات المالية → جدول؛ اختبارات TypeScript → جدول؛ الجداول الـ15 → قائمة موحّدة من 15 صفاً). لم يُحذف أي محتوى أو حالة (`VERIFIED` / `UNVERIFIED` / `PARTIAL` / `DEFERRED`) أو إشارة أسطر.

---

## البند / القيمة (رأس الوثيقة)

| البند | القيمة |
|---|---|
| المشروع | Karya — منصة وساطة كراء السيارات بالمغرب |
| حالة الوثيقة | 🟡 معتمد كمرجع تصميم وتدقيق ساكن (Design & Static Code Approved) · التشغيل الحي: ⚠️ UNVERIFIED |
| الإصدار | 2.1 (محدث بتنفيذ المسار A: الترحيل 0010 لإغلاق الصلاحيات + إصلاح MyBookingsView.tsx + جناح الاختبار 06) |
| آخر تدقيق ساكن | 2026-12-03 |
| مصدر الحقيقة | الكود الفعلي في المستودع: supabase/migrations/0001..0010 · supabase/seed.sql · supabase/test/01..06 · src/server/* |
| قاعدة البيانات المستهدفة | PostgreSQL (Supabase) — تُنشأ حصراً عبر سلسلة الترحيلات المرتبة + seed.sql |
| التقييم الهندسي والتشغيلي | التصميم النظري والمعماري: قوي (15 جدولاً، GiST، transition_booking_status، 0007، 0009، وإقفال صلاحيات 0010) · الجاهزية الحية: غير مختبرة (UNVERIFIED) ويُؤجل المسار B (0011 — دفتر الأستاذ وإعادة التشغيل المحاسبي) لحين الاعتماد المالي |

> **تنبيه تشغيلي إلزامي:** هذه الوثيقة معتمدة كمرجع تصميم وتدقيق ساكن لملفات `supabase/migrations/0001..0010` و`supabase/seed.sql`، ولا تُعدّ شهادة تشغيل أو جاهزية لبيئة إنتاج حية حتى اجتياز فحص وتطبيق فعليين على مشروع Supabase المستهدف واستيفاء مصفوفة التحقق الحية (القسم 8).

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|---|---|---|
| 0 | لوحة حالة المراحل والإحصاءات | تدقيق 0001..0010 + seed.sql بالأرقام الدقيقة |
| 1 | ترتيب التنفيذ وقابلية إعادة التشغيل | التسلسل الزمني وكشف مواضع تعطل Re-run الحقيقية |
| 2 | الجداول الـ 15 | الفئات الأربع + الإضافات من 0007 و0009 |
| 3 | القيد الذري GiST | النطاق الدقيق WHERE وحساب return_at |
| 4 | الدوال والمشغلات والمحركات | الجرد الدقيق لـ 66 دالة متميزة و10 مشغلات |
| 5 | RLS والأعمدة والتخزين | 29 سياسة + حجب الأعمدة + مخاطر امتيازات Supabase |
| 6 | التدقيق الجنائي وخطة الإصلاح | تصنيف الفجوات الـ 6 ذات الأولوية + 3 تحسينات معمارية |
| 7 | الملاحق الهندسية A–E | ERD · مصفوفة الأدوار · 14 حالة · التدفق المالي · نتائج الاختبارات |
| 8 | مصفوفة التحقق من البيئة الحية | 8 بوابات فحص حية مصنفة ⚠️ UNVERIFIED حتى التنفيذ الفعلي |

---

## 0. 🚦 لوحة حالة المراحل والمؤشرات المتحقق منها

> **التمييز الصارم بين الكود المكتوب والتشغيل الحي:** الأرقام التالية مستخرجة مباشرة بالفحص الساكن لملفات `supabase/migrations/0001..0010`، بينما يبقى تطبيقها الفعلي على Supabase الإنتاجي غير متحقق منه (UNVERIFIED). انظر أيضاً المرجع المساند `20_ENGINEERING_EVIDENCE_COLLECTION.md` ومصفوفة القسم 8 في هذه الوثيقة.

### 0.1 الإحصاءات الفعلية المثبتة في 0001..0010

| المؤشر | القيمة المثبتة في SQL | ملاحظة تدقيقية |
|---|---|---|
| الجداول الأساسية | 15 جدولاً (public.*) | أُنشئت في 0001 وعُدلت أعمدتها/قيودها في 0007 و0009 |
| الامتدادات (Extensions) | 2 (pgcrypto, btree_gist) | مطلوبة في 0001؛ تفعيلها في البيئة الحية UNVERIFIED |
| الدوال (Functions / RPCs) | 66 دالة متميزة (74 تعريف CREATE FUNCTION عبر الترحيلات) | 8 دوال أُعيد تعريفها/تحديثها في 0007 و0009 |
| المشغلات (Triggers) | 10 مشغلات | 8 في 0002 + 1 في 0006 + 1 في 0009 |
| سياسات RLS | 29 سياسة | 25 على جداول public + 4 على storage.objects (0003) |
| ملفات الاختبار SQL | 6 ملفات (supabase/test/01..06) | سُكربتات PostgreSQL يدوية داخل معاملات BEGIN...ROLLBACK (تغطي T1..T6 للصلاحيات في 06) |

### 0.2 الجدول الموحّد للترحيلات (ترتيب التنفيذ + الحالة + قابلية إعادة التشغيل + الغرض)

> دُمج هنا جدول حالة المراحل (القسم 0) وقائمة ترتيب التنفيذ (القسم 1) في جدول واحد. تسلسل التنفيذ من 0001 إلى 0010 ثم seed.sql **غير قابل للتغيير**، وكل ملف يفترض وجود الجداول/الدوال/التواقيع من الملفات السابقة.

| المرحلة | الملف | الفئة الوظيفية | الحالة الكودية | قابلية إعادة التشغيل (Re-run) | التشغيل الحي | الغرض / ملاحظات التنفيذ |
|---|---|---|---|---|---|---|
| M01 | `0001_extensions_and_core_tables.sql` | الامتدادات والـ 15 جدولاً وGiST | 🟢 مكتمل | 🟡 جزئية (CREATE TABLE IF NOT EXISTS لا يُحدّث أعمدة/قيوداً قديمة) | ⚠️ UNVERIFIED | إنشاء الامتدادات والجداول والقيود والفهارس (بما فيها قيد GiST) |
| M02 | `0002_triggers_and_lifecycle_engine.sql` | 8 مشغلات + transition_booking_status | 🟢 مكتمل | 🟢 آمنة (DROP TRIGGER IF EXISTS + CREATE OR REPLACE) | ⚠️ UNVERIFIED | المشغلات الـ 8 ومحرك الحالات والأمان الأساسي |
| M03 | `0003_rls_and_storage_hardening.sql` | RLS (29 سياسة) + storage.buckets | 🟢 مكتمل | 🔴 تفشل عند الإعادة (car_photos_admin_*, receipts_admin_read دون DROP POLICY IF EXISTS) | ⚠️ UNVERIFIED | سياسات RLS الـ 29 وحاويات التخزين |
| M04 | `0004_public_and_customer_rpcs.sql` | 10 دوال للجمهور والزبون | 🟢 مكتمل | 🟡 مع ملاحظة (submit_payment_receipt أُسقط توقيعها ذو 5 معاملات في 0007) | ⚠️ UNVERIFIED | واجهات البحث والحجز والزبون |
| M05 | `0005_agency_session_and_admin_rpcs.sql` | 34 دالة (agency_sessions, agency_*, admin_*) | 🟢 مكتمل | 🟢 أُغلقت فجوات PUBLIC لاحقاً في 0010 دون تعديل 0005 | ⚠️ UNVERIFIED | جلسات الوكالة ودوال الوكالة والإدارة |
| M06 | `0006_realtime_and_cron_jobs.sql` | Realtime بدون PII + expire_stale + metrics | 🟢 مكتمل | 🟢 آمنة (pg_publication_tables check + شرط pg_cron) | ⚠️ UNVERIFIED | بث Realtime وجدولة انتهاء المسودات ومؤشرات التشغيل |
| M07 | `0007_financial_hardening.sql` | التحصين المالي وحسم النزاعات (11 دالة) | 🟢 مكتمل | 🟢 آمنة (DROP FUNCTION IF EXISTS قبل تغيير التواقيع) | ⚠️ UNVERIFIED | الترقية المالية، حسم النزاعات، مرجع التحويل الفريد، وبنوك المنصة |
| M08 | `0008_security_and_rls_verification.sql` | فحص RLS + حصر الدوال الداخلية | 🟡 جزئي | 🟡 تُدرج سجلاً في audit_logs عند كل تشغيل، واستُكمل نطاقها في 0010 | ⚠️ UNVERIFIED | تأكيد RLS وسحب صلاحيات الدوال الداخلية والحساسة |
| M09 | `0009_enforce_catalog_source_and_agency_car_integrity.sql` | فرض catalog_id ونزاهة الأسطول | 🟢 مكتمل | 🟢 آمنة (حلقة إسقاط FK ديناميكية + DROP CONSTRAINT IF EXISTS) | ⚠️ UNVERIFIED | إلزامية catalog_id وقيود النطاقات وزناّد النزاهة |
| M10 | `0010_lockdown_permissions_and_rls_grants.sql` | إقفال صلاحيات الجداول والأعمدة والدوال (Track A) | 🟢 مكتمل | 🟢 آمنة (REVOKE/GRANT تكرارية بالكامل، صفر تعديل للمشغلات أو audit_logs) | ⚠️ UNVERIFIED | سحب الصلاحيات الجدولية والعمومية (REVOKE ALL) وقصر admin_*/agency_* والدوال الداخلية على service_role مع الحفاظ على is_admin() ودوال العميل والـ GRANT SELECT العمودي الصريح |
| SEED | `seed.sql` | 12 مدينة · 6 بنوك · إعدادات · 15 موديلاً | 🟢 مكتمل | 🟢 آمنة (ON CONFLICT DO NOTHING) | ⚠️ UNVERIFIED | البيانات المرجعية الأولية (دون أي وكالات أو سيارات افتراضية) |

---

## 1. 🔢 قيود إعادة التشغيل (Re-run Safety)

> **تصحيح جوهري:** كانت النسخة السابقة من هذه الوثيقة تزعم أن جميع الترحيلات آمنة لإعادة التشغيل (Idempotent). الفحص الفعلي يثبت ما يلي (مُجدول أدناه).

| # | الملف | الأسطر | نوع الكسر / الأثر | التفصيل | التصنيف |
|---|---|---|---|---|---|
| 1 | `0003` | 221–241 | كسر صريح | السياسات `car_photos_admin_insert` و`car_photos_admin_delete` و`receipts_admin_read` تُنشأ بـ `CREATE POLICY` دون `DROP POLICY IF EXISTS` لها (بينما تم إسقاط أسماء قديمة فقط في الأسطر 214–218). إعادة تشغيل 0003 تفشل فوراً بخطأ `policy already exists`. | 🔴 كسر إعادة تشغيل |
| 2 | `0008` | 72–81 | أثر جانبي | استدعاء `SELECT public.log_audit_event(...)` غير مشروط؛ كل إعادة تشغيل تُضيف صفاً جديداً إلى `audit_logs`. | 🟡 أثر جانبي |
| 3 | `0001` | — | لا يعدّل | `CREATE TABLE IF NOT EXISTS` لا يعدّل الأعمدة أو قيود CHECK إذا كان الجدول منشأً مسبقاً. | 🟡 جزئي |

**القاعدة الهندسية المعتمدة:** جميع الترحيلات 0001..0009 تبقى محمية دون تعديل وفق نموذج **Append-Only Migrations**، وتم تنفيذ معالجة الصلاحيات في 0010 فقط، بينما يُؤجل 0011 (دفتر الأستاذ ومعالجة الاستعادة التاريخية ودورات التسوية) لحين اعتماد النموذج المحاسبي.

---

## 2. 🗄️ الجداول الـ 15 في المخطط الأساسي (قائمة موحّدة)

| # | الجدول | الفئة | الدور والمواصفات المثبتة |
|---|---|---|---|
| 1 | `cities` | مرجعية المنصة | المدن (slug PK) |
| 2 | `platform_admins` | مرجعية المنصة | مشرفو المنصة (pin_hash, role: super_admin/ops_admin) |
| 3 | `platform_banks` | مرجعية المنصة | القنوات البنكية ووكالات الأداء (مضاف لها channel_type في 0007) |
| 4 | `platform_settings` | مرجعية المنصة | سجل الإعدادات الوحيد (id = 1, max_deposit_amount <= 3000, min_license_years 1..10) |
| 5 | `agencies` | الوكالات والأسطول | ملفات الوكالات (pin_hash, trust_score, commission_override, restriction_level) |
| 6 | `agency_sessions` | الوكالات والأسطول | جلسات الوكالة (token_hash SHA-256) |
| 7 | `car_catalog` | الوكالات والأسطول | الكتالوج المركزي (سقف 50 موديلاً عبر Trigger) |
| 8 | `agency_cars` | الوكالات والأسطول | سيارات الوكالات (ربط إجباري بـ car_catalog وON DELETE RESTRICT في 0009) |
| 9 | `bookings` | الحجوزات والمالية | الحجوزات (14 حالة، return_at محسوب، حقول 0007: transfer_reference, sender_account_name, transfer_channel_type, payment_rejection_reason, settled_at, retained_commission_amount, refunded_amount) |
| 10 | `booking_status_history` | الحجوزات والمالية | سجل تغير الحالات |
| 11 | `idempotency_keys` | الحجوزات والمالية | مفاتيح منع التكرار |
| 12 | `payouts` | الحجوزات والمالية | أوامر الاسترداد/التحويل (transfer_type, bank_transfer_reference) |
| 13 | `agency_reviews` | الثقة والتدقيق | تقييمات الزبناء (rating 1..5, booking_id فريد) |
| 14 | `booking_complaints` | الثقة والتدقيق | الشكاوى (off_platform_solicitation, deposit_mismatch, car_condition, hidden_fees, other) |
| 15 | `audit_logs` | الثقة والتدقيق | سجل التدقيق الشامل (correlation_id, details JSONB) |

> **تنبيه بيانات التأسيس (seed.sql):** يبذر `seed.sql` 12 مدينة و6 قنوات بنكية تجريبية وإعدادات المنصة و15 موديلاً في `car_catalog` فقط، ولا يُدرج أي حساب وكالة أو سيارة عرض أو مسؤول في `platform_admins`.

---

## 3. 🔒 القيد الذري لمنع الحجز المزدوج (GiST)

> **تصحيح خطأ توثيقي سابق:** كانت الوثيقة السابقة تذكر أن القيد يستبعد ('cancelled', 'completed', 'refunded') فقط. النص الفعلي في 0001 (الأسطر 257–269) يحصر القيد في قائمة إيجابية من 8 حالات نشطة فقط.

| البند | التنفيذ الفعلي في 0001 و0002 |
|---|---|
| الامتداد المطلوب | btree_gist (مفعّل في 0001) |
| اسم القيد | `bookings_no_overlapping_active_dates` |
| التعريف الفعلي | `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)` |
| شرط النطاق الدقيق (WHERE) | `WHERE (agency_car_id IS NOT NULL AND status IN ('pending_payment', 'payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress', 'refund_requested'))` |
| الحالات خارج القيد | `returned, completed, cancelled, rejected, refunded, disputed` (ملاحظة: دخول حجز في `disputed` أو `returned` يحرر النطاق الزمني في GiST) |
| حساب return_at | يُحسب تلقائياً في المشغل `trg_bookings_compute_return_at` (BEFORE INSERT OR UPDATE OF delivery_at, days عبر `compute_booking_return_at` في 0002) كـ `delivery_at + make_interval(hours => days * 24)` لضمان ثبات النطاق دون دوال متغيرة |
| القفل المسبق | دالة `create_booking` في 0004 تقفل صف السيارة عبر `FOR UPDATE OF c` وتُلغي مسودات `pending_payment` منتهية المهلة قبل محاولة الإدراج، وتعالج SQLSTATE `23P01` (exclusion_violation) برسالة `CAR_NOT_AVAILABLE` |

---

## 4. ⚙️ الدوال والمشغلات والمحركات (0002 → 0009)

### 4.1 المشغلات الـ 10 (Triggers)

| المشغل | التوقيت والجدول | الوظيفة | الترحيل |
|---|---|---|---|
| `trg_agencies_updated_at` | BEFORE UPDATE ON agencies | تحديث updated_at تلقائياً | 0002 |
| `trg_agency_cars_updated_at` | BEFORE UPDATE ON agency_cars | تحديث updated_at تلقائياً | 0002 |
| `trg_bookings_updated_at` | BEFORE UPDATE ON bookings | تحديث updated_at تلقائياً | 0002 |
| `trg_platform_settings_updated_at` | BEFORE UPDATE ON platform_settings | تحديث updated_at تلقائياً | 0002 |
| `trg_bookings_compute_return_at` | BEFORE INSERT OR UPDATE OF delivery_at, days ON bookings | ضبط `return_at = delivery_at + days * 24h` | 0002 |
| `trg_car_catalog_max_limit` | BEFORE INSERT ON car_catalog | فرض حد أقصى 50 موديلاً في الكتالوج | 0002 |
| `trg_enforce_car_deposit_policy` | BEFORE INSERT OR UPDATE OF deposit_amount ON agency_cars | حصر الضمانة في 0 / 1000 / 2000 / 3000 وسقف platform_settings | 0002 |
| `trg_guard_booking_update` | BEFORE UPDATE ON bookings | منع تعديل الحالة والمبالغ والتسوية خارج `transition_booking_status` / `settle_booking_internal` | 0002 ← 0007 |
| `trg_bookings_broadcast_event` | AFTER INSERT OR UPDATE OF status, agency_ack_status, agency_id ON bookings | بث إشعار Realtime (`karya:booking-events`) وpg_notify خاليين من PII | 0006 |
| `trg_enforce_agency_car_catalog_integrity` | BEFORE INSERT OR UPDATE ON agency_cars | فرض catalog_id غير فارغ ومنع تزوير brand/model | 0009 |

### 4.2 المحركات والدوال حسب الترحيل (66 دالة متميزة)

| الترحيل | الدوال المضافة أو المحدّثة | ملاحظات تدقيقية |
|---|---|---|
| 0002 (12 دالة) | `set_updated_at`, `compute_booking_return_at`, `enforce_catalog_max_limit`, `enforce_car_deposit_policy`, `log_audit_event`, `recalculate_agency_trust_score`, `is_admin`, `is_admin_or_pin`, `verify_admin_pin`, `get_agency_verification_status`, `guard_booking_update`, `transition_booking_status` | `guard_booking_update` و`transition_booking_status` أُعيد تعريفهما لاحقاً في 0007 لإضافة حالات `payment_uploaded -> pending_payment` و`rejected -> payment_uploaded` وحقول التسوية |
| 0004 (10 دوال) | `get_platform_settings`, `get_nearby_cars`, `create_booking`, `submit_payment_receipt` (النسخة ذات 5 معاملات), `cancel_pending_booking`, `get_customer_booking_by_phone`, `get_customer_bookings_by_token`, `request_full_refund`, `submit_booking_review`, `submit_booking_complaint` | `submit_payment_receipt` ذات 5 معاملات أُسقطت في 0007 واستُبدلت بنسخة ذات 8 معاملات (`p_transfer_reference`, `p_sender_account_name`, `p_transfer_channel_type`) |
| 0005 (34 دالة) | **الجلسات (6):** `create_agency_session`, `verify_agency_session_token`, `revoke_agency_session`, `verify_agency_credentials`, `register_agency_by_phone`, `login_agency_by_phone` · **الوكالة (16):** `agency_get_cars`, `agency_add_catalog_car`, `agency_update_car`, `agency_delete_car`, `agency_update_profile`, `agency_change_pin`, `agency_delete_account`, `agency_get_bookings`, `agency_respond_precheck`, `agency_confirm_booking`, `agency_reject_booking`, `agency_mark_ready_for_pickup`, `agency_report_customer_issue`, `agency_confirm_car_delivery`, `agency_mark_rental_in_progress`, `agency_confirm_car_return` · **الإدارة (12):** `admin_get_dashboard_data`, `admin_verify_payment`, `admin_verify_agency`, `admin_update_platform_settings`, `admin_manage_agency_perks`, `admin_handle_complaint`, `admin_reassign_booking`, `admin_allow_refund`, `admin_reset_agency_pin`, `admin_mark_payout_sent`, `admin_upsert_catalog_car`, `admin_delete_catalog_car` | طُوِّرت `agency_confirm_car_return` و`admin_mark_payout_sent` في 0007، وطُوِّرت `agency_add_catalog_car` و`agency_update_car` و`admin_delete_catalog_car` في 0009 |
| 0006 (3 دوال) | `karya_emit_booking_event`, `expire_stale_pending_bookings`, `get_operational_metrics` | جدولة pg_cron في 0006 مشروطة بوجود الامتداد ولا تشمل `auto_complete_returned_bookings` (التنفيذ الإنتاجي يعتمد على Vercel Cron `/api/cron/expire-bookings`) |
| 0007 (11 دالة) | **تحديث:** `guard_booking_update`, `transition_booking_status`, `submit_payment_receipt` (8 معاملات), `admin_mark_payout_sent` (4 معاملات), `agency_confirm_car_return` · **جديد (6):** `settle_booking_internal`, `admin_reject_payment`, `admin_resolve_dispute`, `auto_complete_returned_bookings`, `admin_upsert_platform_bank`, `admin_toggle_platform_bank` | **تصحيح حاسم:** قيم `p_resolution` في `admin_resolve_dispute` هي `resolved_agency` · `resolved_customer` · `resolved_split` (وليست `full_refund` / `full_agency_payout` / `split_custom`) |
| 0009 (4 دوال) | **جديد:** `enforce_agency_car_catalog_integrity` · **تحديث:** `admin_delete_catalog_car`, `agency_add_catalog_car`, `agency_update_car` | تفرض رفض `p_catalog_id IS NULL` وتستمد brand/model/image_url من car_catalog وتتحقق من النطاقات الرقمية |

---

## 5. 🔐 سياسات RLS وامتيازات الأعمدة والتخزين

### 5.1 تغطية RLS (`0003_rls_and_storage_hardening.sql`)

| البند | القيمة / التفصيل |
|---|---|
| تفعيل RLS | تم تفعيل `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` على جميع الجداول الـ 15. |
| عدد السياسات | تم إنشاء 29 سياسة: 25 سياسة على جداول public و4 سياسات على `storage.objects`. |
| الجداول الداخلية الخالصة | `agency_sessions`, `idempotency_keys` محجوبة تماماً عن `anon` و`authenticated` عبر `REVOKE ALL`. |

### 5.2 حجب الأعمدة الحساسة (REVOKE SELECT)

| الجدول | الأعمدة المسحوب منها SELECT | الأدوار المستهدفة | الترحيل |
|---|---|---|---|
| `agencies` | pin_hash, bank_name, bank_account_holder, bank_rib | anon, authenticated | 0003, 0008 |
| `agencies` | phone, whatsapp_phone, commercial_register | anon | 0003, 0008 |
| `platform_admins` | pin_hash | anon, authenticated | 0003, 0008 |
| `bookings` | customer_refund_rib, customer_access_token_hash | anon, authenticated | 0003, 0007, 0008 |
| `payouts` | recipient_rib | anon, authenticated | 0007, 0008 |

> **معالجة المخاطرة في الترحيل 0010 (المسار A):** نُفِّذ `REVOKE ALL ON TABLE ... FROM PUBLIC, anon, authenticated` على جميع الجداول الـ 15 أولاً، تلاه منح `GRANT SELECT (safe_columns...)` الصريح للأعمدة المسموحة فقط، وتحديث `src/components/MyBookingsView.tsx` لاستخدام قائمة أعمدة آمنة بدلاً من `SELECT *` لمنع خطأ 42501 permission denied. يبقى التحقق الحي على Supabase المستهدف مطلوباً (UNVERIFIED).

### 5.3 حاويات التخزين (Storage Buckets)

| البكت | الخصوصية والحجم | سياسات storage.objects |
|---|---|---|
| `payment-receipts` | 🔒 خاصة (public = false) · حد 5MB · image/jpeg, image/png, application/pdf | قراءة الإدارة فقط (`receipts_admin_read`)؛ الرفع عبر Signed Upload URL من `/api/bookings/receipt-upload` والمعاينة عبر Signed URL (90 ثانية) من `/api/admin/receipt-url` |
| `car-photos` | 🌐 قراءة عامة (public = true) · حد 5MB · image/jpeg, image/png, image/webp | قراءة عامة (`car_photos_public_read`)؛ الإضافة والحذف محصوران في الإدارة/الخادم (`car_photos_admin_insert`, `car_photos_admin_delete`) |

---

## 6. 🛠️ نتائج التدقيق الجنائي وخطة الإصلاح المعتمدة

### 6.1 تصنيف الوضع الفعلي مقابل البيئة الإنتاجية

| التصنيف | البنود المثبتة |
|---|---|
| ✅ مثبت في الكود (VERIFIED IN SQL) | 15 جدولاً · قيد GiST ومنع التداخل عبر FOR UPDATE · محرك الحالات الموحد transition_booking_status · معادلة التسوية retained + refunded = commission · فهرس منع تكرار transfer_reference · تصفير settled_at عند disputed · إلزامية catalog_id مع ON DELETE RESTRICT · عزل payment-receipts · إقفال الصلاحيات الشامل في 0010 (قصر admin_*/agency_*/الداخلية على service_role + منح عمودية صريحة + استبدال SELECT * في MyBookingsView.tsx) |
| 🟡 جزئي ويحتاج استكمالاً (PARTIAL) | دالة verify_admin_pin تقبل ADMIN_PIN عبر الخادم أو جدول platform_admins الفارغ في seed.sql · payouts تُنشئ صفوفاً لـ customer_refund فقط ولا تسجل قيوداً محاسبية شاملة لمستحقات الوكالات (مؤجل للمسار B: 0011) · supabase/test/01..06 غير مربوطة بـ CI حي لPostgreSQL |
| 🔵 مؤجل للمسار B (DEFERRED TO 0011) | ① دفتر الأستاذ المالي (financial_ledger_entries) · ② معالجة استعادة البيانات التاريخية في Backfill خصوصاً الحجوزات المعاد فتح نزاعاتها · ③ إعادة تصميم idempotency_keys لدورات التسوية المتعددة وتغطية سيناريوهات الاسترداد بعد التسوية والنزاع الجزئي وإعادة التسوية |
| ⚠️ يتطلب اختبار بيئة حية (LIVE VERIFICATION REQUIRED) | جميع نتائج 0001..0010 على خادم PostgreSQL حي + Supabase Realtime + Storage + Vercel Cron لم تُختبر فعلياً حتى الآن (القسم 8) |

### 6.2 حالة نتائج الإصلاح الـ 6 ذات الأولوية

> **السياسة الهندسية:** ملفات 0001..0009 محفوظة دون تعديل (Append-Only). نُفِّذت إصلاحات الصلاحيات في `0010_lockdown_permissions_and_rls_grants.sql` و`MyBookingsView.tsx` و`06_test_permissions_and_rls_audit.sql` ضمن المسار A.

| الأولوية | الفجوة المكتشفة | الدليل المصدري | الحالة بعد المسار A (0010) |
|---|---|---|---|
| 1 — P0 أمني | امتياز EXECUTE الافتراضي لـ PUBLIC على دوال SECURITY DEFINER (`log_audit_event`, `recalculate_agency_trust_score`, `is_admin_or_pin`, `verify_agency_credentials`, `get_operational_metrics`, و16 دالة agency_* و16 دالة admin_*) | 0002, 0005, 0006, 0007, 0009 → 0010 | 🟢 مُغلق في الكود (0010): قُصرت 47 دالة (admin_* + agency_* + جلسات + داخلية/Cron) على service_role فقط، وأُبقي `is_admin()` + دوال العميل الـ 10 + `get_agency_verification_status(uuid)` في Allowlist موثقة بـ `06_test_permissions_and_rls_audit.sql` (الحي: UNVERIFIED) |
| 2 — P0 أمني | امتياز SELECT الجدولي في Supabase مقابل REVOKE SELECT (col) | 0003:189-192, 0007:39-40, 0008:50-54 → 0010 + `MyBookingsView.tsx:470-505` | 🟢 مُغلق في الكود (0010): نُفِّذ `REVOKE ALL ON TABLE ... FROM PUBLIC, anon, authenticated` على كل الجداول الـ 15 تلاه `GRANT SELECT (safe_columns...)` وتعديل `MyBookingsView.tsx` لاستخدام أعمدة صريحة (الحي: UNVERIFIED) |
| 3 — P1 هجرات | تعارض إعادة التشغيل وسياسة Append-Only | 0003:221-241 · 0008:72-81 | 🟢 مُثبّت تشغيلياً: حُفظت 0001..0009 دون تعديل، وجاء 0010 خالياً من `CREATE POLICY` غير المشروط ومن الكتابة في `audit_logs` |
| 4 — P1 محاسبة | غياب دفتر الأستاذ المستقل (Ledger) ودورات التسوية المتعددة | 0001:296-315, 0004:792-813, 0007:186-188, 232-268 | 🔵 مؤجل للمسار B (0011): يتطلب اعتماد التصميم المحاسبي لـ `financial_ledger_entries`، Backfill من `booking_status_history`/`payouts`/`audit_logs`، ومفاتيح idempotency متعددة الدورات |
| 5 — P1 جلسات | هشاشة الجلسات في Serverless وغياب تدوير AGENCY / ADMIN Secrets | `src/server/security.ts:9-18` | 🟡 جزئي: تم تأكيد عدم استدعاء `admin_*`/`agency_*` مباشرة من المتصفح وقصرها في DB على `service_role`؛ يبقى إلزام `ADMIN_SESSION_SECRET` ومخزن Rate Limit مشترك مفتوحاً للإنتاج |
| 6 — P2 تشغيل | رصد التخزين وpg_cron مقابل Vercel Cron | 0003:197-241, 0006:139-153, `src/server/cronHandlers.ts` | ⚠️ يتطلب فحصاً حياً: التحقق الفعلي من `storage.buckets` وتنسيق pg_cron/Vercel Cron |

### 6.3 التحسينات المعمارية المقترحة للمراحل القادمة (0010+ / 0011+)

| # | التحسين المعماري | التفصيل |
|---|---|---|
| 1 | إنشاء جدول دفتر أستاذ مالي غير قابل للتعديل (`public.financial_ledger_entries`) | يسجل كل حدث مالي كقيد مستقل (`deposit_captured`, `commission_retained`, `customer_refund_queued`, `customer_refund_sent`, `dispute_adjustment`) مع booking_id, payout_id, amount, direction (debit/credit), correlation_id ومنع UPDATE/DELETE عبر Trigger. |
| 2 | حزمة اختبارات تزامن حقيقية (Concurrency Stress Tests) | تنفيذ 10–25 طلب `create_booking` متوازٍ على نفس `agency_car_id` في نافذة واحدة على PostgreSQL حي للتحقق الفعلي من سلوك `FOR UPDATE OF c` ومعدل التقاط 23P01 وزمن الاستجابة تحت القفل. |
| 3 | جدول تتبع تنفيذ Cron (`public.cron_job_runs`) + جناح اختبار صلاحيات PUBLIC (`06_test_public_execute_audit.sql`) | تسجيل نجاح/فشل/مدة/عدد صفوف `expire_stale_pending_bookings` و`auto_complete_returned_bookings` داخل DB، وإضافة استعلام آلي يفشل إذا وجد أي دالة SECURITY DEFINER في مخطط public مسموحاً تنفيذها لدور PUBLIC أو anon دون مبرر صريح. |

---

## 7. 📎 الملاحق الهندسية (A – E)

### الملحق A — مخطط العلاقات بين الجداول الـ 15 (ERD & Relationships)

```
[cities (slug PK)]      [platform_admins]      [platform_settings (id=1)]      [idempotency_keys]      [audit_logs]
                                                       │
[platform_banks] ◄──────────────┐                      │ (policy snapshot)
                                │                      ▼
[agencies] ──1:N──► [agency_sessions]        [bookings] ──1:N──► [booking_status_history]
    │                                          │    │
    │ 1:N                                      │    ├──1:1──► [agency_reviews]
    ▼                                          │    ├──1:N──► [booking_complaints]
[agency_cars] ◄──N:1── [car_catalog]           │    └──1:N──► [payouts]
    │                    (ON DELETE RESTRICT)  │
    └─────────────────1:N──────────────────────┘
            (agency_car_id + GiST active overlap exclusion)
```

| الجدول الابن | المفتاح الأجنبي / المرجعي | الجدول الأب | سلوك الحذف (ON DELETE) |
|---|---|---|---|
| `agency_sessions` | agency_id | `agencies(id)` | CASCADE |
| `agency_cars` | agency_id | `agencies(id)` | CASCADE |
| `agency_cars` | catalog_id | `car_catalog(id)` | RESTRICT (مفروض في 0009) |
| `bookings` | agency_car_id | `agency_cars(id)` | SET NULL |
| `bookings` | agency_id | `agencies(id)` | SET NULL |
| `bookings` | reassigned_from_agency_id | `agencies(id)` | SET NULL |
| `bookings` | platform_bank_id | `platform_banks(id)` | SET NULL |
| `booking_status_history` | booking_id | `bookings(id)` | CASCADE |
| `payouts` | booking_id | `bookings(id)` | CASCADE |
| `payouts` | agency_id | `agencies(id)` | SET NULL |
| `agency_reviews` | booking_id (UNIQUE), agency_id | `bookings(id)`, `agencies(id)` | CASCADE |
| `booking_complaints` | booking_id, agency_id | `bookings(id)`, `agencies(id)` | CASCADE, SET NULL |

### الملحق B — مصفوفة صلاحيات الأدوار (anon · authenticated · service_role — محدثة بعد 0010)

| الكائن / الفئة | anon | authenticated | service_role | ملاحظة تدقيقية من الكود (0010) |
|---|---|---|---|---|
| جداول عامة (`cities, platform_banks, platform_settings, car_catalog, agency_reviews, agency_cars`) | SELECT وفق RLS | SELECT وفق RLS (بدون INSERT/UPDATE/DELETE) | صلاحية كاملة (ALL) | سُحب INSERT/UPDATE/DELETE من anon/authenticated في 0010 |
| جدول `agencies` | SELECT لأعمدة غير حساسة فقط (بدون pin_hash/bank_*/phone/whatsapp_phone/commercial_register) | SELECT (بدون pin_hash/bank_*؛ بدون INSERT/UPDATE/DELETE) | صلاحية كاملة (ALL) | تعديلات الوكالة تمر حصراً عبر BFF (`/api/agency/*`) |
| جدولا `bookings` و`payouts` | ممنوع كلياً (لا SELECT مباشرة؛ الوصول عبر RPCs العميل فقط) | SELECT بأعمدة صريحة آمنة فقط (بدون customer_refund_rib, customer_access_token_hash, recipient_rib) ووفق RLS | صلاحية كاملة (ALL) | عُدّلت `MyBookingsView.tsx` لاستخدام أعمدة صريحة بدلاً من `*` |
| جداول داخلية وتدقيقية (`agency_sessions, idempotency_keys, platform_admins, booking_status_history, booking_complaints, audit_logs`) | ممنوع كلياً | `agency_sessions` و`idempotency_keys`: ممنوع كلياً · `platform_admins`: أعمدة بدون pin_hash · الباقي: SELECT عند `is_admin()` فقط | صلاحية كاملة (ALL) | `log_audit_event()` مقصور الآن في 0010 على service_role |
| دوال RLS المساعدة (`is_admin()`, `get_agency_verification_status(uuid)`) | `is_admin()`: EXECUTE فقط · `get_agency_verification_status`: ممنوع | EXECUTE (مطلوب لسياسات RLS في 0003) | EXECUTE | موثقة في Allowlist باختبار T1 في `06_test_permissions_and_rls_audit.sql` |
| دوال العميل (0004 + 0007) | EXECUTE (10 دوال: `get_nearby_cars`, `create_booking`, `submit_payment_receipt`, ...) | EXECUTE | EXECUTE | محمية بـ FOR UPDATE وidempotency_keys وcustomer_phone / access_token |
| دوال الوكالة وجلساتها (0005 + 0007 + 0009) | ممنوع (REVOKE ALL في 0010) | ممنوع (REVOKE ALL في 0010) | EXECUTE فقط | البوابة تمر حصراً عبر BFF (`/api/agency/*`) بـ service_role |
| دوال الإدارة الـ 16 (0005 + 0007 + 0009) | ممنوع (REVOKE ALL في 0010) | ممنوع (REVOKE ALL في 0010) | EXECUTE فقط | تمر حصراً عبر `/api/admin/*` بعد التحقق الخادمي |
| الدوال الداخلية والجدولة (0002, 0006, 0007) | ممنوع | ممنوع | EXECUTE فقط | يشمل `transition_booking_status`, `settle_booking_internal`, `log_audit_event`, `recalculate_agency_trust_score`, `is_admin_or_pin`, `verify_admin_pin`, `get_operational_metrics`, وCron |
| حاويات التخزين | `car-photos`: قراءة فقط · `payment-receipts`: ممنوع | `car-photos`: قراءة فقط · `payment-receipts`: ممنوع | رفع/معاينة موقعة كاملة | لا يوجد رفع مباشر من المتصفح إلا عبر Signed Upload URL الخادمي |

### الملحق C — خريطة انتقالات دورة حياة الحجز (14 حالة وفق 0007)

> المصدر الوحيد: `public.transition_booking_status` و`public.guard_booking_update` في `0007_financial_hardening.sql` (الأسطر 52–72 و140–167).

```
  [pending_payment] ──(customer)──► [payment_uploaded] ──(admin verify)──► [payment_verified]
         │   ▲                             │   │                                  │
 (system │   └──(admin reject +24h)────────┘   │(agency/admin)                    │(agency)
  cron   │                                     ▼                                  ▼
   2h)   └──────────► [cancelled]          [rejected] ◄───────────────────── [confirmed]
                                               │                                  │
                                   (customer   │                                  ▼
                                    re-upload) └──► [payment_uploaded]    [ready_for_pickup]
                                               │                                  │
                                   (customer   ▼                                  ▼
                                    refund) [refund_requested] ◄──(customer) [car_delivered]
                                               │                                  │
                                   (admin pay) ▼                                  ▼
                                           [refunded]                     [rental_in_progress]
                                               ▲                                  │
                                               │                                  ▼
                       [disputed] ◄────(agency/admin from any active/returned/completed)
                           │                                                      │
                           ├──(resolved_agency)────────────────────────► [completed] ◄──(cron 48h)── [returned]
                           ├──(resolved_customer / resolved_split)─────► [refund_requested]
                           └──(admin cancel)───────────────────────────► [cancelled]
```

| من الحالة | إلى الحالات المسموحة في 0007 | الأدوار المسموح لها بتنفيذ الهدف |
|---|---|---|
| `pending_payment` | payment_uploaded, cancelled | customer (رفع وصل/إلغاء) · system (انتهاء الساعتين) · admin |
| `payment_uploaded` | pending_payment, payment_verified, confirmed, rejected, refund_requested, cancelled | admin (قبول/رفض الوصل) · agency (رفض) · customer (استرداد/إلغاء) |
| `payment_verified` | confirmed, ready_for_pickup, car_delivered, rejected, refund_requested, disputed, cancelled | agency · customer (استرداد بعد الموعد/عدم التوفر) · admin |
| `confirmed` | ready_for_pickup, car_delivered, rejected, refund_requested, disputed, cancelled | agency · customer · admin |
| `ready_for_pickup` | car_delivered, disputed, refund_requested, cancelled | agency · admin · customer (refund_requested/cancelled) |
| `car_delivered` | rental_in_progress, returned, completed, disputed | agency · system · admin |
| `rental_in_progress` | returned, completed, disputed | agency · system · admin |
| `returned` | completed, disputed | agency · system (48h cron) · admin |
| `completed` | disputed | agency · admin (تُصفّر settled_at عند الدخول لـ disputed) |
| `rejected` | payment_uploaded, refund_requested, refunded, payment_verified | customer (إعادة رفع/طلب استرداد) · admin (إعادة توجيه لوكالة بديلة) |
| `refund_requested` | refunded, payment_verified, disputed | admin (admin_mark_payout_sent أو إعادة توجيه) |
| `disputed` | completed, refund_requested, refunded, cancelled | admin (admin_resolve_dispute أو إغلاق) |
| `refunded`, `cancelled` | (حالات نهائية مغلقة — لا انتقالات خارجة) | — |

### الملحق D — خريطة التدفقات المالية والمحاسبية (10% / 90% وحسم النزاعات)

| # | المرحلة / الدالة | العملية | المعادلات / القيم | ملاحظات |
|---|---|---|---|---|
| 1 | `create_booking` (0004) | إنشاء الحجز | `total_amount = ROUND(daily_price * days, 2)` · `commission_amount = ROUND(total_amount * COALESCE(agency.commission_override, platform_settings.default_commission_rate, 0.10), 2)` · `agency_payout_amount = total_amount - commission_amount` · `deposit_amount` مقيدة في {0, 1000, 2000, 3000} وتُجمّد في `deposit_policy_snapshot` | السعر الكلي خادمياً؛ تُدفع مستحقات الوكالة عند التسليم ولا تُنشئ صفاً في payouts |
| 2 | `submit_payment_receipt` (0007) | إثبات الدفع | يحفظ `transfer_reference` و`sender_account_name` و`transfer_channel_type` · الفهرس الفريد الجزئي `uniq_booking_bank_transfer_ref` يمنع تكرار `(platform_bank_id, UPPER(TRIM(transfer_reference)))` لأي حجز غير cancelled/rejected | تفادي تكرار المرجع |
| 3 | `admin_reject_payment` (0007) | رفض الوصل | يُلزم `p_reason`، يعيد الحالة إلى `pending_payment`، ويجدد `expires_at = NOW() + 24 hours` | — |
| 4 | `request_full_refund` (0004) | طلب الاسترداد | يُنشئ صفاً في `payouts` بنوع `customer_refund` وحالة `pending` بمبلغ `commission_amount` وينقل الحجز إلى `refund_requested` | — |
| 5 | `admin_resolve_dispute` + `settle_booking_internal` (0007) | حسم النزاعات ومعادلة الصيانة المحاسبية | القيد `bookings_settlement_equation_check` يفرض عندما يكون `settled_at IS NOT NULL`: `retained_commission_amount + refunded_amount = commission_amount` | أنماط الحسم الثلاثة موضحة أدناه |
| 5a | `resolved_agency` | استبقاء كامل العمولة | `retained = commission_amount`, `refunded = 0` وتسوية فورية ثم `completed` | — |
| 5b | `resolved_customer` | استرداد كامل | إنشاء `payouts` بقيمة `commission_amount` والانتقال إلى `refund_requested`؛ وتُغلق المعادلة (`retained = 0`, `refunded = commission_amount`) والحالة (`refunded`) عند تنفيذ `admin_mark_payout_sent` مع `p_bank_transfer_reference` | — |
| 5c | `resolved_split` | تقسيم | يشترط `0 < p_refund_amount < commission_amount`، ويُنشئ `payouts` بقيمة `p_refund_amount`، ثم تُغلق المعادلة عند تنفيذ `admin_mark_payout_sent` (`retained = commission_amount - refunded`) | — |
| 6 | `auto_complete_returned_bookings` (0007) | الإتمام التلقائي بعد الإرجاع | بعد 48 ساعة من `returned_at`، إذا لم توجد شكوى بحالة `'open'` أو `'under_review'`، يضبط `retained = commission_amount`, `refunded = 0` وينتقل بالحجز إلى `completed` | — |

### الملحق E — ملخص تغطية الاختبارات الآلية والتحقق الساكن

#### E.1 ملفات اختبار SQL (`supabase/test/01..06`)

> **تنويه مهم:** هذه الملفات الستة هي سكربتات PostgreSQL للتغطية التصميمية والأمنية، لكنها غير مربوطة بمشغّل اختبارات تلقائي لقاعدة حية ولم تُنفّذ هنا على قاعدة بيانات حية بعد (نتيجتها التشغيلية الحية = UNVERIFIED).

| الملف | نطاق الاختبارات داخل الملف | فجوات / ملاحظات التغطية |
|---|---|---|
| `01_test_booking_lifecycle.sql` | امتيازات `transition_booking_status` · وجود `trg_guard_booking_update` · دورة 8 انتقالات كاملة · منع القفز غير القانوني للأدوار | لا يختبر `admin_reject_payment` أو `disputed -> completed` |
| `02_test_financial_hardening.sql` | قيد `bookings_settlement_equation_check` · فهرس `uniq_booking_bank_transfer_ref` · `settle_booking_internal` · `admin_reject_payment` · `admin_resolve_dispute` (`resolved_split`) + `admin_mark_payout_sent` | يغطي 0007 جيداً؛ يُستكمل لاحقاً باختبارات T8..T11 في المسار B (0011) |
| `03_test_security_and_rls.sql` | تفعيل RLS على 15 جدولاً · سحب SELECT عن أعمدة حساسة · منع الجداول الداخلية · خصوصية `payment-receipts` · سحب EXECUTE عن anon لدوال 0007/0008 | متوافق مع 0010؛ واستُكمل تغطيته الشاملة عبر `06_test_permissions_and_rls_audit.sql` |
| `04_test_double_booking_and_exclusions.sql` | وجود `btree_gist` و`bookings_no_overlapping_active_dates` · حساب `return_at` · التقاط 23P01 عند التداخل · نجاح الفترات المتلاصقة `[)` · سماح cancelled بالحجز | اختبار تسلسلي داخل معاملة واحدة (لا يحاكي تزامن جلستين متوازيتين) |
| `05_test_platform_invariants_and_rpcs.sql` | قيود `platform_settings` · درجات الضمانة · سقف 50 للكتالوج · مدة 3–90 يوماً · توقيع `submit_payment_receipt` ذو 8 معاملات · اختبارات 0009 (`agency_add_catalog_car`, `trg_enforce_agency_car_catalog_integrity`, `ON DELETE RESTRICT`) | لا يختبر `agency_update_car` من 0009 |
| `06_test_permissions_and_rls_audit.sql` | المسار A (T1..T6): Allowlist لكل SECURITY DEFINER غير مشغل · حصر 47 دالة في `service_role` · مصفوفة صلاحيات الجداول/الأعمدة الـ 15 · فحص proconfig (search_path ومنع pg_temp) · محاكاة ROLE authenticated (`MyBookingsView` + عزل العميل) وROLE anon · دورة RPCs العميل كاملة | يُنفّذ داخل `BEGIN...ROLLBACK`؛ يتطلب بيئة PostgreSQL/Supabase حية للتحقق التنفيذي |

#### E.2 اختبارات TypeScript/React الآلية (`src/lib/__tests__/`)

| ملف الاختبار | عدد الاختبارات | التغطية / ملاحظات |
|---|---|---|
| `karyaPolicyAndSecurity.test.ts` | 23 | يشمل اختبار T7 للتحقق من 0010 و`MyBookingsView.tsx` و`06_test_permissions_and_rls_audit.sql` |
| `karyaCatalogEnforcement.test.ts` | 11 | — |
| `karyaAdminHandlers.test.ts` | 11 | — |
| `karyaCronHandlers.test.ts` | 8 | — |
| `karyaAdminFinancialUi.test.tsx` | 7 | — |
| `karyaVisualRegression.test.ts` | 7 | — |
| **الإجمالي** | **67** | 67 اختباراً ناجحاً بنسبة 100% عبر `vitest run` (`tsc --noEmit` دون أخطاء) |

> **حدودها:** تستخدم محاكاة للـ RPCs (Mocked Supabase Client) وفحصاً نصياً لبعض أنماط SQL، ولا تغني عن تشغيل PostgreSQL حي.

---

## 8. 🧪 مصفوفة التحقق من البيئة الحية (Live Environment Verification)

> لا تنتقل هذه الوثيقة من حالة المرجع التصميمي إلى الاعتماد التشغيلي للإنتاج إلا بعد تنفيذ جميع البوابات الثمانية التالية على مشروع Supabase فعلي وتوثيق نتائجها.

| # | بوابة التحقق الحية | الأمر / طريقة الفحص | الحالة الحالية |
|---|---|---|---|
| 1 | تفعيل pgcrypto وbtree_gist | `SELECT extname FROM pg_extension WHERE extname IN ('pgcrypto','btree_gist');` | ⚠️ UNVERIFIED |
| 2 | تطبيق 0001..0010 + seed.sql بالترتيب بدون أخطاء | `supabase db push` أو تنفيذ SQL Editor متسلسل + seed.sql | ⚠️ UNVERIFIED |
| 3 | فحص RLS + امتيازات الأعمدة فعلياً بعد DEFAULT PRIVILEGES لـ Supabase | تشغيل `supabase/test/03_test_security_and_rls.sql` و`06_test_permissions_and_rls_audit.sql` على Supabase الفعلي | ⚠️ UNVERIFIED |
| 4 | جرد دوال SECURITY DEFINER القابلة للاستدعاء من PUBLIC / anon / authenticated | اختبار T1..T4 داخل `06_test_permissions_and_rls_audit.sql` | ⚠️ UNVERIFIED |
| 5 | التحقق الفعلي من حاوية payment-receipts والروابط الموقعة (90s) | اختبار رفع عبر `/api/bookings/receipt-upload` وفتح via `/api/admin/receipt-url` ورفض القراءة المباشرة | ⚠️ UNVERIFIED |
| 6 | اختبار السباق المتوازي الفعلي لقيد GiST (23P01) | إطلاق طلبين متوازيين (`Promise.all`) على نفس السيارة ونفس الموعد | ⚠️ UNVERIFIED |
| 7 | تحقق مهام Cron (`expire_stale_pending_bookings` و`auto_complete_returned_bookings`) | استدعاء `/api/cron/expire-bookings` بـ `CRON_SECRET` ومراجعة JSON والنتائج في DB | ⚠️ UNVERIFIED |
| 8 | اختبار معادلة التسوية والـ payouts والنزاعات (0007) | تشغيل `supabase/test/01, 02, 04, 05, 06` داخل `BEGIN...ROLLBACK` على DB حية | ⚠️ UNVERIFIED |

---

## خلاصة المرجع

البنية التصميمية لقاعدة البيانات متماسكة وعالية الجودة (15 جدولاً، GiST، transition_booking_status، 0007، 0009، وإقفال صلاحيات 0010 ضمن المسار A). أُغلقت فجوات الصلاحيات الأولى والثانية برمجياً في الكود والـ SQL، ويبقى: **(1)** تنفيذ مصفوفة التحقق الحية أعلاه على Supabase فعلي، و**(2)** اعتماد وتنفيذ المسار B (0011 — دفتر الأستاذ ومعالجة الاستعادة التاريخية ودورات التسوية) كمرحلة تالية مستقلة.

---

## 9. 📅 تحديث 2026-12-04: مراجعة إغلاق المرحلة 1.1 لقاعدة البيانات والترحيلات

> **النتيجة النهائية لمراجعة قاعدة البيانات:** `NOT READY TO CLOSE` (غير جاهزة للإغلاق التشغيلي النهائي بعد).

- **Source Evidence vs Runtime Evidence:** اكتمل تدقيق الأدلة المصدرية (`Source Evidence`) لجميع ترحيلات قاعدة البيانات (`0001` إلى `0010`) واختبارات الأمان والصلاحيات (`05_test...`, `06_test...`) بنجاح تام، بينما تظل أدلة التشغيل الفعلي (`Runtime Evidence`) في PostgreSQL **غير منجزة (`UNVERIFIED`)** لعدم توفر خادم محلي نشط وعدم إجراء أي اختبار على بيئة Production.
- **النقاط الأربع الخاصة بقاعدة البيانات والترحيلات التي تنتظر التحقق التشغيلي:**
  1. **RLS و `agency_cars`:** التحقق من سلوك سياسة `cars_public_read_available` التي تستعلم `agencies.owner_id`، فحص صلاحيات الأعمدة، حالات `anon`، مالك الوكالة، `admin`، السيارات المتاحة وغير المتاحة، الوكالات غير المعتمدة أو الموقوفة، وعزل سيارات الوكالات.
  2. **استقلال `car_catalog`:** إثبات القراءة العامة للكتالوج المركزي بصورة مستقلة، وأن مشاركة `catalog_id` لا تكشف سيارات وكالة أخرى ولا تؤثر على توفرها أو حجزها.
  3. **اختبار SQL 06 (`has_function_privilege`)**: التحقق من صحة استخدام `has_function_privilege('public', ...)` ومقارنة النتائج مع الـ ACL الفعلية (خصوصاً صلاحيات PUBLIC).
  4. **دالة `is_admin()` و Default Privileges:** فحص تعريف دالة `is_admin()`, مالكها، `SECURITY DEFINER`, `search_path`, صلاحيات التنفيذ (`EXECUTE`), ونطاق تأثير `ALTER DEFAULT PRIVILEGES` ودور التنفيذ.
- **القرارات الهندسية:**
  - لا توجد أخطاء مؤكدة في ترحيلات قاعدة البيانات وفق الأدلة المصدرية الحالية.
  - أُجلت الاختبارات المحلية وتجنب الإنتاج تماماً.
  - مؤجل الانتقال لـ Phase 2 / المسار B لحين إغلاق Phase 1.1 رسمياً وتوثيق نتائج التشغيل الحي.
  - **حفظ الثوابت:** لم يتم تعديل أي ترحيل (`supabase/migrations/`) أو إعدادات قاعدة بيانات.

---

> **حالة الوثيقة:** ⚠️ **NOT READY TO CLOSE** — v2.2 · 2026-12-04 · مرجع تدقيق ساكن للترحيلات الجداول ودوال قاعدة البيانات · التشغيل الحي: **UNVERIFIED**