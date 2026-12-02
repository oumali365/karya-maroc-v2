# منصة Karya (كراء السيارات بالمغرب)
> **Karya Car Rental & Fleet Management SaaS** — منصة مغربية ذكية للوساطة في كراء السيارات مع تحديد الموقع بالـ GPS، وتأكيد الحجز بالعربون، والدفع البنكي الآمن.

---

## 📌 نظرة عامة (Overview)

منصة **Karya** مبنية وفق معمارية برمجية حديثة ونظيفة، تفصل بين واجهات العرض للعميل، الوكالة، والإدارة، وتعتمد الحقيقة المركزية في قاعدة البيانات (PostgreSQL عبر Supabase)، ومحرك حالات ذري غير قابل للاختراق لمنع الحجز المزدوج وضمان حماية المعاملات المالية.

---

## 📚 دليل التوثيق المرجعي الشامل (`docs/`)

تحتوي المنصة على توثيق هندسي متكامل ومحدث يغطي كافة جوانب النظام:

| الوثيقة | المسار | الوصف والدور |
|---|---|---|
| **فهرس المراجع التقنية** | [`docs/karya-technical-references/00_INDEX.md`](./docs/karya-technical-references/00_INDEX.md) | نقطة الدخول الموحدة والتعريف بجميع وثائق النظام ونطاق مسؤولية كل وثيقة. |
| **القواعد الهندسية الأساسية** | [`docs/karya-technical-references/01_ENGINEERING_GOLDEN_RULES.md`](./docs/karya-technical-references/01_ENGINEERING_GOLDEN_RULES.md) | القواعد الإلزامية الحاكمة لجودة الكود، السيادة لقاعدة البيانات، وثوابت العمل. |
| **المرجع التقني الهندسي** | [`docs/karya-technical-references/02_TECHNICAL_REFERENCE.md`](./docs/karya-technical-references/02_TECHNICAL_REFERENCE.md) | معايير الإنتاج، المعمارية متعددة الطبقات، آلة الحالات، التوصيات الهندسية المعتمدة، وخارطة الطريق. |
| **البنية الهندسية وخارطة النظام** | [`docs/karya-technical-references/03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md`](./docs/karya-technical-references/03_SYSTEM_ARCHITECTURE_AND_ROADMAP.md) | التدفق المعماري الشامل، هيكلة الملفات، دورة حياة الحجز (14 حالة)، متغيرات البيئة، وأوامر التشغيل. |
| **مرجع واجهات البرمجة** | [`docs/karya-technical-references/04_API_REFERENCE.md`](./docs/karya-technical-references/04_API_REFERENCE.md) | تفصيل الـ 14 نقطة API، المصادقة الخادمية، والـ 15 إجراءً إدارياً في `/api/admin/action`. |
| **قاعدة البيانات والترحيلات** | [`docs/karya-technical-references/05_DATABASE_AND_MIGRATIONS.md`](./docs/karya-technical-references/05_DATABASE_AND_MIGRATIONS.md) | تسلسل الترحيلات الثمانية (`0001`–`0008`)، الجداول الـ 15، الدوال، والقيد الذري لمنع الحجز المزدوج. |
| **الأمن وثوابت النظام** | [`docs/karya-technical-references/06_SECURITY_AND_INVARIANTS.md`](./docs/karya-technical-references/06_SECURITY_AND_INVARIANTS.md) | ثوابت العمل (10%/90%، سقف 3000 درهم، سنتان رخصة)، RLS، وحماية المعطيات الشخصية PII. |
| **السياسة المالية المعتمدة** | [`docs/karya-technical-references/07_FINANCIAL_POLICY.md`](./docs/karya-technical-references/07_FINANCIAL_POLICY.md) | القواعد المحاسبية، رقم الحساب المرن، ونظام الإنذارات ومعالجة العمولات والنزاعات. |
| **مراحل البناء والجاهزية** | [`docs/karya-technical-references/08_BUILD_PHASES_AND_READINESS.md`](./docs/karya-technical-references/08_BUILD_PHASES_AND_READINESS.md) | لوحة حالة المراحل (P0–P5)، معايير القبول للإنتاج التشغيلي، والجاهزية الحالية. |
| **مرجع نظام التصميم والقالب التجريبي** | [`docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md`](./docs/karya-technical-references/10_PROTOTYPE_TEMPLATE_REFERENCE.md) | مرجع نظام التصميم الموحّد، سجل المكونات، معمارية صفحة الهبوط، وتفاعلات الواجهة. |
| **مرجع البحث وتصفية العروض** | [`docs/karya-technical-references/11_SEARCH_REFERENCE.md`](./docs/karya-technical-references/11_SEARCH_REFERENCE.md) | آليات البحث المكاني، تصفية المدن والتواريخ، وتجميع عروض السيارات حسب الوكالة. |
| **خارطة التنفيذ المستقبلية (`WhatsApp OTP`)** | [`docs/karya-technical-references/13_FUTURE_IMPLEMENTATION_ROADMAP.md`](./docs/karya-technical-references/13_FUTURE_IMPLEMENTATION_ROADMAP.md) | مسودة تصور هندسي مستقبلي غير منفذ لنظام التحقق من الوكالات واستعادة PIN عبر WhatsApp OTP. |
| **خطة استقطاب الوكالات** | [`docs/AGENCY_OUTREACH_PLAN.md`](./docs/AGENCY_OUTREACH_PLAN.md) | استراتيجية التوسع الميداني، إقناع الوكالات، ونماذج العقود والتواصل. |
| **أصول النماذج الأولية للواجهات** | [`docs/general-tech-references/README.md`](./docs/general-tech-references/README.md) | دليل القالب التخطيطي التجريبي المستقل (`design_test.html`) وربطه بالمراجع المعتمدة. |
| **دليل بيئة Supabase** | [`supabase/README.md`](./supabase/README.md) | التوثيق الداخلي لمجلد الترحيلات والاختبارات الآلية SQL. |

---

## 🛠️ حزمة التقنيات (Tech Stack)

* **الواجهة الأمامية:** React 19، Vite 8، TypeScript 7، Tailwind CSS v4، Lucide Icons.
* **طبقة الخادم وServerless:** Express (محلياً وفي Node.js)، وظائف Vercel Serverless (`/api/**/*.ts`)، تشفير HMAC-SHA256 لجلسات الكوكيز `HttpOnly`.
* **قاعدة البيانات والتخزين:** PostgreSQL (Supabase)، إضافات `pgcrypto` و`btree_gist`، أمان على مستوى الصفوف (RLS)، وسلات تخزين خاصة مشفرة.
* **الجودة والاختبارات:** Vitest (29 اختباراً: 22 أمان وسياسات أعمال + 7 هوية بصرية وثبات المحتوى)، فحص الأنواع الصارم (`tsc --noEmit`).

---

## 🚀 أوامر التشغيل والبناء (Commands)

```bash
# تثبيت الاعتماديات
npm install

# تشغيل خادم التطوير الموحد (Express + Vite)
npm run dev

# فحص الأنواع الصارم
npm run lint

# تشغيل حزمة الاختبارات الآلية (29/29 اختبار)
npm test

# بناء حزمة الإنتاج للواجهة الأمامية
npm run build

# تشغيل بيئة الإنتاج على منفذ 3000
npm start
```

---

## 🔒 الثوابت التشغيلية غير القابلة للتجاوز

1. **تقسيم الدفع:** 10% عربون تأكيد عبر المنصة، و90% تسوية مباشرة للوكالة عند الاستلام وتوقيع العقد.
2. **سقف الضمانة المالية:** الفئات المعتمدة حصراً هي `0 / 1000 / 2000 / 3000` درهم، بحد أقصى `3000 DH`، مع منع شيك الضمان.
3. **أهلية السائق:** أقدمية رخصة السياقة لا تقل عن **سنتين (24 شهراً)**، ومدة الكراء بين **3 و90 يوماً**.
4. **منع الحجز المزدوج:** قفل ذري للصفوف `FOR UPDATE OF c` وقيد استبعاد زماني `EXCLUDE USING gist` على `[delivery_at, return_at)`.
5. **النهج الآمن عند التعذر (`Fail-Closed`):** في الإنتاج لا تُعرض أي عروض وهمية أو حسابات تجريبية عند انقطاع الاتصال بقاعدة البيانات.
