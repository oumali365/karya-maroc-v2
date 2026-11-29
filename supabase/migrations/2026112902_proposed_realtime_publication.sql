-- ============================================================================
-- Proposed Migration 2026112902: Supabase Realtime Publication (Gate 4)
-- NOTE: Proposed migration only — apply on staging first, verify Gate 4 live,
--       then promote to production. Do not mutate schema.sql directly.
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_tbl TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        CREATE PUBLICATION supabase_realtime;
    END IF;

    FOREACH v_tbl IN ARRAY ARRAY['bookings', 'agency_cars', 'agencies', 'payouts'] LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = v_tbl
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', v_tbl);
        END IF;
    END LOOP;
END
$$;

COMMIT;
