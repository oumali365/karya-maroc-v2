-- ============================================================================
-- Karya SQL Test Suite: 05_test_platform_invariants_and_rpcs.sql
-- Platform Invariants, Car Deposit Policy, Catalog Limits & Public RPC Grants
-- ============================================================================
BEGIN;

-- Test 1: Verify platform_settings table constraints and bounds
DO $$
DECLARE
    v_invalid_deposit_caught BOOLEAN := false;
    v_invalid_license_caught BOOLEAN := false;
BEGIN
    -- 1.1 Ensure settings row 1 exists
    ASSERT EXISTS (SELECT 1 FROM public.platform_settings WHERE id = 1),
        'Test 1.1 Failed: Singleton row (id = 1) must exist in platform_settings';

    -- 1.2 Test max_deposit_amount upper bound (<= 3000)
    BEGIN
        UPDATE public.platform_settings
        SET max_deposit_amount = 5000.00
        WHERE id = 1;
    EXCEPTION
        WHEN check_violation THEN
            v_invalid_deposit_caught := true;
    END;
    ASSERT v_invalid_deposit_caught,
        'Test 1.2 Failed: max_deposit_amount > 3000 must violate check constraint';

    -- 1.3 Test min_license_years bounds (>= 1 and <= 10)
    BEGIN
        UPDATE public.platform_settings
        SET min_license_years = 0
        WHERE id = 1;
    EXCEPTION
        WHEN check_violation THEN
            v_invalid_license_caught := true;
    END;
    ASSERT v_invalid_license_caught,
        'Test 1.3 Failed: min_license_years < 1 must violate check constraint';
END $$;

-- Test 2: Verify car deposit enforcement trigger (trg_enforce_car_deposit_policy)
DO $$
DECLARE
    v_agency_id UUID;
    v_car_id UUID;
    v_invalid_tier_caught BOOLEAN := false;
BEGIN
    INSERT INTO public.agencies (name, phone, city, verification_status)
    VALUES ('وكالة اختبار سياسة الضمانة', '0666112233', 'Casablanca', 'verified')
    RETURNING id INTO v_agency_id;

    -- 2.1 Valid tiers (0, 1000, 2000, 3000 DH) succeed
    INSERT INTO public.agency_cars (
        agency_id, brand, model, daily_price, deposit_amount, city, status, primary_image_url
    )
    VALUES
        (v_agency_id, 'Dacia', 'Logan', 250.00, 0, 'Casablanca', 'available', 'https://example.com/c1.jpg'),
        (v_agency_id, 'Renault', 'Clio', 280.00, 1000, 'Casablanca', 'available', 'https://example.com/c2.jpg'),
        (v_agency_id, 'Hyundai', 'Accent', 300.00, 2000, 'Casablanca', 'available', 'https://example.com/c3.jpg'),
        (v_agency_id, 'Volkswagen', 'Golf', 400.00, 3000, 'Casablanca', 'available', 'https://example.com/c4.jpg');

    -- 2.2 Invalid non-tier deposit (e.g., 1500 DH) is REJECTED by trigger
    BEGIN
        INSERT INTO public.agency_cars (
            agency_id, brand, model, daily_price, deposit_amount, city, status, primary_image_url
        )
        VALUES (
            v_agency_id, 'Fiat', '500', 250.00, 1500, 'Casablanca', 'available', 'https://example.com/c5.jpg'
        );
    EXCEPTION
        WHEN OTHERS THEN
            v_invalid_tier_caught := true;
    END;

    ASSERT v_invalid_tier_caught,
        'Test 2.2 Failed: Non-standard deposit (1500 DH) must be rejected by trg_enforce_car_deposit_policy';
END $$;

-- Test 3: Verify central catalog limit trigger (trg_car_catalog_max_limit: 50 models max)
DO $$
DECLARE
    v_current_count INTEGER;
    i INTEGER;
    v_limit_caught BOOLEAN := false;
BEGIN
    SELECT COUNT(*) INTO v_current_count FROM public.car_catalog;

    -- Seed up to 50 items temporarily in this transaction
    FOR i IN (v_current_count + 1)..50 LOOP
        INSERT INTO public.car_catalog (
            brand, model, category, default_daily_price, transmission, fuel_type, seats
        )
        VALUES (
            'BrandTest', format('Model-%s', i), 'economy', 250, 'manual', 'diesel', 5
        );
    END LOOP;

    -- Attempting to insert the 51st model MUST raise exception
    BEGIN
        INSERT INTO public.car_catalog (
            brand, model, category, default_daily_price, transmission, fuel_type, seats
        )
        VALUES (
            'BrandTest', 'Model-Overflow-51', 'economy', 250, 'manual', 'diesel', 5
        );
    EXCEPTION
        WHEN OTHERS THEN
            v_limit_caught := true;
    END;

    ASSERT v_limit_caught,
        'Test 3 Failed: Catalog limit trigger must reject insertions exceeding 50 models';
END $$;

-- Test 4: Verify booking rental duration check constraint (3 to 90 days)
DO $$
DECLARE
    v_agency_id UUID;
    v_car_id UUID;
    v_under_min_caught BOOLEAN := false;
    v_over_max_caught BOOLEAN := false;
    v_delivery TIMESTAMPTZ := '2026-12-01 10:00:00+00';
BEGIN
    INSERT INTO public.agencies (name, phone, city, verification_status)
    VALUES ('وكالة اختبار مدة الكراء', '0677112233', 'Fes', 'verified')
    RETURNING id INTO v_agency_id;

    INSERT INTO public.agency_cars (
        agency_id, brand, model, daily_price, deposit_amount, city, status, primary_image_url
    )
    VALUES (
        v_agency_id, 'Dacia', 'Sandero', 230.00, 0, 'Fes', 'available', 'https://example.com/s1.jpg'
    )
    RETURNING id INTO v_car_id;

    -- 4.1 Less than 3 days (2 days) must fail check constraint
    BEGIN
        INSERT INTO public.bookings (
            booking_code, agency_car_id, agency_id,
            customer_name, customer_cin, customer_phone,
            days, daily_price, deposit_amount,
            delivery_at, return_at,
            total_amount, commission_rate, commission_amount, agency_payout_amount,
            status
        )
        VALUES (
            'KRY-DUR-01', v_car_id, v_agency_id,
            'زبون اليومين', 'GG112233', '0677112233',
            2, 230.00, 0,
            v_delivery, v_delivery + INTERVAL '2 days',
            460.00, 0.10, 46.00, 414.00,
            'pending_payment'
        );
    EXCEPTION
        WHEN check_violation THEN
            v_under_min_caught := true;
    END;
    ASSERT v_under_min_caught,
        'Test 4.1 Failed: Booking with days < 3 must violate bookings_days_check constraint';

    -- 4.2 More than 90 days (91 days) must fail check constraint
    BEGIN
        INSERT INTO public.bookings (
            booking_code, agency_car_id, agency_id,
            customer_name, customer_cin, customer_phone,
            days, daily_price, deposit_amount,
            delivery_at, return_at,
            total_amount, commission_rate, commission_amount, agency_payout_amount,
            status
        )
        VALUES (
            'KRY-DUR-02', v_car_id, v_agency_id,
            'زبون 91 يوم', 'GG445566', '0677222233',
            91, 230.00, 0,
            v_delivery, v_delivery + INTERVAL '91 days',
            20930.00, 0.10, 2093.00, 18837.00,
            'pending_payment'
        );
    EXCEPTION
        WHEN check_violation THEN
            v_over_max_caught := true;
    END;
    ASSERT v_over_max_caught,
        'Test 4.2 Failed: Booking with days > 90 must violate bookings_days_check constraint';
END $$;

-- Test 5: Verify public and customer RPC execution privileges
DO $$
BEGIN
    -- Public discovery & booking RPCs granted to anon, authenticated, and service_role
    ASSERT has_function_privilege('anon', 'public.get_platform_settings()', 'execute'),
        'Test 5.1 Failed: get_platform_settings must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.get_nearby_cars(text,double precision,double precision,double precision,timestamptz,integer)', 'execute'),
        'Test 5.2 Failed: get_nearby_cars must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.create_booking(uuid,text,text,text,integer,timestamptz,uuid,text,text,text,date,text,text)', 'execute'),
        'Test 5.3 Failed: create_booking must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.submit_payment_receipt(uuid,text,uuid,text,text)', 'execute'),
        'Test 5.4 Failed: submit_payment_receipt must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.cancel_pending_booking(uuid,text)', 'execute'),
        'Test 5.5 Failed: cancel_pending_booking must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.get_customer_booking_by_phone(text,text)', 'execute'),
        'Test 5.6 Failed: get_customer_booking_by_phone must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.get_customer_bookings_by_token(text)', 'execute'),
        'Test 5.7 Failed: get_customer_bookings_by_token must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.request_full_refund(uuid,text,text,text,text,text)', 'execute'),
        'Test 5.8 Failed: request_full_refund must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.submit_booking_review(uuid,text,text,integer,text)', 'execute'),
        'Test 5.9 Failed: submit_booking_review must be executable by anon';

    ASSERT has_function_privilege('anon', 'public.submit_booking_complaint(uuid,text,text,text,text,text)', 'execute'),
        'Test 5.10 Failed: submit_booking_complaint must be executable by anon';
END $$;

ROLLBACK;
