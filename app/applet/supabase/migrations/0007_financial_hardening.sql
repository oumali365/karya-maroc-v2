-- ============================================================================
-- Karya Migration 0007: Financial & Accounting Hardening
-- Implements transfer reference deduplication, channel flexibility, admin receipt rejection,
-- payout reference enforcement, unified settlement, and dispute resolution equations.
-- ============================================================================
BEGIN;

-- 1. BOOKINGS & PAYOUTS ENHANCEMENTS
ALTER TABLE public.bookings
    ADD COLUMN IF NOT EXISTS transfer_reference TEXT,
    ADD COLUMN IF NOT EXISTS sender_account_name TEXT,
    ADD COLUMN IF NOT EXISTS transfer_channel_type TEXT NOT NULL DEFAULT 'bank',
    ADD COLUMN IF NOT EXISTS payment_rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS settled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS retained_commission_amount NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(10,2);

-- Unique partial index for transfer reference deduplication per bank/channel
CREATE UNIQUE INDEX IF NOT EXISTS uniq_booking_bank_transfer_ref
    ON public.bookings (platform_bank_id, UPPER(TRIM(transfer_reference)))
    WHERE transfer_reference IS NOT NULL
      AND TRIM(transfer_reference) <> ''
      AND status NOT IN ('cancelled', 'rejected');

-- Settlement equation constraint: retained + refunded = commission_amount when settled
ALTER TABLE public.bookings
    DROP CONSTRAINT IF EXISTS bookings_settlement_equation_check;

ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_settlement_equation_check
    CHECK (settled_at IS NULL OR (COALESCE(retained_commission_amount, 0) + COALESCE(refunded_amount, 0) = commission_amount));

-- Platform banks channel type support
ALTER TABLE public.platform_banks
    ADD COLUMN IF NOT EXISTS channel_type TEXT NOT NULL DEFAULT 'bank';

-- Revoke direct select on sensitive RIB columns from anon/authenticated
REVOKE SELECT (customer_refund_rib) ON public.bookings FROM anon, authenticated;
REVOKE SELECT (recipient_rib) ON public.payouts FROM anon, authenticated;

-- 2. UNIFIED SETTLEMENT INTERNAL FUNCTION
CREATE OR REPLACE FUNCTION public.settle_booking_internal(
    p_booking_id UUID,
    p_retained_amount NUMERIC(10,2),
    p_refunded_amount NUMERIC(10,2)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking public.bookings;
BEGIN
    SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود للتسوية المحاسبية';
    END IF;

    IF ABS((COALESCE(p_retained_amount, 0) + COALESCE(p_refunded_amount, 0)) - v_booking.commission_amount) > 0.01 THEN
        RAISE EXCEPTION 'معادلة الحفظ المحاسبي غير متطابقة: المجموع المحتفظ به والمسترجع يجب أن يساوي عمولة العربون (10٪).';
    END IF;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);

    UPDATE public.bookings
    SET
        settled_at = NOW(),
        retained_commission_amount = p_retained_amount,
        refunded_amount = p_refunded_amount,
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'off', true);
END;
$$;

-- 3. SUBMIT PAYMENT RECEIPT (Updated with optional transfer reference & sender account)
CREATE OR REPLACE FUNCTION public.submit_payment_receipt(
    p_booking_id UUID,
    p_booking_code TEXT,
    p_platform_bank_id UUID,
    p_receipt_url TEXT,
    p_idempotency_key TEXT DEFAULT NULL,
    p_transfer_reference TEXT DEFAULT NULL,
    p_sender_account_name TEXT DEFAULT NULL,
    p_transfer_channel_type TEXT DEFAULT 'bank'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_bank RECORD;
    v_booking public.bookings;
    v_clean_path TEXT := TRIM(COALESCE(p_receipt_url, ''));
    v_clean_code TEXT := UPPER(TRIM(COALESCE(p_booking_code, '')));
    v_clean_idem TEXT := NULLIF(TRIM(COALESCE(p_idempotency_key, '')), '');
    v_clean_ref TEXT := NULLIF(TRIM(COALESCE(p_transfer_reference, '')), '');
    v_clean_sender TEXT := NULLIF(TRIM(COALESCE(p_sender_account_name, '')), '');
BEGIN
    IF v_clean_path = '' OR v_clean_path LIKE '..%' OR v_clean_path NOT LIKE ('receipts/' || v_clean_code || '%') THEN
        RAISE EXCEPTION 'مسار وصل التحويل البنكي غير صالح أو لا يطابق رمز الحجز.';
    END IF;

    IF v_clean_idem IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.idempotency_keys
        WHERE scope = 'submit_payment_receipt' AND idempotency_key = v_clean_idem AND expires_at > NOW()
    ) THEN
        RETURN true;
    END IF;

    SELECT * INTO v_bank
    FROM public.platform_banks
    WHERE id = p_platform_bank_id AND is_active = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البنك أو قناة الأداء المختارة غير متاحة';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id
      AND UPPER(TRIM(booking_code)) = v_clean_code
      AND status IN ('pending_payment', 'payment_uploaded', 'rejected')
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود أو لا يمكن تعديل وصل الدفع في هذه المرحلة';
    END IF;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);

    UPDATE public.bookings
    SET
        platform_bank_id = v_bank.id,
        selected_bank_code = v_bank.code,
        receipt_url = v_clean_path,
        receipt_uploaded_at = NOW(),
        transfer_reference = v_clean_ref,
        sender_account_name = v_clean_sender,
        transfer_channel_type = COALESCE(p_transfer_channel_type, 'bank'),
        payment_rejection_reason = NULL,
        expires_at = NULL,
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'off', true);

    IF v_booking.status IN ('pending_payment', 'rejected') THEN
        PERFORM public.transition_booking_status(
            p_booking_id,
            'payment_uploaded',
            'customer',
            v_booking.customer_phone,
            'إرفاق وصل التحويل البنكي أو مرجع الأداء لتأكيد الحجز'
        );
    END IF;

    IF v_clean_idem IS NOT NULL THEN
        INSERT INTO public.idempotency_keys (scope, idempotency_key, response_json)
        VALUES ('submit_payment_receipt', v_clean_idem, jsonb_build_object('ok', true))
        ON CONFLICT (scope, idempotency_key) DO NOTHING;
    END IF;

    RETURN true;
END;
$$;

-- 4. ADMIN REJECT PAYMENT RECEIPT
CREATE OR REPLACE FUNCTION public.admin_reject_payment(
    p_booking_id UUID,
    p_reason TEXT,
    p_admin_pin TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking public.bookings;
    v_clean_reason TEXT := TRIM(COALESCE(p_reason, ''));
BEGIN
    IF v_clean_reason = '' THEN
        RAISE EXCEPTION 'سبب رفض وصل الدفع إلزامي';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND status = 'payment_uploaded'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود أو ليس في حالة وصل مرفوع بانتظار التحقق';
    END IF;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);

    UPDATE public.bookings
    SET
        payment_rejection_reason = v_clean_reason,
        expires_at = NOW() + INTERVAL '24 hours',
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'off', true);

    PERFORM public.transition_booking_status(
        p_booking_id,
        'pending_payment',
        'admin',
        NULL,
        'رفض وصل التحويل إدارياً: ' || v_clean_reason
    );

    INSERT INTO public.audit_logs (actor_type, actor_identifier, action, details)
    VALUES ('admin', 'system_admin', 'admin_reject_payment', jsonb_build_object('booking_id', p_booking_id, 'reason', v_clean_reason));

    RETURN true;
END;
$$;

-- 5. ADMIN RESOLVE DISPUTE
CREATE OR REPLACE FUNCTION public.admin_resolve_dispute(
    p_booking_id UUID,
    p_resolution TEXT, -- 'resolved_agency', 'resolved_customer', 'resolved_split'
    p_refund_amount NUMERIC(10,2) DEFAULT 0,
    p_reason TEXT DEFAULT NULL,
    p_admin_pin TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking public.bookings;
    v_clean_res TEXT := LOWER(TRIM(COALESCE(p_resolution, '')));
    v_refund NUMERIC(10,2) := GREATEST(0, COALESCE(p_refund_amount, 0));
    v_retained NUMERIC(10,2);
BEGIN
    IF v_clean_res NOT IN ('resolved_agency', 'resolved_customer', 'resolved_split') THEN
        RAISE EXCEPTION 'نوع حسم النزاع غير صالح';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND status = 'disputed'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود أو ليس في حالة نزاع قائمة';
    END IF;

    IF v_clean_res = 'resolved_agency' THEN
        v_retained := v_booking.commission_amount;
        v_refund := 0;
        PERFORM public.settle_booking_internal(p_booking_id, v_retained, v_refund);
        PERFORM public.transition_booking_status(
            p_booking_id,
            'completed',
            'admin',
            NULL,
            'حسم النزاع لصالح الوكالة: ' || COALESCE(p_reason, 'تم الاعتماد إدارياً')
        );
    ELSIF v_clean_res = 'resolved_customer' THEN
        v_refund := v_booking.commission_amount;
        v_retained := 0;
        INSERT INTO public.payouts (booking_id, agency_id, amount, status, recipient_name, recipient_rib)
        VALUES (
            p_booking_id,
            v_booking.agency_id,
            v_refund,
            'pending',
            v_booking.customer_name,
            COALESCE(v_booking.customer_refund_rib, 'غير متوفر')
        );
        PERFORM public.transition_booking_status(
            p_booking_id,
            'refund_requested',
            'admin',
            NULL,
            'حسم النزاع لصالح العميل باسترداد كامل العربون: ' || COALESCE(p_reason, 'استرداد إداري')
        );
    ELSIF v_clean_res = 'resolved_split' THEN
        IF v_refund >= v_booking.commission_amount THEN
            RAISE EXCEPTION 'مبلغ الاسترداد المقترح يجب أن يكون أقل من إجمالي العربون في حسم التقسيم';
        END IF;
        v_retained := v_booking.commission_amount - v_refund;
        INSERT INTO public.payouts (booking_id, agency_id, amount, status, recipient_name, recipient_rib)
        VALUES (
            p_booking_id,
            v_booking.agency_id,
            v_refund,
            'pending',
            v_booking.customer_name,
            COALESCE(v_booking.customer_refund_rib, 'غير متوفر')
        );
        PERFORM public.transition_booking_status(
            p_booking_id,
            'refund_requested',
            'admin',
            NULL,
            'حسم النزاع بتقسيم العربون (استرداد جزئي للعميل): ' || COALESCE(p_reason, 'تسوية إدارية جزئية')
        );
    END IF;

    INSERT INTO public.audit_logs (actor_type, actor_identifier, action, details)
    VALUES ('admin', 'system_admin', 'admin_resolve_dispute', jsonb_build_object(
        'booking_id', p_booking_id,
        'resolution', v_clean_res,
        'refund_amount', v_refund,
        'retained_amount', v_retained,
        'reason', p_reason
    ));

    RETURN true;
END;
$$;

-- 6. ADMIN PLATFORM BANK UPSERT & TOGGLE
CREATE OR REPLACE FUNCTION public.admin_upsert_platform_bank(
    p_id UUID DEFAULT NULL,
    p_code TEXT DEFAULT NULL,
    p_short_name TEXT DEFAULT NULL,
    p_display_name_ar TEXT DEFAULT NULL,
    p_account_holder_name TEXT DEFAULT NULL,
    p_rib TEXT DEFAULT NULL,
    p_logo_url TEXT DEFAULT NULL,
    p_channel_type TEXT DEFAULT 'bank',
    p_sort_order INTEGER DEFAULT 0,
    p_is_active BOOLEAN DEFAULT true,
    p_admin_pin TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_bank_id UUID;
    v_clean_code TEXT := UPPER(TRIM(COALESCE(p_code, '')));
    v_clean_short TEXT := TRIM(COALESCE(p_short_name, ''));
    v_clean_name TEXT := TRIM(COALESCE(p_display_name_ar, ''));
    v_clean_holder TEXT := TRIM(COALESCE(p_account_holder_name, ''));
    v_clean_rib TEXT := TRIM(COALESCE(p_rib, ''));
BEGIN
    IF v_clean_code = '' OR v_clean_short = '' OR v_clean_name = '' OR v_clean_holder = '' OR v_clean_rib = '' THEN
        RAISE EXCEPTION 'جميع حقول البنك أو قناة الأداء إلزامية';
    END IF;

    IF p_id IS NOT NULL THEN
        UPDATE public.platform_banks
        SET
            code = v_clean_code,
            short_name = v_clean_short,
            display_name_ar = v_clean_name,
            account_holder_name = v_clean_holder,
            rib = v_clean_rib,
            logo_url = COALESCE(p_logo_url, logo_url),
            channel_type = COALESCE(p_channel_type, channel_type),
            sort_order = COALESCE(p_sort_order, sort_order),
            is_active = COALESCE(p_is_active, is_active)
        WHERE id = p_id
        RETURNING id INTO v_bank_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'البنك المراد تحديثه غير موجود';
        END IF;
    ELSE
        INSERT INTO public.platform_banks (
            code, short_name, display_name_ar, account_holder_name, rib, logo_url, channel_type, sort_order, is_active
        ) VALUES (
            v_clean_code, v_clean_short, v_clean_name, v_clean_holder, v_clean_rib, p_logo_url, COALESCE(p_channel_type, 'bank'), COALESCE(p_sort_order, 0), COALESCE(p_is_active, true)
        )
        RETURNING id INTO v_bank_id;
    END IF;

    RETURN v_bank_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_toggle_platform_bank(
    p_bank_id UUID,
    p_is_active BOOLEAN,
    p_admin_pin TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.platform_banks
    SET is_active = p_is_active
    WHERE id = p_bank_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البنك غير موجود';
    END IF;

    RETURN true;
END;
$$;

-- 7. GRANT EXECUTE PERMISSIONS
GRANT EXECUTE ON FUNCTION public.settle_booking_internal(UUID, NUMERIC, NUMERIC) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_payment_receipt(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_reject_payment(UUID, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_resolve_dispute(UUID, TEXT, NUMERIC, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_upsert_platform_bank(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_toggle_platform_bank(UUID, BOOLEAN, TEXT) TO authenticated, service_role;

COMMIT;
