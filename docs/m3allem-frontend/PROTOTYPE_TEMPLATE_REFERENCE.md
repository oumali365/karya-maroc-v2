# مرجع لقالب تجريبي (Prototype Template Reference) — تصميم واجهات «معلّم»

> 📌 **تنبيه وإيضاح منهجي:**
> هذا المجلد يضم **نموذجاً مرجعياً لقوالب وتصاميم واجهات لمشروع تجريبي مستقل («معلّم»)**، ويُعد **مرجعاً تصميمياً وهندسياً للواجهات والتفاعلات (UI/UX Design Reference)** فقط، **وليس هو فكرة أو مجال منصة Karya** (المتخصصة حصراً في كراء السيارات وإدارة الأساطيل بالمغرب).

---

## 📍 مسار الأرشيف والملفات المرجعية

| المسار | الوصف والدور |
|---|---|
| `docs/m3allem-frontend/PROTOTYPE_TEMPLATE_REFERENCE.md` | هذه الوثيقة المرجعية المحدثة لتحديد نطاق الاستفادة وقواعد الفصل البصري |
| `docs/m3allem-frontend/prototype-template-reference.html` | الكود المصدري الكامل للقالب التجريبي المستقل (HTML5 + Tailwind CSS + Vanilla JS) |

---

## 💡 نطاق الاستفادة التقنية لمنصة Karya

يمكن لفريق تطوير منصة **Karya** استلهام واعتماد بعض الحلول التقنية المتميزة من هذا القالب لتحسين تجربة المستخدم وأداء الواجهات الأمامية، وتشمل:

1. **محرك حركات الظهور عند التمرير (Vanilla Scroll Reveal):**
   - استخدام `IntersectionObserver` الأصلي والخفيف بدون مكتبات خارجية ثقيلة، لإظهار البطاقات بسلاسة فور دخولها إطار رؤية المستخدم.
2. **شريط التنقل الزجاجي الشفاف (Glassmorphic Navbar):**
   - نمط `backdrop-blur-md` مع حدود رقيقة جداً وخلفية شبه شفافة مع الحفاظ على الأداء السريع على شاشات الجوال.
3. **أكورديون الأسئلة الشائعة فائق الخفة (Zero-Dependency Accordion):**
   - تحريك سلس لارتفاع المحتوى (`max-height transition`) وتدوير أيقونة الفتح والإغلاق دون الحاجة لمكتبات واجهة معقدة.
4. **تفاعلات التحويم الدقيقة (Micro-interactions & Card Lift):**
   - صياغة تأثيرات الرفع والظلال الناعمة (`card-hover: translateY(-6px)`) التي تمنح البطاقات عمقاً وحيوية أثناء التصفح.
5. **مصفوفة شارات الثقة (Trust Badges Row):**
   - التوزيع الأفقي المتجاوب لشارات الأمان والضمانة المالية والمتابعة.

---

## 🎨 شرط الحفاظ الصارم على اللوحة اللونية والهوية البصرية لكل مشروع

عند نقل أو اقتباس أي مكوّن تقني أو تفاعلي من هذا النموذج إلى منصة Karya، **يجب الالتزام التام بالفصل الحاسم بين الهويتين واللوحتين اللونيتين**:

```text
┌──────────────────────────────────────────────┐    ┌──────────────────────────────────────────────┐
│        هوية منصة Karya (كراء السيارات)       │    │       هوية مشروع معلّم (خدمات الصيانة)       │
├──────────────────────────────────────────────┤    ├──────────────────────────────────────────────┤
│ • اللون الأساسي: الكحلي الأطلسي (#173B57)    │    │ • اللون الأساسي: التيل الزمردي (#0F766E)     │
│ • اللون الثانوي: الأزرق النيلي (#256A9A)     │    │ • اللون الثانوي: التيل الفاتح (#14B8A6)      │
│ • النصوص والأحبار: Slate عميق (#243746)      │    │ • النصوص والأحبار: زيتي داكن (#102A2A)       │
│ • خلفيات الشاشات: الرمادي البارد (#F4F6F9)   │    │ • خلفيات الشاشات: نعناعي باهت (#F7FAF9)     │
│ • التمييز: الذهبي الرملي / البرتقالي         │    │ • التمييز: الذهبي الكهرماني (#F2A900)       │
│ • الخطوط المعتمدة: Cairo + IBM Plex Mono    │    │ • الخطوط المعتمدة: Tajawal                   │
└──────────────────────────────────────────────┘    └──────────────────────────────────────────────┘
```

> ⚠️ **قاعدة غير قابلة للتفاوض:**
> تُمنع تماماً محاكاة درجات الأخضر/التيل الخاصة بمشروع «معلم» داخل Karya؛ ويجب أن تصب أي عناصر مقتبسة حصراً في اللوحة الرسمية لـ **Karya** (الأزرق الأطلسي والنيلي مع الرمادي النظيف والخط العربي Cairo).

---

## 🧩 تفصيل مكونات القالب المرجعي

1. **الهيدر وشريط التنقل (Header & Navigation):**
   - شريط مثبت ذو حواف زجاجية، قائمة منسدلة للجوال، روابط تنقل سريعة.
2. **قسم البطل (Hero Section):**
   - تدرج لوني عميق مع عناصر إضاءة شعاعية (`radial-gradient`) وعنصر عائم (`animate-float-slow`).
3. **شبكة تصنيفات الخدمات (Categories Grid):**
   - شبكة متجاوبة من 1 إلى 3 أعمدة لعرض التخصصات مع أيقونات متدرجة وتأثيرات رفع تفاعلية.
4. **شريط توضيح التغطية (Coverage Strip):**
   - تنويه عن آلية التفعيل الحصري للمدن من لوحة التحكم قبل إتاحتها للعملاء.
5. **قسم خطوات الاستخدام (4-Step Workflow):**
   - مسار بصري مرقم بالدوائر والأيقونات لتسهيل قراءة الخطوات.
6. **كتلة الثقة والأمان (Trust & Safety):**
   - إبراز معايير الأمان المالي والضمان والمراجعة الإدارية.
7. **قسم الأسئلة الشائعة (Interactive FAQ):**
   - فتح وإغلاق فردي للأسئلة مع سلاسة الحركة.
8. **التذييل الكامل (Comprehensive Footer):**
   - روابط المنصة، قنوات التواصل، وشارة الهوية الوطنية.

---

## 🔍 كيفية معاينة القالب المرجعي

* **ملف مستقل:** يمكن سحب ملف `docs/m3allem-frontend/prototype-template-reference.html` وإفلاته في أي متصفح ويب للمعاينة المباشرة الفورية بدون أي إعدادات خادم.


نظرة سريعة على الهوية البصرية للنمودج التجريبي


تعتمد منصة معلم (M3allem) لغة بصرية مغربية حديثة تجمع بين الموثوقية الهندسية (التركواز الداكن #0f766e والحبر #102a2a) ودفء الحرفة اليدوية (العنبري الذهبي #f59e0b)، داخل واجهة عربية أصلية من اليمين إلى اليسار (dir="rtl" lang="ar") بخط Tajawal.
الركيزة
القيمة المعتمدة
الهدف البصري
الثقة والأمان
التركواز (#0f766e) + الحبر (#102a2a)
إبراز الضمان المالي والمصداقية المهنية
الحرفة والجودة
الذهبي العنبري (#f59e0b / #fbbf24)
لفت الانتباه لأزرار الفعل (CTA) والتقييمات
البساطة والوضوح
خلفية نعناعية هادئة (#f7faf9) + بطاقات بيضاء
مساحات تنفس واسعة وقراءة مريحة دون تشتيت
الأصالة العربية (RTL)
خط Tajawal + تدفق RTL كامل
تجربة طبيعية للمستخدم المغربي بالدارجة والفصحى
flowchart LR
    Tokens["🎨 الرموز التصميمية\ndesign-tokens.json"] --> Tailwind["⚙️ إعدادات Tailwind\ntailwind.config.js"]
    Tokens --> CSS["✨ الأنماط الأساسية\nsrc/index.css"]
    Tailwind --> Components["🧩 المكونات المشتركة\nsrc/components/"]
    CSS --> Components
    Components --> Pages["📱 صفحات التطبيق\nsrc/pages/"]

1. لوحة الألوان (Color Palette)
أ. الألوان الأساسية والدلالية
العينة
الفئة
المتغير / الرمز
القيمة (Hex)
الاستخدام الفعلي في الواجهة
🟦
تركواز فاتح
primary-50
#f0fdfa
خلفيات التمييز اللطيفة وحالات التحديد (selected)
🟦
تركواز ناعم
primary-100
#ccfbf1
حدود البطاقات وشارة التوثيق (badge-verified)
🟦
تركواز نشط
primary-500
#14b8a6
حلقة التركيز (focus:ring-primary-500) والتدرج النصي
🟦
تركواز تفاعلي
primary-600
#0d9488
حالة التحويم (hover) وبداية .gradient-text
🟩
تركواز العلامة
primary-700 / --m3-teal
#0f766e
الهوية الرئيسية، الترويسة، والأزرار الثانوية
🟩
تركواز داكن
primary-800 / 900
#115e59 / #134e4a
خلفيات الهيرو والتدرجات العميقة
🟨
ذهبي مشرق
accent-400
#fbbf24
نجوم التقييم (Rating) والشارات المضيئة
🟧
عنبري أساسي (CTA)
accent-500 / --m3-gold
#f59e0b
أزرار الدعوة للإجراء الرئيسية (.btn-primary)
🟧
عنبري داكن
accent-600
#d97706
حالة التحويم للأزرار الرئيسية (hover:bg-accent-600)
⬛
الحبر الأساسي
--m3-ink / neutral-text
#102a2a
النصوص والعناوين الرئيسية
⬜
خلفية التطبيق
--m3-bg / neutral-bg
#f7faf9
خلفية <body> الأساسية بمسحة نعناعية خفيفة
⬜
سطح البطاقات
neutral-surface
#ffffff
خلفية البطاقات والحقول
🩶
الحدود والنص الثانوي
neutral-border / neutral-muted
#e2e8f0 / #64748b
فواصل البطاقات والنصوص التوضيحية
ب. ألوان الحالات الدلالية (semantic)
العينة
الرمز
Hex
الدلالة
🟢
semantic-success
#10b981
إتمام الحجز، نجاح الدفع، تحرير الضمان
🟡
semantic-warning
#f59e0b
قيد الانتظار، مهلة 48 ساعة، تنبيهات الدفع
🔴
semantic-danger
#f43f5e
النزاعات، الإلغاء، أخطاء التحقق
🔵
semantic-info
#3b82f6
الحجز قيد التنفيذ (in_progress) والمعلومات
🔍 عرض المقياس الكامل لتدرجات الألوان من tailwind.config.js (اضغط للتوسيع)
primary: {
  50: '#f0fdfa', 100: '#ccfbf1', 200: '#99f6e4', 300: '#5eead4', 400: '#2dd4bf',
  500: '#14b8a6', 600: '#0d9488', 700: '#0f766e', 800: '#115e59', 900: '#134e4a'
}
accent: {
  50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d', 400: '#fbbf24',
  500: '#f59e0b', 600: '#d97706', 700: '#b45309', 800: '#92400e', 900: '#78350f'
}

2. الطباعة والخطوط (Typography)
الخط المعتمد: Tajawal (الأوزان 300, 400, 500, 700, 800, 900) عبر Google Fonts مع خط احتياطي system-ui, -apple-system, sans-serif.
الفئة في Tailwind: font-arabic (مُفعّلة تلقائياً على <body> مع antialiased).
المستوى
الفئة المقترحة
الحجم
الوزن
ارتفاع السطر
الاستخدام
عنوان الهيرو (H1)
text-4xl md:text-6xl font-extrabold
36px–56px
800
1.1
العنوان الترحيبي الرئيسي (مع letter-spacing: -0.035em)
عنوان القسم (H2)
text-3xl md:text-4xl font-bold
28px–40px
700–800
1.2
عناوين أقسام الصفحة الرئيسية ولوحات التحكم
عنوان البطاقة (H3)
text-lg md:text-xl font-bold
18px–22px
700
1.3
أسماء الخدمات، بطاقات العروض، والنوافذ
النص الأساسي (Body)
text-base font-normal
16px
400–500
1.6
الوصف، تفاصيل الطلب، والتعليمات
البيانات والشارات
text-xs / text-sm font-bold
12px–14px
500–700
1.4–1.5
شارات الحالة، التواريخ، الأسعار بالدرهم (درهم)

3. المسافات، الزوايا، والظلال (Tokens)
الفئة
القيمة / الفئة المعتمدة
الاستخدام
الحاوية القصوى
max-w-7xl (1280px) + حاشية 16px
جميع الصفحات عبر Layout
تباعد الأقسام
py-16 إلى py-20 md:py-28
إيقاع بصري مريح بين أقسام Home.jsx
زوايا البطاقات
rounded-card (16px) وrounded-[24px] / --m3-radius: 26px
بطاقات الخدمات، العروض، ولوحات التحكم
زوايا الأزرار والحقول
rounded-button (12px / rounded-xl)
جميع الأزرار وحقول الإدخال
حلقة التركيز (focus)
shadow-focus (0 0 0 3px rgb(20 184 166 / 0.25))
قابلية الوصول (Accessibility) في الحقول
الارتفاع عند التحويم
.card-hover (translateY(-6px))
البطاقات التفاعلية (ServiceCard, OfferCard)
🧩 عرض الفئات الجاهزة في src/index.css (اضغط للاستخدام المباشر)
الفئة CSS
التأثير المطبّق
.btn-primary
زر عنبري (bg-accent-500 hover:bg-accent-600) نص أبيض، rounded-button، ظل متوسط
.btn-secondary
زر أبيض بحدود خفيفة ونص تركوازي (text-primary-700)
.card
بطاقة بيضاء (rounded-card) بحدود neutral-border وحاشية p-6
.badge-verified
شارة موثّق بخلفية bg-primary-100 ونص text-primary-700 دائرية
.gradient-text
تدرج نصي من التركواز #0d9488 إلى الذهبي #f59e0b
.hero-pattern
توهّج شعاعي خفيف في خلفية الهيرو بالتركواز والعنبري
.card-hover
ارتفاع سلس للأعلى بمقدار 6px عند التحويم مع ظل تركوازي ناعم
.reveal-section
حركة ظهور تدريجية للأقسام مع دعم تلقائي لـ prefers-reduced-motion

4. بنية المكونات والصفحات (Component Architecture)
خريطة المكونات (src/components/)
flowchart TB
    Layout["Layout.jsx (Outlet + RTL Wrapper)"]
    Layout --> Navbar["Navbar.jsx (شريط التنقل المتجاوب)"]
    Layout --> Pages["الصفحات (Lazy Loaded عبر React.lazy)"]
    Layout --> Footer["Footer.jsx (التذييل الداكن)"]

    Pages --> Home["Home.jsx"]
    Pages --> WizardPage["RequestWizard.jsx"]
    Pages --> Track["TrackOrder.jsx"]
    Pages --> Provider["ProviderDashboard.jsx (5 تبويبات)"]
    Pages --> Admin["AdminDashboard.jsx (9 تبويبات)"]

    Home --> ServiceCard["ServiceCard.jsx (5 خدمات بصور محلية)"]
    WizardPage --> Wizard["Wizard.jsx (معالج 4 خطوات)"]
    Track --> StatusBadge["StatusBadge.jsx (13 حالة ملونة)"]
    Track --> OfferCard["OfferCard.jsx (مقارنة العروض)"]
    Track --> Countdown["CountdownTimer.jsx (مهلة 48 ساعة)"]
    Provider & Admin --> EmptyState["EmptyState.jsx"]
    Navbar --> AdminLogin["AdminLoginModal.jsx"]
    Admin --> AdminModals["AdminSecurityPanel · ForcePasswordChangeModal · ErrorBoundary"]
دليل شارات الحالة (StatusBadge.jsx)
الحالة البرمجية (status)
النص العربي الظاهر
النمط اللوني
pending / accepted / pending_payment / awaiting_confirmation
جاري البحث / بانتظار الدفع أو التأكيد
bg-accent-100 text-accent-700
offered / paid / confirmed
عروض متاحة / مدفوع / مؤكد
bg-primary-100 text-primary-700
in_progress
قيد التنفيذ
bg-semantic-info/20 text-semantic-info
completed
مكتملة
bg-semantic-success/20 text-semantic-success
disputed / cancelled
محل نزاع / ملغاة
bg-semantic-danger/20 text-semantic-danger
refunded / expired
تم الاسترداد / منتهية الصلاحية
bg-neutral-border text-neutral-text

5. الأصول البصرية والصور المحلية (public/images/)
تعتمد البطاقات والأقسام الرئيسية على صور محلية مُحسّنة مع بديل تدرّجي تلقائي (Gradient Fallback) عند فشل التحميل:
الخدمة / القسم
المسار المحلي
التدرج الاحتياطي
قسم الهيرو
/images/hero/hero-maintenance.jpg
تدرج تركوازي داكن (#0c2525 → #0f766e)
معرض الحرفيين
/images/craftsmen/artisan-workshop.jpg
إطار بزاوية 32px مع شارة شفافة
السباكة (plumbing)
/images/services/plumbing.jpg
from-blue-500 to-blue-700
الكهرباء (electricity)
/images/services/electricity.jpg
from-amber-400 to-amber-600
التبريد والتكييف (hvac)
/images/services/hvac.jpg
from-cyan-500 to-teal-600
النجارة (carpentry)
/images/services/carpentry.jpg
from-amber-600 to-orange-700
الصباغة (painting)
/images/services/painting.jpg
from-pink-500 to-rose-600

6. قواعد RTL والتجاوب والحركة
الالتزام بـ RTL:
العنصر الجذري مضبوط على direction: rtl وlang="ar".
استخدم الخصائص المنطقية (ms-*, me-*, ps-*, pe-*, start-*, end-*) بدلاً من left/right الثابتة.
حافظ على قراءة المبالغ بصيغة واضحة: 150 درهم.
نقاط التوقف المتجاوبة (Breakpoints):
الهاتف (< 768px): عمود واحد، حاشية مدمجة، قوائم قابلة للطي في Navbar.
الجهاز اللوحي (md: 768px): شبكات من عمودين وتباعد متوسط.
سطح المكتب (lg: 1024px+): شبكات 3 إلى 5 أعمدة (بطاقات الخدمات الخمس)، وحاوية 1280px.
إمكانية الوصول وتقليل الحركة:
تعطيل تلقائي للحركات (float, reveal-section, card-hover) عند تفعيل المستخدم لخيار prefers-reduced-motion: reduce.
منع استخدام نوافذ المتصفح المزعجة (window.alert, window.confirm, window.open) واستبدالها بنوافذ ومكونات React داخلية (Modal).

7. قائمة التحقق السريعة قبل إضافة أي واجهة جديدة
استخدام ألوان primary وaccent وneutral وsemantic من tailwind.config.js دون ألوان عشوائية.
الاعتماد على خط Tajawal والتدرج النصي الهرمي (H1 → H3 → Body).
إعادة استخدام المكونات الموجودة (StatusBadge, ServiceCard, OfferCard, EmptyState) والفئات (.btn-primary, .card, .card-hover).
التحقق من عرض RTL السليم على شاشات الهاتف وسطح المكتب.
احترام prefers-reduced-motion وحالات التركيز (focus:ring-primary-500).

