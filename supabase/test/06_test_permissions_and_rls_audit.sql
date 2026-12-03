-- ============================================================================
-- Karya SQL Test Suite: 06_test_permissions_and_rls_audit.sql (Track A: T1..T6)
-- Audits Migration 0010 zero-trust function grants, table/column privileges,
-- SECURITY DEFINER search_path hardening, MyBookingsView explicit-column safety,
-- and anon customer RPC execution.
-- ============================================================================
BEGIN;

-- ============================================================================
-- T1: Allowlist Audit for ALL non-trigger SECURITY DEFINER functions in public
-- ============================================================================
DO $$
DECLARE
    v_unexpected_public TEXT[];
    v_unexpected_anon TEXT[];
    v_unexpected_auth TEXT[];
    v_public_anon_allowlist TEXT[] := ARRAY[
        'public.is_admin()',
        'public.get_platform_settings()',
        'public.get_nearby_cars(text, double precision, double precision, double precision, timestamp with time zone, integer)',
        'public.create_booking(uuid, text, text, text, integer, timestamp with time zone, uuid, text, text, text, date, text, text)',
        'public.submit_payment_receipt(uuid, text, uuid, text, text, text, text, text)',
        'public.cancel_pending_booking(uuid, text)',
        'public.get_customer_booking_by_phone(text, text)',
        'public.get_customer_bookings_by_token(text)',
        'public.request_full_refund(uuid, text, text, text, text, text)',
        'public.submit_booking_review(uuid, text, text, integer, text)',
        'public.submit_booking_complaint(uuid, text, text, text, text, text)'
    ];
    v_auth_allowlist TEXT[] := ARRAY[
        'public.is_admin()',
        'public.get_agency_verification_status(uuid)',
        'public.get_platform_settings()',
        'public.get_nearby_cars(text, double precision, double precision, double precision, timestamp with time zone, integer)',
        'public.create_booking(uuid, text, text, text, integer, timestamp with time zone, uuid, text, text, text, date, text, text)',
        'public.submit_payment_receipt(uuid, text, uuid, text, text, text, text, text)',
        'public.cancel_pending_booking(uuid, text)',
        'public.get_customer_booking_by_phone(text, text)',
        'public.get_customer_bookings_by_token(text)',
        'public.request_full_refund(uuid, text, text, text, text, text)',
        'public.submit_booking_review(uuid, text, text, integer, text)',
        'public.submit_booking_complaint(uuid, text, text, text, text, text)'
    ];
BEGIN
    SELECT array_agg(format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
    INTO v_unexpected_public
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef IS TRUE
      AND p.prorettype <> 'pg_catalog.trigger'::regtype
      AND has_function_privilege('PUBLIC', p.oid, 'execute')
      AND NOT (format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) = ANY(v_public_anon_allowlist));

    ASSERT v_unexpected_public IS NULL,
        format('T1.a Failed: Unexpected SECURITY DEFINER functions executable by PUBLIC: %s', array_to_string(v_unexpected_public, ', '));

    SELECT array_agg(format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
    INTO v_unexpected_anon
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef IS TRUE
      AND p.prorettype <> 'pg_catalog.trigger'::regtype
      AND has_function_privilege('anon', p.oid, 'execute')
      AND NOT (format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) = ANY(v_public_anon_allowlist));

    ASSERT v_unexpected_anon IS NULL,
        format('T1.b Failed: Unexpected SECURITY DEFINER functions executable by anon: %s', array_to_string(v_unexpected_anon, ', '));

    SELECT array_agg(format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
    INTO v_unexpected_auth
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef IS TRUE
      AND p.prorettype <> 'pg_catalog.trigger'::regtype
      AND has_function_privilege('authenticated', p.oid, 'execute')
      AND NOT (format('%s.%s(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) = ANY(v_auth_allowlist));

    ASSERT v_unexpected_auth IS NULL,
        format('T1.c Failed: Unexpected SECURITY DEFINER functions executable by authenticated: %s', array_to_string(v_unexpected_auth, ', '));

    -- Verify RLS helper functions retain required grants
    ASSERT has_function_privilege('anon', 'public.is_admin()', 'execute'),
        'T1.d Failed: anon requires EXECUTE on public.is_admin() for RLS policies';
    ASSERT has_function_privilege('authenticated', 'public.is_admin()', 'execute'),
        'T1.e Failed: authenticated requires EXECUTE on public.is_admin() for RLS policies';
    ASSERT NOT has_function_privilege('anon', 'public.get_agency_verification_status(uuid)', 'execute'),
        'T1.f Failed: anon must NOT execute get_agency_verification_status(uuid)';
    ASSERT has_function_privilege('authenticated', 'public.get_agency_verification_status(uuid)', 'execute'),
        'T1.g Failed: authenticated requires EXECUTE on get_agency_verification_status(uuid)';
END $$;

-- ============================================================================
-- T2: Exhaustive service_role-only verification for 16 admin_*, 16 agency_*,
--     6 agency auth/session helpers, and 9 internal/cron/metrics functions
-- ============================================================================
DO $$
DECLARE
    v_service_only_sigs TEXT[] := ARRAY[
        -- 16 admin_* functions
        'public.admin_get_dashboard_data(text)',
        'public.admin_verify_payment(uuid, text, text)',
        'public.admin_verify_agency(uuid, text, text)',
        'public.admin_update_platform_settings(jsonb, text)',
        'public.admin_manage_agency_perks(uuid, boolean, integer, numeric, text, boolean, text)',
        'public.admin_handle_complaint(uuid, text, text, text)',
        'public.admin_reassign_booking(uuid, uuid, text)',
        'public.admin_allow_refund(uuid, text)',
        'public.admin_reset_agency_pin(uuid, text, text)',
        'public.admin_mark_payout_sent(uuid, text, text, text)',
        'public.admin_upsert_catalog_car(text, text, text, integer, text, text, text, text)',
        'public.admin_delete_catalog_car(uuid, text)',
        'public.admin_reject_payment(uuid, text, text)',
        'public.admin_resolve_dispute(uuid, text, numeric, text, text)',
        'public.admin_upsert_platform_bank(uuid, text, text, text, text, text, text, text, integer, boolean, text)',
        'public.admin_toggle_platform_bank(uuid, boolean, text)',
        -- 6 agency auth/session functions
        'public.create_agency_session(uuid, integer)',
        'public.verify_agency_session_token(text)',
        'public.revoke_agency_session(text)',
        'public.verify_agency_credentials(uuid, text, text)',
        'public.register_agency_by_phone(text, text, text, text, double precision, double precision, boolean)',
        'public.login_agency_by_phone(text, text)',
        -- 16 agency_* functions
        'public.agency_get_cars(uuid, text, text)',
        'public.agency_add_catalog_car(uuid, text, uuid, text, text, text, text, text, numeric, integer, integer, text, numeric, text)',
        'public.agency_update_car(uuid, text, uuid, numeric, text, numeric, text)',
        'public.agency_delete_car(uuid, text, uuid, text)',
        'public.agency_update_profile(uuid, text, text, text, text, double precision, double precision, text, text)',
        'public.agency_change_pin(uuid, text, text, text)',
        'public.agency_delete_account(uuid, text, text)',
        'public.agency_get_bookings(uuid, text, text)',
        'public.agency_respond_precheck(uuid, text, uuid, text, text, text)',
        'public.agency_confirm_booking(uuid, text, uuid, text, text)',
        'public.agency_reject_booking(uuid, text, uuid, text, text)',
        'public.agency_mark_ready_for_pickup(uuid, text, uuid, text)',
        'public.agency_report_customer_issue(uuid, text, uuid, text, text, text)',
        'public.agency_confirm_car_delivery(uuid, text, uuid, jsonb, text)',
        'public.agency_mark_rental_in_progress(uuid, text, uuid, text)',
        'public.agency_confirm_car_return(uuid, text, uuid, jsonb, boolean, text)',
        -- 9 internal/cron/metrics functions
        'public.log_audit_event(text, text, text, text, text, jsonb, text)',
        'public.recalculate_agency_trust_score(uuid)',
        'public.verify_admin_pin(text)',
        'public.is_admin_or_pin(text)',
        'public.transition_booking_status(uuid, text, text, text, text, text)',
        'public.settle_booking_internal(uuid, numeric, numeric)',
        'public.expire_stale_pending_bookings(integer)',
        'public.auto_complete_returned_bookings(integer)',
        'public.get_operational_metrics()'
    ];
    v_sig TEXT;
BEGIN
    FOREACH v_sig IN ARRAY v_service_only_sigs LOOP
        ASSERT NOT has_function_privilege('PUBLIC', v_sig, 'execute'),
            format('T2.a Failed: PUBLIC must NOT execute %s', v_sig);
        ASSERT NOT has_function_privilege('anon', v_sig, 'execute'),
            format('T2.b Failed: anon must NOT execute %s', v_sig);
        ASSERT NOT has_function_privilege('authenticated', v_sig, 'execute'),
            format('T2.c Failed: authenticated must NOT execute %s', v_sig);
        ASSERT has_function_privilege('service_role', v_sig, 'execute'),
            format('T2.d Failed: service_role MUST execute %s', v_sig);
    END LOOP;
END $$;

-- ============================================================================
-- T3: Table & Column Privilege Matrix across ALL 15 tables
-- ============================================================================
DO $$
DECLARE
    v_all_tables TEXT[] := ARRAY[
        'cities', 'platform_admins', 'platform_banks', 'platform_settings',
        'agencies', 'agency_sessions', 'car_catalog', 'agency_cars',
        'bookings', 'booking_status_history', 'idempotency_keys', 'payouts',
        'agency_reviews', 'booking_complaints', 'audit_logs'
    ];
    v_anon_no_select TEXT[] := ARRAY[
        'platform_admins', 'agency_sessions', 'bookings', 'booking_status_history',
        'idempotency_keys', 'payouts', 'booking_complaints', 'audit_logs'
    ];
    v_t TEXT;
BEGIN
    -- Zero direct INSERT/UPDATE/DELETE for anon & authenticated on every table
    FOREACH v_t IN ARRAY v_all_tables LOOP
        ASSERT NOT has_table_privilege('anon', 'public.' || v_t, 'insert'),
            format('T3.1.a Failed: anon must NOT INSERT on %s', v_t);
        ASSERT NOT has_table_privilege('anon', 'public.' || v_t, 'update'),
            format('T3.1.b Failed: anon must NOT UPDATE on %s', v_t);
        ASSERT NOT has_table_privilege('anon', 'public.' || v_t, 'delete'),
            format('T3.1.c Failed: anon must NOT DELETE on %s', v_t);
        ASSERT NOT has_table_privilege('authenticated', 'public.' || v_t, 'insert'),
            format('T3.1.d Failed: authenticated must NOT INSERT on %s', v_t);
        ASSERT NOT has_table_privilege('authenticated', 'public.' || v_t, 'update'),
            format('T3.1.e Failed: authenticated must NOT UPDATE on %s', v_t);
        ASSERT NOT has_table_privilege('authenticated', 'public.' || v_t, 'delete'),
            format('T3.1.f Failed: authenticated must NOT DELETE on %s', v_t);
        ASSERT has_table_privilege('service_role', 'public.' || v_t, 'select, insert, update, delete'),
            format('T3.1.g Failed: service_role must have full privileges on %s', v_t);
    END LOOP;

    FOREACH v_t IN ARRAY v_anon_no_select LOOP
        ASSERT NOT has_table_privilege('anon', 'public.' || v_t, 'select'),
            format('T3.2 Failed: anon must NOT have SELECT on %s', v_t);
    END LOOP;

    -- Sensitive columns denied even after table-level grants
    ASSERT NOT has_column_privilege('authenticated', 'public.bookings', 'customer_refund_rib', 'select'),
        'T3.3.a Failed: authenticated must NOT select bookings.customer_refund_rib';
    ASSERT NOT has_column_privilege('authenticated', 'public.bookings', 'customer_access_token_hash', 'select'),
        'T3.3.b Failed: authenticated must NOT select bookings.customer_access_token_hash';
    ASSERT NOT has_column_privilege('authenticated', 'public.payouts', 'recipient_rib', 'select'),
        'T3.3.c Failed: authenticated must NOT select payouts.recipient_rib';
    ASSERT NOT has_column_privilege('authenticated', 'public.platform_admins', 'pin_hash', 'select'),
        'T3.3.d Failed: authenticated must NOT select platform_admins.pin_hash';

    -- Safe columns used by MyBookingsView remain accessible to authenticated
    ASSERT has_column_privilege('authenticated', 'public.bookings', 'booking_code', 'select'),
        'T3.4.a Failed: authenticated requires SELECT on bookings.booking_code';
    ASSERT has_column_privilege('authenticated', 'public.bookings', 'customer_phone', 'select'),
        'T3.4.b Failed: authenticated requires SELECT on bookings.customer_phone';
    ASSERT has_column_privilege('authenticated', 'public.bookings', 'selected_bank_code', 'select'),
        'T3.4.c Failed: authenticated requires SELECT on bookings.selected_bank_code';
    ASSERT has_column_privilege('authenticated', 'public.bookings', 'created_at', 'select'),
        'T3.4.d Failed: authenticated requires SELECT on bookings.created_at';
END $$;

-- ============================================================================
-- T4: search_path Audit for ALL SECURITY DEFINER functions in public
-- ============================================================================
DO $$
DECLARE
    v_missing_sp TEXT[];
    v_unsafe_pgtemp TEXT[];
BEGIN
    SELECT array_agg(format('%s(%s)', p.proname, pg_get_function_identity_arguments(p.oid)))
    INTO v_missing_sp
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef IS TRUE
      AND NOT EXISTS (
          SELECT 1
          FROM unnest(COALESCE(p.proconfig, ARRAY[]::TEXT[])) cfg
          WHERE cfg LIKE 'search_path=%'
      );

    ASSERT v_missing_sp IS NULL,
        format('T4.a Failed: SECURITY DEFINER functions missing explicit search_path: %s', array_to_string(v_missing_sp, ', '));

    SELECT array_agg(format('%s(%s)', p.proname, pg_get_function_identity_arguments(p.oid)))
    INTO v_unsafe_pgtemp
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef IS TRUE
      AND EXISTS (
          SELECT 1
          FROM unnest(COALESCE(p.proconfig, ARRAY[]::TEXT[])) cfg
          WHERE cfg LIKE 'search_path=%' AND cfg ILIKE '%pg_temp%'
      );

    ASSERT v_unsafe_pgtemp IS NULL,
        format('T4.b Failed: SECURITY DEFINER functions must not include pg_temp in search_path: %s', array_to_string(v_unsafe_pgtemp, ', '));
END $$;

-- ============================================================================
-- T5: Runtime Role Simulation (authenticated MyBookingsView + tenant isolation + anon)
-- ============================================================================
DO $$
DECLARE
    v_catalog_id UUID;
    v_agency_id UUID;
    v_car_id UUID;
    v_bank_id UUID;
    v_cust_a UUID := '11111111-1111-4111-8111-111111111111'::UUID;
    v_cust_b UUID := '22222222-2222-4222-8222-222222222222'::UUID;
    v_count INTEGER;
    v_err_state TEXT;
BEGIN
    INSERT INTO auth.users (id, email)
    VALUES (v_cust_a, 'cust-a-t5@karya.test'), (v_cust_b, 'cust-b-t5@karya.test')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.cities (slug, name_ar, name_fr, latitude, longitude, is_active)
    VALUES ('t5-city', 'مدينة T5', 'T5 City', 33.5731, -7.5898, true)
    ON CONFLICT (slug) DO NOTHING;

    INSERT INTO public.platform_banks (code, short_name, display_name_ar, account_holder_name, rib, is_active)
    VALUES ('T5BANK', 'T5', 'بنك T5', 'Karya SARL', '000000000000000000000005', true)
    RETURNING id INTO v_bank_id;

    INSERT INTO public.car_catalog (brand, model, category, seats, default_fuel, default_transmission)
    VALUES ('T5Brand', 'T5Model', 'Économique', 5, 'diesel', 'manual')
    RETURNING id INTO v_catalog_id;

    INSERT INTO public.agencies (name, phone, city, verification_status)
    VALUES ('وكالة T5', '0661000095', 't5-city', 'verified')
    RETURNING id INTO v_agency_id;

    INSERT INTO public.agency_cars (agency_id, catalog_id, brand, model, daily_price, deposit_amount, city, status)
    VALUES (v_agency_id, v_catalog_id, 'T5Brand', 'T5Model', 250, 0, 't5-city', 'available')
    RETURNING id INTO v_car_id;

    INSERT INTO public.bookings (
        booking_code, agency_car_id, agency_id, customer_user_id,
        customer_name, customer_cin, customer_phone,
        days, daily_price, deposit_amount, delivery_at, return_at,
        total_amount, commission_rate, commission_amount, agency_payout_amount,
        platform_bank_id, status
    ) VALUES
    (
        'KRY-T5-A', v_car_id, v_agency_id, v_cust_a,
        'زبون أ', 'AA100001', '0661000001',
        3, 250, 0, NOW() + INTERVAL '10 days', NOW() + INTERVAL '13 days',
        750, 0.1000, 75, 675, v_bank_id, 'pending_payment'
    ),
    (
        'KRY-T5-B', v_car_id, v_agency_id, v_cust_b,
        'زبون ب', 'BB200002', '0661000002',
        3, 250, 0, NOW() + INTERVAL '20 days', NOW() + INTERVAL '23 days',
        750, 0.1000, 75, 675, v_bank_id, 'pending_payment'
    );

    -- Simulate authenticated Customer A
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cust_a::TEXT, 'role', 'authenticated')::TEXT, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    -- Explicit safe column query matching MyBookingsView succeeds & respects tenant isolation
    SELECT COUNT(*) INTO v_count
    FROM public.bookings b
    LEFT JOIN public.agencies a ON a.id = b.agency_id
    LEFT JOIN public.agency_cars c ON c.id = b.agency_car_id
    WHERE b.booking_code IN ('KRY-T5-A', 'KRY-T5-B');

    ASSERT v_count = 1,
        format('T5.1 Failed: Authenticated Customer A expected 1 isolated booking, got %s', v_count);

    -- Wildcard SELECT * must fail with insufficient_privilege (42501)
    BEGIN
        PERFORM COUNT(*) FROM public.bookings;
        RAISE EXCEPTION 'T5.2 Expected insufficient_privilege on SELECT * FROM public.bookings';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;

    -- Direct UPDATE on agencies must fail with insufficient_privilege
    BEGIN
        UPDATE public.agencies SET trust_score = 100 WHERE id = v_agency_id;
        RAISE EXCEPTION 'T5.3 Expected insufficient_privilege on direct UPDATE public.agencies';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;

    EXECUTE 'RESET ROLE';

    -- Simulate anon read checks
    PERFORM set_config('request.jwt.claims', '', true);
    EXECUTE 'SET LOCAL ROLE anon';

    SELECT COUNT(*) INTO v_count FROM public.platform_banks WHERE id = v_bank_id AND is_active = true;
    ASSERT v_count = 1, 'T5.4 Failed: anon must be able to read active platform_banks';

    SELECT COUNT(*) INTO v_count FROM public.car_catalog WHERE id = v_catalog_id;
    ASSERT v_count = 1, 'T5.5 Failed: anon must be able to read car_catalog';

    BEGIN
        PERFORM id FROM public.bookings LIMIT 1;
        RAISE EXCEPTION 'T5.6 Expected insufficient_privilege for anon SELECT on public.bookings';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;

    EXECUTE 'RESET ROLE';
END $$;

-- ============================================================================
-- T6: Runtime anon Customer RPC Lifecycle (proves internal SECURITY DEFINER
--     calls to log_audit_event / transition_booking_status / trust recalculation
--     continue working after revoking direct EXECUTE from PUBLIC/anon)
-- ============================================================================
DO $$
DECLARE
    v_catalog_id UUID;
    v_agency_id UUID;
    v_car_id UUID;
    v_bank_id UUID;
    v_created JSONB;
    v_receipt_res JSONB;
    v_review_res JSONB;
    v_booking_id UUID;
    v_booking_code TEXT;
BEGIN
    INSERT INTO public.platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.cities (slug, name_ar, name_fr, latitude, longitude, is_active)
    VALUES ('t6-city', 'مدينة T6', 'T6 City', 33.5731, -7.5898, true)
    ON CONFLICT (slug) DO NOTHING;

    INSERT INTO public.platform_banks (code, short_name, display_name_ar, account_holder_name, rib, is_active)
    VALUES ('T6BANK', 'T6', 'بنك T6', 'Karya SARL', '000000000000000000000006', true)
    RETURNING id INTO v_bank_id;

    INSERT INTO public.car_catalog (brand, model, category, seats, default_fuel, default_transmission)
    VALUES ('T6Brand', 'T6Model', 'Économique', 5, 'diesel', 'manual')
    RETURNING id INTO v_catalog_id;

    INSERT INTO public.agencies (name, phone, city, verification_status)
    VALUES ('وكالة T6', '0661000096', 't6-city', 'verified')
    RETURNING id INTO v_agency_id;

    INSERT INTO public.agency_cars (agency_id, catalog_id, brand, model, daily_price, deposit_amount, city, status)
    VALUES (v_agency_id, v_catalog_id, 'T6Brand', 'T6Model', 300, 0, 't6-city', 'available')
    RETURNING id INTO v_car_id;

    PERFORM set_config('request.jwt.claims', '', true);
    EXECUTE 'SET LOCAL ROLE anon';

    SELECT public.create_booking(
        v_car_id,
        'زبون T6',
        'T6CIN99',
        '0661000099',
        3,
        NOW() + INTERVAL '14 days',
        v_bank_id,
        NULL,
        NULL,
        'T6-LIC-1',
        '2020-01-01'::DATE,
        'الدار البيضاء',
        't6-create-idem-1'
    ) INTO v_created;

    v_booking_id := (v_created ->> 'booking_id')::UUID;
    v_booking_code := v_created ->> 'booking_code';

    ASSERT v_booking_id IS NOT NULL AND v_booking_code IS NOT NULL,
        'T6.1 Failed: anon create_booking must succeed and invoke internal log_audit_event safely';

    SELECT public.submit_payment_receipt(
        v_booking_id,
        v_booking_code,
        v_bank_id,
        't6/receipt.jpg',
        't6-receipt-idem-1',
        'T6-REF-1001',
        'زبون T6',
        'bank_transfer'
    ) INTO v_receipt_res;

    ASSERT (v_receipt_res ->> 'status') = 'payment_uploaded',
        'T6.2 Failed: anon submit_payment_receipt must transition booking via internal transition_booking_status';

    EXECUTE 'RESET ROLE';

    -- Complete booking via service/superuser to test anon submit_booking_review -> recalculate_agency_trust_score
    PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);
    UPDATE public.bookings SET status = 'completed' WHERE id = v_booking_id;
    PERFORM set_config('karya.allow_internal_booking_mutation', 'off', true);

    EXECUTE 'SET LOCAL ROLE anon';
    SELECT public.submit_booking_review(
        v_booking_id,
        v_booking_code,
        '0661000099',
        5,
        'تجربة ممتازة'
    ) INTO v_review_res;
    EXECUTE 'RESET ROLE';

    ASSERT (v_review_res ->> 'ok')::BOOLEAN IS TRUE,
        'T6.3 Failed: anon submit_booking_review must succeed and invoke recalculate_agency_trust_score internally';
END $$;

ROLLBACK;
