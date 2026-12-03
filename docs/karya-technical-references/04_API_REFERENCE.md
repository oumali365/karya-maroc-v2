# 🔌 مرجع واجهات البرمجة (API Reference) — Karya

> **الوثيقة الرسمية** لنقاط `/api/*` — تعمل جميعها عبر منطق مشترك في `src/server/` متوافق مع **Vercel Serverless Functions** (`api/**/*.ts`) و**خادم Express** (`server.ts`)، محدثة بتفاصيل التحقق الخلفي من السيارات (الترحيل 0009)، إقفال صلاحيات RPC (`0010`)، وعزل أخطاء Cron، والأدوات المالية.

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>✅ معتمد</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>1.2</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-03</code></td></tr>
<tr><td><b>مصدر الحقيقة</b></td><td colspan="3">الكود الفعلي: <code>src/server/*</code> · <code>api/**/*.ts</code> · <code>server.ts</code> · <code>karyaCronHandlers.test.ts</code></td></tr>
<tr><td><b>الإجمالي</b></td><td colspan="3"><b>14 نقطة API</b> — موزعة على 4 مجموعات</td></tr>
</table>

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:-:|:------|:------|
| [1](#1-المصادقة-والحماية-المشتركة) | المصادقة والحماية | جلسات · CSRF · Rate Limit |
| [2](#2-قائمة-النقاط-الـ-14) | النقاط الـ 14 | 4 مجموعات |
| [2-أ](#2-أ-الصحة-والنظام) | الصحة والنظام والـ Cron | 2 نقطة (فحص الصحة + جدولة Cron المعزولة) |
| [2-ب](#2-ب-الحجوزات-والوصولات) | الحجوزات والوصولات | 1 نقطة |
| [2-ج](#2-ج-بوابة-الوكالة) | بوابة الوكالة | 5 نقاط + 14 إجراءً مع فحص الكتالوج |
| [2-د](#2-د-لوحة-الإدارة) | لوحة الإدارة | 6 نقاط + 15 إجراءً تشمل العمليات المالية |
| [3](#3-بطاقة-المرجع-السريع) | المرجع السريع | أهم 12 معلومة محدثة |

---

## 1. المصادقة والحماية المشتركة

> **المنطق المشترك** في `src/server/security.ts` — يُطبَّق على **جميع** النقاط المحمية.

### 1.1 🔐 الجلسات

| الجلسة | الآلية | الصلاحية | التخزين |
|:---|:---|:---:|:---|
| **`karya_admin_session`** | توقيع `HMAC-SHA256` + Cookie `HttpOnly` | **8 ساعات** | + `Bearer Token` كبديل في الذاكرة أو `JWT` لمسؤولي Supabase المسجلين في `platform_admins` |
| **`karya_agency_session`** | رمز من `agency_sessions` + توقيع `HMAC-SHA256` في Cookie | **7 أيام** | + `Bearer` في الذاكرة فقط |

> [!IMPORTANT]
> **`PIN` لا يُخزن في المتصفح مطلقاً** — لا في `localStorage` ولا `sessionStorage` ولا أي حاوية أخرى.

### 1.2 🛡️ حماية CSRF

> **إلزامي** على جميع الطلبات المعدّلة (`POST` / `PUT` / `DELETE`) — تحقق واحد من:

- ✅ ترويسة `X-Requested-With: XMLHttpRequest` **أو**
- ✅ مطابقة `Origin` مع `Host`

### 1.3 ⏱️ تقييد المعدل (Rate Limiting)

| العملية | الحد | النافذة الزمنية | آلية التصعيد |
|:---|:---:|:---:|:---|
| تسجيل الدخول بالـ `PIN` للإدارة | **6 محاولات** | 15 دقيقة | حظر تصاعدي (`adminHandlers.ts`) |
| دخول/تسجيل الوكالة بالهاتف | **10 محاولات** | 15 دقيقة | حظر تصاعدي (`agencyHandlers.ts`) |
| طلب رابط رفع الوصل | **20 طلباً** | 10 دقائق | حسب IP (`bookingHandlers.ts`) |

---

## 2. قائمة النقاط الـ 14

### 2.أ 🏥 الصحة والنظام والـ Cron

| المسار | Method | الحماية | الوظيفة والمعالجة الهندسية |
|:---|:---:|:---|:---|
| `/api/health` | `GET` | 🌐 **عام** | يعيد حالة الخادم والطابع الزمني — `{ status: 'ok', service: 'karya-morocco-spa' }` |
| `/api/cron/expire-bookings` | `GET` / `POST` | 🔑 `Authorization: Bearer <CRON_SECRET>` | **المهمة المجدولة المحصنة بالعزل الثنائي المستقل**: تنفّذ عمليتين معزولتين تماماً مع تطهير الأخطاء وسجلات JSON مهيكلة. |

#### تفاصيل نقطة `/api/cron/expire-bookings` الهندسية:
1. **المصادقة:** مقارنة آمنة بالزمن الثابت `safeSecretCompare(bearer, process.env.CRON_SECRET)`. غياب المفتاح أو عدم تطابقه يرجع `401 Unauthorized`.
2. **العملية الأولى (A): إلغاء المسودات المنتهية (`expire_stale_pending_bookings`):** تلغي الحجوزات في `pending_payment` التي تجاوزت مهلة الساعتين وتحرر السيارات لقيد GiST.
3. **العملية الثانية (B): الإتمام التلقائي للكراء المعار (`auto_complete_returned_bookings`):** تحول الحجوزات المستقرة في `returned` لأكثر من 48 ساعة إلى `completed` وتسوي عمولاتها.
4. **العزل المستقل للأخطاء (Fault Isolation):** كل عملية محاطة بكتلة `try...catch` وحساب مدة زمني مستقل. تعثر عملية لا يوقف الأخرى.
5. **تطهير الأخطاء (`sanitizeDatabaseErrorMessage`):** حجب نصوص الاتصال الداخلية وبيانات الاعتماد من السجلات والاستجابات.
6. **رموز الاستجابة:**
   - `HTTP 200`: نجاح العمليتين (`status: 'success'`).
   - `HTTP 500`: فشل جزئي (`status: 'partial_failure'`) أو فشل كلي (`status: 'failure'`).
   - `HTTP 401`: رفض المصادقة (`[Cron Auth Failure]`).
   - `HTTP 503`: عدم تهيئة عميل Supabase الخادمي.
   - `HTTP 405`: طريقة HTTP غير مدعومة (يقبل `GET` و`POST` حصراً).

---

### 2.ب 📄 الحجوزات والوصولات (العملاء)

| المسار | Method | الحماية | الوظيفة |
|:---|:---:|:---|:---|
| `/api/bookings/receipt-upload` | `POST` | 🛡️ `CSRF` + ⏱️ `Rate Limit` + 🔗 مطابقة `bookingId` و`bookingCode` | تحقق من حالة الحجز (`pending_payment` أو `payment_uploaded`) → إصدار `Signed Upload URL` في حاوية `payment-receipts` |

**قيود الرفع**:

| القيد | القيمة |
|:---|:---|
| الصيغ المدعومة | `JPG` · `PNG` · `PDF` |
| الحجم الأقصى | **5 MB** |
| الحاوية | `payment-receipts` (خاصة — `public = false`) |

---

### 2.ج 🏢 بوابة الوكالة (`/api/agency/*`)

| # | المسار | Method | الحماية | الوظيفة |
|:-:|:---|:---:|:---|:---|
| 1 | `/api/agency/session` | `GET` | 🔐 جلسة الوكالة | التحقق من الجلسة النشطة + إعادة ملف الوكالة |
| 2 | `/api/agency/auth` | `POST` | 🛡️ `CSRF` + ⏱️ `Rate Limit` | تسجيل الدخول (`login`) أو التسجيل (`register`) برقم الهاتف والرمز السري + إصدار جلسة خادمية |
| 3 | `/api/agency/logout` | `POST` | 🛡️ `CSRF` | إبطال الجلسة في `agency_sessions` + مسح الـ `Cookie` |
| 4 | `/api/agency/data` | `GET` | 🔐 جلسة الوكالة | جلب الأسطول والحجوزات عبر `agency_get_cars` و`agency_get_bookings` |
| 5 | `/api/agency/action` | `POST` | 🔐 جلسة الوكالة + 🛡️ `CSRF` | تنفيذ **14 إجراءً** (`action` + `payload`) |

#### تفاصيل إجراءات الأسطول في `/api/agency/action` بعد الترحيل 0009:
- **`add_car` (إضافة سيارة من الكتالوج):**
  - فحص `catalogId`: إلزامي بنمط UUID سليم وموجود في `public.car_catalog`.
  - السعر اليومي `dailyPrice`: رقم محدود وموجب (> 0 وحتى 100,000 درهم).
  - الضمانة المالية `depositAmount`: بين 0 و3000 درهم بحد أقصى.
  - سنة الصنع `modelYear`: عدد صحيح بين 2015 والعام الحالي + 2.
  - نوع الوقود `fuelType`: حصراً ضمن القائمة المسموحة (`diesel`, `essence`, `hybrid`, `electric`).
  - ناقل الحركة `transmission`: حصراً ضمن القائمة المسموحة (`manual`, `automatic`).
  - المقاعد `seats`: بين 2 و9 مقاعد.
  - **اشتقاق الهوية المركزية:** تُهمل أي قيم للماركة أو الموديل أو الصورة يرسلها العميل، وتُشتق العلامة والموديل والصورة الافتراضية حصراً من `car_catalog`.
- **`update_car` (تحديث سيارة):** فحص UUID للسيارة، والنطاقات الرقمية للسعر اليومي والضمانة، والحالة (`available` / `unavailable`).
- **`delete_car` (حذف سيارة):** فحص UUID للسيارة واستدعاء `agency_delete_car` (محمي من الحذف إذا كان هناك حجز نشط).
- **إجراءات دورة الحجز (8):** `respond_precheck`, `confirm_booking`, `reject_booking`, `ready_for_pickup`, `report_customer_issue`, `confirm_car_delivery`, `mark_rental_in_progress`, `confirm_car_return`.

---

### 2.د 🛠️ لوحة الإدارة (`/api/admin/*`)

| # | المسار | Method | الحماية | الوظيفة |
|:-:|:---|:---:|:---|:---|
| 1 | `/api/admin/session` | `GET` | 🔐 جلسة الإدارة / `Supabase JWT` | التحقق من صلاحية الإدارة الحالية |
| 2 | `/api/admin/verify-pin` | `POST` | 🛡️ `CSRF` + ⏱️ `Rate Limit` | التحقق من `ADMIN_PIN` عبر مقارنة مشفرة بالزمن الثابت (`timingSafeEqual`) + إصدار الجلسة |
| 3 | `/api/admin/logout` | `POST` | 🛡️ `CSRF` | إنهاء جلسة الإدارة + مسح الـ `Cookie` |
| 4 | `/api/admin/dashboard` | `GET` | 🔐 جلسة الإدارة | جلب بيانات اللوحة + مؤشرات التشغيل `get_operational_metrics` |
| 5 | `/api/admin/receipt-url` | `GET` | 🔐 جلسة الإدارة | إصدار `Signed Download URL` مؤقت (**90 ثانية**) لمعاينة وصل دفع من `payment-receipts` |
| 6 | `/api/admin/action` | `POST` | 🔐 جلسة الإدارة + 🛡️ `CSRF` | تنفيذ **15 إجراءً** إدارياً (`action` + `payload`) |

#### تفاصيل إجراءات الإدارة المالية في `/api/admin/action`:
- **`reject_payment`:** رفض وصل الدفع غير المطابق مع تدوين سبب الرفض الإلزامي في `payment_rejection_reason`، وتحويل الحجز إلى `pending_payment` وتمديد صلاحيته 24 ساعة.
- **`resolve_dispute`:** حسم النزاع المالي باختيار أحد الأنماط الثلاثة المدعومة (`resolved_customer` / `resolved_agency` / `resolved_split`) مع التحقق الصارم من معادلة الصيانة `retained + refunded = commission`.
- **`upsert_platform_bank`:** إضافة أو تعديل بنك/وكالة أداء للمنصة مع رفع الشعار عبر الخادم ودعم رقم الحساب المرن.
- **`toggle_platform_bank`:** تفعيل أو تعطيل حساب بنكي للمنصة.
- **`manage_agency_perks`:** منح شارة الثقة، تعديل أولوية الظهور، وتخصيص نسبة العمولة `commission_override` لوكالة محددة (أو تصفيرها للعودة للنسبة الافتراضية).
- **`mark_payout_sent`:** تأكيد صرف مستحقات الوكالة أو استرداد الزبون مع فرض مرجع التحويل البنكي `bankTransferReference`.
- **`upsert_catalog_car` & `delete_catalog_car`:** إدارة الكتالوج مع حظر حذف أي موديل مرتبط بسيارات لدى الوكالات.

---

## 3. بطاقة المرجع السريع

| السؤال | الجواب |
|:---|:---|
| **كم عدد النقاط الإجمالي؟** | **14 نقطة** |
| **كم نقطة عامة؟** | 1 (`/api/health`) |
| **كم نقطة محمية بـ `CRON_SECRET`؟** | 1 (`/api/cron/expire-bookings`) |
| **كم عملية تنفذها نقطة Cron؟** | **عمليتان معزولتان** (`expire_stale` + `auto_complete_returned`) |
| **كم نقطة للعملاء؟** | 1 (`/api/bookings/receipt-upload`) |
| **كم نقطة للوكالة؟** | 5 (`session` · `auth` · `logout` · `data` · `action`) |
| **كم نقطة للإدارة؟** | 6 (`session` · `verify-pin` · `logout` · `dashboard` · `receipt-url` · `action`) |
| **كم إجراءً للوكالة؟** | **14 إجراءً** (6 أسطول/حساب + 8 دورة حجز) |
| **كم إجراءً للإدارة؟** | **15 إجراءً** (6 حجوزات + 4 وكالات/شكاوى + 5 منصة/بنوك/كتالوج) |
| **صلاحية جلسة الإدارة؟** | **8 ساعات** |
| **صلاحية جلسة الوكالة؟** | **7 أيام** |
| **مدة رابط معاينة الوصل؟** | **90 ثانية** |
| **حد رفع الوصل؟** | `JPG`/`PNG`/`PDF` — **5 MB** |
| **حد محاولات الدخول؟** | الإدارة: **6 محاولات / 15 دقيقة** · الوكالة: **10 محاولات / 15 دقيقة** |
| **هل `PIN` يُخزن في المتصفح؟** | ❌ **ممنوع مطلقاً** |
| **ما حماية CSRF المطلوبة؟** | `X-Requested-With` **أو** مطابقة `Origin` مع `Host` |

---

> **حالة الوثيقة**: `✅ APPROVED` — `v1.2` · `2026-12-03` · مصدر الحقيقة: الكود الفعلي.