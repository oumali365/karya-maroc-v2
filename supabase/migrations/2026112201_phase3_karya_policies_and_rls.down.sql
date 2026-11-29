-- ============================================================================
-- Karya Phase 3 Rollback Migration
-- Reverts Phase 3 policy constraints, column revocations, and new tables/triggers
-- WITHOUT deleting existing agencies, cars, or historical booking records.
-- ============================================================================
BEGIN;

-- 1. Restore default direct table SELECT/DML grants (while keeping RLS active)
GRANT SELECT (pin_hash, bank_name, bank_account_holder, bank_rib, phone, whatsapp_phone, commercial_register)
    ON public.agencies TO anon, authenticated;
GRANT SELECT (pin_hash) ON public.platform_admins TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.bookings TO anon;
GRANT INSERT, UPDATE, DELETE ON public.payouts TO anon;

-- 2. Remove Phase 3 deposit triggers & strict constraints
DROP TRIGGER IF EXISTS trg_enforce_car_deposit_policy ON public.agency_cars;
DROP TRIGGER IF EXISTS trg_guard_booking_update ON public.bookings;

ALTER TABLE public.agency_cars DROP CONSTRAINT IF EXISTS agency_cars_deposit_range_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_deposit_range_check;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_agency_ack_status_check;

-- 3. Drop Phase 3 governance/audit RPCs
DROP FUNCTION IF EXISTS public.get_platform_settings();
DROP FUNCTION IF EXISTS public.admin_update_platform_settings(JSONB, TEXT);
DROP FUNCTION IF EXISTS public.admin_manage_agency_perks(UUID, BOOLEAN, INTEGER, NUMERIC, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.admin_handle_complaint(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_reassign_booking(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_allow_refund(UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_respond_precheck(UUID, TEXT, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.agency_confirm_booking(UUID, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_reject_booking(UUID, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_mark_ready_for_pickup(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.agency_report_customer_issue(UUID, TEXT, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.agency_mark_rental_in_progress(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.agency_confirm_car_return(UUID, TEXT, UUID, JSONB, BOOLEAN);
DROP FUNCTION IF EXISTS public.submit_booking_review(UUID, TEXT, TEXT, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.submit_booking_complaint(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.recalculate_agency_trust_score(UUID);
DROP FUNCTION IF EXISTS public.log_audit_event(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.guard_booking_update();
DROP FUNCTION IF EXISTS public.enforce_car_deposit_policy();

COMMIT;
