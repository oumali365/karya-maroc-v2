# الوثيقة الموحدة وخطة الجاهزية الإنتاجية — منصة Karya

> **القاعدة الذهبية للتنفيذ:**
> **اجعل النظام موثوقاً أولاً (Reliable)، ثم ذكياً (Smart)، ثم مستقلاً (Autonomous).**
>
> أي ميزة ذكية أو تلقائية تُبنى فوق قاعدة بيانات غير ذرية أو مسارات احتياطية متساهلة (Permissive Fallbacks) تُضعف المنصة بدلاً من تقويتها. تهدف هذه الخطة إلى نقل مشروع **Karya** إلى جاهزية إنتاجية كاملة على **مشروع Supabase جديد** و**إعادة النشر على Vercel** دون كسر أي مسار قائم أو المساس بثوابت العمل.

---

## 1. ثوابت العمل غير القابلة للتغيير (Business & Security Invariants)

يجب الحفاظ على هذه الثوابت في قاعدة البيانات والواجهة والاختبارات والتوثيق دون أي تعديل:

1. **تقسيم الدفع (10% / 90%):** يدفع العميل **10%** عبر المنصة لتأكيد الحجز، ويدفع **90% المتبقية** مباشرة للوكالة عند استلام السيارة وتوقيع العقد الرسمي.
2. **سقف الضمانة المالية:** الفئات المعتمدة فقط هي `0 / 1000 / 2000 / 3000 DH` بحد أقصى **3000 درهم**، مع منع شيك الضمان كسياسة أساسية (`allow_check_guarantee = false`).
3. **ضوابط الأهلية والمدة:** مدة الكراء بين **3 و90 يوماً** (الحد الأدنى 3 أيام)، وأقدمية رخصة السياقة لا تقل عن **سنتين (24 شهراً)**.
4. **حماية بيانات العميل (PII Masking):** لا تظهر بيانات الاتصال المباشرة للعميل للوكالة إلا في الحالات المؤكدة (`payment_verified` حتى `rental_in_progress`)، وتبقى محجوبة قبل التحقق من الدفع.
5. **عدم المساس بتصميم الواجهات أو الهوية البصرية الحالية:** كل التحسينات تركز على الصلابة الهندسية، صحة التزامن، والأمان.

---

## 2. التشخيص الفعلي المؤكد في المستودع الحالي (Verified Baseline)

بعد مطابقة التقارير الخارجية مع ملفات المشروع الفعلية، تأكد أن **ملف الهجرة `2026112901_p0_booking_integrity_and_realtime.sql` غير موجود** في المستودع (يوجد فقط `supabase/migrations/2026112201_phase3_karya_policies_and_rls.sql` وملف التراجع `.down.sql`)، وأن الثغرات التالية لا تزال قائمة فعلياً في الكود:

### أ. ثغرات الموثوقية ومنع التعارض (P0)
| # | الخلل المؤكد | الموقع الدقيق في الكود | الأثر الفعلي |
|---|---|---|---|
| 1 | **نجاح ظاهري عند غياب أو فشل تسجيل الوصل** | `src/components/BookingModal.tsx` (الأسطر `661–674`) | يتجاهل الخطأ إذا احتوى على `Could not find the function` ويبني كائن نجاح محلي بحالة `payment_uploaded` رغم عدم توثيق الوصل في قاعدة البيانات. |
| 2 | **قبول مسار قديم في إنشاء الحجز** | `src/components/BookingModal.tsx` (الأسطر `585–600`) | يعيد استدعاء `create_booking` بدون رقم/تاريخ رخصة السياقة ومكان التسليم عند خطأ التوقيع، ما يكسر شروط الأهلية. |
| 3 | **غياب قفل السجل وقيد الاستبعاد الزمني** | `supabase/schema.sql` (الأسطر `1193–1230`) | تقرأ `create_booking` سجل `agency_cars` بدون `FOR UPDATE` ولا يوجد قيد `EXCLUDE USING gist`، ما يسمح بحجز مزدوج عند التزامن اللحظي. |
| 4 | **إظهار سيارات محجوزة كمتاحة عند الفشل** | `src/components/CustomerPortal.tsx` (الأسطر `138–158`، `211–285`) | يرجع إلى استدعاء `get_nearby_cars` بدون تواريخ، ثم استعلام مباشر على `agency_cars` يفرض `is_booked: false`، ثم يعرض `STARTER_CARS` الوهمية. |
| 5 | **تجاوزات في لوحة الإدارة** | `src/components/AdminConsole.tsx` (الأسطر `171–220`، `268–273`، `284–286`) | مسارات بديلة تقرأ الجداول مباشرة أو تحدث `payouts` و`agencies` مباشرة متجاوزةً دوال الـ RPC وسجل التدقيق. |

### ب. ثغرات الأمان والخصوصية والتخزين (P0 Security)
| # | الثغرة المؤكدة | الموقع الدقيق في الكود | الأثر الفعلي |
|---|---|---|---|
| 6 | **حفظ PIN المدير بالصيغة النصية في المتصفح** | `src/lib/adminAuth.ts` (الأسطر `16`، `36–52`، `89`، `113`) | يخزن PIN المدير في `sessionStorage` تحت المفتاح `karya_admin_pin_session_v1` رغم تعليقات التوثيق التي تنفي ذلك. |
| 7 | **حفظ PIN الوكالة بالصيغة النصية في المتصفح** | `src/components/AgencyPortal.tsx` (الأسطر `78–108`) | يخزن `{ agencyId, phone, pin }` في `localStorage` تحت المفتاح `karya_agency_phone_session_v1`. |
| 8 | **مجلد وصولات الدفع مفتوح للعموم (`public = true`)** | `supabase/schema.sql` (الأسطر `3478–3508`) + `AdminConsole.tsx` (السطر `502`) | يسمح للزوار (`anon`) بقراءة ورفع الملفات في `payment-receipts` وتستخدم الواجهة `getPublicUrl`. |
| 9 | **إمكانية حذف صور السيارات من أي زائر** | `supabase/schema.sql` (السطر `3493`) | سياسة `car_photos_agency_delete` تمنح `DELETE` على `car-photos` لـ `anon, authenticated` بدون تحقق ملكية. |

### ج. أخطاء برمجية ومعيقة للنشر الجديد (Hidden Bugs & Deployment Gaps)
| # | العطل / الفجوة | الموقع الدقيق | التفاصيل |
|---|---|---|---|
| 10 | **تعطل إرسال شكاوى العملاء** | `src/components/MyBookingsView.tsx` (السطر `715–721`) مقابل `supabase/schema.sql` (السطر `3347`) | الواجهة ترسل `p_reporter_phone` بينما الدالة في SQL تتوقع `p_customer_phone` — يفشل الاستدعاء في PostgREST. |
| 11 | **تعطل مؤشر أسعار السوق للوكالات** | `src/components/AgencyPortal.tsx` (الأسطر `130–139`) | `loadMarketPool()` يرسل `p_user_lat`, `p_user_lng`, `p_pickup_date` ويقرأ `row.id`، بينما SQL يطلب `p_lat`, `p_lng`, `p_pickup_at` ويرجع `car_id`. |
| 12 | **غياب Serverless API على Vercel** | `vercel.json` مقابل `server.ts` | مسارات `/api/admin/*` تعمل فقط عبر Express في `server.ts` ولا يوجد مجلد `/api` في الجذر، بينما `vercel.json` لا يوجه `/api/*` لخادم Node. |
| 13 | **تثبيت بيانات مشروع Supabase القديم في الكود** | `src/lib/supabase.ts` (الأسطر `4–6`) و`server.ts` (الأسطر `128–132`) | تحتويان على رابط ومفتاح المشروع القديم (`fvadhrdyxykromonpnoo.supabase.co`) كـ fallback، ما يهدد بالاتصال بالبيئة القديمة عند نقص أي متغير بيئة. |
| 14 | **انحراف التوثيق والاختبار عن السياسة الحالية** | `KARYA_AGENCY_OUTREACH_PLAN.md` + `src/lib/__tests__/karyaPolicyAndSecurity.test.ts` (السطر `373`) | خطة التواصل ما زالت تذكر "3 سنوات رخصة" و"بدون ضمانة فقط"؛ والاختبار يفرض تطابق نص `schema.sql` حرفياً داخل ملف هجرة واحد. |
| 15 | **غياب التزامن اللحظي وتوحيد الحالات** | كامل الواجهات وSQL | لا توجد أي اشتراكات `.channel()` / `supabase_realtime`، ولا توجد دالة انتقال حالات موحدة (`transition_booking_status`). |

---

## 3. لماذا قد تُضعف الإصلاحات المتسرعة المشروع؟ (مخاطر تقنية يجب تفاديها)

تطبيق التوصيات بدون معالجة التبعات المعمارية يولّد أعطالاً فورية في الإنتاج. يوضح الجدول التالي كل خطر وكيفية حله جذرياً:

1. **خطر فشل قيد `EXCLUDE USING gist` في PostgreSQL:**
   - *الخطأ الشائع:* كتابة `tstzrange(delivery_at, delivery_at + (days * INTERVAL '1 day'), '[)')` مباشرة داخل القيد.
   - *لماذا يفشل؟* حساب المدة على `TIMESTAMPTZ` يُصنّف في PostgreSQL كـ `STABLE` وليس `IMMUTABLE` بسبب المناطق الزمنية، فيرفض المحرك إنشاء الفهرس/القيد.
   - *الحل المحكم:* إضافة عمود `return_at TIMESTAMPTZ NOT NULL` يُحسب تلقائياً عبر Trigger (`BEFORE INSERT OR UPDATE OF delivery_at, days`)، ثم إنشاء قيد `EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&)` للحالات الفعالة، مع قفل `SELECT ... FOR UPDATE` على سجل السيارة في `create_booking`.

2. **خطر تعطّل رفع ومعاينة الوصولات عند قفل `payment-receipts`:**
   - *الخطأ الشائع:* تحويل `payment-receipts` إلى `public = false` وحذف سياسة القراءة دون بديل خادمي.
   - *لماذا ينكسر التطبيق؟* الزبون في الواجهة يعمل بصلاحية `anon` ولن يستطيع الرفع مباشرة إذا مُنع `anon`، والمدير لن يرى الصورة عبر `getPublicUrl`.
   - *الحل المحكم:* إنشاء مسار خادمي `POST /api/bookings/receipt-upload` يستخدم `SUPABASE_SERVICE_ROLE_KEY` بعد التحقق من وجود الحجز ومطابقة رمزه وحالته ليصدر Signed Upload URL محدود المسار والصلاحية؛ وإنشاء مسار `GET /api/admin/receipt-url` المحمي بجلسة المدير لإصدار Signed Download URL صالح لـ 60–120 ثانية فقط.

3. **خطر تعطل بوابة الوكالات ولوحة الإدارة عند حذف PIN من التخزين المحلي:**
   - *الخطأ الشائع:* حذف `karya_agency_phone_session_v1` و`karya_admin_pin_session_v1` قبل استبدال آلية تمرير الهوية في الـ RPCs.
   - *لماذا ينكسر التطبيق؟* جميع دوال `agency_*` (12 دالة) و`admin_*` (11 دالة) تتحقق حالياً من `p_pin` و`p_admin_pin` مع كل استدعاء.
   - *الحل المحكم:*
     - **للوكالات:** إنشاء جدول `agency_sessions` (`token_hash` عبر SHA-256، `agency_id`، `expires_at`، `revoked_at`) بحيث تُرجع `login_agency_by_phone` و`register_agency_by_phone` رمز جلسة (`session_token`) يُخزن بدل الـ PIN، وتُحدّث دوال الوكالات لتقبل `p_session_token` (مع فترة انتقالية منضبطة أو ترحيل نظيف في البيئة الجديدة).
     - **للإدارة:** تحويل تنفيذ عمليات الإدارة إلى مسارات خادمية محمية `/api/admin/*` تتحقق من `karya_admin_session` (HMAC-SHA256 HttpOnly Cookie / Bearer Token) وتستدعي Supabase من الخادم فقط، دون وجود PIN المدير في المتصفح مطلقاً.

4. **خطر فشل Realtime مع RLS:**
   - *الخطأ الشائع:* الاكتفاء بتفعيل `ALTER PUBLICATION supabase_realtime ADD TABLE bookings` وتوقع وصول `postgres_changes` لكل الشاشات.
   - *لماذا يفشل؟* مستخدمو الواجهة (عملاء زوار، وكالات بـ PIN، مدير بـ PIN) يعملون كمستخدم `anon` على عميل Supabase، وRLS تمنع `anon` من `SELECT` على `bookings` و`payouts`، لذا يحجب Supabase إشعارات `postgres_changes` حفاظاً على الخصوصية.
   - *الحل المحكم:* استخدام **Realtime Broadcast بدون بيانات شخصية (Non-PII Signals)** أو إشارات تحديث خفيفة عبر قناة `karya:booking-events` (تحمل فقط `event_type`, `agency_id`, `booking_id`, `status`) تدفع الواجهات لإعادة جلب البيانات المصرّح بها عبر الـ RPC فوراً، مع **Smart Polling كل 20–30 ثانية** وإعادة المزامنة عند `visibilitychange` / `focus`.

5. **خطر فشل النشر على Vercel عند الاعتماد على `server.ts` فقط:**
   - *السبب:* Vercel يشغّل التطبيق الثابت (`dist/`) ولا يشغّل `app.listen` في `server.ts` ما لم تُعرّف الدوال في مجلد `/api/*.ts`.
   - *الحل المحكم:* استخراج منطق الخادم المشترك في `src/server/*` (أو `lib/server/*`) بحيث يستخدمه كل من `server.ts` (للتشغيل المحلي وAI Studio) ودوال `/api/*.ts` (لـ Vercel Serverless Functions) بنفس العقود والأمان.

---

## 4. هيكلة قاعدة البيانات المتسلسلة للبيئة الجديدة (6-Stage Supabase Migrations)

يفضّل عدم الإبقاء على ملف أحادي ضخم (`schema.sql` بـ 3509 أسطر) في مشروع Supabase الجديد، بل تقسيمه إلى **6 هجرات متسلسلة وحتمية (`supabase/migrations/`)** + ملف بيانات أولية منفصل (`supabase/seed.sql`):

| الترتيب | اسم الملف المقترح | المحتوى والمسؤولية الدقيقة |
|---|---|---|
| `0001` | `0001_extensions_and_core_tables.sql` | تفعيل الإضافات (`pgcrypto`, `btree_gist`)، إنشاء الجداول الأساسية (`platform_settings`, `platform_admins`, `platform_banks`, `car_catalog`, `agencies`, `agency_sessions`, `agency_cars`, `bookings` مع عمود `return_at`, `payouts`, `agency_reviews`, `booking_complaints`, `audit_logs`) والفهارس، وتطبيق قيد `EXCLUDE USING gist` على `tstzrange(delivery_at, return_at, '[)')` للحالات الفعالة. |
| `0002` | `0002_triggers_and_lifecycle_engine.sql` | الدوال التلقائية (`set_updated_at`, حساب `return_at` عند الإدخال/التحديث، حماية تجميد `deposit_policy_snapshot`، تصفير `pin_hash` عند التغيير، تقييد تعديل `bookings` من خارج السياق الداخلي)، بالإضافة إلى **محرك دورة حياة الحجز الموحد** `public.transition_booking_status(...)` الذي يتحقق من مصفوفة الانتقالات المسموحة ويسجل في `audit_logs`. |
| `0003` | `0003_rls_and_storage_hardening.sql` | تفعيل RLS على كل الجداول، أوامر `REVOKE SELECT` على الأعمدة الحساسة (`pin_hash`, `bank_*`, `phone` لـ `anon`)، إنشاء الـ Buckets (`car-photos` عام للقراءة ومقيّد الرفع/الحذف؛ `payment-receipts` خاص `public = false` بلا وصول مباشر لـ `anon`). |
| `0004` | `0004_public_and_customer_rpcs.sql` | دوال الزبون والبحث الآمنة: `get_platform_settings`, `get_nearby_cars` (ترجع توفر حقيقي محسوب ضد الحجوزات النشطة)، `create_booking` (مع `FOR UPDATE` على `agency_cars` وتوليد `access_token_hash` للاسترجاع عبر الأجهزة)، `submit_payment_receipt`, `cancel_pending_booking`, `get_customer_booking_by_phone`, `get_customer_bookings_by_token`, `request_full_refund`, `submit_booking_review`, و`submit_booking_complaint` (مع توحيد المعامل `p_customer_phone`). |
| `0005` | `0005_agency_session_and_admin_rpcs.sql` | دوال الوكالة المعتمدة على `agency_sessions` (`register_agency_by_phone`, `login_agency_by_phone`, `logout_agency_session`, وجميع دوال `agency_*` المحمية بـ `p_session_token`)، ودوال الإدارة (`verify_admin_pin`, `admin_*`) المحصورة للاستدعاء عبر الخادم (`service_role`) أو مسؤول مصادق (`platform_admins`). |
| `0006` | `0006_realtime_and_cron_jobs.sql` | إرسال إشعارات Realtime Broadcast غير الحساسة عند تغير حالة الحجز/الدفعة، وجدولة تنظيف الحجوزات المنتهية (`expire_stale_pending_bookings`) كل 5–10 دقائق عبر `pg_cron` (مع نقطة `/api/cron/expire-bookings` كبديل متوافق مع Vercel Cron). |
| `seed` | `supabase/seed.sql` | بيانات الكتالوج (`car_catalog`) والبنوك النشطة (`platform_banks`) وإعدادات المنصة الافتراضية (`min_license_years = 2`, `deposit_options = [0,1000,2000,3000]`) عبر `ON CONFLICT DO NOTHING` ليبقى منفصلاً عن البنية (Schema). |

> **ملاحظة التوافق مع الاختبارات:** يجب تحديث الاختبار في `src/lib/__tests__/karyaPolicyAndSecurity.test.ts` (السطر `373`) ليتحقق من تسلسل ملفات الهجرة (`0001`–`0006`) ووجود القواعد الأمنية وقفل `FOR UPDATE` و`EXCLUDE USING gist` و`payment-receipts` الخاص، بدلاً من فرض تطابق نصي مع `schema.sql` الموحّد القديم.

---

## 5. خارطة التنفيذ المرحلية (4 مراحل مترابطة)

### المرحلة 0: تهيئة البنية النظيفة للبيئة الجديدة (Infrastructure & Env Parity)
**الهدف:** فصل البيئة الجديدة تماماً عن المشروع القديم وضمان عمل مسارات الخادم على Vercel ومحلياً.
1. إزالة الروابط والمفاتيح المثبتة للمشروع القديم من `src/lib/supabase.ts` (الأسطر `4–6`) و`server.ts` (الأسطر `128–132`) بحيث يفشل التطبيق بوضوح (Fail-Fast) عند غياب `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` في البناء، أو غياب `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` في الخادم.
2. تحديث `.env.example` ليضم جميع المتغيرات المطلوبة بوضوح:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPPORT_WHATSAPP`
   - `ADMIN_PIN`, `ADMIN_SESSION_SECRET`, `CRON_SECRET`
3. إنشاء طبقة API متوافقة مع Vercel Serverless Functions في `/api/`:
   - `/api/health.ts`
   - `/api/admin/verify-pin.ts`, `/api/admin/session.ts`, `/api/admin/logout.ts`
   - `/api/admin/action.ts` (أو مسارات منفصلة لجلب لوحة الإدارة وتنفيذ `admin_*` من الخادم)
   - `/api/admin/receipt-url.ts` (لإصدار Signed URL لوصل الدفع)
   - `/api/bookings/receipt-upload.ts` (لإصدار Signed Upload URL للعميل)
   - `/api/agency/car-photo.ts` (أو تفويض رفع/حذف صور الأسطول عبر جلسة الوكالة الموثقة)
   - `/api/cron/expire-bookings.ts` (للتنظيف الدوري المحمي بـ `CRON_SECRET`)
4. تحديث `server.ts` لاستخدام نفس وحدات المعالجة المشتركة بحيث تتطابق بيئة التطوير وبيئة Vercel الإنتاجية 100%.

---

### المرحلة 1 (P0): الموثوقية والأمان أولاً (Make It Reliable First)
**الهدف:** إغلاق جميع ثغرات التلاعب المالي، الحجز المزدوج، تسريب الوصولات، وكشف رموز PIN.

1. **ذرية إنشاء الحجز ورفع الوصل:**
   - في `0004` (`create_booking`): تنفيذ `SELECT ... FROM agency_cars ... FOR UPDATE` قبل فحص التواريخ، والاعتماد على قيد `EXCLUDE USING gist` في `0001` لمنع أي تداخل زمني حتى تحت الضغط المتزامن.
   - في `src/components/BookingModal.tsx`:
     - حذف المسار الاحتياطي القديم (الأسطر `585–600`) الذي يتجاوز بيانات الرخصة ومكان التسليم.
     - تغيير خطوة رفع الوصل إلى طلب Signed Upload URL من `/api/bookings/receipt-upload`، ثم رفع الملف، ثم استدعاء `submit_payment_receipt`.
     - حذف تجاهل الخطأ في السطر `661` (`!submitErr.message.includes('Could not find the function')`)؛ **يُمنع إظهار شاشة النجاح أو تحويل الحالة إلى `payment_uploaded` إلا بعد نجاح الـ RPC وعودة تأكيد من قاعدة البيانات**.
2. **توفر السيارات بأسلوب Fail-Closed:**
   - في `src/components/CustomerPortal.tsx`:
     - حذف محاولة `get_nearby_cars` الخالية من التواريخ (الأسطر `147–158`).
     - حذف الاستعلام المباشر على `agency_cars` (الأسطر `211–271`) الذي يضبط `is_booked: false`.
     - حصر عرض `STARTER_CARS` فقط في حالة عدم ربط بيئة التطوير بقاعدة بيانات (أو تعطيله كلياً في الإنتاج)، مع إظهار رسالة واضحة وزر "إعادة التحقق من التوفر" إذا تعذر الاتصال بـ `get_nearby_cars`.
3. **إغلاق مسارات التحايل والتخزين الحساس:**
   - تحويل `payment-receipts` إلى Bucket خاص (`public = false`) ومنع `anon` من أي `SELECT` أو `INSERT` مباشر عليه؛ وتحديث `AdminConsole.tsx` (السطر `502`) لطلب الرابط المؤقت من `/api/admin/receipt-url`.
   - تشديد سياسات `car-photos` لمنع حذف الصور من `anon` بشكل عشوائي (نقل عمليات رفع/حذف صور الوكالات عبر مسار محمي بـ `session_token` للوكالة).
   - حذف استعلامات الجداول المباشرة ومسارات التحديث البديلة من `AdminConsole.tsx` (الأسطر `171–220`، `268–273`، `284–286`).
4. **إزالة جميع رموز الـ PIN من المتصفح:**
   - في `src/lib/adminAuth.ts` و`AdminConsole.tsx`: حذف `ADMIN_PIN_STORAGE_KEY` و`inMemoryAdminPin` بالكامل، وتنفيذ كل عمليات الإدارة عبر `/api/admin/*` المحمي بـ HMAC Session.
   - في `src/components/AgencyPortal.tsx`: استبدال `pin` داخل `StoredAgencySession` بـ `sessionToken` (`expiresAt`) صادر من `agency_sessions` في SQL، وتمرير `p_session_token` لدوال الوكالات.
5. **إصلاح الأعطال الصامتة الحالية:**
   - في `src/components/MyBookingsView.tsx` (السطر `718`): تصحيح `p_reporter_phone` إلى `p_customer_phone`.
   - في `src/components/AgencyPortal.tsx` (الأسطر `130–139`): تصحيح معاملات `loadMarketPool()` إلى `p_lat`, `p_lng`, `p_pickup_at` وقراءة `row.car_id`.

---

### المرحلة 2 (P1 / P2): التزامن والذكاء والاستمرارية (Make It Smart Second)
**الهدف:** توحيد دورة حياة الحجز، ضمان استمرارية العميل عبر الأجهزة، ومزامنة التحديثات لحظياً دون إرباك الأداء أو كسر RLS.

1. **محرك دورة حياة الحجز الموحد (Booking Lifecycle Engine):**
   - حصر جميع تغييرات حالة الحجز في دالة SQL مركزية `public.transition_booking_status(p_booking_id, p_target_status, p_actor_role, p_actor_id, p_reason)` تفرض مصفوفة الانتقالات القانونية:
     - `pending_payment` → `payment_uploaded` | `cancelled`
     - `payment_uploaded` → `payment_verified` | `cancelled` | `refund_requested`
     - `payment_verified` → `confirmed` | `rejected_by_agency` | `reassigned` | `refund_requested`
     - `confirmed` → `ready_for_pickup` | `rejected_by_agency` | `cancelled`
     - `ready_for_pickup` → `car_delivered` | `cancelled`
     - `car_delivered` → `rental_in_progress`
     - `rental_in_progress` → `completed`
     - `rejected_by_agency` → `reassigned` | `refund_requested` | `refunded`
   - عزل الحالات الطرفية (`cancelled`, `completed`, `refunded`) بحيث تتحرر فيها فترات الحجز تلقائياً للسيارة.
2. **التزامن الفوري الموثوق (Realtime + Smart Polling):**
   - إنشاء Hook مشترك `src/lib/useKaryaRealtimeSync.ts`:
     - يشترك في قناة Broadcast غير حاملة لبيانات شخصية (`karya:booking-events`) المفلترة على `agency_id` أو `booking_id` أو لوحة الإدارة.
     - ينفذ إعادة جلب ذكية عبر الـ RPC عند وصول الإشارة، وعند عودة تبويب المتصفح للتركيز (`focus` / `visibilitychange`)، وبدورة احتياطية كل `25 ثانية` فقط أثناء فتح اللوحة.
   - دمجه في `MyBookingsView.tsx`، `AgencyPortal.tsx`، و`AdminConsole.tsx`.
3. **استمرارية حجوزات العميل عبر الأجهزة:**
   - إضافة عمود `customer_access_token` (مخزن كـ Hash أو رمز استعادة موقّع) يتيح إنشاء رابط متابعة مباشر لحجوزات العميل (`?track=<token>`) يفتح في أي جهاز أو متصفح آخر بجانب الاسترجاع اليدوي بـ `(رمز الحجز + رقم الهاتف)`، مع تحديث `karya_recent_bookings_v1` من قاعدة البيانات بدلاً من الاعتماد على الحالة المخزنة محلياً.
4. **التنظيف التلقائي والإنذار الاستباقي:**
   - تفعيل `pg_cron` (أو Vercel Cron على `/api/cron/expire-bookings`) لإلغاء مسودات `pending_payment` التي تجاوزت ساعتين دون رفع وصل، لتحرير السيارة تلقائياً.
   - إبراز عدادات التنبيه للحجوزات المعلقة أكثر من 15–30 دقيقة في لوحة الوكالة والإدارة لتسريع التأكيد.

---

### المرحلة 3 (P3): الاستقلالية والاتساق التشغيلي (Make It Autonomous Third)
**الهدف:** تقليل التدخل اليدوي المتكرر وتوحيد الوثائق والاختبارات مع الواقع التشغيلي.

1. **ترقية تلقائية منظمة لحالات الكراء النشط:**
   - إشعار الوكالة/العميل آلياً عند اقتراب موعد الاستلام أو انتهاء مدة الكراء (`return_at`) دون توثيق الإرجاع، مع أتمتة الانتقال من `car_delivered` إلى `rental_in_progress` وفق قاعدة زمنية منضبطة ومُسجّلة في `audit_logs`.
2. **مسار إعادة التوجيه المساعد عند رفض الوكالة (`reassigned`):**
   - عند رفض وكالة لحجز مؤكد الدفع (`payment_verified`)، يعرض النظام آلياً للإدارة قائمة السيارات البديلة المتاحة في نفس المدينة والفئة السعرية وبنفس سقف الضمانة لتسريع إعادة التخصيص بنقرة واحدة عبر `admin_reassign_booking`.
3. **توحيد الخطاب التسويقي والاختبارات الآلية:**
   - تحديث `KARYA_AGENCY_OUTREACH_PLAN.md` ليتطابق تماماً مع السياسة المعتمدة في الكود: **رخصة السياقة سنتان (24 شهراً)** بدلاً من 3 سنوات، و**خيارات الضمانة المرنة `0 / 1000 / 2000 / 3000 DH`** بدلاً من حصرها في "بدون ضمانة" فقط.
   - توسيع `src/lib/__tests__/karyaPolicyAndSecurity.test.ts` لاختبار انتقالات الحالات الموحدة، تناسق أسماء معاملات الـ RPC مع الواجهة، وإغلاق جميع الثغرات في ملفات الهجرة `0001–0006`.

---

## 6. بوابة القبول الإلزامية قبل الإطلاق الفعلي (Pre-Launch Acceptance Gate)

لا يُعتمد النشر على الإنتاج إلا بعد اجتياز جميع البنود التالية عملياً أمام مشروع Supabase الجديد وبيئة Vercel:

| الاختبار | المعيار المطلوب للنجاح |
|---|---|
| **اختبار التزامن المزدوج (Race Condition)** | إرسال طلبين متزامنين لنفس السيارة في نفس التاريخ: ينجح طلب واحد فقط ويُرفض الثاني برمز خطأ واضح من قفل `FOR UPDATE` / قيد `EXCLUDE USING gist`. |
| **اختبار فشل رفع الوصل أو فشل RPC** | قطع الاتصال أو تعطيل `submit_payment_receipt` أثناء الإرسال: تظهر رسالة خطأ حقيقية للعميل ولا تُعرض شاشة النجاح ولا تتغير الحالة محلياً إلى `payment_uploaded`. |
| **اختبار فشل جلب التوفر (`get_nearby_cars`)** | محاكاة تعطل `get_nearby_cars`: لا تُعرض سيارات محجوزة كـ"متاحة" ولا تُستخدم بيانات `STARTER_CARS` الوهمية في الإنتاج، بل تظهر حالة تعذر التحقق مع زر إعادة المحاولة. |
| **اختبار خصوصية الوصولات والصور** | محاولة فتح رابط مباشر في `payment-receipts` بدون Signed URL تعيد `401/403`؛ ومعاينة المدير تعمل عبر `/api/admin/receipt-url` فقط؛ ومحاولة `anon` حذف ملف من `car-photos` تُرفض. |
| **اختبار خلو المتصفح من الأسرار** | فحص `localStorage` و`sessionStorage` وحزمة `dist/` للتأكد من عدم وجود `ADMIN_PIN`, `SUPABASE_SERVICE_ROLE_KEY`, PIN الوكالة، أو روابط المشروع القديم `fvadhrdyxykromonpnoo`. |
| **اختبار التوافق الوظيفي المصلَح** | نجاح إرسال شكوى عميل من `MyBookingsView.tsx` (`p_customer_phone`)، ونجاح تحميل متوسط أسعار السوق في `AgencyPortal.tsx` (`loadMarketPool`). |
| **اختبار التزامن الحي وتنظيف المسودات** | تحديث حالة الحجز من لوحة الإدارة أو الوكالة ينعكس في شاشة العميل ("حجوزاتي") تلقائياً خلال ثوانٍ دون إعادة تحميل؛ ومسودة `pending_payment` المنتهية تتحرر تلقائياً. |
| **اختبار Vercel Build & API** | نجاح `npm run lint` (`tsc --noEmit`) و`npm run build` و`npm test`، ونجاح مسارات `/api/health` و`/api/admin/*` و`/api/bookings/receipt-upload` على بيئة Vercel المنشورة. |
| **ثوابت العمل** | بقاء تقسيم **10% / 90%**، سقف الضمانة **0 / 1000 / 2000 / 3000 DH**، **3 أيام** كحد أدنى، و**سنتين** أقدمية رخصة السياقة دون أي انحراف. |
