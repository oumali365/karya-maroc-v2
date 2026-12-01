
<div dir="rtl">

# 🏛️ Karya — مرجع نظام التصميم وهيكلة الصفحة الرئيسية

> **الوثيقة الرسمية المعتمدة** لتوحيد الهوية البصرية، نظام التصميم، سجل المكونات، وهيكل صفحة الهبوط عبر بوابات العميل والوكالة والإدارة.

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>✅ معتمد</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>2.0</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-01</code></td></tr>
<tr><td><b>مصدر الحقيقة</b></td><td colspan="3">الكود الفعلي: <code>src/</code> · <code>index.html</code> · <code>src/index.css</code> · <code>supabase/migrations/</code></td></tr>
<tr><td><b>المرجع البصري</b></td><td colspan="3"><code>docs/general-tech-references/design_test.html</code> — للاستلهام التخطيطي فقط (قراءة حصراً)</td></tr>
</table>

---

## 🧭 خريطة التنقل السريع

| # | القسم | الغرض |
|:-:|:------|:------|
| [0](#0-منهجية-التحقق-ومقياس-التصنيف) | منهجية التحقق | مقياس الحالة الخماسي |
| [1](#1-الهوية-البصرية-وضوابط-الاستلهام) | الهوية البصرية | الألوان، الخط، الحظر |
| [2](#2-الأنماط-التفاعلية-المسموحة) | الأنماط التفاعلية | 6 أنماط معتمدة |
| [3](#3-نظام-التصميم-الموحّد) | نظام التصميم | 14 بنداً (ألوان → A11y) |
| [4](#4-سجل-المكونات-الفعلية) | سجل المكونات | 12 مكوناً |
| [5](#5-هيكل-صفحة-الهبوط-المستهدف) | هيكل الهبوط | 8 أقسام متسلسلة |
| [6](#6-تحليل-الفجوات) | تحليل الفجوات | 11 بنداً |
| [7](#7-مواصفات-الأقسام-ومعايير-القبول) | مواصفات الأقسام | 8 مواصفات |
| [8](#8-خطة-التنفيذ-عبر-6-مراحل) | خطة التنفيذ | 6 مراحل |
| [9](#9-ملاحظات-التحقق-والصيانة) | ملاحظات الصيانة | 5 بنود |
| [10](#10-سجل-التنفيذ-والاعتماد) | سجل التنفيذ | 6 مراحل منجزة |
| [11](#11-final-quality-assurance--stage-06-approval) | التحقق النهائي (المرحلة 6) | التجاوب، التفاعلات، A11y، والاعتماد |

---

## 🏷️ مقياس الحالة المعتمد

| الرمز | الحالة | الدلالة الهندسية |
|:---:|:---|:---|
| ✅ | **موجود ومتحقق** | مثبت واكتمل في الكود الفعلي |
| 🟡 | **موجود جزئياً** | نواة منفذة لكنها ناقصة عن التصور |
| ❌ | **غير موجود** | لا يوجد تنفيذ فعلي |
| 🔮 | **مستهدف مستقبلي** | توصية مخططة لم تُبنَ بعد |
| 🔍 | **يحتاج تحققاً** | تباين يحتاج قراراً/فحصاً |

---

## 1. الهوية البصرية وضوابط الاستلهام

### 🎨 لوحة Karya المعتمدة (إلزامية)

> [!IMPORTANT]
> **تُطبَّق حصراً**: الأزرق الأطلسي `#173B57` · الأزرق النيلي `#256A9A` · الذهبي العنبري `#D49A42` · خط **Cairo** · اتجاه **RTL** (`<html lang="ar" dir="rtl">`).

### 🚫 محظورات صارمة

| المحظور | السبب |
|:---|:---|
| ألوان القالب التجريبي (`#0f766e`, `#f59e0b`, `#0c2525`) | منع تسريب هوية design_test |
| خط `Tajawal` و Font Awesome CDN | ليسا من هوية Karya |
| أيقونات غير `lucide-react` | مكتبة الأيقونات الوحيدة |
| مكتبات حركات ثقيلة (بما فيها `motion` غير المستوردة) | بدائل CSS كافية |
| أرقام تسويقية / شهادات عملاء مصطنعة | غير مثبتة في قاعدة البيانات |
| وعود استرجاع آلي فوري / مدد زمنية غير مبرمجة | خارج منطق 06/07 |
| تعديل `design_test.html` | مرجع للقراءة فقط |

> [!WARNING]
> **تنبيه توثيقي مرصود**: تعليقات `@reference` في `src/index.css` و`CustomerPortal.tsx` و`CarOfferCard.tsx` و`FaqSection.tsx` و`README.md` تشير إلى مسارات غير موجودة. المسار الصحيح الوحيد: `docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md` (تُعالَج في مهمة صيانة §9.2).

---

## 2. الأنماط التفاعلية المسموحة

| النمط | الوصف التقني | الحالة |
|:---|:---|:---:|
| **Glassmorphic Navbar** | `sticky top-0 z-30` + `bg-[var(--karya-surface)]/95 backdrop-blur-md` | 🟡 (بنية موجودة، ينقصها روابط الأقسام) |
| **Zero-Dependency Accordion** | CSS Grid `grid-rows-[1fr]/[0fr]` + `aria-expanded/controls` + `role="region"` | ✅ `FaqSection.tsx` |
| **Card Hover & Lift** | `hover:-translate-y-0.5` + `group-hover:scale-[1.04]` | ✅ `CarOfferCard.tsx` |
| **Trust Badges Row** | شارات `lucide-react` للشروط | 🟡 (سطر Hero + ورقة المساعدة) |
| **Vanilla Scroll Reveal** | `IntersectionObserver` + `prefers-reduced-motion` | 🔮 (موجود في design_test فقط) |

---

## 3. نظام التصميم الموحّد

### 3.1 🎨 الرموز اللونية

**الألوان الأساسية** *(موجودة في `:root` — `src/index.css`)*

| الرمز | القيمة | الدور الدلالي |
|:---|:---:|:---|
| `--karya-primary` | `#173B57` | عناوين h1–h3، شعار Karya.، رأس Faq، زر بوابة الوكالات |
| `--karya-primary-hover` | `#102B40` | تحويم العناصر الأساسية (مقترح للفوتر الداكن) |
| `--karya-primary-soft` | `#EEF3F7` | بانرات مؤسسية وشارات داخلية |
| `--karya-action` | `#256A9A` | أزرار الإجراء الرئيسية، حلقات التركيز، أيقونات الثقة |
| `--karya-action-hover` | `#1D567E` | تحويم أزرار الإجراء |
| `--karya-action-soft` | `#EFF6FB` | خلفية التمييز التفاعلي (المدينة المختارة، شارة «بدون ضمانة») |
| `--karya-accent` | `#D49A42` | نقطة الشعار، `ShieldCheck`، النجوم — **ممنوع كخلفية أزرار عريضة** |
| `--karya-accent-hover` | `#B98332` | تشديد ذهبي |
| `--karya-accent-soft` | `#FBF5EB` | شارات تقدير عنبرية |
| `--karya-bg` | `#F4F6F9` | خلفية الصفحة وحقول البحث |
| `--karya-surface` | `#FFFFFF` | البطاقات، النوافذ، الشريط العلوي |
| `--karya-surface-muted` | `#F8FAFC` | أشرطة ثانوية (مواصفات CarOfferCard) |
| `--karya-text` | `#243746` | النصوص الأساسية |
| `--karya-text-muted` | `#64748B` | نصوص ثانوية وتسميات |
| `--karya-border` | `#E2E8F0` | الحدود والفواصل |

**الرموز الدلالية للحالات**

| المجموعة | اللون | الخلفية | الحدود | الاستخدام |
|:---|:---:|:---:|:---:|:---|
| **Success** | `#15803D` | `#F0FDF4` | `#BBF7D0` | تأكيد، اكتمال، ضمانة صفرية |
| **Warning** | `#B45309` | `#FFFBEB` | `#FDE68A` | `pending_payment`, `payment_uploaded` |
| **Danger** | `#DC2626` | `#FEF2F2` | `#FECACA` | رفض، نزاع، حجز حالي، أخطاء |

### 3.2 ✍️ الطبوغرافيا

**الخطوط**
- **`--font-sans`**: `'Cairo', 'Plus Jakarta Sans', system-ui, ...` — أوزان `400;500;600;700;800`
- **`--font-mono`**: `'IBM Plex Mono'` بأوزان `400;500;600` + `tabular-nums` (رموز KRY-*، الأسعار، الهواتف، PIN)
- **خط الشعار**: `Plus Jakarta Sans` — حجم `22px`، `tracking-[-0.025em]`، `dir="ltr"`
  > [!NOTE]
  > `App.tsx` يستخدم `font-extrabold (800)` بينما `index.html` يحمّل `500;600;700` فقط → ظاهرة faux-bold. الحل في §9.4.

**الهرم الطباعي**

| العنصر | الفئات |
|:---|:---|
| Hero h1 | `text-2xl sm:text-4xl font-extrabold leading-[1.28] [text-wrap:balance]` |
| بوابة داخلية h1 | `text-xl sm:text-2xl font-extrabold` |
| h2 أقسام | `text-lg sm:text-2xl font-extrabold leading-tight` |
| h3 بطاقات | `text-base sm:text-lg font-extrabold leading-snug` |
| نص وصفي | `text-sm sm:text-base font-normal leading-relaxed` |
| شارات | `text-[11px]` → `text-xs font-bold` |

### 3.3 📏 المسافات

| السياق | القيم |
|:---|:---|
| أقسام العميل | `py-4 sm:py-7` (عروض) · `pb-8 pt-2` (FAQ) · `pb-12` (بانر الوكالات) |
| أقسام جديدة مستهدفة | `py-10 sm:py-14` |
| حشوة بطاقات | `p-4 sm:p-5` أو `p-4 sm:p-6` |
| تباعد شبكات | `gap-3.5 / 4 / 5 / 6` |

### 3.4 📐 الحاويات

| الحاوية | القيمة |
|:---|:---|
| المنصة (هيدر/محتوى/فوتر/بوابات) | `max-w-6xl mx-auto px-4 sm:px-6` |
| بطاقة البحث المتداخلة | `max-w-5xl mx-auto px-4 sm:px-6 -mt-16 sm:-mt-20` |
| حيز أمان الجوال | `pb-[calc(76px+env(safe-area-inset-bottom,0px))] md:pb-0` |

### 3.5 🔘 درجات الاستدارة

| العنصر | الدرجة |
|:---|:---|
| أزرار قياسية، حقول، شعارات مصغرة | `rounded-lg` (8px) |
| أزرار بوابات، تبويبات، شارات | `rounded-xl` / `rounded-md` |
| بطاقات (CarOfferCard, CitySelector, Faq) | `rounded-xl` (12px) |
| حاويات تجميع (AgencyGroupList) | `rounded-2xl` (16px) |
| لوحة الفلاتر | `rounded-3xl` (24px) |
| `rounded-full` | **محصور** بنقاط الحالة الدائرية ومرشحات سريعة |

### 3.6 🌫️ الظلال

| العنصر | القيمة |
|:---|:---|
| بطاقات قياسية | `shadow-xs` / `shadow-sm` |
| بطاقة البحث | `shadow-[0_12px_32px_-8px_rgba(23,59,87,0.14)]` |
| نوافذ منبثقة | `shadow-xl/2xl` + `#173B57/60 backdrop-blur-xs` |
| شريط جوال سفلي | `shadow-[0_-4px_16px_rgba(23,59,87,0.06)]` |

### 3.7 🃏 البطاقات

- **`CarOfferCard`**: صورة `h-40 sm:aspect-[16/10]` + شارة سنة/تقييم + مؤشر تنافسية + شارة ضمانة (`0` أو `1000..3000`) + شريط مواصفات ثلاثي + زر إجراء. عند حجز نشط: `grayscale-[50%] blur-[1.5px]` + غطاء `#173B57/60`.
- **`AgencyGroupList`**: ترويسة `aria-expanded` + تقييم + شارة موثوقية + «بدون ضمانة».
- **الإدارة/الوكالة**: بطاقات بيضاء بحد `--karya-border` + إطار تنبيه (`border-amber-300` / `border-red-500`).

### 3.8 🔲 الأزرار

| النوع | الفئات |
|:---|:---|
| **Action CTA** | `bg-[--karya-action]` + `min-h-[44px]` (أو `50px` في البحث) |
| **Primary CTA** | `bg-[--karya-primary]` + `font-bold` |
| **ثانوي/فلتر** | `--karya-surface/bg` + حد → `--karya-action-soft` (مع `aria-pressed`) |
| **خطير** | `border-red-200 text-red-700` أو `bg-red-600` |
| **معطل** | `disabled:opacity-60` + `Loader2 animate-spin` |

### 3.9 📝 النماذج والمدخلات

- **حقول البحث**: `min-h-[50px]` + `focus:bg-white` + `focus:ring-2 focus:ring-[--karya-action]/15`
- **`FloatingField`**: `min-h-[54px]` + تسمية عائمة + `dir="ltr"` + `font-mono` للبيانات الرقمية
- **قاعدة مالية**: التسمية دائماً **«رقم الحساب»** (لا قصر على RIB 24 رقماً) — التزاماً بـ `07_FINANCIAL_POLICY.md`
- **حقول التاريخ**: استخدام `.date-input-centered`

### 3.10 🎯 الأيقونات (`lucide-react` حصراً)

| الحجم | السياق |
|:---:|:---|
| `w-3.5 h-3.5` | شارات ومواصفات |
| `w-4 h-4` | أزرار وحقول |
| `w-5 h-5` | ترويسات وشريط جوال سفلي |
| `w-8..w-10` | حالات فارغة وأخطاء |

> أيقونات تزيينية: `aria-hidden="true"` إلزامي.

### 3.11 🎬 الحركات

- **مسموح**: `transition-colors/all` (150/200ms)، `active:scale-[0.98]`، أكورديون Grid.
- **مستهدف**: عند إضافة Reveal، يُوسَّع `@media (prefers-reduced-motion: reduce)` في `src/index.css`.

### 3.12 📱 التجاوب

| الفئة | القواعد |
|:---|:---|
| **الجوال (<768)** | هيدر بالشعار + زر واحد · شريط سفلي 62px (4 أزرار) · WhatsApp عائم مخفي · CitySelector بـ `snap-x` (`min-w-[196px]`) |
| **`md:`** | هيدر `h-16` + اختفاء الشريط السفلي · عروض `grid-cols-2` · مدن `grid-cols-3` |
| **`lg:`/`xl:`** | عروض `grid-cols-3` · مدن `xl:grid-cols-6` · FAQ `lg:grid-cols-2` |

### 3.13 ♿ الوصولية (A11y)

| البند | الحالة |
|:---|:---:|
| `lang="ar" dir="rtl"` | ✅ |
| `min-h-[44px]` للأزرار الأساسية | ✅ (أزرار ثانوية 38–42px) |
| `aria-expanded` / `role="region"` للأكورديون | ✅ |
| `role="dialog"` + `Escape` + إدارة التركيز | 🟡 (AdminPinModal جزئي — البواقي تفتقر `Escape`) |
| `role="alert"` للأخطاء العاجلة فقط | 🟡 (مطبق في 3 ملفات فقط) |

> [!NOTE]
> التفاصيل الكاملة في جدول §9.3.

### 3.14 🧩 فصل القواعد العامة عن مكونات البوابات

| الفئة | الملفات |
|:---|:---|
| **عامة** | `src/index.css`، `src/App.tsx`، أزرار/نماذج قياسية، `lucide-react`، `dir="rtl"` |
| **اكتشاف وحجز** | `CustomerPortal` · `CitySelector` · `CarOfferCard` · `AgencyGroupList` · `BookingModal` · `BankTransferCheckout` · `BankLogo` |
| **تتبع العميل** | `MyBookingsView` (استعلام بالرمز+الهاتف/التتبع، شكاوى، تقييم، استرجاع) |
| **الوكالات** | `AgencyPortal` (تسجيل + `/agency` HttpOnly + Fleet + Bookings + Profile + PIN) |
| **الإدارة** | `AdminConsole` (7 تبويبات PIN/Supabase + Signed URL) |

---

## 4. سجل المكونات الفعلية

| المكوّن | المسار | المستخدِم فيه | المسؤولية |
|:---|:---|:---|:---|
| `FaqSection` | `src/components/FaqSection.tsx` | `CustomerPortal` + `AgencyPortal` | أكورديون موحد — **ينقصه `id?`** |
| `CarImage` | `src/components/CarImage.tsx` | `CarOfferCard` + `BookingModal` + `MyBookingsView` + `AgencyPortal` | صور + fallback |
| `FloatingWhatsAppButton` | `src/components/FloatingWhatsAppButton.tsx` | `App.tsx` (+ Help Sheet) | زر سطح المكتب + ثوابت |
| `AdminPinModal` | `src/components/AdminPinModal.tsx` | `App.tsx` | دخول PIN/Supabase + `Escape` |
| `CarOfferCard` | `src/components/CarOfferCard.tsx` | `CustomerPortal` + `AgencyGroupList` | بطاقة السيارة الموحدة |
| `AgencyGroupList` | `src/components/AgencyGroupList.tsx` | `CustomerPortal` | تجميع حسب الوكالة |
| `CitySelector` | `src/components/CitySelector.tsx` | `CustomerPortal` | 6 مدن رئيسية |
| `BookingModal` | `src/components/BookingModal.tsx` | `CustomerPortal` | حجز 3 خطوات |
| `BankTransferCheckout` | `src/components/BankTransferCheckout.tsx` | `BookingModal` + `MyBookingsView` | قنوات بنكية + رفع وصل |
| `BankLogo` | `src/components/BankLogo.tsx` | `BankTransferCheckout` فقط | 6 شعارات SVG + `Building2` |
| `CustomerPortal` | `src/components/CustomerPortal.tsx` | `App.tsx` (`/`) | هبوط + بحث + فلاتر |
| `MyBookingsView` | `src/components/MyBookingsView.tsx` | `App.tsx` (`/my-bookings`, `/track`) | تتبع + شكاوى + استرجاع |
| `AgencyPortal` | `src/components/AgencyPortal.tsx` | `App.tsx` (`/agency`) | لوحة وكالة كاملة |
| `AdminConsole` | `src/components/AdminConsole.tsx` | `App.tsx` (`/admin-portal`) | 7 تبويبات إدارة |

> [!CAUTION]
> **ضابط منع التكرار**: لا مكونات بديلة لـ `FaqSection` · `CarImage` · `CarOfferCard` · `BankTransferCheckout` · `FloatingWhatsAppButton`. يُسمح بفصل `HowItWorksSection` و`TrustAndFeaturesSection` (وقد تم بالفعل).

---

## 5. هيكل صفحة الهبوط المستهدف

> [!IMPORTANT]
> الأولوية البصرية: **البحث والحجز المباشر فوق الطية**.

| # | القسم | الحالة | الملف |
|:-:|:---|:---:|:---|
| 1 | Header والتنقل | 🟡 | `App.tsx` |
| 2 | Hero + بطاقة البحث | ✅ | `CustomerPortal.tsx` |
| 3 | اختيار المدن + `#fleet-offers` | ✅ | `CitySelector` + `AgencyGroupList` + `CarOfferCard` |
| 4 | `#how-it-works` (4 خطوات) | ✅ | `HowItWorksSection.tsx` |
| 5 | `#trust-safety` الموحّد | ✅ | `TrustSafetySection.tsx` |
| 6 | `#partner-agencies` | ✅ | `PartnerAgenciesSection.tsx` |
| 7 | `#faq` | ✅ | `FaqSection.tsx` |
| 8 | Footer متكامل | ✅ | `Footer.tsx` |

### 5.1 مضمون الأقسام الأساسية

**🛡️ `#trust-safety` — حقائق مثبتة فقط**

- **حماية PII**: حجب بيانات الاتصال قبل التحقق من الدفع (`canAgencyViewCustomerPii`)
- **حاوية خاصة**: `payment-receipts` غير عامة + Signed URL (90 ثانية)
- **توثيق الوكالات**: `verification_status` + موثوقية + مسطرة شكاوى
- **منع الحجز المزدوج**: `FOR UPDATE` + `EXCLUDE USING gist` + `23P01`
- **مزايا**: ضمانة 0–3000 درهم بدون شيك · تقسيم 10%/90% · مؤشر سعر تنافسي

**🤝 `#partner-agencies` — ميزات AgencyPortal الفعلية**

1. تسجيل برقم الهاتف والرمز السري (بدون بريد/حساب بنكي)
2. إدارة الأسطول من الكتالوج المركزي في خطوتين
3. حرية التسعير + مؤشر السوق + ضمانة 0–3000
4. إدارة الحجوزات + محاضر التسليم/الإرجاع الرقمية
5. متابعة مستحقات 90% + التقييم + شارة «وكالة موثوقة»

**🦶 Footer — 4 أعمدة** (1 ← 2 ← 4)

| العمود | المحتوى |
|:---|:---|
| عن Karya. | الشعار + 10%/90% بدون شيك |
| أقسام المنصة | 5 مراسي حقيقية (/#fleet-offers ... /#faq) |
| البوابات | `/`, `/my-bookings`, `/agency`, `/admin-portal` (للمسؤول) |
| الدعم | `CONFIGURED_WHATSAPP` (`0772865632`) + قواعد الأهلية |

> [!NOTE]
> - **مدخل الإدارة الخفي**: النقر الثلاثي على الحقوق + أيقونة `Lock` في `discover` فقط
> - **`md:pl-44 lg:pl-44`** لمنع تداخل زر Lock مع WhatsApp العائم

---

## 6. تحليل الفجوات

| العنصر | التصنيف | الدليل / المطلوب |
|:---|:---:|:---|
| الهوية البصرية | ✅ | موثقة (تباين وزن Plus Jakarta Sans) |
| Header | 🟡 | ينقصه روابط القفز لسطح المكتب + ورقة المساعدة |
| Hero + البحث | ✅ | مكتمل |
| City + `#fleet-offers` | ✅ | متصل بـ `get_nearby_cars` |
| `#how-it-works` | ✅ | مُنجز في المرحلة 3 |
| `#trust-safety` | ✅ | مُنجز في المرحلة 3 |
| `#partner-agencies` | ✅ | مُنجز في المرحلة 4 |
| `#faq` | ✅ | مُنجز في المرحلة 4 |
| Footer | ✅ | مُنجز في المرحلة 5 |
| Stats/Testimonials | ❌ | مستبعد قصداً |
| Scroll Reveal | 🔮 | يتطلب `IntersectionObserver` خفيف |
| A11y النوافذ | 🟡 | 5 ملفات تحتاج توحيداً |
| AdminConsole (بنكي/نزاعات) | 🔍 | RPCs موجودة، الواجهات ناقصة (خارج نطاق الهبوط) |

---

## 7. مواصفات الأقسام ومعايير القبول

| القسم | الوظيفة | معيار القبول |
|:---|:---|:---|
| **Header** | تنقل بين `/`, `/my-bookings`, `/agency` + قفز سلس | سطر واحد في `md:` دون التفاف · تباين ≥ 4.5:1 |
| **Hero** | قيمة جوهرية + حقل بحث فوق الطية | بقاء بطاقة البحث فوق الطية · صفر تمرير أفقي |
| **City + Fleet** | قلب المنصة التفاعلي | عدم تغيير `get_nearby_cars`/`bookingPolicy` |
| **`#how-it-works`** | 4 خطوات مطابقة للتدفق الفعلي | تطابق مع `BookingModal` + `MyBookingsView` |
| **`#trust-safety`** | ضمانات تقنية ومالية | صفر وعود غير مثبتة · صفر أرقام تسويقية |
| **`#partner-agencies`** | استقطاب الوكالات | كل ميزة مرتبطة بوظيفة فعلية في `AgencyPortal` |
| **`#faq`** | `id="faq"` + `scroll-mt-16` | عمل المرساة من الهيدر والفوتر |
| **Footer** | روابط حقيقية + WhatsApp | صفر `href="#"` · عمل مدخل الإدارة الخفي |

---

## 8. خطة التنفيذ عبر 6 مراحل

### 🚦 لوحة الحالة

| المرحلة | الموضوع | الحالة | تاريخ |
|:---:|:---|:---:|:---:|
| 1 | Header + الربط المرساتي | ✅ | 2026-12-01 |
| 2 | صقل Hero | ✅ | 2026-12-01 |
| 3 | `#how-it-works` + `#trust-safety` | ✅ | 2026-12-01 |
| 4 | `#partner-agencies` + `#faq` | ✅ | 2026-12-01 |
| 5 | Footer متكامل | ✅ | 2026-12-01 |
| 6 | التحقق النهائي + A11y + صقل التباين | ✅ | 2026-12-01 |

<details>
<summary><b>📘 تفاصيل المرحلة 1 — Header والتنقل</b></summary>

- **الملفات**: `src/App.tsx` + `FaqSection.tsx` (خاصية `id`)
- **المراسي**: `#fleet-offers` · `#how-it-works` · `#trust-safety` · `#partner-agencies` · `#faq`
- **قبول**: سطر واحد في 768/1280 · عمل الانتقال من أي مسار · الشريط السفلي بأربعة أزرار
- **خارج النطاق**: `verifyAdminAccess` · `AdminPinModal`
</details>

<details>
<summary><b>📗 تفاصيل المرحلة 2 — صقل Hero</b></summary>

- **الملفات**: `CustomerPortal.tsx` + `src/index.css` (`.karya-hero-glow`, `.karya-hero-transition`)
- **قبول**: `h1` + شروط + بطاقة البحث فوق الطية · تباين WCAG ≥ 4.5:1
- **خارج النطاق**: منطق البحث/الفلاتر/`CitySelector`/`CarOfferCard`
</details>

<details>
<summary><b>📙 تفاصيل المرحلة 3 — #how-it-works + #trust-safety</b></summary>

- **الملفات**: `HowItWorksSection.tsx` + `TrustSafetySection.tsx` (جديد) + `CustomerPortal.tsx` + `index.css`
- **موقع الإدراج**: بعد `#fleet-offers` وقبل `FaqSection`
- **قبول**: تطابق حرفي مع `BookingModal`/`MyBookingsView` · تطابق مع 06/07 · 1→2→4 أعمدة
- **خارج النطاق**: تعديل `BookingModal`/`MyBookingsView` · شهادات/إحصائيات
</details>

<details>
<summary><b>📕 تفاصيل المرحلة 4 — #partner-agencies + #faq</b></summary>

- **الملفات**: `PartnerAgenciesSection.tsx` (جديد) + `FaqSection.tsx` (`id?`) + `CustomerPortal.tsx`
- **قبول**: مزايا `AgencyPortal` الفعلية فقط · عمل زر «سجّل وكالتك الآن» · سلامة `FaqSection` في `/agency`
- **خارج النطاق**: تعديل `AgencyPortal` · نموذج تسجيل مدمج
</details>

<details>
<summary><b>📓 تفاصيل المرحلة 5 — Footer</b></summary>

- **الملفات**: `Footer.tsx` (جديد) + `App.tsx` (`navigateToSection`)
- **قبول**: صفر روابط ميتة · عمل مدخل الإدارة الخفي · تباين عالٍ على `#102B40/#0B1F30` · ظهور كامل فوق `pb-safe`
- **يعتمد على**: حسم §9.1 (روابط السياسات) — رُفضت لعدم وجود نصوص معتمدة، واقتصر على المسارات الفعلية
</details>

<details>
<summary><b>📔 تفاصيل المرحلة 6 — التحقق النهائي + A11y + التجاوب (مكتملة)</b></summary>

- **الملفات**: `src/lib/useModalAccessibility.ts` (جديد) + `src/App.tsx` + `src/index.css` + `src/lib/bookingPolicy.ts` + `BookingModal.tsx` + `MyBookingsView.tsx` + `AgencyPortal.tsx` + `AdminConsole.tsx` + `AdminPinModal.tsx`
- **قبول**:
  - `npm run lint` ✅ (`tsc --noEmit`) · `npm test` ✅ (`22/22`) · `npm run build` ✅ (`vite build`)
  - تغطية 7 مقاسات عرض (`360px` → `1440px`) على المسارات الثلاثة (`/`, `/my-bookings`, `/agency`) بصفر أخطاء Console/Page/Network
  - حراسة `Escape` وFocus Trap واستعادة التركيز و`aria-labelledby` و`role="alert"` لجميع النوافذ الحوارية واللوحات
  - ضبط `--karya-text-muted` إلى `#56687A` لتحقيق تباين WCAG 2.1 AA (`5.30:1` على الخلفية و`5.74:1` على الأسطح البيضاء)
- **خارج النطاق**: تعديل `supabase/migrations/*`, `/api/*`, `src/server/*`, قواعد 10%/90% وسقف 3000 درهم، أو إعادة تصميم الواجهة
</details>

---

## 9. ملاحظات التحقق والصيانة

### 9.1 📜 روابط السياسات في Footer

| البند | الحالة |
|:---|:---|
| المسارات الفعلية | `/` · `/my-bookings` · `/track` · `/agency` · `/admin-portal` |
| صفحات الخصوصية/الشروط | ❌ غير موجودة في `src/` |
| **قرار المرحلة 5** | قصر الروابط على المسارات الحقيقية + `#faq` + WhatsApp |
| **حظر** | `href="#"` وأي زر شكلي |

### 9.2 📚 توحيد `@reference` وREADME (صيانة مستقلة)

| الملف | السطر | المسار الخاطئ | الصحيح |
|:---|:---:|:---|:---|
| `src/index.css` | 2 | `docs/general-tech-references/PROTOTYPE_...` | `docs/karya-technical-references/10_...` |
| `CustomerPortal.tsx` | 2 | 〃 | 〃 |
| `CarOfferCard.tsx` | 2 | 〃 | 〃 |
| `FaqSection.tsx` | 2 | 〃 | 〃 |
| `README.md` | 18–27 | `./docs/m3allem-frontend/...` + مسارات قديمة | `./docs/karya-technical-references/...` |
| `docs/general-tech-references/README.md` | 3 | `index.html` | `design_test.html` |

> [!NOTE]
> **لا تغيير منطقي** — تحديث تعليقات وتوثيق فقط.

### 9.3 ♿ استكمال A11y في النوافذ

| النافذة | `role=dialog` | `aria-labelledby` | `Escape` | Focus Trap | `role=alert` |
|:---|:---:|:---:|:---:|:---:|:---:|
| `AdminPinModal` (مرجع) | ✅ | ✅ | 🟡 (بلا `!loading`) | 🟡 (فتح فقط) | ✅ |
| `BookingModal` | ✅ | ✅ | ❌ | ❌ | ✅ |
| `MyBookingsView` (3) | ✅ | 🟡 (1/3) | ❌ | ❌ | ❌ |
| `AgencyPortal` (2) | ✅ | 🟡 (1/2) | ❌ | ❌ | ❌ |
| `AdminConsole` (2) | ✅ | ❌ | ❌ | ❌ | ❌ |
| `App.tsx` Help Sheet | ❌ | ❌ | ❌ | ❌ | — |

**خطة الإصلاح**:

1. توحيد `role="dialog"` + `aria-modal` + `aria-labelledby`
2. `Escape` آمن مع حراسة `submitting/loading/saving/reviewSubmitting/complaintSubmitting/busyId`
3. Focus Trap + استعادة التركيز عبر `document.activeElement`
4. `role="alert"` للأخطاء العاجلة فقط + `role="status"` للنجاح

### 9.4 🔤 وزن Plus Jakarta Sans + حزمة motion

| البند | التحقق | التوصية |
|:---|:---|:---|
| **الخط** | `App.tsx` = `font-extrabold (800)` / `font-black (900)` للشعار، لكن `index.html` يحمّل `500;600;700` | ضبط الشعار لـ `font-bold` أو إضافة `;800` |
| **motion** | `package.json` `^12.23.24` + `bun.lock` — **صفر استيراد** في `src/`, `api/`, الاختبارات | حذف اختياري في صيانة + تحديث lock |

### 9.5 📋 جدول أولويات الصيانة

| # | الملاحظة | الأولوية | المرحلة/النوع | تمنع الاعتماد؟ |
|:-:|:---|:---:|:---|:---:|
| 1 | روابط السياسات | إلزامي | م5 | ❌ |
| 2 | توحيد `@reference` | تحسين | صيانة توثيقية | ❌ |
| 3 | A11y النوافذ | تحسين | م6 + صيانة | ❌ |
| 4أ | وزن الشعار | تحسين | صيانة تصميمية | ❌ |
| 4ب | حزمة motion | تنظيف | صيانة اعتماديات | ❌ |

---

## 10. سجل التنفيذ والاعتماد

> [!TIP]
> كل المراحل من 1 إلى 5 **APPROVED**. اضغط على أي مرحلة لعرض التفاصيل.

<details>
<summary><b>✅ المرحلة 2 — صقل Hero (APPROVED WITH NOTES)</b></summary>

- **الملفات**: `CustomerPortal.tsx` + `index.css`
- **التحسينات**: `HERO_IMAGE_URL` + طبقات أطلسية + `.karya-hero-glow` · شعار Plus Jakarta Sans · `text-wrap:balance` · سطر أهلية ديناميكي · تداخل `-mt-14 sm:-mt-20` · `noValidate` + تحقق عربي + `role="alert"` · احترام `prefers-reduced-motion`
- **الاختبارات**: `lint ✅` · `test 22/22 ✅` · `build ✅`
- **المعاينة**:
  - `360×800`: `scrollWidth=360` — صفر تمرير أفقي
  - `390×844`: البطاقة كاملة (`formRect.bottom=844`)
  - `768×1024`: Header سطر واحد — `grid 2×2`
  - `1280×800`: صف واحد `height=167px` (`formRect.bottom=648`)
- **ملاحظات غير مانعة**: ازدواج أيقونة التقويم في RTL · كثافة بطاقة 360×800 · ربط `aria-invalid` شرطياً
</details>

<details>
<summary><b>✅ المرحلة 3 — #how-it-works + #trust-safety (APPROVED)</b></summary>

- **الملفات**: `HowItWorksSection.tsx` + `TrustSafetySection.tsx` (جديد) + `CustomerPortal.tsx` + `index.css`
- **`#how-it-works`**: 4 خطوات + شريط استرجاع 10% + زر تمرير إلى `#fleet-offers`
- **`#trust-safety`**: 12 عموداً (4 لثوابت الحماية + 8 لشبكة 5 ضمانات)
- **الاختبارات**: `lint ✅` · `test ✅` · `build ✅`
- **المعاينة**: `360` عمود واحد · `768` `2×2 + full` · `1280/1440` صف واحد (264×328) — صفر تمرير
</details>

<details>
<summary><b>✅ المرحلة 4 — #partner-agencies + #faq (APPROVED)</b></summary>

- **الملفات**: `PartnerAgenciesSection.tsx` (جديد) + `FaqSection.tsx` (`id?`) + `CustomerPortal.tsx`
- **الربط**: `#partner-agencies` قبل `#faq` · `#faq` + `scroll-mt-16` · إزالة البانر القديم · `getEffectiveCommissionRate`
- **الاختبارات**: `lint ✅` · `test ✅` · `build ✅` · 8/8 أسئلة تعمل · `AgencyPortal` سليم (6 بنود بدون `id`)
- **المعاينة**: `360` عمود واحد · `768` `2×2` + بطاقة شروط · `1280/1440` 12 عموداً (7+5)
</details>

<details>
<summary><b>✅ المرحلة 5 — Footer متكامل (APPROVED)</b></summary>

- **الملفات**: `Footer.tsx` (جديد) + `App.tsx` (`navigateToSection`)
- **التحقق الوظيفي**:
  - `deadLinks=0` من 10 روابط
  - الانتقال من `/my-bookings` و`/agency` إلى `#how-it-works` و`#faq` → `top=64px`
  - مدخلا الإدارة الخفيان يعملان → `AdminPinModal` بلا `pageErrors`
- **المعاينة**:
  - `360`: `footerBottom=724` فوق `mobileNavTop=738`
  - `768`: `2×2` + Lock بعيد عن WhatsApp
  - `1280/1440`: 4 أعمدة بتباين عالٍ + `lg:pl-44` يمنع التغطية
</details>

---

## 🎯 بطاقة المرجع السريع

| السؤال | الجواب |
|:---|:---|
| **ما هو مصدر الحقيقة؟** | الكود الفعلي (`src/`) + `index.html` + `src/index.css` |
| **ما هي الألوان المعتمدة؟** | `#173B57` · `#256A9A` · `#D49A42` |
| **ما الخط المعتمد؟** | Cairo (الأساسي) · IBM Plex Mono (الرقمي) · Plus Jakarta Sans (الشعار) |
| **أين الهيدر؟** | `src/App.tsx` |
| **أين Hero؟** | `src/components/CustomerPortal.tsx` |
| **أين FAQ؟** | `src/components/FaqSection.tsx` (`id="faq"`) |
| **أين Footer؟** | `src/components/Footer.tsx` |
| **أين الحجز؟** | `BookingModal.tsx` (3 خطوات: بيانات → دفع/وصل → مراجعة) |
| **أين التتبع؟** | `MyBookingsView.tsx` (`/my-bookings`, `/track`) |
| **أين لوحة الوكالة؟** | `AgencyPortal.tsx` (`/agency`) |
| **أين الإدارة؟** | `AdminConsole.tsx` (`/admin-portal`) |
| **النسبة المالية؟** | 10% عبر المنصة / 90% عند الاستلام |
| **سقف الضمانة؟** | 0 – 3000 درهم بدون شيك |
| **مدة الكراء الدنيا؟** | 3 أيام |
| **دخول الإدارة الخفي؟** | النقر الثلاثي على الحقوق + أيقونة `Lock` في `discover` |

---

## 11. Final Quality Assurance & Stage 06 Approval

### 11.1 نطاق التحقق النهائي
شملت المرحلة السادسة (`Stage 06`) التحقق المتكامل للمنصة كوحدة واحدة عبر الصفحة الرئيسية والبوابات (`/`, `/my-bookings`, `/agency`) مع التركيز على التكامل البصري، التجاوب عبر 7 مقاسات، التفاعلات الحية، الوصولية (`WCAG 2.1 AA`)، وثبات السياسات دون المساس بقاعدة البيانات أو قواعد التسعير والضمانة.

### 11.2 الاختبار البصري والتجاوب (Playwright Live Audit)

| المقاس | العرض × الارتفاع | التمرير الأفقي (`scrollW / clientW`) | تداخل Header مع المحتوى | تداخل Footer مع Mobile Nav | أزرار Floating WhatsApp × Lock | أخطاء Console / Page / Network |
|:---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Mobile Small** | `360 × 800` | `360 / 360` (صفر) | ❌ لا يوجد | ❌ لا يوجد (`mobNavH=62px`) | مخفي على الهاتف (`md:inline-flex`) | `0 / 0 / 0` |
| **Mobile Standard** | `390 × 844` | `390 / 390` (صفر) | ❌ لا يوجد | ❌ لا يوجد (`mobNavH=62px`) | مخفي على الهاتف (`md:inline-flex`) | `0 / 0 / 0` |
| **Mobile Large** | `430 × 932` | `430 / 430` (صفر) | ❌ لا يوجد | ❌ لا يوجد (`mobNavH=62px`) | مخفي على الهاتف (`md:inline-flex`) | `0 / 0 / 0` |
| **Tablet** | `768 × 1024` | `768 / 768` (صفر) | ❌ لا يوجد (سطر واحد `65px`) | غير مفعّل (`hidden md:hidden`) | مرئي بلا تداخل (`lockWhatsappOverlap=false`) | `0 / 0 / 0` |
| **Laptop** | `1024 × 768` | `1024 / 1024` (صفر) | ❌ لا يوجد (سطر واحد `65px`) | غير مفعّل | مرئي بلا تداخل | `0 / 0 / 0` |
| **Desktop** | `1280 × 800` | `1280 / 1280` (صفر) | ❌ لا يوجد (سطر واحد `65px`) | غير مفعّل | مرئي بلا تداخل | `0 / 0 / 0` |
| **Large Desktop** | `1440 × 900` | `1440 / 1440` (صفر) | ❌ لا يوجد (سطر واحد `65px`) | غير مفعّل | مرئي بلا تداخل | `0 / 0 / 0` |

### 11.3 التحقق من التفاعلات والتنقل والأقسام
- **Header والتنقل العابر للمسارات**: إضافة روابط الأقسام المباشرة (`كيف تعمل`، `الثقة والأمان`، `الأسئلة الشائعة`) لسطح المكتب (`lg:inline-flex`) مع الحفاظ على سطر التابلت (`768px`) أحادي الصف، وضبط مهلة الاستقرار (`460ms`) للتنقل السلس من `/my-bookings` أو `/agency` نحو أقسام الصفحة الرئيسية أسفل الهيدر مباشرة.
- **Hero & Search & Filters**: التحقق من تاريخ غير صالح يُبرز `role="alert"` و`aria-invalid="true"`، والبحث الصالح يزيل التنبيه؛ فلاتر الدار البيضاء (`بدون ضمانة مالية` + `مسح الفلاتر`) وتبديل العرض (`حسب الوكالات` / `كل السيارات`) تعملان بدقة.
- **الأقسام والـ Footer**: عمل أزرار `How It Works` و`Trust & Safety` نحو `#fleet-offers`، وعمل زر `PartnerAgenciesSection` نحو `/agency`، وتوسيع/طي الأسئلة الشائعة (`8/8` مع `aria-expanded`)، وصفر روابط ميتة (`deadLinks=0`) في Footer مع عمل رابط واتساب الرسمي ومدخلي الإدارة الخفيين (أيقونة القفل والنقر الثلاثي على حقوق النشر).
- **تنظيف الطلبات الشبكية في بيئة العرض**: حراسة `fetchPlatformSettings()` (`bookingPolicy.ts`) واستعلامات `MyBookingsView.tsx` عند عدم تهيئة `VITE_SUPABASE_URL` لإزالة أخطاء الاتصال الخلفية غير المبررة (`0` أخطاء).

### 11.4 الوصولية (Accessibility — WCAG 2.1 AA) والتحسينات المنفذة
- **خطاف موحد للنوافذ (`src/lib/useModalAccessibility.ts`)**: يدعم إغلاق `Escape` (محروساً أثناء الحفظ/الإرسال)، والتركيز المبدئي، وحصر `Tab` / `Shift+Tab` داخل النافذة، واستعادة التركيز لعنصر التشغيل عند الإغلاق.
- **تغطية شاملة للنوافذ**: تطبيقه في `App.tsx` (`mobile-help-sheet` مع `role="dialog"` و`aria-modal` و`aria-expanded`/`aria-controls`)، `AdminPinModal.tsx` (`canClose: !loading`)، `BookingModal.tsx`، `MyBookingsView.tsx` (نوافذ قائمة التحقق، التقييم، والبلاغ)، `AgencyPortal.tsx` (القائمة الجانبية، إضافة سيارة من الكتالوج، ومحضر التسليم/الإرجاع)، و`AdminConsole.tsx` (معاينة الوصل وإضافة موديل للكتالوج).
- **تنبيهات الأخطاء والتباين والحركة المخفضة**: توحيد `role="alert"` على رسائل الأخطاء بالبوابات، ضبط وزن الشعار `Plus Jakarta Sans` إلى `font-bold` المطابق لـ `index.html`، رفع تباين `--karya-text-muted` إلى `#56687A` (`5.30:1` على `--karya-bg` و`5.74:1` على الأسطح البيضاء)، وتوسيع قاعدة `@media (prefers-reduced-motion: reduce)` (`transitionDuration: 0s`).

### 11.5 مصادقة السياسات والاختبارات الأساسية
- `npm run lint` (`tsc --noEmit`): **ناجح (صفر أخطاء)**.
- `npm test` (`vitest run`): **22/22 اختباراً ناجحاً** (`karyaPolicyAndSecurity.test.ts` — سياسة 10%/90%، سقف الضمانة 0–3000 درهم، أقدمية الرخصة سنتان+، حجب PII، ومسار الاسترجاع).
- `npm run build` (`vite build`): **ناجح**.
- **الاعتماد النهائي**: **APPROVED** — جميع المراحل `01–06` مكتملة ومتحقق منها عملياً وجاهزة للإنتاج.

---

> **حالة الوثيقة**: `✅ APPROVED` — تم استكمال التحقق النهائي واعتماد المراحل 01–06 بالكامل بتاريخ `2026-12-01`.

</div>