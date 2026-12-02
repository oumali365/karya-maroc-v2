# المرجع 12: دليل تشغيل الإدارة والوكالات (`Admin & Agency Playbook`)

| الحقل | القيمة |
| :--- | :--- |
| **اسم الوثيقة** | دليل تشغيل الإدارة والوكالات |
| **رقم المرجع** | 12 (`docs/karya-technical-references/12_ADMIN_AND_AGENCY_PLAYBOOK.md`) |
| **الحالة** | `حالة مزدوجة: تدقيق التنفيذ الفعلي في الشيفرة المصدرية + إطار Blueprint مستهدف` |
| **الجمهور** | فريق التشغيل والإدارة، فريق الدعم، مسؤولو النظام، المطورون، ومشغلو الوكالات الشريكة |
| **الغرض** | توثيق آليات التشغيل الفعلية للوحة الإدارة وبوابة الوكالات، ودورة الحجوزات والمدفوعات، ومراجعة الوصولات، والشكاوى والنزاعات، والاستردادات والتسويات، والعمليات اليدوية المطلوبة، وحدود الصلاحيات، والمقارنة الدقيقة بين الوظائف المنفذة والناقصة وفق الكود الفعلي. |
| **النطاق** | الواجهة الأمامية (`src/components/*`, `src/lib/*`)، واجهات الخادم (`api/*`, `src/server/*`, `server.ts`)، وهجرة قاعدة البيانات SQL (`supabase/migrations/0001..0008`, `supabase/seed.sql`). |
| **تنبيه مرجعي هام** | **التقرير الهندسي رقم 17 غير متوفر في المستودع** (`docs/karya-technical-references/` ينتهي عند المرجع 16)، وبالتالي لم تتم مطابقته فعلياً وعولج كـ `UNVERIFIED / غير متوفر`. |

> **منهجية التصنيف الإلزامية في هذه الوثيقة:**
> - `IMPLEMENTED`: ميزة أو مسار منفذ بالكامل وله دليل صريح في الواجهة + الخادم/RPC + قاعدة البيانات.
> - `PARTIAL`: ميزة موجودة جزئياً (مثلاً منفذة في SQL والخادم لكن واجهتها الأمامية مفقودة، أو منفذة بحدود تقنية/أمنية واضحة).
> - `MISSING`: وظيفة مطلوبة تشغيلياً أو موثقة نظرياً لكن لا يوجد لها أي تنفيذ فعلي في الكود أو قاعدة البيانات.
> - `PLANNED`: إجراءات تشغيل قياسية (SOPs) أو ميزات مستهدفة في الرؤية التصميمية (`Blueprint`) غير منفذة برمجياً بعد.
> - `UNVERIFIED`: معلومات أو إعدادات أو سجلات تشغيلية حية أو وثائق خارج المستودع (مثل التقرير الهندسي رقم 17 أو حالة بيئة الإنتاج الحية).

---

## 12.1 تشغيل لوحة الإدارة (`Admin Console`)

### 12.1.1 آلية الدخول والمصادقة الإدارية (`IMPLEMENTED` — مع ملاحظات أمنية `PARTIAL`)
- **مسار الوصول (`src/components/Footer.tsx`, `src/components/AdminPinModal.tsx`):**
  - تدخل الإدارة عبر المسار `/admin-portal` أو زر القفل المخفي في تذييل الصفحة الرئيسية (`onOpenAdminEntry`) أو النقر على شريط حقوق الملكية (`onCopyrightClick`).
  - يدعم مكون `AdminPinModal.tsx` وضعين للمصادقة:
    1. **الدخول بالرمز السري (`PIN Mode`):** يرسل `POST /api/admin/verify-pin` عبر `verifyAdminPin(pin)` (`src/lib/adminAuth.ts`).
    2. **الدخول بحساب مسؤول Supabase (`Supabase Auth Mode`):** تسجيل الدخول بالبريد الإلكتروني وكلمة المرور عبر `supabase.auth.signInWithPassword` ثم التحقق عبر `verifyAdminAccess()`.
- **التحقق في الخادم وإصدار الجلسة (`src/server/adminHandlers.ts`, `src/server/security.ts`):**
  - في وضع `PIN`: يتحقق `handleAdminVerifyPin` أولاً من متغير البيئة `ADMIN_PIN` باستخدام مقارنة آمنة زمنياً فوق تجزئة SHA-256 (`safeSecretCompare`). إذا كان `ADMIN_PIN` غير مضبوط، يلجأ الخادم إلى دالة قاعدة البيانات `verify_admin_pin` (`service_role` أو `anonKey`) التي تفحص `platform_admins.pin_hash` عبر `extensions.crypt`.
  - تُنشأ جلسة موقعة بتوقيع `HMAC-SHA256` (`createSignedToken('admin', ADMIN_SESSION_TTL_MS)`) لمدة **8 ساعات** (`ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000`) وتُرسل في كعكة `HttpOnly` باسم `karya_admin_session` (بخصائص `Secure; SameSite=None; Partitioned` في HTTPS/الإنتاج/Vercel، و`SameSite=Lax` محلياً)، كما تُعاد قيمة `token` في جسم الاستجابة JSON.
  - في وضع `Supabase JWT`: يفحص `resolveAdminContext` الترويسة `Authorization: Bearer <jwt>` عبر `supabase.auth.getUser(bearerToken)` ثم يتحقق من مطابقة `user_id` و`email` داخل جدول `platform_admins`.
  - **حماية CSRF ومعدل المحاولات (`IMPLEMENTED` جزئياً `PARTIAL`):**
    - يتحقق الخادم من المصدر عبر `verifyCsrfProtection(req)` (`X-Requested-With: XMLHttpRequest` أو تطابق `Origin` مع `Host` / `X-Forwarded-Host`).
    - يطبق `checkRateLimit(\`admin-pin:${clientIp}\`, 6, 15 * 60 * 1000)` حداً أقصى **6 محاولات خلال 15 دقيقة** مع حظر تصاعدي (Exponential cooldown حتى 30 دقيقة).
    - **ملاحظة تشغيلية/أمنية (`PARTIAL`):** مخزن `rateLimitStore` في `src/server/security.ts` هو `Map` في الذاكرة المحلية، كما أن `SESSION_SECRET` يتولد عشوائياً (`crypto.randomBytes(32)`) عند غياب `ADMIN_SESSION_SECRET`؛ مما يعني أن غياب `ADMIN_SESSION_SECRET` في بيئة Serverless متعددة النسخ (مثل Vercel) يبطل الجلسات بين الطلبات وأن حدود المحاولات غير موزعة بين النسخ.

### 12.1.2 تحميل البيانات، التبويبات السبعة، والمزامنة الحية (`IMPLEMENTED`)
- **نقطة تحميل اللوحة:** `GET /api/admin/dashboard` -> `handleAdminDashboard` (`src/server/adminHandlers.ts`) يستدعي بالتوازي:
  - `admin_get_dashboard_data(p_admin_pin)` (`0005`): يرجع `bookings`, `payouts`, `agencies`, `catalog`, `available_cars`, `platform_settings`, `complaints` (آخر 200), و`audit_logs` (آخر 200).
  - `get_operational_metrics()` (`0006`): يرجع `pending_receipts_over_15m`, `pending_actions_over_30m`, `stale_drafts_to_expire`, `open_complaints`, و`pending_payouts`.
- **أشرطة المؤشرات ولوحة المهام العاجلة (`src/components/AdminConsole.tsx`):**
  1. **بطاقات KPI الثلاث:**
     - عائدات المنصة المؤكدة (`10%`) وإجمالي مستحقات الوكالات عند التسليم (`90%`) للحجوزات في الحالات المؤكدة فما فوق (`payment_verified` إلى `completed`).
     - إجمالي المهام التي تحتاج تدخلاً فورياً (`urgentActionsTotal = pendingReceipts + unavailableBookings + pendingPayouts + pendingAgencies + openComplaints`).
     - عدد سيارات الكتالوج (`catalog.length / 50`) وعدد الوكالات الموثقة من الإجمالي.
  2. **شريط المهام العاجلة (`Urgent Action Queue Bar`):** أزرار تصفية سريعة للوصولات المعلقة، الحجوزات التي اعتذرت عنها الوكالة (`unavailable`)، الاسترجاعات المعلقة، الوكالات بانتظار التوثيق، ومؤشر تأخر مراجعة الوصولات لأكثر من 15 دقيقة (`pending_receipts_over_15m`).
- **التبويبات السبعة (`tab` في `AdminConsole.tsx`):**
  1. `receipts` (**الوصولات والحجوزات**): تصفية (`all`, `pending`, `unavailable`, `disputes`, `verified`) وبحث نصي.
  2. `payouts` (**الاسترجاع**): تصفية (`all`, `pending`, `sent`) ومتابعة طلبات إرجاع العربون.
  3. `agencies` (**الوكالات**): تصفية (`all`, `pending`, `verified`, `suspended`) وبحث وإدارة التوثيق والامتيازات والـ PIN.
  4. `complaints` (**التبليغات**): معالجة شكاوى العملاء وإصدار التنبيه/التقييد/التعليق/الإغلاق.
  5. `catalog` (**الكتالوج**): إضافة/تعديل/حذف موديلات الكتالوج المركزي (`MAX_CATALOG_CARS = 50`) مع ضغط الصور ورفعها إلى bucket `car-photos`.
  6. `settings` (**السياسات والإعدادات**): تعديل جدول `platform_settings` (الحد الأقصى للضمانة `<= 3000` درهم، أقدمية الرخصة، الفلاتر السريعة، نسبة العمولة الافتراضية، أوزان الترتيب).
  7. `audit` (**سجل العمليات**): استعراض آخر 200 سجل من `audit_logs`.
- **المزامنة التلقائية (`IMPLEMENTED`):** تستخدم اللوحة خطاف `useKaryaRealtimeSync` (`src/lib/useKaryaRealtimeSync.ts`) الذي يشترك في قناة `karya:booking-events` (حدث Broadcast `booking_updated`) مع استدعاء تحديث صامت عند تركيز النافذة واستطلاع دوري كل **25 ثانية**.
- **تنفيذ العمليات الإدارية:** جميع أزرار اللوحة ترسل `POST /api/admin/action` إلى `handleAdminAction` (`src/server/adminHandlers.ts`)، باستثناء معاينة الوصل عبر `GET /api/admin/receipt-url`.

---

## 12.2 إدارة الوكالات وتوثيقها (`Agency Management & Verification`)

### 12.2.1 تسجيل الوكالة وبياناتها الفعلية (`IMPLEMENTED` / `PARTIAL` مقارنة بالـ Blueprint)
- **التسجيل الفعلي (`AgencyPortal.tsx` -> `POST /api/agency/auth` -> `register_agency_by_phone` في `0005`):**
  - الحقول المطلوبة في التسجيل الفعلي هي فقط: اسم الوكالة (`name`)، رقم الهاتف (`phone`)، المدينة (`city`)، الرمز السري (`pin` لا يقل عن 4 رموز)، إحداثيات GPS اختيارية (`lat`/`lng`)، والموافقة الإلزامية على الشروط (`terms_accepted_at`).
  - يُنشأ الحساب بحالة ابتدائية `verification_status = 'pending'`، ومستوى تقييد `restriction_level = 'none'`، ومؤشر ثقة ابتدائي `trust_score = 70.00`.
  - يفرض الفهرس `idx_agencies_phone_normalized` فرادة رقم الهاتف بعد إزالة غير الأرقام، ويُخزن الرمز السري مشفراً عبر `crypt(..., gen_salt('bf'))`.
  - تصدر الـ RPC رمز جلسة عشوائياً يُخزن تجزئة SHA-256 الخاصة به في `agency_sessions` لمدة **7 أيام** (`168` ساعة) ويُغلف في كعكة `HttpOnly` موقعة باسم `karya_agency_session`.
- **حقول قاعدة البيانات المهجورة/غير المستخدمة في الواجهة (`MISSING` في UI):**
  - يتضمن جدول `agencies` (`0001`) أعمدة `bank_name`, `bank_account_holder`, `bank_rib`, `commercial_register`, `whatsapp_phone`, `address`، وهذه الأعمدة محجوبة عن الاستعلام المباشر بواسطة `REVOKE SELECT` (`0003`/`0008`).
  - عملياً، تملأ `register_agency_by_phone` عمودي `bank_name` و`bank_rib` بنص فارغ `''`، **ولا توفر واجهة `AgencyPortal.tsx` أي حقول لإدخال الحساب البنكي أو رفع السجل التجاري أو البريد الإلكتروني**.

### 12.2.2 عمليات الإدارة على الوكالات (`IMPLEMENTED` مقابل `PARTIAL` و`MISSING`)
| الوظيفة | الحالة | التفاصيل والأدلة في الشيفرة |
| :--- | :--- | :--- |
| **استعراض والبحث وتصفية الوكالات** | `IMPLEMENTED` | تبويب `agencies` في `AdminConsole.tsx` يعرض `trust_score`, `warning_count`, `strike_count`, `completed_bookings_count`, `cancelled_by_agency_count`, وعدد السيارات المتاحة. |
| **توثيق وكالة / تعليقها / إعادة تفعيلها** | `IMPLEMENTED` | إجراء `verify_agency` -> `admin_verify_agency` (`0005`) يبدل `verification_status` بين `'pending'`, `'verified'`, و`'suspended'`، ويحدث `restriction_level` تلقائياً ويعيد حساب `trust_score` مع التسجيل في `audit_logs`. |
| **منح/سحب شارة الثقة ورفع الأولوية** | `IMPLEMENTED` | في `AdminConsole.tsx` يوجد زر تبديل يستدعي `manage_agency_perks` بضبط `is_trusted_badge` و`boost_priority` (قيمة ثابتة `10` أو `0`). |
| **رفع التقييد وتصفير التحذيرات** | `IMPLEMENTED` | زر `رفع التقييد` يستدعي `manage_agency_perks` مع `restriction_level = 'none'` و`reset_warnings = true` (يصفر `warning_count` و`strike_count`). |
| **تخصيص نسبة العمولة `commission_override` وأولوية رقمية مخصصة لـ `boost_priority`** | `PARTIAL` | مدعومان في SQL (`admin_manage_agency_perks`) وفي `adminHandlers.ts` وفي نوع Payload في `AdminConsole.tsx` (الأسطر 334–368) وفي حساب السعر في `create_booking` (`0004`)، **لكن لا يوجد أي حقل إدخال لهما في واجهة `AdminConsole.tsx`**. |
| **إعادة تعيين الرمز السري للوكالة (`Reset PIN`)** | `IMPLEMENTED` | إجراء `reset_agency_pin` -> `admin_reset_agency_pin` (`0005`) يتيح للمدير إدخال PIN مؤقت (`>= 4`)، يبطل جميع `agency_sessions` النشطة للوكالة، ويطلب من المدير إبلاغ الوكالة يدوياً (`resetFeedback`). |
| **رفع ومراجعة الوثائق القانونية (KYC / السجل التجاري / الهوية)** | `MISSING` | لا يوجد bucket تخزين لوثائق الوكالات ولا واجهة رفع في `AgencyPortal.tsx` ولا شاشة فحص وثائق في `AdminConsole.tsx`. |
| **رفض تسجيل وكالة مع تدوين سبب رسمي وطلب استكمال** | `MISSING` | الخيارات المتاحة في `admin_verify_agency` هي `pending` / `verified` / `suspended` فقط، دون حالة `rejected` أو عمود سبب الرفض. |
| **إدخال والتحقق من RIB الحساب البنكي للوكالة** | `MISSING` | لا توجد واجهة للوكالة لإدخال `bank_rib` ولا مسار إداري لمراجعته أو اعتماده. |
| **إشعار الوكالة آلياً عند الاعتماد أو استعادة PIN** | `MISSING` | يتم التواصل يدوياً خارج النظام (هاتفياً أو عبر رابط واتساب). |

### 12.2.3 محرك نقاط الثقة التلقائي (`IMPLEMENTED`)
- تحسب دالة `recalculate_agency_trust_score` (`0002`) رصيد ثقة الوكالة آلياً بناءً على الحجوزات المكتملة، الإلغاءات، الضربات (`strike_count`)، التحذيرات (`warning_count`)، ومتوسط التقييمات (`rating_avg`)، ويُستخدم هذا الرصيد مع `is_trusted_badge` و`boost_priority` في ترتيب السيارات داخل `get_nearby_cars` (`0004`).

---

## 12.3 إدارة الحجوزات والمدفوعات (`Bookings & Payments`)

### 12.3.1 آلة حالات الحجز الصارمة والقيود المحاسبية (`IMPLEMENTED`)
- يمر الحجز عبر **14 حالة معتمدة** في جدول `bookings` (`0001`):
  `pending_payment`، `payment_uploaded`، `payment_verified`، `confirmed`، `ready_for_pickup`، `car_delivered`، `rental_in_progress`، `returned`، `completed`، `refund_requested`، `refunded`، `cancelled`، `rejected`، `disputed`.
- **حماية الانتقالات (`0002` و`0007` و`0008`):**
  - يمنع زناد `guard_booking_update()` أي تعديل مباشر على الحالة أو الأعمدة المالية (`total_amount`, `deposit_amount`, `commission_amount`, `agency_payout_amount`, `settled_at`...) ما لم يكن عبر دالة `transition_booking_status` (المقفلة على `service_role` فقط بموجب الهجرة `0008`) أو مستخدماً بصفة `is_admin()`.
  - يمنع قيد الاستبعاد GiST (`bookings_no_overlapping_active_dates`) تداخل التواريخ لنفس السيارة عبر الحالات النشطة (بما فيها `pending_payment` غير منتهي الصلاحية).
  - تحسب زنادات `0002` تاريخ الإرجاع تلقائياً (`return_at = delivery_at + days * 24h`)، وتفرض ضوابط السياسة (`src/lib/bookingPolicy.ts` و`0004`): مدة الكراء `3..90` يوماً، أقدمية الرخصة `>= 2` سنة (قابلة للضبط حتى `10`)، الضمانة المالية محصورة في `[0, 1000, 2000, 3000]` وبسقف لا يتجاوز `3000` درهم مع تعطيل شيك الضمان (`allow_check_guarantee = false`).

### 12.3.2 مسار العميل والوكالة والعمليات الدورية (`IMPLEMENTED` مع فجوات `PARTIAL`)
1. **إنشاء الحجز والرفع الموقّع (`BookingModal.tsx`, `bookingHandlers.ts`, `0004`):**
   - تستدعي الواجهة `create_booking` (بمهلة صلاحية مسودة **ساعتان** `expires_at = NOW() + 2h`، وبحد أقصى **طلبين نشطين** في حالتي `pending_payment`/`payment_uploaded` لكل هاتف أو CIN)، مع توليد `customer_access_token_hash` للمتابعة من أي جهاز بدون تسجيل دخول.
   - تُحسب المبالغ على الخادم بالكامل (`total_amount = daily_price * days`، `commission_amount = 10%`، `agency_payout_amount = 90%`).
   - لرفع الوصل: تطلب الواجهة رابط رفع موقعاً من `POST /api/bookings/receipt-upload` (مقيد بـ 20 طلب / 10 دقائق، 5MB كحد أقصى، JPG/PNG/PDF)، ترفعه إلى Bucket `payment-receipts` الخاص، ثم تستدعي `submit_payment_receipt`.
   - **فجوة `PARTIAL` بين SQL `0007` والواجهة (`BookingModal.tsx`):** أضافت الهجرة `0007` أعمدة `transfer_reference`, `sender_account_name`, `transfer_channel_type` وفهرس منع التكرار `uniq_booking_bank_transfer_ref` وحدّثت دالة `submit_payment_receipt` لتقبلها، **لكن `BookingModal.tsx` لا يزال يرسل المعاملات الخمسة الأساسية فقط ولا يعرض حقول إدخال مرجع التحويل أو اسم المرسل**.
2. **عمليات الوكالة عبر `POST /api/agency/action` (`AgencyPortal.tsx`, `agencyHandlers.ts`, `0005`):**
   - تتوفر 14 عملية فعلية للوكالة: إدارة الأسطول (`add_car`, `update_car`, `delete_car`)، تحديث الملف والإحداثيات (`update_profile`)، تغيير PIN وحذف الحساب (`change_pin`, `delete_account`)، وعمليات الحجز: `respond_precheck` (`available`/`unavailable`)، `confirm_booking`، `reject_booking` (يسجل ضربة على الوكالة ويفتح الاسترداد للعميل تلقائياً)، `ready_for_pickup`، `confirm_car_delivery` (مع لائحة فحص `delivery_checklist`)، `mark_rental_in_progress`، `confirm_car_return` (مع `return_checklist`؛ ينهي إلى `completed` أو `returned`)، و`report_customer_issue`.
3. **التحويل الإداري لحجز متعثر (`Reassignment` — `IMPLEMENTED`):**
   - عند اعتذار الوكالة (`agency_ack_status = 'unavailable'`) أو طلب الاسترداد، تتيح `AdminConsole.tsx` اختيار سيارة بديلة من نفس المدينة أو غيرها عبر `reassign_booking` -> `admin_reassign_booking` (`0005`).
   - تسجل الدالة ضربة على الوكالة الأصلية (إن لم تكن مسجلة سابقاً)، تتحقق من خلو السيارة البديلة من التداخل، وتعيد حالة الحجز إلى `payment_verified` إذا كان في حالة `rejected` أو `refund_requested`، ثم يظهر للمدير زر رابط `wa.me` لإبلاغ الوكالة البديلة يدوياً.
   - **ملاحظة UI دقيقة:** تدعم `admin_reassign_booking` في SQL الحالات `'payment_uploaded', 'payment_verified', 'confirmed', 'rejected', 'refund_requested'`، بينما يظهر زر التحويل في `AdminConsole.tsx` فقط للحالات `'payment_uploaded' | 'payment_verified' | 'refund_requested'`.
4. **الوظائف المجدولة (`Cron` — `IMPLEMENTED` في الكود، `UNVERIFIED` في بيئة التشغيل الحية):**
   - `/api/cron/expire-bookings` (مجدول كل 10 دقائق في `vercel.json`، محمي بـ `CRON_SECRET`) يشغّل بالتسلسل:
     - `expire_stale_pending_bookings`: يلغي المسودات التي تجاوزت ساعتين وينظف `idempotency_keys` و`agency_sessions` المنتهية.
     - `auto_complete_returned_bookings`: يغلق الحجوزات في حالة `returned` التي مر عليها أكثر من **48 ساعة** دون شكوى مفتوحة (`open`/`under_review`) ويثبت تسويتها المالية عبر `settle_booking_internal`.
5. **إدارة الحسابات البنكية للمنصة (`platform_banks` — `PARTIAL`):**
   - أضافت `0007` و`adminHandlers.ts` إجراءي `upsert_platform_bank` و`toggle_platform_bank` لتعديل حسابات المنصة البنكية وقنوات الأداء (`bank` / غيرها)، **لكن لا توجد أي شاشة أو تبويب لإدارة `platform_banks` داخل `AdminConsole.tsx`**.

---

## 12.4 مراجعة الوصولات (`Receipt Review`)

### 12.4.1 المعاينة الآمنة والاعتماد (`IMPLEMENTED`)
- **حفظ الوصولات:** تخزن في Storage Bucket خاص `payment-receipts` (`public = false` بموجب `0003`) بمسارات بصيغة `receipts/{BOOKING_CODE}/{UUID}.{ext}`.
- **المعاينة في لوحة الإدارة:** عند النقر على معاينة الوصل، تطلب اللوحة `GET /api/admin/receipt-url?bookingId=...`. يتحقق الخادم من الجلسة الإدارية، ويفحص أن المسار يبدأ بـ `receipts/` ولا يحتوي على `..`، ثم يصدر رابط تنزيل مؤقت (`Signed URL`) صالحاً لمدة **90 ثانية** فقط لعرض الصورة أو PDF داخل نافذة منبثقة.
- **اعتماد الوصل:** زر الاعتماد يرسل `verify_payment` بمفتاح عدم التكرار `admin-verify:${bookingId}` -> `admin_verify_payment` (`0005`)، فينتقل الحجز من `payment_uploaded` إلى `payment_verified` (مع تسجيل `payment_verified_at` و`booking_status_history` و`audit_logs`).

### 12.4.2 رفض الوصل والفجوات الحالية (`PARTIAL` و`MISSING`)
- **رفض الوصل (`PARTIAL` — منقطع في الواجهة):**
  - وفرت الهجرة `0007` دالة `admin_reject_payment(p_booking_id, p_reason, p_admin_pin)` وربطها `src/server/adminHandlers.ts` بإجراء `reject_payment`. عند التنفيذ، تلزم الدالة إدخال سبب واضح، تمدد `expires_at` بمقدار **24 ساعة**، وتحفظ `payment_rejection_reason`، وتعيد الحجز إلى `pending_payment` لإتاحة رفع وصل جديد من العميل.
  - **الفجوة الفعلية:** مكون `AdminConsole.tsx` **لا يحتوي على أي زر أو نموذج لاستدعاء `reject_payment`**؛ ما يجعله متاحاً عبر الخادم/API فقط وغير قابل للتنفيذ من واجهة المشرفين الحالية.
- **كشف تكرار الوصولات والمطابقة البنكية الآلية (`PARTIAL` / `MISSING`):**
  - فهرس منع تكرار `transfer_reference` لكل بنك موجود في `0007` (`uniq_booking_bank_transfer_ref`) لكنه معطل عملياً لغياب حقل إدخال المرجع في `BookingModal.tsx`.
  - التحقق البصري/الآلي من التلاعب بالصور (OCR / pHash) ومطابقة كشوفات الحساب (`CFONB`) ومراقبة الاطلاع على الوصولات (`audit_logs` عند استدعاء `/api/admin/receipt-url`) جميعها **`MISSING`**.

---

## 12.5 الشكاوى والنزاعات (`Complaints & Disputes`)

يتوزع مسار الشكاوى والنزاعات في الشيفرة الفعلية على مسارين منفصلين تقنياً:

### 12.5.1 مسار تبليغات وشكاوى العملاء (`IMPLEMENTED`)
- **التقديم (`MyBookingsView.tsx` -> `submit_booking_complaint` في `0004`):**
  - يرسل العميل (بعد التحقق برقم الهاتف ورمز الحجز) بلاغاً في جدول `booking_complaints` بأحد الأنواع الخمسة: `off_platform_solicitation`, `deposit_mismatch`, `car_condition`, `hidden_fees`, `other`.
- **المعالجة الإدارية (`AdminConsole.tsx` تبويب `complaints` -> `handle_complaint` -> `admin_handle_complaint` في `0005`):**
  - يستطيع المشرف إغلاق التبليغ بأحد أربعة إجراءات: `dismissed` (إغلاق بدون مخالفة)، `warning` (تنبيه)، `restriction` (تقييد مؤقت)، أو `suspension` (تعليق الحساب).
  - **الردع التلقائي في SQL (`0005`):** كل إجراء عقابي يزيد `warning_count` و`strike_count` للوكالة؛ وعند بلوغ `warning_count >= 2` تتحول الوكالة تلقائياً إلى `restriction_level = 'restricted'` وتفقد شارة الثقة، وعند `warning_count >= 3` تُعلق تلقائياً (`suspended`).

### 12.5.2 مسار نزاعات الاستلام التي تبلغ عنها الوكالة (`PARTIAL` — واجهة الحسم `MISSING`)
- **التبليغ من الوكالة (`AgencyPortal.tsx` -> `report_customer_issue` -> `agency_report_customer_issue`):**
  - للحجوزات في الحالات `payment_verified`, `confirmed`, أو `ready_for_pickup`، يمكن للوكالة تسجيل تبليغ `customer_no_show` (تغيب العميل) أو `invalid_license` (رخصة غير مستوفية للأقدمية).
  - يسجل الحدث في `dispute_flag` ويمنع العميل من طلب الاسترداد الذاتي عبر `request_full_refund`.
- **الظهور في لوحة الإدارة والخلل المعماري بين الواجهة والخادم (`PARTIAL` / `MISSING`):**
  - تظهر هذه الحجوزات في تبويب `receipts` تحت مرشح `نزاعات (disputes)`.
  - **الفجوة 1 (غياب الواجهة):** نفذت `0007` و`adminHandlers.ts` إجراء `resolve_dispute` -> `admin_resolve_dispute` لثلاثة قرارات (`resolved_agency`، `resolved_customer` باسترداد كامل، و`resolved_split` بتقسيم العربون)، **ولكن `AdminConsole.tsx` لا يملك أي أزرار أو نماذج لاستدعاء `resolve_dispute`**.
  - **الفجوة 2 (تعارض انتقال الحالة):** دالة `agency_report_customer_issue` تضبط `dispute_flag` دون نقل `bookings.status` إلى `'disputed'`، بينما تشترط `admin_resolve_dispute` (`0007`) أن يكون `status = 'disputed'`! بالتالي حتى عند استدعاء API `resolve_dispute` لن يعمل للحجوزات المبلغ عنها بالوضع الحالي ما لم يُنقل الحجز إلى `disputed` أولاً (وهو انتقال غير متاح أيضاً في واجهة الإدارة).
- **مسارات مفقودة (`MISSING` / `PLANNED`):** توثيق أضرار المركبات وحوادث السير، إرفاق صور/فيديوهات كأدلة نزاع داخل المنصة، مصفوفة التصعيد L1/L2/L3.

---

## 12.6 الاستردادات والتسويات (`Refunds & Settlements`)

### 12.6.1 أهلية وطلب الاسترداد (`IMPLEMENTED`)
- **مسار العميل (`MyBookingsView.tsx` -> `request_full_refund` في `0004`):**
  - يُسمح للعميل بطلب استرداد كامل التسبيق (`10%` = `commission_amount`) إذا: كان الحجز `rejected`، أو ردت الوكالة بـ `agency_ack_status = 'unavailable'`، أو فعّل المدير السماح الاستثنائي عبر زر `allow_refund` (`refund_allowed_by_admin = true`)، أو تجاوز الوقت `delivery_at` مع بقاء الحجز في `payment_verified`/`confirmed` دون تسليم.
  - يُمنع الاسترداد الذاتي إذا كان `dispute_flag` مسجلاً على الحجز.
  - يدخل العميل وسيلة الاسترداد (`customer_refund_rib` — التي يقبل فيها المرجع 07 و`MyBookingsView` حساباً بنكياً `8..34` رمزاً أو رقم هاتف مغربي `06/07` لخدمات التحويل السريع)، وتُنشئ الدالة سجلاً في جدول `payouts` بنوع `transfer_type = 'customer_refund'` وحالة `pending`، وتنقل الحجز إلى `refund_requested` مع مفتاح عدم التكرار `idempotency_key`.

### 12.6.2 تنفيذ الاسترداد والتسوية المحاسبية (`PARTIAL`)
- **التنفيذ في تبويب `الاسترجاع` (`AdminConsole.tsx` -> `mark_payout_sent`):**
  - يستعرض المشرف طلبات الاسترداد المعلقة، ينسخ `recipient_rib` يدوياً، ينفذ التحويل في البنك/CashPlus خارج النظام، ثم يضغط تأكيد الإرسال (`admin-payout:${payoutId}`).
  - في SQL `0007` (`admin_mark_payout_sent`): يُحدّث سجل `payouts` إلى `sent`، وتُحسب التسوية المحاسبية عبر `settle_booking_internal` (`refunded_amount + retained_commission_amount = commission_amount` محمياً بقيد `bookings_settlement_equation_check`)، وينتقل الحجز إلى `refunded`.
  - **فجوة `PARTIAL`:** تدعم `admin_mark_payout_sent` و`adminHandlers.ts` تمرير `bankTransferReference` لحفظ مرجع التحويل البنكي للاسترجاع، **لكن `handleMarkPayoutSent` في `AdminConsole.tsx` لا يطلب من المشرف إدخال `bankTransferReference` ولا يرسله**.
- **توثيق مستحقات الوكالات (`agency_payout` — ملاحظة معمارية):**
  - يدعم عمود `payouts.transfer_type` القيمة `'agency_payout'` نظرياً، لكن في النموذج التشغيلي الفعلي المنفذ لا تُنشأ أي سجلات `agency_payout` لأن العميل يدفع النسبة المتبقية (`90%`) والضمانة المالية للوكالة مباشرة عند استلام السيارة. وتُثبت عمولة المنصة (`10%`) في السجل المحاسبي عند `completed` (إما فورياً عبر `agency_confirm_car_return` أو بعد 48 ساعة عبر `auto_complete_returned_bookings`).

---

## 12.7 العمليات اليدوية المطلوبة حالياً (`Required Manual Operations`)

بسبب اقتصار التكاملات الخارجية على مسارات يدوية، يتعين على فريق التشغيل تنفيذ العمليات البشرية التالية لضمان استمرار الخدمة:

1. **مطابقة الوصولات البنكية يدوياً:** فحص معاينة الوصل المؤقتة (90 ثانية) ومقارنتها فعلياً بكشف الحساب البنكي أو CashPlus للمنصة قبل الضغط على تأكيد استلام الدفع (`verify_payment`).
2. **صرف مبالغ الاسترداد يدوياً:** إجراء التحويل البنكي أو الإرسال عبر الوكالة النقدية (CashPlus) للعميل باستخدام البيانات المنسوخة من تبويب `الاسترجاع`، ثم تأكيد الإرسال في اللوحة.
3. **إشعار الوكالات بالطلبات والتحويلات عبر واتساب يدوياً:** بعد تأكيد الدفع أو إعادة توجيه الحجز لوكالة بديلة، يضغط المشرف على رابط `wa.me` المجهز في `AdminConsole.tsx` لإرسال تفاصيل الحجز للوكالة يدوياً.
4. **التحقق التليفوني والوثائقي للوكالات الجديدة:** التواصل هاتفياً مع كل وكالة في حالة `pending` لطلب الوثائق القانونية (السجل التجاري، الهوية، وRIB المهني) عبر قناة خارجية قبل منحها حالة `verified` لعدم وجود بوابة رفع KYC.
5. **تسليم الرموز السرية المؤقتة للوكالات:** عند تنفيذ `reset_agency_pin`، يجب على المشرف إرسال الرمز المؤقت للوكالة يدوياً خارج النظام.
6. **معالجة الفجوات غير المغطاة بواجهة الإدارة (مؤقتاً عبر API/SQL الموثق للمطور/المسؤول المخول):**
   - رفض الوصولات المعطوبة (`admin_reject_payment`).
   - إضافة أو إيقاف الحسابات البنكية للمنصة (`admin_upsert_platform_bank`, `admin_toggle_platform_bank`).
   - تخصيص نسبة العمولة لوكالة (`commission_override`) أو أولوية رقمية مخصصة.
   - الحسم الرسمي لحالات النزاع (`disputed` -> `admin_resolve_dispute`) وتوثيق `bank_transfer_reference` على الاستردادات الصادرة.

---

## 12.8 حدود الصلاحيات والمسؤوليات (`Permissions & Responsibility Boundaries`)

### 12.8.1 مصفوفة الصلاحيات الفعلية المنفذة (`IMPLEMENTED` مقابل `MISSING`)
| الفاعل | الصلاحيات الفعلية المنفذة | القيود وحماية البيانات المنفذة | ثغرات/نواقص الحوكمة (`MISSING`) |
| :--- | :--- | :--- | :--- |
| **العميل (`Customer`)** | تصفح العروض المتاحة للوكالات الموثقة، إنشاء مسودة حجز (`<= 2` نشط)، رفع وصل، التتبع بالرمز+الهاتف أو `access_token`، إلغاء مسودة `pending_payment`، طلب استرداد مؤهل، تقييم وشكوى بعد التحقق بالهاتف. | لا يملك وصولاً لبيانات الوكالات البنكية أو `pin_hash` أو طلبات عملاء آخرين؛ محكوم بـ RLS و`RPCs` مقيدة. | لا يوجد حساب مستخدم كامل/تسجيل دخول بالـ OTP؛ التحقق في متابعة الحجز يعتمد على الهاتف+الرمز أو رابط التوكن. |
| **الوكالة (`Agency`)** | مصادقة عبر الهاتف+PIN (أو جلسة `karya_agency_session` لمدة 7 أيام)، إدارة أسطولها، تحديث ملفها وإحداثياتها، تأكيد/رفض الحجوزات، الإبلاغ عن تغيب/رخصة، توثيق التسليم والإرجاع. | **حجب PII صارم:** تُحجب بيانات العميل (`customer_name`, `customer_cin`, `customer_phone`, `customer_license_number`, `pickup_location`, `receipt_url`) قبل `payment_verified` وبعد انتهاء/إغلاق الحجز عبر `agency_get_bookings` و`bookings_agency_read` RLS؛ وحذف/تعديل جدول `agencies` لعمود `verification_status` ممنوع إلا للإدارة؛ الأعمدة الحساسة محجوبة بـ `REVOKE SELECT`. | لا يوجد دعم لتعدد الموظفين/الأدوار داخل نفس الوكالة؛ تغيير PIN يتم حصراً بمعرفة القديم أو تدخل الإدارة. |
| **الإدارة (`Admin`)** | صلاحية مطلقة واحدة عبر `ADMIN_PIN` أو مستخدم مدرج في `platform_admins`: رؤية جميع الحجوزات والوصولات (90s signed URL)، اعتماد الدفع، فتح الاسترداد، تأكيد الصرف، توثيق/تقييد الوكالات، معالجة الشكاوى، تحرير الكتالوج وإعدادات المنصة، قراءة `audit_logs`. | الجلسات محمية بـ `HttpOnly` HMAC cookie + CSRF check + Rate Limit (`6/15m`)؛ دوال الإدارة في SQL محمية بـ `REVOKE FROM anon, public` وفحص `is_admin_or_pin()`. | **غياب تام لتعدد الأدوار (RBAC):** لا يوجد فصل بين الدعم، مدير العمليات، المراجع المالي، ومسؤول النظام؛ لا توجد رقابة مزدوجة (`Dual Control`) على الصرف؛ الدخول عبر `ADMIN_PIN` المشترك يسجل `actor_id = 'admin'` دون تحديد هوية الشخص؛ استدعاء `/api/admin/receipt-url` لا يكتب قيداً في `audit_logs`. |
| **النظام (`System / Cron`)** | تشغيل `transition_booking_status`، `settle_booking_internal`، ووظائف Cron (`expire_stale_pending_bookings`, `auto_complete_returned_bookings`). | محصورة حصرياً في `service_role` بموجب الهجرة `0008` و`CRON_SECRET`. | يعتمد إيقاف تكرار المهام بين Cron Vercel و`pg_cron` (اختياري في `0006`) على الإعداد الخارجي غير الموثق. |

---

## 12.9 الوظائف الموجودة مقابل الوظائف الناقصة وخارطة التفعيل (`PLANNED`)

### 12.9.1 جدول مقارنة الحالة الهندسية الشامل
| المجال التشغيلي | المنفذ فعلياً (`IMPLEMENTED`) | المنفذ جزئياً (`PARTIAL`) | الناقص والمستهدف (`MISSING` / `PLANNED`) |
| :--- | :--- | :--- | :--- |
| **دخول لوحة الإدارة** | دخول PIN + حساب `platform_admins`؛ كعكة HMAC `HttpOnly` لمدة 8 ساعات؛ CSRF + Rate limit `6/15m`. | اعتماد `rateLimitStore` في الذاكرة المحلية، وعشوائية `ADMIN_SESSION_SECRET` إذا لم يُضبط. | تقسيم الأدوار (دعم / عمليات / مالية / نظام)؛ تتبع هوية المشرف الفردي في `audit_logs` عند استخدام PIN؛ 2FA/Passkeys. |
| **توثيق الوكالات** | تسجيل بالهاتف+PIN؛ تفعيل/تعليق/تصفير PIN؛ شارة الثقة؛ مؤشر ثقة آلي `trust_score`. | دعم `commission_override` وأولوية مخصصة في SQL/API دون واجهة إدخال في `AdminConsole`. | رفع ومراجعة وثائق KYC (السجل التجاري والهوية)؛ رفض مع سبب رسمي؛ إدخال واعتماد RIB الوكالة؛ إشعارات تلقائية. |
| **الحجوزات والمدفوعات** | آلة 14 حالة محمية بـ triggers؛ منع التداخل بـ GiST؛ مسودات ساعتين؛ لائحتا تسليم وإرجاع؛ تحويل لوكالة بديلة؛ Cron الإلغاء والإغلاق (48h). | `transfer_reference` و`sender_account_name` وفهرس منع التكرار في SQL غير ظاهرين في واجهة العميل؛ `platform_banks` لها RPCs دون شاشة إدارة. | حجز عالقة (SLA مراقبة تأخر التسليم/الإرجاع وإغلاق إداري موثق)؛ دفع إلكتروني آلي؛ تكامل بنكي. |
| **مراجعة الوصولات** | تخزين في Bucket خاص `payment-receipts`؛ رابط معاينة موقع لـ 90 ثانية؛ تأكيد الاستلام (`verify_payment`). | `reject_payment` مكتمل في SQL/API ومفقود في واجهة الإدارة؛ فهرس `transfer_reference` غير مفعّل من الواجهة. | تدقيق الوصول لرابط الوصل في `audit_logs`؛ قراءة آلية OCR للوصولات؛ كشف الصور المكررة (pHash)؛ مطابقة كشف الحساب (`CFONB`). |
| **الشكاوى والنزاعات** | تبليغات العملاء (`booking_complaints`) مع إنذار/تقييد/تعليق تلقائي (`>=2`, `>=3`)؛ تبليغ الوكالة عن تغيب/رخصة (`dispute_flag`). | `resolve_dispute` مكتمل في SQL/API دون أزرار UI، ويتطلب حالة `disputed` التي لا تُضبط عند تبليغ الوكالة. | مسار نزاعات الأضرار والحوادث؛ رفع صور ومرفقات للنزاع؛ مصفوفة تصعيد L1/L2/L3 وتوثيق تذاكر الدعم. |
| **الاستردادات والتسويات** | طلب استرداد مؤهل للعميل؛ فتح استثنائي `allow_refund`؛ صرف في تبويب الاسترجاع؛ معادلة الحفظ `retained + refunded = commission`. | غياب حقل إدخال `bankTransferReference` في واجهة الإدارة عند تأكيد صرف الاسترجاع. | رقابة مزدوجة (`Dual Control`) للصرف؛ استردادات جزئية من الواجهة؛ معالجة فروقات المبالغ؛ أتمتة المصالحة المالية. |

### 12.9.2 مساطر التشغيل القياسية المستهدفة (`PLANNED — Blueprint SOPs`)
تبقى الضوابط التالية **مستهدفة ومقترحة للتفعيل (`PLANNED`)** بمجرد اعتمادها الإداري واستكمال واجهاتها وأدوارها:
- **فصل الصلاحيات والرقابة المزدوجة (`Dual Control`):** فصل فريق الدعم (جمع الأدلة وتوجيه القوالب) عن مدير العمليات (اعتماد الوكالات والنزاعات والإغلاق اليدوي للحجوزات العالقة) وعن المراجع المالي (تنفيذ واعتماد الاستردادات والتسويات).
- **اعتماد الوكالات بالتحقق القانوني الكامل:** فحص السجل التجاري والتعريف الضريبي وهوية المسؤول المفوض وRIB المهني مع توثيق قرار الاعتماد أو الرفض المسبب.
- **مسطرة الحجوزات العالقة وحوادث المركبات:** تعريف فترات السماح الرسمية بعد موعد الاستلام/الإرجاع، توثيق محاولات التواصل الموثقة مع الطرفين، فرض موافقة مدير العمليات وسبب إلزامي قبل الإغلاق اليدوي، وفحص محاضر الحوادث ومقارنة صور التسليم بالإرجاع قبل أي خصم من الضمانة.
- **المراجعة المالية وفحص الشبهات:** تعليق أي حجز يشتبه بتعديل وصله أو تكراره لحين مطابقة الكشف البنكي الفعلي، ومعالجة نقص أو زيادة مبالغ التحويل وفق سياسة مالية معتمدة.
- **اتفاقيات مستوى الخدمة (`SLA`) ومؤشرات الأداء:** اعتماد حدود زمنية رقمية ملزمة للاستجابة الأولية للحالات الحرجة/العالية/المتوسطة، وقياس زمن اعتماد الوكالات، وزمن إغلاق النزاعات، ونسبة التدخلات اليدوية.
- **غير متوفر في المستودع (`UNVERIFIED`):** التقرير الهندسي رقم 17؛ سياسات SLA الرقمية المعتمدة فعلياً لدى فريق التشغيل؛ حسابات فريق الإدارة الفعلي في بيئة الإنتاج.
