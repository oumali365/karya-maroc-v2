# 🏛️ Karya — مرجع نظام التصميم وهيكلة الصفحة

> **الوثيقة الرسمية المعتمدة لتوحيد الهوية البصرية، نظام التصميم، سجل المكونات، وهيكل صفحة الهبوط عبر بوابات العميل والوكالة والإدارة.**

| البند | القيمة |
|---|---|
| المشروع | Karya |
| الحالة | ✅ **APPROVED** |
| الإصدار | 2.6 (تحديث سجل المكونات العشرين ومواءمة الفحوصات) |
| آخر تحقق | 2026-12-03 |
| مصدر الحقيقة | الكود الفعلي: `src/` · `index.html` · `src/index.css` · `supabase/migrations/` · `src/lib/__tests__/` |
| المرجع البصري | `docs/general-tech-references/design_test.html` — للاستلهام التخطيطي فقط (قراءة حصراً) |

---

## 📑 فهرس الفصول

| # | الفصل | الغرض |
|---|---|---|
| 1 | الهوية البصرية والرموز | الألوان، الخط، الحظر، الظلال، الاستدارة |
| 2 | الأنماط التفاعلية والحركة | الأنماط الستة المعتمدة + ضوابط الحركة |
| 3 | نظام التصميم الموحّد | الطباعة، المسافات، الحاويات، النماذج، الأيقونات، التجاوب |
| 4 | سجل المكونات | 20 مكوّناً + ضابط منع التكرار |
| 5 | هيكل صفحة الهبوط | 8 أقسام متسلسلة + مضمون الأقسام الحيوية |
| 6 | معايير القبول | مواصفات كل قسم + معايير القبول |
| 7 | الوصولية (A11y) | الخطاف الموحّد + تغطية النوافذ + ملاحظات الصيانة |
| 8 | الجودة والبناء | lint / test / build + تحذير الحزمة |
| 9 | القرارات المعمارية | الاستثناءات غير البديهية ومبرراتها |
| 10 | سجل الإغلاق | المراحل المعتمدة + الاعتماد النهائي |

---

# 1. 🎨 الهوية البصرية والرموز

## 1.1 لوحة Karya المعتمدة (إلزامية)

> **Important** — تُطبَّق حصراً: الأزرق الأطلسي `#173B57` · الأزرق النيلي `#256A9A` · الذهبي العنبري `#D49A42` · خط **Cairo** · اتجاه **RTL** (`<html lang="ar" dir="rtl">`).

## 1.2 🚫 المحظورات الصارمة

| المحظور | السبب |
|---|---|
| ألوان القالب التجريبي (`#0f766e`, `#f59e0b`, `#0c2525`) | منع تسريب هوية design_test |
| خط Tajawal و Font Awesome CDN | ليسا من هوية Karya |
| أيقونات غير `lucide-react` | مكتبة الأيقونات الوحيدة |
| مكتبات حركات ثقيلة (بما فيها `motion`) | بدائل CSS كافية — أُزيلت نهائياً |
| أرقام تسويقية / شهادات عملاء مصطنعة | غير مثبتة في قاعدة البيانات |
| وعود استرجاع آلي فوري / مدد غير مبرمجة | خارج منطق 06/07 |
| تعديل `design_test.html` | مرجع للقراءة فقط |

## 1.3 الرموز اللونية الأساسية (`:root` — `src/index.css`)

| الرمز | القيمة | الدور الدلالي |
|---|---|---|
| `--karya-primary` | `#173B57` | عناوين h1–h3، شعار Karya.، رأس Faq، زر بوابة الوكالات |
| `--karya-primary-hover` | `#102B40` | تحويم العناصر الأساسية (مقترح للفوتر الداكن) |
| `--karya-primary-soft` | `#EEF3F7` | بانرات مؤسسية وشارات داخلية |
| `--karya-action` | `#256A9A` | أزرار الإجراء الرئيسية، حلقات التركيز، أيقونات الثقة |
| `--karya-action-hover` | `#1D567E` | تحويم أزرار الإجراء |
| `--karya-action-soft` | `#EFF6FB` | خلفية التمييز التفاعلي (المدينة المختارة، شارة «بدون ضمانة») |
| `--karya-accent` | `#D49A42` | نقطة الشعار، ShieldCheck، النجوم — **ممنوع كخلفية أزرار عريضة** |
| `--karya-accent-hover` | `#B98332` | تشديد ذهبي |
| `--karya-accent-soft` | `#FBF5EB` | شارات تقدير عنبرية |
| `--karya-bg` | `#F4F6F9` | خلفية الصفحة وحقول البحث |
| `--karya-surface` | `#FFFFFF` | البطاقات، النوافذ، الشريط العلوي |
| `--karya-surface-muted` | `#F8FAFC` | أشرطة ثانوية (مواصفات CarOfferCard) |
| `--karya-text` | `#243746` | النصوص الأساسية |
| `--karya-text-muted` | `#56687A` | نصوص ثانوية (تباين 5.14:1–5.74:1 WCAG AA) |
| `--karya-border` | `#E2E8F0` | الحدود والفواصل |

## 1.4 الرموز الدلالية للحالات

| المجموعة | اللون | الخلفية | الحدود | الاستخدام |
|---|---|---|---|---|
| Success | `#15803D` | `#F0FDF4` | `#BBF7D0` | تأكيد، اكتمال، ضمانة صفرية |
| Warning | `#B45309` | `#FFFBEB` | `#FDE68A` | `pending_payment`, `payment_uploaded` |
| Danger | `#DC2626` | `#FEF2F2` | `#FECACA` | رفض، نزاع، حجز حالي، أخطاء |

## 1.5 ✍️ الطبوغرافيا والهرم الطباعي

**الخطوط:**

| الرمز | القيمة |
|---|---|
| `--font-sans` | `'Cairo', 'Plus Jakarta Sans', system-ui, ...` — أوزان 400;500;600;700;800 |
| `--font-mono` | `'IBM Plex Mono'` — أوزان 400;500;600;700 + `tabular-nums` (رموز KRY-*، الأسعار، الهواتف، PIN) |
| خط الشعار | Plus Jakarta Sans — 22px، `tracking-[-0.025em]`، `dir="ltr"`، **`font-bold` (700)** |

> **Note** — تم ضبط الشعار على `font-bold` في `App.tsx` و`CustomerPortal.tsx` و`Footer.tsx` مطابقةً لـ `index.html`، وتوحيد 31 عنصراً رقمياً على `font-bold` لمنع ظاهرة faux-bold.

| العنصر | الفئات |
|---|---|
| Hero h1 | `text-2xl sm:text-4xl font-extrabold leading-[1.28] [text-wrap:balance]` |
| بوابة داخلية h1 | `text-xl sm:text-2xl font-extrabold` |
| h2 أقسام | `text-lg sm:text-2xl font-extrabold leading-tight` |
| h3 بطاقات | `text-base sm:text-lg font-extrabold leading-snug` |
| نص وصفي | `text-sm sm:text-base font-normal leading-relaxed` |
| شارات | `text-[11px] → text-xs font-bold` |

## 1.6 📏 المسافات والحاويات

| السياق | القيمة |
|---|---|
| أقسام العميل | `py-4 sm:py-7` (عروض) · `pb-8 pt-2` (FAQ) · `pb-12` (بانر الوكالات) |
| أقسام جديدة مستهدفة | `py-10 sm:py-14` |
| حشوة بطاقات | `p-4 sm:p-5` أو `p-4 sm:p-6` |
| تباعد شبكات | `gap-3.5 / 4 / 5 / 6` |

| الحاوية | القيمة |
|---|---|
| المنصة (هيدر/محتوى/فوتر/بوابات) | `max-w-6xl mx-auto px-4 sm:px-6` |
| بطاقة البحث المتداخلة | `max-w-5xl mx-auto px-4 sm:px-6 -mt-16 sm:-mt-20` |
| حيز أمان الجوال | `pb-[calc(76px+env(safe-area-inset-bottom,0px))] md:pb-0` |

## 1.7 🔘 الاستدارة والظلال

| العنصر | الدرجة |
|---|---|
| أزرار قياسية، حقول، شعارات مصغرة | `rounded-lg` (8px) |
| أزرار بوابات، تبويبات، شارات | `rounded-xl / rounded-md` |
| بطاقات (CarOfferCard, CitySelector, Faq) | `rounded-xl` (12px) |
| حاويات تجميع (AgencyGroupList) | `rounded-2xl` (16px) |
| لوحة الفلاتر | `rounded-3xl` (24px) |
| `rounded-full` | محصور بنقاط الحالة الدائرية والمرشحات السريعة |

| العنصر | الظل |
|---|---|
| بطاقات قياسية | `shadow-xs / shadow-sm` |
| بطاقة البحث | `shadow-[0_12px_32px_-8px_rgba(23,59,87,0.14)]` |
| نوافذ منبثقة | `shadow-xl/2xl` + `#173B57/60 backdrop-blur-xs` |
| شريط جوال سفلي | `shadow-[0_-4px_16px_rgba(23,59,87,0.06)]` |

---

# 2. 🎬 الأنماط التفاعلية والحركة

## 2.1 الأنماط الستة المعتمدة

| النمط | الوصف التقني | الحالة |
|---|---|---|
| Glassmorphic Navbar | `sticky top-0 z-30` + `bg-[var(--karya-surface)]/95 backdrop-blur-md` | ✅ `App.tsx` |
| Zero-Dependency Accordion | CSS Grid `grid-rows-[1fr]/[0fr]` + `aria-expanded/controls` + `role="region"` | ✅ `FaqSection.tsx` + `AgencyGroupList.tsx` (250ms) |
| Card Hover & Lift | `hover:-translate-y-1` + `karya-card-lift` (350ms) + `group-hover:scale-[1.04]` | ✅ `CarOfferCard.tsx` |
| Trust Badges Row | شارات `lucide-react` للشروط | ✅ Hero + Help Sheet + بطاقات العروض |
| Vanilla Scroll Reveal | `IntersectionObserver` + ظهور افتراضي 100% + `prefers-reduced-motion` | ✅ `useKaryaScrollReveal.ts` |
| Accordion Agency Groups | ترويسة `aria-expanded` + تقييم + شارة موثوقية | ✅ `AgencyGroupList.tsx` |

## 2.2 ضوابط الحركة (المرحلة 07.4)

| البند | القاعدة |
|---|---|
| الظهور الافتراضي الآمن | `.karya-reveal` مرئية 100% افتراضياً (`opacity:1; transform:translateY(0)`) |
| الكشف التزايدي | إخفاء `data-reveal-state="pending"` برمجياً للعناصر أسفل خط العرض فقط (`rect.top >= windowHeight - 40`) |
| معايرة الظهور | `0.85s cubic-bezier(0.16, 1, 0.3, 1)` مع `rootMargin: 0px 0px 80px 0px` |
| رفع البطاقات | `0.35s cubic-bezier(0.4, 0, 0.2, 1)` + ظل `rgba(23,59,87,0.14)` |
| انتقالات الواجهة | `0.25s cubic-bezier(0.4, 0, 0.2, 1)` |
| أكورديون الوكالات | `250ms ease-out` |
| استثناء البطاقات الديناميكية | `CarOfferCard` **معفاة** من `karya-reveal` (احتفاظ بـ `karya-card-lift`) |
| الحركة المخفضة | `@media (prefers-reduced-motion: reduce)` → 0.01ms + انتقالات فورية |

---

# 3. 🧱 نظام التصميم الموحّد

## 3.1 الحاويات والمسافات — مرجع موحّد (مدمج في §1.6)

## 3.2 🔲 الأزرار

| النوع | الفئات |
|---|---|
| Action CTA | `bg-[--karya-action]` + `min-h-[44px]` (أو 50px في البحث) |
| Primary CTA | `bg-[--karya-primary]` + `font-bold` |
| ثانوي/فلتر | `--karya-surface/bg` + حد → `--karya-action-soft` (مع `aria-pressed`) |
| خطير | `border-red-200 text-red-700` أو `bg-red-600` |
| معطل | `disabled:opacity-60` + `Loader2 animate-spin` |

## 3.3 📝 النماذج والمدخلات

| العنصر | القاعدة |
|---|---|
| حقول البحث | `min-h-[50px]` + `focus:bg-white` + `focus:ring-2 focus:ring-[--karya-action]/15` |
| FloatingField | `min-h-[54px]` + تسمية عائمة + `dir="ltr"` + `font-mono` للبيانات الرقمية |
| القاعدة المالية | التسمية دائماً **«رقم الحساب»** (لا قصر على RIB 24 رقماً) — التزاماً بـ `07_FINANCIAL_POLICY.md` |
| حقول التاريخ | استخدام `.date-input-centered` |

## 3.4 🎯 الأيقونات (`lucide-react` حصراً)

| الحجم | السياق |
|---|---|
| `w-3.5 h-3.5` | شارات ومواصفات |
| `w-4 h-4` | أزرار وحقول |
| `w-5 h-5` | ترويسات وشريط جوال سفلي |
| `w-8..w-10` | حالات فارغة وأخطاء |

> أيقونات تزيينية: `aria-hidden="true"` إلزامي.

## 3.5 🃏 البطاقات

| المكوّن | المواصفات |
|---|---|
| `CarOfferCard` | صورة `h-40 sm:aspect-[16/10]` + شارة سنة/تقييم + مؤشر تنافسية + شارة ضمانة (0 أو 1000..3000) + شريط مواصفات ثلاثي + زر إجراء. عند حجز نشط: `grayscale-[50%] blur-[1.5px]` + غطاء `#173B57/60` |
| `AgencyGroupList` | ترويسة `aria-expanded` + تقييم + شارة موثوقية + «بدون ضمانة» |
| الإدارة/الوكالة | بطاقات بيضاء بحد `--karya-border` + إطار تنبيه (`border-amber-300` / `border-red-500`) |

## 3.6 📱 التجاوب

| الفئة | القواعد |
|---|---|
| الجوال (`<768`) | هيدر بالشعار + زر واحد · شريط سفلي 62px (4 أزرار) · WhatsApp عائم مخفي · CitySelector بـ `snap-x` (`min-w-[196px]`) |
| `md:` | هيدر `h-16` + اختفاء الشريط السفلي · عروض `grid-cols-2` · مدن `grid-cols-3` |
| `lg:/xl:` | عروض `grid-cols-3` · مدن `xl:grid-cols-6` · FAQ `lg:grid-cols-2` |

---

# 4. 📦 سجل المكونات (`src/components/` — 20 مكوّناً)

| المكوّن | المسار | المستخدِم فيه | المسؤولية |
|---|---|---|---|
| `FaqSection` | `src/components/FaqSection.tsx` | CustomerPortal + AgencyPortal | أكورديون موحد يدعم `id?` اختيارياً |
| `CarImage` | `src/components/CarImage.tsx` | CarOfferCard + BookingModal + MyBookingsView + AgencyPortal | صور + fallback |
| `FloatingWhatsAppButton` | `src/components/FloatingWhatsAppButton.tsx` | App.tsx (+ Help Sheet) | زر سطح المكتب + ثوابت |
| `AdminPinModal` | `src/components/AdminPinModal.tsx` | App.tsx | دخول PIN/Supabase + Escape |
| `CarOfferCard` | `src/components/CarOfferCard.tsx` | CustomerPortal + AgencyGroupList | بطاقة السيارة الموحدة |
| `AgencyGroupList` | `src/components/AgencyGroupList.tsx` | CustomerPortal | تجميع حسب الوكالة |
| `CitySelector` | `src/components/CitySelector.tsx` | CustomerPortal | مدن رئيسية وبحث |
| `BookingModal` | `src/components/BookingModal.tsx` | CustomerPortal | حجز 3 خطوات |
| `BankTransferCheckout` | `src/components/BankTransferCheckout.tsx` | BookingModal + MyBookingsView | قنوات بنكية + رفع وصل |
| `BankLogo` | `src/components/BankLogo.tsx` | BankTransferCheckout فقط | 6 شعارات SVG + Building2 |
| `CustomerPortal` | `src/components/CustomerPortal.tsx` | App.tsx (`/`) | هبوط + بحث + فلاتر |
| `MyBookingsView` | `src/components/MyBookingsView.tsx` | App.tsx (`/my-bookings`, `/track`) | تتبع + شكاوى + استرجاع |
| `AgencyPortal` | `src/components/AgencyPortal.tsx` | App.tsx (`/agency` — lazy) | لوحة وكالة كاملة |
| `AdminConsole` | `src/components/AdminConsole.tsx` | App.tsx (`/admin-portal` — lazy) | 7 تبويبات إدارة |
| `AdminPlatformBanksManager` | `src/components/AdminPlatformBanksManager.tsx` | AdminConsole | إدارة بنوك وقنوات المنصة ورفع الشعارات |
| `HowItWorksSection` | `src/components/HowItWorksSection.tsx` | CustomerPortal | قسم خطوات الحجز الأربع |
| `TrustSafetySection` | `src/components/TrustSafetySection.tsx` | CustomerPortal | قسم ضمانات الثقة والأمان |
| `PartnerAgenciesSection` | `src/components/PartnerAgenciesSection.tsx` | CustomerPortal | قسم استقطاب الوكالات الشريكة |
| `Footer` | `src/components/Footer.tsx` | App.tsx | تذييل المنصة ومدخل الإدارة الخفي |
| `StagesStatusBoard` | `src/components/StagesStatusBoard.tsx` | AdminConsole / مؤشرات النظام | لوحة متابعة المراحل P0–P5 |

> **Caution — ضابط منع التكرار:** لا مكونات بديلة لـ `FaqSection` · `CarImage` · `CarOfferCard` · `BankTransferCheckout` · `FloatingWhatsAppButton`. يُسمح بفصل `HowItWorksSection` و`TrustSafetySection` و`PartnerAgenciesSection` (وقد تم بالفعل).

---

# 5. 🏗️ هيكل صفحة الهبوط

> **Important — الأولوية البصرية:** البحث والحجز المباشر **فوق الطية**.

| # | القسم | الحالة | الملف |
|---|---|---|---|
| 1 | Header والتنقل | ✅ | `App.tsx` |
| 2 | Hero + بطاقة البحث | ✅ | `CustomerPortal.tsx` |
| 3 | اختيار المدن + `#fleet-offers` | ✅ | `CitySelector` + `AgencyGroupList` + `CarOfferCard` |
| 4 | `#how-it-works` (4 خطوات) | ✅ | `HowItWorksSection.tsx` |
| 5 | `#trust-safety` الموحّد | ✅ | `TrustSafetySection.tsx` |
| 6 | `#partner-agencies` | ✅ | `PartnerAgenciesSection.tsx` |
| 7 | `#faq` | ✅ | `FaqSection.tsx` |
| 8 | Footer متكامل | ✅ | `Footer.tsx` |

## 5.1 مضمون الأقسام الحيوية

**🛡️ `#trust-safety` — حقائق مثبتة فقط**

| الضمانة | التفصيل التقني |
|---|---|
| حماية PII | حجب بيانات الاتصال قبل التحقق من الدفع (`canAgencyViewCustomerPii`) |
| حاوية خاصة | `payment-receipts` غير عامة + Signed URL (90 ثانية) |
| توثيق الوكالات | `verification_status` + موثوقية + مسطرة شكاوى |
| منع الحجز المزدوج | `FOR UPDATE` + `EXCLUDE USING gist` + `23P01` |
| مزايا مالية | ضمانة 0–3000 درهم بدون شيك · تقسيم 10%/90% · مؤشر سعر تنافسي |

**🤝 `#partner-agencies` — ميزات AgencyPortal الفعلية**

| الميزة | الوظيفة الفعلية |
|---|---|
| تسجيل | برقم الهاتف والرمز السري (بدون بريد/حساب بنكي) |
| إدارة الأسطول | من الكتالوج المركزي في خطوتين |
| التسعير | حرية التسعير + مؤشر السوق + ضمانة 0–3000 |
| الحجوزات | إدارة + محاضر التسليم/الإرجاع الرقمية |
| المستحقات | متابعة 90% + التقييم + شارة «وكالة موثوقة» |

**🦶 Footer — 4 أعمدة (1 ← 2 ← 4)**

| العمود | المحتوى |
|---|---|
| عن Karya. | الشعار + 10%/90% بدون شيك |
| أقسام المنصة | 5 مراسي حقيقية (`/#fleet-offers` ... `/#faq`) |
| البوابات | `/`, `/my-bookings`, `/agency`, `/admin-portal` (للمسؤول) |
| الدعم | `CONFIGURED_WHATSAPP` (0772865632) + قواعد الأهلية |

> **Note — مدخل الإدارة الخفي:** النقر الثلاثي على الحقوق + أيقونة `Lock` في `discover` فقط. `md:pl-44 lg:pl-44` لمنع تداخل زر Lock مع WhatsApp العائم.

---

# 6. ✅ معايير القبول

| القسم | الوظيفة | معيار القبول |
|---|---|---|
| Header | تنقل بين `/`, `/my-bookings`, `/agency` + قفز سلس | سطر واحد في `md:` دون التفاف · تباين ≥ 4.5:1 |
| Hero | قيمة جوهرية + حقل بحث فوق الطية | بقاء بطاقة البحث فوق الطية · صفر تمرير أفقي |
| City + Fleet | قلب المنصة التفاعلي | عدم تغيير `get_nearby_cars` / `bookingPolicy` |
| `#how-it-works` | 4 خطوات مطابقة للتدفق الفعلي | تطابق مع `BookingModal` + `MyBookingsView` |
| `#trust-safety` | ضمانات تقنية ومالية | صفر وعود غير مثبتة · صفر أرقام تسويقية |
| `#partner-agencies` | استقطاب الوكالات | كل ميزة مرتبطة بوظيفة فعلية في `AgencyPortal` |
| `#faq` | `id="faq"` + `scroll-mt-16` | عمل المرساة من الهيدر والفوتر |
| Footer | روابط حقيقية + WhatsApp | صفر `href="#"` · عمل مدخل الإدارة الخفي |

---

# 7. ♿ الوصولية (A11y)

## 7.1 الخطاف الموحّد

| البند | التفصيل | الحالة |
|---|---|---|
| الملف | `src/lib/useModalAccessibility.ts` | ✅ |
| إغلاق Escape | محروس عبر `canCloseRef` أثناء العمليات الجارية | ✅ |
| التركيز المبدئي | `initialFocusRef` أو أول عنصر قابل للتركيز أو الحاوية | ✅ |
| حصر Tab / Shift+Tab | داخل النافذة فقط | ✅ |
| استعادة التركيز | لعنصر التشغيل عند الإغلاق (`previousFocusRef`) | ✅ |

## 7.2 تغطية النوافذ (11 نافذة عبر 6 ملفات)

| الملف | النوافذ | role="dialog" | aria-modal | aria-labelledby | Escape | حماية الإغلاق | Focus Trap | استعادة التركيز | role="alert" |
|---|---|---|---|---|---|---|---|---|---|
| `App.tsx` | لوحة المساعدة | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — |
| `AdminPinModal.tsx` | دخول الإدارة | ✅ | ✅ | ✅ | ✅ | 🟡 (زر X) | ✅ | ✅ | ✅ |
| `BookingModal.tsx` | نافذة الحجز | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `MyBookingsView.tsx` | قائمة التحقق | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — (`role="status"`) |
| `MyBookingsView.tsx` | تقييم الوكالة | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `MyBookingsView.tsx` | الإبلاغ عن مخالفة | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `AgencyPortal.tsx` | الدرج الجانبي | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — |
| `AgencyPortal.tsx` | إضافة سيارة | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `AgencyPortal.tsx` | محضر التسليم/الإرجاع | ✅ | ✅ | ✅ | ✅ | 🟡 (زر «إلغاء») | ✅ | ✅ | 🟡 (actionErr) |
| `AdminConsole.tsx` | معاينة الوصل | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — |
| `AdminConsole.tsx` | إضافة موديل | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

## 7.3 ملاحظات الصيانة المتبقية (غير مانعة)

| # | الملاحظة | الملف |
|---|---|---|
| 1 | تعطيل زر X أثناء التحميل | `AdminPinModal.tsx` |
| 2 | تعطيل زر «إلغاء» أثناء الإرسال | `AgencyPortal.tsx` (handoverModal) |
| 3 | عرض `actionErr` داخل نافذة handoverModal | `AgencyPortal.tsx` |
| 4 | إضافة `role="alert"` لبانر الخطأ العام | `AdminConsole.tsx` (`errorMsg`) |

---

# 8. 🧪 الجودة والبناء

## 8.1 نتائج الفحوصات الأساسية

| الفحص | الأمر | النتيجة |
|---|---|---|
| Lint | `npm run lint` (`tsc --noEmit`) | ✅ exit 0 — صفر أخطاء |
| Tests | `npm test` (`vitest run`) | ✅ **67/67** ناجح (6 أجنحة تشمل التراجع البصري والواجهات والأمان) |
| Build | `npm run build` (`vite build`) | ✅ exit 0 |
| Routes | `/`, `/my-bookings`, `/track`, `/agency`, `/admin-portal` | ✅ 200 |

## 8.2 توثيق تحذير البناء (غير المعطِّل)

| البند | التفصيل |
|---|---|
| نص التحذير | `(!) Some chunks are larger than 500 kB after minification` |
| السبب | حجم الاعتماديات المشتركة في حزمة الدخول الرئيسية |
| الأثر | غير معطِّل ولا يؤثر على البناء أو النشر |
| الحالة | تم فصل `AgencyPortal` و`AdminConsole` عبر `React.lazy` في `App.tsx`، ويبقى تقسيم الحزم الإضافي (`manualChunks`) اختيارياً ضمن المرجع `09` |

## 8.3 التحقق البصري والتجاوب (Playwright)

| المقاس | العرض × الارتفاع | تمرير أفقي | تداخل Header/Footer | أخطاء Console |
|---|---|---|---|---|
| Mobile Small | 360 × 800 | 0 | ❌ لا يوجد | 0 |
| Mobile Standard | 390 × 844 | 0 | ❌ لا يوجد | 0 |
| Mobile Large | 430 × 932 | 0 | ❌ لا يوجد | 0 |
| Tablet | 768 × 1024 | 0 | ❌ لا يوجد | 0 |
| Laptop | 1024 × 768 | 0 | ❌ لا يوجد | 0 |
| Desktop | 1280 × 800 | 0 | ❌ لا يوجد | 0 |
| Large Desktop | 1440 × 900 | 0 | ❌ لا يوجد | 0 |

> **Note** — نتائج §8.3 تعود لفحص المرحلة السادسة قبل صيانة 07.4. الاختبارات البرمجية (`67/67`، منها 7 اختبارات تراجع بصري) تغطي ثبات الهوية والرموز.

---

# 9. 🧭 القرارات المعمارية (استثناءات غير بديهية)

| القرار | المبرر |
|---|---|
| إعفاء `CarOfferCard` من `karya-reveal` | منع اختفاء السيارات داخل أكورديون الوكالات أو عند تصفية النتائج (مع الإبقاء على `karya-card-lift`) |
| الظهور الافتراضي 100% لـ `.karya-reveal` | ضمان عدم حجب المحتوى في حال تعطل JavaScript أو تأخره |
| فصل `HowItWorksSection` و`TrustAndFeaturesSection` | مسموح صراحةً رغم منع تكرار `FaqSection` وغيرها |
| إزالة حزمة `motion` | بدائل CSS كافية؛ أُزيلت عبر `bun remove motion` من `package.json` و`bun.lock` |
| توحيد `font-bold` لـ IBM Plex Mono | منع ظاهرة faux-bold بعد إضافة الوزن 700 في `index.html` |
| رفع `--karya-text-muted` إلى `#56687A` | تحقيق تباين WCAG AA (5.14:1–5.74:1) |
| اعتماد «رقم الحساب» بدل RIB | التزاماً بـ `07_FINANCIAL_POLICY.md` وعدم قصر الحقل على 24 رقماً |
| مدخل الإدارة الخفي (نقر ثلاثي + Lock) | فصل وصول المسؤول عن التنقل العام |
| `@theme` في Tailwind v4 + `:root` | مصدر حقيقة وحيد (`src/index.css`) دون ملفات JSON مكررة |

---

# 10. 📅 سجل الإغلاق

## 10.1 المراحل المعتمدة

| المرحلة | الموضوع | الحالة | تاريخ |
|---|---|---|---|
| 1 | Header + الربط المرساتي | ✅ | 2026-12-01 |
| 2 | صقل Hero | ✅ APPROVED WITH NOTES | 2026-12-01 |
| 3 | `#how-it-works` + `#trust-safety` | ✅ | 2026-12-01 |
| 4 | `#partner-agencies` + `#faq` | ✅ | 2026-12-01 |
| 5 | Footer متكامل | ✅ | 2026-12-01 |
| 6 | التحقق النهائي + A11y + التباين | ✅ | 2026-12-01 |
| 7 (07.4) | استعادة الهوية البصرية + الحركات + حماية الوكالات التجريبية | ✅ | 2026-12-01 |
| 8 (08.1 → 08.6) | إغلاق نظام التصميم الموحد وتوحيد الرموز | ✅ | 2026-12-01 |

## 10.2 الاعتماد النهائي

| البند | القيمة |
|---|---|
| القرار | ✅ **APPROVED** |
| الحالة العامة | التطبيق سليم برمجياً ووظيفياً وبصرياً، والهوية مستعادة بالكامل بعد صيانة 07.4 وإغلاق نظام التصميم 08 |
| الاختبارات | 67/67 ناجح · Lint 0 أخطاء · Build ناجح |
| الملاحظات المسجلة | تحذير حجم الحزمة (§8.2) · 4 ملاحظات A11y طفيفة (§7.3) |

## 10.3 بطاقة الوصول السريع

| السؤال | الجواب |
|---|---|
| مصدر الحقيقة | `src/` + `index.html` + `src/index.css` |
| الألوان المعتمدة | `#173B57` · `#256A9A` · `#D49A42` |
| الخطوط | Cairo (الأساسي) · IBM Plex Mono (الرقمي) · Plus Jakarta Sans (الشعار) |
| الهيدر / Hero / FAQ / Footer | `App.tsx` / `CustomerPortal.tsx` / `FaqSection.tsx` / `Footer.tsx` |
| الحجز / التتبع / الوكالة / الإدارة | `BookingModal.tsx` / `MyBookingsView.tsx` / `AgencyPortal.tsx` / `AdminConsole.tsx` |
| النسبة المالية | 10% عبر المنصة / 90% عند الاستلام |
| سقف الضمانة | 0 – 3000 درهم بدون شيك |
| مدة الكراء الدنيا | 3 أيام |
| دخول الإدارة الخفي | النقر الثلاثي على الحقوق + أيقونة Lock في discover |

---

> **حالة الوثيقة:** ✅ **APPROVED** — الإصدار 2.6 — 2026-12-03.
> **ملاحظة الصيانة:** تُراجع هذه الوثيقة فقط عند اكتشاف خلل حقيقي أو حاجة هندسية يجب توثيقها؛ لا تُحدَّث مع كل تغيير كود طفيف.