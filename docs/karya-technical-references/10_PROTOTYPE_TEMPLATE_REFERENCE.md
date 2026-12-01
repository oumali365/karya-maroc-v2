
<div dir="rtl">

# 🏛️ Karya — مرجع نظام التصميم وهيكلة الصفحة الرئيسية

> **الوثيقة الرسمية المعتمدة** لتوحيد الهوية البصرية، نظام التصميم، سجل المكونات، وهيكل صفحة الهبوط عبر بوابات العميل والوكالة والإدارة.

<table>
<tr><td><b>المشروع</b></td><td>Karya</td><td><b>الحالة</b></td><td><code>✅ APPROVED WITH NOTES</code></td></tr>
<tr><td><b>الإصدار</b></td><td><code>2.1</code></td><td><b>آخر تحقق</b></td><td><code>2026-12-01</code> (تدقيق ما بعد الصيانة)</td></tr>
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

> [!NOTE]
> **تحديث توثيقي**: تم توحيد تعليقات `@reference` في `src/index.css` و`CustomerPortal.tsx` و`CarOfferCard.tsx` و`FaqSection.tsx` و`README.md` لتشير إلى `docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md` (تبقى فقط إشارة نصية قديمة إلى `Motion` في `README.md` سطر 38).

---

## 2. الأنماط التفاعلية المسموحة

| النمط | الوصف التقني | الحالة |
|:---|:---|:---:|
| **Glassmorphic Navbar** | `sticky top-0 z-30` + `bg-[var(--karya-surface)]/95 backdrop-blur-md` | ✅ `App.tsx` (هيدر سطح المكتب + روابط الأقسام + ورقة المساعدة) |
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
| `--karya-text-muted` | `#56687A` | نصوص ثانوية وتسميات (تم رفعه في م6 لتحقيق تباين `5.14:1`–`5.74:1` WCAG AA) |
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
- **`--font-mono`**: `'IBM Plex Mono'` بأوزان `400;500;600;700` + `tabular-nums` (رموز KRY-*، الأسعار، الهواتف، PIN)
- **خط الشعار**: `Plus Jakarta Sans` — حجم `22px`، `tracking-[-0.025em]`، `dir="ltr"`، مضبوط بوزن `font-bold` (700) في `App.tsx` و`CustomerPortal.tsx` و`Footer.tsx` بما يطابق `index.html` (`500;600;700`)
  > [!NOTE]
  > تم تحميل الوزن `700` لـ `IBM Plex Mono` في `index.html` وتوحيد 31 عنصراً رقمياً كانت تستخدم `font-extrabold` إلى `font-bold` لمنع ظاهرة faux-bold (التفصيل في §9.4).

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

| البند | الحالة | التفصيل الموثق من الكود |
|:---|:---:|:---|
| `lang="ar" dir="rtl"` | ✅ | `index.html` + الحاويات الرئيسية في `src/` |
| `min-h-[44px]` للأزرار الأساسية | ✅ | أزرار الإجراء الرئيسية `44px–50px` (أزرار ثانوية `38–42px`) |
| `aria-expanded` / `role="region"` للأكورديون | ✅ | `FaqSection.tsx` + أزرار فتح القوائم/الوصولات |
| `role="dialog"` + `aria-modal` + `aria-labelledby` | ✅ | مطبق في جميع النوافذ والأدراج الـ 11 عبر 6 ملفات |
| `Escape` + Focus Trap + استعادة التركيز | ✅ | عبر الخطاف الموحّد `src/lib/useModalAccessibility.ts` في النوافذ الـ 11 |
| حماية الإغلاق أثناء العمليات الجارية | 🟡 | `Escape` محروس بـ `canClose` في كل النوافذ العاملة؛ زر `X` في `AdminPinModal` وزر «إلغاء» في `handoverModal` بلا `disabled` |
| `role="alert"` للأخطاء العاجلة | 🟡 | مطبق في أخطاء النماذج والنوافذ؛ شريط `errorMsg` العام في `AdminConsole` (سطر 763) بلا `role="alert"`، و`actionErr` يُعرض خارج جسم `handoverModal` |

> [!NOTE]
> التحقق التفصيلي لكل نافذة على حدة موثق في جدول [§9.3](#93--تغطية-الوصولية-a11y-في-النوافذ-الفعلية) ونتائج المرحلة السادسة [§11.4](#114-الوصولية-accessibility--wcag-21-aa-والتحسينات-المنفذة).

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
| `FaqSection` | `src/components/FaqSection.tsx` | `CustomerPortal` + `AgencyPortal` | أكورديون موحد يدعم `id?` اختيارياً |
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
| 1 | Header والتنقل | ✅ | `App.tsx` |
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
| الهوية البصرية | ✅ | موثقة ومطابقة (`Plus Jakarta Sans = font-bold`، `IBM Plex Mono = 400..700`، `--karya-text-muted = #56687A`) |
| Header | ✅ | مكتمل (روابط القفز لسطح المكتب `lg:` + ورقة المساعدة `#mobile-help-sheet` + الشريط السفلي) |
| Hero + البحث | ✅ | مكتمل |
| City + `#fleet-offers` | ✅ | متصل بـ `get_nearby_cars` |
| `#how-it-works` | ✅ | مُنجز في المرحلة 3 |
| `#trust-safety` | ✅ | مُنجز في المرحلة 3 |
| `#partner-agencies` | ✅ | مُنجز في المرحلة 4 |
| `#faq` | ✅ | مُنجز في المرحلة 4 |
| Footer | ✅ | مُنجز في المرحلة 5 |
| Stats/Testimonials | ❌ | مستبعد قصداً |
| Scroll Reveal | 🔮 | يتطلب `IntersectionObserver` خفيف |
| A11y النوافذ | 🟡 | وُحّدت النوافذ الـ 11 في المرحلة 6 عبر `useModalAccessibility.ts`؛ تبقى 3 ملاحظات صيانة طفيفة موثقة في §9.3 |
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

### 9.2 📚 توحيد `@reference` وREADME (الحالة الفعلية)

| الملف | السطر | الحالة الحالية | المرجع المثبت |
|:---|:---:|:---:|:---|
| `src/index.css` | 2 | ✅ | `docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md` |
| `CustomerPortal.tsx` | 2 | ✅ | `docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md` |
| `CarOfferCard.tsx` | 2 | ✅ | `docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md` |
| `FaqSection.tsx` | 2 | ✅ | `docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md` |
| `README.md` | 18–32 | 🟡 | جدول المراجع محدث بالكامل؛ تبقى إشارة قديمة لكلمة `Motion` في سطر 38 |
| `docs/general-tech-references/README.md` | 3–6 | ✅ | `design_test.html` + رابط `docs/karya-technical-references/00_INDEX.md` |

> [!NOTE]
> **لا تغيير منطقي** — توثيق ومطابقة مسارات المراجع فقط.

### 9.3 ♿ تغطية الوصولية (A11y) في النوافذ الفعلية

> [!NOTE]
> **الخطاف الموحّد (`src/lib/useModalAccessibility.ts`)**: يدعم عند فتح النافذة التقاط `document.activeElement` في `previousFocusRef` لاستعادة التركيز عند الإغلاق (أسطر 51–52 و116–121)، ونقل التركيز المبدئي إلى `initialFocusRef` أو أول عنصر قابل للتركيز أو الحاوية (`tabindex="-1"`) (أسطر 54–75)، وحصر التنقل `Tab` / `Shift+Tab` (أسطر 86–110)، وإغلاق `Escape` المشروط بـ `canCloseRef.current` (أسطر 78–84).

| الملف والنافذة | `role="dialog"` | `aria-modal` | `aria-labelledby` | `Escape` | حماية الإغلاق أثناء العمليات | Focus Trap | استعادة التركيز | `role="alert"` للأخطاء العاجلة |
|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `App.tsx` — لوحة المساعدة (`#mobile-help-sheet`، س 507–582) | ✅ | ✅ (`true`) | ✅ (`mobile-help-sheet-title`) | ✅ (س 89–94) | — (عرضية بلا عمليات) | ✅ (`helpSheetPanelRef`) | ✅ | — (لا توجد أخطاء) |
| `AdminPinModal.tsx` — دخول الإدارة (س 94–278) | ✅ | ✅ (`true`) | ✅ (`admin-pin-modal-title`) | ✅ (س 27–33) | 🟡 (`canClose: !loading` يحرس `Escape` س 32؛ زر `X` س 120 بلا `disabled={loading}`) | ✅ (`dialogPanelRef`) | ✅ | ✅ (س 167، 242) |
| `BookingModal.tsx` — نافذة الحجز (س 791–1554) | ✅ | ✅ (`true`) | ✅ (`booking-modal-title`) | ✅ (س 783–789) | ✅ (`canClose: !submitting` س 788 + `if (submitting) return` س 766 + `disabled={submitting}` س 822) | ✅ (`dialogPanelRef`) | ✅ | ✅ (س 1247، 1388) |
| `MyBookingsView.tsx` — قائمة التحقق (`checklistTarget`، س 1302–1536) | ✅ | ✅ (`true`) | ✅ (`pickup-checklist-title`) | ✅ (س 833–838) | — (حفظ محلي متزامن) | ✅ (`checklistPanelRef`) | ✅ | — (حفظ `role="status"` س 1489) |
| `MyBookingsView.tsx` — تقييم الوكالة (`reviewTarget`، س 1539–1642) | ✅ | ✅ (`true`) | ✅ (`review-modal-title`) | ✅ (س 840–848) | ✅ (`canClose: !reviewSubmitting` س 847 + الخلفية س 1546 + `disabled` س 1566) | ✅ (`reviewPanelRef`) | ✅ | ✅ (`reviewError` س 1627) |
| `MyBookingsView.tsx` — الإبلاغ عن مخالفة (`complaintTarget`، س 1645–1748) | ✅ | ✅ (`true`) | ✅ (`complaint-modal-title`) | ✅ (س 850–858) | ✅ (`canClose: !complaintSubmitting` س 857 + الخلفية س 1652 + `disabled` س 1673) | ✅ (`complaintPanelRef`) | ✅ | ✅ (`complaintError` س 1733) |
| `AgencyPortal.tsx` — الدرج الجانبي (`#agency-nav-drawer`، س 624–656) | ✅ | ✅ (`true`) | ✅ (`agency-menu-title`) | ✅ (س 382–387) | — (درج تنقل فقط) | ✅ (`mobileMenuAsideRef`) | ✅ | — (لا توجد أخطاء) |
| `AgencyPortal.tsx` — إضافة سيارة من الكتالوج (`showAddModal`، س 1892–2391) | ✅ | ✅ (`true`) | ✅ (`add-catalog-car-title`) | ✅ (س 1515–1523) | ✅ (`canClose: !saving` س 1522 + الخلفية س 1899 + `disabled` س 1931، 2365، 2380) | ✅ (`addModalFormRef`) | ✅ | ✅ (`errMsg` س 2318) |
| `AgencyPortal.tsx` — محضر التسليم/الإرجاع (`handoverModal`، س 3033–3148) | ✅ | ✅ (`true`) | ✅ (`handover-modal-title`) | ✅ (س 2606–2616) | 🟡 (`Escape` والخلفية وزر `X` محروسة بـ `busyId`؛ زر «إلغاء» س 3126 بلا `disabled`) | ✅ (`handoverFormRef`) | ✅ | 🟡 (`actionErr` بـ `role="alert"` س 2665 خارج جسم النافذة) |
| `AdminConsole.tsx` — معاينة الوصل (`receiptPreview`، س 1992–2084) | ✅ | ✅ (`true`) | ✅ (`receipt-preview-title`) | ✅ (س 202–207) | — (معاينة؛ التأكيد يغلق النافذة أولاً) | ✅ (`receiptDialogRef`) | ✅ | — (لا توجد أخطاء داخلية) |
| `AdminConsole.tsx` — إضافة موديل للكتالوج (`showAddModal`، س 2410–2607) | ✅ | ✅ (`true`) | ✅ (`admin-catalog-modal-title`) | ✅ (س 2249–2260) | ✅ (`canClose: !saving` س 2259 + الخلفية س 2162 + `disabled` س 2436، 2590) | ✅ (`catalogModalRef`) | ✅ | ✅ (`errorMsg` س 2576) |

**تحقق `role="alert"` خارج النوافذ + الملاحظات المتبقية**:

- **التغطية المنفذة**:
  - `MyBookingsView.tsx`: `lookupError` (س 922) و`refundError` (س 1285) تحمل `role="alert"`، وإشعارات النجاح (س 930، 940، 950، 1489) تحمل `role="status"`.
  - `AgencyPortal.tsx`: أخطاء المصادقة (س 1020)، الأسطول (س 1571)، الحجوزات (س 2665)، وحفظ الملف/تغيير PIN/الحذف (س 3399، 3483، 3541) تحمل `role="alert"`.
  - `AdminConsole.tsx`: أخطاء إعادة تعيين الرمز (س 1595) وإدارة الكتالوج (س 2295، 2576) تحمل `role="alert"`.
- **فجوات طفيفة مرصودة (صيانة لاحقة — لا تعطل الاستخدام)**:
  1. تعطيل زر `X` في `AdminPinModal.tsx` (س 120) وزر «إلغاء» في `handoverModal` بـ `AgencyPortal.tsx` (س 3126) أثناء التحميل/الإرسال.
  2. عرض `actionErr` داخل نافذة `handoverModal` بدلاً من الاكتفاء بشريط الصفحة الخارجي (س 2665).
  3. إضافة `role="alert"` إلى بانر الخطأ العام في `AdminConsole.tsx` (س 763).

### 9.4 🔤 أوزان الخطوط + `prefers-reduced-motion` + حزمة `motion` (منجزة ✅)

| البند | النتيجة المثبتة بعد الصيانة | الحالة |
|:---|:---|:---:|
| **شعار `Plus Jakarta Sans`** | مضبوط على `font-bold` (700) في `App.tsx` (283–286) و`CustomerPortal.tsx` (386–390) و`Footer.tsx` (56–60) بما يطابق `index.html` | ✅ |
| **أوزان `IBM Plex Mono`** | أُضيف الوزن `;700` في `index.html` (س 15)، ووُحِّدت 31 حالة `font-mono*` + `font-extrabold` إلى `font-bold` عبر 8 مكونات لمنع faux-bold | ✅ |
| **الحركة المخفضة (`JS scroll`)** | تم ربط `BookingModal.tsx` (س 375) و`MyBookingsView.tsx` (س 604) بفحص `prefers-reduced-motion: reduce` إضافةً لقواعد `src/index.css` | ✅ |
| **حزمة `motion`** | ثُبت خلو `src/` و`api/` والاختبارات وإعدادات البناء منها تماماً، وأُزيلت عبر `bun remove motion` من `package.json` و`bun.lock` | ✅ |

### 9.5 📋 جدول أولويات الصيانة

| # | الملاحظة | الأولوية | المرحلة/النوع | الحالة | تمنع الاعتماد؟ |
|:-:|:---|:---:|:---|:---:|:---:|
| 1 | روابط السياسات في Footer | إلزامي | م5 | ✅ (اقتصار على المسارات الفعلية) | ❌ |
| 2 | توحيد `@reference` | تحسين | صيانة توثيقية | ✅ (ما عدا ذكر `Motion` في `README.md:38`) | ❌ |
| 3 | A11y النوافذ (وُحّدت في م6؛ 3 تحسينات طفيفة في §9.3) | تحسين | م6 + صيانة | 🟡 مفتوحة (غير مانعة) | ❌ |
| 4أ | أوزان الخطوط (`Plus Jakarta Sans` + `IBM Plex Mono` 700 + `reduced-motion`) | تحسين | صيانة طباعة وحركة | ✅ منجزة | ❌ |
| 4ب | إزالة حزمة `motion` غير المستخدمة | تنظيف | صيانة اعتماديات | ✅ منجزة (`bun remove motion`) | ❌ |
| 5 | تحذير حجم حزمة البناء (`vite build > 500 kB`) | تحسين أداء | بناء الإنتاج | 📝 موثّق في §11.5 (تقسيم اختياري لاحقاً) | ❌ |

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
- **خطاف موحد للنوافذ (`src/lib/useModalAccessibility.ts`)**: يدعم إغلاق `Escape` (محروساً عبر `canCloseRef` أثناء العمليات الجارية)، والتركيز المبدئي، وحصر `Tab` / `Shift+Tab` داخل النافذة، واستعادة التركيز لعنصر التشغيل عند الإغلاق.
- **تغطية شاملة للنوافذ (11 نافذة عبر 6 ملفات — مفصّلة في §9.3)**: تطبيقه في `App.tsx` (`mobile-help-sheet` مع `role="dialog"` و`aria-modal` و`aria-expanded`/`aria-controls`)، `AdminPinModal.tsx` (`canClose: !loading`)، `BookingModal.tsx` (`canClose: !submitting`)، `MyBookingsView.tsx` (نوافذ قائمة التحقق، التقييم، والبلاغ)، `AgencyPortal.tsx` (الدرج الجانبي، إضافة سيارة من الكتالوج، ومحضر التسليم/الإرجاع)، و`AdminConsole.tsx` (معاينة الوصل وإضافة موديل للكتالوج)، مع بقاء ملاحظتَي تعطيل زر `X` في `AdminPinModal` وزر «إلغاء» في `handoverModal` أثناء التحميل.
- **تنبيهات الأخطاء والتباين والحركة المخفضة**: تطبيق `role="alert"` على أخطاء النماذج والنوافذ عبر البوابات (باستثناء شريط `errorMsg` العام في `AdminConsole.tsx` سطر 763 وعرض `actionErr` خارج جسم `handoverModal` في `AgencyPortal.tsx`)، وضبط وزن الشعار `Plus Jakarta Sans` إلى `font-bold` المطابق لـ `index.html`، ورفع تباين `--karya-text-muted` إلى `#56687A` (`5.30:1` على `--karya-bg` و`5.74:1` على الأسطح البيضاء)، وتوسيع قاعدة `@media (prefers-reduced-motion: reduce)` (`transitionDuration: 0s`).

### 11.5 مصادقة السياسات والاختبارات الأساسية وتوثيق تحذير البناء
- `npm run lint` (`tsc --noEmit`): **ناجح (`exit 0` — صفر أخطاء)**.
- `npm test` (`vitest run`): **22/22 اختباراً ناجحاً** (`src/lib/__tests__/karyaPolicyAndSecurity.test.ts` — سياسة 10%/90%، سقف الضمانة 0–3000 درهم، أقدمية الرخصة سنتان+، حجب PII، ومسار الاسترجاع).
- `npm run build` (`vite build`): **ناجح (`exit 0`، `810ms`، 1735 وحدة)**.
- **توثيق تحذير البناء غير المعطِّل (Vite / Rolldown Chunk Size Warning)**:
  - **نص التحذير**: `(!) Some chunks are larger than 500 kB after minification` عند إخراج حزمة العميل `dist/assets/index-CxMILRMA.js` بحجم **`1,203.87 kB`** (`gzip: 292.17 kB`) مقابل ملف الأنماط `dist/assets/index-BTzxkTEX.css` (`90.58 kB` / `gzip: 14.59 kB`).
  - **السبب الهندسي**: حزمة الإنتاج تُبنى حالياً كملف JS رئيسي واحد للتطبيق (`App.tsx` + البوابات الأربع: `CustomerPortal`, `MyBookingsView`, `AgencyPortal`, `AdminConsole` + عميل Supabase) دون تفعيل `React.lazy` أو `build.rolldownOptions.output.codeSplitting` / `manualChunks` في `vite.config.ts`.
  - **الأثر والمعالجة المقترحة**: التحذير **غير معطِّل** (الحجم المضغوط `292.17 kB gzip`، ولا يؤثر على صحة البناء أو النشر). يُوصى مستقبلاً في صيانة أداء اختيارية بفصل البوابات الثقيلة (`AgencyPortal` و`AdminConsole`) عبر `React.lazy` أو إعداد `codeSplitting` في `vite.config.ts`.

### 11.6 تدقيق الجودة النهائي بعد الصيانة (Post-Maintenance Final QA Audit — 2026-12-01)
- **نطاق الصيانة المنفّذ**: توثيق جداول الوصولية في §9.3 و§11.4، تحميل وزن `IBM Plex Mono 700` وتوحيد 31 عنصراً رقمياً على `font-bold`، ربط `BookingModal` و`MyBookingsView` بفحص `prefers-reduced-motion`، وإزالة حزمة `motion` غير المستخدمة عبر `bun remove motion` (`package.json` + `bun.lock`).
- **التحقق البرمجي والشبكي المباشر**:
  - `npm run lint` (`tsc --noEmit`): ✅ `exit 0`.
  - `npm test` (`vitest run`): ✅ `22/22` ناجح.
  - `npm run build` (`vite build`): ✅ `exit 0` (مع تحذير حجم الحزمة `> 500 kB` الموثّق في §11.5).
  - استجابة مسارات الخادم المحلي (`http://127.0.0.1:3000`): `/` (`200`)، `/my-bookings` (`200`)، `/track` (`200`)، `/agency` (`200`)، `/admin-portal` (`200`).
  - **توضيح Playwright**: جدول §11.2 أعلاه يعود لفحص المرحلة السادسة قبل الصيانة، ولم يُعَد تشغيل Playwright على المقاسات السبعة بعد الصيانة لعدم توفر حزمة `playwright` أو متصفح Chromium في بيئة التنفيذ الحالية.
- **الاعتماد النهائي**: **APPROVED WITH NOTES** — التطبيق سليم برمجياً ووظيفياً وسياساته ثابتة وجاهز بعد الصيانة، مع تسجيل الملاحظات غير المانعة: (1) تحذير حجم الحزمة `> 500 kB`، (2) الملاحظات الثلاث الطفيفة للوصولية في §9.3، (3) إشارة `Motion` المتبقية في `README.md` سطر 38، و(4) تعذّر إعادة اختبار Playwright الحي في هذه البيئة.

---

> **حالة الوثيقة**: `✅ APPROVED WITH NOTES` — تم استكمال المراحل 01–06 وصيانة ما بعد المرحلة السادسة وتوثيق تحذير البناء بتاريخ `2026-12-01`.

</div>