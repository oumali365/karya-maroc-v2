import { supabase } from './supabase';
import type {
  ActorRole,
  AgencyBookingRecord,
  AuditLogEntry,
  AuditLogQueryFilters,
  BookingStatus,
  CarOffer,
  CreatedBooking,
  PlatformSettings,
  RestrictionLevel,
} from '../types/karya';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 1,
  deposit_options: [0, 1000, 2000, 3000],
  max_deposit_amount: 3000,
  allow_zero_deposit: true,
  allow_check_guarantee: false,
  cheque_policy_note:
    'لا تعتمد منصة Karya شيك الضمان كسياسة أساسية للكراء؛ وتُحدَّد الضمانة المالية المعلنة (إن وُجدت) ضمن السقف المعتمد ومباشرة عند الاستلام وفق العقد القانوني.',
  min_license_years: 2,
  quick_price_filters: [200, 250, 300],
  price_alert_threshold_pct: 25,
  price_alert_min_sample: 3,
  default_commission_rate: 0.1,
  ranking_weights: {
    trust_weight: 0.35,
    rating_weight: 0.25,
    price_weight: 0.25,
    availability_weight: 0.15,
    trusted_badge_bonus: 10,
  },
};

const SETTINGS_CACHE_KEY = 'karya_platform_settings_cache_v1';

export function getCachedPlatformSettings(): PlatformSettings {
  try {
    if (typeof window === 'undefined') return DEFAULT_PLATFORM_SETTINGS;
    const raw = window.localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return DEFAULT_PLATFORM_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PlatformSettings>;
    return mergePlatformSettings(parsed);
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

export function setCachedPlatformSettings(settings: PlatformSettings): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function mergePlatformSettings(partial?: Partial<PlatformSettings> | null): PlatformSettings {
  if (!partial) return DEFAULT_PLATFORM_SETTINGS;
  const maxDeposit =
    typeof partial.max_deposit_amount === 'number' && partial.max_deposit_amount >= 0
      ? Math.min(3000, partial.max_deposit_amount)
      : DEFAULT_PLATFORM_SETTINGS.max_deposit_amount;

  const rawOptions = Array.isArray(partial.deposit_options)
    ? partial.deposit_options
        .map(Number)
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= maxDeposit)
    : DEFAULT_PLATFORM_SETTINGS.deposit_options.filter((n) => n <= maxDeposit);

  const uniqueOptions = Array.from(new Set(rawOptions)).sort((a, b) => a - b);

  const quickFilters = Array.isArray(partial.quick_price_filters)
    ? Array.from(
        new Set(
          partial.quick_price_filters
            .map(Number)
            .filter((n) => Number.isFinite(n) && n > 0),
        ),
      ).sort((a, b) => a - b)
    : DEFAULT_PLATFORM_SETTINGS.quick_price_filters;

  return {
    ...DEFAULT_PLATFORM_SETTINGS,
    ...partial,
    deposit_options:
      uniqueOptions.length > 0 ? uniqueOptions : DEFAULT_PLATFORM_SETTINGS.deposit_options,
    max_deposit_amount: maxDeposit,
    allow_zero_deposit:
      typeof partial.allow_zero_deposit === 'boolean'
        ? partial.allow_zero_deposit
        : DEFAULT_PLATFORM_SETTINGS.allow_zero_deposit,
    allow_check_guarantee:
      typeof partial.allow_check_guarantee === 'boolean'
        ? partial.allow_check_guarantee
        : DEFAULT_PLATFORM_SETTINGS.allow_check_guarantee,
    min_license_years:
      typeof partial.min_license_years === 'number' &&
      partial.min_license_years >= 1 &&
      partial.min_license_years <= 10
        ? Math.floor(partial.min_license_years)
        : DEFAULT_PLATFORM_SETTINGS.min_license_years,
    quick_price_filters:
      quickFilters.length > 0 ? quickFilters : DEFAULT_PLATFORM_SETTINGS.quick_price_filters,
    price_alert_threshold_pct:
      typeof partial.price_alert_threshold_pct === 'number' &&
      partial.price_alert_threshold_pct >= 5
        ? partial.price_alert_threshold_pct
        : DEFAULT_PLATFORM_SETTINGS.price_alert_threshold_pct,
    price_alert_min_sample:
      typeof partial.price_alert_min_sample === 'number' && partial.price_alert_min_sample >= 2
        ? Math.floor(partial.price_alert_min_sample)
        : DEFAULT_PLATFORM_SETTINGS.price_alert_min_sample,
    ranking_weights: {
      ...DEFAULT_PLATFORM_SETTINGS.ranking_weights,
      ...(partial.ranking_weights || {}),
    },
  };
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  try {
    const { data, error } = await supabase.rpc('get_platform_settings');
    if (!error && data && typeof data === 'object') {
      const merged = mergePlatformSettings(data as Partial<PlatformSettings>);
      setCachedPlatformSettings(merged);
      return merged;
    }
  } catch {
    // Fallback to table query or cache
  }

  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (!error && data) {
      const merged = mergePlatformSettings(data as Partial<PlatformSettings>);
      setCachedPlatformSettings(merged);
      return merged;
    }
  } catch {
    // Fallback cleanly
  }

  return getCachedPlatformSettings();
}

// ============================================================================
// 1. FINANCIAL GUARANTEE ("الضمانة المالية") POLICY & TIERS
// ============================================================================

export const AGENCY_DEPOSIT_TIP_PRIMARY =
  'نصيحة Karya لرفع جاذبية عرضك وزيادة فرص الحجز:';

export const AGENCY_DEPOSIT_TIPS: readonly string[] = [
  'توفير خيار «بدون ضمانة مالية (0 درهم)» يجذب شريحة أوسع من الزبناء الباحثين عن كراء مرن.',
  'الضمانة المنخفضة أو عدم طلب ضمانة مالية يمنح سيارتك أفضلية واضحة في المقارنة أمام العروض المشابهة.',
  'القرار بيدك دائماً: اختر 0 أو 1000 أو 2000 أو 3000 درهم وعدّله متى شئت، مع بقاء عقد الكراء القانوني سارياً.',
];

export const AGENCY_DEPOSIT_TIP_SECONDARY =
  'الخيار اختياري بالكامل، مع إبراز شارة «بدون ضمانة مالية» تلقائياً عند اختيار 0 درهم.';

export interface DepositTierInfo {
  amount: number;
  titleAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  isZeroDeposit: boolean;
}

export function getDepositTierInfo(amount: number): DepositTierInfo {
  const normalized = Number(amount || 0);
  if (normalized <= 0) {
    return {
      amount: 0,
      titleAr: 'الكراء بدون ضمانة مالية',
      shortLabelAr: 'بدون ضمانة مالية (0 درهم)',
      descriptionAr:
        'السيارة متاحة للكراء دون ضمانة مالية (0 درهم) وفق الشروط المعلنة وعقد الكراء الرسمي.',
      isZeroDeposit: true,
    };
  }
  if (normalized <= 1000) {
    return {
      amount: normalized,
      titleAr: 'ضمانة مالية منخفضة',
      shortLabelAr: `ضمانة مالية: ${normalized} درهم`,
      descriptionAr: `تُودع ضمانة مالية منخفضة قدرها ${normalized} درهم مباشرة لدى الوكالة عند استلام السيارة وتُسترجع عند إرجاعها بالحالة المتفق عليها.`,
      isZeroDeposit: false,
    };
  }
  if (normalized <= 2000) {
    return {
      amount: normalized,
      titleAr: 'ضمانة مالية متوسطة',
      shortLabelAr: `ضمانة مالية: ${normalized} درهم`,
      descriptionAr: `تُودع ضمانة مالية متوسطة قدرها ${normalized} درهم مباشرة لدى الوكالة عند استلام السيارة وتُسترجع عند إرجاعها بالحالة المتفق عليها.`,
      isZeroDeposit: false,
    };
  }
  return {
    amount: normalized,
    titleAr: 'ضمانة مالية مرتفعة',
    shortLabelAr: `ضمانة مالية: ${normalized} درهم`,
    descriptionAr: `تُودع ضمانة مالية قدرها ${normalized} درهم مباشرة لدى الوكالة عند استلام السيارة وتُسترجع عند إرجاعها بالحالة المتفق عليها.`,
    isZeroDeposit: false,
  };
}

export function getAvailableDepositTiers(settings: PlatformSettings): DepositTierInfo[] {
  const options = settings.deposit_options
    .filter((amt) => amt <= settings.max_deposit_amount)
    .filter((amt) => settings.allow_zero_deposit || amt > 0);
  return options.map((amt) => getDepositTierInfo(amt));
}

export function validateDepositAmount(
  amount: number,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
): { valid: boolean; error?: string } {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || Number.isNaN(amount)) {
    return { valid: false, error: 'قيمة الضمانة المالية غير صالحة.' };
  }
  if (amount < 0) {
    return { valid: false, error: 'لا يمكن أن تكون الضمانة المالية أقل من 0 درهم.' };
  }
  if (amount > settings.max_deposit_amount) {
    return {
      valid: false,
      error: `الحد الأقصى للضمانة المالية المعتمدة في Karya هو ${settings.max_deposit_amount} درهم.`,
    };
  }
  if (amount === 0 && !settings.allow_zero_deposit) {
    return {
      valid: false,
      error: 'خيار الكراء بدون ضمانة مالية غير مفعل حالياً في إعدادات المنصة.',
    };
  }
  if (!settings.deposit_options.includes(amount)) {
    return {
      valid: false,
      error: `يرجى اختيار الضمانة المالية من الخيارات المعتمدة فقط: ${settings.deposit_options.join(' / ')} درهم.`,
    };
  }
  return { valid: true };
}

// ============================================================================
// 2. DRIVER LICENSE SENIORITY RULE (DEFAULT: 2 YEARS / 24 MONTHS)
// ============================================================================

export function parseIsoDateParts(dateStr: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

export function checkLicenseSeniority(
  issueDateStr: string,
  minYears: number = DEFAULT_PLATFORM_SETTINGS.min_license_years,
  referenceDate: Date = new Date(),
): {
  valid: boolean;
  yearsCompleted: number;
  message: string;
} | null {
  if (!issueDateStr || !issueDateStr.trim()) return null;
  const parts = parseIsoDateParts(issueDateStr);
  if (!parts) {
    return {
      valid: false,
      yearsCompleted: 0,
      message: 'تاريخ إصدار رخصة السياقة غير صالح.',
    };
  }

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();

  const issueUtc = Date.UTC(parts.y, parts.m - 1, parts.d);
  const todayUtc = Date.UTC(refYear, refMonth - 1, refDay);

  if (issueUtc > todayUtc) {
    return {
      valid: false,
      yearsCompleted: 0,
      message: 'تاريخ إصدار الرخصة لا يمكن أن يكون في المستقبل.',
    };
  }

  // Exact calendar anniversary check: (y + minYears, m, d) <= (refYear, refMonth, refDay)
  // For Feb 29 issue date in non-leap year, JS Date.UTC(y+minYears, 1, 29) rolls to Mar 1;
  // clamping Feb 29 -> Feb 28 in non-leap target ensures 2 full years completed fairly.
  const targetYear = parts.y + minYears;
  const isTargetLeap =
    (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0;
  const targetDay = parts.m === 2 && parts.d === 29 && !isTargetLeap ? 28 : parts.d;
  const requiredDateUtc = Date.UTC(targetYear, parts.m - 1, targetDay);

  let yearsCompleted = refYear - parts.y;
  if (refMonth < parts.m || (refMonth === parts.m && refDay < parts.d)) {
    yearsCompleted -= 1;
  }
  yearsCompleted = Math.max(0, yearsCompleted);

  if (todayUtc < requiredDateUtc) {
    const monthsText = minYears * 12;
    return {
      valid: false,
      yearsCompleted,
      message: `يجب أن تكون لديك رخصة سياقة منذ ${minYears === 2 ? 'سنتين' : `${minYears} سنوات`} على الأقل (${monthsText} شهراً).`,
    };
  }

  return {
    valid: true,
    yearsCompleted,
    message: `رخصة سياقة منذ ${
      yearsCompleted === 2 ? 'سنتين' : `${yearsCompleted} ${yearsCompleted >= 11 ? 'سنة' : 'سنوات'}`
    } (مستوفية للشروط).`,
  };
}

// ============================================================================
// 3. BOOKING LIFECYCLE STATE MACHINE & VALID TRANSITIONS
// ============================================================================

export const ACTIVE_BOOKING_STATUSES: ReadonlySet<BookingStatus> = new Set([
  'pending_payment',
  'payment_uploaded',
  'payment_verified',
  'confirmed',
  'ready_for_pickup',
  'car_delivered',
  'rental_in_progress',
  'returned',
]);

export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending_payment: ['payment_uploaded', 'cancelled'],
  payment_uploaded: ['payment_verified', 'confirmed', 'rejected', 'refund_requested', 'cancelled'],
  payment_verified: [
    'confirmed',
    'ready_for_pickup',
    'car_delivered',
    'rejected',
    'refund_requested',
    'disputed',
    'cancelled',
  ],
  confirmed: ['ready_for_pickup', 'car_delivered', 'rejected', 'refund_requested', 'disputed', 'cancelled'],
  ready_for_pickup: ['car_delivered', 'disputed', 'refund_requested', 'cancelled'],
  car_delivered: ['rental_in_progress', 'returned', 'completed', 'disputed'],
  rental_in_progress: ['returned', 'completed', 'disputed'],
  returned: ['completed', 'disputed'],
  completed: ['disputed'],
  refund_requested: ['refunded', 'payment_verified', 'disputed'],
  refunded: [],
  cancelled: [],
  rejected: ['refund_requested', 'refunded'],
  disputed: ['completed', 'refund_requested', 'refunded', 'cancelled'],
};

const ACTOR_ALLOWED_TARGETS: Record<ActorRole, ReadonlySet<BookingStatus>> = {
  customer: new Set(['payment_uploaded', 'refund_requested', 'cancelled']),
  agency: new Set([
    'confirmed',
    'ready_for_pickup',
    'car_delivered',
    'rental_in_progress',
    'returned',
    'completed',
    'rejected',
    'disputed',
  ]),
  admin: new Set([
    'pending_payment',
    'payment_uploaded',
    'payment_verified',
    'confirmed',
    'ready_for_pickup',
    'car_delivered',
    'rental_in_progress',
    'returned',
    'completed',
    'refund_requested',
    'refunded',
    'cancelled',
    'rejected',
    'disputed',
  ]),
  system: new Set(['cancelled', 'rental_in_progress']),
};

export function validateBookingTransition(
  fromStatus: BookingStatus,
  toStatus: BookingStatus,
  actorRole: ActorRole,
): { valid: boolean; reason?: string } {
  if (fromStatus === toStatus) {
    return { valid: false, reason: 'الحجز موجود بالفعل في هذه الحالة.' };
  }
  const allowedNext = BOOKING_TRANSITIONS[fromStatus] || [];
  if (!allowedNext.includes(toStatus)) {
    return {
      valid: false,
      reason: `لا يمكن الانتقال من حالة «${getBookingStatusLabelAr(fromStatus)}» إلى «${getBookingStatusLabelAr(toStatus)}».`,
    };
  }
  const actorAllowed = ACTOR_ALLOWED_TARGETS[actorRole];
  if (!actorAllowed || !actorAllowed.has(toStatus)) {
    return {
      valid: false,
      reason: 'ليس لديك الصلاحية لتنفيذ هذا الانتقال في حالة الحجز.',
    };
  }
  return { valid: true };
}

export function getBookingStatusLabelAr(status: BookingStatus): string {
  switch (status) {
    case 'pending_payment':
      return 'بانتظار إرفاق وصل الدفع';
    case 'payment_uploaded':
      return 'بانتظار مراجعة الدفع وتأكيد الوكالة';
    case 'payment_verified':
      return 'مؤكد الدفع';
    case 'confirmed':
      return 'مؤكد من الوكالة';
    case 'ready_for_pickup':
      return 'جاهز للاستلام';
    case 'car_delivered':
      return 'تم تسليم السيارة';
    case 'rental_in_progress':
      return 'الكراء قيد التنفيذ';
    case 'returned':
      return 'تم إرجاع السيارة';
    case 'completed':
      return 'مكتمل ومغلق';
    case 'refund_requested':
      return 'طلب استرجاع قيد المراجعة';
    case 'refunded':
      return 'تم إرجاع التسبيق';
    case 'cancelled':
      return 'ملغى';
    case 'rejected':
      return 'معتذر من الوكالة';
    case 'disputed':
      return 'قيد مراجعة نزاع';
    default:
      return status;
  }
}

export function canCustomerReviewBooking(status: BookingStatus, hasReview?: boolean): boolean {
  if (hasReview) return false;
  return status === 'returned' || status === 'completed';
}

// ============================================================================
// 4. CUSTOMER PII PROTECTION & ANTI-CIRCUMVENTION
// ============================================================================

const PII_VISIBLE_STATUSES: ReadonlySet<BookingStatus> = new Set([
  'payment_verified',
  'confirmed',
  'ready_for_pickup',
  'car_delivered',
  'rental_in_progress',
]);

export function canAgencyViewCustomerPii(
  status: BookingStatus,
  bookingAgencyId?: string | null,
  requestingAgencyId?: string | null,
): boolean {
  if (
    bookingAgencyId &&
    requestingAgencyId &&
    bookingAgencyId !== requestingAgencyId
  ) {
    return false;
  }
  return PII_VISIBLE_STATUSES.has(status);
}

export function sanitizeAgencyBookingPii(
  booking: AgencyBookingRecord,
  requestingAgencyId: string,
): AgencyBookingRecord {
  if (canAgencyViewCustomerPii(booking.status, booking.agency_id, requestingAgencyId)) {
    return booking;
  }
  return {
    ...booking,
    customer_name: 'عميل قيد المعالجة',
    customer_cin: '••••••••',
    customer_phone: 'محجوب لحماية الخصوصية',
    customer_license_number: null,
    customer_license_issue_date: null,
    pickup_location: booking.car_city || null,
    receipt_url: null,
  };
}

// ============================================================================
// 5. SMART PRICE BENCHMARKING & ALERTS
// ============================================================================

export type PriceBenchmarkTier = 'competitive' | 'fair' | 'high' | 'insufficient_data';

export interface PriceBenchmarkResult {
  tier: PriceBenchmarkTier;
  sampleCount: number;
  medianPrice: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  diffPercent: number | null;
  customerLabel: string | null;
  agencyWarning: string | null;
}

export function computePriceBenchmark(
  target: {
    id?: string;
    brand: string;
    model: string;
    city?: string;
    transmission?: string;
    daily_price: number;
  },
  pool: Array<{
    id?: string;
    brand: string;
    model: string;
    city?: string;
    transmission?: string;
    daily_price: number;
  }>,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
): PriceBenchmarkResult {
  const cleanBrand = target.brand.trim().toLowerCase();
  const cleanModel = target.model.trim().toLowerCase();
  const cleanCity = (target.city || '').trim().toLowerCase();
  const minSample = Math.max(2, settings.price_alert_min_sample || 3);
  const thresholdPct = settings.price_alert_threshold_pct || 25;

  const others = pool.filter(
    (c) => (!target.id || c.id !== target.id) && Number(c.daily_price) > 0,
  );

  // 1) Same brand + model
  let comparables = others.filter(
    (c) =>
      c.brand.trim().toLowerCase() === cleanBrand &&
      c.model.trim().toLowerCase() === cleanModel,
  );

  // 2) Fallback: same city + transmission if insufficient exact model samples
  if (comparables.length < minSample && cleanCity) {
    const cityMatches = others.filter(
      (c) =>
        (c.city || '').trim().toLowerCase() === cleanCity &&
        (!target.transmission || c.transmission === target.transmission),
    );
    if (cityMatches.length >= comparables.length) {
      comparables = cityMatches;
    }
  }

  // 3) Fallback: all offers with same transmission if still small
  if (comparables.length < minSample && target.transmission) {
    const transMatches = others.filter((c) => c.transmission === target.transmission);
    if (transMatches.length >= minSample) {
      comparables = transMatches;
    }
  }

  if (comparables.length < minSample || target.daily_price <= 0) {
    return {
      tier: 'insufficient_data',
      sampleCount: comparables.length,
      medianPrice: null,
      minPrice: null,
      maxPrice: null,
      diffPercent: null,
      customerLabel: null,
      agencyWarning: null,
    };
  }

  const prices = comparables.map((c) => Number(c.daily_price)).sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  const median =
    prices.length % 2 === 0
      ? Math.round((prices[mid - 1] + prices[mid]) / 2)
      : prices[mid];
  const minPrice = prices[0];
  const maxPrice = prices[prices.length - 1];
  const diffPercent = Math.round(((target.daily_price - median) / median) * 100);

  if (target.daily_price <= median * 0.95) {
    return {
      tier: 'competitive',
      sampleCount: prices.length,
      medianPrice: median,
      minPrice,
      maxPrice,
      diffPercent,
      customerLabel: 'سعر تنافسي',
      agencyWarning: null,
    };
  }

  if (target.daily_price > median * (1 + thresholdPct / 100)) {
    return {
      tier: 'high',
      sampleCount: prices.length,
      medianPrice: median,
      minPrice,
      maxPrice,
      diffPercent,
      customerLabel: 'مرتفع نسبياً عن المشابه',
      agencyWarning: `تنبيه ذكي: هذا السعر أعلى بنسبة ${diffPercent}% من السعر المعتاد لسيارات مشابهة (متوسط ${median} درهم/يوم بناءً على ${prices.length} عروض). يمكنك الإبقاء عليه إذا كانت سيارتك بمواصفات أعلى، لكن مراجعة السعر قد تحسّن فرص الحجز.`,
    };
  }

  return {
    tier: 'fair',
    sampleCount: prices.length,
    medianPrice: median,
    minPrice,
    maxPrice,
    diffPercent,
    customerLabel: 'سعر مناسب للسوق',
    agencyWarning: null,
  };
}

// ============================================================================
// 6. AGENCY TRUST SCORE & GRADUATED ENFORCEMENT
// ============================================================================

export interface AgencyTrustInput {
  isVerified: boolean;
  ratingAvg: number;
  ratingCount: number;
  completedBookingsCount: number;
  cancelledByAgencyCount: number;
  strikeCount: number;
  warningCount: number;
  restrictionLevel?: RestrictionLevel;
  zeroDepositCarsCount?: number;
}

export function computeAgencyTrustScore(input: AgencyTrustInput): number {
  if (input.restrictionLevel === 'suspended') return 0;

  let score = input.isVerified ? 70 : 45;

  // Completion boost (up to +15)
  const completedBonus = Math.min(15, Math.max(0, input.completedBookingsCount) * 2);
  score += completedBonus;

  // Verified customer rating impact (up to +15 / -15 when real reviews exist)
  if (input.ratingCount > 0 && input.ratingAvg > 0) {
    score += Math.round((input.ratingAvg - 3.5) * 8);
  }

  // Zero-deposit competitiveness slight trust bonus (+3)
  if ((input.zeroDepositCarsCount ?? 0) > 0) {
    score += 3;
  }

  // Reliability & compliance deductions
  score -= Math.max(0, input.cancelledByAgencyCount) * 6;
  score -= Math.max(0, input.strikeCount) * 8;
  score -= Math.max(0, input.warningCount) * 10;

  if (input.restrictionLevel === 'restricted') {
    score -= 20;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function computeCarSearchScore(
  car: CarOffer,
  avgPoolPrice: number,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
): number {
  const weights = settings.ranking_weights;
  const trust = car.agency_trust_score ?? (car.agency_verified ? 78 : 55);
  const ratingScore =
    car.agency_rating_count > 0 && car.agency_rating > 0
      ? (car.agency_rating / 5) * 100
      : 60;
  const priceScore =
    avgPoolPrice > 0 && car.daily_price > 0
      ? Math.max(0, Math.min(100, (avgPoolPrice / car.daily_price) * 75))
      : 60;
  const availabilityScore = !car.is_booked && car.status === 'available' ? 100 : 0;
  const badgeBonus = car.agency_trusted_badge ? weights.trusted_badge_bonus : 0;
  const zeroDepositBonus = car.deposit_amount === 0 ? 4 : 0;
  const boostBonus = Math.max(-20, Math.min(25, car.agency_boost_priority || 0));
  const restrictionPenalty =
    car.agency_restriction_level === 'restricted' ? -30 : 0;

  return (
    trust * weights.trust_weight +
    ratingScore * weights.rating_weight +
    priceScore * weights.price_weight +
    availabilityScore * weights.availability_weight +
    badgeBonus +
    zeroDepositBonus +
    boostBonus +
    restrictionPenalty
  );
}

// ============================================================================
// 7. CAR OPERATIONAL STATUS & RENTAL RETURN VALIDATION
// ============================================================================

export function validateCarReturnStatus(
  nextStatus: string,
  damageFlag: boolean,
  hasConflictingBooking: boolean,
): { valid: boolean; error?: string } {
  const allowed = ['available', 'inspection', 'maintenance', 'unavailable'];
  const clean = (nextStatus || 'inspection').toLowerCase().trim();
  if (!allowed.includes(clean)) {
    return { valid: false, error: 'حالة السيارة التشغيلية التالية غير صالحة.' };
  }
  if (damageFlag && clean === 'available') {
    return {
      valid: false,
      error: 'لا يمكن جعل السيارة متاحة للاستئجار (available) في حال وجود أضرار مسجلة.',
    };
  }
  if (clean === 'available' && hasConflictingBooking) {
    return {
      valid: false,
      error: 'لا يمكن جعل السيارة متاحة لوجود حجوزات مستقبلية متعارضة.',
    };
  }
  return { valid: true };
}

// ============================================================================
// 8. PAYMENT RECEIPT SECURITY & SIGNED URL VALIDATION
// ============================================================================

export function verifyReceiptSubmissionResponse(
  data: unknown,
  expectedBookingId: string,
  expectedBookingCode: string,
): { confirmed: boolean; receiptUrl?: string; error?: string } {
  if (!data || typeof data !== 'object') {
    return {
      confirmed: false,
      error: 'لم يتم استلام تأكيد حفظ وصل الدفع من الخادم.',
    };
  }

  const payload = data as Record<string, unknown>;
  const bookingIdMatches =
    typeof payload.booking_id === 'string' && payload.booking_id === expectedBookingId;
  const bookingCodeMatches =
    typeof payload.booking_code === 'string' &&
    payload.booking_code.trim().toUpperCase() === expectedBookingCode.trim().toUpperCase();
  const isConfirmed =
    payload.confirmed === true &&
    payload.status === 'payment_uploaded' &&
    bookingIdMatches &&
    bookingCodeMatches;

  if (!isConfirmed) {
    return {
      confirmed: false,
      error: 'استجابة تأكيد الدفع غير مكتملة أو لا تطابق الحجز الحالي.',
    };
  }

  return {
    confirmed: true,
    receiptUrl: typeof payload.receipt_url === 'string' ? payload.receipt_url : undefined,
  };
}

export function extractReceiptStoragePath(rawUrlOrPath: string): string | null {
  const trimmed = (rawUrlOrPath || '').trim();
  if (!trimmed || trimmed.startsWith('local://')) return null;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:')) return null;

  let pathCandidate = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const marker = '/payment-receipts/';
      const idx = parsed.pathname.indexOf(marker);
      if (idx === -1) return null;
      pathCandidate = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
    } catch {
      return null;
    }
  }

  const normalized = pathCandidate.replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.includes('\\')) {
    return null;
  }
  return normalized;
}

export function isSignedReceiptUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.pathname.includes('/object/public/')) return false;
    const token = parsed.searchParams.get('token');
    if (!token || token.trim().length < 8) return false;
    return parsed.pathname.includes('/object/sign/payment-receipts/');
  } catch {
    return false;
  }
}

export async function fetchSignedReceiptUrl(
  rawReceiptPath: string,
  expiresInSeconds = 300,
): Promise<{ signedUrl: string | null; error?: string }> {
  const trimmed = (rawReceiptPath || '').trim();
  if (!trimmed) {
    return { signedUrl: null, error: 'مسار وصل التحويل غير موجود.' };
  }

  if (/^https?:\/\//i.test(trimmed) && isSignedReceiptUrl(trimmed)) {
    return { signedUrl: trimmed };
  }

  const storagePath = extractReceiptStoragePath(trimmed);
  if (!storagePath) {
    return {
      signedUrl: null,
      error: 'رابط الوصل غير موقّع أو غير صالح للعرض الآمن.',
    };
  }

  const { data, error } = await supabase.storage
    .from('payment-receipts')
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl || !isSignedReceiptUrl(data.signedUrl)) {
    return {
      signedUrl: null,
      error: error?.message || 'تعذر إنشاء رابط مؤقت موقّع لمعاينة الوصل (صلاحية مقيدة).',
    };
  }

  return { signedUrl: data.signedUrl };
}

// ============================================================================
// 9. CUSTOMER IDENTITY, OTP PHONE NORMALIZATION & DISPLAY CACHE SANITIZATION
// ============================================================================

export function normalizeMoroccanPhoneLocal(raw: string): string {
  const digits = (raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (/^00212[5-9]\d{8}$/.test(digits)) {
    return `0${digits.slice(5)}`;
  }
  if (/^212[5-9]\d{8}$/.test(digits)) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

export function normalizeMoroccanPhoneToE164(raw: string): string | null {
  const trimmed = (raw || '').trim();
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length < 8) return null;

  if (/^0[5-9]\d{8}$/.test(digits)) {
    return `+212${digits.slice(1)}`;
  }
  if (/^00212[5-9]\d{8}$/.test(digits)) {
    return `+212${digits.slice(5)}`;
  }
  if (/^212[5-9]\d{8}$/.test(digits)) {
    return `+${digits}`;
  }
  if (trimmed.startsWith('+') && digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`;
  }
  if (digits.length >= 9 && digits.length <= 15 && !digits.startsWith('0')) {
    return `+${digits}`;
  }
  return null;
}

/**
 * Strips sensitive customer identity fields before writing booking summaries
 * to localStorage display cache. Never persists phone, CIN, license, email,
 * pickup GPS/address, or private receipt URLs in browser storage.
 */
export function sanitizeBookingForDisplayCache(booking: CreatedBooking): CreatedBooking {
  return {
    booking_id: String(booking.booking_id || ''),
    booking_code: String(booking.booking_code || ''),
    car_label: String(booking.car_label || ''),
    car_image: String(booking.car_image || ''),
    agency_id: booking.agency_id,
    agency_car_id: booking.agency_car_id,
    agency_name: String(booking.agency_name || ''),
    city: String(booking.city || ''),
    days: Number(booking.days || 0),
    daily_price: Number(booking.daily_price || 0),
    deposit_amount: Number(booking.deposit_amount ?? 0),
    min_license_years_required: booking.min_license_years_required,
    rental_terms_snapshot: booking.rental_terms_snapshot ?? null,
    total_amount: Number(booking.total_amount || 0),
    commission_amount: Number(booking.commission_amount || 0),
    agency_payout_amount: Number(booking.agency_payout_amount || 0),
    delivery_at: String(booking.delivery_at || ''),
    status: booking.status,
    selected_bank_code: booking.selected_bank_code,
    agency_ack_status: booking.agency_ack_status,
    dispute_flag: booking.dispute_flag ?? null,
    refund_allowed_by_admin: booking.refund_allowed_by_admin,
    delivery_checklist: booking.delivery_checklist ?? null,
    return_checklist: booking.return_checklist ?? null,
    has_review: booking.has_review,
    is_demo: booking.is_demo,
  };
}

export function sanitizeBookingsForStorage(bookings: CreatedBooking[]): CreatedBooking[] {
  if (!Array.isArray(bookings)) return [];
  return bookings
    .filter((b) => Boolean(b && typeof b === 'object' && b.booking_code))
    .slice(0, 30)
    .map(sanitizeBookingForDisplayCache);
}

/**
 * Merges customer bookings with strict authority priority:
 * 1) Server authenticated session bookings (highest authority)
 * 2) Guest recovery RPC (get_customer_booking_by_phone)
 * 3) localStorage display cache (lowest authority, display fallback only)
 */
export function mergeCustomerBookingsByPriority(params: {
  serverBookings: CreatedBooking[];
  lookupBookings: CreatedBooking[];
  cachedBookings: CreatedBooking[];
}): CreatedBooking[] {
  const merged = new Map<string, CreatedBooking>();
  for (const b of params.cachedBookings) {
    if (b?.booking_code) merged.set(b.booking_code, b);
  }
  for (const b of params.lookupBookings) {
    if (b?.booking_code) {
      const prev = merged.get(b.booking_code);
      merged.set(b.booking_code, prev ? { ...prev, ...b } : b);
    }
  }
  for (const b of params.serverBookings) {
    if (b?.booking_code) {
      const prev = merged.get(b.booking_code);
      merged.set(b.booking_code, prev ? { ...prev, ...b } : b);
    }
  }
  return Array.from(merged.values());
}

export function mapServerBookingRowToCreatedBooking(row: Record<string, any>): CreatedBooking {
  const agencyObj = Array.isArray(row.agencies) ? row.agencies[0] : row.agencies;
  const carObj = Array.isArray(row.agency_cars) ? row.agency_cars[0] : row.agency_cars;
  const reviewsArr = Array.isArray(row.agency_reviews) ? row.agency_reviews : [];
  return {
    booking_id: String(row.id),
    booking_code: String(row.booking_code),
    car_label: `${carObj?.brand || ''} ${carObj?.model || ''}`.trim() || 'سيارة اقتصادية',
    car_image: String(carObj?.primary_image_url || ''),
    agency_id: row.agency_id ? String(row.agency_id) : undefined,
    agency_car_id: row.agency_car_id ? String(row.agency_car_id) : undefined,
    agency_name: String(agencyObj?.name || 'وكالة معتمدة'),
    city: String(carObj?.city || ''),
    pickup_location: row.pickup_location ?? undefined,
    days: Number(row.days),
    daily_price: Number(row.daily_price),
    deposit_amount: Number(row.deposit_amount ?? 0),
    min_license_years_required: row.min_license_years_required
      ? Number(row.min_license_years_required)
      : 2,
    rental_terms_snapshot: row.rental_terms_snapshot ?? null,
    total_amount: Number(row.total_amount),
    commission_amount: Number(row.commission_amount),
    agency_payout_amount: Number(row.agency_payout_amount),
    delivery_at: String(row.delivery_at),
    status: row.status,
    agency_ack_status: row.agency_ack_status ?? 'pending',
    dispute_flag: row.dispute_flag ?? null,
    refund_allowed_by_admin: Boolean(row.refund_allowed_by_admin),
    delivery_checklist: row.delivery_checklist ?? null,
    return_checklist: row.return_checklist ?? null,
    has_review: reviewsArr.length > 0,
    is_demo: false,
  };
}

// ============================================================================
// 10. FRONTEND RPC ERROR CAPTURE (error_events) & AUDIT LOG FILTERING
// ============================================================================

const SENSITIVE_ERROR_CONTEXT_KEYS = new Set([
  'pin',
  'p_pin',
  'admin_pin',
  'p_admin_pin',
  'current_pin',
  'p_current_pin',
  'new_pin',
  'p_new_pin',
  'password',
  'token',
  'access_token',
  'refresh_token',
  'secret',
  'cin',
  'customer_cin',
  'p_customer_cin',
  'rib',
  'customer_rib',
  'p_customer_rib',
  'phone',
  'customer_phone',
  'p_customer_phone',
  'license_number',
  'customer_license_number',
  'p_customer_license_number',
]);

export function sanitizeErrorContext(
  context?: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!context || typeof context !== 'object' || Array.isArray(context)) {
    return {};
  }

  const sanitizeValue = (val: unknown, depth: number): unknown => {
    if (val === null || val === undefined) return val;
    if (typeof val === 'boolean' || typeof val === 'number') return val;
    if (typeof val === 'string') return val.slice(0, 500);
    if (depth >= 2) return '[truncated]';
    if (Array.isArray(val)) {
      return val.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
    }
    if (typeof val === 'object') {
      const nested: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        const lowerKey = k.toLowerCase();
        if (SENSITIVE_ERROR_CONTEXT_KEYS.has(lowerKey) || lowerKey.includes('pin') || lowerKey.includes('token') || lowerKey.includes('secret')) {
          continue;
        }
        nested[k] = sanitizeValue(v, depth + 1);
      }
      return nested;
    }
    return String(val).slice(0, 200);
  };

  return sanitizeValue(context, 0) as Record<string, unknown>;
}

export function extractErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error.trim().slice(0, 2000) || 'Unknown error';
  if (error && typeof error === 'object') {
    const maybeMsg = (error as { message?: unknown }).message;
    if (typeof maybeMsg === 'string' && maybeMsg.trim()) {
      return maybeMsg.trim().slice(0, 2000);
    }
  }
  return 'Unknown RPC error';
}

export interface ReportRpcErrorResult {
  logged: boolean;
  payload: {
    source: string;
    message: string;
    context: Record<string, unknown>;
  };
}

export async function reportRpcError(
  source: string,
  error: unknown,
  context?: Record<string, unknown> | null,
): Promise<ReportRpcErrorResult> {
  const cleanSource = (source || 'unknown').trim().slice(0, 120) || 'unknown';
  const cleanMessage = extractErrorMessage(error);
  const cleanContext = sanitizeErrorContext(context);
  const payload = {
    source: cleanSource,
    message: cleanMessage,
    context: cleanContext,
  };

  try {
    const { error: insertErr } = await supabase.from('error_events').insert(payload);
    if (!insertErr) {
      return { logged: true, payload };
    }
    const { error: rpcErr } = await supabase.rpc('log_error_event', {
      p_source: cleanSource,
      p_message: cleanMessage,
      p_context: cleanContext,
    });
    return { logged: !rpcErr, payload };
  } catch {
    return { logged: false, payload };
  }
}

export function buildAuditLogFilterPayload(
  filters: AuditLogQueryFilters,
): Record<string, string> {
  const payload: Record<string, string> = {};
  if (filters.actor_role) payload.actor_role = filters.actor_role;
  if (filters.action?.trim()) payload.action = filters.action.trim();
  if (filters.entity_type?.trim()) payload.entity_type = filters.entity_type.trim();
  if (filters.date_from?.trim()) payload.date_from = filters.date_from.trim();
  if (filters.date_to?.trim()) payload.date_to = filters.date_to.trim();
  return payload;
}

export function filterAuditLogsClientSide(
  logs: AuditLogEntry[],
  filters: AuditLogQueryFilters,
): AuditLogEntry[] {
  const actionNeedle = filters.action?.trim().toLowerCase() || '';
  const fromMs = filters.date_from ? Date.parse(filters.date_from) : NaN;
  const toMs = filters.date_to
    ? Date.parse(
        /^\d{4}-\d{2}-\d{2}$/.test(filters.date_to.trim())
          ? `${filters.date_to.trim()}T23:59:59.999Z`
          : filters.date_to.trim(),
      )
    : NaN;

  return logs.filter((log) => {
    if (filters.actor_role && log.actor_role !== filters.actor_role) return false;
    if (filters.entity_type && log.entity_type !== filters.entity_type) return false;
    if (actionNeedle && !log.action.toLowerCase().includes(actionNeedle)) return false;
    const createdMs = Date.parse(log.created_at);
    if (!Number.isNaN(fromMs) && !Number.isNaN(createdMs) && createdMs < fromMs) return false;
    if (!Number.isNaN(toMs) && !Number.isNaN(createdMs) && createdMs > toMs) return false;
    return true;
  });
}




