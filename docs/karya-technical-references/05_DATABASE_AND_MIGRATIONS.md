---
project: Karya
document_status: approved
version: 1.2
last_verified: 2026-12-03
source_of_truth: actual_code
---

# مرجع قاعدة البيانات والترحيلات — Karya

تعتمد المنصة على قاعدة بيانات **PostgreSQL (Supabase)** تُنشأ حصراً عبر سلسلة الترحيلات المرتبة في `supabase/migrations/` (`0001` إلى `0009`) متبوعة بملف التأسيس `supabase/seed.sql`.

---

## 1. ترتيب التنفيذ الإلزامي

1. `supabase/migrations/0001_extensions_and_core_tables.sql`
2. `supabase/migrations/0002_triggers_and_lifecycle_engine.sql`
3. `supabase/migrations/0003_rls_and_storage_hardening.sql`
4. `supabase/migrations/0004_public_and_customer_rpcs.sql`
5. `supabase/migrations/0005_agency_session_and_admin_rpcs.sql`
6. `supabase/migrations/0006_realtime_and_cron_jobs.sql`
7. `supabase/migrations/0007_financial_hardening.sql`
8. `supabase/migrations/0008_security_and_rls_verification.sql`
9. `supabase/migrations/0009_enforce_catalog_source_and_agency_car_integrity.sql`
10. `supabase/seed.sql`

> جميع ملفات الترحيل محاطة بكتلة معاملة (`BEGIN; ... COMMIT;`) ومكتوبة بصيغة آمنة لإعادة التطبيق (`IF NOT EXISTS` / `CREATE OR REPLACE`).

---

## 2. الجداول الـ 15 (`0001_extensions_and_core_tables.sql`)

| الفئة | الجداول | الدور |
|---|---|---|
| **مرجعية المنصة** | `cities`, `platform_admins`, `platform_banks`, `platform_settings` | المدن المغربية، حسابات الإدارة، حسابات التحويل البنكي للمنصة، وإعدادات السياسة العامة. |
| **الوكالات والأسطول** | `agencies`, `agency_sessions`, `car_catalog`, `agency_cars` | حسابات الوكالات وتقييماتها، جلسات الوكالات (`token_hash`)، الكتالوج المركزي (حد 50 موديلاً)، وعروض السيارات. |
| **الحجوزات والمالية** | `bookings`, `booking_status_history`, `idempotency_keys`, `payouts` | الحجوزات مع عمود `return_at` المحسوب، سجل تغير الحالات، مفاتيح عدم التكرار، وسجل العمولات. |
| **الثقة والتدقيق** | `agency_reviews`, `booking_complaints`, `audit_logs` | تقييمات الزبناء، الشكاوى، وسجل التدقيق الشامل. |

### القيد الذري لمنع الحجز المزدوج
* يفعّل `0001` إضافة `btree_gist` ويفرض قيد استبعاد على جدول `bookings`:
  `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)` للحالات غير المنتهية (`WHERE status NOT IN ('cancelled', 'completed', 'refunded')`).
* يُحسب `return_at` تلقائياً عبر Trigger (`compute_booking_return_at`) في `0002` حتى يكون عمود النطاق `IMMUTABLE`.

---

## 3. الدوال والمحركات (`0002` + `0004` + `0005` + `0006` + `0007` + `0008` + `0009`)

* **الحماية والتدقيق (`0002`):**
  * `guard_booking_update()`: يمنع تعديل سجل الحجز خارج السياق الداخلي (`karya.allow_internal_booking_mutation = 'on'`) ويحمي `deposit_policy_snapshot` من التعديل.
  * `transition_booking_status(...)`: المرجع الوحيد لانتقالات حالات الحجز، يتحقق من مصفوفة الانتقالات القانونية ويسجل في `booking_status_history` و`audit_logs`.
  * `is_admin_or_pin(...)`: يتحقق من هوية الإدارة عبر `auth.uid()` أو `service_role` أو `pin_hash`.
* **دوال الزبون والبحث (`0004`):**
  * `get_platform_settings()`, `get_nearby_cars(...)`
  * `create_booking(...)`: يغلق مسودات `pending_payment` المنتهية أولاً، يقفل صف السيارة عبر `FOR UPDATE OF c`, ويعالج تصادم التواريخ (`23P01`).
  * `submit_payment_receipt(...)`, `cancel_pending_booking(...)`
  * `get_customer_booking_by_phone(...)`, `get_customer_bookings_by_token(...)`
  * `request_full_refund(...)`, `submit_booking_review(...)`, `submit_booking_complaint(...)` (بالمعامل الموحد `p_customer_phone`).
* **دوال الوكالة والإدارة (`0005`):**
  * جلسات الوكالة: `create_agency_session`, `verify_agency_session_token`, `revoke_agency_session`, `register_agency_by_phone`, `login_agency_by_phone`.
  * إدارة الوكالة (`14` عملية): `agency_get_cars`, `agency_add_catalog_car`, `agency_update_car`, `agency_delete_car`, `agency_update_profile`, `agency_change_pin`, `agency_delete_account`, `agency_get_bookings`, `agency_respond_precheck`, `agency_confirm_booking`, `agency_reject_booking`, `agency_mark_ready_for_pickup`, `agency_report_customer_issue`, `agency_confirm_car_delivery`, `agency_mark_rental_in_progress`, `agency_confirm_car_return`.
  * لوحة الإدارة: `admin_get_dashboard_data` والدوال التنفيذية (`verify_payment`, `allow_refund`, `mark_payout_sent`, `verify_agency`, `reset_agency_pin`, `reassign_booking`, `manage_agency_perks`, `handle_complaint`, `update_platform_settings`, `upsert_catalog_car`, `delete_catalog_car`).
* **التزامن والجدولة (`0006`):**
  * `karya_emit_booking_event()`: Trigger يرسل بثاً غير حامل لبيانات شخصية (`karya:booking-events`).
  * `expire_stale_pending_bookings(p_limit)`: يلغي مسودات الدفع المعلقة التي تجاوزت صلاحيتها ويحرر السيارة.
  * `get_operational_metrics()`: يحسب التنبيهات التشغيلية المتأخرة ومؤشرات لوحة الإدارة.
* **التحصين المالي والمحاسبي (`0007`):**
  * `admin_reject_payment(...)`: رفض وصل الدفع مع توضيح السبب وتمديد صلاحية الحجز لتصحيح الدفع (إعادة إلى `pending_payment` وتمديد +24 ساعة).
  * `admin_resolve_dispute(...)`: تسوية النزاعات وفق معادلة الصيانة المحاسبية (`retained + refunded = commission`) للأنماط الثلاثة (`full_refund`, `full_agency_payout`, `split_custom`).
  * `admin_upsert_platform_bank(...)` و`admin_toggle_platform_bank(...)`: إدارة ديناميكية لحسابات وبنوك المنصة مع دعم رفع الشعارات وتعدد القنوات.
  * `auto_complete_returned_bookings(...)`: إتمام تلقائي للحجوزات المعادة المستقرة بعد 48 ساعة دون نزاعات مفتوحة.
* **التحصين الأمني الإلزامي لـ RPCs (`0008`):**
  * إلغاء الصلاحيات العامة (`REVOKE ALL FROM PUBLIC, anon, authenticated`) على دوال الانتقالات، التسوية، الجدولة، والتحقق وحصر تنفيذها بـ `service_role`.
* **فرض مصدر الكتالوج وسلامة أسطول الوكالات (`0009`):**
  * **ربط الكتالوج:** ربط `agency_cars.catalog_id` إجبارياً بـ `car_catalog(id)` مع `ON DELETE RESTRICT`، وإنشاء الفهرس `idx_agency_cars_catalog`.
  * **القيود الهيكلية:** قيود فحص صريحة:
    - `agency_cars_catalog_id_not_null`: منع أي سجل سيارة بدون موديل كتالوج.
    - `agency_cars_seats_range_check`: عدد المقاعد بين 2 و9.
    - `agency_cars_model_year_range_check`: سنة الصنع بين 2015 و2100.
    - `agency_cars_daily_price_valid_check`: السعر اليومي > 0 وأقل أو يساوي 100,000 درهم وليس NaN.
  * **زناد النزاهة المركزي:** دالة زناد `enforce_agency_car_catalog_integrity()` مفعلة بـ `BEFORE INSERT OR UPDATE ON public.agency_cars` لمنع تزييف الماركة أو الموديل وتطبيع التسميات الرسمية من الكتالوج.
  * **حماية الكتالوج من الحذف الهدام:** حظر `admin_delete_catalog_car` حذف أي موديل له سيارات تابعة لدى الوكالات الشريكة.
  * **تشديد RPCs الإضافة والتعديل:** دالتا `agency_add_catalog_car` و`agency_update_car` تفرضان فحص الهوية والتحقق الخادمي الصارم من الأسعار والضمانة وسنة الصنع والوقود وناقل الحركة والمقاعد مع تجاهل أي محاولات تزييف للماركة أو الموديل.

---

## 4. سياسات RLS والتخزين (`0003_rls_and_storage_hardening.sql`)

* **تفعيل RLS على الـ 15 جدولاً** عبر **29 سياسة**.
* **سحب صلاحيات القراءة الحساسة (`REVOKE SELECT`):**
  * حجب `pin_hash, bank_name, bank_account_holder, bank_rib` من `agencies` عن `anon, authenticated`.
  * حجب `phone, whatsapp_phone, commercial_register` من `agencies` عن `anon`.
  * حجب `pin_hash` من `platform_admins` عن `anon, authenticated`.
  * حجب `customer_refund_rib` من `bookings` و`recipient_rib` من `payouts` عن `anon, authenticated`.
* **حاويات التخزين (Storage Buckets):**
  * `payment-receipts`: **خاصة (`public = false`)**، لا يُرفع إليها إلا عبر Signed Upload URL صادر من `/api/bookings/receipt-upload`، ولا تُقرأ إلا عبر Signed URL مؤقت من `/api/admin/receipt-url`.
  * `car-photos`: قراءة عامة، والكتابة والحذف مقصورة على الإدارة والخادم.
