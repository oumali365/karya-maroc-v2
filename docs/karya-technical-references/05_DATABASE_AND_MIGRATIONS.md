# 📚 مرجع قاعدة البيانات والترحيلات — Karya
## النسخة المُعاد تنظيمها (2.2) — تنظيم المراحل + توحيد الجداول + جدولة النصوص

> **ملخص إعادة الهيكلة:** أُعيد تنظيم الوثيقة إلى **6 مراحل محتوى (A–F)** بدل الأقسام المتفرقة، مع **دمج 3 جداول مكررة** في جدول موحّد واحد، وإعادة جدولة النصوص التفسيرية المتبقية تحت كل مرحلة. لم يُحذف أي محتوى تقني؛ فقط أُعيد ترتيبه وتوحيده.

---

## 🧭 خريطة المراحل الست (Phases Map)

| المرحلة | المضمون | يدمج الأقسام الأصلية |
|---|---|---|
| **A** | الغلاف · البيانات الوصفية · التنبيه التشغيلي | الترويسة + التنبيه |
| **B** | لوحة الحالة: الإحصاءات + **سجل الترحيلات الموحد** + ملاحظات إعادة التشغيل | 0 + 1 (مدموجان) |
| **C** | المرجع التصميمي: الجداول · GiST · الدوال/المشغلات · RLS والتخزين | 2 + 3 + 4 + 5 |
| **D** | التدقيق الجنائي وخطة الإصلاح | 6 |
| **E** | الملاحق الهندسية A–E | 7 |
| **F** | مصفوفة التحقق الحي | 8 |

---

# المرحلة A — الغلاف والبيانات الوصفية

البند | القيمة
---|---
**المشروع** | Karya — منصة وساطة كراء السيارات بالمغرب
**حالة الوثيقة** | 🟡 معتمد كمرجع تصميم وتدقيق ساكن · التشغيل الحي: ⚠️ UNVERIFIED
**الإصدار** | 2.2 (مُعاد التنظيم من 2.1 دون تغيير تقني)
**آخر تدقيق ساكن** | 2026-12-03
**مصدر الحقيقة** | `supabase/migrations/0001..0010` · `supabase/seed.sql` · `supabase/test/01..06` · `src/server/*`
**قاعدة البيانات** | PostgreSQL (Supabase) — تُنشأ حصراً عبر سلسلة الترحيلات + seed.sql
**التقييم** | التصميم: قوي (15 جدولاً، GiST، transition_booking_status، 0007، 0009، إقفال 0010) · الجاهزية الحية: UNVERIFIED · المسار B (0011) مؤجل

> ⚠️ **تنبيه تشغيلي إلزامي:** هذه الوثيقة مرجع تصميم وتدقيق ساكن فقط، وليست شهادة تشغيل أو جاهزية إنتاج حتى اجتياز **مصفوفة المرحلة F** فعلياً.

---

# المرحلة B — لوحة الحالة والمؤشرات

## B.1 الإحصاءات الفعلية المثبتة في 0001..0010

| المؤشر | القيمة | ملاحظة |
|---|---|---|
| الجداول الأساسية | **15 جدولاً** | أُنشئت في 0001، عُدّلت في 0007 و0009 |
| الامتدادات | **2** (pgcrypto, btree_gist) | مطلوبة في 0001 · التفعيل الحي UNVERIFIED |
| الدوال / RPCs | **66 دالة متميزة** (74 تعريف CREATE FUNCTION) | 8 أُعيد تعريفها في 0007 و0009 |
| المشغلات | **10** | 8 في 0002 + 1 في 0006 + 1 في 0009 |
| سياسات RLS | **29** | 25 على public + 4 على storage.objects |
| ملفات الاختبار SQL | **6** (`test/01..06`) | سكربتات يدوية داخل BEGIN...ROLLBACK |

## B.2 🗂️ سجل الترحيلات الموحد (Unified Migration Register) — *جدول مدموج من القسمين 0 و1*

> **ملاحظة التوحيد:** كان القسم 0 يعرض «حالة الترحيلات العشرة» كجدول، والقسم 1 يعرض «ترتيب التنفيذ الإلزامي» كقائمة نصية. تم دمجهما في جدول واحد يحمل الترتيب + الحالة + الملاحظة التدقيقية معاً.

| # | الملف | الفئة الوظيفية | الحالة الكودية | إعادة التشغيل | حي | ملاحظة تدقيقية |
|---|---|---|---|---|---|---|
| **M01** | `0001_extensions_and_core_tables.sql` | الامتدادات + 15 جدولاً + GiST | 🟢 | 🟡 جزئية | ⚠️ | `CREATE TABLE IF NOT EXISTS` لا يحدّث أعمدة/قيوداً قديمة |
| **M02** | `0002_triggers_and_lifecycle_engine.sql` | 8 مشغلات + transition_booking_status | 🟢 | 🟢 آمنة | ⚠️ | DROP TRIGGER IF EXISTS + CREATE OR REPLACE |
| **M03** | `0003_rls_and_storage_hardening.sql` | RLS (29 سياسة) + storage.buckets | 🟢 | 🔴 **تفشل** | ⚠️ | `car_photos_admin_*` و`receipts_admin_read` دون DROP POLICY IF EXISTS |
| **M04** | `0004_public_and_customer_rpcs.sql` | 10 دوال للجمهور والزبون | 🟢 | 🟡 مع ملاحظة | ⚠️ | `submit_payment_receipt` (5 معاملات) أُسقطت في 0007 |
| **M05** | `0005_agency_session_and_admin_rpcs.sql` | 34 دالة (sessions, agency_*, admin_*) | 🟢 | 🟢 | ⚠️ | فجوات PUBLIC أُغلقت لاحقاً في 0010 |
| **M06** | `0006_realtime_and_cron_jobs.sql` | Realtime بدون PII + expire_stale + metrics | 🟢 | 🟢 آمنة | ⚠️ | pg_publication_tables check + شرط pg_cron |
| **M07** | `0007_financial_hardening.sql` | التحصين المالي (11 دالة) | 🟢 | 🟢 آمنة | ⚠️ | DROP FUNCTION IF EXISTS قبل تغيير التواقيع |
| **M08** | `0008_security_and_rls_verification.sql` | فحص RLS + حصر الدوال الداخلية | 🟡 جزئي | 🟡 | ⚠️ | تُدرج سجلاً في audit_logs عند كل تشغيل |
| **M09** | `0009_enforce_catalog_source_and_agency_car_integrity.sql` | فرض catalog_id ونزاهة الأسطول | 🟢 | 🟢 آمنة | ⚠️ | حلقة إسقاط FK ديناميكية + DROP CONSTRAINT IF EXISTS |
| **M10** | `0010_lockdown_permissions_and_rls_grants.sql` | إقفال الصلاحيات (Track A) | 🟢 | 🟢 آمنة | ⚠️ | REVOKE/GRANT تكرارية · صفر تعديل للمشغلات أو audit_logs |
| **SEED** | `seed.sql` | 12 مدينة · 6 بنوك · إعدادات · 15 موديلاً | 🟢 | 🟢 آمنة | ⚠️ | ON CONFLICT DO NOTHING · لا وكالات/سيارات افتراضية |

## B.3 ⚠️ تصحيح جوهري حول «أمان إعادة التشغيل» (نص مُجدول — كان في القسم 1)

كانت النسخة السابقة تزعم أن جميع الترحيلات idempotent. الفحص الفعلي يثبت:

1. **كسر صريح في 0003 (أسطر 221–241):** `car_photos_admin_insert` و`car_photos_admin_delete` و`receipts_admin_read` تُنشأ بـ `CREATE POLICY` دون `DROP POLICY IF EXISTS` ← إعادة التشغيل تفشل بـ `policy already exists`.
2. **أثر جانبي في 0008 (أسطر 72–81):** استدعاء `log_audit_event(...)` غير مشروط ← كل إعادة تشغيل تضيف صفاً لـ `audit_logs`.
3. **جداول 0001:** `CREATE TABLE IF NOT EXISTS` لا يعدّل الأعمدة/قيود CHECK القائمة.

> **القاعدة المعتمدة:** حُفظت 0001..0009 دون تعديل (Append-Only). عولجت الصلاحيات في 0010 فقط، ويُؤجل 0011 (دفتر الأستاذ والاستعادة التاريخية) لحين الاعتماد المحاسبي.

---

# المرحلة C — المرجع التصميمي

## C.1 الجداول الـ 15 (فئاتها الأربع)

| الفئة | الجداول | الدور |
|---|---|---|
| **مرجعية المنصة (4)** | cities · platform_admins · platform_banks · platform_settings | slug PK · pin_hash/role · channel_type (0007) · id=1, max_deposit ≤ 3000, min_license_years 1..10 |
| **الوكالات والأسطول (4)** | agencies · agency_sessions · car_catalog · agency_cars | pin_hash/trust_score/commission_override/restriction_level · token_hash SHA-256 · سقف 50 موديلاً · ربط إجباري + ON DELETE RESTRICT (0009) |
| **الحجوزات والمالية (4)** | bookings · booking_status_history · idempotency_keys · payouts | 14 حالة · return_at محسوب · حقول 0007 (transfer_reference, sender_account_name, transfer_channel_type, payment_rejection_reason, settled_at, retained_commission_amount, refunded_amount) · transfer_type/bank_transfer_reference |
| **الثقة والتدقيق (3)** | agency_reviews · booking_complaints · audit_logs | rating 1..5 · 5 أنواع شكوى · correlation_id/details JSONB |

> **تنبيه seed:** يبذر seed.sql 12 مدينة + 6 بنوك + إعدادات + 15 موديلاً فقط، ولا يُدرج وكالات/سيارات/مشرفين.

## C.2 القيد الذري GiST (منع الحجز المزدوج)

| البند | التنفيذ في 0001/0002 |
|---|---|
| الامتداد | `btree_gist` (مفعّل في 0001) |
| اسم القيد | `bookings_no_overlapping_active_dates` |
| التعريف | `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)` |
| **شرط WHERE (8 حالات نشطة)** | `agency_car_id IS NOT NULL AND status IN ('pending_payment','payment_uploaded','payment_verified','confirmed','ready_for_pickup','car_delivered','rental_in_progress','refund_requested')` |
| خارج القيد | returned, completed, cancelled, rejected, refunded, disputed |
| حساب return_at | `trg_bookings_compute_return_at` ← `delivery_at + make_interval(hours => days*24)` |
| القفل المسبق | `create_booking` تقفل `FOR UPDATE OF c` + إلغاء المسودات المنتهية + التقاط `23P01` ← `CAR_NOT_AVAILABLE` |

## C.3 الدوال والمشغلات

### C.3.1 المشغلات العشرة

| المشغل | التوقيت/الجدول | الوظيفة | ترحيل |
|---|---|---|---|
| trg_agencies_updated_at | BEFORE UPDATE agencies | updated_at | 0002 |
| trg_agency_cars_updated_at | BEFORE UPDATE agency_cars | updated_at | 0002 |
| trg_bookings_updated_at | BEFORE UPDATE bookings | updated_at | 0002 |
| trg_platform_settings_updated_at | BEFORE UPDATE platform_settings | updated_at | 0002 |
| trg_bookings_compute_return_at | BEFORE INSERT/UPDATE OF delivery_at,days | return_at = delivery_at + days*24h | 0002 |
| trg_car_catalog_max_limit | BEFORE INSERT car_catalog | سقف 50 موديلاً | 0002 |
| trg_enforce_car_deposit_policy | BEFORE INSERT/UPDATE OF deposit_amount | {0,1000,2000,3000} + سقف الإعدادات | 0002 |
| trg_guard_booking_update | BEFORE UPDATE bookings | منع تعديل الحالة/المبالغ خارج transition/settle | 0002 → 0007 |
| trg_bookings_broadcast_event | AFTER INSERT/UPDATE OF status, agency_ack_status, agency_id | بث Realtime خالٍ من PII | 0006 |
| trg_enforce_agency_car_catalog_integrity | BEFORE INSERT/UPDATE agency_cars | فرض catalog_id ومنع تزوير brand/model | 0009 |

### C.3.2 الدوال حسب الترحيل (66 دالة متميزة)

| الترحيل | الدوال | ملاحظة |
|---|---|---|
| **0002 (12)** | set_updated_at, compute_booking_return_at, enforce_catalog_max_limit, enforce_car_deposit_policy, log_audit_event, recalculate_agency_trust_score, is_admin, is_admin_or_pin, verify_admin_pin, get_agency_verification_status, guard_booking_update, transition_booking_status | الأخيرتان أُعيد تعريفهما في 0007 |
| **0004 (10)** | get_platform_settings, get_nearby_cars, create_booking, submit_payment_receipt (5 معاملات), cancel_pending_booking, get_customer_booking_by_phone, get_customer_bookings_by_token, request_full_refund, submit_booking_review, submit_booking_complaint | submit_payment_receipt أُسقطت واستُبدلت بـ 8 معاملات في 0007 |
| **0005 (34)** | 6 جلسات + 16 agency_* + 12 admin_* | طُوّرت 2 في 0007 و3 في 0009 |
| **0006 (3)** | karya_emit_booking_event, expire_stale_pending_bookings, get_operational_metrics | pg_cron مشروط · auto_complete عبر Vercel Cron |
| **0007 (11)** | تحديث 5 + جديد 6: settle_booking_internal, admin_reject_payment, admin_resolve_dispute, auto_complete_returned_bookings, admin_upsert_platform_bank, admin_toggle_platform_bank | قيم p_resolution: resolved_agency / resolved_customer / resolved_split |
| **0009 (4)** | جديد 1 + تحديث 3 | رفض catalog_id NULL + استمداد brand/model/image_url |

## C.4 سياسات RLS والامتيازات والتخزين

### C.4.1 تغطية RLS
- `ENABLE ROW LEVEL SECURITY` على الجداول الـ 15.
- **29 سياسة:** 25 public + 4 storage.objects.
- `agency_sessions` و`idempotency_keys` محجوبان كلياً عن anon/authenticated.

### C.4.2 حجب الأعمدة الحساسة (REVOKE SELECT)

| الجدول | الأعمدة | الأدوار | ترحيل |
|---|---|---|---|
| agencies | pin_hash, bank_name, bank_account_holder, bank_rib | anon, authenticated | 0003, 0008 |
| agencies | phone, whatsapp_phone, commercial_register | anon | 0003, 0008 |
| platform_admins | pin_hash | anon, authenticated | 0003, 0008 |
| bookings | customer_refund_rib, customer_access_token_hash | anon, authenticated | 0003, 0007, 0008 |
| payouts | recipient_rib | anon, authenticated | 0007, 0008 |

> **معالجة 0010 (المسار A):** `REVOKE ALL ON TABLE ... FROM PUBLIC, anon, authenticated` على الـ 15 جدولاً، ثم `GRANT SELECT (safe_columns...)`، وتعديل `MyBookingsView.tsx` لاستخدام أعمدة صريحة بدل `SELECT *` (منع خطأ 42501).

### C.4.3 حاويات التخزين

| البكت | الخصوصية | السياسات |
|---|---|---|
| payment-receipts | 🔒 private · 5MB · jpeg/png/pdf | receipts_admin_read فقط · رفع/معاينة عبر Signed URL (90s) |
| car-photos | 🌐 public · 5MB · jpeg/png/webp | قراءة عامة + إضافة/حذف إداري فقط |

---

# المرحلة D — التدقيق الجنائي وخطة الإصلاح

## D.1 تصنيف الوضع مقابل البيئة الإنتاجية

| التصنيف | البنود المثبتة |
|---|---|
| ✅ **VERIFIED IN SQL** | 15 جدولاً · GiST + FOR UPDATE · transition_booking_status · معادلة retained+refunded=commission · فهرس transfer_reference · تصفير settled_at عند disputed · إلزامية catalog_id + RESTRICT · عزل payment-receipts · إقفال 0010 الشامل |
| 🟡 **PARTIAL** | verify_admin_pin تعتمد ADMIN_PIN أو جدولاً فارغاً · payouts لـ customer_refund فقط دون قيود محاسبية شاملة (مؤجل لـ 0011) · test/01..06 غير مربوطة بـ CI حي |
| 🔵 **DEFERRED → 0011** | ① financial_ledger_entries · ② Backfill تاريخي · ③ إعادة تصميم idempotency_keys للدورات المتعددة |
| ⚠️ **LIVE VERIFICATION REQUIRED** | 0001..0010 + Realtime + Storage + Vercel Cron لم تُختبر حياً (المرحلة F) |

## D.2 حالة الفجوات الست ذات الأولوية (بعد المسار A)

| الأولوية | الفجوة | الدليل | الحالة بعد 0010 |
|---|---|---|---|
| **P0 أمني** | EXECUTE الافتراضي لـ PUBLIC على SECURITY DEFINER | 0002,0005,0006,0007,0009 → 0010 | 🟢 مُغلق كودياً: 47 دالة قُصرت على service_role + Allowlist (is_admin + 10 دوال عميل + get_agency_verification_status) |
| **P0 أمني** | SELECT جدولي مقابل REVOKE SELECT(col) | 0003:189-192, 0007:39-40, 0008:50-54 → 0010 + MyBookingsView | 🟢 مُغلق كودياً |
| **P1 هجرات** | تعارض إعادة التشغيل / Append-Only | 0003:221-241 · 0008:72-81 | 🟢 مُثبّت: 0010 خالٍ من CREATE POLICY غير مشروط ومن كتابة audit_logs |
| **P1 محاسبة** | غياب دفتر الأستاذ ودورات التسوية | 0001,0004,0007 | 🔵 مؤجل → 0011 |
| **P1 جلسات** | هشاشة Serverless / تدوير الأسرار | src/server/security.ts:9-18 | 🟡 جزئي: يبقى ADMIN_SESSION_SECRET + Rate Limit مشتركاً |
| **P2 تشغيل** | رصد التخزين وpg_cron/Vercel Cron | 0003,0006, cronHandlers.ts | ⚠️ يتطلب فحصاً حياً |

## D.3 ثلاث تحسينات معمارية (0010+/0011+)
1. **financial_ledger_entries** غير قابل للتعديل (deposit_captured/commission_retained/refund_queued/refund_sent/dispute_adjustment + منع UPDATE/DELETE).
2. **حزمة اختبارات تزامن** (10–25 create_booking متوازياً على نفس السيارة).
3. **cron_job_runs** + جناح `06_test_public_execute_audit.sql` يفشل آلياً عند أي SECURITY DEFINER مكشوفة لـ PUBLIC/anon.

---

# المرحلة E — الملاحق الهندسية (A–E)

*(المحتوى كما هو — الجداول والأشكال التالية مُبقاة دون تغيير لأنها غير متشابهة مع جداول أخرى)*

- **الملحق A:** ERD + جدول سلوك الحذف (13 صفاً).
- **الملحق B:** مصفوفة الأدوار (anon · authenticated · service_role) — 9 فئات كائنات.
- **الملحق C:** خريطة 14 حالة + جدول الانتقالات المسموحة (13 صفاً).
- **الملحق D:** التدفق المالي (10% / 90% + حسم النزاعات + معادلة التسوية).
- **الملحق E:** تغطية الاختبارات — **6 ملفات SQL** + **67 اختبار TS/React**.

> **ملاحظة التوحيد:** جدول «ملفات الاختبار SQL» في القسم 0 كان مكرراً مع الملحق E؛ أُبقي التفصيل في الملحق E فقط، والمرجع المختصر في B.1.

---

# المرحلة F — مصفوفة التحقق من البيئة الحية

| # | البوابة | الأمر/الطريقة | الحالة |
|---|---|---|---|
| 1 | تفعيل pgcrypto وbtree_gist | `SELECT extname FROM pg_extension WHERE extname IN (...)` | ⚠️ UNVERIFIED |
| 2 | تطبيق 0001..0010 + seed بالترتيب | `supabase db push` / SQL Editor متسلسل | ⚠️ UNVERIFIED |
| 3 | فحص RLS + امتيازات الأعمدة فعلياً | `test/03` + `test/06` | ⚠️ UNVERIFIED |
| 4 | جرد SECURITY DEFINER القابلة للاستدعاء | T1..T4 داخل `06_test_permissions_and_rls_audit.sql` | ⚠️ UNVERIFIED |
| 5 | حاوية payment-receipts + Signed URL (90s) | رفع عبر `/api/bookings/receipt-upload` + فتح via `/api/admin/receipt-url` | ⚠️ UNVERIFIED |
| 6 | سباق GiST الفعلي (23P01) | طلبان متوازيان `Promise.all` على نفس السيارة/الموعد | ⚠️ UNVERIFIED |
| 7 | مهام Cron | `/api/cron/expire-bookings` بـ CRON_SECRET + مراجعة DB | ⚠️ UNVERIFIED |
| 8 | معادلة التسوية + payouts + النزاعات | `test/01,02,04,05,06` داخل BEGIN...ROLLBACK حي | ⚠️ UNVERIFIED |

---

## 📌 خلاصة المرجع (مُعاد صياغتها)

- **البنية التصميمية:** متماسكة وعالية الجودة (15 جدولاً · GiST · transition_booking_status · 0007 · 0009 · إقفال 0010).
- **أُغلق كودياً:** فجوتا الصلاحيات P0/P0 ضمن المسار A.
- **يبقى مطلوباً:** (1) تنفيذ **المرحلة F** على Supabase فعلي، (2) اعتماد وتنفيذ **المسار B (0011)** — دفتر الأستاذ + Backfill + دورات التسوية.

---

## 🔧 ملخص عمليات التنظيم والدمج المنفّذة

| العملية | التفصيل |
|---|---|
| **تنظيم المراحل** | تحويل 9 أقسام (0–8) إلى **6 مراحل (A–F)** ذات تسلسل منطقي: تعريف ← حالة ← تصميم ← تدقيق ← ملاحق ← تحقق حي. |
| **توحيد الجداول** | دمج **جدول حالة الترحيلات (0)** + **قائمة ترتيب التنفيذ (1)** → **سجل الترحيلات الموحد B.2** بعمود ملاحظة تدقيقية. |
| **إزالة التكرار** | حذف تكرار «ملفات الاختبار SQL» بين القسم 0 والملحق E (أُبقي التفصيل في E). |
| **جدولة النصوص المتبقية** | نقل «تصحيح أمان إعادة التشغيل» من القسم 1 → **B.3**، ونقل «ملاحظات seed» → **C.1**، ونقل «معالجة 0010» → **C.4.2**. |
| **تحسين التنقل** | خريطة المراحل في الأعلى تُغني عن «خريطة التنقل السريع» القديمة المكونة من 9 صفوف. |