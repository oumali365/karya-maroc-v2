# 🗺️ خارطة تنفيذ نظام التحقق من الوكالات واستعادة الحسابات عبر WhatsApp OTP

> **تصور هندسي مستقبلي** (`draft` · `v1.0` · `2026-12-01`) — لم يُنفَّذ بعد في الكود أو قاعدة البيانات أو الواجهات.

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>📝 مسودة</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>1.0</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-01</code></td></tr>
<tr><td><b>مصدر الحقيقة</b></td><td colspan="3">الكود الفعلي — الوثيقة <b>تصور مستقبلي فقط</b></td></tr>
<tr><td><b>المرجع التنفيذي الحالي</b></td><td colspan="3"><a href="./00_INDEX.md">00_INDEX.md</a> · <a href="./04_API_REFERENCE.md">04_API_REFERENCE.md</a> · <a href="./05_DATABASE_AND_MIGRATIONS.md">05_DATABASE_AND_MIGRATIONS.md</a> · <a href="./06_SECURITY_AND_INVARIANTS.md">06_SECURITY_AND_INVARIANTS.md</a></td></tr>
</table>

> [!WARNING]
> **هذه الوثيقة تصور مستقبلي (`draft`)** — كل ما ورد فيها من جداول ودوال ونقاط API **غير منفذ حالياً**. المرجع التنفيذي هو الكود الفعلي والوثائق المعتمدة أعلاه.

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:-:|:------|:------|
| [1](#1-ملخص-التصور) | ملخص التصور | الهدفان التشغيليان |
| [2](#2-الوضع-الحالي-المثبت-بالكود) | الوضع الحالي | 5 محاور مثبتة |
| [3](#3-الفجوات-والقيود-الحالية) | الفجوات | 8 قيود هندسية |
| [4](#4-البنية-المستقبلية-المقترحة) | البنية المقترحة | `AgencyVerificationService` |
| [5](#5-تدفق-تسجيل-الوكالات) | تدفق التسجيل | 5 خطوات |
| [6](#6-سياسة-استعادة-الحساب) | استعادة الحساب | 7 خطوات + سياسة انتقال |
| [7](#7-تصميم-قاعدة-البيانات-المقترح) | قاعدة البيانات | ترحيل `0009_*` |
| [8](#8-واجهات-api-المستقبلية) | واجهات API | 5 مسارات |
| [9](#9-التكامل-مع-meta-whatsapp-cloud-api) | تكامل Meta | 5 متطلبات |
| [10](#10-المتطلبات-الأمنية) | الأمان | 11 ضابطاً |
| [11](#11-خطة-التنفيذ-المرحلية) | خطة التنفيذ | 5 مراحل |
| [12](#12-التكلفة-والاعتماديات) | التكلفة | تقدير شهري |
| [13](#13-الاختبارات-ومعايير-القبول) | الاختبارات | 3 مصفوفات |
| [14](#14-المخاطر-والبدائل) | المخاطر | 5 مخاطر + 3 بدائل |
| [15](#15-ما-تم-وما-لم-يتم-إنجازه) | النطاق | ما تم / ما لم يتم |

---

## 1. ملخص التصور

بناء منظومة خادمية مركزية باسم **`AgencyVerificationService`** فوق البنية الحالية لمنصة Karya — **دون** إعادة بناء المصادقة الحالية، أو فرض بريد إلكتروني، أو استبدال الجلسات بـ Supabase Auth.

### الهدفان التشغيليان

| # | الهدف | الآلية |
|:-:|:---|:---|
| 1 | **التحقق من ملكية الهاتف عند تسجيل وكالة** | OTP 6 أرقام عبر WhatsApp (Meta Cloud API) قبل إنشاء `public.agencies` |
| 2 | **استعادة PIN ذاتياً عند النسيان** | OTP عبر WhatsApp → تعيين PIN جديد + إبطال الجلسات السابقة |

> [!IMPORTANT]
> **فصل صارم**: `phone_verified_at` (تحقق تقني) ≠ `verification_status` (اعتماد تجاري). الثاني يبقى حصراً بيد إدارة المنصة.

---

## 2. الوضع الحالي المثبت بالكود

### 2.1 🔐 التسجيل والدخول عبر الهاتف و PIN

| البند | التفاصيل |
|:---|:---|
| **الواجهة** (`AgencyPortal.tsx`) | تبديل `login`/`register` — «بدون بريد إلكتروني أو حساب بنكي» |
| **حقول التسجيل** | `name`, `phone`, `city`, `pin` (4+), `lat`/`lng`, `termsAccepted` |
| **حقول الدخول** | `phone`, `pin` فقط |
| **نقطة الخادم** (`agencyHandlers.ts`) | `handleAgencyAuth` → CSRF + `checkRateLimit('agency-auth:'+ip, 10, 15min)` |
| **RPCs** | `login_agency_by_phone` / `register_agency_by_phone` عبر `service_role` |
| **Fail-Closed** | غياب `SUPABASE_*` → `503` (لا تخزين وهمي) |

### 2.2 🛡️ الجلسات والأمان الخادمي

| البند | التفاصيل |
|:---|:---|
| **إنشاء الجلسة** | `create_agency_session(id, 168)` → token عشوائي 32B hex، تخزين `SHA-256` فقط |
| **الصلاحية** | 7 أيام (168 ساعة) |
| **Cookie** | `karya_agency_session` — `HttpOnly; Path=/; Max-Age=604800` (+ `Secure; SameSite=None; Partitioned` في الإنتاج) |
| **التوقيع** | `HMAC-SHA256` عبر `encodeAgencyCookie` |
| **بديل الذاكرة** | `Authorization: Bearer` — **ممنوع** `localStorage`/`sessionStorage`/PIN في المتصفح (تتحقق منه الاختبارات) |
| **التنظيف** | `expire_stale_pending_bookings` تحذف جلسات > 7 أيام منتهية |

### 2.3 🗄️ دوال PostgreSQL والصلاحيات

| الترحيل | المحتوى |
|:---|:---|
| `0001` | جدول `agencies` — `id`, `owner_id`, `name`, `phone`, `whatsapp_phone`, `city`, `pin_hash` (bcrypt), `terms_accepted_at`, `verification_status`, `restriction_level`, `trust_score`, `warning_count`, `strike_count` + فهرس فريد `REGEXP_REPLACE(phone,'[^0-9]','','g')` |
| `0003` + `0008` | RLS على `agencies` و`agency_sessions` — سحب `pin_hash`/`bank_*` من `anon, authenticated` · سحب `phone`/`whatsapp_phone`/`commercial_register` من `anon` · حصر دوال الجلسات بـ `service_role` |
| `0005` | `register_agency_by_phone`, `login_agency_by_phone`, `agency_change_pin`, `agency_update_profile`, `agency_delete_account` + 14 إجراءً تحت `POST /api/agency/action` |
| `0005` | `admin_verify_agency` (اعتماد تجاري) · `get_nearby_cars` (`0004`) و`admin_get_dashboard_data` تتحقق `verified` وليست `suspended` |

### 2.4 🔄 آلية استعادة الحساب الحالية

| المسار | السلوك |
|:---|:---|
| **الواجهة** (`AgencyPortal.tsx:1083–1124`) | زر «نسيت الرمز السري؟» → إرشاد للتواصل مع الإدارة |
| **الإدارة** (`AdminConsole.tsx:264–295` + `adminHandlers.ts`) | `admin_reset_agency_pin(p_agency_id, p_new_pin, p_admin_pin)` → تحديث `pin_hash` + إبطال كل `agency_sessions` |
| **التداول** | PIN مؤقت يُبلَّغ يدوياً → الوكالة تغيّره لاحقاً |

### 2.5 🌐 البيئة التشغيلية

| البند | التفاصيل |
|:---|:---|
| **المعمارية** | Express (`server.ts`، منفذ 3000) + 14 دالة Serverless (`api/**/*.ts`) على Vercel — منطق مشترك في `src/server/*` |
| **متغيرات `.env.example`** | `ADMIN_PIN`, `ADMIN_SESSION_SECRET`, `CRON_SECRET`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPPORT_WHATSAPP` |

---

## 3. الفجوات والقيود الحالية

| # | الفجوة | الأثر |
|:-:|:---|:---|
| 1 | **Zero Ownership Proof** | أي شخص يسجل برقم لا يملكه → يحجز الرقم ويمنع مالكه |
| 2 | **اعتماد الاستعادة على تدخل بشري + PIN مؤقت** | غير قابل للتوسع، احتكاك تشغيلي، نافذة تداول نصي |
| 3 | **تطبيع الهاتف قاصر عن E.164** | `0612345678` ≠ `+212612345678` ≠ `00212612345678` → تسجيلات مكررة + عجز Meta Cloud API |
| 4 | **Rate Limit في الذاكرة** (`rateLimitStore`) | لا يصمد عبر Vercel Serverless الموزع |
| 5 | **توقيع الجلسات بـ `ADMIN_SESSION_SECRET`** + بديل عشوائي عند الغياب | إبطال الكوكيز عند إعادة التشغيل + خلط نطاقات التوقيع |
| 6 | **`agency_update_profile`** يعدّل `phone` دون إعادة تحقق | استيلاء على رقم دون إثبات ملكية |
| 7 | **تفصيل صلاحيات RPCs** | `register/login_agency_by_phone` لم تُسحب من `authenticated` (بخلاف `0008`) + `checkRateLimit` = 10 مقابل 8 في `04_API_REFERENCE.md` |
| 8 | **`admin_reset_agency_pin`** يعمل بغض النظر عن `verification_status`/`restriction_level` | تجاوز الحظر الإداري نظرياً |

---

## 4. البنية المستقبلية المقترحة

### المخطط المعماري

```
┌─────────────────────────────────────────────────────────────────────────┐
│ الواجهة الأمامية — src/components/AgencyPortal.tsx                      │
│  • التسجيل:   [رقم الهاتف] → [OTP 6 أرقام] → [بيانات الوكالة + PIN]    │
│  • الاستعادة: [نسيت PIN] → [رقم الهاتف] → [OTP] → [PIN جديد]          │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTPS + CSRF (X-Requested-With / Origin)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ نقاط API المستقبلية — api/agency/verification/* + src/server/*          │
│  • POST /api/agency/verification/request-otp                            │
│  • POST /api/agency/verification/verify-otp                             │
│  • POST /api/agency/auth (register مع verificationToken)                │
│  • POST /api/agency/recovery/reset-pin                                  │
│  • GET/POST /api/webhooks/whatsapp (اختياري)                            │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────────────┐ ┌───────────────────────────────┐
│ AgencyVerificationService             │ │ Meta WhatsApp Cloud API       │
│  • تطبيع الهاتف → E.164               │ │  • Graph API v21.0+           │
│  • OTP عشوائي آمن (6 أرقام)          │ │  • قالب Authentication معتمد  │
│  • تجزئة HMAC-SHA256 + pepper         │ │  • أسرار الخادم فقط           │
│  • Rate Limit موزع في DB              │ └───────────────────────────────┘
│  • verification_token أحادي الاستخدام │
└───────────────────────────────┬───────┘
                                │ service_role فقط
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ PostgreSQL (Supabase) — ترحيل مستقبلي 0009_*                            │
│  • agency_otp_challenges (تجزئة OTP، محاولات، صلاحية، غرض)              │
│  • agency_verification_tokens / عمود استهلاك                            │
│  • phone_e164 + phone_verified_at في public.agencies                    │
│  • دوال RPC ذرية محصورة بـ service_role + audit_logs                   │
└─────────────────────────────────────────────────────────────────────────┘
```

### مبادئ المعمارية

| المبدأ | التطبيق |
|:---|:---|
| **فصل التحقق التقني عن الاعتماد التجاري** | OTP يثبت `phone_verified_at = NOW()` فقط · التسجيل يبقى `verification_status = 'pending'` دائماً · الاعتماد عبر `admin_verify_agency` |
| **عدم الاعتماد على متصفح العميل** | لا يُرسل OTP ولا تجزئته للمتصفح · بعد النجاح: `verification_token` قصير الأمد (10 دقائق)، غرض واحد، مربوط بـ `phone_e164` المُطبّع، تجزئته في القاعدة، استخدام مرة واحدة |

---

## 5. تدفق تسجيل الوكالات

| الخطوة | الإجراء | التفاصيل الحرجة |
|:-:|:---|:---|
| **1** | **إدخال رقم الهاتف** | المستخدم: `06XXXXXXXX` أو `+2126XXXXXXXX` → `POST /api/agency/verification/request-otp` بـ `{ purpose: 'register', phone }` |
| **2** | **المعالجة الخادمية** | تطبيع → `E.164` · التحقق من عدم وجود `phone_e164` مسجل (خطأ واضح: «رقم مسجل مسبقاً») · فحص Rate Limit (IP + Phone) |
| **3** | **إنشاء التحدي + إرسال WhatsApp** | إبطال أي تحدي نشط سابق · `crypto.randomInt(100000, 1000000)` · تجزئة `HMAC-SHA256(OTP_PEPPER_SECRET + challengeId)` · صلاحية 5 دقائق، 5 محاولات · إرسال قالب `Authentication` · فشل Meta → `failed` + خيار إعادة المحاولة |
| **4** | **التحقق** | `POST /verify-otp` · `FOR UPDATE` ذري على التحدي · فحص `expires_at > NOW()` و`consumed_at IS NULL` و`attempt_count < max` · عدم التطابق → `attempt_count++` · التطابق → `verified_at = NOW()` + `verificationToken` (10 دقائق) |
| **5** | **استكمال التسجيل** | إرسال `name`, `city`, `pin`, `termsAccepted`, `verificationToken` → `/api/agency/auth` (`register`) · المعاملة الذرية: استهلاك التذكرة + إنشاء الوكالة (`phone_e164`, `phone_verified_at`, `phone_verification_method='whatsapp_otp'`, `verification_status='pending'`) + جلسة + `audit_logs` |

---

## 6. سياسة استعادة الحساب

### 6.1 مقارنة الوضع الحالي vs المستقبلي

| البُعد | الحالي (Legacy) | المستقبلي (Target) |
|:---|:---|:---|
| **الاستعادة الاعتيادية** | تواصل مع الإدارة → PIN مؤقت | ذاتي عبر WhatsApp OTP من `AgencyPortal.tsx` |
| **دور الإدارة** | `reset_agency_pin` لكل حالة نسيان | **ممنوع في المسار الاعتيادي** · استثنائي فقط (فقدان الشريحة / تغيير رقم بعد توثيق السجل التجاري) |
| **تداول PIN مؤقت** | يُنشأ ويُبلَّغ يدوياً | **ممنوع تماماً** — تعيين مباشر بعد OTP |
| **الحسابات الموقوفة** | يمكن نظرياً إعادة تعيين PIN | **ممنوع منعاً باتاً** عبر المسار الذاتي · لا OTP يتجاوز قيداً إدارياً |
| **تسجيل الدخول الأساسي** | هاتف + PIN | **يبقى كما هو** |

### 6.2 سياسة الانتقال

1. **تشغيل مزدوج**: المسار اليدوي يبقى فعالاً حتى بناء واعتماد WhatsApp OTP.
2. **Feature Flag**: `AGENCY_OTP_RECOVERY_ENABLED=true` بعد جاهزية Meta.
3. **الإزالة النهائية**: إزالة نص «تواصل مع الإدارة» · تقييد `admin_reset_agency_pin` بحالة استثنائية موثقة في `audit_logs` · تحديث `04_API_REFERENCE.md` و`AgencyPortal.tsx`.

### 6.3 التدفق الجديد (7 خطوات)

| # | الخطوة | التفاصيل |
|:-:|:---|:---|
| 1 | «نسيت الرمز السري؟» | فتح نموذج الاستعادة الذاتية |
| 2 | إدخال الهاتف | `POST /request-otp` بـ `{ purpose: 'recovery', phone }` |
| 3 | إرسال OTP (حماية عدم الكشف) | **رقم غير موجود**: لا إرسال + `200 OK` عام · **موقوفة**: لا إرسال + `audit_logs('agency_recovery_blocked_suspended')` + نفس الرد العام · **نشطة**: OTP 6 أرقام، 5 دقائق، إرسال Meta |
| 4 | التحقق | `FOR UPDATE` + فحص `attempt_count ≤ 5` → `resetToken` أحادي الاستخدام (10 دقائق، غرض `recovery` فقط) |
| 5 | تعيين PIN جديد | شاشة PIN + تأكيد + شروط التعقيد (4+ رموز، رفض الضعيف) → `POST /api/agency/recovery/reset-pin` بـ `{ phone, resetToken, newPin }` |
| 6 | تحديث + إبطال | `pin_hash = crypt(newPin, gen_salt('bf'))` · `phone_verified_at = COALESCE(..., NOW())` · `UPDATE agency_sessions SET revoked_at = NOW() WHERE agency_id = ... AND revoked_at IS NULL` |
| 7 | تدقيق | `audit_logs`: `actor_role='agency'`, `action='agency_pin_recovered_via_otp'`, `correlation_id` — **بدون** PIN أو OTP |

---

## 7. تصميم قاعدة البيانات المقترح (`0009_*`)

> ترحيل تراكمي متوافق مع `0001`–`0008` دون المساس ببيانات الوكالات أو الحجوزات.

### 7.1 تعديلات `public.agencies`

| العمود | النوع | الوصف |
|:---|:---|:---|
| `phone_e164` | `TEXT` | رقم دولي موحد + فهرس فريد جزئي `WHERE phone_e164 IS NOT NULL` |
| `phone_verified_at` | `TIMESTAMPTZ` | إثبات التحقق التقني (يبقى `NULL` للقديمة حتى الاستعادة/إعادة التأكيد) |
| `phone_verification_method` | `TEXT` | `'whatsapp_otp'` / `'legacy_manual'` |
| `pin_updated_at` | `TIMESTAMPTZ` | آخر تغيير/استعادة |

> **التوافق الخلفي**: دالة تطبيع تملأ `phone_e164` (`06/07/05` → `2126/2127/2125`) + فحص تعارضات قبل تفعيل الفهرس الفريد.

### 7.2 جدول `public.agency_otp_challenges`

**RLS مفعّل + سحب كامل من `anon, authenticated` + `service_role` فقط**

| العمود | النوع | الوصف |
|:---|:---|:---|
| `id` | `UUID PK` | معرف التحدي |
| `purpose` | `TEXT CHECK IN ('register','recovery','phone_change')` | عزل التحديات حسب السياق |
| `phone_e164` | `TEXT` | الرقم المُطبّع |
| `agency_id` | `UUID FK ON DELETE CASCADE` | `NULL` في `register` |
| `otp_hash` | `TEXT` | `HMAC-SHA256` |
| `attempt_count` / `max_attempts` | `INTEGER` | الافتراضي 0 / 5 |
| `delivery_status` | `TEXT` | `pending`/`sent`/`delivered`/`failed` |
| `provider_message_id` | `TEXT` | `wamid.*` من Meta |
| `expires_at` | `TIMESTAMPTZ` | `NOW() + 5 minutes` |
| `verified_at` | `TIMESTAMPTZ` | وقت نجاح التحقق |
| `action_token_hash` | `TEXT UNIQUE` | `SHA-256` لتذكرة الاستكمال (10 دقائق) |
| `action_token_expires_at` | `TIMESTAMPTZ` | انتهاء التذكرة |
| `consumed_at` | `TIMESTAMPTZ` | وقت الاستهلاك (يمنع إعادة الاستخدام) |
| `request_ip` / `correlation_id` | `TEXT` | مراقبة أمنية / تتبع |
| `created_at` | `TIMESTAMPTZ` | الإنشاء |

**الفهارس**: `idx_otp_challenges_active_phone` على `(phone_e164, purpose, created_at DESC) WHERE consumed_at IS NULL` · `idx_otp_challenges_expires` على `expires_at` · فهرس فريد جزئي يضمن تحدياً نشطاً واحداً.

### 7.3 جدول `public.api_rate_limits`

| العمود | النوع | الوصف |
|:---|:---|:---|
| `rate_key` | `TEXT PK` | `otp_req:ip:...` / `otp_req:phone:...` / `otp_verify:phone:...` |
| `attempt_count` | `INTEGER` | المحاولات في النافذة |
| `window_started_at` | `TIMESTAMPTZ` | بداية النافذة |
| `blocked_until` | `TIMESTAMPTZ` | نهاية الحظر |
| `updated_at` | `TIMESTAMPTZ` | آخر تحديث |

دالة ذرية `check_and_increment_rate_limit(p_key, p_max, p_window_sec, p_block_sec)` محصورة بـ `service_role`.

### 7.4 الدوال المقترحة (`service_role` فقط)

| # | الدالة | الدور |
|:-:|:---|:---|
| 1 | `normalize_moroccan_phone_e164(p_phone)` `IMMUTABLE` | تطبيع قطعي (`06/07/05`, `+212`, `00212`, `212`) |
| 2 | `agency_prepare_otp_challenge(...)` | التحقق من الغرض/الحالة + إبطال السابق + إدراج الجديد |
| 3 | `agency_verify_otp_challenge(...)` | `FOR UPDATE` + فحص الصلاحية والمحاولات + مقارنة `otp_hash` + `action_token_hash` |
| 4 | `register_agency_verified(...)` | استهلاك التذكرة + إنشاء الوكالة + جلسة + `audit_logs` (معاملة ذرية) |
| 5 | `agency_complete_pin_recovery(...)` | `FOR UPDATE` على التحدي والوكالة + منع الموقوفة + استهلاك + تحديث `pin_hash` + إبطال الجلسات + `audit_logs` |
| 6 | توسيع `expire_stale_pending_bookings` | تنظيف `agency_otp_challenges` الأقدم من 24 ساعة و`api_rate_limits` المنتهية |

---

## 8. واجهات API المستقبلية

| المسار | Method | الحماية | السلوك |
|:---|:---:|:---|:---|
| `/api/agency/verification/request-otp` | `POST` | CSRF + Rate Limit (IP+Phone) | تطبيع → OTP → Meta · في `recovery`: رد موحد لا يكشف الحساب |
| `/api/agency/verification/verify-otp` | `POST` | CSRF + Rate Limit (IP+Phone+Challenge) | تحقق 6 أرقام · نجاح → `{ ok: true, verificationToken, expiresInSeconds: 600 }` |
| `/api/agency/auth` *(تطوير)* | `POST` | CSRF + Rate Limit | `register` يشترط `verificationToken` · `login` يبقى كما هو |
| `/api/agency/recovery/reset-pin` | `POST` | CSRF + Rate Limit | استهلاك `resetToken` · تحديث `pin_hash` · إبطال الجلسات · تدقيق |
| `/api/webhooks/whatsapp` *(اختياري)* | `GET`/`POST` | Verify Token + `X-Hub-Signature-256` | تحديث `delivery_status` من أحداث Meta |

> **تحديث لاحق**: عند تعديل الهاتف من الإعدادات (`update_profile`) يُشترط `purpose: 'phone_change'` قبل استبدال `phone_e164`.

---

## 9. التكامل مع Meta WhatsApp Cloud API

### 9.1 متطلبات الإعداد

| # | المتطلب | التفاصيل |
|:-:|:---|:---|
| 1 | **Meta Business Portfolio موثّق** | سجل تجاري / وثائق قانونية للشركة في Meta Business Manager |
| 2 | **تطبيق Meta Developers** | إضافة منتج WhatsApp + ربط WABA |
| 3 | **رقم مخصص ومعتمد** | حقيقي، يستقبل SMS/مكالمة تحقق · **غير مستخدم** في WhatsApp العادي · `Display Name` = Karya |
| 4 | **وسيلة دفع صالحة** | بطاقة دولية مرتبطة بـ WABA — وإلا توقف `Authentication` بعد حدود الاختبار |
| 5 | **System User Token دائم** | صلاحيات `whatsapp_business_messaging` + `whatsapp_business_management` (بدل رموز الاختبار 24 ساعة) |

### 9.2 قالب `Authentication`

| البند | التفاصيل |
|:---|:---|
| **الفئة** | `AUTHENTICATION` حصراً (مرفوض داخل `MARKETING`/`UTILITY`) |
| **الاسم المقترح** | `karya_agency_otp_ar` أو `karya_agency_otp_fr` |
| **النص** | `{{1}} هو رمز التحقق الخاص بك في منصة Karya. صالح لمدة 5 دقائق. لا تشاركه مع أي شخص.` |
| **الزر** | **Copy Code** (تقليل أخطاء النسخ) |
| **الاعتماد** | موافقة Meta الآلية/البشرية قبل الإنتاج · **ممنوع** تغيير النص ديناميكياً خارج `{{1}}` |

### 9.3 آلية الإرسال

- `POST https://graph.facebook.com/v21.0/{WHATSAPP_PHONE_NUMBER_ID}/messages`
- `Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}` + نوع `template` فئة `authentication`
- **التحقق من OTP محلياً** في خادم Karya + Supabase (دور Meta = إيصال فقط)
- `fetch timeout` 8–10 ثوانٍ + معالجة: `#131026` (رقم غير مسجل)، `#131047`، `#130429` (تجاوز حد)، `#131042` (خلل فوترة)

### 9.4 Webhooks (اختيارية)

- **ليست إلزامية** للتحقق (يتم بين المتصفح وخادم Karya).
- **مفيدة** لرصد `failed` بعد `200 OK` (رقم بلا WhatsApp) → تحديث `delivery_status`.
- **المتطلبات**: `HUB_VERIFY_TOKEN` في `GET` + `X-Hub-Signature-256` (`WHATSAPP_APP_SECRET` عبر `crypto.timingSafeEqual`) في `POST`.

### 9.5 متغيرات البيئة الجديدة (خادم فقط — بلا `VITE_`)

`WHATSAPP_CLOUD_API_VERSION` · `WHATSAPP_PHONE_NUMBER_ID` · `WHATSAPP_BUSINESS_ACCOUNT_ID` · `WHATSAPP_ACCESS_TOKEN` · `WHATSAPP_OTP_TEMPLATE_NAME` · `WHATSAPP_OTP_TEMPLATE_LANG` · `WHATSAPP_APP_SECRET` · `WHATSAPP_WEBHOOK_VERIFY_TOKEN` · `OTP_PEPPER_SECRET` · `AGENCY_SESSION_SECRET` · `AGENCY_OTP_ENABLED` / `AGENCY_OTP_RECOVERY_ENABLED`

---

## 10. المتطلبات الأمنية

| # | المتطلب | الآلية الإلزامية |
|:-:|:---|:---|
| 1 | **طول وصلاحية OTP** | 6 أرقام `crypto.randomInt(100000, 1000000)` · 5 دقائق |
| 2 | **استخدام لمرة واحدة** | إبطال التحدي فور النجاح · `consumed_at IS NULL` داخل `FOR UPDATE` |
| 3 | **عدم تخزين OTP صريحاً** | `otp_hash = HMAC-SHA256(OTP_PEPPER_SECRET, challengeId + ':' + phoneE164 + ':' + purpose + ':' + otp)` + `timingSafeEqual` |
| 4 | **Rate Limiting** | طلب: 3/رقم/15د + cooldown 60ث + 10/IP/15د · تحقق: 5/تحدٍ + 10/IP/15د · في `api_rate_limits` (PostgreSQL) |
| 5 | **منع إعادة الاستخدام والسياق** | `purpose` (`register` ≠ `recovery`) + `phone_e164` + `action_token_hash` مرة واحدة |
| 6 | **حماية API** | `verifyCsrfProtection` + `getCorrelationId` + رفض الحمولات غير الصالحة + منع وصول المتصفح لـ `agency_otp_challenges` |
| 7 | **عدم كشف الحسابات** | `recovery`: نفس الرد للرقم الموجود/غير الموجود/الموقوف + توقيت متقارب |
| 8 | **أسرار Meta على الخادم فقط** | `WHATSAPP_*` و`OTP_PEPPER_SECRET` في `process.env` — **ممنوع** في `VITE_*` أو أي رسالة/سجل |
| 9 | **سجل التدقيق** | `agency_otp_requested` · `agency_otp_verified` · `agency_otp_failed` · `agency_otp_blocked_rate_limit` · `agency_recovery_blocked_suspended` · `agency_pin_recovered_via_otp` · `agency_registered_via_otp` — بلا أسرار |
| 10 | **عدم تجاوز التعليق** | منع استعادة `suspended` في `AgencyVerificationService` + RPCs الذرية |
| 11 | **فصل الملكية عن الاعتماد** | `phone_verified_at` = ملكية الهاتف · `verification_status` يبقى `'pending'` حتى `admin_verify_agency` |

---

## 11. خطة التنفيذ المرحلية

### 🚦 لوحة الحالة

| المرحلة | الموضوع | الجهد | التكلفة |
|:---:|:---|:---:|:---:|
| 0 | تحضير Meta وتوثيق الشركة | 2–4 أيام | < $5 |
| 1 | تحصين DB وتوحيد التطبيع | 2–3 أيام | $0 |
| 2 | بناء `AgencyVerificationService` | 3–4 أيام | — |
| 3 | استعادة الحساب الذاتية | 2–3 أيام | — |
| 4 | إلزام التحقق + Webhook | 3–4 أيام | — |

<details>
<summary><b>📘 المرحلة 0 — التحضير التنظيمي واعتماد Meta</b></summary>

- **الهدف**: استيفاء متطلبات Meta قبل أي كود إنتاجي
- **المكونات**: Meta Business Portfolio · رقم مخصص · `.env`
- **التغييرات**: توثيق الشركة · ربط WABA · وسيلة دفع · System User Token · اعتماد قالب `Authentication`
- **الاعتماديات**: وثائق قانونية · رقم نظيف · بطاقة دولية
- **المخاطر**: تأخر Meta Business Verification أو رفض القالب
- **الاختبارات**: إرسال قالب تجريبي من Graph API Explorer/`curl` لرقم `+212`
- **قبول الإنجاز**: وصول `Authentication` حية + `System User Token` فعالة بلا أخطاء فوترة
- **الجهد**: 2–4 أيام (< $5)
</details>

<details>
<summary><b>📗 المرحلة 1 — التحصين المسبق وتوحيد التطبيع</b></summary>

- **الهدف**: `E.164` + Rate Limit موزع + جداول OTP + فصل أسرار الجلسات
- **الملفات**: `0009_*` (مقترح) · `src/server/security.ts` · `.env.example`
- **التغييرات**:
  - `normalize_moroccan_phone_e164` + `phone_e164` + `phone_verified_at` + `phone_verification_method` + `pin_updated_at`
  - `agency_otp_challenges` + `api_rate_limits` (RLS صارم + سحب `anon, authenticated`)
  - `OTP_PEPPER_SECRET` + فصل `AGENCY_SESSION_SECRET`
  - توحيد سحب صلاحيات `register/login_agency_by_phone` من `authenticated`
- **الاعتماديات**: مراجعة أرقام `public.agencies` لتعارضات التطبيع
- **المخاطر**: رقم بصيغتين في البيئة الحية يمنع الفهرس الفريد
- **الاختبارات**: SQL على الترحيل + وحدة للتطبيع والتجزئة
- **قبول الإنجاز**: الترحيل بلا كسر 22 اختبار `vitest` + 5 `supabase/test/`
- **الجهد**: 2–3 أيام ($0)
</details>

<details>
<summary><b>📙 المرحلة 2 — بناء <code>AgencyVerificationService</code> ومزود Meta</b></summary>

- **الهدف**: توليد OTP + تجزئة + تحقق + تكامل Meta (مع Sandbox/Mock للاختبارات)
- **الملفات**: `agencyVerificationService.ts` · `whatsappProvider.ts` · `api/agency/verification/*` (جديد)
- **التغييرات**: `requestOtp`/`verifyOtp` · CSRF · Rate Limit الموزع · Cron التنظيف
- **الاعتماديات**: المراحل 0 + 1
- **المخاطر**: تأخر Graph API في Serverless · أخطاء القالب
- **الاختبارات**: صلاحية 5 دقائق · 5 محاولات · استخدام واحد · عدم كشف `recovery` · رفض الموقوفين
- **قبول الإنجاز**: اجتياز Staging + وصول فعلي عبر WhatsApp
- **الجهد**: 3–4 أيام
</details>

<details>
<summary><b>📕 المرحلة 3 — استعادة الحساب الذاتية (أولوية تشغيلية)</b></summary>

- **الهدف**: إطلاق استعادة PIN عبر OTP ثم إزالة المسار اليدوي
- **الملفات**: `agencyHandlers.ts` · `api/agency/recovery/reset-pin.ts` (جديد) · `AgencyPortal.tsx` · `04_API_REFERENCE.md`
- **التغييرات**: نقطة `reset-pin` + دالة `agency_complete_pin_recovery` + UI «نسيت الرمز» + تقييد `admin_reset_agency_pin` بسبب إداري موثق
- **الاعتماديات**: المرحلة 2 ثابتة في Staging
- **المخاطر**: رقم بلا WhatsApp (يُعالج بمسار دعم استثنائي)
- **الاختبارات**: E2E — إبطال الجلسات القديمة · فشل PIN القديم · نجاح الجديد · رفض `suspended`
- **قبول الإنجاز**: استعادة < 60 ثانية · إبطال فوري · `audit_logs`
- **الجهد**: 2–3 أيام
</details>

<details>
<summary><b>📓 المرحلة 4 — إلزام التحقق + Webhook</b></summary>

- **الهدف**: تحقق إلزامي عند التسجيل + Webhook تتبع التسليم
- **الملفات**: `agencyHandlers.ts` · `AgencyPortal.tsx` · `api/webhooks/whatsapp.ts` (جديد) · `server.ts`
- **التغييرات**: نموذج التسجيل خطوتين · `register_agency_verified` + `verificationToken` · Webhook + `X-Hub-Signature-256` · تحديث `04`/`05`/`AGENCY_OUTREACH_PLAN`
- **الاعتماديات**: نجاح المرحلة 3 في الإنتاج
- **المخاطر**: احتكاك تأخر OTP (يُخفف بزر Copy Code + إعادة إرسال 60 ثانية)
- **الاختبارات**: منع التسجيل بدون Token · منع إعادة الاستخدام · منع `06...` vs `+2126...` · بقاء `'pending'`
- **قبول الإنجاز**: 100% من الجديدة بـ `phone_verified_at` · عدم تأثر القديمة
- **الجهد**: 3–4 أيام
</details>

---

## 12. التكلفة والاعتماديات

> **تسعيرة مرجعية**: `$0.0230` لكل `Authentication` مسلّمة في المغرب (`+212`) · `$0` اشتراك شهري مع Cloud API مباشر (بدون BSP). *تنبيه: تجاوز عتبات التراسل الدولي قد يطبّق Authentication-International الأعلى — يجب إعداد النشاط داخل المغرب.*

### أ. تسجيل جديد (< 100 وكالة/شهر)

| البند | الحساب | القيمة |
|:---|:---|:---:|
| 100 وكالة × 1.2 رسالة (20% إعادة إرسال) | 120 رسالة | **$2.76/شهر** (~28 درهم) |

### ب. استعادة الحساب (منفصلة)

| السيناريو | الرسائل | القيمة |
|:---|:---:|:---:|
| 20 استعادة (15% من 100–300) | 26 | **$0.60/شهر** (~6 دراهم) |
| 50 استعادة | 65 | **$1.50/شهر** (~15 درهماً) |
| 200 استعادة | 260 | **$5.98/شهر** (~60 درهماً) |

### ج. الإجمالي الشهري

> **`$3.50` – `$8.75 USD/شهر`** (~35–90 درهماً) عند التشغيل الكامل، بشرط Cloud API مباشر.

**تكاليف غير متكررة**: رقم مخصص + توثيق تجاري + بطاقة دولية.

### الاعتماديات الست

1. Meta Business موثّق
2. رقم نظيف على WABA
3. وسيلة دفع دولية
4. قالب `Authentication` معتمد (عربي/فرنسي)
5. تنظيف أرقام `public.agencies` إلى `E.164`
6. متغيرات `WHATSAPP_*`, `OTP_PEPPER_SECRET`, `AGENCY_SESSION_SECRET`

---

## 13. الاختبارات ومعايير القبول

### 13.1 مصفوفة الاختبارات

| المستوى | المحتوى |
|:---|:---|
| **وحدة** (`Vitest`) | تطبيع (`06...`, `07...`, `+212...`, `00212...`, مسافات/شرطات) · رفض غير صالح · OTP 6 أرقام + HMAC · انتهاء 5 دقائق/5 محاولات · منع إعادة استخدام `verificationToken`/`resetToken` · عزل `purpose` |
| **قاعدة بيانات** (`supabase/test/06_*`) | RLS على `agency_otp_challenges`/`api_rate_limits` (لا وصول `anon`/`authenticated`) · تزامن ذري على استهلاك التذكرة · `verification_status='pending'` دائماً · إبطال كل الجلسات + رفض `suspended` |
| **تكامل** (Staging E2E) | `/request-otp` رد متطابق (مسجل/غير مسجل/موقوف) · بقاء دخول القديمة (`phone+PIN`) + `/api/agency/data` + `/api/agency/action` |

### 13.2 معايير القبول النهائية

- [ ] 100% نجاح `vitest` + `supabase/test/01..05` + الجديدة دون تراجع
- [ ] وصول OTP حي لرقم مغربي + تسجيل بحالة `pending`
- [ ] استعادة PIN ذاتية + إبطال فوري للجلسات
- [ ] خلو المتصفح من OTP/PIN/`WHATSAPP_*`
- [ ] تسجيل كل المحاولات في `audit_logs` بـ `correlation_id`

---

## 14. المخاطر والبدائل

### 14.1 المخاطر

| الخطر | الأثر | التخفيف |
|:---|:---|:---|
| تأخر Meta Business Verification | تأجيل OTP بالكامل | بدء التوثيق في المرحلة 0 · إبقاء المسار الحالي عاملاً |
| رقم بلا WhatsApp | فشل وصول OTP | توضيح الاشتراط + رصد `#131026` + بديل SMS |
| OTP Pumping | استنزاف الرصيد | Rate Limit صارم · 60ث · فحص صيغة + تنبيهات Meta |
| تجاوز Rate Limit في Serverless | فشل الحماية | نقل العدادات إلى `api_rate_limits` في المرحلة 1 |
| تغيير رقم / فقدان شريحة | تعذر الاستعادة | مسار إداري استثنائي موثق في `AdminConsole` + `audit_logs` |

### 14.2 البدائل

| البديل | المزايا | القيود |
|:---|:---|:---|
| **SMS عبر Gateway** (Twilio/Vonage/مغربي) | لا يشترط WhatsApp | تكلفة أعلى (`~$0.05–$0.12+`) + تأخر/تصفية `Sender ID` |
| **WhatsApp أولاً + SMS احتياطي** | تكلفة منخفضة + شمولية | تعقيد إضافي |
| **البقاء مرحلياً على التدخل الإداري** | آمن دون تعطيل | لا يحل مشكلة التوسع |

> عزل `whatsappProvider`/`OtpDeliveryChannel` يسمح باستبدال القناة أو إضافة احتياطية دون تعديل `AgencyVerificationService`.

---

## 15. ما تم وما لم يتم إنجازه

### ✅ تم (دراسة وتخطيط فقط)

- [x] مراجعة الكود: `AgencyPortal`, `AdminConsole`, `agencyHandlers`, `adminHandlers`, `security`, `supabaseAdmin`, `server`, `karya`
- [x] مراجعة `0001`–`0008` + `karyaPolicyAndSecurity.test.ts`
- [x] تحديد الفجوات (E.164 · Rate Limit موزع · فصل `phone_verified_at` · سياسة الاستعادة)
- [x] التصور المعماري لـ `AgencyVerificationService` + تدفقَي التسجيل والاستعادة
- [x] سياسة استبدال PIN والانتقال الآمن
- [x] خطة 0–4 + تكاليف + اعتماديات + مخاطر + بدائل
- [x] إنشاء `13_FUTURE_IMPLEMENTATION_ROADMAP.md` + ربطه بـ `00_INDEX.md`

### ❌ لم يتم (خارج النطاق عمداً)

- [ ] أي تعديل في `src/`, `api/`, `server.ts`
- [ ] أي ترحيل SQL في `supabase/migrations/` أو اختبارات `supabase/test/`
- [ ] أي تعديل UI في `AgencyPortal.tsx`/`AdminConsole.tsx`
- [ ] تعديل `.env.example` أو ربط Meta أو إنشاء قوالب
- [ ] إزالة المسار اليدوي (يبقى حتى تنفيذ 0–3)

---

## 📚 الوثائق المرتبطة

| الوثيقة | الدور |
|:---|:---|
| [00_INDEX.md](./00_INDEX.md) | الفهرس العام |
| [01_ENGINEERING_GOLDEN_RULES.md](./01_ENGINEERING_GOLDEN_RULES.md) | القواعد الهندسية والسيادة |
| [03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md](./03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md) | البنية الحالية |
| [04_API_REFERENCE.md](./04_API_REFERENCE.md) | 14 نقطة `/api/*` |
| [05_DATABASE_AND_MIGRATIONS.md](./05_DATABASE_AND_MIGRATIONS.md) | الجداول + `0001`–`0008` |
| [06_SECURITY_AND_INVARIANTS.md](./06_SECURITY_AND_INVARIANTS.md) | RLS + حجب PII |
| [08_BUILD_PHASES_AND_READINESS.md](./08_BUILD_PHASES_AND_READINESS.md) | الجاهزية قبل التنفيذ |

---

## 🎯 بطاقة المرجع السريع

| السؤال | الجواب |
|:---|:---|
| **ما طبيعة الوثيقة؟** | تصور مستقبلي (`draft`) — **لم يُنفَّذ** |
| **ما الهدفان؟** | تحقق ملكية الهاتف + استعادة PIN ذاتية |
| **القناة؟** | WhatsApp OTP (Meta Cloud API) |
| **طول OTP وصلاحيته؟** | 6 أرقام · 5 دقائق · 5 محاولات |
| **التخزين؟** | `HMAC-SHA256` فقط — لا OTP صريح |
| **أين الترحيل؟** | `0009_agency_whatsapp_otp_verification.sql` (مقترح) |
| **ما الجداول الجديدة؟** | `agency_otp_challenges` · `api_rate_limits` |
| **ما الحقول الجديدة في `agencies`؟** | `phone_e164` · `phone_verified_at` · `phone_verification_method` · `pin_updated_at` |
| **ما أثر OTP على الاعتماد؟** | **صفر** — `verification_status` يبقى `'pending'` |
| **هل تُستعاد الحسابات الموقوفة؟** | **لا** — منع صارم |
| **عدد المراحل؟** | 5 (0 → 4) |
| **التكلفة الشهرية المتوقعة؟** | `$3.50` – `$8.75` (~35–90 درهماً) |
| **هل Webhook إلزامي؟** | لا — تحسين اختياري |
| **ما البديل لو تعذر WhatsApp؟** | SMS Gateway أو WhatsApp+SMS مزدوج |

---

> **حالة الوثيقة**: `📝 draft` — الدراسة والتخطيط مكتملان · التنفيذ البرمجي مؤجل حتى اعتماد المراحل 0–4.