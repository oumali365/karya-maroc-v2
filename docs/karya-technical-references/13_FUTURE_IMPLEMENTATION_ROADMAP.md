---
project: Karya
document_status: draft
version: 1.0
last_verified: 2026-12-01
source_of_truth: actual_code
---

# خارطة التنفيذ المستقبلية: نظام التحقق من الوكالات واستعادة الحسابات عبر WhatsApp OTP
**(Future Implementation Roadmap — `AgencyVerificationService`)**

> **تنبيه معماري مهم (حالة الوثيقة: مسودة / خطة مستقبلية):**  
> هذه الوثيقة تمثل **تصوراً هندسياً مستقبلياً (`draft`)** لإضافة طبقة التحقق من ملكية أرقام الهواتف واستعادة حسابات الوكالات ذاتياً عبر **WhatsApp OTP (Meta Cloud API)**.  
> **المحتوى المستقبلي الوارد هنا غير منفذ حالياً في الكود أو قاعدة البيانات أو الواجهات.** المرجع التنفيذي للوضع القائم هو الفهرس العام [`00_INDEX.md`](./00_INDEX.md) والوثائق المعتمدة [`04_API_REFERENCE.md`](./04_API_REFERENCE.md) و[`05_DATABASE_AND_MIGRATIONS.md`](./05_DATABASE_AND_MIGRATIONS.md) و[`06_SECURITY_AND_INVARIANTS.md`](./06_SECURITY_AND_INVARIANTS.md).

---

## 1. ملخص التصور

يهدف هذا التصور إلى بناء منظومة مركزية خادمية باسم **`AgencyVerificationService`** فوق البنية الحالية لمنصة **Karya** (دون إعادة بناء نظام المصادقة الحالي أو فرض البريد الإلكتروني أو استبدال الجلسات الحالية بـ `Supabase Auth`)، وذلك لتحقيق هدفين تشغيليين محددين:

1. **التحقق من ملكية رقم الهاتف عند تسجيل وكالة جديدة:** إثبات حيازة رقم الهاتف فعلياً عبر رمز تحقق (`OTP`) من 6 أرقام يُرسل عبر **WhatsApp** باستخدام **Meta Cloud API**، قبل السماح بإنشاء حساب الوكالة في `public.agencies`.
2. **استعادة حساب الوكالة ذاتياً عند نسيان الرمز السري (`PIN`):** استبدال المسار اليدوي الحالي (الذي يعتمد على تواصل الوكالة مع الإدارة للحصول على `PIN` مؤقت) بمسار استعادة ذاتي مؤتمت ومؤمّن عبر **WhatsApp OTP** يؤدي مباشرة إلى تعيين `PIN` جديد وتحديث `pin_hash` وإبطال الجلسات السابقة.

يحافظ التصميم بشكل صارم على **الفصل الكامل بين التحقق التقني من ملكية الهاتف (`phone_verified_at`) والاعتماد التجاري للوكالة (`verification_status`: `pending` / `verified` / `suspended`)** الذي يظل حصراً بيد إدارة المنصة.

---

## 2. الوضع الحالي المثبت بالكود

استناداً إلى الفحص المباشر للشيفرة المصدرية وملفات الترحيل والاختبارات، يعمل نظام هوية الوكالات حالياً وفق الحقائق التالية:

### 2.1 التسجيل والدخول عبر الهاتف وPIN
* **الواجهة الأمامية (`src/components/AgencyPortal.tsx`):**
  * يتيح المكون التبديل بين `login` و`register` ضمن نموذج موحد، مع إشارة صريحة في الواجهة: *«سجّل وكالتك في خطوة واحدة بدون بريد إلكتروني أو حساب بنكي»*.
  * عند التسجيل (`mode: 'register'`)، تُرسل الحقول: `name`، `phone`، `city`، `pin` (4 أحرف/أرقام فأكثر)، `lat`/`lng` اختيارياً، و`termsAccepted` إلى نقطة `POST /api/agency/auth`.
  * عند الدخول (`mode: 'login'`)، يُرسل `phone` و`pin` فقط إلى `POST /api/agency/auth`.
* **نقطة الخادم (`api/agency/auth.ts` → `src/server/agencyHandlers.ts`):**
  * دالة `handleAgencyAuth` تتحقق من `POST`، وحماية `CSRF` عبر `verifyCsrfProtection(req)`، ومحدد معدل الطلبات `checkRateLimit('agency-auth:' + clientIp, 10, 15 * 60 * 1000)`.
  * تستدعي عميل `service_role` عبر `getSupabaseServiceClient()` (من `src/server/supabaseAdmin.ts`) وتنفذ `login_agency_by_phone` أو `register_agency_by_phone`.
  * في حال غياب `SUPABASE_URL` أو `SUPABASE_SERVICE_ROLE_KEY`، يعيد الخادم `503 Service Unavailable` (نهج `Fail-Closed` دون تخزين محلي وهمي).

### 2.2 الجلسات والأمان الخادمي (`src/server/security.ts` + `agencyHandlers.ts`)
* **تخزين الجلسات في قاعدة البيانات (`0001` و`0005`):**
  * تُنشأ الجلسة عبر `create_agency_session(p_agency_id, 168)` التي تولّد رمزاً عشوائياً (`32 bytes` بصيغة hex) وتحفظ تجزئته فقط (`SHA-256` داخل `public.agency_sessions.token_hash`) بصلاحية افتراضية **7 أيام (168 ساعة)**.
  * تُغلف الجلسة خادمياً عبر `encodeAgencyCookie` بتوقيع `HMAC-SHA256` (`createSignedToken`) وتُرسل في Cookie باسم `karya_agency_session` بخصائص `HttpOnly; Path=/; Max-Age=604800` (ومع `Secure; SameSite=None; Partitioned` في الإنتاج/HTTPS).
  * يدعم الخادم تمرير رمز الجلسة الموقّع في ترويسة `Authorization: Bearer ...` كبديل في الذاكرة فقط (`inMemoryAgencyToken` في `AgencyPortal.tsx`) دون المساس بـ `localStorage` أو `sessionStorage` أو تخزين الـ `PIN` في المتصفح (وهو ما تتحقق منه الاختبارات في `src/lib/__tests__/karyaPolicyAndSecurity.test.ts`).
* **تنظيف الجلسات المنتهية (`0006_realtime_and_cron_jobs.sql`):**
  * دالة `expire_stale_pending_bookings` تحذف الجلسات المنتهية منذ أكثر من 7 أيام (`DELETE FROM public.agency_sessions WHERE expires_at < NOW() - INTERVAL '7 days'`).

### 2.3 دوال PostgreSQL والصلاحيات (`0001`، `0003`، `0005`، `0008`)
* **جدول `public.agencies` (`0001`):**
  * يحتوي على `id`، `owner_id` (اختياري مرتبط بـ `auth.users` ولا يُستخدم في التسجيل الحالي)، `name`، `phone`، `whatsapp_phone`، `city`، `pin_hash` (مشفّر بـ `pgcrypto` / `bcrypt`)، `terms_accepted_at`، `verification_status` (`pending` / `verified` / `suspended`)، `restriction_level` (`none` / `restricted` / `suspended`)، `trust_score`، `warning_count`، `strike_count`.
  * يفرض فهرساً فريداً لمنع تكرار الهاتف بعد التطبيع:
    `CREATE UNIQUE INDEX idx_agencies_phone_normalized ON public.agencies (REGEXP_REPLACE(phone, '[^0-9]', '', 'g'));`
* **صلاحيات الجدول وRLS (`0003` و`0008`):**
  * تفعيل RLS على `agencies` و`agency_sessions`.
  * سحب صلاحيات القراءة على `pin_hash`, `bank_name`, `bank_account_holder`, `bank_rib` من `anon, authenticated`، وسحب `phone`, `whatsapp_phone`, `commercial_register` من `anon`.
  * سحب جميع الصلاحيات على `agency_sessions` من `anon, authenticated`.
  * حصر تنفيذ `create_agency_session` و`verify_agency_session_token` و`revoke_agency_session` على `service_role` فقط في `0008`.
* **دوال الوكالة والإدارة (`0005`):**
  * `register_agency_by_phone`، `login_agency_by_phone`، `agency_change_pin` (تُبطل الجلسات السابقة وتصدر جلسة جديدة)، `agency_update_profile`، `agency_delete_account`، بالإضافة إلى 14 إجراءً تحت `POST /api/agency/action`.
  * تتحقق `admin_verify_agency` من اعتماد الوكالة تجارياً (`pending` / `verified` / `suspended`)، وتتحقق `get_nearby_cars` (`0004`) و`admin_get_dashboard_data` (`0005`) من أن الوكالة `verified` وليست `suspended`.

### 2.4 آلية استعادة الحساب الحالية
* في `AgencyPortal.tsx` (الأسطر 1083–1124)، يفتح زر **«نسيت الرمز السري؟»** صندوقاً إرشادياً يطلب من صاحب الوكالة التواصل مع إدارة المنصة عبر الهاتف المسجل للحصول على رمز سري مؤقت بعد التحقق اليدوي من هويته.
* في `AdminConsole.tsx` (الأسطر 264–295) و`src/server/adminHandlers.ts` (`reset_agency_pin`)، تستدعي الإدارة دالة `admin_reset_agency_pin(p_agency_id, p_new_pin, p_admin_pin)` التي تحدّث `pin_hash` وتبطل جميع جلسات الوكالة النشطة في `agency_sessions`، ثم تبلغ الإدارة صاحب الوكالة بالرمز المؤقت ليقوم بتغييره لاحقاً من تبويب «الإعدادات».

### 2.5 البيئة التشغيلية والنشر (`server.ts`، `vercel.json`، `.env.example`)
* يعمل التطبيق عبر معمارية مزدوجة: خادم `Express` في `server.ts` (للتطوير والإنتاج على المنفذ `3000`) و14 دالة Serverless تحت `api/**/*.ts` على Vercel، مع تشتركهما في نفس منطق `src/server/*`.
* متغيرات البيئة الحالية الـ 9 في `.env.example`: `ADMIN_PIN`، `ADMIN_SESSION_SECRET`، `CRON_SECRET`، `SUPABASE_ANON_KEY`، `SUPABASE_SERVICE_ROLE_KEY`، `SUPABASE_URL`، `VITE_SUPABASE_ANON_KEY`، `VITE_SUPABASE_URL`، `VITE_SUPPORT_WHATSAPP`.

---

## 3. الفجوات والقيود الحالية

كشفت المراجعة الفعلية للكود والترحيلات عن 8 فجوات وقيود هندسية يجب معالجتها ضمن الخطة المستقبلية:

1. **غياب إثبات ملكية الهاتف (Zero Ownership Proof):**  
   يمكن لأي شخص حالياً تسجيل وكالة برقم هاتف لا يملكه أو يعود لطرف آخر طالما لم يُسجّل في `agencies` بعد، مما قد يحجز الرقم ويمنع مالكه الحقيقي من التسجيل.
2. **اعتماد الاستعادة على تدخل بشري يدوي وتداول PIN مؤقت:**  
   مسار «نسيت الرمز السري؟» الحالي يعتمد على الإدارة لتعيين رمز مؤقت وإبلاغه للوكالة عبر قناة خارجية، وهو مسار غير قابل للتوسع، يخلق احتكاكاً تشغيلياً، ويترك نافذة زمنية يُتداول فيها رمز مؤقت نصي.
3. **قصور تطبيع أرقام الهواتف أمام صيغة E.164:**  
   تعتمد قاعدة البيانات حالياً على `REGEXP_REPLACE(phone, '[^0-9]', '', 'g')`. بالتالي فإن `0612345678` و`+212612345678` و`00212612345678` تنتج قيماً رقمية مختلفة (`0612345678` مقابل `212612345678` مقابل `00212612345678`)، ما قد يسمح بتسجيلات مكررة لنفس الشريحة المغربية ويعيق الإرسال عبر Meta Cloud API الذي يتطلب صيغة دولية موحدة (`2126xxxxxxxx`).
4. **محدد معدل الطلبات في الذاكرة (`rateLimitStore`):**  
   في `src/server/security.ts`، يُخزن عداد المحاولات في كائن `Map` داخل ذاكرة العملية، وهو فعال على خادم Node واحد (`server.ts`) لكنه **لا يصمد عبر مثيلات Vercel Serverless الموزعة** أو عند إعادة التشغيل. حماية OTP تتطلب معدل طلبات موزعاً ومستمراً في PostgreSQL (أو Redis).
5. **اعتماد سر التوقيع على `ADMIN_SESSION_SECRET` مع بديل عشوائي مؤقت:**  
   في `src/server/security.ts`، تُوقّع جلسات الوكالة بنفس `ADMIN_SESSION_SECRET`، وإذا غاب المتغير يتم توليد سر عشوائي في الذاكرة (`crypto.randomBytes(32)`), ما يبطل الكوكيز عند إعادة التشغيل. إضافةً إلى ذلك، نحتاج إلى سر مستقل أو فصل نطاقات التوقيع لتذاكر التحقق قصيرة الأمد (`verification_token`) وجلسات الوكالات (`AGENCY_SESSION_SECRET`).
6. **تعديل رقم الهاتف من الإعدادات دون إعادة التحقق:**  
   تسمح `agency_update_profile` (`0005`) بتحديث `phone` دون إثبات ملكية الرقم الجديد.
7. **تفصيل صلاحيات RPCs والتوثيق:**  
   في `0005` سُحبت صلاحيات `register_agency_by_phone` و`login_agency_by_phone` من `anon, public` دون سحب صريح من `authenticated` (بخلاف `0008` الذي شدّد دوال الجلسات)، كما أن `checkRateLimit` في `agencyHandlers.ts` مضبوط على `10` محاولات بينما تذكر `04_API_REFERENCE.md` `8` محاولات.
8. **تسجيل الدخول لا يتحقق من وجود حساب موقوف عند محاولة الاستعادة:**  
   تسمح `admin_reset_agency_pin` حالياً بتعيين رمز جديد لأي وكالة بغض النظر عن حالة `verification_status` أو `restriction_level`، بينما يشترط التصميم المستقبلي منع استعادة الحسابات الموقوفة (`suspended`) ذاتياً.

---

## 4. البنية المستقبلية المقترحة (`AgencyVerificationService`)

تُبنى المنظومة الجديدة كخدمة مركزية في طبقة الخادم (`src/server/agencyVerificationService.ts`) مدعومة بمزود إرسال WhatsApp معزول (`src/server/whatsappProvider.ts`) وجداول ودوال مخصصة في PostgreSQL، بحيث تعمل **فوق** طبقة المصادقة والجلسات الحالية وتُغذيها دون استبدالها.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ الواجهة الأمامية — src/components/AgencyPortal.tsx                      │
│  • مسار التسجيل: [رقم الهاتف] → [OTP 6 أرقام] → [بيانات الوكالة + PIN]  │
│  • مسار الاستعادة: [نسيت PIN] → [رقم الهاتف] → [OTP] → [PIN جديد]      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTPS + CSRF (X-Requested-With / Origin)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ نقاط API المستقبلية — api/agency/verification/* + src/server/*          │
│  • POST /api/agency/verification/request-otp                            │
│  • POST /api/agency/verification/verify-otp                             │
│  • POST /api/agency/auth (register مع verificationToken إثبات الهاتف)  │
│  • POST /api/agency/recovery/reset-pin                                  │
│  • GET/POST /api/webhooks/whatsapp (اختياري لتتبع حالة التسليم)         │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────────────┐ ┌───────────────────────────────┐
│ AgencyVerificationService             │ │ Meta WhatsApp Cloud API       │
│  • تطبيع الهاتف المغربي → E.164        │ │  • Graph API v21.0+           │
│  • توليد OTP عشوائي آمن (6 أرقام)    │ │  • قالب Authentication معتمد  │
│  • تجزئة HMAC-SHA256 مع salt/pepper   │ │  • أسرار الخادم فقط           │
│  • فحص Rate Limit الموزع في DB        │ └───────────────────────────────┘
│  • إصدار verification_token أحادي الاستخدام                           │
└───────────────────────────────┬───────────────────────────────────────┘
                                │ service_role فقط
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ PostgreSQL (Supabase) — ترحيل مستقبلي مقترح 0009_*                      │
│  • agency_otp_challenges (تجزئة OTP، المحاولات، الصلاحية، الغرض)        │
│  • agency_verification_tokens أو عمود استهلاك ضمن التحدي                 │
│  • عمود phone_e164 + phone_verified_at في public.agencies               │
│  • دوال RPC ذرية محصورة بـ service_role + سجل audit_logs               │
└─────────────────────────────────────────────────────────────────────────┘
```

### مبادئ المعمارية المقترحة
* **فصل التحقق التقني عن الاعتماد التجاري:**
  * نجاح OTP يُثبت فقط أن مقدم الطلب يملك شريحة الهاتف (`phone_verified_at = NOW()`).
  * عند التسجيل الجديد، تُنشأ الوكالة دائماً بحالة `verification_status = 'pending'` وتظل خاضعة لمراجعة الإدارة واعتمادها عبر `admin_verify_agency` قبل ظهور سياراتها للزبائن.
* **عدم الاعتماد على متصفح العميل:**
  * لا يُرسل رمز OTP ولا تجزئته إلى المتصفح أبداً.
  * بعد نجاح التحقق من OTP، يصدر الخادم تذكرة تحقق قصيرة الأمد (مثلاً 10 دقائق، صالحة لغرض واحد فقط ومربوطة برقم الهاتف المُطبّع، وتُحفظ تجزئتها في القاعدة لضمان استخدامها **مرة واحدة فقط**).

---

## 5. تدفق تسجيل الوكالات (Registration Flow via WhatsApp OTP)

### الخطوات التسلسلية
1. **إدخال رقم الهاتف (الخطوة 1 في واجهة التسجيل):**
   * يدخل المستخدم رقم الهاتف المغربي (مثل `06XXXXXXXX` أو `+2126XXXXXXXX`).
   * يرسل المتصفح طلباً إلى `POST /api/agency/verification/request-otp` مع `{ purpose: 'register', phone }`.
2. **المعالجة الخادمية وتطبيع الرقم:**
   * يطبّع الخادم الرقم إلى الصيغة المعيارية الدولية `E.164` (`+2126XXXXXXXX` / `2126XXXXXXXX`) ويرفض أي صيغة غير صالحة.
   * يتحقق الخادم من عدم وجود حساب وكالة مسجل بنفس `phone_e164` في `public.agencies`؛ وإذا كان مسجلاً مسبقاً، يعيد خطأً واضحاً في مسار التسجيل (*«رقم الهاتف هذا مسجل مسبقاً. يرجى تسجيل الدخول أو استعادة الرمز السري.»*) لمنع إنشاء حسابات مكررة. *(ملاحظة: الكشف هنا مقصور على مسار التسجيل الجديد الضروري لمنع هدر رسائل WhatsApp، بخلاف مسار الاستعادة الصامت).*
   * يفحص Rate Limit (على مستوى IP وعلى مستوى رقم الهاتف المُطبّع).
3. **إنشاء التحدي وإرسال WhatsApp OTP:**
   * يُبطل أي تحدي OTP سابق نشط لنفس الرقم والغرض.
   * يولّد الخادم رمزاً من **6 أرقام** باستخدام `crypto.randomInt(100000, 1000000)`.
   * يحسب تجزئة الرمز (`HMAC-SHA256` باستخدام سر الخادم `OTP_PEPPER_SECRET` + معرف التحدي) ويخزن التحدي في `agency_otp_challenges` بصلاحية **5 دقائق** وحد أقصى للمحاولات (مثلاً **5 محاولات**).
   * يستدعي `whatsappProvider` لإرسال قالب `Authentication` إلى الرقم عبر Meta Cloud API.
   * إذا فشل الإرسال من Meta، يعلّم الخادم التحدي كفاشل (`failed`) ولا يحتسب رسالة ناجحة، ويعيد رسالة خطأ واضحة مع خيار إعادة المحاولة أو الدعم.
4. **التحقق من الرمز (`verify-otp`):**
   * يدخل المستخدم الرمز المكون من 6 أرقام ويرسل `{ purpose: 'register', phone, code }` إلى `POST /api/agency/verification/verify-otp`.
   * يتحقق الخادم وقاعدة البيانات ذرياً (`FOR UPDATE`) من: وجود التحدي النشط، عدم انتهاء صلاحيته (`expires_at > NOW()`)، عدم استهلاكه (`consumed_at IS NULL`)، وعدم تجاوز `max_attempts`.
   * عند عدم التطابق: يزداد عداد `attempt_count`، وعند بلوغ الحد الأقصى يُقفل التحدي فوراً.
   * عند التطابق: يوسم التحدي كمحقق (`verified_at = NOW()`) وتصدر تذكرة إتمام التسجيل (`verificationToken`) بصلاحية 10 دقائق مرتبطة بـ `challenge_id` و`phone_e164` وغرض `register`، وتُحفظ تجزئتها في القاعدة.
5. **استكمال التسجيل وإصدار الجلسة (الخطوة 2):**
   * يملأ صاحب الوكالة: `name`، `city`، `pin` (4+ رموز)، الإحداثيات الاختيارية، والموافقة الإلزامية على الشروط (`termsAccepted = true`).
   * يُرسل النموذج مع `verificationToken` إلى `POST /api/agency/auth` (`mode: 'register'`).
   * تتحقق الدالة الذرية في PostgreSQL من صلاحية `verificationToken` وعدم استهلاكه مسبقاً، وتستهلكه في نفس المعاملة (`consumed_at = NOW()`), وتنشئ الوكالة مع:
     * `phone_e164` الموحد (خاضع لقيد التفرد `UNIQUE`).
     * `phone_verified_at = NOW()` و`phone_verification_method = 'whatsapp_otp'`.
     * `verification_status = 'pending'` (لا يُمنح اعتماد تجاري تلقائي أبداً).
     * `pin_hash` مشفراً بـ `bcrypt`.
   * تُصدر جلسة `agency_sessions` وCookie `karya_agency_session` بنفس الآلية المعتمدة حالياً، ويُسجل الحدث في `audit_logs`.

---

## 6. سياسة وتدفق استعادة الحساب (Account Recovery Flow)

### 6.1 سياسة استبدال آلية استرجاع PIN الحالية

| البُعد | الوضع الحالي (Legacy / Active Now) | الوضع المستقبلي المعتمد (Target Policy) |
|---|---|---|
| **آلية الاستعادة الاعتيادية** | النقر على «نسيت الرمز السري؟» يعرض إرشاداً للتواصل مع إدارة المنصة للحصول على `PIN` مؤقت يدوياً. | مسار استعادة ذاتي بالكامل عبر **WhatsApp OTP** من داخل `AgencyPortal.tsx`. |
| **دور الإدارة (`AdminConsole`)** | استخدام `reset_agency_pin` لتعيين `PIN` مؤقت وإرساله للوكالة في كل حالة نسيان. | **منع إرسال PIN مؤقت من الإدارة في المسار الاعتيادي**؛ يُحصر التدخل الإداري في الحالات الاستثنائية فقط (مثل فقدان شريحة الهاتف وتغيير رقم الوكالة بعد التحقق الرسمي من السجل التجاري والهوية). |
| **تداول PIN مؤقت** | يُنشأ ويُبلغ يدوياً للوكالة لتسجيل الدخول ثم تغييره. | **ممنوع تماماً** في المسار الاعتيادي؛ تعيّن الوكالة رمزها السري الجديد مباشرة بعد نجاح OTP دون وسيط. |
| **الحسابات الموقوفة (`suspended`)** | يمكن نظرياً إعادة تعيين PIN لها عبر الإدارة دون فحص حالة الوقف. | **يُمنع منعاً باتاً** استعادة الحساب الموقوف أو المقيد بالوقف (`verification_status = 'suspended'` أو `restriction_level = 'suspended'`) عبر المسار الذاتي، ولا يسمح OTP بتجاوز أي قيد إداري. |
| **آلية تسجيل الدخول الأساسية** | رقم الهاتف + `PIN`. | **تبقى كما هي** (رقم الهاتف + `PIN`) مع جلسات `agency_sessions` و`HttpOnly` Cookies. |

#### سياسة الانتقال (Transition Policy)
1. **فترة التشغيل المزدوج / التحضير:** يظل المسار اليدوي الحالي (`showForgotPin` + `admin_reset_agency_pin`) فعالاً دون أي تغيير إلى حين بناء نظام `WhatsApp OTP` واختباره واعتماده إنتاجياً.
2. **التفعيل التدريجي (Feature Flag):** يمكن إطلاق المسار الجديد خلف متغير تحكم خادمي (مثل `AGENCY_OTP_RECOVERY_ENABLED=true`) بعد جاهزية Meta Cloud API.
3. **الإزالة النهائية للمسار اليدوي الاعتيادي:** فور التحقق الإنتاجي الناجح، يُزال نص وطلب التواصل للحصول على `PIN` مؤقت من واجهة «نسيت الرمز السري؟»، ويُحدّث مسار `admin_reset_agency_pin` ليُقيّد بحالة استثنائية موثقة السبب في `audit_logs` (دون إمكانية استخدامه كمسار روتيني)، وتُحدّث وثائق المستخدم و`04_API_REFERENCE.md` و`AgencyPortal.tsx`.

### 6.2 التدفق الجديد لاستعادة الحساب (7 خطوات)
1. **اختيار «نسيت الرمز السري؟»:** يفتح نموذج الاستعادة الذاتية في `AgencyPortal.tsx`.
2. **إدخال رقم الهاتف المرتبط بحساب الوكالة:** يرسل المستخدم رقمه إلى `POST /api/agency/verification/request-otp` بـ `{ purpose: 'recovery', phone }`.
3. **إرسال OTP عبر WhatsApp (مع حماية عدم كشف الحسابات):**
   * يتحقق الخادم من وجود وكالة مطابقة لـ `phone_e164`.
   * **حالة 1 — الرقم غير موجود:** لا يُرسَل أي طلب إلى Meta، ولا يظهر خطأ يكشف عدم وجود الحساب؛ يعيد الخادم استجابة عامة موحدة (`200 OK`): *«إذا كان الرقم مسجلاً ومؤهلاً، فسيصلك رمز التحقق عبر واتساب خلال لحظات.»* مع استهلاك زمني متقارب أو Rate Limit طبيعي.
   * **حالة 2 — الوكالة موقوفة (`verification_status = 'suspended'` أو `restriction_level = 'suspended'`):** لا يُرسَل OTP، ويُسجّل الحدث أمنياً في `audit_logs` (`agency_recovery_blocked_suspended`)، وتُعاد نفس الاستجابة العامة (أو توجيه عام للدعم دون كشف تفاصيل داخلية) لمنع استعادة الحساب الموقوف.
   * **حالة 3 — الوكالة نشطة (`pending` أو `verified` وغير موقوفة):** يُولّد OTP من 6 أرقام بصلاحية 5 دقائق، تُحفظ تجزئته، ويُرسل عبر Meta WhatsApp Cloud API.
4. **التحقق من الرمز مركزياً على الخادم:**
   * يُرسل `{ purpose: 'recovery', phone, code }` إلى `POST /api/agency/verification/verify-otp`.
   * يتحقق الخادم وقاعدة البيانات ذرياً من التجزئة والصلاحية وعدد المحاولات (`<= 5`)، وعند النجاح يصدر تذكرة استعادة أحادية الاستخدام (`resetToken`) مرتبطة بـ `agency_id` وبغرض `recovery` فقط.
5. **السماح بتعيين PIN جديد مباشرة:**
   * تنتقل الواجهة إلى شاشة تعيين `PIN` جديد (مع تأكيد `PIN` وشروط الطول/التعقيد المعتمدة: 4 رموز فأكثر ويفضّل رفض الرموز الضعيفة الواضحة).
   * يُرسل `{ phone, resetToken, newPin }` إلى `POST /api/agency/recovery/reset-pin`.
6. **تحديث `pin_hash` وإبطال الجلسات السابقة:**
   * تتحقق الدالة الذرية في PostgreSQL من أن `resetToken` صالح ولم يُستهلك، وأن الوكالة ما زالت غير موقوفة.
   * تستهلك `resetToken`، وتحدّث `pin_hash = crypt(newPin, gen_salt('bf'))`، وتحدّث `phone_verified_at = COALESCE(phone_verified_at, NOW())`.
   * **تبطل جميع جلسات الوكالة السابقة فوراً:** `UPDATE public.agency_sessions SET revoked_at = NOW() WHERE agency_id = ... AND revoked_at IS NULL`.
   * *(خيار مدروس: توجيه الوكالة لتسجيل الدخول بالرمز الجديد فوراً لتأكيد حفظه، أو إصدار جلسة جديدة واحدة نظيفة بعد إبطال كل الجلسات السابقة).*
7. **تسجيل عملية الاسترجاع في سجل التدقيق:**
   * تسجيل الحدث في `public.audit_logs` بـ `actor_role = 'agency'`، `action = 'agency_pin_recovered_via_otp'`، مع `correlation_id` دون تسجيل أي `PIN` أو `OTP` داخل `details`.

---

## 7. تصميم قاعدة البيانات المقترح (ترحيل مستقبلي `0009_*`)

جميع التعديلات المقترحة متوافقة تماماً مع سلسلة الترحيلات `0001`–`0008` ومصممة لتضاف كترحيل تراكمي (`0009_agency_whatsapp_otp_verification.sql`) دون المساس ببيانات الوكالات أو الحجوزات القائمة.

### 7.1 تعديلات جدول `public.agencies`
* `phone_e164 TEXT`: رقم الهاتف بصيغة دولية موحدة (مثل `212612345678`) مع فهرس فريد `CREATE UNIQUE INDEX IF NOT EXISTS idx_agencies_phone_e164 ON public.agencies(phone_e164) WHERE phone_e164 IS NOT NULL;`.
* `phone_verified_at TIMESTAMPTZ`: طابع زمني يثبت التحقق التقني من ملكية الرقم عبر OTP (يبقى `NULL` للوكالات القديمة إلى أن تتحقق عبر الاستعادة أو إعادة تأكيد الرقم، ولا يؤثر على `verification_status`).
* `phone_verification_method TEXT`: مثل `'whatsapp_otp'` أو `'legacy_manual'`.
* `pin_updated_at TIMESTAMPTZ`: آخر وقت تم فيه تغيير أو استعادة الـ `PIN`.

> **قاعدة التوافق الخلفي:** تُسند للبيانات الحالية دالة تطبيع تملأ `phone_e164` للأرقام المغربية (`06/07/05` → `2126/2127/2125`) مع فحص مسبق لأي تعارض قبل تفعيل القيد الفريد.

### 7.2 جدول جديد: `public.agency_otp_challenges`
جدول خادمي بحت (مفعل عليه RLS مع **سحب كامل الصلاحيات من `anon, authenticated`**، بحيث لا يتعامل معه إلا `service_role`):

| العمود | النوع | الوصف |
|---|---|---|
| `id` | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` | معرف التحدي |
| `purpose` | `TEXT NOT NULL CHECK (purpose IN ('register', 'recovery', 'phone_change'))` | الغرض المحدد (عزل التحديات حسب السياق) |
| `phone_e164` | `TEXT NOT NULL` | الرقم الدولي المُطبّع |
| `agency_id` | `UUID REFERENCES public.agencies(id) ON DELETE CASCADE` | معرّف الوكالة في حالة `recovery` أو `phone_change` (`NULL` في `register`) |
| `otp_hash` | `TEXT NOT NULL` | تجزئة `HMAC-SHA256` للرمز المكون من 6 أرقام |
| `attempt_count` | `INTEGER NOT NULL DEFAULT 0` | عدد محاولات التحقق الفاشلة |
| `max_attempts` | `INTEGER NOT NULL DEFAULT 5` | الحد الأقصى للمحاولات |
| `delivery_status` | `TEXT NOT NULL DEFAULT 'pending'` | `pending` / `sent` / `delivered` / `failed` |
| `provider_message_id` | `TEXT` | معرف رسالة Meta (`wamid.*`) للمتابعة والتدقيق |
| `expires_at` | `TIMESTAMPTZ NOT NULL` | انتهاء صلاحية OTP (`NOW() + INTERVAL '5 minutes'`) |
| `verified_at` | `TIMESTAMPTZ` | وقت نجاح التحقق من OTP |
| `action_token_hash` | `TEXT UNIQUE` | تجزئة `SHA-256` لتذكرة الاستكمال (صالحة 10 دقائق، أحادية الاستخدام) |
| `action_token_expires_at` | `TIMESTAMPTZ` | انتهاء صلاحية تذكرة الاستكمال |
| `consumed_at` | `TIMESTAMPTZ` | وقت استهلاك التذكرة في التسجيل أو تعيين PIN (يمنع إعادة الاستخدام) |
| `request_ip` | `TEXT` | عنوان IP للمراقبة الأمنية |
| `correlation_id` | `TEXT` | معرف التتبع الموحد |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | وقت الإنشاء |

**فهارس مقترحة:**
* `idx_otp_challenges_active_phone` على `(phone_e164, purpose, created_at DESC) WHERE consumed_at IS NULL`
* `idx_otp_challenges_expires` على `(expires_at)` للتنظيف الدوري.
* فهرس فريد جزئي يضمن وجود تحدٍ نشط غير مستهلك واحد أو إبطال السابق تلقائياً عند طلب رمز جديد.

### 7.3 جدول جديد: `public.api_rate_limits` (تقييد موزع في PostgreSQL)
لحل فجوة الذاكرة المحلية في Serverless:

| العمود | النوع | الوصف |
|---|---|---|
| `rate_key` | `TEXT PRIMARY KEY` | مثل `otp_req:ip:...` أو `otp_req:phone:...` أو `otp_verify:phone:...` |
| `attempt_count` | `INTEGER NOT NULL DEFAULT 1` | عدد المحاولات في النافذة |
| `window_started_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | بداية النافذة الزمنية |
| `blocked_until` | `TIMESTAMPTZ` | وقت انتهاء الحظر المؤقت |
| `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | آخر تحديث |

* دالة ذرية `check_and_increment_rate_limit(p_key, p_max, p_window_sec, p_block_sec)` محصورة بـ `service_role`.

### 7.4 الدوال المقترحة (RPCs محصورة بـ `service_role`)
1. `normalize_moroccan_phone_e164(p_phone TEXT) RETURNS TEXT` (`IMMUTABLE` — تطبيع قطعي لأرقام المغرب مثل `06/07/05` و`+212`/`00212` و`212`).
2. `agency_prepare_otp_challenge(...)`: تتحقق من الغرض وحالة الوكالة (عدم التكرار عند `register`، ورفض `suspended` بصمت عند `recovery`) وتُبطل التحديات السابقة وتُدرج التحدي الجديد.
3. `agency_verify_otp_challenge(...)`: تقفل الصف (`FOR UPDATE`)، تفحص الصلاحية و`attempt_count < max_attempts`، تقارن `otp_hash`، وعند النجاح تُخزّن `action_token_hash` وتوسم `verified_at`.
4. `register_agency_verified(...)`: تتحقق من `action_token_hash` واستهلاكه (`consumed_at IS NULL` و`purpose = 'register'` وتطابق `phone_e164`) داخل معاملة ذرية واحدة مع إنشاء الوكالة وجلسة `agency_sessions` وتسجيل `audit_logs`. (وتبقى `register_agency_by_phone` معطلة أو محصورة بمرحلة الانتقال قبل الإيقاف التام).
5. `agency_complete_pin_recovery(...)`: تقفل صف التحدي وصف الوكالة (`FOR UPDATE`)، تتأكد أن الوكالة غير موقوفة، تستهلك `action_token_hash` (`consumed_at = NOW()`)، تحدّث `pin_hash` و`pin_updated_at`، تبطل كل `agency_sessions` السابقة، وتسجل في `audit_logs`.
6. توسيع `expire_stale_pending_bookings` (`0006`) لتنظيف `agency_otp_challenges` المنتهية (مثلاً الأقدم من 24 ساعة) و`api_rate_limits` المنتهية.

---

## 8. واجهات API المستقبلية

تعمل جميع المسارات الجديدة تحت `/api/agency/*` عبر نفس تجريد `src/server/http.ts` و`server.ts` + `api/**/*.ts`:

| المسار | Method | الحماية | المدخلات الأساسية | المخرجات والسلوك |
|---|---|---|---|---|
| `/api/agency/verification/request-otp` | `POST` | CSRF + Rate Limit (IP + Phone) | `{ purpose: 'register' \| 'recovery', phone }` | يطبّع الهاتف، يولّد OTP، ويرسل عبر Meta. في `recovery` يعيد رسالة موحدة لا تكشف وجود الحساب. |
| `/api/agency/verification/verify-otp` | `POST` | CSRF + Rate Limit (IP + Phone + Challenge) | `{ purpose, phone, code }` | يتحقق من الرمز (6 أرقام)، ويسجل الفشل/الحظر، وعند النجاح يعيد `{ ok: true, verificationToken, expiresInSeconds: 600 }`. |
| `/api/agency/auth` *(تطوير)* | `POST` | CSRF + Rate Limit | في `register`: يضاف `verificationToken` | يتطلب `verificationToken` صالح لـ `register`؛ أما `login` فيبقى برقم الهاتف و`PIN` دون تغيير. |
| `/api/agency/recovery/reset-pin` | `POST` | CSRF + Rate Limit | `{ phone, resetToken, newPin }` | يتحقق من `resetToken` أحادي الاستخدام، يحدث `pin_hash`، يبطل الجلسات السابقة، ويسجل التدقيق. |
| `/api/webhooks/whatsapp` *(اختياري)* | `GET`/`POST` | Verify Token (`GET`) + توقيع `X-Hub-Signature-256` (`POST`) | أحداث Meta (`statuses`: `sent`/`delivered`/`failed`) | يحدث `delivery_status` في `agency_otp_challenges` لرصد فشل التسليم أو الحظر دون كشف PII. |

> **تحديث مستقبلي للملف الشخصي:** عند تعديل رقم الهاتف من داخل إعدادات الوكالة (`update_profile`) في مرحلة لاحقة، يُشترط أيضاً التحقق من ملكية الرقم الجديد بـ `purpose: 'phone_change'` قبل استبدال `phone_e164`.

---

## 9. التكامل مع Meta WhatsApp Cloud API

لا يُفترض أن حساب Meta جاهز أو أن الخدمة مجانية؛ يتطلب التكامل المباشر مع **Meta Cloud API** استيفاء المتطلبات والقيود التالية مسبقاً:

### 9.1 متطلبات إعداد Meta Business واعتماد الرقم
1. **حساب Meta Business Portfolio موثّق (Business Verification):**  
   يتطلب إرسال قوالب المصادقة على نطاق إنتاجي توثيق النشاط التجاري القانوني (السجل التجاري / الوثائق الرسمية للشركة المشغلة لمنصة Karya) في Meta Business Manager.
2. **تطبيق في Meta Developers (`developers.facebook.com`):**  
   إضافة منتج **WhatsApp** وربطه بحساب WhatsApp Business Account (WABA).
3. **رقم هاتف مخصص ومعتمد لـ WhatsApp Business API:**  
   * يجب أن يكون رقماً حقيقياً قادراً على استقبال SMS أو مكالمة تحقق من Meta.
   * **قيد صارم:** يجب ألا يكون الرقم مستخدماً حالياً في تطبيق WhatsApp العادي أو WhatsApp Business App (أو يجب حذفه من التطبيق قبل تسجيله في Cloud API).
   * اعتماد اسم العرض التجاري (`Display Name`) باسم المنصة (`Karya`) ليظهر للمستخدمين بوثوقية.
4. **وسيلة دفع صالحة (Payment Method) مرتبطة بحساب WABA:**  
   إضافة بطاقة بنكية دولية (أو وسيلة دفع معتمدة من Meta تدعم المدفوعات بالعملة الأجنبية في المغرب/الشركة) في إعدادات الفوترة داخل Meta Business، وإلا سيتوقف إرسال قوالب `Authentication` بمجرد تجاوز حدود الاختبار أو عدم توفر وسيلة دفع فعالة.
5. **رمز وصول دائم لنظام الخادم (`System User Access Token`):**  
   إنشاء **System User** داخل Meta Business Manager بصلاحيات `whatsapp_business_messaging` و`whatsapp_business_management` بدلاً من رموز الاختبار المؤقتة (التي تنتهي كل 24 ساعة).

### 9.2 قوالب المصادقة المطلوبة (`Authentication Templates`)
* تشترط Meta استخدام قوالب من فئة **`AUTHENTICATION`** حصراً لإرسال رموز OTP (يُرفض إرسال OTP داخل قوالب `MARKETING` أو `UTILITY`).
* **مواصفات القالب المقترح (`karya_agency_otp_ar` أو `karya_agency_otp_fr`):**
  * يستخدم صيغة Meta القياسية المسبقة للقوالب الأمنية (مثال: `{{1}} هو رمز التحقق الخاص بك في منصة Karya. صالح لمدة 5 دقائق. لا تشاركه مع أي شخص.`).
  * يدعم زر **Copy Code (نسخ الرمز)** في تطبيق WhatsApp لتسهيل الإدخال على الهاتف وتقليل أخطاء النسخ.
  * يخضع القالب لموافقة Meta الآلية/البشرية قبل استخدامه في الإنتاج، ولا يُسمح بتغيير نصه ديناميكياً خارج متغير الرمز `{{1}}`.

### 9.3 آلية الإرسال والتحقق
* يرسل الخادم طلب `POST https://graph.facebook.com/v21.0/{WHATSAPP_PHONE_NUMBER_ID}/messages` مع ترويسة `Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}` ونوع `template` من فئة `authentication` ومعامل المعاملات `{{1}}`.
* يتم التحقق من الرمز محلياً داخل خادم Karya وقاعدة بيانات Supabase (وليس عبر Meta؛ فدور Meta ينحصر في إيصال الرسالة للرقم).
* مهلة الاتصال (`fetch timeout` مثل 8–10 ثوانٍ) مع معالجة أخطاء Meta (مثل رقم غير مسجل في WhatsApp `#131026` أو `#131047` أو تجاوز حد الإرسال `#130429` أو خلل الفوترة `#131042`).

### 9.4 Webhooks (الحاجة وضبط الأمان)
* **هل هي إلزامية للتحقق من الرمز؟** لا؛ لأن التحقق من OTP يتم بين المتصفح وخادم Karya.
* **لماذا يُنصح بها لاحقاً؟** لأن Meta قد ترجع `200 OK` عند قبول الطلب ثم تفشل في تسليم الرسالة لاحقاً (مثلاً: الرقم لا يملك حساب WhatsApp). استقبال Webhook (`statuses`) يسمح برصد حالات `failed` وتحديث `delivery_status` وتنبيه المستخدم أو الإدارة مبكراً.
* **متطلباتها:** التحقق من `HUB_VERIFY_TOKEN` في طلب `GET`، والتحقق الإلزامي من التوقيع المشفّر `X-Hub-Signature-256` باستخدام `WHATSAPP_APP_SECRET` عبر `crypto.timingSafeEqual` في طلبات `POST`.

### 9.5 متغيرات البيئة المطلوبة (على الخادم فقط — بدون بادئة `VITE_`)
* `WHATSAPP_CLOUD_API_VERSION` (مثلاً `v21.0`)
* `WHATSAPP_PHONE_NUMBER_ID`
* `WHATSAPP_BUSINESS_ACCOUNT_ID`
* `WHATSAPP_ACCESS_TOKEN` (رمز System User الدائم)
* `WHATSAPP_OTP_TEMPLATE_NAME` (مثل `karya_agency_otp_ar`)
* `WHATSAPP_OTP_TEMPLATE_LANG` (مثل `ar` أو `fr`)
* `WHATSAPP_APP_SECRET` (لتوقيع Webhooks)
* `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
* `OTP_PEPPER_SECRET` (سر مستقل لتجزئة رموز OTP وتذاكر التحقق)
* `AGENCY_SESSION_SECRET` (موصى بفصله عن `ADMIN_SESSION_SECRET`)
* `AGENCY_OTP_ENABLED` / `AGENCY_OTP_RECOVERY_ENABLED` (مفاتيح تفعيل مرحلية)

---

## 10. المتطلبات الأمنية (Security Specifications)

| المتطلب الأمني | آلية التنفيذ الإلزامية في التصميم |
|---|---|
| **طول وصلاحية OTP** | 6 أرقام عشوائية مولّدة بـ `crypto.randomInt(100000, 1000000)`، بصلاحية صارمة **5 دقائق** (`300 ثانية`) من وقت الإنشاء. |
| **استخدام لمرة واحدة** | إبطال التحدي فور التحقق الناجح أو استهلاك `action_token_hash` فور إتمام التسجيل أو تعيين الـ `PIN` عبر `consumed_at IS NULL` داخل معاملة `FOR UPDATE`. |
| **عدم تخزين OTP صريحاً** | يُخزن في القاعدة `otp_hash = HMAC-SHA256(OTP_PEPPER_SECRET, challengeId + ':' + phoneE164 + ':' + purpose + ':' + otp)`، وتُقارن التجزئة بالزمن الثابت (`timingSafeEqual`). |
| **تحديد المحاولات (Rate Limiting)** | • طلب OTP: بحد أقصى 3 طلبات لكل رقم خلال 15 دقيقة (وفاصل إعادة إرسال `cooldown` لا يقل عن 60 ثانية)، و10 طلبات لكل IP خلال 15 دقيقة.<br>• التحقق من OTP: بحد أقصى 5 محاولات خاطئة لكل تحدٍ (وبحد أقصى 10 محاولات لكل IP خلال 15 دقيقة).<br>• التخزين في جدول `api_rate_limits` في PostgreSQL لضمان الفعالية على Vercel Serverless. |
| **منع إعادة الاستخدام والربط بالسياق** | ربط التحدي وتذكرة الإتمام بـ `purpose` (`register` لا يُقبل في `recovery` والعكس) وبـ `phone_e164`؛ وتُحفظ تجزئة التذكرة (`action_token_hash`) لاستهلاكها مرة واحدة فقط. |
| **حماية واجهات API** | تطبيق `verifyCsrfProtection(req)` (`X-Requested-With` / مطابقة `Origin`)، ترويسات `getCorrelationId`، رفض الحمولات غير الصالحة، ومنع أي وصول مباشر من المتصفح إلى `agency_otp_challenges`. |
| **عدم كشف الحسابات عند الاستعادة** | في `purpose = 'recovery'`، يعيد `/request-otp` نفس الرسالة العامة سواء كان الرقم موجوداً أو غير موجود أو موقوفاً، مع ضبط السلوك الزمني قدر الإمكان لمنع فحص الأرقام (`Phone Enumeration`). |
| **إدارة أسرار Meta على الخادم فقط** | جميع متغيرات `WHATSAPP_*` و`OTP_PEPPER_SECRET` تُقرأ من `process.env` على الخادم فقط؛ يُمنع ظهورها في `VITE_*` أو في أي رسالة خطأ أو سجل تدقيق. |
| **سجل التدقيق (`audit_logs`)** | تسجيل أحداث: `agency_otp_requested`، `agency_otp_verified`، `agency_otp_failed`، `agency_otp_blocked_rate_limit`، `agency_recovery_blocked_suspended`، `agency_pin_recovered_via_otp`، `agency_registered_via_otp` مع `correlation_id` دون أي أسرار أو رموز. |
| **عدم تجاوز التعليق أو الحظر** | منع استعادة الحساب الموقوف (`verification_status = 'suspended'` أو `restriction_level = 'suspended'`) على مستوى كلٍ من `AgencyVerificationService` ودوال PostgreSQL الذرية. |
| **فصل ملكية الهاتف عن الاعتماد التجاري** | `phone_verified_at` يثبت حيازة الهاتف فقط؛ ويبقى `verification_status` عند التسجيل `'pending'` ولا يُرفع إلى `'verified'` إلا عبر `admin_verify_agency`. |

---

## 11. خطة التنفيذ المرحلية (Incremental Roadmap)

تُنفذ المراحل بشكل تراكمي مستقل دون كسر مسار الدخول الحالي أو قاعدة البيانات القائمة:

### المرحلة 0: التحضير التنظيمي والاعتماد الإداري (Prerequisites & Meta Onboarding)
* **الهدف:** استيفاء المتطلبات الإدارية والقانونية والتقنية لدى Meta قبل كتابة أي سطر كود إنتاجي.
* **المكونات المتأثرة:** حساب Meta Business Portfolio، رقم هاتف مخصص للمنصة، إعدادات الاستضافة (`.env` على Vercel/الخادم).
* **التغييرات المطلوبة:** توثيق الشركة في Meta، ربط رقم WhatsApp Business، إضافة وسيلة دفع، إنشاء System User Token دائم، واعتماد قالب `Authentication`.
* **ترحيلات قاعدة البيانات:** لا يوجد.
* **الاعتماديات السابقة:** توفر الوثائق القانونية للمشروع، رقم هاتف نظيف غير مرتبط بواتساب شخصي، وبطاقة دفع دولية.
* **المخاطر:** تأخر مراجعة Meta Business Verification أو رفض القالب إذا لم يطابق صيغة `Authentication` القياسية.
* **الاختبارات المطلوبة:** إرسال رسالة قالب تجريبية من Meta Graph API Explorer / `curl` إلى رقم مغربي والتحقق من وصولها.
* **معايير قبول الإنجاز:** وصول رسالة `Authentication` حية بالرمز إلى رقم `+212` وحالة `System User Token` فعالة دون أخطاء فوترة.
* **تقدير الجهد والتكلفة:** منخفض تقنياً (2–4 أيام عمل إداري/انتظار مراجعة Meta)؛ التكلفة المباشرة: ثمن الشريحة المخصصة + رسوم الرسائل التجريبية (< $5).

### المرحلة 1: التحصين المسبق وتوحيد التطبيع (Database & Security Groundwork)
* **الهدف:** إعداد البنية التحتية في PostgreSQL لدعم صيغة `E.164`، قيود المعدل الموزعة، وجدول تحديات OTP، وفصل أسرار الجلسات.
* **الملفات والمكونات المتأثرة:** `supabase/migrations/0009_*` (مقترح)، `src/server/security.ts`، `.env.example`.
* **التغييرات المطلوبة:**
  * إضافة دالة `normalize_moroccan_phone_e164` وأعمدة `phone_e164` و`phone_verified_at` و`phone_verification_method` و`pin_updated_at` في `agencies`.
  * إنشاء `agency_otp_challenges` و`api_rate_limits` مع RLS صارم وسحب صلاحيات `anon, authenticated`.
  * إضافة `OTP_PEPPER_SECRET` وفصل `AGENCY_SESSION_SECRET` عن `ADMIN_SESSION_SECRET` (مع إلزام وجودهما في الإنتاج).
  * توحيد سحب صلاحيات `register_agency_by_phone` و`login_agency_by_phone` من `authenticated` أيضاً (حصرها بـ `service_role`).
* **الاعتماديات السابقة:** مراجعة الأرقام الموجودة في `public.agencies` لضمان خلوها من تعارضات التطبيع إلى `E.164`.
* **المخاطر:** احتمال وجود رقمين في البيئة الحية بصيغتين مختلفتين (`06...` و`+2126...`) يمنع إنشاء الفهرس الفريد حتى يتم تنظيفهما.
* **الاختبارات المطلوبة:** اختبارات SQL على الترحيل الجديد (`supabase/test/06_*`) واختبارات وحدة لدالة التطبيع وحساب التجزئة.
* **معايير قبول الإنجاز:** تطبيق الترحيل بنجاح دون كسر أي من الاختبارات الـ 22 الحالية في `vitest` أو الاختبارات الـ 5 في `supabase/test/`.
* **تقدير الجهد والتكلفة:** متوسط (2–3 أيام تطوير واختبار)؛ لا توجد تكلفة تشغيلية إضافية.

### المرحلة 2: بناء `AgencyVerificationService` ومزود Meta على الخادم
* **الهدف:** تنفيذ منطق توليد OTP وتجزئته والتحقق منه وتكامل Meta Cloud API (مع دعم وضع Sandbox/Mock معزول للاختبارات المحلية غير الإنتاجية).
* **الملفات والمكونات المتأثرة:** `src/server/agencyVerificationService.ts` (جديد)، `src/server/whatsappProvider.ts` (جديد)، `api/agency/verification/request-otp.ts` (جديد)، `api/agency/verification/verify-otp.ts` (جديد)، `server.ts`.
* **التغييرات المطلوبة:** تطبيق منطق `requestOtp` و`verifyOtp`، حماية CSRF، Rate Limiting الموزع في القاعدة، وربط Cron التنظيف.
* **ترحيلات قاعدة البيانات:** دوال RPC للتحدي والتحقق ضمن `0009` أو `0010`.
* **الاعتماديات السابقة:** إتمام المرحلتين 0 و1.
* **المخاطر:** تأخر استجابة Graph API في بيئة Serverless أو أخطاء تنسيق القالب.
* **الاختبارات المطلوبة:** اختبارات وحدة وتكامل لـ OTP (الصلاحية 5 دقائق، 5 محاولات، الاستخدام الواحد، عدم كشف الحسابات في `recovery`، رفض الموقوفين).
* **معايير قبول الإنجاز:** اجتياز اختبارات طلب والتحقق من OTP على بيئة معاينة (`Staging`) مع وصول فعلي عبر WhatsApp.
* **تقدير الجهد والتكلفة:** متوسط إلى عالٍ (3–4 أيام تطوير).

### المرحلة 3: مسار استعادة الحساب الذاتية عبر WhatsApp OTP (أولوية تشغيلية)
* **الهدف:** إطلاق مسار استعادة `PIN` الذاتي عبر OTP، ثم إزالة المسار اليدوي الاعتيادي وفق سياسة الانتقال.
* **الملفات والمكونات المتأثرة:** `src/server/agencyHandlers.ts`، `api/agency/recovery/reset-pin.ts` (جديد)، `src/components/AgencyPortal.tsx`، `docs/karya-technical-references/04_API_REFERENCE.md`.
* **التغييرات المطلوبة:**
  * إضافة نقطة `/api/agency/recovery/reset-pin` ودالة `agency_complete_pin_recovery`.
  * تحديث واجهة «نسيت الرمز السري؟» في `AgencyPortal.tsx` بمسار: إدخال الهاتف → إدخال OTP → تعيين `PIN` جديد.
  * تقييد `admin_reset_agency_pin` في `AdminConsole.tsx` لتتطلب سبباً إدارياً استثنائياً (بعد اعتماد الإنتاج).
* **ترحيلات قاعدة البيانات:** دالة `agency_complete_pin_recovery` (ضمن `0009`/`0010`).
* **الاعتماديات السابقة:** المرحلة 2 تعمل بثبات في Staging.
* **المخاطر:** عدم وصول رسالة واتساب لوكالة رقمها غير مشترك في واتساب (تُعالج عبر مسار دعم استثنائي موثق).
* **الاختبارات المطلوبة:** اختبار E2E كامل للاستعادة: إبطال الجلسات القديمة، فشل الدخول بالـ PIN القديم، نجاح الدخول بالـ PIN الجديد، ورفض استعادة وكالة `suspended`.
* **معايير قبول الإنجاز:** استعادة ذاتية كاملة خلال أقل من 60 ثانية، وإبطال فوري للجلسات القديمة، وتسجيل الحدث في `audit_logs`.
* **تقدير الجهد والتكلفة:** متوسط (2–3 أيام تطوير واختبار).

### المرحلة 4: إلزام التحقق من الهاتف عند تسجيل الوكالات الجديدة + Webhook التتبع
* **الهدف:** تفعيل التحقق الإلزامي عبر WhatsApp OTP في تدفق تسجيل الوكالات الجديدة، وإضافة Webhook لمراقبة التسليم.
* **الملفات والمكونات المتأثرة:** `src/server/agencyHandlers.ts`، `src/components/AgencyPortal.tsx`، `api/webhooks/whatsapp.ts` (جديد)، `server.ts`.
* **التغييرات المطلوبة:**
  * تعديل نموذج التسجيل في `AgencyPortal.tsx` إلى خطوتين واضحتين (التحقق من الهاتف ← إكمال بيانات الوكالة والشروط).
  * تحديث `POST /api/agency/auth` (`mode: 'register'`) لاستخدام `register_agency_verified` واشتراط `verificationToken` صالح.
  * إضافة `/api/webhooks/whatsapp` مع فحص `X-Hub-Signature-256`.
  * تحديث الوثائق الرسمية (`04_API_REFERENCE.md`، `05_DATABASE_AND_MIGRATIONS.md`، `AGENCY_OUTREACH_PLAN.md`) بعد الإطلاق.
* **ترحيلات قاعدة البيانات:** إضافة دعم `phone_change` لاحقاً عند تحديث الملف الشخصي.
* **الاعتماديات السابقة:** نجاح المرحلة 3 في الإنتاج.
* **المخاطر:** احتكاك بسيط في تسجيل الوكالات إذا تأخرت رسالة OTP (يُخفف بزر نسخ الرمز وتوضيح إعادة الإرسال بعد 60 ثانية).
* **الاختبارات المطلوبة:** منع التسجيل بدون `verificationToken`، منع إعادة استخدام نفس التذكرة، منع تسجيل رقمين متطابقين بصيغ مختلفة (`06...` و`+2126...`)، وبقاء حالة الوكالة `'pending'`.
* **معايير قبول الإنجاز:** 100% من الوكالات الجديدة تمتلك `phone_verified_at` موثقاً، مع عدم تأثر دخول الوكالات المسجلة مسبقاً.
* **تقدير الجهد والتكلفة:** متوسط (3–4 أيام تطوير واختبار).

---

## 12. التكلفة والاعتماديات

### 12.1 تقدير التكلفة الشهرية (وفق حجم أقل من 100 وكالة جديدة شهرياً)
تعتمد Meta WhatsApp Cloud API تسعيراً لكل رسالة مصادقة مسلّمة (`Authentication Template`) وفق السوق المستهدف (المغرب `+212`):
* **التسعيرة المرجعية المحلية في المغرب:** تقريباً **`$0.0230 USD`** لكل رسالة `Authentication` مسلّمة (ضمن الشريحة الأولى: 1 – 300,000 رسالة/شهر)، و**`$0`** رسوم اشتراك شهرية عند التكامل المباشر مع **Meta Cloud API** دون وسطاء (BSPs). *(تنبيه: في حال تصنيف الحساب خارج المغرب وتجاوز عتبات التراسل الدولي الكبيرة لدى Meta، قد تطبق تسعيرة Authentication-International الأعلى، لذا يجب إعداد ملف النشاط التجاري داخل المغرب).*

#### أ. تكاليف تسجيل الوكالات الجديدة (< 100 وكالة / شهر)
* بافتراض **100 وكالة جديدة شهرياً**، وبمعدل **1.2 رسالة OTP** لكل تسجيل (لاحتساب 20% إعادة إرسال):
  * العدد الشهري ≈ `120 رسالة`.
  * التكلفة الشهرية للتسجيل ≈ `120 × $0.0230` = **`$2.76 USD / شهر`** (نحو **28 درهماً مغربياً شهرياً**).

#### ب. تكاليف عمليات استعادة الحساب (محسوبة بصورة منفصلة)
* بافتراض احتياج **15% من الوكالات النشطة** لاستعادة الـ `PIN` شهرياً (مثلاً على قاعدة 100–300 وكالة نشطة = 15 إلى 45 عملية استعادة)، وبمعدل **1.3 رسالة OTP** للعملية:
  * عند 20 عملية استعادة/شهر (`26 رسالة`): **`$0.60 USD / شهر`** (~6 دراهم).
  * عند 50 عملية استعادة/شهر (`65 رسالة`): **`$1.50 USD / شهر`** (~15 درهماً).
  * حتى عند **200 عملية استعادة/شهر** (`260 رسالة`): **`$5.98 USD / شهر`** (~60 درهماً).

#### ج. الإجمالي التقديري الشهري عند التشغيل الكامل (التسجيل + الاستعادة)
* يتراوح إجمالي رسوم Meta لمرحلة الانطلاق (< 100 وكالة جديدة + استعادة حسابات) بين **`$3.50` و`$8.75 USD` شهرياً** (~35 إلى 90 درهماً مغربياً)، بشرط التكامل المباشر مع Meta Cloud API دون وسيط يفرض اشتراكاً شهرياً.
* **تكاليف غير متكررة / تشغيلية مساندة:** اقتناء رقم هاتف مخصص للنشاط، واستيفاء متطلبات التوثيق التجاري وبطاقة الدفع.

### 12.2 الاعتماديات الواجب توفيرها قبل البدء بالتنفيذ
1. حساب Meta Business موثّق بالوثائق القانونية للشركة.
2. رقم هاتف مخصص ونظيف (غير مربوط بحساب واتساب حالي) مفعّل على WABA.
3. وسيلة دفع دولية نشطة على Meta Business Portfolio.
4. قالب `Authentication` معتمد من Meta باللغة العربية و/أو الفرنسية.
5. تنظيف ومطابقة أرقام الهواتف الحالية في `public.agencies` إلى صيغة `E.164`.
6. متغيرات البيئة الجديدة (`WHATSAPP_*`, `OTP_PEPPER_SECRET`, `AGENCY_SESSION_SECRET`) في بيئة الخادم.

---

## 13. الاختبارات ومعايير القبول (Testing & Acceptance Criteria)

### 13.1 مصفوفة الاختبارات المطلوبة عند التنفيذ المستقبلي
1. **اختبارات وحدة السياسة والأمان (`Vitest`):**
   * تطبيع الأرقام المغربية (`06...`, `07...`, `+212...`, `00212...`, مسافات وشرطات) إلى `212...` ورفض الأرقام غير الصالحة.
   * التحقق من توليد OTP من 6 أرقام، تجزئته بـ `HMAC`، ومنع قبول التحدي بعد 5 دقائق أو بعد 5 محاولات خاطئة.
   * منع إعادة استخدام `verificationToken` أو `resetToken`، ومنع استخدام تذكرة `register` في `recovery` والعكس.
2. **اختبارات قاعدة البيانات (`supabase/test/06_*`):**
   * فحص RLS على `agency_otp_challenges` و`api_rate_limits` والتأكد من أن `anon` و`authenticated` لا يملكان أي صلاحية قراءة أو تنفيذ عليهما.
   * فحص التزامن الذري: محاولتان متزامنتان لاستهلاك نفس التذكرة (`register` أو `reset-pin`) تنجح واحدة فقط وترفض الثانية.
   * إثبات أن التسجيل عبر OTP يترك `verification_status = 'pending'` دائماً.
   * إثبات أن استعادة الحساب تبطل جميع `agency_sessions` النشطة للوكالة وتمنع حسابات `suspended`.
3. **اختبارات تكامل API (`Staging E2E`):**
   * عدم كشف وجود الحساب في `/request-otp` عند `purpose = 'recovery'` (تطابق الرد وحالة HTTP بين رقم مسجل، ورقم غير مسجل، ووكالة موقوفة).
   * التحقق من بقاء دخول الوكالات الحالية (`phone + PIN`) وسائر مسارات `/api/agency/data` و`/api/agency/action` تعمل دون أي تعطل.

### 13.2 معايير القبول النهائية للانتقال للإنتاج
* [ ] نجاح 100% من الاختبارات الحالية (`vitest` + `supabase/test/01..05`) + الاختبارات الجديدة دون تراجع.
* [ ] وصول رسالة OTP فعلية عبر Meta Cloud API لرقم مغربي وإتمام تسجيل وكالة جديدة بحالة `pending`.
* [ ] إتمام استعادة `PIN` ذاتياً لوكالة نشطة وإبطال جلساتها القديمة فوراً.
* [ ] التأكد من خلو المتصفح من أي رمز `OTP` أو `PIN` أو سر `WHATSAPP_*`.
* [ ] التحقق من تسجيل جميع محاولات التحقق والاستعادة في `audit_logs` مع `correlation_id`.

---

## 14. المخاطر والبدائل (Risks & Fallbacks)

### 14.1 المخاطر المحتملة
| الخطر | الأثر | خطة التخفيف |
|---|---|---|
| **تأخر أو تعثر توثيق Meta Business** | تأجيل إطلاق نظام OTP بالكامل. | البدء بالتوثيق الإداري في المرحلة 0 قبل أي برمجة، والإبقاء على مسار التسجيل والاستعادة الحاليين عاملين أثناء الانتظار. |
| **رقم هاتف الوكالة غير مرتبط بحساب WhatsApp** | فشل وصول رمز التحقق عبر WhatsApp. | توضيح اشتراط وجود واتساب نشط على الرقم في الواجهة، ورصد أخطاء Meta (`#131026`) عبر Webhook/الاستجابة، وتوفير بديل SMS في حال التكرار. |
| **هجمات استنزاف الرصيد (SMS/OTP Pumping)** | استهلاك غير مبرر لرصيد رسائل Meta. | Rate Limit صارم لكل IP ولكل رقم في PostgreSQL (`api_rate_limits`)، فاصل 60 ثانية بين الإعادات، فحص صيغة الهاتف المغربي مسبقاً، ومراقبة تنبيهات الإنفاق في Meta. |
| **تجاوز أعداد المحاولات في Serverless** | فشل Rate Limit المعتمد على الذاكرة. | نقل عدادات OTP إلى PostgreSQL (`api_rate_limits`) في المرحلة 1 قبل تفعيل أي نقطة OTP. |
| **حالات تغيير رقم هاتف الوكالة أو فقدان الشريحة** | تعذر الاستعادة الذاتية عبر OTP. | إبقاء مسار إداري استثنائي مقيد في `AdminConsole` يتطلب توثيق الهوية والسجل التجاري وتسجيل السبب في `audit_logs`. |

### 14.2 البدائل المستقبلية في حال تعذر WhatsApp
بفضل عزل طبقة الإرسال خلف واجهة موحدة (`whatsappProvider` / `OtpDeliveryChannel`)، يمكن مستقبلاً استبدال القناة أو إضافة قناة احتياطية (`Fallback`) دون تعديل منطق `AgencyVerificationService` أو واجهات الوكالات:
1. **البديل الأول (SMS محلي / دولي عبر مزود Gateway مثل Twilio أو Vonage أو مزود اتصالات مغربي):**  
   * **المزايا:** لا يشترط تثبيت تطبيق WhatsApp على رقم الوكالة.  
   * **القيود:** تكلفة الرسالة للمغرب عبر SMS الدولي أعلى غالباً من WhatsApp Authentication (`~$0.05–$0.12+` للرسالة)، مع احتمالية تأخر التسليم أو تصفية المرسل (`Sender ID`).
2. **البديل الثاني (الاعتماد المزدوج: WhatsApp أولاً ثم SMS كاحتياطي عند فشل التسليم `#131026`):**  
   * يجمع بين انخفاض تكلفة WhatsApp وسرعة وصوله في السوق المغربي، مع ضمان شمولية الوصول للوكالات التي تستخدم رقماً ثابتاً أو خطاً بدون واتساب.
3. **البديل الثالث (البقاء المرحلي على التدخل الإداري الموثق):**  
   * في حال تعذر Meta Business Verification تماماً في مرحلة مبكرة، يبقى النظام الحالي (الدخول بالهاتف و`PIN` مع التحقق الإداري) قيد التشغيل الآمن دون تعطيل إطلاق المنصة.

---

## 15. قائمة ما تم إنجازه وما لم يتم إنجازه

### أ. ما تم إنجازه في هذه المهمة (الدراسة والتخطيط فقط)
* [x] مراجعة شاملة للكود الفعلي (`AgencyPortal.tsx`, `AdminConsole.tsx`, `agencyHandlers.ts`, `adminHandlers.ts`, `security.ts`, `supabaseAdmin.ts`, `server.ts`, `karya.ts`).
* [x] مراجعة ترحيلات قاعدة البيانات الفعلية (`0001`–`0008`) والاختبارات الآلية (`karyaPolicyAndSecurity.test.ts`).
* [x] تحديد الفجوات الفعلية (تطبيع `E.164`، Rate Limiting الموزع، فصل `phone_verified_at` عن `verification_status`، وسياسة الاستعادة الحالية).
* [x] إعداد التصور المعماري الكامل لـ `AgencyVerificationService` وتدفقَي التسجيل والاستعادة عبر **WhatsApp OTP (Meta Cloud API)**.
* [x] توثيق سياسة استبدال آلية استرجاع `PIN` الحالية والانتقال التدريجي الآمن.
* [x] إعداد خطة تنفيذ مرحلية (المراحل 0–4) وتقدير التكاليف والاعتماديات والمخاطر والبدائل.
* [x] إنشاء هذه الوثيقة (`13_FUTURE_IMPLEMENTATION_ROADMAP.md`) وربطها بفهرس المراجع [`00_INDEX.md`](./00_INDEX.md).

### ب. ما لم يتم إنجازه (خارج نطاق هذه المهمة عمداً)
* [ ] لم يتم تعديل أي ملف برمجي في `src/` أو `api/` أو `server.ts`.
* [ ] لم يتم إنشاء أو تعديل أي ترحيل SQL في `supabase/migrations/` أو اختبارات في `supabase/test/`.
* [ ] لم يتم تعديل أي واجهة مستخدم في `AgencyPortal.tsx` أو `AdminConsole.tsx`.
* [ ] لم يتم تعديل `.env.example` أو ربط حساب Meta Business أو إنشاء قوالب WhatsApp.
* [ ] لم يتم إزالة مسار استعادة `PIN` اليدوي الحالي (يظل نشطاً حتى تنفيذ المراحل 0–3 واعتمادها).

---

## الوثائق المرتبطة في المرجع
* [`00_INDEX.md`](./00_INDEX.md) — الفهرس العام لوثائق Karya.
* [`01_ENGINEERING_GOLDEN_RULES.md`](./01_ENGINEERING_GOLDEN_RULES.md) — القواعد الهندسية الأساسية والسيادة لقاعدة البيانات.
* [`03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md`](./03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md) — البنية الهندسية الحالية.
* [`04_API_REFERENCE.md`](./04_API_REFERENCE.md) — مرجع نقاط `/api/*` الحالية (14 نقطة).
* [`05_DATABASE_AND_MIGRATIONS.md`](./05_DATABASE_AND_MIGRATIONS.md) — جداول PostgreSQL والترحيلات `0001`–`0008`.
* [`06_SECURITY_AND_INVARIANTS.md`](./06_SECURITY_AND_INVARIANTS.md) — الضوابط الأمنية وRLS وحجب PII.
* [`08_BUILD_PHASES_AND_READINESS.md`](./08_BUILD_PHASES_AND_READINESS.md) — حالة الجاهزية الحالية قبل التنفيذ المستقبلي.
