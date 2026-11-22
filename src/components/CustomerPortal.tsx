import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Search,
  CarFront,
  Calendar,
  Clock,
  ShieldCheck,
  ChevronDown,
  Building2,
  ArrowLeft,
} from 'lucide-react';
import { supabase, MOROCCAN_CITIES, getCityLabelAr } from '../lib/supabase';
import {
  HERO_IMAGE_URL,
  STARTER_CARS,
  resolveCatalogImage,
} from '../data/starterData';
import {
  AgencyGroupList,
  formatAgenciesCountAr,
  formatCarsCountAr,
  groupCarsByAgency,
} from './AgencyGroupList';
import { filterCarOffers } from '../lib/agencyGrouping';
import {
  computePriceBenchmark,
  fetchPlatformSettings,
  getCachedPlatformSettings,
  type PriceBenchmarkResult,
} from '../lib/bookingPolicy';
import { BookingModal } from './BookingModal';
import { CarOfferCard } from './CarOfferCard';
import { CitySelector } from './CitySelector';
import { FaqSection } from './FaqSection';
import type {
  CarOffer,
  CreatedBooking,
  PlatformSettings,
  RestrictionLevel,
  TransmissionType,
} from '../types/karya';

interface CustomerPortalProps {
  onBookingCreated: (booking: CreatedBooking) => void;
  onGoToAgency: () => void;
}

function getTodayLocalDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function getDefaultPickupDate(): string {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function formatDays(d: number): string {
  if (d <= 10) return `${d} أيام`;
  return `${d} يومًا`;
}

const CUSTOMER_FAQS = [
  {
    q: 'كيف تعمل الضمانة المالية في Karya؟ وهل يتوفر كراء بدون ضمانة؟',
    a: 'كل وكالة تختار الضمانة المالية المناسبة لسياراتها ضمن 4 خيارات واضحة: بدون ضمانة مالية (0 درهم)، أو 1000 أو 2000 أو 3000 درهم كحد أقصى. لا نعتمد شيك الضمان في المنصة، وتظهر لك قيمة الضمانة بكل شفافية قبل الحجز.',
  },
  {
    q: 'متى أدفع 10% ومتى أدفع الـ 90% المتبقية؟',
    a: 'تؤدي 10% فقط عبر Karya لتأكيد الحجز، وهي جزء من السعر الإجمالي للكراء وليست رسماً إضافياً. أما الـ 90% المتبقية فتدفعها مباشرة للوكالة عند استلام السيارة بعد معاينتها وتوقيع العقد.',
  },
  {
    q: 'كيف أسترجع مبلغ التأكيد (10%) إذا اعتذرت الوكالة أو تعذّر التسليم؟',
    a: 'إذا اعتذرت الوكالة عن توفير السيارة أو تعذّر تسليمها في الموعد، يمكنك طلب استرجاع الـ 10% كاملة من صفحة «حجوزاتي» مع إدخال رقم حسابك البنكي (RIB)، كما يمكن لفريق Karya اقتراح سيارة بديلة في نفس المدينة.',
  },
  {
    q: 'ما هي شروط الحجز وأقدمية رخصة السياقة المطلوبة؟',
    a: 'لإتمام الحجز عبر Karya يلزم: بطاقة وطنية سارية، رخصة سياقة أقدميتها سنتان على الأقل (24 شهراً)، ومدة كراء لا تقل عن 3 أيام، مع مطابقة الوثائق الأصلية عند الاستلام.',
  },
  {
    q: 'هل أوقّع عقد كراء رسمي مع الوكالة؟',
    a: 'نعم. عند استلام السيارة توقّع عقد الكراء الرسمي مع الوكالة وتوثّق حالة السيارة. اختيار «بدون ضمانة مالية» يخص الضمانة المالية فقط ولا يُلغي العقد القانوني أو شروط الكراء.',
  },
  {
    q: 'كيف أتابع حجزي بعد رفع وصل الدفع؟',
    a: 'من صفحة «حجوزاتي»، أدخل رمز الحجز ورقم الهاتف المسجل لمتابعة كل المراحل خطوة بخطوة، وتقييم الوكالة بعد إرجاع السيارة، أو الإبلاغ فوراً عن أي محاولة كراء خارج المنصة.',
  },
  {
    q: 'ماذا لو اختلفت شروط السيارة أو الضمانة عند الوصول للوكالة؟',
    a: 'الوكالة ملزمة بالسعر ومبلغ الضمانة المثبتين عند إنشاء حجزك. في حال وجود أي مخالفة أو رسوم إضافية غير معلنة، قدّم بلاغاً فورياً من «حجوزاتي» وسيتدخل فريق Karya لحماية حقك.',
  },
  {
    q: 'ماذا يحدث إذا تغيّبت عن الموعد أو كانت رخصتي أقل من سنتين؟',
    a: 'في حال عدم الحضور في الموعد المحدد أو عدم استيفاء شرط السنتين في رخصة السياقة عند المعاينة، يحق للوكالة رفض التسليم وتوثيق المخالفة، ولا يُسترجع مبلغ تأكيد الحجز (10%).',
  },
];

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  onBookingCreated,
  onGoToAgency,
}) => {
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() =>
    getCachedPlatformSettings(),
  );
  const [selectedCity, setSelectedCity] = useState<string>('Casablanca');
  const [searchPickupDate, setSearchPickupDate] = useState<string>(getDefaultPickupDate);
  const [searchDays, setSearchDays] = useState<number>(3);

  const [cars, setCars] = useState<CarOffer[]>([]);
  const [loadingCars, setLoadingCars] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);

  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [transmissionFilter, setTransmissionFilter] = useState<'all' | TransmissionType>('all');
  const [maxDailyPriceFilter, setMaxDailyPriceFilter] = useState<number | null>(null);
  const [zeroDepositOnly, setZeroDepositOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'agencies' | 'cars'>('agencies');
  const [selectedCar, setSelectedCar] = useState<CarOffer | null>(null);

  useEffect(() => {
    fetchPlatformSettings().then((settings) => setPlatformSettings(settings));
  }, []);

  const loadCars = async (
    cityToLoad: string,
    pickupDateStr: string = searchPickupDate,
    daysCount: number = searchDays,
  ) => {
    setLoadingCars(true);
    try {
      const pickupIso = pickupDateStr
        ? new Date(`${pickupDateStr}T10:00:00`).toISOString()
        : null;

      let rpcRes = await supabase.rpc('get_nearby_cars', {
        p_city: cityToLoad,
        p_lat: null,
        p_lng: null,
        p_radius_km: 80,
        p_pickup_at: pickupIso,
        p_days: daysCount,
      });

      if (
        rpcRes.error &&
        (rpcRes.error.message.includes('Could not find the function') ||
          rpcRes.error.message.includes('p_pickup_at'))
      ) {
        rpcRes = await supabase.rpc('get_nearby_cars', {
          p_city: cityToLoad,
          p_lat: null,
          p_lng: null,
          p_radius_km: 80,
        });
      }

      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        const mapped: CarOffer[] = rpcRes.data
          .filter((row: Record<string, unknown>) => row.agency_restriction_level !== 'suspended')
          .map((row: Record<string, unknown>) => {
            const brand = String(row.brand);
            const model = String(row.model);
            const img = resolveCatalogImage(brand, model, String(row.primary_image_url || ''));
            return {
              id: String(row.car_id),
              agency_id: String(row.agency_id),
              agency_name: String(row.agency_name || 'وكالة معتمدة'),
              agency_verified: true,
              agency_trusted_badge: Boolean(row.agency_trusted_badge),
              agency_trust_score:
                row.agency_trust_score != null ? Number(row.agency_trust_score) : undefined,
              agency_boost_priority:
                row.agency_boost_priority != null ? Number(row.agency_boost_priority) : 0,
              agency_restriction_level:
                (row.agency_restriction_level as RestrictionLevel) || 'none',
              agency_additional_terms: row.agency_additional_terms
                ? String(row.agency_additional_terms)
                : null,
              agency_rating: Number(row.agency_rating ?? 5),
              agency_rating_count: Number(row.agency_rating_count ?? 0),
              brand,
              model,
              model_year: row.model_year ? Number(row.model_year) : null,
              fuel_type: (row.fuel_type as CarOffer['fuel_type']) || 'diesel',
              transmission: (row.transmission as CarOffer['transmission']) || 'manual',
              seats: Number(row.seats ?? 5),
              primary_image_url: img,
              gallery_images:
                Array.isArray(row.gallery_images) && row.gallery_images.length > 0
                  ? (row.gallery_images as string[])
                  : [img],
              daily_price: Number(row.daily_price),
              deposit_amount: Number(row.deposit_amount ?? 0),
              city: String(row.city),
              status: 'available',
              distance_km: row.distance_km != null ? Number(row.distance_km) : null,
              is_booked: Boolean(row.is_booked),
              booked_until: row.booked_until ? String(row.booked_until) : null,
              is_demo: false,
            };
          });
        setCars(mapped);
        setDbConnected(true);
        setLoadingCars(false);
        return;
      }

      const { data: tableData, error: tableErr } = await supabase
        .from('agency_cars')
        .select(
          '*, car_catalog(*), agencies(name, rating_avg, rating_count, verification_status, is_trusted_badge, trust_score, boost_priority, restriction_level, additional_terms)',
        )
        .eq('city', cityToLoad)
        .eq('status', 'available');

      if (!tableErr && Array.isArray(tableData)) {
        const mapped: CarOffer[] = tableData
          .filter(
            (row: Record<string, any>) =>
              row.agencies?.verification_status === 'verified' &&
              row.agencies?.restriction_level !== 'suspended',
          )
          .map((row: Record<string, any>) => {
            const brand = String(row.brand || row.car_catalog?.brand || 'سيارة');
            const model = String(row.model || row.car_catalog?.model || '');
            const img = resolveCatalogImage(
              brand,
              model,
              row.primary_image_url || row.car_catalog?.image_url,
            );
            return {
              id: String(row.id),
              agency_id: String(row.agency_id),
              agency_name: String(row.agencies?.name || 'وكالة معتمدة'),
              agency_verified: row.agencies?.verification_status === 'verified',
              agency_trusted_badge: Boolean(row.agencies?.is_trusted_badge),
              agency_trust_score:
                row.agencies?.trust_score != null ? Number(row.agencies.trust_score) : undefined,
              agency_boost_priority: Number(row.agencies?.boost_priority ?? 0),
              agency_restriction_level:
                (row.agencies?.restriction_level as RestrictionLevel) || 'none',
              agency_additional_terms: row.agencies?.additional_terms ?? null,
              agency_rating: Number(row.agencies?.rating_avg ?? 5),
              agency_rating_count: Number(row.agencies?.rating_count ?? 0),
              brand,
              model,
              model_year: row.model_year ? Number(row.model_year) : null,
              color: row.color ?? null,
              fuel_type: row.fuel_type || 'diesel',
              transmission: row.transmission || 'manual',
              seats: Number(row.seats ?? 5),
              primary_image_url: img,
              gallery_images: [img],
              daily_price: Number(row.daily_price),
              deposit_amount: Number(row.deposit_amount ?? 0),
              city: String(row.city),
              status: 'available',
              distance_km: null,
              is_booked: false,
              booked_until: null,
              is_demo: false,
            };
          });
        setCars(mapped);
        setDbConnected(true);
        setLoadingCars(false);
        return;
      }
    } catch {
      // fallback to starter fleet
    }

    const demoCityCars = STARTER_CARS.filter(
      (c) => c.city.toLowerCase() === cityToLoad.toLowerCase(),
    ).map((c) => ({ ...c, agency_verified: false }));
    setCars(
      demoCityCars.length > 0
        ? demoCityCars
        : STARTER_CARS.slice(0, 3).map((c) => ({ ...c, agency_verified: false })),
    );
    setDbConnected(false);
    setLoadingCars(false);
  };

  useEffect(() => {
    setBrandFilter('all');
    setTransmissionFilter('all');
    setMaxDailyPriceFilter(null);
    setZeroDepositOnly(false);
  }, [selectedCity]);

  useEffect(() => {
    loadCars(selectedCity, searchPickupDate, searchDays);
  }, [selectedCity, searchPickupDate, searchDays]);

  const handleDiscoverClick = (e: React.FormEvent) => {
    e.preventDefault();
    loadCars(selectedCity, searchPickupDate, searchDays);
    document.getElementById('fleet-offers')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectQuickCity = (cityFr: string) => {
    setSelectedCity(cityFr);
    document.getElementById('fleet-offers')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    const displayNames = new Map<string, string>();

    for (const car of cars) {
      const cleanBrand = car.brand?.trim();
      if (!cleanBrand) continue;
      const key = cleanBrand.toLowerCase();
      if (!displayNames.has(key)) displayNames.set(key, cleanBrand);
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    return Array.from(displayNames.entries())
      .map(([key, brand]) => ({
        brand,
        count: counts.get(key) || 0,
      }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand, 'en'));
  }, [cars]);

  const filteredCars = useMemo(
    () =>
      filterCarOffers(cars, {
        brandFilter,
        transmissionFilter,
        maxDailyPrice: maxDailyPriceFilter,
        zeroDepositOnly,
        settings: platformSettings,
      }),
    [cars, brandFilter, transmissionFilter, maxDailyPriceFilter, zeroDepositOnly, platformSettings],
  );

  const agencyGroups = useMemo(
    () => groupCarsByAgency(filteredCars),
    [filteredCars],
  );

  const priceBenchmarkMap = useMemo(() => {
    const map = new Map<string, PriceBenchmarkResult>();
    for (const car of cars) {
      map.set(car.id, computePriceBenchmark(car, cars, platformSettings));
    }
    return map;
  }, [cars, platformSettings]);

  const fieldClasses =
    'w-full min-h-[50px] rounded-lg bg-[var(--karya-bg)] border border-[var(--karya-border)] px-3.5 py-2.5 text-sm font-bold text-[var(--karya-text)] transition-colors focus:bg-white focus:border-[var(--karya-action)] focus:outline-none focus:ring-2 focus:ring-[var(--karya-action)]/15';

  return (
    <div dir="rtl" className="bg-[var(--karya-bg)] min-h-screen">
      {/* ===================== SCREEN 1: HERO ===================== */}
      <section className="relative w-full overflow-hidden bg-[var(--karya-primary)] min-h-[350px] sm:min-h-[420px] flex flex-col justify-end pb-24 sm:pb-28">
        <img
          src={HERO_IMAGE_URL}
          alt="سيارة كراء في الطريق الساحلي المغربي"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#173B57]/95 via-[#173B57]/60 to-[#173B57]/20"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-10 space-y-3">
          <div className="max-w-2xl space-y-2.5">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-[1.28] [text-wrap:balance]">
              اكري سيارتك في المغرب بأسعار وشروط واضحة، مع خيارات بدون ضمانة مالية.
            </h1>
            <p className="text-slate-100/90 text-sm sm:text-base leading-relaxed font-normal">
              اختر من وكالات موثقة بأسعار شفافة وضمانة مالية محددة مسبقاً. ادفع{' '}
              <span className="font-bold text-white">10% فقط لتأكيد الحجز</span>، والباقي عند استلام السيارة.
            </p>
          </div>

          <p className="flex items-center gap-2 text-xs text-slate-100">
            <ShieldCheck className="w-4 h-4 text-[var(--karya-accent)] shrink-0" aria-hidden="true" />
            <span>
              رخصة سياقة منذ {platformSettings.min_license_years === 2 ? 'سنتين' : `${platformSettings.min_license_years} سنوات`} على الأقل · كراء ابتداءً من 3 أيام · بدون شيك ضمان
            </span>
          </p>
        </div>
      </section>

      {/* ===================== OVERLAPPING SEARCH CARD ===================== */}
      <div className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 -mt-16 sm:-mt-20">
        <form
          onSubmit={handleDiscoverClick}
          className="bg-[var(--karya-surface)] rounded-xl shadow-[0_12px_32px_-8px_rgba(23,59,87,0.14)] border border-[var(--karya-border)] p-4 sm:p-6 space-y-4"
          aria-label="بحث عن سيارة للإيجار"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="hero-city-select"
                className="block text-xs font-bold text-[var(--karya-primary)] mb-1.5"
              >
                مدينة استلام السيارة
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[var(--karya-action)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="hero-city-select"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className={`${fieldClasses} appearance-none pr-10 pl-8`}
                >
                  {MOROCCAN_CITIES.map((city) => (
                    <option key={city.slug} value={city.nameFr}>
                      {city.nameAr} ({city.nameFr})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--karya-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label
                htmlFor="hero-pickup-date"
                className="block text-xs font-bold text-[var(--karya-primary)] mb-1.5"
              >
                تاريخ استلام السيارة
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[var(--karya-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-pickup-date"
                  type="date"
                  value={searchPickupDate}
                  min={getTodayLocalDate()}
                  onChange={(e) => setSearchPickupDate(e.target.value)}
                  className={`${fieldClasses} font-mono-tabular pr-10`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="hero-days"
                className="block text-xs font-bold text-[var(--karya-primary)] mb-1.5"
              >
                مدة الكراء
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-[var(--karya-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="hero-days"
                  value={searchDays}
                  onChange={(e) => setSearchDays(Number(e.target.value))}
                  className={`${fieldClasses} appearance-none pr-10 pl-8`}
                >
                  {[3, 4, 5, 7, 10, 14, 30].map((d) => (
                    <option key={d} value={d}>
                      {formatDays(d)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--karya-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] active:scale-[0.99] text-white px-6 py-3 font-extrabold text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] focus-visible:ring-offset-2"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>ابحث عن سيارة</span>
          </button>

          <p className="text-[11px] sm:text-xs text-[var(--karya-text-muted)] text-center leading-relaxed">
            تظهر قيمة الضمانة المالية وشروط الكراء بوضوح في كل عرض، مع توفر خيار الكراء بدون ضمانة مالية لدى الوكالات المفعلة له.
          </p>
        </form>
      </div>

      {/* ===================== SCREEN 7: CITY SELECTION COMPONENT ===================== */}
      <CitySelector
        selectedCity={selectedCity}
        onSelectCity={handleSelectQuickCity}
      />

      {/* ===================== SCREEN 5: FLEET LISTING ===================== */}
      <section
        id="fleet-offers"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-7 space-y-3.5 scroll-mt-16"
      >
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-lg sm:text-2xl font-extrabold text-[var(--karya-primary)]">
                {viewMode === 'agencies'
                  ? `الوكالات المتاحة في ${getCityLabelAr(selectedCity)}`
                  : `السيارات المتاحة في ${getCityLabelAr(selectedCity)}`}
              </h2>
              {!dbConnected && !loadingCars && cars.length > 0 && (
                <span className="inline-flex items-center gap-2 text-xs">
                  <span className="text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5 font-semibold">
                    عروض توضيحية
                  </span>
                  <button
                    type="button"
                    onClick={onGoToAgency}
                    className="font-bold text-[var(--karya-action)] hover:underline"
                  >
                    سجل وكالتك الآن
                  </button>
                </span>
              )}
            </div>

            {/* View Switcher: Visual 2-Card Selector ("طريقة عرض السيارات") */}
            <div className="w-full lg:w-[400px] shrink-0 rounded-2xl bg-[var(--karya-surface)] border border-[var(--karya-border)] p-2.5 sm:p-3 shadow-[0_2px_10px_-6px_rgba(23,59,87,0.06)]">
              <div className="text-xs sm:text-[13px] font-extrabold text-[var(--karya-primary)] mb-2 px-0.5">
                طريقة عرض السيارات
              </div>
              <div
                role="group"
                aria-label="طريقة عرض السيارات"
                className="grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'agencies'}
                  onClick={() => setViewMode('agencies')}
                  className={`flex flex-col items-center justify-center text-center gap-1 rounded-xl border px-2.5 py-2.5 min-h-[72px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                    viewMode === 'agencies'
                      ? 'bg-[var(--karya-primary)] border-[var(--karya-primary)] text-white shadow-sm'
                      : 'bg-[var(--karya-bg)] border-[var(--karya-border)] text-[var(--karya-primary)] hover:border-[var(--karya-action)]/45 hover:bg-[var(--karya-action-soft)]/35'
                  }`}
                >
                  <Building2
                    className={`w-[18px] h-[18px] shrink-0 ${
                      viewMode === 'agencies' ? 'text-white' : 'text-[var(--karya-primary)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs sm:text-[13px] font-extrabold leading-tight whitespace-nowrap">
                    حسب الوكالات
                  </span>
                  <span
                    className={`text-[10.5px] sm:text-[11px] font-medium leading-tight whitespace-nowrap ${
                      viewMode === 'agencies'
                        ? 'text-slate-200'
                        : 'text-[var(--karya-text-muted)]'
                    }`}
                  >
                    الطريقة الموصى بها
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={viewMode === 'cars'}
                  onClick={() => setViewMode('cars')}
                  className={`flex flex-col items-center justify-center text-center gap-1 rounded-xl border px-2.5 py-2.5 min-h-[72px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                    viewMode === 'cars'
                      ? 'bg-[var(--karya-primary)] border-[var(--karya-primary)] text-white shadow-sm'
                      : 'bg-[var(--karya-bg)] border-[var(--karya-border)] text-[var(--karya-primary)] hover:border-[var(--karya-action)]/45 hover:bg-[var(--karya-action-soft)]/35'
                  }`}
                >
                  <CarFront
                    className={`w-[18px] h-[18px] shrink-0 ${
                      viewMode === 'cars' ? 'text-white' : 'text-[var(--karya-primary)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs sm:text-[13px] font-extrabold leading-tight whitespace-nowrap">
                    كل السيارات
                  </span>
                  <span
                    className={`text-[10.5px] sm:text-[11px] font-medium leading-tight whitespace-nowrap ${
                      viewMode === 'cars'
                        ? 'text-slate-200'
                        : 'text-[var(--karya-text-muted)]'
                    }`}
                  >
                    عرض مباشر للمقارنة
                  </span>
                </button>
              </div>
            </div>
          </div>

          {!loadingCars && cars.length > 0 && (
            <div className="space-y-2">
              {availableBrands.length > 1 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[var(--karya-text-muted)] shrink-0">
                    الماركة:
                  </span>
                  <div
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                    role="group"
                    aria-label="تصفية حسب الماركة"
                  >
                    <button
                      type="button"
                      aria-pressed={brandFilter === 'all'}
                      onClick={() => setBrandFilter('all')}
                      className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 min-h-[36px] text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                        brandFilter === 'all'
                          ? 'bg-[var(--karya-action)] border-[var(--karya-action)] text-white'
                          : 'bg-[var(--karya-surface)] border-[var(--karya-border)] text-[var(--karya-text)] hover:border-[var(--karya-action)]/45'
                      }`}
                    >
                      الكل <span className="tabular-nums">({cars.length})</span>
                    </button>

                    {availableBrands.map(({ brand, count }) => {
                      const isSelected = brandFilter.toLowerCase() === brand.toLowerCase();
                      return (
                        <button
                          key={brand}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setBrandFilter((prev) =>
                              prev.toLowerCase() === brand.toLowerCase() ? 'all' : brand,
                            )
                          }
                          className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 min-h-[36px] text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                            isSelected
                              ? 'bg-[var(--karya-action)] border-[var(--karya-action)] text-white'
                              : 'bg-[var(--karya-surface)] border-[var(--karya-border)] text-[var(--karya-text)] hover:border-[var(--karya-action)]/45'
                          }`}
                        >
                          {brand}{' '}
                          <span
                            className={`tabular-nums text-[11px] ${
                              isSelected ? 'text-white/90' : 'text-[var(--karya-text-muted)]'
                            }`}
                          >
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Compact Filter Controls: Transmission + Equal Daily Price Row + Standalone Zero-Deposit */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:flex-wrap gap-2">
                {/* Transmission: Equal 3-column Single Horizontal Row */}
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[var(--karya-text-muted)] shrink-0">
                    ناقل الحركة:
                  </span>
                  <div
                    className="flex-1 sm:flex-initial sm:min-w-[264px] grid grid-cols-3 items-center gap-1 p-1 rounded-xl bg-[var(--karya-surface)] border border-[var(--karya-border)]"
                    role="group"
                    aria-label="تصفية حسب ناقل الحركة"
                  >
                    {(
                      [
                        { value: 'all', label: 'الكل' },
                        { value: 'automatic', label: 'أوتوماتيك' },
                        { value: 'manual', label: 'يدوي' },
                      ] as const
                    ).map((opt) => {
                      const isSelected = transmissionFilter === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setTransmissionFilter(opt.value)}
                          className={`w-full whitespace-nowrap rounded-lg px-2 sm:px-3 py-1.5 min-h-[34px] text-xs font-bold text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                            isSelected
                              ? 'bg-[var(--karya-primary)] text-white shadow-xs'
                              : 'text-[var(--karya-text)] hover:bg-[var(--karya-bg)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Daily Price Row: 3 Equal Horizontal Buttons */}
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[var(--karya-text-muted)] shrink-0 hidden sm:inline">
                    السعر اليومي:
                  </span>
                  <div
                    className="w-full sm:w-auto grid grid-cols-3 items-center gap-1.5 sm:gap-2"
                    role="group"
                    aria-label="تصفية سريعة حسب الحد الأقصى للسعر اليومي"
                  >
                    {platformSettings.quick_price_filters.map((cap) => {
                      const isSelected = maxDailyPriceFilter === cap;
                      return (
                        <button
                          key={cap}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setMaxDailyPriceFilter((prev) => (prev === cap ? null : cap))
                          }
                          className={`w-full whitespace-nowrap rounded-xl border px-1.5 sm:px-3.5 py-2 min-h-[40px] text-[11px] sm:text-xs font-bold text-center inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                            isSelected
                              ? 'bg-[var(--karya-action)] border-[var(--karya-action)] text-white shadow-xs'
                              : 'bg-[var(--karya-surface)] border-[var(--karya-border)] text-[var(--karya-text)] hover:border-[var(--karya-action)]/45'
                          }`}
                        >
                          <span>حتى</span>
                          <span className="tabular-nums font-extrabold">{cap}</span>
                          <span>درهم/يوم</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Standalone Zero-Deposit Badge Button + Optional Inline Reset */}
                {(platformSettings.allow_zero_deposit ||
                  brandFilter !== 'all' ||
                  transmissionFilter !== 'all' ||
                  maxDailyPriceFilter !== null) && (
                  <div className="flex items-center justify-between lg:justify-start gap-2">
                    {platformSettings.allow_zero_deposit && (
                      <button
                        type="button"
                        aria-pressed={zeroDepositOnly}
                        onClick={() => setZeroDepositOnly((v) => !v)}
                        className={`whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 min-h-[40px] text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--karya-action)] ${
                          zeroDepositOnly
                            ? 'bg-[var(--karya-primary)] border-[var(--karya-primary)] text-white shadow-xs'
                            : 'bg-[var(--karya-surface)] border-[var(--karya-action)]/30 text-[var(--karya-primary)] hover:border-[var(--karya-action)] hover:bg-[var(--karya-action-soft)]/50'
                        }`}
                      >
                        <ShieldCheck
                          className={`w-4 h-4 shrink-0 ${
                            zeroDepositOnly ? 'text-[var(--karya-accent)]' : 'text-[var(--karya-action)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>بدون ضمانة مالية فقط</span>
                      </button>
                    )}

                    {(brandFilter !== 'all' ||
                      transmissionFilter !== 'all' ||
                      maxDailyPriceFilter !== null ||
                      zeroDepositOnly) && (
                      <button
                        type="button"
                        onClick={() => {
                          setBrandFilter('all');
                          setTransmissionFilter('all');
                          setMaxDailyPriceFilter(null);
                          setZeroDepositOnly(false);
                        }}
                        className="whitespace-nowrap text-xs font-bold text-[var(--karya-action)] hover:text-[var(--karya-primary)] hover:underline px-2 py-1.5 min-h-[36px] transition-colors"
                      >
                        مسح الفلاتر
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Balanced Results Summary Bridging Filters and Cards */}
          {!loadingCars && filteredCars.length > 0 && (
            <div className="pt-2.5 pb-0.5 border-t border-[var(--karya-border)]/80">
              <p className="text-[13.5px] sm:text-sm font-semibold text-[var(--karya-text-muted)] leading-relaxed">
                تم العثور على{' '}
                <strong className="font-extrabold text-[var(--karya-primary)]">
                  {formatAgenciesCountAr(agencyGroups.length)}
                </strong>{' '}
                توفر{' '}
                <strong className="font-extrabold text-[var(--karya-primary)]">
                  {formatCarsCountAr(filteredCars.length)}
                </strong>{' '}
                للحجز
              </p>
            </div>
          )}
        </div>

        {loadingCars ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] p-4 sm:p-5 animate-pulse"
                aria-hidden="true"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-slate-200 shrink-0" />
                    <div className="space-y-2 flex-1 max-w-xs">
                      <div className="h-4 bg-slate-200 rounded w-2/3" />
                      <div className="h-3 bg-slate-100 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-8 bg-slate-200 rounded-lg w-24 shrink-0" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredCars.length === 0 ? (
          <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] p-12 text-center space-y-3">
            <CarFront className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
            <h3 className="font-bold text-lg text-[var(--karya-primary)]">
              لا توجد سيارات مطابقة حالياً
            </h3>
            <p className="text-sm text-[var(--karya-text-muted)]">
              جرّب إزالة أحد الفلاتر أو اختيار مدينة أخرى.
            </p>
            <button
              type="button"
              onClick={() => {
                setBrandFilter('all');
                setTransmissionFilter('all');
                setMaxDailyPriceFilter(null);
                setZeroDepositOnly(false);
              }}
              className="inline-flex items-center gap-1.5 mt-2 px-5 py-2.5 rounded-lg bg-[var(--karya-primary)] text-white text-sm font-bold hover:bg-[var(--karya-primary-hover)] transition-colors"
            >
              إعادة تعيين الفلاتر
            </button>
          </div>
        ) : viewMode === 'agencies' ? (
          <AgencyGroupList
            groups={agencyGroups}
            searchDays={searchDays}
            resetKey={`${selectedCity}::${brandFilter}::${transmissionFilter}::${maxDailyPriceFilter ?? 'any'}::${zeroDepositOnly}::${searchPickupDate}::${searchDays}`}
            onSelectCar={setSelectedCar}
            priceBenchmarkMap={priceBenchmarkMap}
            settings={platformSettings}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCars.map((car) => (
              <CarOfferCard
                key={car.id}
                car={car}
                searchDays={searchDays}
                onSelect={setSelectedCar}
                priceBenchmark={priceBenchmarkMap.get(car.id)}
                settings={platformSettings}
              />
            ))}
          </div>
        )}
      </section>

      {/* ===================== CUSTOMER CARE FAQ SECTION ===================== */}
      <FaqSection
        title="الأسئلة الشائعة – الزبائن"
        subtitle="كل ما تحتاج معرفته حول الأسعار، الضمانة المالية، وشروط الحجز عبر Karya"
        ariaLabel="أسئلة شائعة تهمّ عملاء Karya"
        items={CUSTOMER_FAQS}
        className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 pt-2"
      />

      {/* ===================== PARTNER AGENCY CTA ===================== */}
      <section
        aria-label="انضمام الوكالات الشريكة"
        className="max-w-6xl mx-auto px-4 sm:px-6 pb-12"
      >
        <div className="rounded-xl border border-[var(--karya-border)] bg-[var(--karya-primary-soft)] p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 text-xs sm:text-sm text-[var(--karya-text)]">
            <span className="w-8 h-8 rounded-lg bg-[var(--karya-primary)] text-[var(--karya-accent)] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>
              <strong className="text-[var(--karya-primary)]">هل تملك وكالة لكراء السيارات؟</strong> انضم إلى شبكة Karya، واعرض سياراتك لزبائن في مدن المغرب، مع نظام واضح لتأكيد الحجز وحفظ حقوق الطرفين.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToAgency}
            className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[var(--karya-primary)] hover:bg-[var(--karya-primary-hover)] text-white px-4 py-2.5 min-h-[42px] text-xs font-extrabold transition-colors"
          >
            <span>سجّل وكالتك الآن</span>
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {selectedCar && (
        <BookingModal
          car={selectedCar}
          initialPickupDate={searchPickupDate}
          initialDays={searchDays}
          settings={platformSettings}
          onClose={() => setSelectedCar(null)}
          onBookingCompleted={(booking) => {
            onBookingCreated(booking);
            setCars((prev) =>
              prev.map((item) =>
                item.id === selectedCar.id ? { ...item, is_booked: true } : item,
              ),
            );
            loadCars(selectedCity, searchPickupDate, searchDays);
          }}
        />
      )}
    </div>
  );
};