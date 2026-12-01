# وثيقة السياسة المالية المعتمدة لمنصة Karya

توثّق هذه الوثيقة التحسينات المالية والمحاسبية المعتمدة لتعزيز موثوقية المدفوعات والاستردادات وحسم النزاعات في منصة **Karya**، مع الالتزام الكامل ببنية الكود الصارمة للنظام (`migrations/0001..0006`، طبقة الخادم `/api/*`، محرك الحالات `transition_booking_status`، واختبارات الأمان `karyaPolicyAndSecurity.test.ts`).

---

## 1. المبدأ الحاكم الأول: «رقم الحساب المرن» بدلاً من قيد الـ RIB (24 رقماً)

* **إلغاء قيد 24 رقماً بالكامل:** لا تُفرض قاعدة `24 رقماً` على أي رقم حساب في الواجهة أو الخادم أو PostgreSQL، لأن قنوات التحويل والاسترداد في Karya تشمل الحسابات البنكية بمختلف صيغها، ووكالات التحويل (مثل Cash Plus)، وأرقام الهواتف.
* **التسمية في الواجهة (UI/Copy):** استبدال مصطلح `RIB` الظاهر للمستخدم والمدير بمصطلح **«رقم الحساب»** (`BankTransferCheckout.tsx`، `MyBookingsView.tsx`، `AdminConsole.tsx`)، مع قبول أي رقم حساب غير فارغ دون قيود تنسيق صلبة.
* **التوافق الخلفي في قاعدة البيانات (Backward Compatibility):**
  * **لا تُعاد تسمية الأعمدة الحالية** (`platform_banks.rib`, `agencies.bank_rib`, `bookings.customer_refund_rib`, `payouts.recipient_rib`) في الهجرات `0001`–`0006`.
  * السبب الهندسي: هذه الأسماء مرتبطة بدوال `0004`/`0005` وبقيود `REVOKE SELECT (..., bank_rib)` في `0003` التي يتحقق منها الاختبار الآلي `src/lib/__tests__/karyaPolicyAndSecurity.test.ts` نصياً.
  * تُترك هذه الأعمدة من نوع `TEXT` حرة الطول بعد `TRIM` فقط، وتُعامل منطقياً وواجهياً على أنها **«رقم الحساب»**.

---

## 2. ما يُبقى كما هو في Karya (نقاط القوة الحالية)

1. **نموذج التقسيم (10% / 90%):** احتساب `commission_amount` (10%) و`agency_payout_amount` (90%) خادمياً داخل `create_booking`.
2. **منع الحجز المزدوج:** قفل `FOR UPDATE OF c` + قيد الاستبعاد `EXCLUDE USING gist` على النطاق `[delivery_at, return_at)`.
3. **خصوصية البيانات والتخزين:** حاوية `payment-receipts` الخاصة (`public = false`) مع Signed URLs عبر `/api/bookings/receipt-upload` و`/api/admin/receipt-url`، وحجب PII قبل `payment_verified` في `agency_get_bookings`.
4. **نظام الإنذارات المتدرج:** مطبق بالفعل في `admin_handle_complaint` (`warning_count >= 2` تقييد، `>= 3` إيقاف تلقائي) ولا يحتاج إلى تكرار.

---

## 3. التحسينات المالية المستخلصة وخطة تنفيذها الآمن (`0007_financial_hardening.sql`)

تُنفذ جميع الإضافات في ملف هجرة جديد (`0007_financial_hardening.sql`) **دون تعديل `0001`–`0006`**.

### أ. منع تكرار مرجع التحويل وتنظيف الملفات اليتيمة
* **التطوير المقترح:**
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
  * توسيع `submit_payment_receipt(...)` بإضافة معاملات اختيارية في نهاية التوقيع (`p_transfer_reference TEXT DEFAULT NULL`, `p_sender_account_name TEXT DEFAULT NULL`) للحفاظ على التوافق الخلفي.
* **الضابط الأمني للتخزين:** لا يُسمح بحذف الملفات اليتيمة من المتصفح عبر سياسة `DELETE` لـ `anon` على `payment-receipts`؛ بل يتم الحذف عبر مسار خادم محمي (`service_role`) أو ضمن مهمة التنظيف الدورية (`0006`).

### ب. إدارة عدد غير محدود من التطبيقات البنكية وقنوات الاستقبال ورفع شعاراتها من لوحة الإدارة
* **تجاوز قيد «6 أبناك و4 وكالات»:**
  * بخلاف المرجع الخارجي الذي يقيّد المنظومة بعشر مؤسسات ثابتة، يبقى جدول `platform_banks` في **Karya** مفتوحاً **لعدد غير محدود** من الأبناك، التطبيقات البنكية، أو وكالات الأداء دون أي حد أقصى للصفوف أو قيد `CHECK` على `code`.
  * يمكن إضافة عمود اختياري `channel_type TEXT NOT NULL DEFAULT 'bank'` (`'bank' | 'banking_app' | 'payment_agency'`) للتمييز التنظيمي فقط دون فرض قيود تنسيق صلبة على رقم الحساب.
* **رفع الشعارات (`logo_url`) عبر الخادم فقط:**
  * العمود `platform_banks.logo_url` موجود مسبقاً في `0001_extensions_and_core_tables.sql`.
  * يُرفع الشعار من لوحة الإدارة (`AdminConsole.tsx`) عبر `/api/admin/action` (`upsert_platform_bank`) بصلاحية `service_role` وبنفس الضوابط الأمنية لصور الكتالوج (صيغ `JPG / PNG / WebP` بحد أقصى `5MB`) إلى حاوية التخزين العامة (مثل مسار `bank-logos/` في `car-photos` أو حاوية `bank-logos` مستقلة في `0007`) دون منح المتصفح أي صلاحية رفع مباشرة.
  * تحديث واجهة `PlatformBank` في `src/types/karya.ts` بإضافة `logo_url?: string | null` وتحديث `BankLogo.tsx` لعرض الصورة المرفوعة مع العودة تلقائياً لأيقونات SVG الافتراضية عند غيابها، مع التفاف الشبكة تلقائياً في `BankTransferCheckout.tsx` لأي عدد من البطاقات.
* **تعطيل القوالب الوهمية، الظهور في لوحة الإدارة، وتنبيه التشغيل (`Fail-Closed`):**
  * تعطيل الحسابات القالبية المبدئية (`is_active = false`) لحين إدخال أرقام الحسابات الحقيقية وتفعيلها إدارياً، مع الإبقاء على سلوك `Fail-Closed` في `BookingModal.tsx`.
  * **تنبيه تشغيلي إلزامي عند الإطلاق:** بما أن الواجهة ترفض الإكمال بأمان في الإنتاج (`Fail-Closed`) عند غياب حسابات نشطة، يجب على الإدارة تفعيل حساب واحد حقيقي على الأقل من لوحة التحكم قبل استقبال حجوزات العملاء.
  * تحديث `admin_get_dashboard_data` في `0007` لتُرجع جميع سجلات `platform_banks` (النشطة والمعطّلة) إلى لوحة الإدارة.
  * إضافة دوال `admin_upsert_platform_bank(...)` و`admin_toggle_platform_bank(...)` محمية بـ `is_admin_or_pin`، مع تفضيل التعطيل (`is_active = false`) على الحذف لأن `bookings.platform_bank_id` مرتبط بـ `platform_banks(id)` لحفظ السجل التاريخي للحجوزات (ويُسمح بالحذف فقط إن لم يرتبط الحساب بأي حجز).
  * استخدام مسمى **«رقم الحساب»** في جميع حقول لوحة الإدارة دون قيد 24 رقماً.

### ج. رفض الوصل الإداري (`admin_reject_payment`)
* **التطوير المقترح:**
  * إضافة عمود مستقل `payment_rejection_reason TEXT` في `bookings` لسبب رفض وصل الدفع، بدلاً من إعادة استخدام `rejected_reason` المخصص لاعتذار الوكالة (`agency_reject_booking`), منعاً لاختلاط الرسائل في الواجهة.
  * إضافة إجراء `admin_reject_payment(p_booking_id, p_reason, p_admin_pin)` لرفض وصولات التحويل غير المطابقة أو غير المقروءة مع سبب إلزامي، وإرجاع الحجز من `payment_uploaded` إلى `pending_payment` مع **تجديد `expires_at = NOW() + INTERVAL '24 hours'`** (لأن `submit_payment_receipt` يصفّر `expires_at` عند الرفع، وتركها `NULL` سيجمد السيارة للأبد دون انتهاء صلاحية)، مع تسجيل الحدث في `booking_status_history` و`audit_logs`.
* **شرط عدم الكسر:**
  * الإبقاء على نفس الـ **14 حالة** الحالية دون إضافة حالة جديدة لحماية اختبار `toHaveLength(14)` في `karyaPolicyAndSecurity.test.ts`.
  * تحديث انتقال `payment_uploaded -> pending_payment` بالتطابق التام في المواضع الثلاثة معاً:
    1. `guard_booking_update()` (`0007`)
    2. `transition_booking_status()` (`0007`)
    3. `BOOKING_TRANSITIONS` في `src/lib/bookingPolicy.ts`.

### د. إلزام مرجع التحويل عند صرف الاسترجاع (`admin_mark_payout_sent`)
* **التطوير المقترح:**
  * العمود `payouts.bank_transfer_reference` موجود مسبقاً في `0001`. تُحدَّث `admin_mark_payout_sent` ومسار `/api/admin/action` لتقبّل `p_bank_transfer_reference TEXT DEFAULT NULL` (مع فرض إدخاله من واجهة لوحة الإدارة عند تأكيد التحويل) وتخزينه مع `sent_at` وتوثيقه في `audit_logs`.

### هـ. توحيد التسوية المحاسبية، معادلة الحفظ، وحسم النزاعات (`settle_booking_internal` و`admin_resolve_dispute`)
* **نطاق المعادلة وتوحيد المنطق:**
  * إضافة أعمدة التسوية إلى `bookings`:
    * `settled_at TIMESTAMPTZ`
    * `retained_commission_amount NUMERIC(10,2)`
    * `refunded_amount NUMERIC(10,2)`
  * **نطاق الحساب:** تخص معادلة الحفظ **مبلغ تأكيد الحجز (10% — `commission_amount`) فقط** ولا تمس حصة الوكالة المدفوعة مباشرة عند الاستلام (`agency_payout_amount` / 90%).
  * **معادلة الحفظ الملزمة** على كل حجز مُسوّى (`settled_at IS NOT NULL`):
    $$\text{retained\_commission\_amount} + \text{refunded\_amount} = \text{commission\_amount}$$
  * **الدالة الداخلية الموحدة (`settle_booking_internal`):**
    * تمر جميع حالات الإغلاق النهائي عبر `settle_booking_internal(...)`.
  * **قرارات حسم النزاع عبر `admin_resolve_dispute`:**
    * `resolved_agency`, `resolved_customer`, `resolved_split`.

### و. الإغلاق التلقائي بعد الإرجاع وتجميده عند النزاع
* تحويل الحجوزات الباقية في حالة `returned` أكثر من 48 ساعة إلى `completed` بشرط عدم وجود نزاع مفتوح.

---

## 4. قائمة التحقق قبل دمج أي تنفيذ فعلي
1. الحفاظ على ملفات `0001`–`0006` كما هي ووضع التغييرات الجديدة في `0007_financial_hardening.sql`.
2. الحفاظ على الـ **14 حالة** نفسها وتطابق مصفوفة الانتقالات بين `guard_booking_update` و`transition_booking_status` و`src/lib/bookingPolicy.ts`.
3. تمرير جميع المعاملات الجديدة المضافة لدوال قائمة بـ `DEFAULT NULL` في SQL لمنع كسر التوافق الخلفي.
4. نجاح جميع الفحوصات (`npm run lint`, `npm test`, `npm run build`).
