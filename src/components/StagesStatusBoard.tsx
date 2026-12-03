import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CircleDashed,
  Lightbulb,
  ShieldCheck,
  Database,
  Server,
  Layers,
  Sparkles,
  HelpCircle,
  FileCheck2,
  ChevronRight,
  Filter,
} from 'lucide-react';

export interface StageItem {
  id: 'P0' | 'P1' | 'P2' | 'P3' | 'P4' | 'P5';
  title: string;
  progressPct: number;
  status: 'closed' | 'completed' | 'active' | 'future';
  statusLabelAr: string;
  statusColorCls: string;
  techSummary: string;
  deliverables: string[];
}

const STAGES_DATA: StageItem[] = [
  {
    id: 'P0',
    title: 'التحصين الأمني، RLS، وتسريبات الجلسات',
    progressPct: 100,
    status: 'closed',
    statusLabelAr: 'مغلقة تماماً (100%)',
    statusColorCls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    techSummary:
      'تفعيل أمان الصفوف RLS على 15 جدولاً، حجب بيانات PII الحساسة عن غير المصرح لهم، إلغاء الصلاحيات العامة عن دوال RPCs الحساسة، وتأمين جلسات الإدارة والوكالات بتشفير HMAC-SHA256 وكوكيز HttpOnly.',
    deliverables: [
      'سياسات RLS الـ 29 على الجداول الـ 15',
      'حجب أرقام الهواتف وPIN وبيانات الحسابات البنكية عن anon',
      'تشفير جلسات الإدارة (8 ساعات) والوكالات (7 أيام)',
      'سحب الصلاحيات العامة وحصرها في service_role (الترحيل 0008)',
    ],
  },
  {
    id: 'P1',
    title: 'محرك الحالات، قاعدة البيانات، والتزامن',
    progressPct: 100,
    status: 'completed',
    statusLabelAr: 'مكتملة (100%)',
    statusColorCls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    techSummary:
      'سلسلة الترحيلات الكاملة 0001–0009 مع seed.sql، محرك الحالات الذري transition_booking_status لـ 14 حالة حجز، قفل ذري FOR UPDATE of c، قيد استبعاد زماني EXCLUDE USING gist لمنع الحجز المزدوج، وفرض ارتباط أسطول الوكالات بالكتالوج المركزي.',
    deliverables: [
      'الترحيلات التسع 0001 → 0009 متبوعة بـ seed.sql',
      'قيد GiST لمنع الحجز المزدوج على نطاق التواريخ',
      'آلة حالات موحدة (14 حالة) مع سجل تدقيق booking_status_history',
      'فرض catalog_id إلزامي مع ON DELETE RESTRICT وحماية الحذف (الترحيل 0009)',
    ],
  },
  {
    id: 'P2',
    title: 'طبقة الخادم الموحدة وAPI Vercel',
    progressPct: 100,
    status: 'completed',
    statusLabelAr: 'مكتملة (100%)',
    statusColorCls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    techSummary:
      '14 نقطة API عبر معالجات مشتركة في src/server/ متوافقة مع Express محلياً ودوال Vercel Serverless سحابياً، مع حماية CSRF، تقييد المعدل Rate Limiting، ومهمة مجدولة لتنظيف الحجوزات المعلقة واستكمال المعادة تلقائياً بعد 48 ساعة.',
    deliverables: [
      '14 نقطة API موزعة بين الإدارة والوكالة والعميل والصحة والـ Cron',
      'خادم Express موحد على منفذ 3000 متوافق مع Vercel Functions',
      'فحص CSRF وتقييد المحاولات لحماية تسجيل الدخول بالـ PIN',
      'مهمة Cron خادمة (/api/cron/expire-bookings) بمعالجة أخطاء مستقلة وسجلات مهيكلة',
    ],
  },
  {
    id: 'P3',
    title: 'واجهات المتصفح، التزامن اللحظي، والاختبارات',
    progressPct: 100,
    status: 'completed',
    statusLabelAr: 'مكتملة (100%)',
    statusColorCls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    techSummary:
      '18 مكوّناً متجاوباً وفق نظام التصميم المعتمد (Cairo + IBM Plex Mono + أزرق أطلسي)، مزامنة لحظية Realtime مع استطلاع احتياطي (25 ثانية)، و66 اختباراً ناجحاً بنسبة 100% عبر 6 أجنحة اختبار برمجية.',
    deliverables: [
      '18 مكوّناً متجاوباً تغطي بوابات العميل والوكالة والإدارة',
      'مزامنة Realtime على أحداث karya:booking-events دون تسريب PII',
      '66 اختباراً ناجحاً (22 سياسات وأمان + 11 كتالوج + 11 إدارة + 8 كرون + 7 واجهات مالية + 7 تراجع بصري)',
      'إمكانية وصول متكاملة للنوافذ المنبثقة A11y مع حصر التركيز وإغلاق Escape',
    ],
  },
  {
    id: 'P4',
    title: 'الإنتاج والربط الحي (Live E2E & Env)',
    progressPct: 50,
    status: 'active',
    statusLabelAr: 'قيد التفعيل (50%)',
    statusColorCls: 'text-amber-800 bg-amber-50 border-amber-200',
    techSummary:
      'بانتظار تهيئة المتغيرات البيئية الـ 9 على الاستضافة السحابية وتطبيق الترحيلات 0001–0009 على قاعدة بيانات Supabase الإنتاجية الحية، وتفعيل حساب بنكي حقيقي واحد على الأقل لدعم مسار الدفع الآمن.',
    deliverables: [
      'ضبط 9 متغيرات بيئة (VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PIN, CRON_SECRET...)',
      'تطبيق الترحيلات 0001 إلى 0009 على Supabase الإنتاجي',
      'تأكيد تشغيل Vercel Cron تلقائياً كل 10 دقائق',
      'تفعيل حساب بنكي للمنصة عبر لوحة الإدارة لاستقبال التحويلات (Fail-Closed)',
    ],
  },
  {
    id: 'P5',
    title: 'العقود الرقمية، OCR، وتتبع الأسطول',
    progressPct: 0,
    status: 'future',
    statusLabelAr: 'مستقبلية اختيارية (0%)',
    statusColorCls: 'text-blue-800 bg-blue-50 border-blue-200',
    techSummary:
      'توصيات هندسية معتمدة مدرجة في خارطة الطريق المستقبلية (توليد العقود الإلكترونية، التحقق من الوصولات عبر OCR، وتكامل أجهزة GPS للأسطول). لا تأثير لها على الجاهزية الحالية للإنتاج.',
    deliverables: [
      'عقود كراء إلكترونية رقمية مطابقة لمعايير وزارة النقل',
      'التحقق الذكي من وصولات التحويل البنكي بـ OCR وPerceptual Hash',
      'ربط أجهزة تتبع الأسطول بنظام GPS وتحديد السياج الجغرافي',
      'التحقق المتقدم للوكالات عبر WhatsApp Cloud API وOTP',
    ],
  },
];

const ACCEPTANCE_CRITERIA = [
  {
    id: 1,
    title: 'تطبيق الترحيلات التسع (0001 → 0009 + seed.sql)',
    description: 'تنفيذ الترحيلات 0001–0009 بالترتيب الإلزامي لضمان أمان RLS وقيد GiST ونزاهة الكتالوج.',
    done: true,
    tag: 'مكتمل برمجياً',
  },
  {
    id: 2,
    title: 'تهيئة متغيرات البيئة الـ 9',
    description: 'ضبط مفاتيح Supabase، أسرار الجلسات، PIN الإدارة، ومفتاح CRON_SECRET على خادم الاستضافة.',
    done: false,
    tag: 'قيد الضبط السحابي',
  },
  {
    id: 3,
    title: 'اجتياز الفحوصات الصارمة (Lint + 66 Tests)',
    description: 'خلو الكود من أخطاء TypeScript (npm run lint) ونجاح حزمة الاختبارات الـ 66 (npm test) بنسبة 100%.',
    done: true,
    tag: 'ناجح بنسبة 100%',
  },
  {
    id: 4,
    title: 'تفعيل حساب بنكي حقيقي واحد على الأقل',
    description: 'ضمان وجود حساب بنكي نشط في لوحة الإدارة لاستقبال 10% عربون وفق مبدأ الرفض الآمن Fail-Closed.',
    done: true,
    tag: 'مدعوم في اللوحة',
  },
];

const QUICK_REFERENCE = [
  { q: 'كم مرحلة إجمالاً في المشروع؟', a: '6 مراحل (من P0 إلى P5)' },
  { q: 'كم مرحلة مكتملة بنسبة 100%؟', a: '4 مراحل (P0 · P1 · P2 · P3)' },
  { q: 'كم مرحلة قيد التفعيل حالياً؟', a: 'مرحلة واحدة (P4 بنسبة إنجاز 50%)' },
  { q: 'كم مرحلة مستقبلية اختيارية؟', a: 'مرحلة واحدة (P5 بنسبة 0% — لا تعيق الجاهزية)' },
  { q: 'ما هي نسبة الجاهزية التشغيلية العامة؟', a: '~75% (اكتمال 4 مراحل تامة + نصف P4)' },
  { q: 'ما هو العائق الفعلي أمام إغلاق P4 بالكامل؟', a: 'ضبط متغيرات البيئة الـ 9 وتطبيق الترحيلات على Supabase الإنتاجي' },
  { q: 'كم عدد ترحيلات قاعدة البيانات المعتمدة؟', a: '9 ترحيلات كاملة (0001 → 0009) متبوعة بـ seed.sql' },
  { q: 'كم عدد الاختبارات الآلية الناجحة؟', a: '66 اختباراً عبر 6 أجنحة اختبار برمجية (vitest run)' },
  { q: 'كم عدد الجداول المحمية بسياسات RLS؟', a: '15 جدولاً بنسبة تغطية 100%' },
  { q: 'هل تعيق المرحلة P5 إطلاق المنصة للإنتاج؟', a: 'لا، إنها تحسينات مستقبلية اختيارية بالكامل' },
];

export const StagesStatusBoard: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'completed' | 'active' | 'future'>('all');
  const [expandedStageId, setExpandedStageId] = useState<string | null>(null);

  const completedCount = STAGES_DATA.filter(
    (s) => s.status === 'closed' || s.status === 'completed',
  ).length;
  const activeCount = STAGES_DATA.filter((s) => s.status === 'active').length;
  const futureCount = STAGES_DATA.filter((s) => s.status === 'future').length;

  const filteredStages = STAGES_DATA.filter((stage) => {
    if (activeFilter === 'completed') return stage.status === 'closed' || stage.status === 'completed';
    if (activeFilter === 'active') return stage.status === 'active';
    if (activeFilter === 'future') return stage.status === 'future';
    return true;
  });

  return (
    <div className="space-y-6" dir="rtl">
      {/* Title & Quick Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[var(--karya-text-muted)] mb-0.5">
            مؤشرات المشروع / الجاهزية التشغيلية
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--karya-primary)] flex items-center gap-2">
            <Layers className="w-6 h-6 text-[var(--karya-action)]" aria-hidden="true" />
            <span>لوحة حالة المراحل والجاهزية (P0–P5)</span>
          </h2>
          <p className="text-xs sm:text-sm text-[var(--karya-text-muted)] mt-1">
            متابعة حالة مراحل البناء الست استناداً إلى الكود المصدري الفعلي، الترحيلات التسع (0001–0009)، والاختبارات الآلية الـ 66.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto text-xs text-[var(--karya-text-muted)] font-mono-tabular">
          <span>الإصدار المعتمد:</span>
          <span className="font-bold text-[var(--karya-primary)] bg-[var(--karya-surface-muted)] border border-[var(--karya-border)] px-2 py-1 rounded-md">
            v1.2 (محدّثة مع 0009)
          </span>
        </div>
      </div>

      {/* 💡 لوحة حالة المراحل TIP Callout */}
      <div
        role="region"
        aria-label="تنبيه حالة المراحل"
        className="rounded-xl border border-[var(--karya-action)]/30 bg-[var(--karya-action-soft)] p-4 sm:p-5 shadow-xs transition-colors"
      >
        <div className="flex items-start gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--karya-action)]/10 text-[var(--karya-accent)] shrink-0 mt-0.5">
            <Lightbulb className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--karya-action)]">
                تنبيه هندسي معتمد (TIP)
              </span>
              <span className="text-slate-400 text-xs hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-xs font-extrabold text-[var(--karya-primary)]">
                4 مراحل مكتملة 100% · مرحلة واحدة قيد التفعيل (50%) · مرحلة مستقبلية اختيارية (0%)
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--karya-text)] leading-relaxed">
              <strong>خلاصة الجاهزية:</strong> النواة الأمنية (P0)، محرك الحالات وقاعدة البيانات (P1)، طبقة الخادم الموحدة وAPI Vercel (P2)، والواجهات المتجاوبة مع 66 اختباراً ناجحاً (P3) مكتملة ومغلقة بنسبة 100%. الانتقال الكامل للإنتاج (P4) يتطلب فقط تطبيق الترحيلات التسع مع seed.sql وضبط متغيرات البيئة الـ 9 على خادم الاستضافة، في حين أن المرحلة P5 اختيارية تماماً ولا تؤخر الجاهزية التشغيلية للمنصة.
            </p>
          </div>
        </div>
      </div>

      {/* 🎯 ملخص بصري (Visual Summary) */}
      <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] p-5 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--karya-border)] pb-4">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--karya-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--karya-accent)]" aria-hidden="true" />
              <span>الملخص البصري للجاهزية التشغيلية</span>
            </h3>
            <p className="text-xs text-[var(--karya-text-muted)] mt-0.5">
              توزيع نسب الإنجاز وحالة المراحل في النظام
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[11px] text-[var(--karya-text-muted)]">نسبة الجاهزية العامة</div>
              <div className="text-xl font-bold font-mono-tabular text-[var(--karya-primary)]">~75%</div>
            </div>
            <div className="w-24 h-2.5 rounded-full bg-[var(--karya-bg)] overflow-hidden border border-[var(--karya-border)]">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[var(--karya-action)] to-emerald-600 transition-all duration-500"
                style={{ width: '75%' }}
              />
            </div>
          </div>
        </div>

        {/* 3 Metric Cards for Visual Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 text-right">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800">مكتملة 100%</span>
              <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular font-bold text-2xl text-emerald-900 mt-1">
              {completedCount} <span className="text-xs font-normal text-emerald-700">مراحل</span>
            </div>
            <div className="text-[11px] text-emerald-700 font-mono-tabular mt-1">
              P0 · P1 · P2 · P3 (مغلقة وموثقة)
            </div>
          </div>

          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 text-right">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800">قيد التفعيل (50%)</span>
              <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular font-bold text-2xl text-amber-900 mt-1">
              {activeCount} <span className="text-xs font-normal text-amber-700">مرحلة</span>
            </div>
            <div className="text-[11px] text-amber-700 font-mono-tabular mt-1">
              P4 (الربط الحي ومتغيرات البيئة)
            </div>
          </div>

          <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/70 text-right">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-800">مستقبلية (0%)</span>
              <span className="w-2 h-2 rounded-full bg-blue-500" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular font-bold text-2xl text-blue-900 mt-1">
              {futureCount} <span className="text-xs font-normal text-blue-700">مرحلة</span>
            </div>
            <div className="text-[11px] text-blue-700 font-mono-tabular mt-1">
              P5 (عقود، OCR، تتبع أسطول)
            </div>
          </div>
        </div>

        {/* Multi-Segment Visual Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs text-[var(--karya-text-muted)] font-mono-tabular">
            <span>مسار المراحل:</span>
            <span>4 من أصل 6 مراحل جاهزة للإنتاج</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5 h-3">
            <div className="rounded-md bg-emerald-600" title="P0: مكتملة 100%" />
            <div className="rounded-md bg-emerald-600" title="P1: مكتملة 100%" />
            <div className="rounded-md bg-emerald-600" title="P2: مكتملة 100%" />
            <div className="rounded-md bg-emerald-600" title="P3: مكتملة 100%" />
            <div className="rounded-md bg-amber-400 relative overflow-hidden" title="P4: قيد التفعيل 50%">
              <div className="absolute inset-y-0 right-0 w-1/2 bg-amber-500" />
            </div>
            <div className="rounded-md bg-slate-200" title="P5: مستقبلية 0%" />
          </div>
          <div className="grid grid-cols-6 text-[10px] text-center text-[var(--karya-text-muted)] font-mono-tabular">
            <span>P0 (100%)</span>
            <span>P1 (100%)</span>
            <span>P2 (100%)</span>
            <span>P3 (100%)</span>
            <span>P4 (50%)</span>
            <span>P5 (0%)</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs for Stages */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--karya-primary)]">
          <Filter className="w-3.5 h-3.5 text-[var(--karya-action)]" />
          <span>تصفية المراحل:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--karya-surface)] border border-[var(--karya-border)] rounded-xl">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`min-h-[34px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
              activeFilter === 'all'
                ? 'bg-[var(--karya-primary)] text-white shadow-xs'
                : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
            }`}
          >
            الكل ({STAGES_DATA.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('completed')}
            className={`min-h-[34px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
              activeFilter === 'completed'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-[var(--karya-text-muted)] hover:text-emerald-800'
            }`}
          >
            المكتملة ({completedCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('active')}
            className={`min-h-[34px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
              activeFilter === 'active'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-[var(--karya-text-muted)] hover:text-amber-800'
            }`}
          >
            قيد التفعيل ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('future')}
            className={`min-h-[34px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
              activeFilter === 'future'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-[var(--karya-text-muted)] hover:text-blue-800'
            }`}
          >
            المستقبلية ({futureCount})
          </button>
        </div>
      </div>

      {/* Detailed Stage Cards */}
      <div className="space-y-3">
        {filteredStages.map((stage) => {
          const isExpanded = expandedStageId === stage.id;
          return (
            <div
              key={stage.id}
              className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs transition-colors overflow-hidden"
            >
              <div
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none hover:bg-[var(--karya-surface-muted)]/50 transition-colors"
                onClick={() => setExpandedStageId(isExpanded ? null : stage.id)}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--karya-surface-muted)] border border-[var(--karya-border)] flex items-center justify-center font-mono-tabular font-extrabold text-sm text-[var(--karya-primary)] shrink-0">
                    {stage.id}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm sm:text-base font-extrabold text-[var(--karya-primary)]">
                        {stage.title}
                      </h4>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${stage.statusColorCls} font-mono-tabular`}
                      >
                        {stage.statusLabelAr}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--karya-text-muted)] mt-1 line-clamp-1 sm:line-clamp-none">
                      {stage.techSummary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-0 border-[var(--karya-border)]">
                  <div className="text-left sm:text-right font-mono-tabular">
                    <div className="text-xs text-[var(--karya-text-muted)]">الإنجاز</div>
                    <div className="text-sm font-bold text-[var(--karya-primary)]">{stage.progressPct}%</div>
                  </div>

                  <div className="w-20 h-2 rounded-full bg-[var(--karya-bg)] overflow-hidden border border-[var(--karya-border)]">
                    <div
                      className={`h-full rounded-full ${
                        stage.progressPct === 100
                          ? 'bg-emerald-600'
                          : stage.progressPct > 0
                            ? 'bg-amber-500'
                            : 'bg-slate-300'
                      }`}
                      style={{ width: `${stage.progressPct}%` }}
                    />
                  </div>

                  <button
                    type="button"
                    aria-label={`عرض تفاصيل مرحلة ${stage.id}`}
                    aria-expanded={isExpanded}
                    className="p-1 rounded-lg text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)] transition-transform duration-200"
                  >
                    <ChevronRight
                      className={`w-5 h-5 transition-transform duration-200 ${
                        isExpanded ? 'rotate-90' : 'rotate-180'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Collapsible Details */}
              {isExpanded && (
                <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[var(--karya-border)] bg-[var(--karya-surface-muted)]/30 space-y-3">
                  <div className="text-xs leading-relaxed text-[var(--karya-text)]">
                    <strong>البيان التقني المعماري:</strong> {stage.techSummary}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[var(--karya-primary)]">المخرجات والتسليمات المنجزة:</div>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[var(--karya-text-muted)]">
                      {stage.deliverables.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 bg-[var(--karya-surface)] p-2 rounded-lg border border-[var(--karya-border)]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Production Acceptance Criteria (معايير القبول للإنتاج) */}
      <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] p-5 space-y-4 shadow-xs">
        <div className="border-b border-[var(--karya-border)] pb-3">
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--karya-primary)] flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[var(--karya-action)]" aria-hidden="true" />
            <span>معايير القبول الأربعة للانتقال الكامل للإنتاج الحي</span>
          </h3>
          <p className="text-xs text-[var(--karya-text-muted)] mt-0.5">
            يشترط الانتقال الكامل للإنتاج التشغيلي استيفاء هذه الشروط الإلزامية الأربعة.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ACCEPTANCE_CRITERIA.map((criterion) => (
            <div
              key={criterion.id}
              className={`p-4 rounded-xl border ${
                criterion.done
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-amber-200 bg-amber-50/40'
              } flex items-start gap-3`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold font-mono-tabular ${
                  criterion.done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {criterion.id}
              </div>
              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-extrabold text-[var(--karya-primary)]">
                    {criterion.title}
                  </h4>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      criterion.done
                        ? 'text-emerald-800 bg-emerald-100'
                        : 'text-amber-800 bg-amber-100'
                    }`}
                  >
                    {criterion.tag}
                  </span>
                </div>
                <p className="text-xs text-[var(--karya-text-muted)] leading-relaxed">
                  {criterion.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Reference Card (بطاقة المرجع السريع) */}
      <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] p-5 space-y-4 shadow-xs">
        <div className="border-b border-[var(--karya-border)] pb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--karya-primary)] flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[var(--karya-accent)]" aria-hidden="true" />
              <span>بطاقة المرجع السريع (Quick Reference)</span>
            </h3>
            <p className="text-xs text-[var(--karya-text-muted)] mt-0.5">
              أهم 10 معلومات إحصائية وتشغيلية حول بنية وجاهزية النظام
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {QUICK_REFERENCE.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[var(--karya-surface-muted)]/70 border border-[var(--karya-border)]"
            >
              <span className="font-semibold text-[var(--karya-text)]">{item.q}</span>
              <span className="font-extrabold text-[var(--karya-primary)] text-left shrink-0 font-mono-tabular">
                {item.a}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StagesStatusBoard;
