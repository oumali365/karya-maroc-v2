# دليل بيئة قاعدة البيانات Supabase — منصة Karya

يحتوي هذا المجلد (`supabase/`) على جميع المكونات البرمجية المسؤولة عن بناء، وتهيئة، وتأمين، واختبار قاعدة بيانات منصة **Karya** (PostgreSQL / Supabase).

---

## 📁 هيكل المجلد

```text
supabase/
├── migrations/                             # ملفات الترحيل الهيكلية المرتبة زمنياً (0001 - 0008)
│   ├── 0001_extensions_and_core_tables.sql
│   ├── 0002_triggers_and_lifecycle_engine.sql
│   ├── 0003_rls_and_storage_hardening.sql
│   ├── 0004_public_and_customer_rpcs.sql
│   ├── 0005_agency_session_and_admin_rpcs.sql
│   ├── 0006_realtime_and_cron_jobs.sql
│   ├── 0007_financial_hardening.sql
│   └── 0008_security_and_rls_verification.sql
├── seed.sql                                # بيانات التأسيس الأولية (المدن، إعدادات المنصة، بنوك التحويل، الكتالوج، الوكالات التجريبية)
├── test/                                   # حزمة اختبارات التحقق المتسلسلة (Zero-Side-Effects عبر ROLLBACK)
│   ├── 01_test_booking_lifecycle.sql
│   ├── 02_test_financial_hardening.sql
│   ├── 03_test_security_and_rls.sql
│   ├── 04_test_double_booking_and_exclusions.sql
│   └── 05_test_platform_invariants_and_rpcs.sql
└── README.md                               # هذا الدليل التوجيهي
```

---

## 🚀 1. ترتيب التثبيت والترحيل (Execution Order)

عند إنشاء مشروع Supabase جديد أو إعادة ضبط قاعدة البيانات، يجب تنفيذ الملفات **وفق الترتيب الدقيق التالي** (عبر Supabase SQL Editor أو أداة Supabase CLI):

1. **`migrations/0001_extensions_and_core_tables.sql`**:
   - تفعيل إضافات `pgcrypto` و`btree_gist`.
   - إنشاء الجداول الـ 15 الأساسية مع الفهارس وقيد الاستبعاد الذري لمنع الحجز المزدوج (`bookings_no_overlapping_active_dates`).
2. **`migrations/0002_triggers_and_lifecycle_engine.sql`**:
   - محرك تدقيق الأمان (`log_audit_event`)، وحساب نقاط ثقة الوكالة (`recalculate_agency_trust_score`).
   - مشغّل حساب نهاية الكراء التلقائي الحتمي (`trg_bookings_compute_return_at`).
   - مشغّل حراسة سجلات الحجز ومنع التعديل الخارجي المباشر (`trg_guard_booking_update`).
   - قيود سقف الكتالوج (50 موديلاً) وسياسة الضمانة المالية (0، 1000، 2000، 3000 درهم).
3. **`migrations/0003_rls_and_storage_hardening.sql`**:
   - تفعيل سياسات الأمان على مستوى الصف (RLS) على جميع الجداول الـ 15.
   - حجب الأعمدة الحساسة (`REVOKE SELECT`) عن المفاتيح العامة (`anon`, `authenticated`).
   - ضبط سلات التخزين: `car-photos` (عامة) و`payment-receipts` (خاصة وسرية).
4. **`migrations/0004_public_and_customer_rpcs.sql`**:
   - دوال البحث الجغرافي (`get_nearby_cars`) وإعدادات المنصة.
   - دوال الزبون الذرية مع حجز الأقفال `FOR UPDATE` ومعالجة مفاتيح عدم التكرار (`create_booking`, `submit_payment_receipt`, إلخ).
5. **`migrations/0005_agency_session_and_admin_rpcs.sql`**:
   - نظام إدارة جلسات الوكالات بالهاتف والرمز السري (`token_hash`).
   - دوال إدارة أسطول الوكالة (14 إجراء).
   - دوال لوحة تحكم الإدارة العليا.
6. **`migrations/0006_realtime_and_cron_jobs.sql`**:
   - إشعارات الوقت الفعلي الآمنة والخالية من البيانات الشخصية (`karya:booking-events`).
   - وظائف الصيانة الدورية (`expire_stale_pending_bookings`, `get_operational_metrics`).
7. **`migrations/0007_financial_hardening.sql`**:
   - تطبيق معادلة صيانة أموال التسوية (`retained_commission_amount + refunded_commission_amount = commission_amount`).
   - حظر تكرار مراجع التحويل البنكي (`uniq_booking_bank_transfer_ref`).
   - دوال حل النزاعات (`admin_resolve_dispute`) ورفض الدفع مع تمديد الصلاحية (`admin_reject_payment`).
8. **`migrations/0008_security_and_rls_verification.sql`**:
   - سحب صلاحيات التنفيذ للدوال الحساسة وقصرها على `service_role`.
   - قفل دوال الإدارة والتحقق من عدم إمكانية استدعائها من أدوار `anon`.
9. **`seed.sql`**:
   - ملء البيانات المرجعية الأساسية: المدن المغربية الـ 12، إعدادات السياسة المالية، بنوك التحويل (التجاري وفا بنك، البنك الشعبي، بنك أفريقيا)، وكتالوج السيارات الاقتصادية المعتمدة.

---

## 🔒 2. مصفوفة الأمان وقواعد RLS (Security Invariants)

| الجدول | حالة RLS | الصلاحيات العامة (`anon`) | الصلاحيات الخاصة بالإدارة/الخادم (`service_role`) |
|---|---|---|---|
| `bookings` | ✅ مفعلة | قراءة الحجز الشخصي فقط عبر التوكن أو رقم الهاتف الموثق | وصول كامل وسيطري |
| `platform_admins` | ✅ مفعلة | **محجوبة تماماً**؛ عمود `pin_hash` مسحوب | قراءة الحساب الإداري المرتبط |
| `agencies` | ✅ مفعلة | قراءة الوكالات المعتمدة فقط؛ أرقام الحسابات و`pin_hash` محجوبة | وصول وإدارة كاملة |
| `agency_sessions` | ✅ مفعلة | **محجوبة تماماً** عن المتصفح | معالجة حصرية عبر الخادم الوسيط (`/api/agency/*`) |
| `idempotency_keys` | ✅ مفعلة | **محجوبة تماماً** | فحص ومعالجة التكرار داخل الدوال الذرية |
| `audit_logs` | ✅ مفعلة | ممنوع الإدخال أو التعديل المباشر | قراءة الإدارة، وتسجيل آلي عبر دوال `SECURITY DEFINER` |
| `payouts` | ✅ مفعلة | لا يمكن قراءة `recipient_rib` إلا للإدارة | إدارة المستحقات والتحويلات |

---

## 📦 3. سلات التخزين (Storage Buckets)

1. **`car-photos` (عامة - Public: `true`):**
   - مخصصة لصور أسطول السيارات.
   - يسمح بالقراءة للجميع.
   - الإضافة والحذف محصوران على الإدارة أو عبر خادم المنصة.
   - الحد الأقصى للملف: 5 ميغابايت (`image/jpeg`, `image/png`, `image/webp`).
2. **`payment-receipts` (خاصة وسرية - Public: `false`):**
   - مخصصة لوصولات التحويل البنكي وتأكيد الـ 10%.
   - **لا يمكن الوصول إليها عبر روابط مباشرة أو عامة نهائياً.**
   - الرفع يتم عبر روابط رفع موقعة مسبقاً (`Signed Upload URLs`) صادرة من الخادم (`/api/bookings/receipt-upload`).
   - المعاينة تتم حصراً عبر روابط تحميل مؤقتة قصيرة الأجل تُنشأ لمديري المنصة (`/api/admin/receipt-url`).

---

## 🧪 4. حزمة اختبارات التحقق (`supabase/test/`)

تتضمن البيئة 5 ملفات اختبار مستقلة مبنية بنظام المعاملات الآمنة:
تبدأ بـ `BEGIN;` وتنتهي بـ `ROLLBACK;`، بحيث **تختبر كافة القواعد دون تلويث أو تعديل بيانات قاعدة البيانات الحقيقية**:

1. **`01_test_booking_lifecycle.sql`**:
   - اختبار قيود صلاحيات `transition_booking_status`.
   - اختبار عمل مشغّل الحراسة (`trg_guard_booking_update`).
   - اختبار التقدم الكامل لدورة حياة الحجز عبر المراحل الثمانية والتحقق من سجل التاريخ (`booking_status_history`).
2. **`02_test_financial_hardening.sql`**:
   - اختبار معادلة صيانة التسوية المالية (`bookings_settlement_equation_check`).
   - اختبار منع تكرار مراجع التحويل البنكي (`uniq_booking_bank_transfer_ref`).
   - اختبار سيناريوهات رفض الدفع وحل النزاعات وتسجيل العمولات المستحقة.
3. **`03_test_security_and_rls.sql`**:
   - التحقق البرمجي من تفعيل RLS على جميع الجداول الـ 15.
   - التأكد من سحب صلاحيات `SELECT` عن كافة الأعمدة السرية والـ PII.
   - التأكد من سرية سلة وصولات الدفع (`payment-receipts`).
4. **`04_test_double_booking_and_exclusions.sql`**:
   - التحقق من قيد GiST وتوليد خطأ `23P01` عند محاولة الحجز المزدوج لنفس السيارة في نفس الفترة.
   - التحقق من دقة حساب نهاية الكراء التلقائي (`return_at = delivery_at + days * 24h`).
   - التحقق من نجاح الحجوزات المتتابعة (Back-to-back) بدون تداخل.
5. **`05_test_platform_invariants_and_rpcs.sql`**:
   - التحقق من سقف الضمانة المالية (رفض أي مبلغ خارج 0 / 1000 / 2000 / 3000 درهم).
   - التحقق من سقف الكتالوج المركزي (الحد الأقصى 50 موديلاً).
   - التحقق من صلاحيات استدعاء دوال RPC العامة للزبناء وإلغائها عن غير المصرح لهم.

### لتشغيل أي اختبار:
انسخ محتوى ملف الاختبار وضعه في نافذة **Supabase SQL Editor** واضغط **Run**. إذا تمت العملية بنجاح دون أخطاء، فهذا يعني أن جميع فحوصات الأمان اجتازت التحقق بنسبة 100%.

---

## ⚙️ 5. متغيرات البيئة للربط مع المنصة

تُضاف هذه القيم في ملف `.env` المحلي وإعدادات الاستضافة:

```env
# مفاتيح الواجهة الأمامية (متاحة للمتصفح - لا تضع فيها service_role أبداً)
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>

# مفاتيح الخادم الخلفي فقط (سرية وخاصة بالـ Backend)
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
ADMIN_PIN=<platform-admin-pin>
ADMIN_SESSION_SECRET=<random-32-byte-hex>
CRON_SECRET=<random-32-byte-hex>
```

> ⚠️ **تنبيه أمني بالغ الأهمية:**
> مفتاح `SUPABASE_SERVICE_ROLE_KEY` يملك صلاحيات تخطي الـ RLS بالكامل؛ لذا **يُمنع منعاً باتاً استيراده في كود الواجهة الأمامية (`src/`)** ويجب أن يبقى محصوراً في بيئة الخادم (`src/server/` أو دوال الـ API).

---

## 🌐 6. دليل النشر الإنتاجي على Vercel بدون أخطاء (Zero-Error Vercel Deployment)

يتبع تطبيق Karya نموذج المعمارية الهجينة: **React SPA** سريع عبر Vite للواجهة الأمامية، مع **Vercel Serverless Functions** (في مجلد `/api`) لمعالجة طلبات الإدارة، والوكالات، وتأكيد وصولات الدفع، ومهام الـ Cron الآمنة.

باتباع هذه الخطوات بدقة، تضمن نجاح عملية النشر (Build & Deploy) بنسبة 100% ودون أي أخطاء:

### أ) الفحص المحلي الإلزامي قبل رفع الكود (Pre-flight Checks)
قبل إرسال الكود إلى GitHub/GitLab، شغّل هذه الأوامر الثلاثة محلياً للتأكد من خلو المشروع من أخطاء الـ Typescript أو الاختبارات أو البناء:

```bash
# 1. فحص سلامة الأنواع وعدم وجود واردات مفقودة
npm run lint

# 2. تشغيل حزمة اختبارات الوحدة والسياسات والأمان
npm test

# 3. محاكاة عملية بناء الإنتاج (Production Build)
npm run build
```
إذا اجتازت الأوامر الثلاثة بنجاح، فالكود جاهز تماماً للنشر على Vercel دون أي تعثر.

---

### ب) إعداد المشروع في لوحة تحكم Vercel (Project Configuration)
عند ربط مستودع Git على Vercel:
1. **Framework Preset:** اختر `Vite` (سيتعرف عليه Vercel تلقائياً).
2. **Root Directory:** `./` (المجلد الرئيسي).
3. **Build Command:** `npm run build` أو اتركه افتراضياً `vite build`.
4. **Output Directory:** `dist`.
5. **Install Command:** `npm install`.
6. **Node.js Version:** اختر الإصدار `20.x` أو `22.x` من (Settings ➔ General ➔ Node.js Version).

---

### ج) ضبط متغيرات البيئة الـ 9 الإلزامية (Environment Variables)
في لوحة تحكم Vercel، انتقل إلى: **Settings ➔ Environment Variables** وأضف المتغيرات التالية لجميع البيئات (`Production`, `Preview`, `Development`):

| اسم المتغير | الاستخدام | القيمة المطلوبة / المصدر |
|---|---|---|
| `VITE_SUPABASE_URL` | واجهة المستخدم (Vite) | رابط مشروع Supabase (`https://<project-ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | واجهة المستخدم (Vite) | المفتاح العام `anon public key` من إعدادات Supabase |
| `VITE_SUPPORT_WHATSAPP` | زر الدعم الفني للزبناء | رقم هاتف واتساب الدعم (مثال: `0772865632`) |
| `SUPABASE_URL` | دوال الخادم (`/api/*`) | نفس رابط مشروع Supabase |
| `SUPABASE_ANON_KEY` | دوال الخادم (`/api/*`) | نفس المفتاح العام `anon key` |
| `SUPABASE_SERVICE_ROLE_KEY` | دوال الخادم الحساسة | مفتاح `service_role secret` (سرّي جداً - لا تضع بادئة `VITE_` قبله) |
| `ADMIN_PIN` | تسجيل دخول مديري المنصة | رمز سري معقد من 6 إلى 12 خانة (مثال: `Karya@Cas@2026`) |
| `ADMIN_SESSION_SECRET` | توقيع جلسات الإدارة | نص عشوائي قوي 64 خانة (توليد: `openssl rand -hex 32`) |
| `CRON_SECRET` | تأمين مسار تنظيف الحجوزات | نص عشوائي قوي 64 خانة (توليد: `openssl rand -hex 32`) |

> 💡 **ملاحظة:** يتم توليد النصوص العشوائية بسهولة عبر شاشة الأوامر:
> ```bash
> openssl rand -hex 32
> ```

---

### د) بنية ملف `vercel.json` وحل مشكلة 404 عند التحديث
تم تجهيز ملف `vercel.json` في المشروع مسبقاً بقواعد ذكية لإعادة التوجيه (Rewrites):
```json
{
  "rewrites": [
    {
      "source": "/((?!api/|assets/|.*\\..*).*)",
      "destination": "/index.html"
    }
  ],
  "crons": [
    {
      "path": "/api/cron/expire-bookings",
      "schedule": "*/10 * * * *"
    }
  ]
}
```
* **فائدة الـ Rewrites:** تمنع ظهور خطأ `404 Not Found` عند قيام المستخدم بتحديث الصفحة (Refresh) على مسارات الواجهة مثل `/my-bookings` أو فتح نافذة الإدارة، مع الحفاظ الكامل على استثناء دوال `/api/*` وملفات `/assets/*` لتعمل كـ Serverless Functions وملفات ثابتة أصلية.
* **فائدة الـ Crons:** يستدعي مسار تنظيف الحجوزات تلقائياً كل 10 دقائق (`*/10 * * * *`).

---

### هـ) اختبار الجاهزية الفوري بعد النشر (Post-Deployment Smoke Test)

بمجرد اكتمال النشر وحصولك على رابط التطبيق (`https://your-domain.vercel.app`)، تحقق من النقاط التالية بالترتيب:

1. **فحص نقطة السلامة العامة:**
   افتح في المتصفح:
   `https://your-domain.vercel.app/api/health`
   يجب أن تستجيب بـ `200 OK` وجسم JSON يوضح حالة الخادم والبيئة:
   ```json
   { "status": "ok", "app": "karya-api", "timestamp": "..." }
   ```

2. **فحص جلسة المدير:**
   افتح: `https://your-domain.vercel.app/api/admin/session`
   يجب أن تستجيب بـ `authenticated: false` دون أي خطأ 500 (مما يؤكد عمل اتصال Supabase الخلفي).

3. **تسجيل دخول الإدارة:**
   اضغط 5 مرات متتالية على شارة الثقة في تذييل الموقع، أدخل رمز `ADMIN_PIN` الذي قمت بضبطه في Vercel، وتأكد من فتح لوحة التحكم الإدارية بالكامل.

4. **تجربة رفع وصل الدفع:**
   قم بتجربة حجز سيارة ورفع صورة وصل تجريبية للتأكد من قدرة الخادم على إنشاء Signed Upload URL بنجاح مع Supabase Storage.

---

### و) معالجة الأخطاء الشائعة وحلولها (Troubleshooting)

* **الخطأ: `Supabase service client not configured (503)`:**
  * **السبب:** نسيت إضافة `SUPABASE_SERVICE_ROLE_KEY` أو `SUPABASE_URL` في Vercel Environment Variables.
  * **الحل:** أضف المتغيرات في لوحة Vercel واضغط **Redeploy**.

* **الخطأ: `Unauthorized cron execution (401)`:**
  * **السبب:** عدم تطابق أو غياب متغير `CRON_SECRET` في إعدادات Vercel.
  * **الحل:** تأكد من إدخال نفس قيمة `CRON_SECRET` في Environment Variables.

* **الخطأ: الصفحة لا تُظهر أي سيارات (قائمة فارغة):**
  * **السبب:** لم يتم تنفيذ ملف `supabase/seed.sql` في قاعدة البيانات.
  * **الحل:** افتح Supabase SQL Editor، الصق محتوى `seed.sql` ونفّذه، وستظهر سيارات الأسطول فوراً.

