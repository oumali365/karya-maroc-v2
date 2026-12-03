# 🔌 مرجع واجهات البرمجة (API Reference) — Karya

> **الوثيقة الرسمية** لنقاط `/api/*` — تعمل جميعها عبر منطق مشترك في `src/server/` متوافق مع **Vercel Serverless Functions** (`api/**/*.ts`) و**خادم Express** (`server.ts`).

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>✅ معتمد</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>1.0</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-01</code></td></tr>
<tr><td><b>مصدر الحقيقة</b></td><td colspan="3">الكود الفعلي: <code>src/server/*</code> · <code>api/**/*.ts</code> · <code>server.ts</code></td></tr>
<tr><td><b>الإجمالي</b></td><td colspan="3"><b>14 نقطة API</b> — موزعة على 4 مجموعات</td></tr>
</table>

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:-:|:------|:------|
| [1](#1-المصادقة-والحماية-المشتركة) | المصادقة والحماية | جلسات · CSRF · Rate Limit |
| [2](#2-قائمة-النقاط-الـ-14) | النقاط الـ 14 | 4 مجموعات |
| [2-أ](#2-أ-الصحة-والنظام) | الصحة والنظام | 2 نقطة |
| [2-ب](#2-ب-الحجوزات-والوصولات) | الحجوزات والوصولات | 1 نقطة |
| [2-ج](#2-ج-بوابة-الوكالة) | بوابة الوكالة | 5 نقاط + 14 إجراءً |
| [2-د](#2-د-لوحة-الإدارة) | لوحة الإدارة | 6 نقاط + 15 إجراءً |
| [3](#3-بطاقة-المرجع-السريع) | المرجع السريع | أهم 12 معلومة |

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
| تسجيل الدخول بالـ `PIN` / الهاتف | **8 محاولات** | 15 دقيقة | حظر تصاعدي |
| طلب رابط رفع الوصل | **20 طلباً** | 10 دقائق | حسب IP |

---

## 2. قائمة النقاط الـ 14

### 2.أ 🏥 الصحة والنظام

| المسار | Method | الحماية | الوظيفة |
|:---|:---:|:---|:---|
| `/api/health` | `GET` | 🌐 **عام** | يعيد حالة الخادم والطابع الزمني — `{ status: 'ok', service: 'karya-morocco-spa' }` |
| `/api/cron/expire-bookings` | `GET` / `POST` | 🔑 `Authorization: Bearer <CRON_SECRET>` | يستدعي `expire_stale_pending_bookings` و`auto_complete_returned_bookings` بمعالجة مستقلة للأخطاء، سجلات مهيكلة، واستجابة دقيقة (200 عند النجاح، 500 عند الفشل الجزئي أو الكلي) |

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

#### قائمة إجراءات `/api/agency/action` (14)

| المجموعة | الإجراءات |
|:---|:---|
| **الأسطول والحساب** (6) | `add_car` · `update_car` · `delete_car` · `update_profile` · `change_pin` · `delete_account` |
| **دورة الحجز والتسليم** (8) | `respond_precheck` · `confirm_booking` · `reject_booking` · `ready_for_pickup` · `report_customer_issue` · `confirm_car_delivery` · `mark_rental_in_progress` · `confirm_car_return` |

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

#### قائمة إجراءات `/api/admin/action` (15)

| المجموعة | الإجراءات |
|:---|:---|
| **الحجوزات، التحقق، والنزاعات** (6) | `verify_payment` · `reject_payment` · `resolve_dispute` · `allow_refund` · `mark_payout_sent` · `reassign_booking` |
| **الوكالات والشكاوى** (4) | `verify_agency` · `reset_agency_pin` · `manage_agency_perks` · `handle_complaint` |
| **المنصة، البنوك، والكتالوج** (5) | `upsert_platform_bank` · `toggle_platform_bank` · `update_platform_settings` · `upsert_catalog_car` · `delete_catalog_car` |

---

## 3. بطاقة المرجع السريع

| السؤال | الجواب |
|:---|:---|
| **كم عدد النقاط الإجمالي؟** | **14 نقطة** |
| **كم نقطة عامة؟** | 1 (`/api/health`) |
| **كم نقطة محمية بـ `CRON_SECRET`؟** | 1 (`/api/cron/expire-bookings`) |
| **كم نقطة للعملاء؟** | 1 (`/api/bookings/receipt-upload`) |
| **كم نقطة للوكالة؟** | 5 (`session` · `auth` · `logout` · `data` · `action`) |
| **كم نقطة للإدارة؟** | 6 (`session` · `verify-pin` · `logout` · `dashboard` · `receipt-url` · `action`) |
| **كم إجراءً للوكالة؟** | **14 إجراءً** (6 أسطول/حساب + 8 دورة حجز) |
| **كم إجراءً للإدارة؟** | **15 إجراءً** (6 حجوزات + 4 وكالات/شكاوى + 5 منصة/بنوك/كتالوج) |
| **صلاحية جلسة الإدارة؟** | **8 ساعات** |
| **صلاحية جلسة الوكالة؟** | **7 أيام** |
| **مدة رابط معاينة الوصل؟** | **90 ثانية** |
| **حد رفع الوصل؟** | `JPG`/`PNG`/`PDF` — **5 MB** |
| **حد محاولات الدخول؟** | **8 محاولات / 15 دقيقة** |
| **حد طلب رفع الوصل؟** | **20 طلباً / 10 دقائق** |
| **هل `PIN` يُخزن في المتصفح؟** | ❌ **ممنوع مطلقاً** |
| **ما حماية CSRF المطلوبة؟** | `X-Requested-With` **أو** مطابقة `Origin` مع `Host` |

---

> **حالة الوثيقة**: `✅ APPROVED` — `v1.0` · `2026-12-01` · مصدر الحقيقة: الكود الفعلي.