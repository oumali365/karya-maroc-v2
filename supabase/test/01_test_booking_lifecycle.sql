-- ============================================================================
-- Karya SQL Test Suite: Booking Lifecycle & Guard Triggers
-- ============================================================================
BEGIN;

-- Test 1: Verify transition_booking_status function permissions (service_role only)
DO $$
BEGIN
    ASSERT (
        SELECT has_function_privilege('service_role', 'public.transition_booking_status(uuid,text,text,text,text,text)', 'execute')
    ), 'Function transition_booking_status must be executable by service_role';
    
    ASSERT NOT (
        SELECT has_function_privilege('anon', 'public.transition_booking_status(uuid,text,text,text,text,text)', 'execute')
    ), 'Function transition_booking_status must NOT be executable by anon';
END $$;

COMMIT;
