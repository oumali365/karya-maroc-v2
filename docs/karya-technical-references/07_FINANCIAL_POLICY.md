---
project: Karya
document_status: approved
version: 1.0
last_verified: 2026-12-01
source_of_truth: actual_code
---

# السياسة المالية والمحاسبية المعتمدة — Karya

توثّق هذه الوثيقة السياسات المالية والمحاسبية المعتمدة لتعزيز موثوقية المدفوعات، الاستردادات، وحسم النزاعات في منصة **Karya**، مع الالتزام الكامل ببنية الكود الصارمة للنظام (`migrations/0001..0008`، طبقة الخادم `/api/*`، محرك الحالات `transition_booking_status`، واختبارات الأمان `karyaPolicyAndSecurity.test.ts`).

---

## 1. المبدأ الحاكم الأول: «رقم الحساب المرن» بدلاً من قيد الـ RIB (24 رقماً)

* **إلغاء قيد 24 رقماً بالكامل:** لا تُفرض قاعدة `24 رقماً` على أي رقم حساب في الواجهة أو الخادم أو PostgreSQL، لأن قنوات التحويل والاسترداد في Karya تشمل الحسابات البنكية بمختلف صيغها، ووكالات التحويل (مثل Cash Plus)، وأرقام الهواتف.
* **التسمية في الواجهة (UI/Copy):** استبدال مصطلح `RIB` الظاهر للمستخدم والمدير بمصطلح **«رقم الحساب»** (`BankTransferCheckout.tsx`، `MyBookingsView.tsx`، `AdminConsole.tsx`)، مع قبول أي رقم حساب غير فارغ دون قيود تنسيق صلبة.
* **التوافق الخلفي في قاعدة البيانات (Backward Compatibility):**
  * **لا تُعاد تسمية الأعمدة الحالية** (`platform_banks.rib`, `agencies.bank_rib`, `bookings.customer_refund_rib`, `payouts.recipient_rib`) في الهجرات `0001`–`0008`.
  * السبب الهندسي: هذه الأسماء مرتبطة بدوال `0004`/`0005` وبقيود `REVOKE SELECT (..., bank_rib)` في `0003`/`0008` التي يتحقق منها الاختبار الآلي `src/lib/__tests__/karyaPolicyAndSecurity.test.ts` نصياً.
  * تُترك هذه الأعمدة من نوع `TEXT` حرة الطول بعد `TRIM` فقط، وتُعامل منطقياً وواجهياً على أنها **«رقم الحساب»**.

---

## 2. الثوابت المالية والمحاسبية التي لا غبار عليها

1. **نموذج التقسيم (10% / 90%):** احتساب `commission_amount` (10%) و`agency_payout_amount` (90%) خادمياً داخل `create_booking`.
2. **منع الحجز المزدوج:** قفل `FOR UPDATE OF c` + قيد الاستبعاد `EXCLUDE USING gist` على النطاق `[delivery_at, return_at)`.
3. **خصوصية البيانات والتخزين:** حاوية `payment-receipts` الخاصة (`public = false`) مع Signed URLs عبر `/api/bookings/receipt-upload` و`/api/admin/receipt-url`، وحجب PII قبل `payment_verified` في `agency_get_bookings`.
4. **نظام الإنذارات المتدرج:** مطبق بالفعل في `admin_handle_complaint` (`warning_count >= 2` تقييد، `>= 3` إيقاف تلقائي).

---

## 3. التحسينات المالية المعتمدة في الترحيل (`0007_financial_hardening.sql`)

### أ. منع تكرار مرجع التحويل وتنظيف الملفات اليتيمة
* **التنفيذ المعتمد:**
  * إضافة الأعمدة التالية إلى `bookings`:
    * `transfer_reference TEXT` (مرجع التحويل المدخل من العميل)
    * `sender_account_name TEXT` (اسم صاحب الحساب المرسل)
    * `transfer_channel_type TEXT NOT NULL DEFAULT 'bank'` (`'bank' | 'payment_agency'`)
  * إنشاء فهرس فريد جزئي يمنع إعادة استخدام نفس مرجع التحويل لنفس القناة:
    ```sql
    CREATE UNIQUE INDEX IF NOT EXISTS uniq_booking_bank_transfer_ref
        ON public.bookings (platform_bank_id, UPPER(TRIM(transfer_reference)))
        WHERE transfer_reference IS NOT NULL
          AND TRIM(transfer_reference) <> ''
          AND status NOT IN ('cancelled', 'rejected');
    ```
  * توسيع `submit_payment_receipt(...)` بإضافة معاملات اختيارية في نهاية التوقيع للحفاظ على التوافق الخلفي.

### ب. إدارة التطبيقات البنكية وقنوات الاستقبال ورفع شعاراتها من لوحة الإدارة
* **تجاوز قيد الأبناك المحدودة:** جدول `platform_banks` في **Karya** مفتوح **لعدد غير محدود** من الأبناك، التطبيقات البنكية، أو وكالات الأداء دون أي حد أقصى للصفوف.
* **رفع الشعارات (`logo_url`) عبر الخادم فقط:** يُرفع الشعار من لوحة الإدارة عبر `/api/admin/action` (`upsert_platform_bank`) بصلاحية `service_role` إلى حاوية التخزين دون منح المتصفح أي صلاحية رفع مباشرة.

### ج. رفض الوصل الإداري (`admin_reject_payment`)
* إضافة عمود مستقل `payment_rejection_reason TEXT` في `bookings` لسبب رفض وصل الدفع.
* إجراء `admin_reject_payment` لرفض الوصولات غير المطابقة وإرجاع الحجز من `payment_uploaded` إلى `pending_payment` مع **تجديد `expires_at = NOW() + INTERVAL '24 hours'`** وتوثيق الحدث في `audit_logs`.

### د. إلزام مرجع التحويل عند صرف الاسترجاع (`admin_mark_payout_sent`)
* تقبّل `p_bank_transfer_reference TEXT` (مع فرض إدخاله من لوحة الإدارة عند تأكيد التحويل) وتخزينه مع `sent_at` وتوثيقه في `audit_logs`.

### هـ. توحيد التسوية المحاسبية وحسم النزاعات (`settle_booking_internal` و`admin_resolve_dispute`)
* **معادلة الحفظ الملزمة** على كل حجز مُسوّى (`settled_at IS NOT NULL`):
  $$\text{retained\_commission\_amount} + \text{refunded\_amount} = \text{commission\_amount}$$
* تمرير **جميع** حالات الإغلاق النهائي عبر `settle_booking_internal`، وتصفير `settled_at` عند الدخول في `disputed` لحين حسم النزاع.

### و. الإغلاق التلقائي بعد الإرجاع وتجميده عند النزاع
* تحويل الحجوزات التي بقيت في حالة `returned` أكثر من **48 ساعة** إلى `completed` عبر مهمة الجدولة، **بشرط عدم وجود حالة `disputed` أو شكوى مفتوحة**.

### ز. حجب أعمدة أرقام الحسابات الخاصة بالاسترداد (`REVOKE SELECT`)
* سحب صلاحية القراءة المباشرة من `anon` و`authenticated` على `bookings.customer_refund_rib` و`payouts.recipient_rib`.
