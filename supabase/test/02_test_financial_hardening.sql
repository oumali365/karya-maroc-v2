-- ============================================================================
-- Karya SQL Test Suite: Financial Hardening & Settlement Equations
-- ============================================================================
BEGIN;

-- Test 1: Verify settlement equation check constraint exists on bookings
DO $$
DECLARE
    v_constraint_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public'
          AND table_name = 'bookings'
          AND constraint_name = 'bookings_settlement_equation_check'
    ) INTO v_constraint_exists;

    ASSERT v_constraint_exists, 'Constraint bookings_settlement_equation_check must exist on bookings table';
END $$;

COMMIT;
