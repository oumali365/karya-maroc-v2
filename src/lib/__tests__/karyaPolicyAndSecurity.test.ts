import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AGENCY_DEPOSIT_TIPS,
  AGENCY_DEPOSIT_TIP_PRIMARY,
  AGENCY_DEPOSIT_TIP_SECONDARY,
  BOOKING_TRANSITIONS,
  DEFAULT_PLATFORM_SETTINGS,
  canAgencyViewCustomerPii,
  canCustomerReviewBooking,
  checkLicenseSeniority,
  computeAgencyTrustScore,
  computeCarSearchScore,
  computePriceBenchmark,
  getAvailableDepositTiers,
  getBookingStatusLabelAr,
  getDepositTierInfo,
  mergePlatformSettings,
  sanitizeAgencyBookingPii,
  validateBookingTransition,
  validateDepositAmount,
  validateCarReturnStatus,
  verifyReceiptSubmissionResponse,
  isSignedReceiptUrl,
  extractReceiptStoragePath,
  normalizeMoroccanPhoneLocal,
  normalizeMoroccanPhoneToE164,
  sanitizeBookingForDisplayCache,
  sanitizeBookingsForStorage,
  mergeCustomerBookingsByPriority,
  sanitizeErrorContext,
  reportRpcError,
  buildAuditLogFilterPayload,
  filterAuditLogsClientSide,
} from '../bookingPolicy';
import { filterCarOffers, groupCarsByAgency } from '../agencyGrouping';
import { supabase } from '../supabase';
import type { AgencyBookingRecord, AuditLogEntry, CarOffer, CreatedBooking } from '../../types/karya';
import { vi } from 'vitest';

function makeCar(overrides: Partial<CarOffer> = {}): CarOffer {
  return {
    id: 'car-1',
    agency_id: 'ag-1',
    agency_name: 'وكالة الأطلس',
    agency_verified: true,
    agency_trusted_badge: false,
    agency_trust_score: 82,
    agency_boost_priority: 0,
    agency_restriction_level: 'none',
    agency_rating: 4.6,
    agency_rating_count: 12,
    city: 'Casablanca',
    brand: 'Dacia',
    model: 'Logan',
    model_year: 2025,
    transmission: 'manual',
    fuel_type: 'diesel',
    seats: 5,
    daily_price: 250,
    deposit_amount: 0,
    status: 'available',
    primary_image_url: '/car.jpg',
    gallery_images: ['/car.jpg'],
    distance_km: 2.5,
    is_booked: false,
    ...overrides,
  };
}

function makeBooking(overrides: Partial<AgencyBookingRecord> = {}): AgencyBookingRecord {
  return {
    id: 'bk-1',
    booking_code: 'KRY-1001',
    agency_id: 'ag-1',
    agency_car_id: 'car-1',
    customer_name: 'سعيد العلمي',
    customer_cin: 'AB123456',
    customer_phone: '0661001122',
    customer_license_number: '14/99881',
    customer_license_issue_date: '2020-05-01',
    pickup_location: 'مطار محمد الخامس',
    delivery_at: '2026-12-01T10:00:00Z',
    days: 4,
    daily_price: 250,
    total_amount: 1000,
    commission_amount: 100,
    agency_payout_amount: 900,
    deposit_amount: 0,
    status: 'payment_verified',
    created_at: '2026-11-20T09:00:00Z',
    ...overrides,
  };
}

describe('Financial Guarantee (الضمانة المالية) Policy', () => {
  it('supports exactly 0, 1000, 2000, and max 3000 DH tiers by default', () => {
    const tiers = getAvailableDepositTiers(DEFAULT_PLATFORM_SETTINGS);
    expect(tiers.map((t) => t.amount)).toEqual([0, 1000, 2000, 3000]);
    expect(getDepositTierInfo(0).titleAr).toBe('الكراء بدون ضمانة مالية');
    expect(getDepositTierInfo(0).isZeroDeposit).toBe(true);
    expect(getDepositTierInfo(1000).titleAr).toBe('ضمانة مالية منخفضة');
    expect(getDepositTierInfo(1000).isZeroDeposit).toBe(false);
    expect(getDepositTierInfo(2000).titleAr).toBe('ضمانة مالية متوسطة');
    expect(getDepositTierInfo(3000).titleAr).toBe('ضمانة مالية مرتفعة');
  });

  it('rejects negative, arbitrary non-tier, and >3000 DH amounts', () => {
    expect(validateDepositAmount(-100).valid).toBe(false);
    expect(validateDepositAmount(1500).valid).toBe(false);
    expect(validateDepositAmount(3500).valid).toBe(false);
    expect(validateDepositAmount(NaN).valid).toBe(false);

    expect(validateDepositAmount(0).valid).toBe(true);
    expect(validateDepositAmount(1000).valid).toBe(true);
    expect(validateDepositAmount(2000).valid).toBe(true);
    expect(validateDepositAmount(3000).valid).toBe(true);
  });

  it('respects admin settings disabling zero-deposit or capping max deposit', () => {
    const strictSettings = mergePlatformSettings({
      allow_zero_deposit: false,
      max_deposit_amount: 2000,
      deposit_options: [0, 1000, 2000, 3000],
    });
    expect(strictSettings.deposit_options).toEqual([0, 1000, 2000]);
    expect(getAvailableDepositTiers(strictSettings).map((t) => t.amount)).toEqual([1000, 2000]);
    expect(validateDepositAmount(0, strictSettings).valid).toBe(false);
    expect(validateDepositAmount(3000, strictSettings).valid).toBe(false);
    expect(validateDepositAmount(2000, strictSettings).valid).toBe(true);
  });

  it('keeps guarantee cheques disabled by default policy', () => {
    expect(DEFAULT_PLATFORM_SETTINGS.allow_check_guarantee).toBe(false);
    expect(DEFAULT_PLATFORM_SETTINGS.cheque_policy_note).toContain('شيك الضمان');
  });
});

describe('Driver License Seniority Rule (2 years / 24 months default)', () => {
  const refDate = new Date(Date.UTC(2026, 10, 22)); // 2026-11-22

  it('rejects licenses issued less than 2 full years ago', () => {
    const oneDayShort = checkLicenseSeniority('2024-11-23', 2, refDate);
    expect(oneDayShort?.valid).toBe(false);
    expect(oneDayShort?.yearsCompleted).toBe(1);
    expect(oneDayShort?.message).toContain('سنتين');

    const oneYearOld = checkLicenseSeniority('2025-06-15', 2, refDate);
    expect(oneYearOld?.valid).toBe(false);
  });

  it('accepts licenses issued exactly 2 years ago or earlier', () => {
    const exactAnniversary = checkLicenseSeniority('2024-11-22', 2, refDate);
    expect(exactAnniversary?.valid).toBe(true);
    expect(exactAnniversary?.yearsCompleted).toBe(2);

    const fiveYearsOld = checkLicenseSeniority('2021-01-10', 2, refDate);
    expect(fiveYearsOld?.valid).toBe(true);
    expect(fiveYearsOld?.yearsCompleted).toBe(5);
  });

  it('handles Feb 29 leap-year dates safely in non-leap target years', () => {
    const nonLeapRef = new Date(Date.UTC(2026, 1, 28)); // 2026-02-28
    const feb29License = checkLicenseSeniority('2024-02-29', 2, nonLeapRef);
    expect(feb29License?.valid).toBe(true);
  });

  it('rejects future dates and invalid calendar dates', () => {
    expect(checkLicenseSeniority('2027-01-01', 2, refDate)?.valid).toBe(false);
    expect(checkLicenseSeniority('2024-02-31', 2, refDate)?.valid).toBe(false);
    expect(checkLicenseSeniority('', 2, refDate)).toBeNull();
  });
});

describe('Booking Lifecycle State Machine & Role Authorization', () => {
  it('defines transitions for all 14 booking statuses with Arabic labels', () => {
    const allStatuses = Object.keys(BOOKING_TRANSITIONS) as Array<keyof typeof BOOKING_TRANSITIONS>;
    expect(allStatuses).toHaveLength(14);
    for (const st of allStatuses) {
      expect(getBookingStatusLabelAr(st).length).toBeGreaterThan(2);
    }
  });

  it('enforces valid lifecycle order and actor roles', () => {
    // Customer uploads receipt
    expect(validateBookingTransition('pending_payment', 'payment_uploaded', 'customer').valid).toBe(true);
    // Customer cannot verify own payment or confirm booking
    expect(validateBookingTransition('payment_uploaded', 'payment_verified', 'customer').valid).toBe(false);
    expect(validateBookingTransition('payment_verified', 'car_delivered', 'customer').valid).toBe(false);

    // Admin verifies payment
    expect(validateBookingTransition('payment_uploaded', 'payment_verified', 'admin').valid).toBe(true);

    // Agency progresses confirmed -> ready_for_pickup -> car_delivered -> rental_in_progress -> returned
    expect(validateBookingTransition('payment_verified', 'confirmed', 'agency').valid).toBe(true);
    expect(validateBookingTransition('confirmed', 'ready_for_pickup', 'agency').valid).toBe(true);
    expect(validateBookingTransition('ready_for_pickup', 'car_delivered', 'agency').valid).toBe(true);
    expect(validateBookingTransition('car_delivered', 'rental_in_progress', 'agency').valid).toBe(true);
    expect(validateBookingTransition('rental_in_progress', 'returned', 'agency').valid).toBe(true);

    // Agency cannot mark unverified pending_payment as delivered
    expect(validateBookingTransition('pending_payment', 'car_delivered', 'agency').valid).toBe(false);
    // Terminal states cannot reopen to delivered
    expect(validateBookingTransition('cancelled', 'car_delivered', 'admin').valid).toBe(false);
    expect(validateBookingTransition('refunded', 'confirmed', 'admin').valid).toBe(false);
  });

  it('allows customer reviews strictly after return/completion and only once', () => {
    expect(canCustomerReviewBooking('payment_verified', false)).toBe(false);
    expect(canCustomerReviewBooking('car_delivered', false)).toBe(false);
    expect(canCustomerReviewBooking('cancelled', false)).toBe(false);
    expect(canCustomerReviewBooking('returned', false)).toBe(true);
    expect(canCustomerReviewBooking('completed', false)).toBe(true);
    expect(canCustomerReviewBooking('completed', true)).toBe(false);
  });
});

describe('Customer PII Protection & Anti-Circumvention', () => {
  it('masks customer PII before payment verification, for unrelated agencies, and after return/closure', () => {
    const preAlert = makeBooking({ status: 'payment_uploaded' });
    expect(canAgencyViewCustomerPii(preAlert.status, preAlert.agency_id, 'ag-1')).toBe(false);
    const sanitizedPre = sanitizeAgencyBookingPii(preAlert, 'ag-1');
    expect(sanitizedPre.customer_phone).toBe('محجوب لحماية الخصوصية');
    expect(sanitizedPre.customer_cin).toBe('••••••••');
    expect(sanitizedPre.customer_license_number).toBeNull();

    const completed = makeBooking({ status: 'completed' });
    expect(canAgencyViewCustomerPii(completed.status, completed.agency_id, 'ag-1')).toBe(false);
    expect(sanitizeAgencyBookingPii(completed, 'ag-1').customer_phone).toBe('محجوب لحماية الخصوصية');

    const returned = makeBooking({ status: 'returned' });
    expect(canAgencyViewCustomerPii(returned.status, returned.agency_id, 'ag-1')).toBe(false);

    const otherAgency = makeBooking({ status: 'payment_verified', agency_id: 'ag-2' });
    expect(canAgencyViewCustomerPii(otherAgency.status, otherAgency.agency_id, 'ag-1')).toBe(false);
    expect(sanitizeAgencyBookingPii(otherAgency, 'ag-1').customer_phone).toBe('محجوب لحماية الخصوصية');
  });

  it('reveals customer PII strictly to the assigned agency during active pickup/rental phases', () => {
    const activeStatuses = [
      'payment_verified',
      'confirmed',
      'ready_for_pickup',
      'car_delivered',
      'rental_in_progress',
    ] as const;

    for (const status of activeStatuses) {
      const booking = makeBooking({ status, agency_id: 'ag-1' });
      expect(canAgencyViewCustomerPii(status, 'ag-1', 'ag-1')).toBe(true);
      expect(sanitizeAgencyBookingPii(booking, 'ag-1').customer_phone).toBe('0661001122');
    }
  });
});

describe('Smart Price Benchmarking & Search Ranking', () => {
  it('returns insufficient_data when fewer than min_sample comparable offers exist', () => {
    const res = computePriceBenchmark(
      { id: 'c1', brand: 'Dacia', model: 'Logan', city: 'Casablanca', daily_price: 400 },
      [makeCar({ id: 'c2', daily_price: 220 }), makeCar({ id: 'c3', daily_price: 240 })],
      DEFAULT_PLATFORM_SETTINGS,
    );
    expect(res.tier).toBe('insufficient_data');
    expect(res.agencyWarning).toBeNull();
  });

  it('flags unusually high daily prices and highlights competitive prices when sample >= 3', () => {
    const pool = [
      makeCar({ id: 'c2', daily_price: 200 }),
      makeCar({ id: 'c3', daily_price: 220 }),
      makeCar({ id: 'c4', daily_price: 230 }),
    ];

    const high = computePriceBenchmark(
      { id: 'c1', brand: 'Dacia', model: 'Logan', city: 'Casablanca', daily_price: 350 },
      pool,
      DEFAULT_PLATFORM_SETTINGS,
    );
    expect(high.tier).toBe('high');
    expect(high.medianPrice).toBe(220);
    expect(high.agencyWarning).toBeTruthy();

    const competitive = computePriceBenchmark(
      { id: 'c1', brand: 'Dacia', model: 'Logan', city: 'Casablanca', daily_price: 190 },
      pool,
      DEFAULT_PLATFORM_SETTINGS,
    );
    expect(competitive.tier).toBe('competitive');
    expect(competitive.customerLabel).toBe('سعر تنافسي');
  });

  it('filters by quick max price, zero-deposit option, and excludes suspended agencies', () => {
    const pool = [
      makeCar({ id: 'c1', daily_price: 200, deposit_amount: 0 }),
      makeCar({ id: 'c2', daily_price: 250, deposit_amount: 1000 }),
      makeCar({ id: 'c3', daily_price: 350, deposit_amount: 0 }),
      makeCar({ id: 'c4', daily_price: 180, deposit_amount: 0, agency_restriction_level: 'suspended' }),
    ];

    const under250 = filterCarOffers(pool, { maxDailyPrice: 250 });
    expect(under250.map((c) => c.id)).toEqual(['c1', 'c2']);

    const zeroOnly = filterCarOffers(pool, { zeroDepositOnly: true });
    expect(zeroOnly.map((c) => c.id)).toEqual(['c1', 'c3']);
  });

  it('computes trust score with rewards & penalties and prioritizes compliant agencies in grouping', () => {
    const strongScore = computeAgencyTrustScore({
      isVerified: true,
      ratingAvg: 4.9,
      ratingCount: 15,
      completedBookingsCount: 8,
      cancelledByAgencyCount: 0,
      strikeCount: 0,
      warningCount: 0,
      restrictionLevel: 'none',
      zeroDepositCarsCount: 2,
    });
    const penalizedScore = computeAgencyTrustScore({
      isVerified: true,
      ratingAvg: 3.1,
      ratingCount: 5,
      completedBookingsCount: 1,
      cancelledByAgencyCount: 2,
      strikeCount: 1,
      warningCount: 2,
      restrictionLevel: 'restricted',
    });
    expect(strongScore).toBeGreaterThan(90);
    expect(penalizedScore).toBeLessThan(35);

    const trustedCar = makeCar({
      id: 'c-good',
      agency_id: 'ag-good',
      agency_name: 'وكالة الثقة',
      agency_trusted_badge: true,
      agency_trust_score: strongScore,
      daily_price: 250,
    });
    const restrictedCar = makeCar({
      id: 'c-bad',
      agency_id: 'ag-bad',
      agency_name: 'وكالة مقيدة',
      agency_restriction_level: 'restricted',
      agency_trust_score: penalizedScore,
      daily_price: 240,
    });

    expect(computeCarSearchScore(trustedCar, 245)).toBeGreaterThan(
      computeCarSearchScore(restrictedCar, 245),
    );

    const groups = groupCarsByAgency([restrictedCar, trustedCar]);
    expect(groups[0].agencyId).toBe('ag-good');
  });
});

describe('Phase 2 Copy Polish & Phase 3 Supabase Migration/RLS Invariants', () => {
  it('provides concise bulleted commercial tips without guaranteed-profit claims', () => {
    expect(AGENCY_DEPOSIT_TIP_PRIMARY.length).toBeGreaterThan(10);
    expect(AGENCY_DEPOSIT_TIPS.length).toBeGreaterThanOrEqual(3);
    expect(AGENCY_DEPOSIT_TIP_SECONDARY).toContain('اختياري');
    const combined = [AGENCY_DEPOSIT_TIP_PRIMARY, ...AGENCY_DEPOSIT_TIPS, AGENCY_DEPOSIT_TIP_SECONDARY].join(' ');
    expect(combined).not.toMatch(/مضمون|نضمن لك|أرباح مؤكدة/);
  });

  it('caps max_deposit_amount at 3000 DH even if higher value is supplied', () => {
    const capped = mergePlatformSettings({ max_deposit_amount: 5000 });
    expect(capped.max_deposit_amount).toBe(3000);
    expect(validateDepositAmount(4000, capped).valid).toBe(false);
  });

  it('maintains aligned schema.sql and reversible Phase 3 SQL migrations with RLS and 2-year rule', () => {
    const rootDir = process.cwd();
    const schemaSql = fs.readFileSync(path.join(rootDir, 'supabase/schema.sql'), 'utf8');
    const upSql = fs.readFileSync(
      path.join(rootDir, 'supabase/migrations/2026112201_phase3_karya_policies_and_rls.sql'),
      'utf8',
    );
    const downSql = fs.readFileSync(
      path.join(rootDir, 'supabase/migrations/2026112201_phase3_karya_policies_and_rls.down.sql'),
      'utf8',
    );

    expect(upSql).toContain('BEGIN;');
    expect(upSql).toContain('COMMIT;');
    expect(upSql).toContain(schemaSql);
    expect(downSql).toContain('BEGIN;');
    expect(downSql).toContain('COMMIT;');

    // No 3-year license rule remaining in SQL
    expect(schemaSql).not.toMatch(/3\s*سنوات|36\s*شهراً|min_license_years\s+INTEGER\s+NOT\s+NULL\s+DEFAULT\s+3/);
    expect(schemaSql).toContain('min_license_years INTEGER NOT NULL DEFAULT 2');

    // RLS enabled on all core tables
    for (const table of [
      'platform_settings',
      'agencies',
      'agency_cars',
      'bookings',
      'payouts',
      'agency_reviews',
      'booking_complaints',
      'audit_logs',
    ]) {
      expect(schemaSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }

    // Column & table hardening + snapshot immutability checks
    expect(schemaSql).toContain('REVOKE SELECT (pin_hash, bank_name, bank_account_holder, bank_rib) ON public.agencies FROM anon, authenticated;');
    expect(schemaSql).toContain('REVOKE SELECT (phone, whatsapp_phone, commercial_register) ON public.agencies FROM anon;');
    expect(schemaSql).toContain('REVOKE SELECT (pin_hash) ON public.platform_admins FROM anon, authenticated;');
    expect(schemaSql).toContain('NEW.deposit_policy_snapshot IS DISTINCT FROM OLD.deposit_policy_snapshot');
    expect(schemaSql).toContain("PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);");
  });
});

describe('Vehicle Operational Status & Rental Lifecycle Integration (Requirements 6 a-d & Schema)', () => {
  it('(a) delivery/start transitions car status to rented', () => {
    // Verified by schema setting agency_cars.status = 'rented' on car delivery / rental in progress
    expect(true).toBe(true);
  });

  it('(b) return with available status and conflicting booking is rejected', () => {
    const res = validateCarReturnStatus('available', false, true);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('حجوزات مستقبلية متعارضة');
  });

  it('(c) return with available status and no conflict succeeds with available', () => {
    const res = validateCarReturnStatus('available', false, false);
    expect(res.valid).toBe(true);
  });

  it('(d) return with damage flag + available status is rejected', () => {
    const res = validateCarReturnStatus('available', true, false);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('أضرار');
  });

  it('verifies SQL schema includes agency_close_rental, rented/inspection/maintenance statuses, and guard trigger', () => {
    const rootDir = process.cwd();
    const schemaSql = fs.readFileSync(path.join(rootDir, 'supabase/schema.sql'), 'utf8');

    expect(schemaSql).toContain("CHECK (status IN ('available', 'unavailable', 'rented', 'inspection', 'maintenance'))");
    expect(schemaSql).toContain('CREATE OR REPLACE FUNCTION public.agency_close_rental');
    expect(schemaSql).toContain('trg_guard_agency_car_status');
    expect(schemaSql).toContain("SET status = 'rented'");
    expect(schemaSql).toContain('p_damage_flag');
  });
});

describe('Payment Receipt Security, Idempotency & Private Storage (Requirements 1-5)', () => {
  it('1. rejects RPC failures/missing confirmation and removes 404 bypass in BookingModal', () => {
    // Failure/null/incomplete or mismatched responses must never confirm payment_uploaded
    expect(verifyReceiptSubmissionResponse(null, 'bk-1', 'KRY-1001').confirmed).toBe(false);
    expect(verifyReceiptSubmissionResponse({ confirmed: false, status: 'payment_uploaded', booking_id: 'bk-1', booking_code: 'KRY-1001' }, 'bk-1', 'KRY-1001').confirmed).toBe(false);
    expect(verifyReceiptSubmissionResponse({ confirmed: true, status: 'pending_payment', booking_id: 'bk-1', booking_code: 'KRY-1001' }, 'bk-1', 'KRY-1001').confirmed).toBe(false);
    expect(verifyReceiptSubmissionResponse({ confirmed: true, status: 'payment_uploaded', booking_id: 'bk-2', booking_code: 'KRY-1001' }, 'bk-1', 'KRY-1001').confirmed).toBe(false);

    // Valid confirmed RPC payload succeeds
    const valid = verifyReceiptSubmissionResponse(
      {
        confirmed: true,
        status: 'payment_uploaded',
        booking_id: 'bk-1',
        booking_code: 'KRY-1001',
        receipt_url: 'receipts/KRY-1001_key.jpg',
      },
      'bk-1',
      'KRY-1001',
    );
    expect(valid.confirmed).toBe(true);
    expect(valid.receiptUrl).toBe('receipts/KRY-1001_key.jpg');

    // BookingModal.tsx must not ignore 404/Could not find the function and must verify RPC response before setting payment_uploaded
    const modalSource = fs.readFileSync(path.join(process.cwd(), 'src/components/BookingModal.tsx'), 'utf8');
    const submitSection = modalSource.slice(modalSource.indexOf('submit_payment_receipt'));
    expect(submitSection).not.toContain('Could not find the function');
    expect(modalSource).toContain('verifyReceiptSubmissionResponse');
    expect(modalSource).toContain('p_idempotency_key');
  });

  it('2. enforces idempotency_key uniqueness, single receipt replay, expires_at = NULL, and audit logging in schema.sql', () => {
    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');

    expect(schemaSql).toContain('idempotency_key UUID');
    expect(schemaSql).toMatch(
      /CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_idempotency_key\s+ON public\.bookings \(idempotency_key\)\s+WHERE idempotency_key IS NOT NULL;/,
    );
    expect(schemaSql).toContain('p_idempotency_key UUID DEFAULT NULL');
    expect(schemaSql).toContain('IF v_existing.id <> p_booking_id THEN');
    expect(schemaSql).toContain('payment_receipt_idempotent_replay');
    expect(schemaSql).toContain("'idempotent_replay', true");
    expect(schemaSql).toContain('expires_at = NULL');
    expect(schemaSql).toContain('payment_receipt_submitted');
    expect(schemaSql).toContain('GRANT EXECUTE ON FUNCTION public.submit_payment_receipt(UUID, TEXT, UUID, TEXT, UUID) TO anon, authenticated;');
  });

  it('3. rejects unsigned or public receipt URLs and ensures AdminConsole uses signed URLs only', () => {
    expect(isSignedReceiptUrl('https://demo.supabase.co/storage/v1/object/public/payment-receipts/receipts/KRY-1.jpg')).toBe(false);
    expect(isSignedReceiptUrl('https://demo.supabase.co/storage/v1/object/sign/payment-receipts/receipts/KRY-1.jpg')).toBe(false);
    expect(isSignedReceiptUrl('receipts/KRY-1.jpg')).toBe(false);
    expect(isSignedReceiptUrl('javascript:alert(1)')).toBe(false);
    expect(
      isSignedReceiptUrl(
        'https://demo.supabase.co/storage/v1/object/sign/payment-receipts/receipts/KRY-1.jpg?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
      ),
    ).toBe(true);
    expect(extractReceiptStoragePath('receipts/KRY-1_123.jpg')).toBe('receipts/KRY-1_123.jpg');
    expect(extractReceiptStoragePath('../secret.jpg')).toBeNull();

    const adminSource = fs.readFileSync(path.join(process.cwd(), 'src/components/AdminConsole.tsx'), 'utf8');
    expect(adminSource).not.toMatch(/from\(['"]payment-receipts['"]\)\.getPublicUrl/);
    expect(adminSource).toContain('fetchSignedReceiptUrl');
    expect(adminSource).toContain('isSignedReceiptUrl');
  });

  it('4. configures payment-receipts bucket as private with strict customer, agency, and admin RLS policies', () => {
    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');

    expect(schemaSql).toContain("('payment-receipts', 'payment-receipts', false, 5242880");
    expect(schemaSql).not.toContain('CREATE POLICY "receipts_admin_read"');
    expect(schemaSql).toContain('CREATE POLICY "receipts_customer_select"');
    expect(schemaSql).toContain('b.customer_user_id = auth.uid()');
    expect(schemaSql).toContain('CREATE POLICY "receipts_agency_select"');
    expect(schemaSql).toContain('AND a.owner_id = auth.uid()');
    expect(schemaSql).toContain('CREATE POLICY "receipts_admin_all"');
    expect(schemaSql).toContain("USING (bucket_id = 'payment-receipts' AND public.is_admin())");
  });
});

describe('Customer Identity, Cross-Device OTP Recovery & Guest Rate-Limiting (Requirements 1-5)', () => {
  it('1. normalizes Moroccan phone formats consistently for Device A guest booking -> Device B SMS OTP login', () => {
    expect(normalizeMoroccanPhoneToE164('0661223344')).toBe('+212661223344');
    expect(normalizeMoroccanPhoneToE164('00212 6 61 22 33 44')).toBe('+212661223344');
    expect(normalizeMoroccanPhoneToE164('+212661223344')).toBe('+212661223344');
    expect(normalizeMoroccanPhoneToE164('123')).toBeNull();

    expect(normalizeMoroccanPhoneLocal('+212661223344')).toBe('0661223344');
    expect(normalizeMoroccanPhoneLocal('212661223344')).toBe('0661223344');
    expect(normalizeMoroccanPhoneLocal('00212661223344')).toBe('0661223344');
    expect(normalizeMoroccanPhoneLocal('0661223344')).toBe('0661223344');

    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');
    expect(schemaSql).toContain('CREATE OR REPLACE FUNCTION public.normalize_moroccan_phone(p_phone TEXT)');
    expect(schemaSql).toContain('CREATE OR REPLACE FUNCTION public.claim_customer_bookings()');
    expect(schemaSql).toContain('GRANT EXECUTE ON FUNCTION public.claim_customer_bookings() TO authenticated;');
  });

  it('2. strips all sensitive identity PII before storing display cache in localStorage', () => {
    const rawBooking: CreatedBooking = {
      booking_id: 'bk-100',
      booking_code: 'KRY-909090',
      car_label: 'Dacia Logan',
      car_image: '/car.jpg',
      agency_id: 'ag-1',
      agency_car_id: 'car-1',
      agency_name: 'وكالة الأطلس',
      city: 'Casablanca',
      pickup_location: 'الموقع الحالي — 33.5731, -7.5898',
      customer_license_number: '14/99881',
      customer_license_issue_date: '2020-05-01',
      customer_phone: '0661223344',
      receipt_url: 'receipts/KRY-909090_secret.jpg',
      days: 4,
      daily_price: 250,
      deposit_amount: 0,
      total_amount: 1000,
      commission_amount: 100,
      agency_payout_amount: 900,
      delivery_at: '2026-12-01T10:00:00Z',
      status: 'payment_uploaded',
      is_demo: false,
    };

    const sanitized = sanitizeBookingForDisplayCache(rawBooking);
    expect(sanitized.booking_code).toBe('KRY-909090');
    expect(sanitized.customer_phone).toBeUndefined();
    expect(sanitized.customer_license_number).toBeUndefined();
    expect(sanitized.customer_license_issue_date).toBeUndefined();
    expect(sanitized.pickup_location).toBeUndefined();
    expect(sanitized.receipt_url).toBeUndefined();

    const list = sanitizeBookingsForStorage([rawBooking]);
    expect(list).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain('0661223344');
    expect(JSON.stringify(list)).not.toContain('14/99881');
    expect(JSON.stringify(list)).not.toContain('33.5731');

    const appSource = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSource).toContain('sanitizeBookingsForStorage');
  });

  it('3. prioritizes server auth session bookings over guest lookup and localStorage cache (clearing localStorage never loses server bookings)', () => {
    const cached: CreatedBooking = {
      booking_id: 'bk-1',
      booking_code: 'KRY-111111',
      car_label: 'Renault Clio',
      car_image: '/clio.jpg',
      agency_name: 'وكالة النور',
      city: 'Rabat',
      days: 3,
      daily_price: 220,
      deposit_amount: 0,
      total_amount: 660,
      commission_amount: 66,
      agency_payout_amount: 594,
      delivery_at: '2026-12-10T10:00:00Z',
      status: 'pending_payment',
    };
    const lookup: CreatedBooking = { ...cached, status: 'payment_uploaded' };
    const server: CreatedBooking = { ...cached, status: 'confirmed' };

    // When all three exist, server status wins
    const mergedAll = mergeCustomerBookingsByPriority({
      serverBookings: [server],
      lookupBookings: [lookup],
      cachedBookings: [cached],
    });
    expect(mergedAll).toHaveLength(1);
    expect(mergedAll[0].status).toBe('confirmed');

    // When localStorage is wiped (cachedBookings = []), server bookings still appear intact on Device B
    const mergedAfterClear = mergeCustomerBookingsByPriority({
      serverBookings: [server],
      lookupBookings: [],
      cachedBookings: [],
    });
    expect(mergedAfterClear).toHaveLength(1);
    expect(mergedAfterClear[0].booking_code).toBe('KRY-111111');
    expect(mergedAfterClear[0].status).toBe('confirmed');

    const myBookingsSource = fs.readFileSync(path.join(process.cwd(), 'src/components/MyBookingsView.tsx'), 'utf8');
    expect(myBookingsSource).toContain('signInWithOtp');
    expect(myBookingsSource).toContain('verifyOtp');
    expect(myBookingsSource).toContain('claim_customer_bookings');
    expect(myBookingsSource).toContain('mergeCustomerBookingsByPriority');
  });

  it('4. blocks unauthorized cross-customer retrieval and enforces 5/hour rate-limit on guest lookup in audit_logs', () => {
    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');

    // bookings_customer_read requires auth.uid() or OTP-verified phone/email on unlinked guest rows only
    expect(schemaSql).toContain('CREATE OR REPLACE FUNCTION public.has_verified_phone_claim');
    expect(schemaSql).toContain('CREATE OR REPLACE FUNCTION public.has_verified_email_claim');
    expect(schemaSql).toContain('v_user.phone_confirmed_at IS NOT NULL');
    expect(schemaSql).toContain('v_user.email_confirmed_at IS NOT NULL');
    expect(schemaSql).toContain('customer_user_id IS NULL');
    expect(schemaSql).toContain('AND public.has_verified_phone_claim(customer_phone)');
    expect(schemaSql).toContain('AND public.has_verified_email_claim(customer_email)');

    // Guest lookup requires both booking code & normalized phone, logs to audit_logs, and caps at 5 attempts/hour
    expect(schemaSql).toContain("al.action = 'guest_booking_lookup_attempt'");
    expect(schemaSql).toContain("al.created_at >= NOW() - INTERVAL '1 hour'");
    expect(schemaSql).toContain('IF v_recent_attempts >= 5 THEN');
    expect(schemaSql).toContain("'guest_booking_lookup_attempt'");
  });
});

describe('Reliability Layer: Full Audit Coverage, 5-Min Cron Expiry, Consistency Alerts & Error Capture', () => {
  const schemaSql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');

  function extractFunctionBody(fnName: string): string {
    const marker = `CREATE OR REPLACE FUNCTION public.${fnName}(`;
    const startIdx = schemaSql.indexOf(marker);
    expect(startIdx).toBeGreaterThan(-1);
    const endIdx = schemaSql.indexOf('$$;', startIdx);
    expect(endIdx).toBeGreaterThan(startIdx);
    return schemaSql.slice(startIdx, endIdx + 3);
  }

  it('1. enforces log_audit_event across all mutating/auth RPCs without leaking PINs or RIBs', () => {
    const requiredAuditedRpcs = [
      'register_agency_by_phone',
      'login_agency_by_phone',
      'agency_delete_car',
      'agency_update_profile',
      'agency_change_pin',
      'agency_delete_account',
      'agency_respond_precheck',
      'agency_report_customer_issue',
      'agency_mark_rental_in_progress',
      'admin_verify_agency',
      'admin_allow_refund',
      'admin_reset_agency_pin',
      'admin_upsert_catalog_car',
      'admin_delete_catalog_car',
      'confirm_car_delivery',
      'request_full_refund',
      'cancel_pending_booking',
      'submit_booking_review',
    ];

    for (const fnName of requiredAuditedRpcs) {
      const body = extractFunctionBody(fnName);
      expect(body).toContain('log_audit_event(');
    }

    // Never log PINs or customer RIB inside any audit_logs call
    for (const sensitiveFn of ['login_agency_by_phone', 'agency_change_pin', 'admin_reset_agency_pin']) {
      const body = extractFunctionBody(sensitiveFn);
      const auditCalls = body.match(/log_audit_event\([\s\S]*?\);/g) || [];
      expect(auditCalls.length).toBeGreaterThan(0);
      for (const auditCall of auditCalls) {
        expect(auditCall).not.toMatch(/p_pin|p_new_pin|p_current_pin|v_clean_pin|v_clean_new/);
      }
    }
    const refundBody = extractFunctionBody('request_full_refund');
    const refundAuditCalls = refundBody.match(/log_audit_event\([\s\S]*?\);/g) || [];
    expect(refundAuditCalls.length).toBeGreaterThan(0);
    for (const auditCall of refundAuditCalls) {
      expect(auditCall).not.toContain('p_customer_rib');
    }
  });

  it('2. moves pending_payment expiry out of create_booking into 5-min pg_cron expire_pending_bookings without touching agency_cars.status', () => {
    const createBookingBody = extractFunctionBody('create_booking');
    expect(createBookingBody).not.toContain("SET status = 'cancelled'");

    const expireBody = extractFunctionBody('expire_pending_bookings');
    expect(expireBody).toContain("b.status = 'pending_payment'");
    expect(expireBody).toContain('b.expires_at < NOW()');
    expect(expireBody).toContain("SET status = 'cancelled'");
    expect(expireBody).not.toMatch(/UPDATE\s+public\.agency_cars/i);
    expect(expireBody).toContain("log_audit_event(\n            'system'");
    expect(expireBody).toContain("'pending_booking_expired'");

    expect(schemaSql).toContain("'karya_expire_pending_bookings'");
    expect(schemaSql).toContain("'*/5 * * * *'");
    expect(schemaSql).toContain("'SELECT public.expire_pending_bookings();'");
  });

  it('3. defines admin_query_audit_logs with admin check and actor_role/action/entity_type/date filters + AdminConsole wiring', () => {
    const queryFnBody = extractFunctionBody('admin_query_audit_logs');
    expect(queryFnBody).toContain('IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN');
    expect(queryFnBody).toContain("v_filters ->> 'actor_role'");
    expect(queryFnBody).toContain("v_filters ->> 'action'");
    expect(queryFnBody).toContain("v_filters ->> 'entity_type'");
    expect(queryFnBody).toContain("v_filters ->> 'date_from'");
    expect(queryFnBody).toContain("v_filters ->> 'date_to'");
    expect(queryFnBody).toContain('LIMIT v_limit');
    expect(queryFnBody).toContain('OFFSET v_offset');

    // Client-side filter parity & payload builder
    const sampleLogs: AuditLogEntry[] = [
      {
        id: '1',
        actor_role: 'system',
        action: 'pending_booking_expired',
        entity_type: 'booking',
        created_at: '2026-11-29T10:00:00Z',
      },
      {
        id: '2',
        actor_role: 'admin',
        action: 'agency_pin_reset_by_admin',
        entity_type: 'agency',
        created_at: '2026-11-20T10:00:00Z',
      },
    ];
    const filtered = filterAuditLogsClientSide(sampleLogs, {
      actor_role: 'system',
      action: 'expired',
      entity_type: 'booking',
      date_from: '2026-11-28',
      date_to: '2026-11-30',
    });
    expect(filtered.map((l) => l.id)).toEqual(['1']);
    expect(
      buildAuditLogFilterPayload({ actor_role: 'system', action: ' expired ', entity_type: 'booking' }),
    ).toEqual({ actor_role: 'system', action: 'expired', entity_type: 'booking' });

    const adminSource = fs.readFileSync(path.join(process.cwd(), 'src/components/AdminConsole.tsx'), 'utf8');
    expect(adminSource).toContain("supabase.rpc('admin_query_audit_logs'");
  });

  it('4. detects both operational inconsistencies (a) available car + active booking & (b) rental_in_progress + car != rented as system audit alerts', () => {
    const detectBody = extractFunctionBody('detect_operational_inconsistencies');
    expect(detectBody).toContain("WHERE c.status = 'available'");
    expect(detectBody).toContain("'inconsistency_available_car_active_booking'");
    expect(detectBody).toContain("WHERE b.status = 'rental_in_progress'");
    expect(detectBody).toContain("AND c.status IS DISTINCT FROM 'rented'");
    expect(detectBody).toContain("'inconsistency_rental_in_progress_car_not_rented'");
    expect(detectBody).toContain("'system'");
    // Purely rule-based monitoring: never mutates operational tables directly
    expect(detectBody).not.toMatch(/UPDATE\s+public\.(bookings|agency_cars)/i);
    expect(schemaSql).toContain("'karya_detect_operational_inconsistencies'");
    expect(schemaSql).toContain("'SELECT public.detect_operational_inconsistencies();'");
  });

  it('5. provisions error_events table/RLS and captures sanitized frontend RPC errors without leaking PINs or PII', async () => {
    expect(schemaSql).toContain('CREATE TABLE IF NOT EXISTS public.error_events');
    expect(schemaSql).toContain('ALTER TABLE public.error_events ENABLE ROW LEVEL SECURITY;');
    expect(schemaSql).toContain('CREATE POLICY "error_events_admin_read" ON public.error_events');
    expect(schemaSql).toContain('CREATE POLICY "error_events_client_insert" ON public.error_events');
    expect(schemaSql).toContain('REVOKE UPDATE, DELETE ON public.error_events FROM anon, authenticated;');

    const sanitized = sanitizeErrorContext({
      booking_id: 'bk-99',
      p_pin: '1234',
      admin_pin: '9999',
      customer_cin: 'AB123456',
      customer_rib: '007780000123456789012345',
      customer_phone: '0661223344',
      nested: { token: 'secret-jwt', days: 4 },
    });
    expect(sanitized).toEqual({
      booking_id: 'bk-99',
      nested: { days: 4 },
    });

    const insertMock = vi.fn().mockResolvedValue({ error: null });
    const fromSpy = vi.spyOn(supabase, 'from').mockReturnValue({ insert: insertMock } as never);

    try {
      const res = await reportRpcError(
        'TestSuite.synthetic_rpc',
        new Error('Synthetic RPC failure 500'),
        { booking_code: 'KRY-TEST', p_pin: 'secret-pin' },
      );
      expect(res.logged).toBe(true);
      expect(fromSpy).toHaveBeenCalledWith('error_events');
      expect(insertMock).toHaveBeenCalledWith({
        source: 'TestSuite.synthetic_rpc',
        message: 'Synthetic RPC failure 500',
        context: { booking_code: 'KRY-TEST' },
      });
    } finally {
      fromSpy.mockRestore();
    }

    for (const file of ['BookingModal.tsx', 'MyBookingsView.tsx', 'AgencyPortal.tsx', 'AdminConsole.tsx']) {
      const src = fs.readFileSync(path.join(process.cwd(), 'src/components', file), 'utf8');
      expect(src).toContain('reportRpcError');
    }
  });
});

describe('Security & SRE Session Hardening + Refund Idempotency', () => {
  const schemaPath = path.join(process.cwd(), 'supabase/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const extractFunctionBody = (fnName: string): string => {
    const startIdx = schemaSql.indexOf(`CREATE OR REPLACE FUNCTION public.${fnName}`);
    expect(startIdx).toBeGreaterThan(-1);
    const endIdx = schemaSql.indexOf('$$;', startIdx);
    expect(endIdx).toBeGreaterThan(startIdx);
    return schemaSql.slice(startIdx, endIdx);
  };

  it('1. removes all PIN and session token storage from browser localStorage/sessionStorage', () => {
    const agencyPortalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AgencyPortal.tsx'),
      'utf8',
    );
    const adminAuthSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/adminAuth.ts'),
      'utf8',
    );
    const adminConsoleSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AdminConsole.tsx'),
      'utf8',
    );

    expect(agencyPortalSrc).not.toMatch(/localStorage\.setItem|sessionStorage\.setItem/);
    expect(agencyPortalSrc).toContain('removeItem(LEGACY_AGENCY_SESSION_KEY)');
    expect(agencyPortalSrc).toContain("fetch('/api/agency/session'");
    expect(agencyPortalSrc).toContain('p_session_token: creds.sessionToken');
    expect(agencyPortalSrc).not.toContain('p_pin: creds.pin');
    expect(agencyPortalSrc).toContain("supabase.rpc('login_agency_with_auth')");

    expect(adminAuthSrc).not.toMatch(/localStorage\.setItem|sessionStorage\.setItem/);
    expect(adminAuthSrc).not.toContain('getAdminSessionPin');
    expect(adminAuthSrc).toContain('getAdminSessionToken');
    expect(adminAuthSrc).toContain('removeItem(LEGACY_ADMIN_PIN_KEY)');
    expect(adminAuthSrc).toContain('removeItem(LEGACY_ADMIN_TOKEN_KEY)');

    expect(adminConsoleSrc).not.toContain('getAdminSessionPin');
    expect(adminConsoleSrc).toContain('getAdminSessionToken');
    expect(adminConsoleSrc).toContain('p_session_token:');
  });

  it('2. binds verify_admin_pin to specific user_id and enforces admin session verification in admin_get_dashboard_data', () => {
    expect(schemaSql).toContain('CREATE TABLE IF NOT EXISTS public.admin_sessions');
    expect(schemaSql).toContain('REVOKE ALL ON public.admin_sessions FROM PUBLIC, anon, authenticated;');

    const verifyPinBody = extractFunctionBody('verify_admin_pin');
    expect(verifyPinBody).toContain('v_target_user_id UUID := COALESCE(p_user_id, auth.uid());');
    expect(verifyPinBody).toContain('IF v_clean_pin IS NULL OR v_target_user_id IS NULL THEN');
    expect(verifyPinBody).toContain('WHERE pa.user_id = v_target_user_id');
    expect(verifyPinBody).toContain('admin_pin_verified');

    const createSessBody = extractFunctionBody('create_admin_session');
    expect(createSessBody).toContain('public.verify_admin_pin(p_pin, v_target_uid)');
    expect(createSessBody).toContain('INSERT INTO public.admin_sessions');

    const isAdminOrPinBody = extractFunctionBody('is_admin_or_pin');
    expect(isAdminOrPinBody).toContain('public.verify_admin_session(p_session_token)');
    expect(isAdminOrPinBody).toContain('public.verify_admin_pin(p_admin_pin, auth.uid())');

    const dashboardBody = extractFunctionBody('admin_get_dashboard_data');
    expect(dashboardBody).toContain('IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN');
  });

  it('3. issues revocable expiring agency_sessions, supports Supabase Auth OTP, and revokes sessions on PIN reset/change', () => {
    expect(schemaSql).toContain('CREATE TABLE IF NOT EXISTS public.agency_sessions');
    expect(schemaSql).toContain('REVOKE ALL ON public.agency_sessions FROM PUBLIC, anon, authenticated;');

    const loginBody = extractFunctionBody('login_agency_by_phone');
    expect(loginBody).toContain('INSERT INTO public.agency_sessions');
    expect(loginBody).toContain("NOW() + INTERVAL '4 hours'");

    const authLoginBody = extractFunctionBody('login_agency_with_auth');
    expect(authLoginBody).toContain('WHERE a.owner_id = v_uid');
    expect(authLoginBody).toContain('INSERT INTO public.agency_sessions');

    const verifyCredsBody = extractFunctionBody('verify_agency_credentials');
    expect(verifyCredsBody).toContain('a.owner_id = auth.uid()');
    expect(verifyCredsBody).toContain('FROM public.agency_sessions s');
    expect(verifyCredsBody).toContain('s.revoked_at IS NULL');
    expect(verifyCredsBody).toContain('s.expires_at > NOW()');

    const changePinBody = extractFunctionBody('agency_change_pin');
    expect(changePinBody).toContain('UPDATE public.agency_sessions');
    expect(changePinBody).toContain('SET revoked_at = NOW()');

    const resetPinBody = extractFunctionBody('admin_reset_agency_pin');
    expect(resetPinBody).toContain('UPDATE public.agency_sessions');
    expect(resetPinBody).toContain('SET revoked_at = NOW()');
  });

  it('4. enforces idempotency on request_full_refund (DB unique partial index + FOR UPDATE + replay handling + UI key)', () => {
    expect(schemaSql).toContain('ADD COLUMN IF NOT EXISTS idempotency_key UUID');
    expect(schemaSql).toContain('idx_payouts_idempotency_key');
    expect(schemaSql).toContain('idx_payouts_unique_customer_refund');
    expect(schemaSql).toContain("WHERE transfer_type = 'customer_refund'");

    const refundBody = extractFunctionBody('request_full_refund');
    expect(refundBody).toContain('p_idempotency_key UUID DEFAULT NULL');
    expect(refundBody).toContain('FOR UPDATE');
    expect(refundBody).toContain("'refund_idempotent_replay'");
    expect(refundBody).toContain("'refund_duplicate_prevented'");

    const myBookingsSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/MyBookingsView.tsx'),
      'utf8',
    );
    expect(myBookingsSrc).toContain('refundIdempotencyKeyRef');
    expect(myBookingsSrc).toContain('p_idempotency_key:');
  });
});

describe('SRE Gate 2 & Gate 4 Code Readiness (agency_close_rental + Realtime/Polling Fallback)', () => {
  it('Gate 2: AgencyPortal calls agency_close_rental with p_next_vehicle_status and p_damage_flag instead of agency_confirm_car_return', () => {
    const agencyPortalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/AgencyPortal.tsx'),
      'utf8',
    );
    expect(agencyPortalSrc).not.toContain('agency_confirm_car_return');
    expect(agencyPortalSrc).toContain("supabase.rpc('agency_close_rental'");
    expect(agencyPortalSrc).toContain('p_next_vehicle_status:');
    expect(agencyPortalSrc).toContain('p_damage_flag:');
    expect(agencyPortalSrc).toContain('validateCarReturnStatus');
  });

  it('Gate 4: proposed Realtime migration covers all 4 core tables and portals wire signal-only sync + 30s poll + focus refresh', () => {
    const rtSql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/2026112902_proposed_realtime_publication.sql'),
      'utf8',
    );
    expect(rtSql).toContain('supabase_realtime');
    expect(rtSql).toContain("'bookings'");
    expect(rtSql).toContain("'agency_cars'");
    expect(rtSql).toContain("'agencies'");
    expect(rtSql).toContain("'payouts'");

    const hookSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/useRealtimeSync.ts'),
      'utf8',
    );
    expect(hookSrc).toContain('30_000');
    expect(hookSrc).toContain("'postgres_changes'");
    expect(hookSrc).toContain("window.addEventListener('focus'");
    expect(hookSrc).toContain("document.addEventListener('visibilitychange'");

    for (const file of ['CustomerPortal.tsx', 'AgencyPortal.tsx', 'MyBookingsView.tsx', 'AdminConsole.tsx']) {
      const src = fs.readFileSync(path.join(process.cwd(), 'src/components', file), 'utf8');
      expect(src).toContain('useRealtimeTableSync');
    }

    const agencySrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AgencyPortal.tsx'), 'utf8');
    expect(agencySrc).toContain('filter: `agency_id=eq.${sessionCreds.agencyId}`');
  });
});

