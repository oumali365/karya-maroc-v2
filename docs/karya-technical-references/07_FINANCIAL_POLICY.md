# 💰 السياسة المالية والمحاسبية المعتمدة — Karya

> **الوثيقة الرسمية** لتعزيز موثوقية المدفوعات، الاستردادات، وحسم النزاعات — مع الالتزام الكامل ببنية الكود الصارمة (`migrations/0001..0009` · `/api/*` · `transition_booking_status` · `karyaPolicyAndSecurity.test.ts` · `karyaAdminFinancialUi.test.tsx`).

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>✅ معتمد</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>1.2</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-03</code></td></tr>
<tr><td><b>مصدر الحقيقة</b></td><td colspan="3">الكود الفعلي: <code>migrations/0001..0009</code> · <code>/api/*</code> · <code>src/components/AdminPlatformBanksManager.tsx</code> · <code>AdminConsole.tsx</code></td></tr>
</table>

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:-:|:------|:------|
| [1](#1-المبدأ-الحاكم-رقم-الحساب-المرن) | المبدأ الحاكم | إلغاء قيد RIB 24 رقماً |
| [2](#2-الثوابت-المالية-غير-القابلة-للتفاوض) | الثوابت | 10%/90% · منع الحجز المزدوج · PII · الإنذارات |
| [3](#3-التحسينات-المعتمدة-في-الترحيل-0007-والواجهات) | تحسينات `0007` والواجهات | 8 بنود تنفيذية كاملة |
| [4](#4-بطاقة-المرجع-السريع) | المرجع السريع | أهم 12 معلومة محدثة |

---

## 1. المبدأ الحاكم: «رقم الحساب المرن»

> [!IMPORTANT]
> **إلغاء قيد 24 رقماً بالكامل** — لا تُفرض قاعدة 24 رقماً على أي رقم حساب في الواجهة أو الخادم أو PostgreSQL. قنوات التحويل والاسترداد تشمل: الحسابات البنكية بمختلف صيغها · وكالات التحويل (Cash Plus) · أرقام الهواتف.

### 1.1 التسمية في الواجهة (UI/Copy)

| البند | التفاصيل |
|:---|:---|
| **المصطلح المعتمد** | «رقم الحساب» (بدل «RIB») |
| **الملفات المتأثرة** | `BankTransferCheckout.tsx` · `MyBookingsView.tsx` · `AdminConsole.tsx` |
| **التحقق** | قبول أي رقم حساب غير فارغ — **دون** قيود تنسيق صلبة |

### 1.2 التوافق الخلفي في قاعدة البيانات

> [!WARNING]
> **لا تُعاد تسمية الأعمدة الحالية** — أسماؤها مرتبطة بدوال `0004`/`0005` وقيود `REVOKE SELECT (..., bank_rib)` في `0003`/`0008`، ويتحقق منها الاختبار الآلي **نصياً**.

| العمود | الجدول | الصيغة |
|:---|:---|:---|
| `rib` | `platform_banks` | `TEXT` حر الطول بعد `TRIM` فقط |
| `bank_rib` | `agencies` | 〃 |
| `customer_refund_rib` | `bookings` | 〃 |
| `recipient_rib` | `payouts` | 〃 |

> **المعاملة المنطقية والواجهية**: تُعامل جميعها على أنها «رقم الحساب».

---

## 2. الثوابت المالية غير القابلة للتفاوض

| # | الثابت | التنفيذ في الكود |
|:-:|:---|:---|
| 1 | **نموذج التقسيم 10% / 90%** | `commission_amount` (10%) + `agency_payout_amount` (90%) — خادمياً داخل `create_booking` |
| 2 | **منع الحجز المزدوج** | `FOR UPDATE OF c` + `EXCLUDE USING gist` على النطاق `[delivery_at, return_at)` |
| 3 | **خصوصية البيانات والتخزين** | حاوية `payment-receipts` خاصة (`public = false`) + Signed URLs عبر `/api/bookings/receipt-upload` و`/api/admin/receipt-url` + حجب PII قبل `payment_verified` في `agency_get_bookings` |
| 4 | **نظام الإنذارات المتدرج** | مطبق في `admin_handle_complaint`: `warning_count >= 2` → تقييد · `>= 3` → إيقاف تلقائي |

---

## 3. التحسينات المعتمدة في الترحيل `0007_financial_hardening.sql`

### 3.أ 🚫 منع تكرار مرجع التحويل وتنظيف الملفات اليتيمة

**الأعمدة الجديدة في `bookings`**

| العمود | النوع | الدور |
|:---|:---|:---|
| `transfer_reference` | `TEXT` | مرجع التحويل المدخل من العميل |
| `sender_account_name` | `TEXT` | اسم صاحب الحساب المرسل |
| `transfer_channel_type` | `TEXT NOT NULL DEFAULT 'bank'` | `'bank'` \| `'payment_agency'` |

**الفهرس الفريد الجزئي** (يمنع إعادة استخدام نفس مرجع التحويل لنفس القناة):

```sql
CREATE UNIQUE INDEX IF NOT EXISTS uniq_booking_bank_transfer_ref
    ON public.bookings (platform_bank_id, UPPER(TRIM(transfer_reference)))
    WHERE transfer_reference IS NOT NULL
      AND TRIM(transfer_reference) <> ''
      AND status NOT IN ('cancelled', 'rejected');
```

**توسيع `submit_payment_receipt(...)`**: إضافة معاملات اختيارية **في نهاية التوقيع** للحفاظ على التوافق الخلفي.

---

### 3.ب 🏦 إدارة التطبيقات البنكية ورفع الشعارات

| البند | التفاصيل |
|:---|:---|
| **تجاوز قيد الأبناك المحدودة** | جدول `platform_banks` **مفتوح** لعدد غير محدود من الأبناك/التطبيقات/وكالات الأداء — **لا حد أقصى للصفوف** |
| **رفع الشعارات (`logo_url`)** | عبر الخادم فقط — `/api/admin/action` (`upsert_platform_bank`) بصلاحية `service_role` إلى حاوية التخزين |
| **قيد أمني** | **ممنوع** منح المتصفح أي صلاحية رفع مباشرة |

---

### 3.ج ↩️ رفض الوصل الإداري (`admin_reject_payment`)

| البند | التفاصيل |
|:---|:---|
| **عمود جديد** | `payment_rejection_reason TEXT` في `bookings` — سبب الرفض |
| **الإجراء** | `admin_reject_payment` لرفض الوصولات غير المطابقة |
| **انتقال الحالة** | `payment_uploaded` → `pending_payment` |
| **التجديد** | `expires_at = NOW() + INTERVAL '24 hours'` |
| **التوثيق** | تسجيل الحدث في `audit_logs` |

---

### 3.د 💸 إلزام مرجع التحويل عند صرف الاسترجاع (`admin_mark_payout_sent`)

| البند | التفاصيل |
|:---|:---|
| **المعامل الجديد** | `p_bank_transfer_reference TEXT` — **إلزامي** من لوحة الإدارة عند تأكيد التحويل |
| **التخزين** | يُخزن مع `sent_at` |
| **التوثيق** | في `audit_logs` |

---

### 3.هـ ⚖️ توحيد التسوية المحاسبية وحسم النزاعات

> **المعادلة الملزمة على كل حجز مُسوّى** (`settled_at IS NOT NULL`):

$$\text{retained\_commission\_amount} + \text{refunded\_amount} = \text{commission\_amount}$$

| البند | التفاصيل |
|:---|:---|
| **الدالتان** | `settle_booking_internal` · `admin_resolve_dispute` |
| **قاعدة الإغلاق** | **جميع** حالات الإغلاق النهائي تمر عبر `settle_booking_internal` |
| **النزاع** | تصفير `settled_at` عند الدخول في `disputed` حتى حسم النزاع |

---

### 3.و ⏱️ الإغلاق التلقائي بعد الإرجاع وتجميده عند النزاع

| البند | التفاصيل |
|:---|:---|
| **المهمة** | جدولة تلقائية |
| **الشرط** | حجوزات في `returned` > **48 ساعة** |
| **الانتقال** | `returned` → `completed` |
| **الاستثناء** | **لا** تحويل عند وجود `disputed` أو شكوى مفتوحة |

---

### 3.ز 🔒 حجب أعمدة أرقام الحسابات الخاصة بالاسترداد

```sql
REVOKE SELECT (customer_refund_rib) ON public.bookings FROM anon, authenticated;
REVOKE SELECT (recipient_rib)       ON public.payouts  FROM anon, authenticated;
```

> **النتيجة**: لا قراءة مباشرة من `anon` أو `authenticated` — الوصول حصراً عبر الخادم.

---

### 3.ح 🎛️ الواجهات الإدارية المالية المكتملة (`AdminConsole.tsx` و`AdminPlatformBanksManager.tsx`)

| المكون والنافذة | الوظيفة الهندسية والتطبيق الفعلي |
|:---|:---|
| **`AdminPlatformBanksManager.tsx`** | مكون متخصص لإدارة حسابات وبنوك المنصة: إضافة، تعديل، نسخ رقم الحساب، تبديل التفعيل (`toggle_platform_bank`)، ورفع الشعار خادمياً. |
| **نافذة رفض الوصل (`reject_payment`)** | نافذة منبثقة تفرض تدوين سبب الرفض، تعيد الحجز إلى `pending_payment`، وتمدد الصلاحية 24 ساعة مع إظهار أخطاء الـ API بوضوح. |
| **نافذة حسم النزاع (`resolve_dispute`)** | نافذة منبثقة تعرض فقط أنماط SQL المعتمدة (`resolved_customer`, `resolved_agency`, `resolved_split`) مع تحقق تفاعلي من معادلة الصيانة. |
| **تخصيص عمولة الوكالة (`commission_override`)** | إمكانية تخصيص نسبة عمولة خاصة للوكالة (تظهر بشارة مخصصة) وحفظها أو تصفيرها للعودة إلى النسبة الافتراضية. |
| **التحقق الآلي (`karyaAdminFinancialUi.test.tsx`)** | حزمة اختبارات شاملة (7 اختبارات) تؤكد عمل كافة التدفقات المالية أعلاه بنسبة نجاح 100%. |

---

## 4. بطاقة المرجع السريع

| السؤال | الجواب |
|:---|:---|
| **هل قيد 24 رقماً مفعّل؟** | ❌ **ملغى بالكامل** — «رقم الحساب» حر الطول لكافة البنوك ووكالات الأداء |
| **هل تُعاد تسمية أعمدة `*_rib`؟** | ❌ **لا** — مرتبطة بدوال `0004`/`0005` و`REVOKE` في `0003`/`0008` |
| **نسبة العمولة / المستحقات؟** | 10% / 90% افتراضياً (مع دعم تخصيص نسبة الوكالة `commission_override`) |
| **منع الحجز المزدوج؟** | `FOR UPDATE OF c` + `EXCLUDE USING gist` على `[delivery_at, return_at)` |
| **حاوية الوصولات؟** | `payment-receipts` خاصة (`public = false`) + Signed URLs |
| **متى تُحجب PII؟** | قبل `payment_verified` في `agency_get_bookings` |
| **عتبة التقييد / الإيقاف؟** | `warning_count >= 2` / `>= 3` |
| **الترحيل المعني بالتحسينات؟** | `0007_financial_hardening.sql` |
| **ما منع تكرار مرجع التحويل؟** | فهرس فريد جزئي `uniq_booking_bank_transfer_ref` |
| **كم عدد الأبناك المسموح؟** | **غير محدود** في `platform_banks` وتدار بمكون `AdminPlatformBanksManager` |
| **المعادلة المحاسبية الملزمة؟** | `retained_commission + refunded = commission` |
| **متى يُغلق `returned` تلقائياً؟** | بعد **48 ساعة** عبر مهمة Cron المستقلة ما لم يكن `disputed` أو شكوى مفتوحة |

---

> **حالة الوثيقة**: `✅ APPROVED` — `v1.2` · `2026-12-03` · مصدر الحقيقة: الكود الفعلي.