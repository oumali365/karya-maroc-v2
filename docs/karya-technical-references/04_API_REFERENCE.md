---
project: Karya
document_status: approved
version: 1.0
last_verified: 2026-12-01
source_of_truth: actual_code
---

# مرجع واجهات البرمجة (API Reference) — Karya

تعمل جميع نقاط `/api/*` عبر منطق مشترك في `src/server/` متوافق مع كل من **Vercel Serverless Functions** (`api/**/*.ts`) وخادم **Express** (`server.ts`).

---

## 1. المصادقة والحماية المشتركة (`src/server/security.ts`)

* **جلسة الإدارة (`karya_admin_session`):** توقيع `HMAC-SHA256` مع Cookie بصيغة `HttpOnly` (صلاحية 8 ساعات)، مع دعم `Bearer` Token كبديل في الذاكرة أو JWT لمسؤولي Supabase المسجلين في `platform_admins`.
* **جلسة الوكالة (`karya_agency_session`):** رمز جلسة صادر من `agency_sessions` ومغلّف بتوقيع `HMAC-SHA256` في Cookie (صلاحية 7 أيام) أو Bearer في الذاكرة؛ لا يُخزن `PIN` في المتصفح مطلقاً.
* **حماية CSRF:** فرض ترويسة `X-Requested-With: XMLHttpRequest` أو مطابقة `Origin` مع `Host` لجميع الطلبات المعدّلة (`POST`/`PUT`/`DELETE`).
* **تقييد المعدل (Rate Limiting):**
  * تسجيل الدخول بالـ PIN / الهاتف: 8 محاولات لكل نافذة (15 دقيقة) مع حظر تصاعدي.
  * طلب رابط رفع الوصل: 20 طلباً لكل 10 دقائق حسب IP.

---

## 2. قائمة النقاط الـ 14

### الصحة والنظام
| المسار | Method | الحماية | الوظيفة |
|---|---|---|---|
| `/api/health` | `GET` | عام | يعيد حالة الخادم والطابع الزمني (`{ status: 'ok', service: 'karya-morocco-spa' }`). |
| `/api/cron/expire-bookings` | `GET` / `POST` | `Authorization: Bearer <CRON_SECRET>` | يستدعي `expire_stale_pending_bookings` لإلغاء مسودات الدفع المنتهية. |

### الحجوزات والوصولات (العملاء)
| المسار | Method | الحماية | الوظيفة |
|---|---|---|---|
| `/api/bookings/receipt-upload` | `POST` | CSRF + Rate Limit + مطابقة `bookingId` و`bookingCode` | يتحقق من حالة الحجز (`pending_payment` أو `payment_uploaded`) ويصدر Signed Upload URL في حاوية `payment-receipts` (JPG/PNG/PDF بحد 5MB). |

### بوابة الوكالة (`/api/agency/*`)
| المسار | Method | الحماية | الوظيفة |
|---|---|---|---|
| `/api/agency/session` | `GET` | جلسة الوكالة | التحقق من الجلسة النشطة وإعادة ملف الوكالة. |
| `/api/agency/auth` | `POST` | CSRF + Rate Limit | تسجيل الدخول (`login`) أو التسجيل (`register`) برقم الهاتف والرمز السري وإصدار جلسة خادمية. |
| `/api/agency/logout` | `POST` | CSRF | إبطال الجلسة في `agency_sessions` ومسح الـ Cookie. |
| `/api/agency/data` | `GET` | جلسة الوكالة | جلب أسطول الوكالة وحجوزاتها عبر `agency_get_cars` و`agency_get_bookings`. |
| `/api/agency/action` | `POST` | جلسة الوكالة + CSRF | تنفيذ 14 إجراء للوكالة (`action` + `payload`). |

**قائمة `action` في `/api/agency/action`:**
* الأسطول والحساب: `add_car`, `update_car`, `delete_car`, `update_profile`, `change_pin`, `delete_account`.
* دورة الحجز والتسليم: `respond_precheck`, `confirm_booking`, `reject_booking`, `ready_for_pickup`, `report_customer_issue`, `confirm_car_delivery`, `mark_rental_in_progress`, `confirm_car_return`.

### لوحة الإدارة (`/api/admin/*`)
| المسار | Method | الحماية | الوظيفة |
|---|---|---|---|
| `/api/admin/session` | `GET` | جلسة الإدارة / Supabase JWT | التحقق من صلاحية الإدارة الحالية. |
| `/api/admin/verify-pin` | `POST` | CSRF + Rate Limit | التحقق من `ADMIN_PIN` عبر مقارنة مشفرة بالزمن الثابت (`timingSafeEqual`) وإصدار الجلسة. |
| `/api/admin/logout` | `POST` | CSRF | إنهاء جلسة الإدارة ومسح الـ Cookie. |
| `/api/admin/dashboard` | `GET` | جلسة الإدارة | جلب بيانات لوحة الإدارة ومؤشرات التشغيل `get_operational_metrics`. |
| `/api/admin/receipt-url` | `GET` | جلسة الإدارة | إصدار Signed Download URL مؤقت (90 ثانية) لمعاينة وصل دفع من `payment-receipts`. |
| `/api/admin/action` | `POST` | جلسة الإدارة + CSRF | تنفيذ 15 إجراء إدارياً (`action` + `payload`). |

**قائمة `action` في `/api/admin/action`:**
* الحجوزات، التحقق، والنزاعات: `verify_payment`, `reject_payment`, `resolve_dispute`, `allow_refund`, `mark_payout_sent`, `reassign_booking`.
* الوكالات والشكاوى: `verify_agency`, `reset_agency_pin`, `manage_agency_perks`, `handle_complaint`.
* المنصة، البنوك، والكتالوج: `upsert_platform_bank`, `toggle_platform_bank`, `update_platform_settings`, `upsert_catalog_car`, `delete_catalog_car`.
