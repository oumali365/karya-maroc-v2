import React from 'react';
import {
  Search,
  FileCheck2,
  ShieldCheck,
  KeyRound,
  ArrowUpLeft,
  Info,
} from 'lucide-react';
import { formatLicenseYearsLabelAr } from '../lib/bookingPolicy';

interface HowItWorksSectionProps {
  minLicenseYears: number;
  maxDepositAmount: number;
  allowZeroDeposit: boolean;
  onScrollToOffers: () => void;
}

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  minLicenseYears,
  maxDepositAmount,
  allowZeroDeposit,
  onScrollToOffers,
}) => {
  const minLicenseLabel = formatLicenseYearsLabelAr(minLicenseYears);
  const depositRangeLabel = allowZeroDeposit
    ? `0 إلى ${maxDepositAmount} درهم`
    : `حتى ${maxDepositAmount} درهم`;

  const steps = [
    {
      number: '01',
      title: 'البحث واختيار السيارة',
      description: `حدّد المدينة وتاريخ الاستلام ومدة الكراء (3 أيام على الأقل)، وقارن العروض بشفافية في السعر اليومي ومؤشر التنافسية وقيمة الضمانة المالية (${depositRangeLabel}).`,
      detail: 'عرض حسب الوكالات أو كل السيارات · بدون شيك ضمان',
      icon: Search,
    },
    {
      number: '02',
      title: 'إرسال طلب الحجز وتأكيده بأداء\u00A010%',
      description: `أدخل بيانات السائق وعنوان الاستلام (رخصة سياقة منذ ${minLicenseLabel} على الأقل)، واختر الحساب البنكي لتحويل 10% فقط من الإجمالي مع إرفاق الوصل (JPG أو PNG أو PDF).`,
      detail: 'الـ 10% جزء من مبلغ الكراء وليست رسماً إضافياً',
      icon: FileCheck2,
    },
    {
      number: '03',
      title: 'مراجعة الإدارة وتأكيد الوكالة',
      description:
        'تراجع إدارة Karya وصل الأداء وتتحقق منه تشغيلياً، ثم تؤكد الوكالة توفر السيارة وجاهزيتها للاستلام، مع حجب بيانات اتصالك الشخصية عن الوكالة قبل التحقق من الدفع.',
      detail: 'متابعة مباشرة برمز الحجز والهاتف من صفحة «حجوزاتي»',
      icon: ShieldCheck,
    },
    {
      number: '04',
      title: 'معاينة السيارة واستلامها وأداء المبلغ المتبقي',
      description:
        'عاين السيارة عند الموعد ووثّق حالتها، وقدّم البطاقة الوطنية ورخصة السياقة الأصلية لتوقيع عقد الكراء الرسمي مع الوكالة، وأدِّ الـ 90% المتبقية والضمانة المعلنة عند الاستلام.',
      detail: 'توثيق الفحص عند الاستلام وتقييم الوكالة بعد الإرجاع',
      icon: KeyRound,
    },
  ];

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 scroll-mt-16"
      dir="rtl"
    >
      <div className="space-y-2 mb-6 sm:mb-8">
        <p className="text-xs sm:text-[13px] font-extrabold text-[var(--karya-action)]">
          مسار الحجز المعتمد في Karya
        </p>
        <h2
          id="how-it-works-heading"
          className="text-xl sm:text-2xl lg:text-[28px] font-extrabold text-[var(--karya-primary)] leading-tight [text-wrap:balance]"
        >
          كيف تتم رحلة الحجز في أربع مراحل واضحة؟
        </h2>
        <p className="text-xs sm:text-sm lg:text-[15px] text-[var(--karya-text-muted)] max-w-2xl leading-relaxed">
          من اختيار السيارة المناسبة في مدينتك إلى استلامها بعقد رسمي لدى الوكالة — بتكلفة واضحة من البداية.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {steps.map((step) => {
          const IconComponent = step.icon;
          return (
            <article
              key={step.number}
              className="bg-[var(--karya-surface)] rounded-2xl border border-[var(--karya-border)] p-5 flex flex-col justify-between gap-4 shadow-[0_2px_12px_-6px_rgba(23,59,87,0.06)] hover:border-[var(--karya-action)]/40 karya-section-transition transition-colors duration-150"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tabular text-xs font-extrabold text-[var(--karya-action)] bg-[var(--karya-action-soft)] border border-[var(--karya-action)]/15 rounded-lg px-2.5 py-1">
                    {step.number}
                  </span>
                  <span
                    className="w-10 h-10 rounded-xl bg-[var(--karya-primary-soft)] text-[var(--karya-primary)] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <IconComponent className="w-5 h-5" />
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-base font-extrabold text-[var(--karya-primary)] leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-[13px] sm:text-sm text-[var(--karya-text)]/90 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--karya-border)]/75 text-xs font-semibold text-[var(--karya-text-muted)] leading-relaxed">
                {step.detail}
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-[var(--karya-border)] bg-[var(--karya-surface)] px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-[13px] text-[var(--karya-text)] leading-relaxed">
          <Info
            className="w-4 h-4 text-[var(--karya-action)] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <span>
            في حال اعتذرت الوكالة عن توفير السيارة أو تعذّر التسليم في الموعد، يمكنك طلب استرجاع مبلغ الـ 10% كاملاً عبر صفحة «حجوزاتي» ليُراجع ويُصرف وفق الإجراءات المعتمدة.
          </span>
        </div>

        <button
          type="button"
          onClick={onScrollToOffers}
          className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-4 py-2.5 min-h-[42px] text-xs font-extrabold whitespace-nowrap karya-section-transition transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] focus-visible:ring-offset-2"
        >
          <span>تصفح العروض المتاحة</span>
          <ArrowUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
