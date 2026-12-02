# المرجع 14: التكاملات الخارجية وواجهات الربط (`Third-Party Integrations`)

| الحقل | القيمة |
| :--- | :--- |
| **اسم الوثيقة** | التكاملات الخارجية وواجهات الربط |
| **رقم المرجع** | 14 (`docs/karya-technical-references/14_THIRD_PARTY_INTEGRATIONS.md`) |
| **الحالة** | `حالة مزدوجة: تدقيق التكاملات الفعلية في المستودع + التصور الهندسي المستهدف (PLANNED Blueprint)` |
| **الجمهور** | المطورون، مهندسو البنية التحتية، مسؤولو الأمن، وفريق التشغيل |
| **الغرض** | توثيق الحالة الفعلية لكل تكامل خارجي أو خدمة طرف ثالث في مشروع Karya استناداً إلى الشيفرة المصدرية وإعدادات النشر وهجرات قاعدة البيانات فقط، مع توضيح الأدلة الفعلية والفجوات والمتطلبات المستقبلية. |
| **النطاق** | Supabase، Vercel، WhatsApp، خدمات الدفع والبنوك، الخرائط والموقع الجغرافي، البريد الإلكتروني، التحليلات والمراقبة، وتكاملات الذكاء الاصطناعي. |
| **تنبيه مرجعي هام** | **التقرير الهندسي رقم 17 غير متوفر داخل المستودع** ولم تُدمج أي متطلبات غير موثقة منه؛ تُعامل حالته ومحتوياته كـ `UNVERIFIED / غير متوفر`. |

> **منهجية التصنيف الإلزامية:**
> - `IMPLEMENTED`: التكامل مبني ومربوط فعلياً في الشيفرة المصدرية وملفات الإعداد/SQL.
> - `PARTIAL`: التكامل موجود جزئياً (مثلاً روابط خارجية أو بنية عميل/SQL أولية دون ربط API خارجي أو واجهة إدارية كاملة).
> - `MISSING`: لا يوجد أي تنفيذ أو مكتبة أو استدعاء API لهذا التكامل في المشروع حالياً.
> - `PLANNED`: تصميم أو متطلب مستقبلي مقترح (`Blueprint`) غير منفذ بعد.
> - `UNVERIFIED`: حالة التشغيل الحية في حسابات الاستضافة الخارجية أو المفاتيح الإنتاجية الفعلية أو الوثائق غير الموجودة بالمستودع.

---

## ملخص الحالة التنفيذية للتكاملات

| التكامل / الخدمة | الحالة في الكود | وضع البيئة الحية | ملخص الدليل الفعلي |
| :--- | :--- | :--- | :--- |
| **1. Supabase (DB, Auth, Storage, Realtime)** | `IMPLEMENTED` | `UNVERIFIED` | `@supabase/supabase-js ^2.119.0`؛ هجرات `0001..0008` + `seed.sql`؛ 2 Buckets؛ قناة بث `karya:booking-events`. |
| **2. Vercel (Hosting, Serverless, Cron)** | `PARTIAL` | `UNVERIFIED` | `vercel.json` (SPA + Cron كل 10د)؛ 14 مساراً في `api/`؛ كعكات `Partitioned` لـ `VERCEL === '1'`؛ حد معدل بالذاكرة المحلية. |
| **3. WhatsApp** | `PARTIAL` (`wa.me` فقط) | `N/A` (يدوي) | روابط عميل `https://wa.me/...` في الواجهة ولوحة الإدارة؛ غياب كامل لـ Meta WhatsApp Cloud API وOTP. |
| **4. خدمات الدفع والبنوك** | `PARTIAL` (تحويل يدوي) | `UNVERIFIED` | جدول `platform_banks` (6 قنوات)؛ رفع وصولات موقّع؛ سجل `payouts`؛ فجوات UI في `0007`؛ لا بوابات دفع أو بنوك آلية. |
| **5. الخرائط والموقع الجغرافي** | `PARTIAL` (GPS + Haversine) | `N/A` | `navigator.geolocation`؛ `MOROCCAN_CITIES`؛ فرز المسافة في `get_nearby_cars`؛ لا خرائط تفاعلية ولا PostGIS ولا متتبعات GPS. |
| **6. البريد الإلكتروني** | `MISSING` | `N/A` | لا توجد مكتبات بريد أو SMTP؛ البريد مستخدم فقط في تسجيل دخول مشرفي `platform_admins` عبر Supabase Auth. |
| **7. التحليلات والمراقبة** | `PARTIAL` (داخلي فقط) | `UNVERIFIED` | `/api/health`؛ `X-Correlation-Id`؛ `audit_logs`؛ `get_operational_metrics`؛ غياب تام لـ Analytics/APM الخارجية وRedis. |
| **8. الذكاء الاصطناعي (AI)** | `MISSING` (تعارض Metadata) | `N/A` | `metadata.json` يعلن `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` بينما لا توجد أي حزمة AI أو `GEMINI_API_KEY` أو استدعاء في الكود. |

---

## 14.1 Supabase

### 14.1.1 الحالة والأدلة الفعلية (`IMPLEMENTED` برمجياً / `UNVERIFIED` تشغيلياً)
- **الحزمة والاتصال في المتصفح (`package.json`, `src/lib/supabase.ts`):**
  - يعتمد التطبيق على `@supabase/supabase-js` (`^2.119.0`).
  - يقرأ عميل المتصفح `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` مع فحص صلاحية يمنع عناوين القوالب (`your-project`, `example.com`, `unconfigured`). عند غيابهما يفشل العميل بأمان (`https://unconfigured.karya.invalid`)، مع توافر بيانات تجريبية محلية فقط في بيئة التطوير (`!import.meta.env.PROD`).
- **الاتصال في الخادم (`src/server/supabaseAdmin.ts`):**
  - يستخدم الخادم متغيرات `SUPABASE_URL` (أو احتياطياً `VITE_SUPABASE_URL`) و`SUPABASE_SERVICE_ROLE_KEY` لإنشاء عميل `Service Role` دون حفظ جلسة (`persistSession: false`) لإدارة الـ RPCs الإدارية وتوقيع روابط التخزين، كما يحتفظ بمرجع `SUPABASE_ANON_KEY` كخيار بديل لـ `verify_admin_pin`.
- **قاعدة البيانات والأمان (`supabase/migrations/0001..0008`, `supabase/seed.sql`):**
  - إضافات Postgres المفعلة في `0001`: `pgcrypto` (توليد التجزئة والرموز وتشفير PINs) و`btree_gist` (قيد منع تداخل الحجوزات الزمني).
  - عزل كامل بـ **RLS على 15 جدولاً** (`0003`)، سحب صلاحية القراءة (`REVOKE SELECT`) عن الأعمدة الحساسة (`pin_hash`, `bank_rib`, `customer_refund_rib`, `recipient_rib`, `customer_access_token_hash`)، وحصر الدوال الحرجة (`transition_booking_status`, `settle_booking_internal`, `verify_admin_pin`, ودوال `agency_sessions` وCron) على `service_role` (`0008`).
- **التخزين (`Supabase Storage` — `0003`, `src/server/bookingHandlers.ts`, `src/server/adminHandlers.ts`):**
  - **`payment-receipts` (خاص `public = false`):** الحد الأقصى `5MB`، الصيغ `image/jpeg`, `image/png`, `application/pdf`. الرفع يتم بـ `createSignedUploadUrl` عبر `/api/bookings/receipt-upload`، والمعاينة بـ `createSignedUrl` لمدة `90` ثانية عبر `/api/admin/receipt-url`.
  - **`car-photos` (عام `public = true`):** الحد الأقصى `5MB`، الصيغ `image/jpeg`, `image/png`, `image/webp`. الكتابة والحذف محصوران بالإدارة (`service_role` في `adminHandlers.ts` أو `public.is_admin()`).
- **المزامنة اللحظية (`Realtime` — `0006`, `src/lib/useKaryaRealtimeSync.ts`):**
  - زناد `trg_bookings_broadcast_event` يرسل حدث Broadcast خالٍ من البيانات الشخصية (`booking_updated`) إلى قناة `karya:booking-events` عند أي إضافة أو تغير بحالة الحجز، وتستقبله البوابات الثلاث مع استطلاع احتياطي كل `25` ثانية.
- **المهام المجدولة داخل DB (`pg_cron` — اختياري/`UNVERIFIED`):**
  - تتضمن الهجرة `0006` كتلة `DO $$` تسجل وظيفة `karya-expire-pending-bookings` كل 10 دقائق **فقط إذا كانت إضافة `pg_cron` مثبتة** في المشروع المستضاف.

### 14.1.2 ما هو غير موثق ومطلوب مستقبلاً (`UNVERIFIED` / `PLANNED`)
- **غير متاح في المستودع (`UNVERIFIED`):** معرف مشروع Supabase الإنتاجي الفعلي، سياسة النسخ الاحتياطي التلقائي واختبارات الاستعادة (`RPO`/`RTO`)، إعدادات `Connection Pooling` (PgBouncer)، وما إذا كانت إضافة `pg_cron` مفعلة فعلياً أم يعتمد التشغيل على Vercel Cron فقط.
- **متطلبات مستقبلية (`PLANNED`):** توثيق دليل الاستعادة (`Recovery Runbook`)، فرض تدوير `SUPABASE_SERVICE_ROLE_KEY` دورياً، ومراجعة اتصالات Postgres عبر `Connection Pooling` عند تزايد دوال Serverless.

---

## 14.2 Vercel

### 14.2.1 الحالة والأدلة الفعلية (`PARTIAL` في الإعدادات / `UNVERIFIED` في الاستضافة الحية)
- **التوجيه والمهام المجدولة (`vercel.json`):**
  - قاعدة إعادة كتابة SPA: `/((?!api/|assets/|.*\..*).*)` -> `/index.html`.
  - مهمة Cron مجدولة كل 10 دقائق (`"*/10 * * * *"`) تستدعي `/api/cron/expire-bookings`.
- **نقاط الدخول Serverless (`/api/*`):**
  - يحتوي المجلد `/api` على **14 ملف TypeScript** تحاكي المسارات الخادمة في `server.ts`:
    - الإدارة: `api/admin/{session,verify-pin,logout,dashboard,action,receipt-url}.ts`
    - الوكالات: `api/agency/{session,auth,logout,data,action}.ts`
    - الحجوزات والصحة وCron: `api/bookings/receipt-upload.ts`, `api/cron/expire-bookings.ts`, `api/health.ts`.
  - يعتمد الخادم (`src/server/security.ts` و`src/server/http.ts`) على متغير `VERCEL === '1'` وترويستي `x-forwarded-proto` و`x-forwarded-for` لضبط كعكات `Secure; SameSite=None; Partitioned` (للتوافق داخل إطارات المعاينة وHTTPS) واستخراج IP العميل.
  - يحمي `src/server/cronHandlers.ts` مسار `/api/cron/expire-bookings` عبر ترويسة `Authorization: Bearer <CRON_SECRET>` ومقارنة `safeSecretCompare`.

### 14.2.2 القيود التشغيلية الحالية والمتطلبات المستقبلية (`PARTIAL` / `UNVERIFIED` / `PLANNED`)
- **قيود فعلية في بنية Serverless (`PARTIAL`):**
  1. **تقييد المعدل في الذاكرة (`rateLimitStore` في `src/server/security.ts`):** يعتمد على `Map` محلي داخل ذاكرة الـ Lambda/Instance، ما يعني عدم مشاركته عبر مثيلات Vercel المتوازية وتصفيره عند كل Cold Start.
  2. **سر جلسة الإدارة (`ADMIN_SESSION_SECRET`):** في حال نسيان ضبطه في لوحة Vercel، يولد `crypto.randomBytes(32)` سراً مختلفاً لكل Cold Start؛ مما يؤدي لتسجيل خروج المدير عشوائياً بين استدعاءات Serverless المتفرقة.
- **غير متاح (`UNVERIFIED`):** إعدادات مشروع Vercel الفعلية، نطاقات الإنتاج وSSL، حدود المهل الزمنية للدوال (`maxDuration`)، وسجلات تنفيذ الـ Cron الفعلية.
- **متطلبات مستقبلية (`PLANNED`):** استبدال مخزن `rateLimitStore` بمخزن موزع (مثل Upstash Redis)، إجبار وجود `ADMIN_SESSION_SECRET` و`CRON_SECRET` في الإنتاج دون قيمة افتراضية، وضبط تنبيهات فشل الـ Cron.

---

## 14.3 WhatsApp

### 14.3.1 الحالة والأدلة الفعلية (`PARTIAL` — روابط `wa.me` يدوية فقط)
- **ما هو منفذ فعلياً (`IMPLEMENTED` كروابط عميل):**
  1. **زر الدعم العائم وتذييل الموقع (`src/components/FloatingWhatsAppButton.tsx`, `src/components/Footer.tsx`):** يبنيان رابط `https://wa.me/${phone}?text=...` باستخدام `VITE_SUPPORT_WHATSAPP` (أو الرقم الافتراضي `0772865632` المحول إلى `212772865632`).
  2. **إشعار الوكالة من لوحة الإدارة (`src/components/AdminConsole.tsx` — `buildAgencyWhatsAppUrl`):** ينشئ رابط `wa.me` يدوياً يحتوي على رسالة عربية مُنسقة بتفاصيل الحجز، الضمانة، بيانات العميل، والمبلغ المتبقي (`90%`) ليقوم المشرف بفتحها وإرسالها بنفسه.

### 14.3.2 المفقود والمتطلبات المستقبلية (`MISSING` / `PLANNED` — Meta WhatsApp Cloud API)
- **الحالة الحالية:** **لا يوجد أي تكامل برمجي مع Meta WhatsApp Cloud API**. لا توجد مكتبات مراسلة في `package.json`، ولا متغيرات مثل `WHATSAPP_ACCESS_TOKEN` في `.env.example`، ولا Webhooks لاستقبال حالات التسليم، ولا قوالب معتمدة من Meta، ولا نظام WhatsApp OTP للتحقق من أرقام الهواتف.
- **متطلبات وضوابط التنفيذ المستقبلي (`PLANNED — Blueprint` وفق المرجع 13/14):**
  - حصر استدعاءات Meta Graph API في الخادم فقط باستخدام `System User Token` مخزن كسر خادمي مع خطة تدوير رموز.
  - استخدام قوالب رسائل معتمدة من Meta لأحداث: `OTP` (بصلاحية قصيرة وسقف محاولات)، إشعارات الحجز، استعادة `PIN` المؤقت، وتذكيرات الإرجاع.
  - التعامل مع أخطاء Meta الدائمة مقابل المؤقتة، وتطبيق تراجع أسي مع عشوائية (`Exponential Backoff with Jitter`) عند تلقي رمز تجاوز المعدل `#130429` مع التحقق من حدود Throughput الفعلية لحساب الأعمال وقت التفعيل.
  - التحقق التوقيعي من Webhooks عند تفعيل مراقبة حالة الرسائل، وإعداد Fallback (عدم تعطيل مسار الحجز الأساسي عند تعطل الإشعارات غير الحرجة).

---

## 14.4 خدمات الدفع والبنوك

### 14.4.1 الحالة والأدلة الفعلية (`PARTIAL` — سجل تحويلات يدوية دون بوابات إلكترونية)
- **ما هو منفذ فعلياً (`IMPLEMENTED` كمسار يدوي):**
  - **بنوك المنصة (`platform_banks` في `0001`, `0007`, `seed.sql`):** جدول يخزن قنوات الاستلام المعتمدة (تم بذر 6 حسابات تجريبية في `seed.sql` هي: `CIH`, `ATTIJARI`, `BMCE`, `BP`, `BMCI`, و`CASHPLUS` بنوع قناة `bank`).
  - **واجهة الدفع للعميل (`src/components/BankTransferCheckout.tsx`):** تعرض ملخصاً من 5 أسطر، بطاقات البنوك مع نسخ الـ `RIB`، ورفع وصل التحويل (`JPG/PNG/PDF <= 5MB`) إلى `payment-receipts`.
  - **سجل الاستردادات والمستحقات (`payouts` و`0007`):** يدعم تسجيل طلبات استرداد العميل (`customer_refund`)، وحفظ `bank_transfer_reference`، وقيد الحفظ المحاسبي (`bookings_settlement_equation_check`: `retained_commission_amount + refunded_amount = commission_amount`).
  - **سياسة قبول مرجع الاسترداد (المرجع 07 و`MyBookingsView.tsx`):** يقبل طلب الاسترداد حساباً بنكياً (`8..34` خانة) أو رقم هاتف مغربي (`06/07`) لمرونة التحويل عبر CashPlus أو البنوك.
- **فجوات التنفيذ بين الخادم والواجهة (`PARTIAL`):**
  - أعمدة `transfer_reference` و`sender_account_name` و`transfer_channel_type` وفهرس منع التكرار `uniq_booking_bank_transfer_ref` مضافة في SQL `0007`، لكن `BookingModal.tsx` لا يرسلها.
  - إجراءات إدارة البنوك (`upsert_platform_bank`, `toggle_platform_bank`) وحقل `bankTransferReference` عند تأكيد الاسترجاع (`mark_payout_sent`) ورفض الوصل (`reject_payment`) موجودة في SQL `0007` و`adminHandlers.ts` دون واجهة أمامية في `AdminConsole.tsx`.
  - بيانات حساب الوكالة البنكي (`agencies.bank_name`, `agencies.bank_rib`) غير مستخدمة في بوابة الوكالات لأن الوكالة تحصل `90%` مباشرة من العميل.

### 14.4.2 المفقود والمتطلبات المستقبلية (`MISSING` / `PLANNED`)
- **غير منفذ حالياً (`MISSING`):** بوابات الدفع الإلكتروني بالبطاقات البنكية (CMI، Stripe، Payzone، إلخ)، ربط APIs بنكية مباشرة للتحقق اللحظي من الرصيد، التحويلات البنكية الآلية للاستردادات، ومحلل ملفات التسوية البنكية بصيغة `CFONB`.
- **متطلبات مستقبلية (`PLANNED — Blueprint`):** عند اعتماد صيغة `CFONB` أو بوابة دفع مستقبلاً، يجب التحقق الصارم من سلامة الملفات ومنع إعادة الاستيراد (`Idempotency`)، وعزل المحلل سطراً بسطر، وتأمين التحقق من `RIB` الوكالات بمراجعة إدارية مسبقة، وتوفير مسار التحويل اليدوي كخطة بديلة (`Fallback`) عند تعطل بوابة الدفع الإلكتروني.

---

## 14.5 الخرائط والموقع الجغرافي

### 14.5.1 الحالة والأدلة الفعلية (`PARTIAL` — الموقع بالمتصفح وحساب Haversine فقط)
- **صلاحية المتصفح (`metadata.json`):** يصرّح بـ `"requestFramePermissions": ["geolocation"]`.
- **تحديد الموقع في الواجهة:**
  - `BookingModal.tsx` و`AgencyPortal.tsx`: يستدعيان `navigator.geolocation.getCurrentPosition` لالتقاط إحداثيات المستخدم أو الوكالة (`latitude`, `longitude`).
  - `src/lib/supabase.ts`: يضم مصفوفة ثابتة لـ **12 مدينة مغربية** (`MOROCCAN_CITIES`) ودالة `findNearestMoroccanCity` لحساب أقرب مدينة بمعادلة `Haversine`.
- **البحث الخادمي بالمسافة (`supabase/migrations/0004` — `get_nearby_cars`):**
  - تحسب الدالة `distance_km` بمعادلة Haversine بين إحداثيات العميل وإحداثيات السيارة/الوكالة وترتب النتائج وفقها.
  - **ملاحظة تقنية دقيقة (`PARTIAL`):** تقبل الدالة المعامل `p_radius_km` (الافتراضي `50` كم في SQL و`80` كم في `CustomerPortal.tsx`)، **لكن شرط `WHERE` لا يطبق تصفية بنصف القطر فعلياً**؛ بل يكتفي بمطابقة اسم المدينة نصياً (`LOWER(c.city) = LOWER(p_city)`).

### 14.5.2 المفقود والمتطلبات المستقبلية (`MISSING` / `PLANNED`)
- **غير منفذ حالياً (`MISSING`):** لا توجد مكتبات خرائط تفاعلية (Google Maps, Mapbox, Leaflet)، ولا خدمة إكمال تلقائي للعناوين أو Geocoding/Reverse Geocoding، ولا امتداد `PostGIS`، ولا تكامل مع أجهزة تتبع المركبات (GPS Trackers مثل Teltonika / Concox / Flespi).
- **متطلبات مستقبلية (`PLANNED`):** تفعيل تصفية فعلية بنصف القطر (`distance_km <= p_radius_km`) أو `PostGIS` للبحث عبر المدن المتجاورة، دمج خريطة تفاعلية لاختيار نقطة التسليم بدلاً من النص الحر (`pickup_location`)، وتقييم ربط أجهزة GPS في المراحل المتقدمة للأسطول.

---

## 14.6 البريد الإلكتروني

### 14.6.1 الحالة والأدلة الفعلية (`MISSING` لإرسال الرسائل)
- **عدم وجود مزود بريد:** لا يحتوي `package.json` ولا `.env.example` ولا مجلدا `src/` أو `api/` على أي حزمة إرسال بريد إلكتروني (`resend`, `nodemailer`, `sendgrid`, `postmark`) أو إعدادات `SMTP`.
- **الظهور المحدود للبريد في النظام:**
  - تسجيل دخول المسؤول عبر حساب Supabase في `AdminPinModal.tsx` (يعتمد على مصادقة Supabase Auth وجدول `platform_admins.email`).
  - عمود `bookings.customer_email` موجود في قاعدة البيانات (`0001`) وقواعد RLS (`0003`) **لكنه غير مستخدم في نموذج الحجز `BookingModal.tsx`**.
  - تسجيل الوكالات يعتمد على الهاتف + PIN ولا يجمع بريداً إلكترونياً إطلاقاً.

### 14.6.2 المتطلبات المستقبلية (`PLANNED`)
- اختيار مزود بريد معاملات (`Transactional Email` مثل Resend أو Postmark عبر API خادمي)، إعداد سجلات النطاق (`SPF`, `DKIM`, `DMARC`)، وإرسال إيصالات تأكيد الحجز وإشعارات الاسترداد والفواتير عند جمع البريد الإلكتروني اختيارياً أو إلزامياً.

---

## 14.7 التحليلات والمراقبة

### 14.7.1 الحالة والأدلة الفعلية (`PARTIAL` — مراقبة تشغيلية داخلية فقط)
- **نقطة فحص الصحة (`api/health.ts` و`server.ts`):**
  - مسار `GET /api/health` يعيد `{ status: 'ok', service: 'karya-morocco-spa', timestamp }` للتحقق الأساسي من جاهزية الاستجابة (لا يفحص اتصال Supabase حالياً).
- **معرف التتبع والترويسات (`src/server/http.ts`):**
  - تولد دالة `getCorrelationId` ترويسة `X-Correlation-Id` (UUID أو التحقق من الترويسة الواردة) وتضيف `X-Content-Type-Options: nosniff` و`Referrer-Policy: strict-origin-when-cross-origin`.
- **سجلات التدقيق والتأخير الداخلي (`0001`, `0006`, `AdminConsole.tsx`):**
  - يسجل جدول `audit_logs` و`booking_status_history` حركات الحجوزات والوكالات والإدارة مع حقل `correlation_id` (مستخدم جزئياً في `transition_booking_status` غير أنه لم يُمرر دائماً من `adminHandlers.ts`).
  - توفر دالة `get_operational_metrics()` مؤشرات التأخير الحية (`pending_receipts_over_15m`, `pending_actions_over_30m`, `stale_drafts_to_expire`, `open_complaints`, `pending_payouts`) وتظهر كشارة تنبيه داخل لوحة الإدارة.

### 14.7.2 المفقود والمتطلبات المستقبلية (`MISSING` / `PLANNED`)
- **غير منفذ حالياً (`MISSING`):** لا توجد أدوات تحليلات منتج/زوار (PostHog, Plausible, Google Analytics 4, Search Console)، ولا أدوات تتبع أخطاء أو APM (Sentry, Datadog, Logtail)، ولا سجلات مهيكلة (Structured JSON Logging) مركزية، ولا تنبيهات آلية للخادم خارج واجهة الإدارة، ولا جدول `system_events` المقترح في المراجع التخطيطية.
- **متطلبات مستقبلية (`PLANNED`):** دمج تتبع الأخطاء (Sentry) بمشاركة `X-Correlation-Id` وتنقيح PII، ربط تحليلات مسار التحويل (Funnel Analytics) محترمة للخصوصية، وإطلاق تنبيهات فورية عند تعطل `/api/cron/expire-bookings` أو ارتفاع أخطاء 5xx.

---

## 14.8 تكاملات الذكاء الاصطناعي (`AI Integrations`)

### 14.8.1 الحالة والأدلة الفعلية (`MISSING` في التنفيذ الفعلي مع إعلان غير مطابق في `metadata.json`)
- **الدليل التوثيقي المتناقض:**
  - يحتوي ملف `metadata.json` في السطر 5 على الإعلان: `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]`.
- **الواقع الفعلي في الشيفرة:**
  - **لا يوجد أي تنفيذ للذكاء الاصطناعي في التطبيق**: يخلو `package.json` من `@google/genai` أو أي SDK ذكاء اصطناعي؛ يخلو `.env.example` من `GEMINI_API_KEY`؛ وتخلو ملفات `src/`, `api/`, و`server.ts` من أي استدعاءات نماذج أو معالجة OCR أو توصيات أو مساعدين ذكيين.
  - وعليه فإن الحالة الفعلية في الكود هي **`MISSING`**، مع ضرورة تحديث `metadata.json` مستقبلاً أو استكماله بتنفيذ فعلي خادمي حسب قرار المنتج.

### 14.8.2 المتطلبات المستقبلية (`PLANNED`)
- وفق التوجه الموثق في المرجع 02 (`OCR` للوصولات) ومتطلبات الأمان، أي دمج مستقبلي لـ Gemini أو OCR لقراءة وصولات التحويل أو مراجعة جودة الأسعار **يجب** أن يعمل حصراً عبر مسارات الخادم (`/api/*`) دون تعريض مفاتيح API في المتصفح، مع إبقاء القرار المالي النهائي تحت مراجعة وتأكيد بشري/خادمي صارم.

---

## 14.9 ضوابط البنية والأمان والسقوط الآمن والاختبارات

### 14.9.1 مصفوفة متغيرات البيئة الفعلية (`.env.example` و`src/server/*`)
| المتغير | النطاق | الحالة | الغرض الفعلي |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | عميل (عام) | `IMPLEMENTED` | اتصال المتصفح بـ Supabase تحت حماية RLS. |
| `VITE_SUPPORT_WHATSAPP` | عميل (عام) | `IMPLEMENTED` | رقم الواتساب لدعم العملاء (افتراضي `0772865632`). |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` | خادم (سري جداً) | `IMPLEMENTED` | تنفيذ RPCs الإدارة والوكالات وإصدار روابط Storage الموقعة. |
| `ADMIN_PIN` | خادم (سري) | `IMPLEMENTED` | التحقق من دخول لوحة الإدارة (مع احتياطي `verify_admin_pin`). |
| `ADMIN_SESSION_SECRET` | خادم (سري) | `IMPLEMENTED` / حساس | توقيع HMAC لجلسات الإدارة والوكالات (يتولد عشوائياً إن غاب!). |
| `CRON_SECRET` | خادم (سري) | `IMPLEMENTED` | حماية مسار `/api/cron/expire-bookings`. |
| `WHATSAPP_*` / `GEMINI_API_KEY` / `SMTP_*` / `SENTRY_DSN` | خادم (مستقبلي) | `MISSING` | غير موجودة حالياً وتضاف عند تفعيل تكاملاتها. |

### 14.9.2 السقوط الآمن (`Fallback`) وحالة الاختبارات
- **ما هو منفذ (`IMPLEMENTED` / `PARTIAL`):**
  - تعطل أو غياب إعدادات Supabase في الإنتاج يضبط `isSupabaseConfigured = false` فيتجنب الواجهة عرض البيانات التجريبية في الإنتاج ويظهر رسائل خطأ عربية دون كشف الأسرار أو مفاتيح الخادم؛ وخادمياً تعاد حالة `503 notConfigured`.
  - عدم تكرار العمليات الحرجة عند إعادة المحاولة مؤمّن عبر جدول `idempotency_keys` (`create_booking`, `submit_payment_receipt`, `request_full_refund`, `admin_verify_payment`, `admin_mark_payout_sent`).
  - تشمل اختبارات المشروع (`src/lib/__tests__/karyaPolicyAndSecurity.test.ts` عبر `vitest`) فحوصات وحدة لسياسات التسعير والضمانة والتحقق النصي من بنية هجرات SQL `0001..0008`، **بينما تغيب تماماً (`MISSING`) اختبارات التكامل الحية (Integration/E2E) مع Supabase أو Vercel Cron أو أي مزود خارجي، كما أن نتائج تشغيل الاختبارات في هذه البيئة غير منفذة (`UNVERIFIED`)**.
- **متطلبات مستقبلية (`PLANNED`):** اعتماد نمط قاطع الدائرة (`Circuit Breaker`)، مهل انتظار صارمة (`Strict Timeouts`) للاتصالات الخارجية، اختبارات تكامل شاملة مع محاكاة الأعطال، فحص الأسرار الآلي (`Secret Scanning`)، وتعميق فحص `/api/health` ليشمل جاهزية الاتصال الخادمي عند الطلب المصرح به.
