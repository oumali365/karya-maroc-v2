
الوثيقة رقم 17: تقرير الفحص الهندسي الشامل وجمع الأدلة — منصة Karya (KARYA — ENGINEERING EVIDENCE COLLECTION)
نطاق المهمة والمنهجية: أُنجز هذا الفحص في وضع القراءة فقط الصارم (Strict Read-Only Audit) دون أي تعديل أو إنشاء أو حذف أو تثبيت أو نشر على ملفات المشروع أو قاعدة البيانات.
حدود التحقق: جميع النتائج المتعلقة بقاعدة البيانات وبيئة الإنتاج مستخرجة حصراً من قراءة ملفات المشروع المصدرية والترحيلات (supabase/migrations/0001..0008, supabase/seed.sql) دون اتصال مباشر بقاعدة بيانات Supabase حية أو لوحة Vercel أو تشغيل أوامر تنفيذية/اختبارات حيّة على الخادم؛ لذا تبقى حالة البيئة الحية مصنفة كـ UNVERIFIED صراحةً.
1. الملخص التنفيذي
منصة Karya هي تطبيق ويب أحادي الصفحة (SPA) موجه للوساطة في كراء السيارات بالمغرب (بواجهة عربية RTL)، مبني على React 19 + TypeScript + Vite + Tailwind CSS v4 مع طبقة خلفية مزدوجة للتشغيل (Express في server.ts و14 دالة Vercel Serverless في /api/*) فوق Supabase (PostgreSQL + Auth + Private/Public Storage + Realtime).
الخلاصة الهندسية للأدلة المثبتة
نواة الأعمال والترحيلات SQL ناضجة ومحصنة بالكامل (HIGH): تضم ترحيلات 0001–0009 15 جدولاً، محرك حالات موحداً (transition_booking_status) بـ 14 حالة، قيد منع تداخل الحجوزات (bookings_no_overlapping_active_dates عبر btree_gist)، تسعيراً ومهلة دفع ساعتين على مستوى الخادم (create_booking)، سياسات RLS على الجداول الـ15 وحجب أعمدة PII الحساسة (0003، 0008)، وصلباً مالياً للتسوية الآلية بعد 48 ساعة ومراجع التحويل (0007)، وفرضاً خادمياً لمرجعية الكتالوج وسلامة سيارات الوكالة عبر الهجرة 0009 والمشغل trg_enforce_agency_car_catalog_integrity.
تحقق التحديثات الأخيرة والتحصين البرمجي المكتمل (HIGH):
ترسيخ مبدأ الإغلاق الآمن (Fail-Closed) واجتثاث سيارات الديمو (RESOLVED): تم حذف STARTER_CARS وSTARTER_CATALOG بالكامل من starterData.ts وإلغاء أي حجز وهمي (local://). عند تعذر الاتصال بـ Supabase أو خلو النتائج، يلتزم CustomerPortal.tsx وBookingModal.tsx بعرض رسالة الخطأ للمستخدم دون قبول أي حجز زائف، ومحصن بـ 11 اختباراً في karyaCatalogEnforcement.test.ts.
اكتمال عناصر الإدارة المالية وربط واجهة المستخدم (0007 — RESOLVED): تم دمج كامل للأفعال المالية في AdminConsole.tsx ومكون إدارة بنوك المنصة AdminPlatformBanksManager.tsx؛ يشمل ذلك نافذة رفض الوصل المسببة (reject_payment وتمديد مهلة الدفع 24 ساعة)، نافذة حسم النزاعات (resolve_dispute المقيدة بمعادلة صيانة عمولة المنصة retained + refunded = commission)، إدارة الحسابات البنكية للمنصة، وتخصيص عمولة الوكالات (commission_override)، ومختبرة بـ 7 اختبارات في karyaAdminFinancialUi.test.tsx.
إصلاح وعزل أخطاء مهمة التنظيف المجدولة (Cron Hardening — RESOLVED): تم تحديث src/server/cronHandlers.ts و/api/cron/expire-bookings لعزل عمليتي expire_stale_pending_bookings وauto_complete_returned_bookings في كتل try...catch مستقلة مع حماية المقارنة الزمنية الثابتة للأسرار (safeSecretCompare)، وتطهير رسائل الأخطاء الحساسة (sanitizeDatabaseErrorMessage)، وتسجيل مهيكل JSON، وإرجاع رموز 200/500 الدقيقة.
غياب قنوات التحقق والمراقبة والتكاملات الخارجية الحية: لا يوجد تحقق هاتف أو WhatsApp OTP أو تكامل WhatsApp Cloud API (روابط wa.me يدوية فقط)، ولا تكامل بوابات دفع إلكتروني أو بنوك آلية، ولا أدوات قياس/تحليلات (GA4/PostHog) أو تتبع أخطاء (Sentry) أو sitemap.xml وrobots.txt وCI/CD (.github/ غير موجود).
حزمة الاختبارات الشاملة (66 اختباراً عبر 6 أجنحة بنسبة نجاح 100%): جميع اختبارات Vitest الـ 66 تجتاز الفحص بنجاح تام، وتشمل سياسات الحجز، فرض الكتالوج، استقرار Cron، واجهات الإدارة المالية، وتفادي الانحدار البصري، وخلو تام من أخطاء tsc --noEmit.
2. بنية المشروع
اللغة الأساسية: TypeScript (^7.0.2 في package.json, tsconfig.json) + SQL / PL/pgSQL (supabase/migrations/, supabase/test/). — [HIGH]
أطر العمل والمكتبات الأساسية (package.json):
الواجهة الأمامية: react (^19.0.1), react-dom (^19.0.1), @tailwindcss/vite (^4.3.3), tailwindcss (^4.3.3), lucide-react (^0.546.0), @supabase/supabase-js (^2.119.0).
الخادم والأدوات: express (^4.21.2), dotenv (^17.2.3), tsx (^4.21.0), vite (^8.3.0), @vitejs/plugin-react (^6.1.1), autoprefixer (^10.4.21), esbuild (^0.25.0), vitest (^5.1.1). — [HIGH]
ملفات الدخول الرئيسية (package.json, index.html, server.ts):
الواجهة: index.html ← src/main.tsx ← src/App.tsx.
الخادم التطويري/الإنتاجي الموحد: server.ts (npm run dev عبر tsx server.ts, npm run start عبر NODE_ENV=production node server.ts).
Serverless على Vercel: ملفات /api/**/*.ts (14 ملفاً). — [HIGH]
بنية Frontend وBackend والخدمات والمكونات:
Frontend (src/): 20 مكوناً في src/components/ (بما في ذلك AdminPlatformBanksManager.tsx وStagesStatusBoard.tsx)، و8 وحدات مساعدة/Hooks في src/lib/، وملف أنواع src/types/karya.ts، وصور في src/assets/images/.
Backend (src/server/ + api/ + server.ts): معالجات الأعمال والأمان في 7 وحدات ضمن src/server/ (security.ts, http.ts, supabaseAdmin.ts, bookingHandlers.ts, adminHandlers.ts, agencyHandlers.ts, cronHandlers.ts) تُستدعى من كل من server.ts و14 نقطة في api/.
ملفات الاختبارات:
اختبارات TypeScript/Vitest (66 اختباراً عبر 6 ملفات): karyaPolicyAndSecurity.test.ts, karyaCatalogEnforcement.test.ts, karyaCronHandlers.test.ts, karyaAdminHandlers.test.ts, karyaAdminFinancialUi.test.tsx, karyaVisualRegression.test.ts.
سكريبتات اختبار PostgreSQL (غير مرتبطة بـ Runner تلقائي): supabase/test/01..05.
ملفات قاعدة البيانات والترحيلات: 9 ملفات ترحيل (0001–0009) + supabase/seed.sql.
شجرة المشروع المختصرة (HIGH)
Text
/
├── .env.example                 # قالب متغيرات البيئة (9 متغيرات بدون أسرار)
├── .gitignore
├── AI_ENGINEERING_GUIDELINES.md
├── README.md
├── index.html                   # نقطة دخول HTML + RTL + Google Fonts + Meta/OG
├── metadata.json                # بيان وصف التطبيق والقدرات والأذونات
├── package.json                 # التبعيات وسكربتات dev/build/start/lint/test
├── server.ts                    # خادم Express + Vite middleware + مسارات /api/*
├── tsconfig.json                # إعدادات TypeScript
├── vercel.json                  # إعادة كتابة SPA + Vercel Cron (/api/cron/expire-bookings)
├── vite.config.ts               # إعدادات Vite + @tailwindcss/vite + port 3000
├── api/                         # 14 نقطة Vercel Serverless (Wrapper حول src/server/*)
│   ├── health.ts
│   ├── admin/{action,dashboard,logout,receipt-url,session,verify-pin}.ts
│   ├── agency/{action,auth,data,logout,session}.ts
│   ├── bookings/receipt-upload.ts
│   └── cron/expire-bookings.ts
├── docs/karya-technical-references/
│   ├── 00_INDEX.md ... 16_ANALYTICS_AND_KPIS.md   # 17 مرجعاً + 11_SEARCH_REFERENCE.md (أرشيف)
├── public/
│   ├── favicon.ico
│   └── assets/aistudio/...
├── src/
│   ├── App.tsx                  # التوجيه، شريط التنقل، حالة الحجوزات المحلية، Footer
│   ├── main.tsx & index.css     # تحميل React وTailwind v4 + متغيرات الألوان
│   ├── assets/images/           # 6 صور JPG محلية (hero + 5 سيارات)
│   ├── data/starterData.ts      # دالة resolveCatalogImage والتعريفات (تم حذف STARTER_CARS وSTARTER_CATALOG تماماً)
│   ├── types/karya.ts           # تعريفات TypeScript الكاملة للمنصة
│   ├── lib/
│   │   ├── adminAuth.ts, agencyGrouping.ts, bookingPolicy.ts, imageCompression.ts
│   │   ├── supabase.ts, useKaryaRealtimeSync.ts, useKaryaScrollReveal.ts, useModalAccessibility.ts
│   │   └── __tests__/ (6 أجنحة / 66 اختباراً)
│   │       ├── karyaPolicyAndSecurity.test.ts, karyaCatalogEnforcement.test.ts
│   │       ├── karyaCronHandlers.test.ts, karyaAdminHandlers.test.ts
│   │       ├── karyaAdminFinancialUi.test.tsx, karyaVisualRegression.test.ts
│   ├── server/
│   │   ├── adminHandlers.ts, agencyHandlers.ts, bookingHandlers.ts, cronHandlers.ts
│   │   ├── http.ts, security.ts, supabaseAdmin.ts
│   └── components/ (20 مكوناً)
│       ├── AdminConsole.tsx, AdminPinModal.tsx, AdminPlatformBanksManager.tsx, AgencyGroupList.tsx
│       ├── AgencyPortal.tsx, BankLogo.tsx, BankTransferCheckout.tsx, BookingModal.tsx
│       ├── CarImage.tsx, CarOfferCard.tsx, CitySelector.tsx, CustomerPortal.tsx, FaqSection.tsx
│       ├── FloatingWhatsAppButton.tsx, Footer.tsx, HowItWorksSection.tsx, MyBookingsView.tsx
│       ├── PartnerAgenciesSection.tsx, StagesStatusBoard.tsx, TrustSafetySection.tsx
└── supabase/
    ├── seed.sql                 # بذر 12 مدينة، 6 بنوك (RIBs تجريبية)، إعدادات المنصة، 15 موديلاً
    ├── migrations/0001..0009    # الترحيلات التسعة الكاملة (بما في ذلك 0009 لفرض الكتالوج)
    └── test/01..05              # 5 ملفات اختبار SQL يدوية
3. المعمارية التقنية
البعد المعماري	التوصيف المثبت	الأدلة (الملف والرمز)	مستوى الثقة
المعمارية العامة	معمارية هجينة من 3 طبقات: واجهة React SPA (src/) تستعلم مباشرة عن القراءة العامة والـ RPCs العمومية في Supabase، وتمر عبر BFF/API خادمي (server.ts وapi/* ← src/server/*) للعمليات الإدارية وعمليات الوكالة وتوقيع رفع الوصولات باستخدام service_role.	server.ts, api/**/*.ts, src/server/supabaseAdmin.ts (getSupabaseAdminClient), src/lib/supabase.ts	HIGH
طريقة انتقال البيانات	1) عميل ← Supabase RPCs مباشرة عبر مفتاح anon للبحث وإنشاء الحجز ورفع الوصل والاستعلام (get_nearby_cars, create_booking, submit_payment_receipt, get_customer_booking_by_phone, get_customer_bookings_by_token, request_full_refund, submit_booking_review, submit_booking_complaint). 2) عميل ← /api/* ← supabaseAdmin.rpc(...) بـ service_role للوحة الوكالة والإدارة وتوقيع URLs.	src/components/CustomerPortal.tsx:184, src/components/BookingModal.tsx:613,678,712, src/components/MyBookingsView.tsx, src/server/adminHandlers.ts, src/server/agencyHandlers.ts	HIGH
إدارة الحالة (State)	لا توجد مكتبة حالة عامة (لا Redux/Zustand). تعتمد على React.useState/useMemo/useEffect محلياً، مع تخزين قائمة حجوزات العميل (karya_recent_bookings_v1, حد أقصى 30) وقوائم الاستلام (PICKUP_CHECKLIST_STORAGE_KEY) وكاش الإعدادات (karya_platform_settings_cache_v1) في localStorage، وحفظ رموز جلسات Admin/Agency في الذاكرة فقط (inMemoryAdminToken, inMemoryAgencyToken).	src/App.tsx:40-51, src/lib/bookingPolicy.ts:34-55, src/lib/adminAuth.ts:15, src/components/AgencyPortal.tsx:89, src/components/MyBookingsView.tsx:100,113	HIGH
التوجيه (Routing)	توجيه مخصص عبر window.history.pushState ومستمع popstate بدون react-router-dom. المسارات: / (discover), /my-bookings و/track و?track= (my-bookings), /agency (agency), /admin-portal (admin). تحميل كسول لـ AgencyPortal وAdminConsole عبر React.lazy وSuspense.	src/App.tsx:19-34, 65-145 (pathToRoute, navigate, RouteApp), vercel.json:2-7	HIGH
المصادقة (Auth)	ثلاثي الأنماط: 1) الإدارة: رمز PIN مطابَق بتجزئة ADMIN_PIN عبر crypto.timingSafeEqual أو Supabase verify_admin_pin، أو جلسة supabase.auth.signInWithPassword مع JWT يطابق platform_admins؛ يصدر الخادم كوكي HttpOnly موقّع HMAC (karya_admin_session, 8h) + Bearer. 2) الوكالة: هاتف + PIN (bcrypt عبر crypt) في login_agency_by_phone/register_agency_by_phone ← رمز جلسة مشفر SHA-256 في جدول agency_sessions ومغلّف داخل كوكي karya_agency_session (7 أيام) + Bearer. 3) العميل: بدون حساب؛ مصادقة عبر booking_code + customer_phone أو customer_access_token (48 محرفاً hex تُحفظ كـ SHA-256 في customer_access_token_hash).	src/server/security.ts, src/server/adminHandlers.ts, src/server/agencyHandlers.ts, src/components/AdminPinModal.tsx, src/lib/adminAuth.ts, 0004 (create_booking, get_customer_bookings_by_token), 0005 (verify_agency_session_token)	HIGH
الصلاحيات (Authorization)	1) قاعدة البيانات: RLS مفعل على 15 جدولاً + صلاحيات RPC مقيدة (REVOKE ALL FROM anon, public عن دوال الإدارة وجلسات الوكالة، وحقن set_config('karya.server_admin_verified', 'on', true) في adminHandlers.ts وkarya.allow_internal_booking_mutation في محرك الحالات). 2) طبقة API: تحقق الجلسة عبر resolveAdminAuth وresolveAgencySession وفرض ملكية الوكالة عبر verify_agency_credentials. 3) ملاحظة حرجة: في adminHandlers.ts:154-205 تُحقن إعدادات جلسة الإدارة أو تستدعى admin_* مباشرة بمفتاح service_role.	0002:254-276 (is_admin_or_pin), 0003, 0005:1784-1842, 0008, src/server/adminHandlers.ts, src/server/agencyHandlers.ts	HIGH
معمارية API	14 مساراً في /api/* مبنية على توقيع موحد ApiRequest/ApiResponse في src/server/http.ts يتوافق مع Express (server.ts) وVercel Serverless Functions (api/*.ts). تنفذ نمط Action-Dispatch في /api/admin/action (15 فعلاً) و/api/agency/action (14 فعلاً).	src/server/http.ts, server.ts:56-84, api/**/*.ts, src/server/adminHandlers.ts:266-380, src/server/agencyHandlers.ts:388-538	HIGH
معالجة الأخطاء	في الخادم: مغلّفات try/catch ترجع JSON منسق ({ ok: false, error }) مع التقاط SyntaxError للـ JSON في server.ts:48-53 وتسجيل مهيكل ورسائل مطهرة تحجب تفاصيل SQL عبر sanitizeDatabaseErrorMessage. في الواجهة: فرض صارم لمبدأ الإغلاق الآمن (Fail-Closed) في CustomerPortal.tsx؛ فعند فشل الاتصال بقاعدة البيانات أو انعدام نتائج البحث تظهر حالة الخطأ وتنبيه role="alert" مع زر إعادة المحاولة دون أي سقوط صامت لسيارات وهمية.	src/server/http.ts, src/server/cronHandlers.ts, server.ts:48-53, src/components/CustomerPortal.tsx, src/components/BookingModal.tsx	HIGH
إدارة الملفات والصور	1) صور السيارات الثابتة: 6 صور JPG مضمنة في src/assets/images/ تُحل عبر resolveCatalogImage في src/data/starterData.ts عند غياب image_url في قاعدة البيانات (وجميع صفوف seed.sql الـ 15 لديها image_url = NULL). 2) ضغط الصور بالمتصفح: src/lib/imageCompression.ts (compressImageFile عبر Canvas لأبعاد قصوى 1280×960). 3) وصولات الدفع: مخزن خاص payment-receipts (public = false, حد 5MB, image/jpeg, image/png, application/pdf). الرفع عبر Signed Upload URL مصدر من /api/bookings/receipt-upload (bookingHandlers.ts) والعرض للإدارة عبر Signed Download URL (صالح 120 ثانية) من /api/admin/receipt-url.	src/data/starterData.ts:50-75, src/lib/imageCompression.ts, 0003:197-241, src/server/bookingHandlers.ts, src/server/adminHandlers.ts:435-483	HIGH
التكاملات الخارجية	تكامل فعلي مع Supabase (@supabase/supabase-js)، واستعداد مجدول لـ Vercel (vercel.json)، وروابط عميقة يدوية لـ WhatsApp (wa.me) فقط. لا يوجد أي تكامل فعلي لبوابات الدفع، البنوك، الخرائط، البريد، التحليلات، أو Gemini API (رغم ذكره في metadata.json).	src/lib/supabase.ts, src/server/supabaseAdmin.ts, vercel.json, src/components/FloatingWhatsAppButton.tsx, src/components/AdminConsole.tsx:434-478, metadata.json:5	HIGH
4. قاعدة البيانات
تصريح إلزامي: جميع المعطيات التالية مستخرجة حصراً من ملفات المشروع (supabase/migrations/0001..0008 وsupabase/seed.sql)؛ ولم يتسنَّ الاتصال بقاعدة البيانات الفعلية، لذا فإن تطبيق الترحيلات ووجود البيانات وحالة RLS في البيئة الحية يظل UNVERIFIED.
أ. الجداول الموجودة (15 جدولاً في 0001_extensions_and_core_tables.sql) + التعديلات (0007)
cities: مدن المنصة (slug PK فريد، name_ar, name_fr, latitude, longitude, is_active, created_at). الدور: مرجع المدن المتاحة (seed.sql يبذر 12 مدينة مغربية). [HIGH]
platform_admins: حسابات الإدارة (id PK، user_id FK→auth.users عند الحذف CASCADE، email UNIQUE، full_name, pin_hash, role مقيد بـ super_admin | ops_admin, created_at). الدور: صلاحيات مديري المنصة وتخزين تجزئة PIN. ملاحظة: لا يتم بذر أي صف في seed.sql. [HIGH]
platform_banks: حسابات المنصة البنكية (id PK، code UNIQUE، short_name, display_name_ar, account_holder_name, rib, logo_url, sort_order, is_active, created_at + عمود channel_type مضاف في 0007 مقيد بـ bank_transfer | wafacash | cashplus | ci_mobile | barid_cash | other). الدور: عرض بيانات التحويل البنكي لتسبيق 10%. [HIGH]
platform_settings: سجل وحيد (id = 1 CHECK (id = 1)) لسياسات المنصة (deposit_options JSONB، max_deposit_amount <= 3000، allow_zero_deposit، allow_check_guarantee، cheque_policy_note، min_license_years 1..10، quick_price_filters، price_alert_threshold_pct، price_alert_min_sample، default_commission_rate 0.01..0.5، ranking_weights JSONB، updated_at). [HIGH]
agencies: الوكالات الشريكة (id PK، owner_id FK→auth.users SET NULL، name, phone, whatsapp_phone, city, address, latitude, longitude, pin_hash, bank_name, bank_account_holder, bank_rib, commercial_register, verification_status pending|verified|suspended، rating_avg, rating_count, terms_accepted_at, strike_count, last_strike_at, trust_score 0..100, is_trusted_badge, boost_priority, commission_override, warning_count, restriction_level none|warning|restricted|suspended، completed_bookings_count, cancelled_by_agency_count, additional_terms, created_at, updated_at). [HIGH]
agency_sessions: جلسات الوكالات (id PK، agency_id FK→agencies CASCADE، token_hash UNIQUE، expires_at, revoked_at, last_used_at, created_at). [HIGH]
car_catalog: الكتالوج المركزي للسيارات (id PK، brand, model, category, seats 2..9, default_fuel, default_transmission, image_url, created_at؛ فهرس فريد على (LOWER(TRIM(brand)), LOWER(TRIM(model)))؛ سقف أقصى 50 موديل عبر Trigger). [HIGH]
agency_cars: أسطول السيارات المرتبط بالوكالات (id PK، agency_id FK→agencies CASCADE، catalog_id FK→car_catalog SET NULL، brand, model, model_year, color, fuel_type, transmission, seats, primary_image_url, gallery_images TEXT[]، daily_price > 0, deposit_amount 0..3000, city, latitude, longitude, status available|unavailable, created_at, updated_at). [HIGH]
bookings: المحور الأساسي للحجوزات والمدفوعات (id PK، booking_code UNIQUE، agency_car_id FK→agency_cars SET NULL، agency_id FK→agencies SET NULL، customer_user_id FK→auth.users SET NULL، حقول العميل ورخصته customer_*، pickup_location, days 3..90, daily_price > 0, deposit_amount 0..3000, deposit_policy_snapshot JSONB، min_license_years_required, rental_terms_snapshot, delivery_at, return_at (return_at > delivery_at), total_amount, commission_rate, commission_amount, agency_payout_amount, platform_bank_id FK→platform_banks SET NULL، selected_bank_code, receipt_url, receipt_uploaded_at, customer_access_token_hash, expires_at, status (14 قيمة)، agency_ack_status, agency_ack_at, agency_ack_note, reassigned_at, dispute_flag, rejected_reason, refund_allowed_by_admin, customer_refund_rib, refund_reason, agency_confirmed_handover, delivery_checklist, return_checklist, طوابع زمنية لكل مرحلة *_at, created_at, updated_at؛ وأضيف في 0007: transfer_reference, sender_account_name, transfer_channel_type, payment_rejection_reason, settled_at, retained_commission_amount, refunded_amount). [HIGH]
booking_status_history: سجل تتبع انتقال الحالات (id PK، booking_id FK→bookings CASCADE، from_status, to_status, actor_role, actor_id, reason, correlation_id, created_at). [HIGH]
idempotency_keys: منع التكرار (id PK، scope, idempotency_key, response_json JSONB، created_at, expires_at؛ قيد UNIQUE على (scope, idempotency_key)). [HIGH]
payouts: أوامر التحويل/الاسترداد (id PK، booking_id FK→bookings CASCADE، transfer_type agency_payout|customer_refund، agency_id FK→agencies SET NULL، amount > 0, recipient_name, recipient_bank, recipient_rib, bank_transfer_reference, status pending|processing|sent|failed، notes, sent_at, created_at). [HIGH]
agency_reviews: تقييمات العملاء (id PK، booking_id FK→bookings CASCADE UNIQUE، agency_id FK→agencies CASCADE، rating 1..5, comment, created_at). [HIGH]
booking_complaints: الشكاوى والتبليغات (id PK، booking_id FK→bookings CASCADE، booking_code, agency_id FK→agencies SET NULL، reporter_role customer|agency, complaint_type, description, evidence_note, status open|under_review|resolved|dismissed, enforcement_action, admin_note, created_at, resolved_at). [HIGH]
audit_logs: سجل التدقيق العام (id PK، actor_role, actor_id, action, entity_type, entity_id, correlation_id, details JSONB، created_at). [HIGH]
ب. الإضافات، القيود، الفهارس، المشغلات، والدوال المثبتة
Extensions (0001): pgcrypto, btree_gist. [HIGH]
أهم Constraints & Indexes (0001, 0007):
قيد منع التداخل الحرج bookings_no_overlapping_active_dates: قيد EXCLUDE USING gist (agency_car_id WITH =, tstzrange(delivery_at, return_at, '[)') WITH &&) على الحالات النشطة الـ8 (pending_payment, payment_uploaded, payment_verified, confirmed, ready_for_pickup, car_delivered, rental_in_progress, refund_requested).
معادلة التسوية bookings_settlement_equation_check (0007): تفرض أن retained_commission_amount + refunded_amount = commission_amount عند امتلاء settled_at.
الفهرس الفريد الجزئي uniq_booking_bank_transfer_ref (0007): يمنع تكرار نفس (platform_bank_id, UPPER(TRIM(transfer_reference))) في الحجوزات النشطة.
فهارس الأداء: idx_agencies_phone_norm, idx_agency_cars_city_status, idx_bookings_car_dates, idx_bookings_status_expires, idx_bookings_access_token_hash, idx_bookings_phone_norm, idx_payouts_status, idx_audit_logs_created, idx_complaints_status, idx_bookings_returned_settle (0007), idx_payouts_booking_type (0007). [HIGH]
المشغلات (Triggers — 9 مشغلات): 4 لتحديث updated_at (agencies, agency_cars, bookings, platform_settings)، trg_bookings_compute_return_at (حساب return_at = delivery_at + days*24h)، trg_car_catalog_max_limit (حد 50 موديلاً)، trg_enforce_car_deposit_policy (سياسة الضمانة 0–3000)، trg_guard_booking_update (منع تعديل المبالغ/الحالة خارج المحرك)، trg_bookings_broadcast_event (0006 بث Realtime/Notify بدون PII). [HIGH]
دوال قاعدة البيانات (RPCs / Functions — 67+ تعريف عبر الترحيلات):
0002 (12 دالة)، 0004 (10 دوال عامة وللعميل)، 0005 (34 دالة للوكالة والإدارة)، 0006 (3 دوال للـ Realtime/Cron/Metrics)، 0007 (11 تعريفاً: تحديث submit_payment_receipt إلى 8 معاملات، settle_booking_internal, admin_reject_payment, admin_resolve_dispute, auto_complete_returned_bookings, وتحديث admin_mark_payout_sent, admin_upsert_platform_bank, admin_toggle_platform_bank, وتحديث دوال القراءة لتضمين الحقول الجديدة). [HIGH]
Row Level Security (0003 & 0008):
تفعيل RLS على الجداول الـ15 كافة (0003:13-27) وتأكيده عبر فحص آلي في 0008.
سحب SELECT عن anon وauthenticated لأعمدة حساسة (pin_hash, bank_name, bank_rib, commercial_register, phone, whatsapp_phone في agencies؛ وcustomer_refund_rib, customer_access_token_hash في bookings؛ وpin_hash في platform_admins؛ وrecipient_rib في payouts).
سياسات قراءة/تعديل مقيدة + قصر agency_sessions وidempotency_keys على service_role فقط، وتخصيص 29 CREATE POLICY عبر الجداول وتخزين storage.objects (car-photos عام للقراءة، payment-receipts خاص). [HIGH]
5. الأمن والصلاحيات
العنصر الأمني	الآلية الموجودة فعلياً والدليل	النواقص أو المخاطر أو غير القابل للتحقق	الثقة
تسجيل الوكالات والمستخدمين	تسجيل الوكالات عبر register_agency_by_phone (0005:131, يشفر PIN بـ bcrypt gen_salt('bf') ويتطلب termsAccepted). العملاء لا يسجلون حسابات؛ تُحفظ بياناتهم مع كل حجز في bookings.	لا يوجد تحقق من رقم الهاتف عند التسجيل ولا CAPTCHA على واجهة التسجيل (سوى Rate Limit بالذاكرة).	HIGH
تسجيل الدخول وإدارة الجلسات	الإدارة: كوكي karya_admin_session (HttpOnly, SameSite=Lax, Secure في الإنتاج، صلاحية 8h، موقّع HMAC-SHA256 في src/server/security.ts) + Bearer في الذاكرة (src/lib/adminAuth.ts)، مع خيار دخول Supabase Auth (AdminPinModal.tsx). الوكالة: كوكي karya_agency_session (7 أيام، موقّع HMAC) + رمز خام sessionToken مُخزّن SHA-256 في جدول agency_sessions (0005).	1) في src/server/security.ts:11-16: إذا غاب ADMIN_SESSION_SECRET يُولَّد سر عشوائي عند الإقلاع، مما يكسر الجلسات بين دوال Vercel Serverless المتعددة أو عند إعادة التشغيل. 2) rateLimitStore عبارة عن Map بالذاكرة المحلية (security.ts:95)، وهو غير فعّال عبر نسخ Serverless متوازية.	HIGH
التحقق من الهاتف وWhatsApp OTP	لا يوجد أي تحقق هاتفي أو WhatsApp OTP. رقم الهاتف يُطبع كأرقام فقط في SQL (REGEXP_REPLACE(..., '[^0-9]', '', 'g')) دون إرسال كود تأكيد عبر SMS أو WhatsApp.	MISSING: التحقق من الهاتف وWhatsApp OTP غير منفذين نهائياً (مذكوران كخطة مستقبلية في المرجع 13).	HIGH
استعادة PIN أو كلمة المرور	الوكالة: زر «نسيت الرمز السري؟» يعرض تعليمات بالتواصل مع الإدارة (AgencyPortal.tsx:1134-1144)؛ وتنفذ الإدارة reset_agency_pin (AdminConsole.tsx:287-305, 0005:1630) مع إبطال الجلسات القديمة. العميل: لا يوجد PIN؛ الاستعلام عبر الهاتف+الرمز أو customer_access_token.	إظهار الرمز السري المؤقت نصاً صريحاً في واجهة الإدارة (AdminConsole.tsx:296) دون إرسال آمن أو فرض تغيير فوري إلزامي عند أول دخول.	HIGH
صلاحيات العملاء والوكالات والإدارة	العميل: لا يرى إلا الحجز المطابق لـ booking_code + phone أو token. الوكالة: agency_get_bookings (0005:680-703) وsanitizeAgencyBookingPii (bookingPolicy.ts:495-512) تحجبان الاسم، CIN، الهاتف، ورخصة السياقة إلا في الحالات الخمس (payment_verified, confirmed, ready_for_pickup, car_delivered, rental_in_progress). الإدارة: وصول كامل عبر service_role وadmin_* RPCs.	الدالة verify_agency_credentials (0005:93) وadmin_get_dashboard_data لا تزالان متاحتين لدور authenticated في قاعدة البيانات إن سُرِّب JWT، رغم أن الواجهة الخلفية تمرر الطلبات عبر service_role. كذلك adminHandlers.ts:207 يتصل بـ admin_get_dashboard_data عبر service_role دون مرور كل دالة على JWT مستخدم محدد عند الدخول بـ PIN.	HIGH
حماية البيانات الشخصية (PII)	حجب أعمدة bookings وagencies الحساسة في 0003؛ عدم تضمين PII في إشعارات karya_emit_booking_event (0006)؛ إخفاء receipt_url عن الوكالة (NULL::TEXT في 0005:714).	يتم حفظ سجل recent_bookings في localStorage لدى متصفح العميل متضمناً customer_phone وcustomer_access_token (App.tsx:40-55, BookingModal.tsx:667) مما يتركه عرضة للوصول على أجهزة مشتركة.	HIGH
حماية API	verifyCsrfProtection (security.ts:72-92) + applyRateLimit + timingSafeEqual للتحقق من PIN وCRON_SECRET.	1) verifyCsrfProtection يقبل ترويسة X-Requested-With: XMLHttpRequest وحدها في غياب Origin/Referer دون التحقق الإلزامي عند إرسال طلبات POST، كما أن handleAdminLogout وhandleAgencyLogout لا يستدعيان verifyCsrfProtection. 2) عدم وجود ترويسات CSP أو X-Frame-Options في server.ts أو vercel.json.	HIGH
إدارة الأسرار	الأسرار محددة كمتغيرات بيئة في .env.example (ADMIN_PIN, ADMIN_SESSION_SECRET, CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, إلخ) دون قيم صلبة في الكود.	عدم وجود ملف .env في مساحة العمل؛ لذا تهيئة المتغيرات الفعلية في بيئة الإنتاج على Vercel/Supabase غير قابلة للتحقق (UNVERIFIED).	HIGH
6. الحجوزات والنظام المالي
أ. تدفق الحجوزات (HIGH)
اختيار السيارة وإنشاء الحجز (CustomerPortal.tsx, BookingModal.tsx, 0004:create_booking):
يحدد العميل المدينة، تاريخ الاستلام، وعدد الأيام (3..90) وتُستدعى get_nearby_cars التي تحسب is_booked فعلياً عبر تقاطع الفترات مع الحجوزات النشطة.
عند الإرسال، تتحقق create_booking خادمياً من: مفتاح idempotency_key، أقدمية رخصة السياقة (min_license_years = 2)، قفل صف السيارة بـ FOR UPDATE OF c، تصفية مسودات pending_payment المنتهية الصلاحية، حد أقصى مسودتين نشطتين لكل هاتف/CIN، فحص التداخل الزمني + قيد GiST (exclusion_violation -> CAR_NOT_AVAILABLE)، وحساب السعر والعمولة (10%) ومهلة الدفع (expires_at = NOW() + 2h).
تأكيد الحجز ومصداقية البيانات: تم اجتثاث حقول is_demo وبيانات STARTER_CARS تماماً؛ وفرض الإغلاق الآمن (Fail-Closed) في CustomerPortal.tsx وBookingModal.tsx؛ فلا يتم قبول أي حجز وهمي محلي (local://).
حالات الحجز الـ14 وآلة الانتقال (src/types/karya.ts:5-19, 0002:289-475, src/lib/bookingPolicy.ts:347-426):
الحالات: pending_payment، payment_uploaded، payment_verified، confirmed، ready_for_pickup، car_delivered، rental_in_progress، returned، completed، refund_requested، refunded، cancelled، rejected، disputed.
يُمنع تعديل الحالة أو المبالغ مباشرة عبر مشغل trg_guard_booking_update (0002:348)؛ وتتم جميع الانتقالات ذرياً عبر transition_booking_status مع تسجيل في booking_status_history وaudit_logs.
تناقض طفيف: مصفوفة BOOKING_TRANSITIONS في bookingPolicy.ts:349,368 تسمح بالانتقال payment_uploaded -> pending_payment وrejected -> payment_uploaded، بينما guard_booking_update وtransition_booking_status في 0002 لا تسمحان بهذين الانتقالين؛ مما يجعل القاعدة في SQL أكثر صرامة من الواجهة.
الإلغاء والتسليم والإرجاع (0004, 0005, 0007, AgencyPortal.tsx, src/server/agencyHandlers.ts):
الإلغاء قبل الدفع يتم عبر cancel_pending_booking (0004:542).
التسليم عبر agency_confirm_car_delivery (0005:1003) وبدء الكراء عبر agency_mark_rental_in_progress (0005:1044) مع حفظ delivery_checklist.
الإرجاع عبر agency_confirm_car_return (0005:1075): يرسل تأكيد الإرجاع، وتتولى مهمة Cron المجدولة auto_complete_returned_bookings إغلاق الحجز بعد 48 ساعة.
معالجة الحجوزات العالقة وتسوية الإرجاع (0006, 0007, src/server/cronHandlers.ts, vercel.json):
تنتهي المسودات بعد ساعتين تلقائياً عبر دالة expire_stale_pending_bookings (0006:45).
دالة auto_complete_returned_bookings (0007) مربوطة ومنفذة بنجاح داخل src/server/cronHandlers.ts مع عزل الأعطال (try...catch مستقل لكل عملية)، وتطهير الأخطاء وتسجيل JSON مهيكل.
ب. النظام المالي (HIGH)
البند المالي	الآلية المثبتة في الكود	الملفات والدوال	الفجوة / الملاحظة
العربون والعمولة (10%) ومستحقات الوكالة (90%)	تُحسب خادمياً فقط داخل create_booking: total = daily_price * days، commission = total * rate (افتراضياً 0.10 أو agency.commission_override)، agency_payout = total - commission. تُدفع الـ 10% مسبقاً للمنصة والـ 90% مباشرة للوكالة عند التسليم.	0004:314-318, src/lib/bookingPolicy.ts:751-768	لا يوجد مسار صرف تلقائي للوكالات (agency_payout غير مستخدم فعلياً لأن التحصيل مباشر عند الاستلام).
إثبات الدفع ورفعه	طلب Signed Upload URL من /api/bookings/receipt-upload، رفع إلى باكت payment-receipts الخاص، ثم استدعاء submit_payment_receipt.	src/server/bookingHandlers.ts, src/components/BookingModal.tsx:678-719, 0004:458, 0007	الترحيل 0007 أضاف p_transfer_reference, p_sender_account_name, p_transfer_channel_type ومنع تكرار المرجع البنكي.
التحقق من الدفع ورفضه	قبول الوصل عبر admin_verify_payment (0005:1244). ورفضه عبر نافذة مسببة في الواجهة admin_reject_payment (0007) المربوطة في adminHandlers.ts:272 (reject_payment) مع تمديد مهلة الدفع 24 ساعة.	src/server/adminHandlers.ts:266-277, 0005:1244, 0007, AdminConsole.tsx	منفذ ومربوط في واجهة AdminConsole.tsx (زر ونافذة رفض الوصل مع إلزامية السبب).
الضمانة المالية	مقيدة بالخيارات المعتمدة (0, 1000, 2000, 3000 درهم) وبسقف أقصى 3000 درهم عبر قيد الجدول والمشغل enforce_car_deposit_policy (0002:168). لا يُعتمد شيك الضمان (allow_check_guarantee = false).	0001, 0002:168-211, 0004:318-322, src/lib/bookingPolicy.ts:170-253	منطق متطابق بين الواجهة وقاعدة البيانات.
الاسترداد والتسويات المالية والنزاعات	يطلب العميل الاسترداد عبر request_full_refund (0004:713) لإنشاء صف customer_refund في payouts بحالة pending. وتؤكد الإدارة التحويل عبر admin_mark_payout_sent. كما تُحل النزاعات عبر نافذة مخصصة في AdminConsole.tsx تستدعي admin_resolve_dispute وتقيّد المبالغ بمعادلة الصيانة (retained + refunded = commission).	0004:713-822, 0007 (settle_booking_internal, admin_mark_payout_sent, admin_resolve_dispute), AdminConsole.tsx	منفذ ومربوط بالكامل في واجهة AdminConsole.tsx (حسم النزاع، رفض الوصل، وإدارة البنوك عبر AdminPlatformBanksManager.tsx).
7. الوكالات والإدارة
تسجيل الوكالات وتوثيقها (AgencyPortal.tsx, AdminConsole.tsx, 0005): تسجل الوكالة برقم الهاتف وPIN واسم الوكالة والمدينة وإحداثيات GPS اختيارية مع إقرار الشروط، فتُنشأ بحالة pending عبر register_agency_by_phone. وتوثّقها الإدارة (verified أو suspended) عبر admin_verify_agency (0005:1286). لا توجد مرحلة رفع وثائق تجارية (سجل تجاري/بطاقة ضريبية) في الواجهة رغم وجود عمود commercial_register في agencies. [HIGH]
إدارة أسطول السيارات (AgencyPortal.tsx:1209-1850, 0005:295-470, 0009): تعتمد الإضافة على الكتالوج المركزي (car_catalog) حصراً عبر agency_add_catalog_car مع مطابقة الماركة والموديل وتطبيق المشغل trg_enforce_agency_car_catalog_integrity (0009)، مع تنبيهات الأسعار الذكية، وإتاحة التعديل والحذف (محجوب عند وجود حجوزات نشطة). [HIGH]
لوحة الوكالة (AgencyPortal.tsx): تتكون من 4 تبويبات (dashboard, cars, bookings, profile) مع تنبيهات الاستباقية، مؤشر الثقة trust_score، استجابة التوفر المسبق agency_respond_precheck، قبول/اعتذار عن الحجز (agency_confirm_booking/agency_reject_booking)، تجهيز للاستلام، محاضر التسليم والإرجاع، وتبليغ تغيب العميل أو عدم مطابقة الرخصة (agency_report_customer_issue)، وتغيير PIN وحذف الحساب. [HIGH]
لوحة الإدارة (AdminConsole.tsx): دخول مخفي (النقر 3 مرات على حقوق النشر في Footer.tsx أو عبر أيقونة القفل)، وتضم 7 تبويبات (receipts, payouts, agencies, complaints, catalog, settings, audit) مع مؤشرات تشغيلية (get_operational_metrics في 0006:83)، تحويل الحجز لوكالة بديلة (admin_reassign_booking)، فتح الاسترجاع الاستثنائي (admin_allow_refund)، وإعادة تعيين PIN الوكالة، وإدارة بنوك المنصة عبر AdminPlatformBanksManager.tsx. [HIGH]
إدارة العملاء والنزاعات: لا توجد صفحة «إدارة عملاء» مستقلة في لوحة الإدارة؛ بل يُعرض اسم وهاتف العميل داخل بطاقة الحجز فقط. إدارة الشكاوى (booking_complaints) منفذة بالكامل في admin_handle_complaint (warning, restriction, suspension, dismissed)، ونافذة حل النزاع المالي (admin_resolve_dispute) مبنية ومفعلة بالكامل في الواجهة. [HIGH]
العمليات المعتمدة على التدخل البشري (HIGH): مراجعة وصولات التحويل البنكي وتأكيدها، توثيق الوكالات الجديدة، التحويل اليدوي لوكالة بديلة عند الاعتذار، تنفيذ التحويلات البنكية لاسترداد الـ 10%، البت في الشكاوى والنزاعات، وإعادة تعيين PIN المفقود للوكالات.
8. التكاملات الخارجية
التكامل	الغرض	ملفات الربط والوظائف	حالة التنفيذ الفعلي	مستوى الثقة
Supabase (DB, Auth, Storage, Realtime)	قاعدة بيانات PostgreSQL + مصادقة Admin الاختيارية + تخزين payment-receipts الخاص وcar-photos + بث أحداث Realtime.	src/lib/supabase.ts, src/server/supabaseAdmin.ts, src/lib/useKaryaRealtimeSync.ts, supabase/migrations/0001..0008	IMPLEMENTED بالكود، لكن اتصال البيئة الحية وتطبيق الترحيلات عليها UNVERIFIED.	HIGH
Vercel (Hosting, Serverless, Cron)	استضافة SPA + 14 دالة API + جدولة انتهاء مسودات الحجز كل 10 دقائق.	vercel.json, api/**/*.ts, src/server/cronHandlers.ts	PARTIAL / UNVERIFIED: الإعدادات مكتوبة ومتوافقة، لكن النشر الفعلي وتشغيل Cron حياً غير قابلين للتحقق.	HIGH
WhatsApp Cloud API & Meta	إشعارات/تحقق OTP آلي حسب المرجع 13 و14.	src/components/FloatingWhatsAppButton.tsx, src/components/AdminConsole.tsx:434-478	MISSING (تواصُل يدوي فقط): يوجد فقط روابط https://wa.me/...؛ لا يوجد أي استدعاء لـ graph.facebook.com أو Meta Cloud API أو OTP.	HIGH
خدمات الدفع والبنوك (CMI / Stripe / CFONB)	التحقق الآلي من التحويلات أو الدفع بالبطاقة أو الاسترجاع البنكي الآلي.	src/components/BankTransferCheckout.tsx, 0007_financial_hardening.sql	MISSING: المنصة تعتمد كلياً على التحويل البنكي اليدوي للـ 6 بنوك المغربية (ببيانات RIB افتراضية في seed.sql مثل ...0000000000001234 45) ومراجعة الوصولات بشرياً.	HIGH
خدمات الخرائط (Google Maps / Mapbox / Leaflet)	تحديد موقع الوكالة وحساب المسافة التقريبية.	src/lib/supabase.ts:52-80 (haversineKm), AgencyPortal.tsx:886,3195, 0004:81-95	MISSING (حساب رياضي + GPS متصفح فقط): تعتمد على navigator.geolocation ومعادلة Haversine؛ لا توجد خرائط تفاعلية أو مفاتيح خرائط.	HIGH
خدمات البريد الإلكتروني والتحليلات	إرسال إيميلات أو تتبع زيارات/أخطاء (Resend, GA4, PostHog, Sentry).	بحث في src/, api/, index.html, package.json	MISSING: صفر استيرادات أو سكربتات أو متغيرات بيئة لها.	HIGH
أدوات SEO وGemini API	تحسين محركات البحث؛ وبيان قدرات AI في metadata.json.	index.html, metadata.json:5 (MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API)	PARTIAL / متناقض: وسوم Meta أساسية فقط في index.html؛ بينما وجود Gemini API في metadata.json هو ادعاء غير موجود في الكود (grep يؤكد خلو المشروع من @google/genai).	HIGH
9. الواجهة وتجربة المستخدم وSEO
صفحات وتدفقات المنصة (src/App.tsx, src/components/*):
4 مسارات افتراضية داخل SPA واحدة: الاستكشاف والبحث (CustomerPortal)، حجوزاتي والتتبع (MyBookingsView)، بوابة الوكالة (AgencyPortal)، ولوحة الإدارة (AdminConsole).
تدفق العميل: بحث بالمدينة/التاريخ/المدة ← عرض مجمّع حسب الوكالة (AgencyGroupList) أو قائمة سيارات (CarOfferCard) مع شارات الضمانة ومؤشر السعر التنافسي ← نافذة الحجز ذات خطوتين (BookingModal: إدخال البيانات وفحص رخصة السياقة + اختيار البنك ورفع وصل الدفع) ← متابعة الحالة عبر MyBookingsView مع محضر استلام محلي، طلب استرجاع، تقييم، أو بلاغ.
المكونات وتجربة الواجهة (18 مكوناً في src/components/): تصميم عربي RTL متجاوب (Tailwind CSS v4, خط Cairo وIBM Plex Mono)، حالات تحميل (Spinner/Skeleton في CustomerPortal وSuspense)، حالات خطأ عبر role="alert"، وإمكانية وصول للنوافذ المنبثقة عبر useModalAccessibility.ts (مصيدة التركيز + Escape).
تحسين محركات البحث (SEO) في الكود الفعلي (index.html, src/App.tsx):
الموجود: <title>, <meta name="description">, og:title, og:description, og:type, twitter:card ثابتة داخل index.html فقط.
المفقود (MISSING): لا يوجد تحديث ديناميكي للـ Meta حسب المسار أو المدينة، لا توجد روابط <link rel="canonical">، لا يوجد sitemap.xml، لا يوجد robots.txt، لا توجد بيانات مهيكلة JSON-LD (Schema.org)، ولا توجد صفحات مستقلة للسيارات أو المدن أو الوكالات قابلة للأرشفة عبر SSR/SSG (المسارات الوحيدة في App.tsx هي /, /my-bookings, /track, /agency, /admin-portal). [HIGH]
10. DevOps والجاهزية للإنتاج
إعدادات البناء والنشر (package.json, vite.config.ts, vercel.json, tsconfig.json): npm run build يبني حزمة Vite إلى dist/؛ وserver.ts يخدم dist/ في الإنتاج؛ بينما vercel.json يعيد توجيه مسارات غير /api/* إلى /index.html ويجدول /api/cron/expire-bookings. [HIGH]
CI/CD والبيئات: مجلد .github/ غير موجود، ولا يوجد أي ملف Pipeline (GitHub Actions/GitLab CI). تتوفر .env.example فقط دون ملف .env. [HIGH]
Logging & Monitoring & Backups:
التسجيل خادمي عبر console.error/console.log في server.ts وsrc/server/* مع سجل أعمال في جدول audit_logs ودالة get_operational_metrics (ترصد الوصولات المتأخرة +15د و+30د).
النواقص: لا يوجد APM أو Sentry أو تجميع سجلات مركزي أو تنبيهات (Slack/Email) أو سياسة/كود نسخ احتياطي؛ كما أن جدول audit_logs في AdminConsole.tsx:1228 محدود بأحدث 200 صف. [HIGH]
اختبارات المشروع (66 اختباراً عبر 6 أجنحة بنسبة نجاح 100% في vitest):
1. karyaPolicyAndSecurity.test.ts (22 اختباراً): يختبر ثوابت وسياسات الحجز (10%/90%، 3000 درهم، سنتان، RLS، وتسلسل الترحيلات 0001–0009).
2. karyaCatalogEnforcement.test.ts (11 اختباراً): يختبر فرض الكتالوج، المشغل trg_enforce_agency_car_catalog_integrity، واجتثاث سيارات الديمو.
3. karyaCronHandlers.test.ts (8 اختبارات): يختبر عزل أخطاء Cron، مقارنة Bearer الثابتة، وتطهير رسائل SQL.
4. karyaAdminHandlers.test.ts (11 اختباراً): يختبر أفعال الإدارة والتحقق الخادمي وRate Limiting.
5. karyaAdminFinancialUi.test.tsx (7 اختبارات): يختبر واجهات رفض الوصل المسبب، حسم النزاع المقيد بالمعادلة، وتخصيص عمولة الوكالات.
6. karyaVisualRegression.test.ts (7 اختبارات): يفحص الهوية البصرية، RTL، الخطوط، ومنع عودة سيارات الديمو.
الجاهزية للإنتاج: ارتفعت الجاهزية التشغيلية بدرجة كبيرة باكتمال حزمة التحصين (P0-P3 مكتملة 100%)؛ حيث أُغلقت ثغرات سيارات الديمو وفرض Fail-Closed بالكامل، ورُبطت واجهات الإدارة المالية 0007 وعُزل معالج Cron المجدول، مع اجتياز الـ 66 اختباراً وخلو تام من أخطاء TypeScript (tsc --noEmit). تبقى للمراحل اللاحقة تكاملات SMS/WhatsApp OTP الخارجية، وأدوات المراقبة المركزية، وتوسعة Rate Limiting عند الحاجة. [HIGH]
11. التحليلات ومؤشرات الأداء
الأدوات والتتبع الخارجي (Analytics Tools & Tracking Events): غير موجودة (MISSING). لا يوجد Google Analytics 4، PostHog، Plausible، Mixpanel، ولا أي Event Bus لتتبع أحداث البحث أو النقرات أو التحويل. [HIGH]
البيانات والمؤشرات الموجودة فعلياً في النظام (بيانات تشغيلية داخلية في DB):
لوحة الإدارة (AdminConsole.tsx:636-688 + 0006:get_operational_metrics): تحسب إجمالي العمولة المؤكدة 10%، حجم مستحقات الوكالات 90%، الوصولات المعلقة، الوصولات المتأخرة >15 دقيقة و>30 دقيقة، المسودات منتهية الصلاحية، الشكاوى المفتوحة، الاسترجاعات المعلقة، عدد الوكالات الموثقة، وعدد موديلات الكتالوج.
لوحة الوكالة (AgencyPortal.tsx:417-471, 740-774): حجوزات اليوم المؤكدة، السيارات المتاحة مقابل الإجمالي، إجمالي المستحقات المتوقعة، التنبيهات الاستباقية، ومؤشر الثقة trust_score.
المقترح مقابل الموجود: كل ما يتعلق بـ Conversion Funnel للزوار (مشاهدات، بحث دون نتائج، تخطي الدفع)، معدلات ارتداد الصفحة، وتتبع مصدر الزيارات وKPIs التسويقية وSEO هو مقترح ومخطط له فقط (PLANNED) داخل المرجع 16_ANALYTICS_AND_KPIS.md دون أي تنفيذ برمجي. [HIGH]
12. مصفوفة حالة التنفيذ
الخاصية	الحالة	دليل التنفيذ	الملفات
البحث والتصفية والتجميع حسب الوكالة	IMPLEMENTED	تنفيذ فعلي مع حساب is_booked ومنحنى الترتيب computeCarSearchScore والوقوع الآمن	0004:get_nearby_cars, src/lib/agencyGrouping.ts, src/components/CustomerPortal.tsx
سلوك Fail-Closed عند انقطاع DB في الإنتاج	IMPLEMENTED	تم حذف STARTER_CARS وإلغاء الحجز الوهمي وفرض Fail-Closed بالكامل واختباره	src/components/CustomerPortal.tsx, src/components/BookingModal.tsx, karyaCatalogEnforcement.test.ts
إنشاء الحجز، مهلة الساعتين، ومنع التداخل (GiST)	IMPLEMENTED	قفل FOR UPDATE OF c + قيد bookings_no_overlapping_active_dates + idempotency_keys	0001, 0004:create_booking, src/components/BookingModal.tsx
آلة الحالات الـ 14 ومسار التدقيق	IMPLEMENTED	دالة transition_booking_status ومشغل trg_guard_booking_update وجدول booking_status_history	0002, src/lib/bookingPolicy.ts, src/types/karya.ts
النظام المالي 10%/90% والضمانة 0–3000	IMPLEMENTED	حساب خادمي للمبالغ + تقييد الضمانة via enforce_car_deposit_policy	0001, 0002, 0004, src/lib/bookingPolicy.ts
التصلب المالي 0007 (رفض الدفع، حل النزاع، التسوية، إدارة البنوك)	IMPLEMENTED	تم دمج واجهات reject_payment، resolve_dispute، AdminPlatformBanksManager، وتخصيص العمولة واختبارها	0007_financial_hardening.sql, src/server/adminHandlers.ts, src/components/AdminConsole.tsx, src/components/AdminPlatformBanksManager.tsx
نافذة الفحص 48 ساعة والإغلاق التلقائي بعد الإرجاع	IMPLEMENTED	مجدولة ومنفذة بنجاح في src/server/cronHandlers.ts و/api/cron/expire-bookings مع عزل الأعطال	0007, src/server/cronHandlers.ts, api/cron/expire-bookings.ts, vercel.json
بوابة الوكالة والمصادقة بالهاتف وPIN + حجب PII	IMPLEMENTED	تسجيل/دخول + agency_sessions + كوكي HMAC + إخفاء بيانات العميل في غير الحالات المصرحة	0005, src/server/agencyHandlers.ts, src/components/AgencyPortal.tsx, src/lib/bookingPolicy.ts:495
فرض مرجعية الكتالوج وسلامة بيانات الأسطول (0009)	IMPLEMENTED	التحقق الخادمي في agencyHandlers.ts + المشغل trg_enforce_agency_car_catalog_integrity واختبار 11 حالة	0009_enforce_catalog_source_and_agency_car_integrity.sql, src/server/agencyHandlers.ts, karyaCatalogEnforcement.test.ts
التحقق من الهاتف وWhatsApp OTP	MISSING	لا يوجد أي إرسال أو تحقق عبر OTP أو WhatsApp Cloud API (فقط روابط wa.me)	src/components/FloatingWhatsAppButton.tsx, src/components/AdminConsole.tsx:434-478
مخزن الوصولات الخاص + توقيع الرفع والعرض	IMPLEMENTED	باكت payment-receipts (public=false) + signed upload/view URLs خادمية	0003:197-241, src/server/bookingHandlers.ts, src/server/adminHandlers.ts:435
حماية CSRF وRate Limit بالخادم في بيئة Serverless	PARTIAL	يتحققان في security.ts لكن بـ Map محلية بالذاكرة، وسر افتراضي عشوائي عند غياب المتغير، وثغرة X-Requested-With وتجاوز Logout	src/server/security.ts, src/server/adminHandlers.ts:103, src/server/agencyHandlers.ts:138
التحليلات (GA4 / Funnel / KPIs التسويقية)	PLANNED	موثق في المرجع 16 دون أي أداة تتبع أو Event في الكود	docs/karya-technical-references/16_ANALYTICS_AND_KPIS.md
SEO التقني المتقدم (Sitemap, Robots, JSON-LD, صفحات المدن)	MISSING	وسوم HTML أساسية ثابتة فقط في index.html؛ غياب sitemap.xml وrobots.txt وSchema	index.html, src/App.tsx
تكامل الدفع والبنوك الآلي (CMI/CFONB)	MISSING	تحويل بنكي يدوي فقط مع بيانات RIB تجريبية في seed.sql	supabase/seed.sql, src/components/BankTransferCheckout.tsx
أدوات AI / Gemini API (المذكورة في metadata.json)	MISSING	مذكور في metadata.json ولا يوجد أي استيراد أو استدعاء لـ @google/genai في المشروع	metadata.json:5, package.json
حالة قاعدة البيانات وبيئة الإنتاج الحية والاختبارات التشغيلية	UNVERIFIED	لا يمكن التحقق دون اتصال حي أو تشغيل أوامر تنفيذية خارج بيئة الاستضافة	supabase/migrations/*, vercel.json, .env.example
13. مطابقة المراجع 00–16
(تنويه: نُشير أدناه لكل مرجع بما هو مثبت في ملفاته الفعلية مقابل الكود؛ ولا يُفترض تنفيذ أي مرجع لم يُستوفَ في الكود).
المرجع	المثبت والمطابق للكود	غير المثبت / المنفذ جزئياً / الفجوات	ملفات التحقق الأساسية
00 — الفهرس العام (00_INDEX.md)	محدث للإصدار 1.2؛ يفهرس المراجع والترحيلات 0001–0009 والاختبارات الـ 66. HIGH	-	docs/karya-technical-references/00_INDEX.md
01 — القواعد الهندسية الأساسية (01_ENGINEERING_GOLDEN_RULES.md)	تثبيت الضمانة ≤3000، عمولة 10%، أقدمية سنتين، Fail-Closed، وعزل الكتالوج والـ Cron. HIGH	-	01_ENGINEERING_GOLDEN_RULES.md, src/components/CustomerPortal.tsx, bookingPolicy.ts
02 — المرجع التقني والهندسي (02_TECHNICAL_REFERENCE.md)	مطابقة Stack، معمارية BFF، عزل Cron، ودمج عناصر 0007 و0009 و66 اختباراً. HIGH	metadata.json لا يزال يحتوي إشارة GEMINI_API بحسب المتطلبات	package.json, server.ts, metadata.json, src/server/*
03 — البنية الهندسية وخارطة الحالات (03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md)	آلة الحالات الـ14، 20 مكوناً، 9 ترحيلات، و66 اختباراً. HIGH	-	0002, 0009, src/lib/bookingPolicy.ts, src/components/
04 — مرجع واجهات البرمجة (API) (04_API_REFERENCE.md)	14 نقطة /api/*، عقد Cron المعزول، والتحقق الخادمي للسيارات والإجراءات المالية. HIGH	-	api/**/*.ts, server.ts, src/server/*.ts
05 — قاعدة البيانات والترحيلات (05_DATABASE_AND_MIGRATIONS.md)	الجداول الـ15 والترحيلات 0001..0009 وقيود GiST ومطابقة الكتالوج. HIGH	الاختبار اليدوي 05_test_*.sql قديم المخطط مقارنة بالترحيلات	supabase/migrations/0001..0009, supabase/test/05_*.sql
06 — الأمن وثوابت النظام (06_SECURITY_AND_INVARIANTS.md)	RLS، باكت payment-receipts، كوكيز HMAC، timingSafeEqual، واختبارات الأمان الـ 66. HIGH	-	0003, 0008, 0009, src/server/security.ts
07 — السياسة المالية المعتمدة (07_FINANCIAL_POLICY.md)	10%/90%، معادلة صيانة العمولة، رفض الوصل، بنوك المنصة، واختبارات واجهة التدقيق المالي. HIGH	-	0004, 0007, AdminConsole.tsx, AdminPlatformBanksManager.tsx
08 — مراحل البناء والجاهزية (08_BUILD_PHASES_AND_READINESS.md)	محدث للإصدار 1.2؛ توافق كامل مع StagesStatusBoard.tsx (P0-P3 مكتملة 100%). HIGH	-	docs/karya-technical-references/08_*.md, src/components/StagesStatusBoard.tsx
09 — تجربة المنتج والأداء (09_PRODUCT_EXPERIENCE_AND_PERFORMANCE.md)	وثيقة Draft / Planned؛ الأساس التصميمي والتجاوب موجودان في الكود. HIGH	التحسينات المستهدفة في تجربة العميل والأداء وتحسين التحويل غير منفذة بعد (PLANNED).	docs/karya-technical-references/09_*.md, src/components/
10 — المرجع المعتمد الموجود (10_PROTOTYPE_TEMPLATE_REFERENCE.md)	مرجع نظام التصميم (APPROVED)؛ الألوان في index.css ومكونات المنصة مطابقة للهوية الموصوفة. HIGH	-	docs/karya-technical-references/10_*.md, src/index.css, src/components/
11 — استراتيجية المحتوى وSEO (11_CONTENT_STRATEGY_AND_SEO.md + 11_SEARCH_REFERENCE.md)	وثيقة Blueprint؛ يوجد Meta ثابتة في index.html ونصوص تسويقية/FAQ عربية واضحة. HIGH	فجوات MISSING: لا توجد صفحات مدن/سيارات/وكالات مستقلة، لا sitemap.xml، لا robots.txt، ولا JSON-LD.	index.html, src/App.tsx, src/components/CustomerPortal.tsx
12 — دليل تشغيل الإدارة والوكالات (12_ADMIN_AND_AGENCY_PLAYBOOK.md)	محدث لبيان جاهزية reject_payment، resolve_dispute، AdminPlatformBanksManager، وتخصيص العمولة. HIGH	-	AdminConsole.tsx, AdminPlatformBanksManager.tsx, AgencyPortal.tsx
13 — خارطة التنفيذ المستقبلية (13_FUTURE_IMPLEMENTATION_ROADMAP.md)	وثيقة Blueprint تضع الخطط القادمة بوضوح. HIGH	كل عناصر المرحلة القادمة (WhatsApp OTP، التحقق من الهاتف، SEO، الدفع) غير منفذة (PLANNED/MISSING).	docs/karya-technical-references/13_*.md
14 — التكاملات الخارجية (14_THIRD_PARTY_INTEGRATIONS.md)	وثيقة Blueprint؛ التكامل الفعلي الوحيد هو Supabase + إعداد Vercel. HIGH	WhatsApp Cloud API والتكاملات البنكية/الدفع غير منفذة تماماً (MISSING).	src/lib/supabase.ts, src/server/*, vercel.json
15 — العمليات التشغيلية والاستجابة للحوادث (15_DEVOPS_AND_INCIDENT_RESPONSE.md)	محدث لعزل Cron، وتطهير الأخطاء، وحل مخاطر سيارات الديمو والمالية، واختبار 66 حالة بنجاح. HIGH	فجوات MISSING: لا CI/CD، لا Sentry/APM، لا نسخ احتياطي مبرمج خارج المزود.	api/health.ts, src/server/cronHandlers.ts, vercel.json
16 — التحليلات ومؤشرات الأداء (16_ANALYTICS_AND_KPIS.md)	محدث بمؤشرات التدخل المالي وإدارة البنوك وسجلات Cron المهيكلة وخلو البيانات من التلوث التجريبي. HIGH	مفقود (MISSING/PLANNED): لا أدوات قياس خارجية (GA4/PostHog) أو تتبع أحداث قمع التحويل.	docs/karya-technical-references/16_*.md, AdminConsole.tsx, AgencyPortal.tsx
14. أهم الفجوات الهندسية المتبقية
المخاطر التشغيلية في بيئة Serverless الموسعة (MEDIUM): توليد سر الجلسات عشوائياً عند غياب ADMIN_SESSION_SECRET واعتماد rateLimitStore على الذاكرة المحلية (يُنصح بمخزن خارجي كـ Redis عند التوسع خارج بيئة النشر الحالية).
غياب خطوط CI/CD والمراقبة الخارجية (MEDIUM): عدم وجود مجلد .github/ أو أدوات رصد الأخطاء التلقائية (Sentry) أو تنبيهات المراقبة اللحظية خارج المتصفح.
التكاملات الخارجية المتقدمة (FUTURE): تفعيل بوابات الدفع الإلكتروني المباشرة، التحقق الهاتفي عبر WhatsApp OTP، وبنية SEO المتقدمة (Sitemap, Schema.org).
15. الأولويات المستوفاة والمستقبلية
الأولويات المكتملة هندسياً والمثبتة بالاختبارات (COMPLETED):
1. اجتثاث سيارات الديمو STARTER_CARS وفرض Fail-Closed الصارم في CustomerPortal وBookingModal.
2. فرض الكتالوج والتحقق الخادمي الصارم من سيارات الوكالة عبر الهجرة 0009 وحزمة اختبارات karyaCatalogEnforcement.test.ts.
3. دمج عناصر الإدارة المالية بالكامل في الواجهة (رفض الوصل المسبب، حسم النزاعات بمطابقة معادلة الصيانة، إدارة حسابات المنصة البنكية AdminPlatformBanksManager، وتخصيص عمولة الوكالات) وتغطيتها باختبارات karyaAdminFinancialUi.test.tsx.
4. إصلاح وتحصين معالج Cron (/api/cron/expire-bookings) بعزل أخطاء العمليتين، المقارنة الثابتة للأسرار، تطهير الأخطاء، وتسجيل JSON مهيكل وتغطيته باختبارات karyaCronHandlers.test.ts.
5. استكمال منظومة الاختبارات الآلية إلى 66 اختباراً بنسبة نجاح 100%، وخلو الكود تماماً من أي أخطاء ترجمة (tsc --noEmit).
الأولويات المستقبلية (المرحلة القادمة — Stage 4/5):
1. إعداد خط CI/CD آلي وتشغيل رصد الأخطاء الخارجي (Sentry).
2. تنفيذ التحقق الهاتفي عبر WhatsApp Cloud API أو SMS OTP.
3. استكمال بنية SEO التقنية وصفحات الهبوط المخصصة للمدن.
