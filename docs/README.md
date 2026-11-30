# مركز توثيق منصة Karya

يضم مجلد `docs/` جميع الوثائق الهندسية والتشغيلية المعتمدة لمنصة **Karya** لكراء السيارات بالمغرب.

---

## فهرس الوثائق

| الملف | الغرض |
|---|---|
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | البنية الهندسية الشاملة للنظام (الواجهة، الخادم، الـ API، التزامن اللحظي، وهيكلة الملفات). |
| [`VERSION_COMPARISON_AND_READINESS.md`](./VERSION_COMPARISON_AND_READINESS.md) | مقارنة النسخة القديمة والحالية، نقاط القوة، ونِسب التطور والجاهزية والأخطاء. |
| [`DATABASE_AND_MIGRATIONS.md`](./DATABASE_AND_MIGRATIONS.md) | مرجع قاعدة البيانات، الترحيلات التسلسلية (`0001`–`0006` + `seed.sql`)، الدوال، الـ RLS، ودورة حياة الحجز. |
| [`API_REFERENCE.md`](./API_REFERENCE.md) | مرجع نقاط البرمجة الـ 14 (`/api/*`)، المصادقة، الحماية، وقائمة إجراءات الوكالة والإدارة. |
| [`SECURITY_AND_INVARIANTS.md`](./SECURITY_AND_INVARIANTS.md) | الثوابت الحاكمة، آليات منع الحجز المزدوج، عزل الأسرار، الخصوصية، ونهج `Fail-Closed`. |
| [`FINANCIAL_HARDENING_PROPOSAL.md`](./FINANCIAL_HARDENING_PROPOSAL.md) | خطة التحصين المالي والمحاسبي المكيّفة مع بنية Karya (رقم الحساب المرن، منع تكرار المرجع، التسوية وحسم النزاعات). |
| [`DEPLOYMENT_AND_OPERATIONS.md`](./DEPLOYMENT_AND_OPERATIONS.md) | دليل الإعداد على Supabase الجديد، النشر على Vercel / Node 22، المهام الدورية، وبوابة القبول قبل الإطلاق. |
| [`AGENCY_OUTREACH_PLAN.md`](./AGENCY_OUTREACH_PLAN.md) | خطة استقطاب الوكالات الشريكة وقوالب التواصل المتوافقة مع سياسة المنصة. |

---

## التشغيل السريع للمطورين

```bash
npm install
npm run lint    # فحص TypeScript (tsc --noEmit)
npm test        # تشغيل 21 اختباراً في Vitest
npm run build   # بناء حزمة الإنتاج (dist/)
npm run dev     # تشغيل الخادم التطويري على المنفذ 3000
```
