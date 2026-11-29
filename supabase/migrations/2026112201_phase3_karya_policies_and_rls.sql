BEGIN;

-- ============================================================================
-- Karya Morocco - Compatible Supabase PostgreSQL Schema (Marketplace Trust & Policy Edition)
-- Supports:
--   1. Moroccan Cities & GPS Proximity Search (Haversine)
--   2. Central Economic Car Catalog (Admin-curated, max 50 models by Brand)
--   3. Rental Agencies (Phone + PIN auth, Trust Score, Trusted Badge, Graduated Compliance)
--   4. Flexible Financial Guarantee ("الضمانة المالية": 0 / 1000 / 2000 / 3000 DH max) & Min 3-Day Rental
--   5. Dynamic Platform Settings, 2-Year Driver License Seniority Check, 10% Advance Checkout
--   6. Full Booking Lifecycle Transitions, Strict PII Protection, Reviews, Complaints & Audit Logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ============================================================================
-- 1. CITIES (المدن المغربية وإحداثياتها للبحث بالـ GPS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.cities (
    id SERIAL PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name_ar TEXT NOT NULL,
    name_fr TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
);

INSERT INTO public.cities (slug, name_ar, name_fr, latitude, longitude) VALUES
    ('casablanca', 'الدار البيضاء', 'Casablanca', 33.5731, -7.5898),
    ('rabat', 'الرباط', 'Rabat', 34.0209, -6.8416),
    ('marrakech', 'مراكش', 'Marrakech', 31.6295, -7.9811),
    ('agadir', 'أكادير', 'Agadir', 30.4278, -9.5981),
    ('tangier', 'طنجة', 'Tangier', 35.7595, -5.8340),
    ('fes', 'فاس', 'Fès', 34.0181, -5.0078),
    ('meknes', 'مكناس', 'Meknès', 33.8935, -5.5473),
    ('oujda', 'وجدة', 'Oujda', 34.6814, -1.9086),
    ('kenitra', 'القنيطرة', 'Kénitra', 34.2610, -6.5802),
    ('tetouan', 'تطوان', 'Tétouan', 35.5889, -5.3626),
    ('essaouira', 'الصويرة', 'Essaouira', 31.5085, -9.7595),
    ('nador', 'الناظور', 'Nador', 35.1681, -2.9335)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. PLATFORM ADMINS (مسؤولو المنصة لمراجعة الوصولات، الكتالوج، وتوثيق الوكالات)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.platform_admins (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    pin_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_admins
    ADD COLUMN IF NOT EXISTS email TEXT UNIQUE;

ALTER TABLE public.platform_admins
    ADD COLUMN IF NOT EXISTS pin_hash TEXT;

CREATE TABLE IF NOT EXISTS public.admin_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_user_id UUID NOT NULL REFERENCES public.platform_admins(user_id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_active
    ON public.admin_sessions(token_hash, expires_at)
    WHERE revoked_at IS NULL;

DROP FUNCTION IF EXISTS public.verify_admin_pin(TEXT);
DROP FUNCTION IF EXISTS public.verify_admin_pin(TEXT, UUID);
CREATE OR REPLACE FUNCTION public.verify_admin_pin(
    p_pin TEXT,
    p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_pin TEXT := NULLIF(TRIM(COALESCE(p_pin, '')), '');
    v_target_user_id UUID := COALESCE(p_user_id, auth.uid());
    v_matched BOOLEAN := false;
BEGIN
    IF v_clean_pin IS NULL OR v_target_user_id IS NULL THEN
        RETURN false;
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.platform_admins pa
        WHERE pa.user_id = v_target_user_id
          AND pa.pin_hash IS NOT NULL
          AND pa.pin_hash = crypt(v_clean_pin, pa.pin_hash)
    ) INTO v_matched;

    PERFORM public.log_audit_event(
        'admin',
        v_target_user_id::TEXT,
        CASE WHEN v_matched THEN 'admin_pin_verified' ELSE 'admin_pin_verification_failed' END,
        'platform_admin',
        v_target_user_id::TEXT,
        jsonb_build_object('bound_user_id', v_target_user_id)
    );

    RETURN v_matched;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_admin_session(
    p_pin TEXT,
    p_user_id UUID DEFAULT auth.uid()
)
RETURNS TABLE (
    session_token TEXT,
    expires_at TIMESTAMPTZ,
    admin_user_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_target_uid UUID := COALESCE(p_user_id, auth.uid());
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '8 hours';
    v_session_id UUID;
BEGIN
    IF v_target_uid IS NULL THEN
        RAISE EXCEPTION 'يجب تحديد معرّف المسؤول (user_id) أو تسجيل الدخول أولاً للتحقق من الرمز السري.';
    END IF;

    IF NOT public.verify_admin_pin(p_pin, v_target_uid) THEN
        RAISE EXCEPTION 'الرمز السري أو معرّف المسؤول غير صحيح.';
    END IF;

    v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');

    INSERT INTO public.admin_sessions (admin_user_id, token_hash, expires_at)
    VALUES (v_target_uid, v_token_hash, v_expires_at)
    RETURNING id INTO v_session_id;

    PERFORM public.log_audit_event(
        'admin',
        v_target_uid::TEXT,
        'admin_session_created',
        'admin_session',
        v_session_id::TEXT,
        jsonb_build_object('expires_at', v_expires_at)
    );

    RETURN QUERY SELECT v_raw_token, v_expires_at, v_target_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_admin_session(p_session_token TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_token TEXT := NULLIF(TRIM(COALESCE(p_session_token, '')), '');
    v_token_hash TEXT;
BEGIN
    IF v_clean_token IS NULL THEN
        RETURN false;
    END IF;

    v_token_hash := encode(extensions.digest(v_clean_token, 'sha256'), 'hex');
    RETURN EXISTS (
        SELECT 1
        FROM public.admin_sessions s
        WHERE s.token_hash = v_token_hash
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_admin_session(p_session_token TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_token TEXT := NULLIF(TRIM(COALESCE(p_session_token, '')), '');
    v_token_hash TEXT;
    v_revoked_id UUID;
    v_revoked_uid UUID;
BEGIN
    IF v_clean_token IS NOT NULL THEN
        v_token_hash := encode(extensions.digest(v_clean_token, 'sha256'), 'hex');
        UPDATE public.admin_sessions
        SET revoked_at = NOW()
        WHERE token_hash = v_token_hash
          AND revoked_at IS NULL
        RETURNING id, admin_user_id INTO v_revoked_id, v_revoked_uid;

        IF FOUND THEN
            PERFORM public.log_audit_event(
                'admin',
                v_revoked_uid::TEXT,
                'admin_session_revoked',
                'admin_session',
                v_revoked_id::TEXT,
                '{}'::JSONB
            );
            RETURN true;
        END IF;
        RETURN false;
    END IF;

    IF auth.uid() IS NOT NULL AND public.is_admin() THEN
        UPDATE public.admin_sessions
        SET revoked_at = NOW()
        WHERE admin_user_id = auth.uid()
          AND revoked_at IS NULL;

        PERFORM public.log_audit_event(
            'admin',
            auth.uid()::TEXT,
            'admin_sessions_revoked_all',
            'platform_admin',
            auth.uid()::TEXT,
            '{}'::JSONB
        );
        RETURN true;
    END IF;

    RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.platform_admins
        WHERE user_id = auth.uid()
           OR (
               NULLIF(auth.jwt() ->> 'email', '') IS NOT NULL
               AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
           )
    );
$$;

DROP FUNCTION IF EXISTS public.is_admin_or_pin(TEXT);
DROP FUNCTION IF EXISTS public.is_admin_or_pin(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.is_admin_or_pin(
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    IF public.is_admin() THEN
        RETURN true;
    END IF;
    IF NULLIF(TRIM(COALESCE(p_session_token, '')), '') IS NOT NULL
       AND public.verify_admin_session(p_session_token) THEN
        RETURN true;
    END IF;
    IF auth.uid() IS NOT NULL
       AND NULLIF(TRIM(COALESCE(p_admin_pin, '')), '') IS NOT NULL THEN
        RETURN public.verify_admin_pin(p_admin_pin, auth.uid());
    END IF;
    RETURN false;
END;
$$;

-- ============================================================================
-- 3. PLATFORM BANKS (الحسابات البنكية للمنصة لاستلام تسبيق 10%)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.platform_banks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,
    short_name TEXT NOT NULL,
    display_name_ar TEXT NOT NULL,
    account_holder_name TEXT NOT NULL,
    rib TEXT NOT NULL,
    logo_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_banks (code, short_name, display_name_ar, account_holder_name, rib, sort_order) VALUES
    ('AL_BARID', 'AL BARID', 'البريد بنك', 'Karya Platform SARL', '350 810 0000000000001234 45', 1),
    ('CHAABI',   'CHAABI',   'البنك الشعبي', 'Karya Platform SARL', '101 780 2111100000005678 12', 2),
    ('CIH',      'CIH',      'CIH Bank',     'Karya Platform SARL', '230 780 0000000000009012 34', 3),
    ('TIJJARI',  'TIJJARI',  'التجاري وفا بنك', 'Karya Platform SARL', '007 780 0000000000003456 78', 4),
    ('BMCE',     'BMCE',     'Bank of Africa', 'Karya Platform SARL', '011 780 0000000000007890 91', 5),
    ('CASHPLUS', 'CASHPLUS', 'كاش بلوس',     'Karya Platform SARL', '840 780 0000000000004321 65', 6)
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- 3B. PLATFORM SETTINGS (إعدادات المنصة الديناميكية — الضمانة المالية، الأقدمية، الأسعار)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.platform_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    deposit_options JSONB NOT NULL DEFAULT '[0, 1000, 2000, 3000]'::JSONB,
    max_deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 3000 CHECK (max_deposit_amount >= 0 AND max_deposit_amount <= 3000),
    allow_zero_deposit BOOLEAN NOT NULL DEFAULT true,
    allow_check_guarantee BOOLEAN NOT NULL DEFAULT false,
    cheque_policy_note TEXT NOT NULL DEFAULT 'لا تعتمد منصة Karya شيك الضمان كسياسة أساسية للكراء؛ وتُحدَّد الضمانة المالية المعلنة (إن وُجدت) ضمن السقف المعتمد ومباشرة عند الاستلام وفق العقد القانوني.',
    min_license_years INTEGER NOT NULL DEFAULT 2 CHECK (min_license_years >= 1 AND min_license_years <= 10),
    quick_price_filters JSONB NOT NULL DEFAULT '[200, 250, 300]'::JSONB,
    price_alert_threshold_pct NUMERIC(5,2) NOT NULL DEFAULT 25 CHECK (price_alert_threshold_pct >= 5),
    price_alert_min_sample INTEGER NOT NULL DEFAULT 3 CHECK (price_alert_min_sample >= 2),
    default_commission_rate NUMERIC(5,4) NOT NULL DEFAULT 0.1000 CHECK (default_commission_rate >= 0 AND default_commission_rate <= 0.5000),
    ranking_weights JSONB NOT NULL DEFAULT '{"trust_weight": 0.35, "rating_weight": 0.25, "price_weight": 0.25, "availability_weight": 0.15, "trusted_badge_bonus": 10}'::JSONB,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_settings DROP CONSTRAINT IF EXISTS platform_settings_max_deposit_amount_check;
ALTER TABLE public.platform_settings
    ADD CONSTRAINT platform_settings_max_deposit_amount_check
    CHECK (max_deposit_amount >= 0 AND max_deposit_amount <= 3000);

INSERT INTO public.platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_platform_settings()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT row_to_json(s)::JSONB
    FROM public.platform_settings s
    WHERE s.id = 1;
$$;

-- ============================================================================
-- 4. AGENCIES (وكالات كراء السيارات — دخول برقم الهاتف + الرمز السري بدون RIB)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    whatsapp_phone TEXT,
    city TEXT NOT NULL,
    address TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    pin_hash TEXT,
    terms_accepted_at TIMESTAMPTZ,
    -- حقول اختيارية قديمة للتوافق فقط (لم تعد مطلوبة لأن الوكالة تحصل 90% مباشرة)
    bank_name TEXT DEFAULT '',
    bank_account_holder TEXT DEFAULT '',
    bank_rib TEXT DEFAULT '',
    commercial_register TEXT,
    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'suspended')),
    rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00,
    rating_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ترقية آمنة لجداول الوكالات القائمة مسبقاً
ALTER TABLE public.agencies
    ALTER COLUMN owner_id DROP NOT NULL,
    ALTER COLUMN bank_name DROP NOT NULL,
    ALTER COLUMN bank_name SET DEFAULT '',
    ALTER COLUMN bank_rib DROP NOT NULL,
    ALTER COLUMN bank_rib SET DEFAULT '';

ALTER TABLE public.agencies
    ADD COLUMN IF NOT EXISTS pin_hash TEXT,
    ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS strike_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_strike_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS trust_score NUMERIC(5,2) NOT NULL DEFAULT 70.00,
    ADD COLUMN IF NOT EXISTS is_trusted_badge BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS commission_override NUMERIC(5,4),
    ADD COLUMN IF NOT EXISTS boost_priority INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS warning_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS restriction_level TEXT NOT NULL DEFAULT 'none',
    ADD COLUMN IF NOT EXISTS completed_bookings_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cancelled_by_agency_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS additional_terms TEXT;

ALTER TABLE public.agencies DROP CONSTRAINT IF EXISTS agencies_restriction_level_check;
ALTER TABLE public.agencies
    ADD CONSTRAINT agencies_restriction_level_check
    CHECK (restriction_level IN ('none', 'restricted', 'suspended'));

CREATE INDEX IF NOT EXISTS idx_agencies_city ON public.agencies(city);
CREATE INDEX IF NOT EXISTS idx_agencies_verification ON public.agencies(verification_status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agencies_phone_normalized
    ON public.agencies (REGEXP_REPLACE(phone, '[^0-9]', '', 'g'));

CREATE TABLE IF NOT EXISTS public.agency_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    auth_method TEXT NOT NULL DEFAULT 'pin' CHECK (auth_method IN ('pin', 'supabase_otp', 'registration')),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agency_sessions_active
    ON public.agency_sessions(agency_id, token_hash, expires_at)
    WHERE revoked_at IS NULL;

-- ============================================================================
-- 5. CENTRAL ECONOMIC CAR CATALOG (الكتالوج المركزي: 30-50 سيارة اقتصادية كحد أقصى)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.car_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Économique',
    seats INTEGER NOT NULL DEFAULT 5,
    default_fuel TEXT NOT NULL DEFAULT 'diesel'
        CHECK (default_fuel IN ('diesel', 'essence', 'hybrid', 'electric')),
    default_transmission TEXT NOT NULL DEFAULT 'manual'
        CHECK (default_transmission IN ('manual', 'automatic')),
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.car_catalog
    ADD COLUMN IF NOT EXISTS seats INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS default_fuel TEXT NOT NULL DEFAULT 'diesel',
    ADD COLUMN IF NOT EXISTS default_transmission TEXT NOT NULL DEFAULT 'manual';

CREATE UNIQUE INDEX IF NOT EXISTS idx_car_catalog_brand_model
    ON public.car_catalog (LOWER(TRIM(brand)), LOWER(TRIM(model)));

-- حد أقصى 50 سيارة في الكتالوج المركزي للحفاظ على جودة الاختيارات الاقتصادية
CREATE OR REPLACE FUNCTION public.enforce_catalog_max_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_count FROM public.car_catalog;
    IF v_count >= 50 THEN
        RAISE EXCEPTION 'تم بلوغ الحد الأقصى للكتالوج المركزي (50 سيارة اقتصادية). يرجى حذف موديل قديم قبل إضافة جديد.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_car_catalog_max_limit ON public.car_catalog;
CREATE TRIGGER trg_car_catalog_max_limit
    BEFORE INSERT ON public.car_catalog
    FOR EACH ROW EXECUTE FUNCTION public.enforce_catalog_max_limit();

-- بذور أولية لموديلات اقتصادية شائعة في المغرب
INSERT INTO public.car_catalog (brand, model, category, seats, default_fuel, default_transmission, image_url) VALUES
    ('Dacia', 'Sandero Stepway', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Dacia', 'Logan', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Dacia', 'Duster', 'SUV Économique', 5, 'diesel', 'manual', NULL),
    ('Renault', 'Clio 5', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Renault', 'Megane 4', 'Berline Économique', 5, 'diesel', 'automatic', NULL),
    ('Peugeot', '208', 'Économique', 5, 'essence', 'manual', NULL),
    ('Peugeot', '301', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Ford', 'Fiesta', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Ford', 'Focus', 'Berline Économique', 5, 'diesel', 'manual', NULL),
    ('Hyundai', 'i10', 'Citadine', 5, 'essence', 'manual', NULL),
    ('Hyundai', 'i20', 'Économique', 5, 'essence', 'automatic', NULL),
    ('Citroën', 'C3', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Fiat', '500', 'Citadine', 4, 'essence', 'manual', NULL),
    ('Volkswagen', 'Polo', 'Économique', 5, 'diesel', 'manual', NULL),
    ('Volkswagen', 'Golf 8', 'Berline Économique', 5, 'diesel', 'automatic', NULL)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 6. AGENCY CARS (سيارات الوكالات المرتبطة بالكتالوج المركزي — بدون ضمان 0 DH)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agency_cars (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    catalog_id UUID REFERENCES public.car_catalog(id) ON DELETE SET NULL,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    model_year INTEGER,
    color TEXT,
    fuel_type TEXT NOT NULL DEFAULT 'diesel'
        CHECK (fuel_type IN ('diesel', 'essence', 'hybrid', 'electric')),
    transmission TEXT NOT NULL DEFAULT 'manual'
        CHECK (transmission IN ('manual', 'automatic')),
    seats INTEGER NOT NULL DEFAULT 5,
    primary_image_url TEXT NOT NULL,
    gallery_images TEXT[] NOT NULL DEFAULT '{}',
    -- التسعير حر، والضمانة المالية اختيارية حسب فئات المنصة المعتمدة (0 / 1000 / 2000 / 3000 درهم)
    daily_price NUMERIC(10,2) NOT NULL CHECK (daily_price > 0),
    deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0 AND deposit_amount <= 3000),
    city TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    status TEXT NOT NULL DEFAULT 'available'
        CHECK (status IN ('available', 'unavailable')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.agency_cars
    ADD COLUMN IF NOT EXISTS color TEXT;

-- توسيع قيد حالة السيارة التشغيلية لتشمل: available, unavailable, rented, inspection, maintenance
ALTER TABLE public.agency_cars DROP CONSTRAINT IF EXISTS agency_cars_status_check;
ALTER TABLE public.agency_cars
    ADD CONSTRAINT agency_cars_status_check
    CHECK (status IN ('available', 'unavailable', 'rented', 'inspection', 'maintenance'));

-- دالة وتفعيل قيد حراسة حالة السيارة التشغيلية لمنع التعديل المباشر من الواجهة
CREATE OR REPLACE FUNCTION public.guard_agency_car_status_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND current_setting('karya.allow_internal_car_status', true) IS DISTINCT FROM 'on'
       AND NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'غير مسموح للواجهة بتعديل حالة السيارة التشغيلية (status) مباشرة. يرجى استخدام دوال الإدارة المعتمدة (RPCs).';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_agency_car_status ON public.agency_cars;
CREATE TRIGGER trg_guard_agency_car_status
    BEFORE UPDATE ON public.agency_cars
    FOR EACH ROW EXECUTE FUNCTION public.guard_agency_car_status_update();

-- إزالة قيد 0 درهم الحصري وتطبيق سقف الضمانة المالية المعتمدة (0..3000 درهم)
ALTER TABLE public.agency_cars DROP CONSTRAINT IF EXISTS agency_cars_deposit_zero_check;
ALTER TABLE public.agency_cars DROP CONSTRAINT IF EXISTS agency_cars_deposit_range_check;
ALTER TABLE public.agency_cars
    ADD CONSTRAINT agency_cars_deposit_range_check
    CHECK (deposit_amount >= 0 AND deposit_amount <= 3000);

CREATE OR REPLACE FUNCTION public.enforce_car_deposit_policy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_settings RECORD;
    v_allowed BOOLEAN := false;
BEGIN
    SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;
    IF NOT FOUND THEN
        IF NEW.deposit_amount NOT IN (0, 1000, 2000, 3000) THEN
            RAISE EXCEPTION 'قيمة الضمانة المالية يجب أن تكون من الخيارات المعتمدة (0، 1000، 2000، 3000 درهم).';
        END IF;
        RETURN NEW;
    END IF;

    IF NEW.deposit_amount < 0 OR NEW.deposit_amount > LEAST(3000, COALESCE(v_settings.max_deposit_amount, 3000)) THEN
        RAISE EXCEPTION 'الحد الأقصى للضمانة المالية المعتمدة هو % درهم.', LEAST(3000, COALESCE(v_settings.max_deposit_amount, 3000));
    END IF;

    IF NEW.deposit_amount = 0 AND NOT v_settings.allow_zero_deposit THEN
        RAISE EXCEPTION 'خيار الكراء بدون ضمانة مالية غير مفعل حالياً في إعدادات المنصة.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(v_settings.deposit_options) elem
        WHERE elem::NUMERIC = NEW.deposit_amount
    ) INTO v_allowed;

    IF NOT v_allowed THEN
        RAISE EXCEPTION 'يرجى اختيار الضمانة المالية من الخيارات المعتمدة في المنصة فقط.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_car_deposit_policy ON public.agency_cars;
CREATE TRIGGER trg_enforce_car_deposit_policy
    BEFORE INSERT OR UPDATE OF deposit_amount ON public.agency_cars
    FOR EACH ROW EXECUTE FUNCTION public.enforce_car_deposit_policy();

CREATE INDEX IF NOT EXISTS idx_agency_cars_city_status ON public.agency_cars(city, status);
CREATE INDEX IF NOT EXISTS idx_agency_cars_agency ON public.agency_cars(agency_id);

-- ============================================================================
-- 7. BOOKINGS (الحجوزات: حد أدنى 3 أيام + أقدمية رخصة سنتين + تسبيق 10% + تجميد الضمانة)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_code TEXT UNIQUE NOT NULL,
    agency_car_id UUID REFERENCES public.agency_cars(id) ON DELETE SET NULL,
    agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,

    customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_cin TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_email TEXT,
    customer_refund_rib TEXT,
    customer_license_number TEXT,
    customer_license_issue_date DATE,
    pickup_location TEXT,

    days INTEGER NOT NULL CHECK (days >= 3 AND days <= 90),
    daily_price NUMERIC(10,2) NOT NULL,
    deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    deposit_policy_snapshot JSONB,
    min_license_years_required INTEGER NOT NULL DEFAULT 2,
    rental_terms_snapshot TEXT,
    delivery_at TIMESTAMPTZ NOT NULL,
    delivery_notes TEXT,

    total_amount NUMERIC(10,2) NOT NULL,
    commission_rate NUMERIC(5,4) NOT NULL DEFAULT 0.1000,
    commission_amount NUMERIC(10,2) NOT NULL,
    agency_payout_amount NUMERIC(10,2) NOT NULL,

    platform_bank_id UUID REFERENCES public.platform_banks(id),
    selected_bank_code TEXT,
    receipt_url TEXT,
    receipt_uploaded_at TIMESTAMPTZ,
    idempotency_key UUID,

    status TEXT NOT NULL DEFAULT 'pending_payment'
        CHECK (status IN (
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
            'disputed'
        )),

    customer_confirmed_pickup BOOLEAN NOT NULL DEFAULT false,
    agency_confirmed_handover BOOLEAN NOT NULL DEFAULT false,
    payment_verified_at TIMESTAMPTZ,
    agency_confirmed_at TIMESTAMPTZ,
    ready_for_pickup_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    rental_started_at TIMESTAMPTZ,
    returned_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    rejected_reason TEXT,
    delivery_checklist JSONB,
    return_checklist JSONB,
    customer_access_token TEXT,
    refund_reason TEXT,
    refunded_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.bookings
    ADD COLUMN IF NOT EXISTS customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS customer_license_number TEXT,
    ADD COLUMN IF NOT EXISTS customer_license_issue_date DATE,
    ADD COLUMN IF NOT EXISTS pickup_location TEXT,
    ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS deposit_policy_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS min_license_years_required INTEGER NOT NULL DEFAULT 2,
    ADD COLUMN IF NOT EXISTS rental_terms_snapshot TEXT,
    ADD COLUMN IF NOT EXISTS agency_ack_status TEXT NOT NULL DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS agency_ack_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS agency_ack_note TEXT,
    ADD COLUMN IF NOT EXISTS reassigned_from_agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reassigned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS dispute_flag TEXT,
    ADD COLUMN IF NOT EXISTS refund_allowed_by_admin BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS agency_confirmed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS ready_for_pickup_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rental_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS returned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rejected_reason TEXT,
    ADD COLUMN IF NOT EXISTS delivery_checklist JSONB,
    ADD COLUMN IF NOT EXISTS return_checklist JSONB,
    ADD COLUMN IF NOT EXISTS customer_access_token TEXT;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_status_check
    CHECK (status IN (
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
        'disputed'
    ));

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_agency_ack_status_check;
ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_agency_ack_status_check
    CHECK (agency_ack_status IN ('pending', 'available', 'unavailable'));

-- السماح بحذف السيارة أو الوكالة عند عدم وجود حجوزات نشطة عبر ON DELETE SET NULL
ALTER TABLE public.bookings ALTER COLUMN agency_car_id DROP NOT NULL;
ALTER TABLE public.bookings ALTER COLUMN agency_id DROP NOT NULL;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_agency_car_id_fkey;
ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_agency_car_id_fkey
    FOREIGN KEY (agency_car_id) REFERENCES public.agency_cars(id) ON DELETE SET NULL;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_agency_id_fkey;
ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_agency_id_fkey
    FOREIGN KEY (agency_id) REFERENCES public.agencies(id) ON DELETE SET NULL;

-- إضافة عمود مفتاح الإديمبوتنسي ومنع التكرار في الحجوزات والدفع
ALTER TABLE public.bookings
    ADD COLUMN IF NOT EXISTS idempotency_key UUID;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_idempotency_key
    ON public.bookings (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- تحديث قيد الأيام الأدنى إلى 3 أيام وقيد الضمانة المالية في الجداول القائمة
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_days_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_days_check CHECK (days >= 3 AND days <= 90) NOT VALID;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_deposit_range_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_deposit_range_check CHECK (deposit_amount >= 0 AND deposit_amount <= 3000) NOT VALID;

-- قيد استبعاد التداخل الزمني لنفس السيارة للحالات النشطة (GIST Exclusion Constraint)
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap_gist;
ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_no_overlap_gist
    EXCLUDE USING gist (
        agency_car_id WITH =,
        tstzrange(delivery_at, delivery_at + (days || ' days')::interval) WITH &&
    ) WHERE (status IN ('payment_uploaded','payment_verified','confirmed','ready_for_pickup','car_delivered','rental_in_progress','returned'));

CREATE INDEX IF NOT EXISTS idx_bookings_agency_status ON public.bookings(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_code ON public.bookings(booking_code);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_phone ON public.bookings(customer_phone);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_user ON public.bookings(customer_user_id);

-- ============================================================================
-- 8. PAYOUTS & REFUNDS (سجل استرجاع التسبيق للعملاء)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
    transfer_type TEXT NOT NULL CHECK (transfer_type IN ('agency_payout', 'customer_refund')),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    recipient_name TEXT NOT NULL,
    recipient_bank TEXT NOT NULL,
    recipient_rib TEXT NOT NULL,
    bank_transfer_reference TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
    notes TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payouts
    ADD COLUMN IF NOT EXISTS idempotency_key UUID;

CREATE INDEX IF NOT EXISTS idx_payouts_booking ON public.payouts(booking_id);
CREATE INDEX IF NOT EXISTS idx_payouts_status ON public.payouts(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_idempotency_key
    ON public.payouts (idempotency_key)
    WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_unique_customer_refund
    ON public.payouts (booking_id)
    WHERE transfer_type = 'customer_refund';

-- ============================================================================
-- 8B. AGENCY REVIEWS, BOOKING COMPLAINTS & AUDIT LOGS (الثقة، الشكاوى، والسجل)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agency_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID UNIQUE NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agency_reviews_agency ON public.agency_reviews(agency_id);

CREATE TABLE IF NOT EXISTS public.booking_complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    booking_code TEXT NOT NULL,
    agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
    reporter_role TEXT NOT NULL CHECK (reporter_role IN ('customer', 'agency')),
    complaint_type TEXT NOT NULL CHECK (
        complaint_type IN ('off_platform_solicitation', 'deposit_mismatch', 'car_condition', 'hidden_fees', 'other')
    ),
    description TEXT NOT NULL,
    evidence_note TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
    enforcement_action TEXT DEFAULT 'none' CHECK (enforcement_action IN ('none', 'warning', 'restriction', 'suspension', 'dismissed')),
    admin_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_booking_complaints_status ON public.booking_complaints(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_booking_complaints_agency ON public.booking_complaints(agency_id);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_role TEXT NOT NULL CHECK (actor_role IN ('customer', 'agency', 'admin', 'system')),
    actor_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_rate_limit ON public.audit_logs(action, actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_filters ON public.audit_logs(actor_role, entity_type, action, created_at DESC);

CREATE TABLE IF NOT EXISTS public.error_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL,
    message TEXT NOT NULL,
    context JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_error_events_created ON public.error_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_events_source ON public.error_events(source, created_at DESC);

CREATE OR REPLACE FUNCTION public.log_audit_event(
    p_actor_role TEXT,
    p_actor_id TEXT,
    p_action TEXT,
    p_entity_type TEXT,
    p_entity_id TEXT,
    p_details JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.audit_logs (actor_role, actor_id, action, entity_type, entity_id, details)
    VALUES (p_actor_role, p_actor_id, p_action, p_entity_type, p_entity_id, COALESCE(p_details, '{}'::JSONB));
END;
$$;

CREATE OR REPLACE FUNCTION public.log_error_event(
    p_source TEXT,
    p_message TEXT,
    p_context JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
    v_clean_source TEXT := LEFT(TRIM(COALESCE(p_source, 'unknown')), 120);
    v_clean_message TEXT := LEFT(TRIM(COALESCE(p_message, 'Unknown error')), 2000);
    v_clean_context JSONB := COALESCE(p_context, '{}'::JSONB);
BEGIN
    IF LENGTH(v_clean_source) = 0 THEN
        v_clean_source := 'unknown';
    END IF;
    IF LENGTH(v_clean_message) = 0 THEN
        v_clean_message := 'Unknown error';
    END IF;

    -- حذف أي مفاتيح حساسة محتملة قبل التخزين
    v_clean_context := v_clean_context - ARRAY['pin', 'p_pin', 'p_admin_pin', 'p_current_pin', 'p_new_pin', 'password', 'token', 'access_token', 'refresh_token', 'customer_cin', 'p_customer_cin', 'customer_rib', 'p_customer_rib', 'rib'];

    INSERT INTO public.error_events (source, message, context)
    VALUES (v_clean_source, v_clean_message, v_clean_context)
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalculate_agency_trust_score(p_agency_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ag public.agencies;
    v_zero_cars INTEGER := 0;
    v_score NUMERIC := 70;
BEGIN
    SELECT * INTO v_ag FROM public.agencies WHERE id = p_agency_id;
    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    IF v_ag.restriction_level = 'suspended' OR v_ag.verification_status = 'suspended' THEN
        UPDATE public.agencies SET trust_score = 0 WHERE id = p_agency_id;
        RETURN 0;
    END IF;

    SELECT COUNT(*) INTO v_zero_cars
    FROM public.agency_cars
    WHERE agency_id = p_agency_id AND status = 'available' AND deposit_amount = 0;

    v_score := CASE WHEN v_ag.verification_status = 'verified' THEN 70 ELSE 45 END;
    v_score := v_score + LEAST(15, GREATEST(0, COALESCE(v_ag.completed_bookings_count, 0)) * 2);

    IF COALESCE(v_ag.rating_count, 0) > 0 THEN
        v_score := v_score + ROUND((COALESCE(v_ag.rating_avg, 5.0) - 3.5) * 8);
    END IF;

    IF v_zero_cars > 0 THEN
        v_score := v_score + 3;
    END IF;

    v_score := v_score
        - GREATEST(0, COALESCE(v_ag.cancelled_by_agency_count, 0)) * 6
        - GREATEST(0, COALESCE(v_ag.strike_count, 0)) * 8
        - GREATEST(0, COALESCE(v_ag.warning_count, 0)) * 10;

    IF v_ag.restriction_level = 'restricted' THEN
        v_score := v_score - 20;
    END IF;

    v_score := GREATEST(0, LEAST(100, ROUND(v_score)));

    UPDATE public.agencies SET trust_score = v_score WHERE id = p_agency_id;
    RETURN v_score;
END;
$$;

-- ============================================================================
-- 9. TRIGGERS FOR updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agencies_updated_at ON public.agencies;
CREATE TRIGGER trg_agencies_updated_at
    BEFORE UPDATE ON public.agencies
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_agency_cars_updated_at ON public.agency_cars;
CREATE TRIGGER trg_agency_cars_updated_at
    BEFORE UPDATE ON public.agency_cars
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
    BEFORE UPDATE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
    BEFORE UPDATE ON public.platform_settings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.error_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cities_public_read" ON public.cities;
CREATE POLICY "cities_public_read" ON public.cities
    FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "platform_banks_public_read" ON public.platform_banks;
CREATE POLICY "platform_banks_public_read" ON public.platform_banks
    FOR SELECT USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "platform_banks_admin_all" ON public.platform_banks;
CREATE POLICY "platform_banks_admin_all" ON public.platform_banks
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admins_self_read" ON public.platform_admins;
CREATE POLICY "admins_self_read" ON public.platform_admins
    FOR SELECT TO authenticated
    USING (
        auth.uid() = user_id
        OR (
            NULLIF(auth.jwt() ->> 'email', '') IS NOT NULL
            AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
        )
    );

DROP POLICY IF EXISTS "agencies_public_read_verified" ON public.agencies;
CREATE POLICY "agencies_public_read_verified" ON public.agencies
    FOR SELECT USING (verification_status = 'verified' OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "agencies_owner_insert" ON public.agencies;
CREATE POLICY "agencies_owner_insert" ON public.agencies
    FOR INSERT WITH CHECK (auth.uid() = owner_id AND verification_status = 'pending');

CREATE OR REPLACE FUNCTION public.get_agency_verification_status(p_agency_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT verification_status FROM public.agencies WHERE id = p_agency_id;
$$;

DROP POLICY IF EXISTS "agencies_owner_update" ON public.agencies;
CREATE POLICY "agencies_owner_update" ON public.agencies
    FOR UPDATE USING (auth.uid() = owner_id OR public.is_admin())
    WITH CHECK (
        public.is_admin()
        OR (auth.uid() = owner_id AND verification_status = public.get_agency_verification_status(id))
    );

DROP POLICY IF EXISTS "catalog_public_read" ON public.car_catalog;
CREATE POLICY "catalog_public_read" ON public.car_catalog
    FOR SELECT USING (true);
DROP POLICY IF EXISTS "catalog_admin_all" ON public.car_catalog;
CREATE POLICY "catalog_admin_all" ON public.car_catalog
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "cars_public_read_available" ON public.agency_cars;
CREATE POLICY "cars_public_read_available" ON public.agency_cars
    FOR SELECT USING (
        (
            status = 'available'
            AND EXISTS (
                SELECT 1 FROM public.agencies a
                WHERE a.id = agency_cars.agency_id AND a.verification_status = 'verified'
            )
        )
        OR EXISTS (
            SELECT 1 FROM public.agencies a
            WHERE a.id = agency_cars.agency_id AND a.owner_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.agency_car_id = agency_cars.id AND b.customer_user_id = auth.uid()
        )
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "cars_agency_insert" ON public.agency_cars;
CREATE POLICY "cars_agency_insert" ON public.agency_cars
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.agencies a WHERE a.id = agency_id AND a.owner_id = auth.uid())
    );

DROP POLICY IF EXISTS "cars_agency_update" ON public.agency_cars;
CREATE POLICY "cars_agency_update" ON public.agency_cars
    FOR UPDATE
    USING (
        EXISTS (SELECT 1 FROM public.agencies a WHERE a.id = agency_id AND a.owner_id = auth.uid())
        OR public.is_admin()
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM public.agencies a WHERE a.id = agency_id AND a.owner_id = auth.uid())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "cars_agency_delete" ON public.agency_cars;
CREATE POLICY "cars_agency_delete" ON public.agency_cars
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.agencies a WHERE a.id = agency_id AND a.owner_id = auth.uid())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "platform_settings_public_read" ON public.platform_settings;
CREATE POLICY "platform_settings_public_read" ON public.platform_settings
    FOR SELECT USING (true);
DROP POLICY IF EXISTS "platform_settings_admin_all" ON public.platform_settings;
CREATE POLICY "platform_settings_admin_all" ON public.platform_settings
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "agency_reviews_public_read" ON public.agency_reviews;
CREATE POLICY "agency_reviews_public_read" ON public.agency_reviews
    FOR SELECT USING (true);
DROP POLICY IF EXISTS "agency_reviews_admin_all" ON public.agency_reviews;
CREATE POLICY "agency_reviews_admin_all" ON public.agency_reviews
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "complaints_admin_all" ON public.booking_complaints;
CREATE POLICY "complaints_admin_all" ON public.booking_complaints
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
    FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "error_events_admin_read" ON public.error_events;
CREATE POLICY "error_events_admin_read" ON public.error_events
    FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "error_events_client_insert" ON public.error_events;
CREATE POLICY "error_events_client_insert" ON public.error_events
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        LENGTH(TRIM(COALESCE(source, ''))) BETWEEN 1 AND 120
        AND LENGTH(TRIM(COALESCE(message, ''))) BETWEEN 1 AND 2000
        AND pg_column_size(COALESCE(context, '{}'::JSONB)) <= 8192
    );

DROP POLICY IF EXISTS "bookings_agency_read" ON public.bookings;
CREATE POLICY "bookings_agency_read" ON public.bookings
    FOR SELECT TO authenticated
    USING (
        status IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress')
        AND EXISTS (
            SELECT 1 FROM public.agencies a
            WHERE a.id = bookings.agency_id AND a.owner_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "bookings_agency_update" ON public.bookings;
CREATE POLICY "bookings_agency_update" ON public.bookings
    FOR UPDATE TO authenticated
    USING (
        status IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress')
        AND EXISTS (
            SELECT 1 FROM public.agencies a
            WHERE a.id = bookings.agency_id AND a.owner_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.agencies a
            WHERE a.id = bookings.agency_id AND a.owner_id = auth.uid()
        )
    );

CREATE OR REPLACE FUNCTION public.guard_booking_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_valid BOOLEAN := false;
BEGIN
    -- التحقق من صحة الانتقال بين الحالات حتى في التعديلات المباشرة
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        v_valid := CASE OLD.status
            WHEN 'pending_payment' THEN NEW.status IN ('payment_uploaded', 'cancelled')
            WHEN 'payment_uploaded' THEN NEW.status IN ('payment_verified', 'confirmed', 'rejected', 'refund_requested', 'cancelled')
            WHEN 'payment_verified' THEN NEW.status IN ('confirmed', 'ready_for_pickup', 'car_delivered', 'rejected', 'refund_requested', 'disputed', 'cancelled')
            WHEN 'confirmed' THEN NEW.status IN ('ready_for_pickup', 'car_delivered', 'rejected', 'refund_requested', 'disputed', 'cancelled')
            WHEN 'ready_for_pickup' THEN NEW.status IN ('car_delivered', 'disputed', 'refund_requested', 'cancelled')
            WHEN 'car_delivered' THEN NEW.status IN ('rental_in_progress', 'returned', 'completed', 'disputed')
            WHEN 'rental_in_progress' THEN NEW.status IN ('returned', 'completed', 'disputed')
            WHEN 'returned' THEN NEW.status IN ('completed', 'disputed')
            WHEN 'completed' THEN NEW.status IN ('disputed')
            WHEN 'refund_requested' THEN NEW.status IN ('refunded', 'payment_verified', 'disputed')
            WHEN 'rejected' THEN NEW.status IN ('refund_requested', 'refunded')
            WHEN 'disputed' THEN NEW.status IN ('completed', 'refund_requested', 'refunded', 'cancelled')
            ELSE false
        END;

        IF NOT v_valid THEN
            RAISE EXCEPTION 'انتقال غير مسموح في حالة الحجز من % إلى %.', OLD.status, NEW.status;
        END IF;
    END IF;

    IF public.is_admin() THEN
        RETURN NEW;
    END IF;

    -- السماح بتحديثات الحقول التشغيلية فقط عبر الدوال الموثقة ومنع التلاعب المالي أو بتجميد الضمانة وشروط الحجز
    IF (NEW.agency_id IS DISTINCT FROM OLD.agency_id
        OR NEW.agency_car_id IS DISTINCT FROM OLD.agency_car_id
        OR NEW.days IS DISTINCT FROM OLD.days
        OR NEW.daily_price IS DISTINCT FROM OLD.daily_price
        OR NEW.total_amount <> OLD.total_amount
        OR NEW.deposit_amount <> OLD.deposit_amount
        OR NEW.deposit_policy_snapshot IS DISTINCT FROM OLD.deposit_policy_snapshot
        OR NEW.min_license_years_required <> OLD.min_license_years_required
        OR NEW.rental_terms_snapshot IS DISTINCT FROM OLD.rental_terms_snapshot
        OR NEW.commission_rate <> OLD.commission_rate
        OR NEW.commission_amount <> OLD.commission_amount
        OR NEW.agency_payout_amount <> OLD.agency_payout_amount
        OR NEW.customer_phone <> OLD.customer_phone)
       AND current_setting('karya.allow_internal_booking_mutation', true) IS DISTINCT FROM 'on'
    THEN
        RAISE EXCEPTION 'غير مصرح بتعديل البيانات المالية أو الضمانة المالية أو شروط الحجز المثبتة';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_booking_update ON public.bookings;
CREATE TRIGGER trg_guard_booking_update
    BEFORE UPDATE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.guard_booking_update();

-- دوال تطبيع الهاتف والتحقق من إثبات الهوية عبر OTP (هاتف أو بريد)
CREATE OR REPLACE FUNCTION public.normalize_moroccan_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT CASE
        WHEN d ~ '^00212[5-9][0-9]{8}$' THEN '0' || SUBSTRING(d FROM 6)
        WHEN d ~ '^212[5-9][0-9]{8}$' THEN '0' || SUBSTRING(d FROM 4)
        ELSE d
    END
    FROM (
        SELECT REGEXP_REPLACE(COALESCE(p_phone, ''), '[^0-9]', '', 'g') AS d
    ) s;
$$;

CREATE OR REPLACE FUNCTION public.has_verified_phone_claim(p_booking_phone TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_jwt_phone TEXT := NULLIF(TRIM(COALESCE(auth.jwt() ->> 'phone', '')), '');
    v_norm_booking TEXT := public.normalize_moroccan_phone(p_booking_phone);
    v_user RECORD;
BEGIN
    IF v_uid IS NULL OR LENGTH(v_norm_booking) < 8 THEN
        RETURN false;
    END IF;

    SELECT phone, phone_confirmed_at
    INTO v_user
    FROM auth.users
    WHERE id = v_uid;

    IF FOUND AND v_user.phone_confirmed_at IS NOT NULL AND NULLIF(TRIM(COALESCE(v_user.phone, '')), '') IS NOT NULL THEN
        IF public.normalize_moroccan_phone(v_user.phone) = v_norm_booking THEN
            RETURN true;
        END IF;
    END IF;

    IF v_jwt_phone IS NOT NULL AND public.normalize_moroccan_phone(v_jwt_phone) = v_norm_booking THEN
        IF NOT FOUND OR v_user.phone_confirmed_at IS NOT NULL THEN
            RETURN true;
        END IF;
    END IF;

    RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_verified_email_claim(p_booking_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_jwt_email TEXT := NULLIF(LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', ''))), '');
    v_clean_booking_email TEXT := NULLIF(LOWER(TRIM(COALESCE(p_booking_email, ''))), '');
    v_user RECORD;
BEGIN
    IF v_uid IS NULL OR v_clean_booking_email IS NULL THEN
        RETURN false;
    END IF;

    SELECT email, email_confirmed_at
    INTO v_user
    FROM auth.users
    WHERE id = v_uid;

    IF FOUND AND v_user.email_confirmed_at IS NOT NULL AND NULLIF(LOWER(TRIM(COALESCE(v_user.email, ''))), '') IS NOT NULL THEN
        IF LOWER(TRIM(v_user.email)) = v_clean_booking_email THEN
            RETURN true;
        END IF;
    END IF;

    IF v_jwt_email IS NOT NULL AND v_jwt_email = v_clean_booking_email THEN
        IF NOT FOUND OR v_user.email_confirmed_at IS NOT NULL THEN
            RETURN true;
        END IF;
    END IF;

    RETURN false;
END;
$$;

DROP POLICY IF EXISTS "bookings_customer_read" ON public.bookings;
CREATE POLICY "bookings_customer_read" ON public.bookings
    FOR SELECT TO authenticated
    USING (
        customer_user_id = auth.uid()
        OR (
            customer_user_id IS NULL
            AND (
                (
                    NULLIF(auth.jwt() ->> 'phone', '') IS NOT NULL
                    AND (
                        customer_phone = (auth.jwt() ->> 'phone')
                        OR public.normalize_moroccan_phone(customer_phone) = public.normalize_moroccan_phone(auth.jwt() ->> 'phone')
                    )
                    AND public.has_verified_phone_claim(customer_phone)
                )
                OR (
                    NULLIF(auth.jwt() ->> 'email', '') IS NOT NULL
                    AND NULLIF(TRIM(COALESCE(customer_email, '')), '') IS NOT NULL
                    AND LOWER(customer_email) = LOWER(auth.jwt() ->> 'email')
                    AND public.has_verified_email_claim(customer_email)
                )
            )
        )
    );

DROP POLICY IF EXISTS "bookings_admin_all" ON public.bookings;
CREATE POLICY "bookings_admin_all" ON public.bookings
    FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "payouts_agency_read" ON public.payouts;
CREATE POLICY "payouts_agency_read" ON public.payouts
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.agencies a
            WHERE a.id = payouts.agency_id AND a.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "payouts_admin_all" ON public.payouts;
CREATE POLICY "payouts_admin_all" ON public.payouts
    FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- 11. RPC FUNCTIONS (عمليات العملاء + الوكالات برقم الهاتف والرمز السري + الإدارة)
-- ============================================================================

-- (أ) البحث عن السيارات المتاحة حسب المدينة والتواريخ (مع إظهار الضمانة المالية الفعلية ومؤشرات الثقة)
DROP FUNCTION IF EXISTS public.get_nearby_cars(TEXT, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION);
DROP FUNCTION IF EXISTS public.get_nearby_cars(TEXT, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, TIMESTAMPTZ, INTEGER);
CREATE OR REPLACE FUNCTION public.get_nearby_cars(
    p_city TEXT DEFAULT NULL,
    p_lat DOUBLE PRECISION DEFAULT NULL,
    p_lng DOUBLE PRECISION DEFAULT NULL,
    p_radius_km DOUBLE PRECISION DEFAULT 50,
    p_pickup_at TIMESTAMPTZ DEFAULT NULL,
    p_days INTEGER DEFAULT 3
)
RETURNS TABLE (
    car_id UUID,
    brand TEXT,
    model TEXT,
    model_year INTEGER,
    fuel_type TEXT,
    transmission TEXT,
    seats INTEGER,
    primary_image_url TEXT,
    gallery_images TEXT[],
    daily_price NUMERIC,
    deposit_amount NUMERIC,
    city TEXT,
    agency_id UUID,
    agency_name TEXT,
    agency_rating NUMERIC,
    agency_rating_count INTEGER,
    agency_trusted_badge BOOLEAN,
    agency_trust_score NUMERIC,
    agency_boost_priority INTEGER,
    agency_restriction_level TEXT,
    agency_additional_terms TEXT,
    distance_km DOUBLE PRECISION,
    is_booked BOOLEAN,
    booked_until TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        c.id AS car_id,
        c.brand,
        c.model,
        c.model_year,
        c.fuel_type,
        c.transmission,
        c.seats,
        c.primary_image_url,
        c.gallery_images,
        c.daily_price,
        COALESCE(c.deposit_amount, 0)::NUMERIC AS deposit_amount,
        c.city,
        a.id AS agency_id,
        a.name AS agency_name,
        a.rating_avg AS agency_rating,
        a.rating_count AS agency_rating_count,
        COALESCE(a.is_trusted_badge, false) AS agency_trusted_badge,
        COALESCE(a.trust_score, 70.00) AS agency_trust_score,
        COALESCE(a.boost_priority, 0) AS agency_boost_priority,
        COALESCE(a.restriction_level, 'none') AS agency_restriction_level,
        a.additional_terms AS agency_additional_terms,
        CASE
            WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
                 AND COALESCE(c.latitude, a.latitude) IS NOT NULL
                 AND COALESCE(c.longitude, a.longitude) IS NOT NULL
            THEN (
                6371 * acos(
                    LEAST(1.0, GREATEST(-1.0,
                        cos(radians(p_lat)) * cos(radians(COALESCE(c.latitude, a.latitude))) *
                        cos(radians(COALESCE(c.longitude, a.longitude)) - radians(p_lng)) +
                        sin(radians(p_lat)) * sin(radians(COALESCE(c.latitude, a.latitude)))
                    ))
                )
            )
            ELSE NULL
        END AS distance_km,
        COALESCE(bk.is_booked, false) AS is_booked,
        bk.booked_until
    FROM public.agency_cars c
    JOIN public.agencies a ON a.id = c.agency_id
    LEFT JOIN LATERAL (
        SELECT
            true AS is_booked,
            MAX(b.delivery_at + (b.days * INTERVAL '1 day')) AS booked_until
        FROM public.bookings b
        WHERE b.agency_car_id = c.id
          AND (
              b.status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress')
              OR (b.status = 'pending_payment' AND (b.expires_at IS NULL OR b.expires_at > NOW()))
          )
          AND b.delivery_at < (
              COALESCE(p_pickup_at, NOW()) + (GREATEST(COALESCE(p_days, 3), 3) * INTERVAL '1 day')
          )
          AND (b.delivery_at + (b.days * INTERVAL '1 day')) > COALESCE(p_pickup_at, NOW())
        GROUP BY b.agency_car_id
    ) bk ON true
    WHERE c.status = 'available'
      AND a.verification_status = 'verified'
      AND COALESCE(a.restriction_level, 'none') <> 'suspended'
      AND (p_city IS NULL OR LOWER(c.city) = LOWER(p_city))
    ORDER BY
        COALESCE(bk.is_booked, false) ASC,
        COALESCE(a.is_trusted_badge, false) DESC,
        COALESCE(a.boost_priority, 0) DESC,
        COALESCE(a.trust_score, 70) DESC,
        distance_km ASC NULLS LAST,
        c.created_at DESC;
$$;

-- (ب) إنشاء حجز جديد (الحد الأدنى 3 أيام + أقدمية رخصة سنتين + تسبيق 10% + تجميد الضمانة المالية)
DROP FUNCTION IF EXISTS public.create_booking(UUID, TEXT, TEXT, TEXT, INTEGER, TIMESTAMPTZ, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_booking(UUID, TEXT, TEXT, TEXT, INTEGER, TIMESTAMPTZ, UUID, TEXT, TEXT, TEXT, DATE, TEXT);
CREATE OR REPLACE FUNCTION public.create_booking(
    p_agency_car_id UUID,
    p_customer_name TEXT,
    p_customer_cin TEXT,
    p_customer_phone TEXT,
    p_days INTEGER,
    p_delivery_at TIMESTAMPTZ,
    p_platform_bank_id UUID DEFAULT NULL,
    p_customer_email TEXT DEFAULT NULL,
    p_delivery_notes TEXT DEFAULT NULL,
    p_customer_license_number TEXT DEFAULT NULL,
    p_customer_license_issue_date DATE DEFAULT NULL,
    p_pickup_location TEXT DEFAULT NULL
)
RETURNS TABLE (
    booking_id UUID,
    booking_code TEXT,
    total_amount NUMERIC,
    commission_amount NUMERIC,
    agency_payout_amount NUMERIC,
    deposit_amount NUMERIC,
    min_license_years_required INTEGER,
    bank_code TEXT,
    bank_holder_name TEXT,
    bank_rib TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_settings RECORD;
    v_min_years INTEGER := 2;
    v_car RECORD;
    v_bank_id UUID := NULL;
    v_bank_code TEXT := NULL;
    v_bank_holder TEXT := NULL;
    v_bank_rib TEXT := NULL;
    v_comm_rate NUMERIC(5,4) := 0.1000;
    v_total NUMERIC(10,2);
    v_commission NUMERIC(10,2);
    v_payout NUMERIC(10,2);
    v_deposit NUMERIC(10,2);
    v_code TEXT;
    v_booking_id UUID;
    v_norm_phone TEXT := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '[^0-9]', '', 'g');
    v_norm_cin TEXT := UPPER(TRIM(COALESCE(p_customer_cin, '')));
    v_pending_count INTEGER;
    v_end_at TIMESTAMPTZ;
    v_policy_snapshot JSONB;
BEGIN
    SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;
    IF FOUND THEN
        v_min_years := COALESCE(v_settings.min_license_years, 2);
        v_comm_rate := COALESCE(v_settings.default_commission_rate, 0.1000);
    END IF;

    IF p_days < 3 OR p_days > 90 THEN
        RAISE EXCEPTION 'الحد الأدنى للكراء هو 3 أيام (من 3 إلى 90 يوماً)';
    END IF;

    IF p_customer_license_issue_date IS NULL
       OR p_customer_license_issue_date > CURRENT_DATE
       OR p_customer_license_issue_date > (CURRENT_DATE - make_interval(years => v_min_years)) THEN
        RAISE EXCEPTION 'يجب أن تكون لديك رخصة سياقة منذ % على الأقل (% شهراً) لإتمام الحجز.',
            CASE WHEN v_min_years = 2 THEN 'سنتين' ELSE v_min_years::TEXT || ' سنوات' END,
            v_min_years * 12;
    END IF;

    -- منع إغراق النظام أو تعطيل أسطول الوكالات بحجوزات معلقة متعددة لنفس العميل
    -- (تُبطل الحجوزات المنتهية الصلاحية عبر المهمة المجدولة المستقلة expire_pending_bookings،
    -- مع استثناء المنتهية منها فوراً من عداد الحد الأقصى)
    SELECT COUNT(*) INTO v_pending_count
    FROM public.bookings b
    WHERE (
          b.status = 'payment_uploaded'
          OR (b.status = 'pending_payment' AND (b.expires_at IS NULL OR b.expires_at > NOW()))
      )
      AND (
          (LENGTH(v_norm_phone) >= 8 AND REGEXP_REPLACE(b.customer_phone, '[^0-9]', '', 'g') = v_norm_phone)
          OR (LENGTH(v_norm_cin) >= 4 AND UPPER(TRIM(b.customer_cin)) = v_norm_cin)
      );

    IF v_pending_count >= 2 THEN
        RAISE EXCEPTION 'لديك طلبان قيد المعالجة حالياً. يرجى إتمامهما أو انتظار المراجعة قبل إنشاء حجز جديد.';
    END IF;

    SELECT
        c.*,
        a.verification_status,
        COALESCE(a.restriction_level, 'none') AS agency_restriction_level,
        a.commission_override,
        a.additional_terms AS agency_additional_terms
    INTO v_car
    FROM public.agency_cars c
    JOIN public.agencies a ON a.id = c.agency_id
    WHERE c.id = p_agency_car_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'السيارة غير موجودة';
    END IF;

    IF v_car.status <> 'available' THEN
        RAISE EXCEPTION 'عذراً، هذه السيارة غير متاحة حالياً';
    END IF;

    IF v_car.verification_status <> 'verified' OR v_car.agency_restriction_level = 'suspended' THEN
        RAISE EXCEPTION 'هذه الوكالة غير متاحة للحجز حالياً';
    END IF;

    -- قفل سطر السيارة لمنع التزامن المزدوج (SELECT FOR UPDATE)
    PERFORM 1 FROM public.agency_cars WHERE id = p_agency_car_id FOR UPDATE;

    -- إعادة فحص التداخل الزمني داخل نفس المعاملة (بما في ذلك الحالات النشطة وreturned)
    v_end_at := p_delivery_at + (p_days * INTERVAL '1 day');
    IF EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE b.agency_car_id = v_car.id
          AND (
              b.status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress', 'returned')
              OR (b.status = 'pending_payment' AND (b.expires_at IS NULL OR b.expires_at > NOW()))
          )
          AND b.delivery_at < v_end_at
          AND (b.delivery_at + (b.days * INTERVAL '1 day')) > p_delivery_at
    ) THEN
        RAISE EXCEPTION 'عذراً، هذه السيارة محجوزة بالفعل في التواريخ المختارة. يرجى اختيار تاريخ آخر أو سيارة بديلة.';
    END IF;

    IF p_platform_bank_id IS NOT NULL THEN
        SELECT id, code, account_holder_name, rib
        INTO v_bank_id, v_bank_code, v_bank_holder, v_bank_rib
        FROM public.platform_banks
        WHERE id = p_platform_bank_id AND is_active = true;
    END IF;

    v_comm_rate := COALESCE(v_car.commission_override, v_comm_rate, 0.1000);
    v_total := ROUND(v_car.daily_price * p_days, 2);
    v_commission := ROUND(v_total * v_comm_rate, 2);
    v_payout := v_total - v_commission;
    v_deposit := COALESCE(v_car.deposit_amount, 0);

    IF v_deposit < 0 OR v_deposit > LEAST(3000, COALESCE(v_settings.max_deposit_amount, 3000)) THEN
        RAISE EXCEPTION 'قيمة الضمانة المالية لهذه السيارة تتجاوز السقف المعتمد حالياً (% درهم).', LEAST(3000, COALESCE(v_settings.max_deposit_amount, 3000));
    END IF;

    v_code := 'KRY-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 6));

    v_policy_snapshot := jsonb_build_object(
        'deposit_amount', v_deposit,
        'deposit_tier_label', CASE WHEN v_deposit = 0 THEN 'بدون ضمانة مالية' ELSE 'ضمانة مالية: ' || v_deposit::TEXT || ' درهم' END,
        'allow_check_guarantee', COALESCE(v_settings.allow_check_guarantee, false),
        'cheque_policy_note', COALESCE(v_settings.cheque_policy_note, ''),
        'min_license_years', v_min_years,
        'captured_at', NOW()
    );

    INSERT INTO public.bookings (
        booking_code,
        agency_car_id,
        agency_id,
        customer_user_id,
        customer_name,
        customer_cin,
        customer_phone,
        customer_email,
        customer_license_number,
        customer_license_issue_date,
        pickup_location,
        days,
        daily_price,
        deposit_amount,
        deposit_policy_snapshot,
        min_license_years_required,
        rental_terms_snapshot,
        delivery_at,
        delivery_notes,
        total_amount,
        commission_rate,
        commission_amount,
        agency_payout_amount,
        platform_bank_id,
        selected_bank_code,
        expires_at,
        status
    ) VALUES (
        v_code,
        v_car.id,
        v_car.agency_id,
        auth.uid(),
        TRIM(p_customer_name),
        v_norm_cin,
        TRIM(p_customer_phone),
        COALESCE(
            NULLIF(LOWER(TRIM(COALESCE(p_customer_email, ''))), ''),
            NULLIF(LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', ''))), '')
        ),
        NULLIF(UPPER(TRIM(COALESCE(p_customer_license_number, ''))), ''),
        p_customer_license_issue_date,
        NULLIF(TRIM(COALESCE(p_pickup_location, '')), ''),
        p_days,
        v_car.daily_price,
        v_deposit,
        v_policy_snapshot,
        v_min_years,
        v_car.agency_additional_terms,
        p_delivery_at,
        p_delivery_notes,
        v_total,
        v_comm_rate,
        v_commission,
        v_payout,
        v_bank_id,
        v_bank_code,
        NOW() + INTERVAL '2 hours',
        'pending_payment'
    )
    RETURNING id INTO v_booking_id;

    PERFORM public.log_audit_event(
        'customer',
        COALESCE(auth.uid()::TEXT, v_norm_phone),
        'booking_created',
        'booking',
        v_booking_id::TEXT,
        jsonb_build_object(
            'booking_code', v_code,
            'deposit_amount', v_deposit,
            'daily_price', v_car.daily_price,
            'is_guest', (auth.uid() IS NULL)
        )
    );

    RETURN QUERY SELECT
        v_booking_id,
        v_code,
        v_total,
        v_commission,
        v_payout,
        v_deposit,
        v_min_years,
        v_bank_code,
        v_bank_holder,
        v_bank_rib;
END;
$$;

-- (ج) إرفاق وصل التحويل البنكي من طرف العميل واختيار البنك (مع دعم مفتاح الإديمبوتنسي والتدقيق الأمني)
DROP FUNCTION IF EXISTS public.submit_payment_receipt(UUID, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.submit_payment_receipt(UUID, TEXT, UUID, TEXT, UUID);
CREATE OR REPLACE FUNCTION public.submit_payment_receipt(
    p_booking_id UUID,
    p_booking_code TEXT,
    p_platform_bank_id UUID,
    p_receipt_url TEXT,
    p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_bank RECORD;
    v_existing RECORD;
    v_updated_booking RECORD;
    v_clean_receipt TEXT := NULLIF(TRIM(COALESCE(p_receipt_url, '')), '');
BEGIN
    IF v_clean_receipt IS NULL THEN
        RAISE EXCEPTION 'يرجى إرفاق رابط أو صورة وصل التحويل البنكي.';
    END IF;

    IF p_idempotency_key IS NOT NULL THEN
        SELECT id, booking_code, status, receipt_url, receipt_uploaded_at, idempotency_key
        INTO v_existing
        FROM public.bookings
        WHERE idempotency_key = p_idempotency_key;

        IF FOUND THEN
            IF v_existing.id <> p_booking_id THEN
                RAISE EXCEPTION 'مفتاح العملية (Idempotency Key) مستخدم مسبقاً لحجز آخر.';
            END IF;

            IF UPPER(TRIM(v_existing.booking_code)) <> UPPER(TRIM(COALESCE(p_booking_code, ''))) THEN
                RAISE EXCEPTION 'بيانات الحجز غير متطابقة مع مفتاح العملية.';
            END IF;

            PERFORM public.log_audit_event(
                'customer',
                COALESCE(auth.uid()::TEXT, 'customer'),
                'payment_receipt_idempotent_replay',
                'booking',
                v_existing.id::TEXT,
                jsonb_build_object(
                    'booking_code', v_existing.booking_code,
                    'receipt_url', v_existing.receipt_url,
                    'idempotency_key', p_idempotency_key
                )
            );

            RETURN jsonb_build_object(
                'confirmed', true,
                'booking_id', v_existing.id,
                'booking_code', v_existing.booking_code,
                'status', v_existing.status,
                'receipt_url', v_existing.receipt_url,
                'receipt_uploaded_at', v_existing.receipt_uploaded_at,
                'idempotency_key', v_existing.idempotency_key,
                'idempotent_replay', true
            );
        END IF;
    END IF;

    SELECT * INTO v_bank
    FROM public.platform_banks
    WHERE id = p_platform_bank_id AND is_active = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البنك المختار غير متاح';
    END IF;

    UPDATE public.bookings
    SET
        platform_bank_id = v_bank.id,
        selected_bank_code = v_bank.code,
        receipt_url = v_clean_receipt,
        receipt_uploaded_at = NOW(),
        expires_at = NULL,
        idempotency_key = COALESCE(idempotency_key, p_idempotency_key),
        status = 'payment_uploaded'
    WHERE id = p_booking_id
      AND UPPER(TRIM(booking_code)) = UPPER(TRIM(p_booking_code))
      AND status IN ('pending_payment', 'payment_uploaded')
    RETURNING id, booking_code, status, receipt_url, receipt_uploaded_at, idempotency_key
    INTO v_updated_booking;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود أو لا يمكن تعديل وصل الدفع في هذه المرحلة';
    END IF;

    PERFORM public.log_audit_event(
        'customer',
        COALESCE(auth.uid()::TEXT, 'customer'),
        'payment_receipt_submitted',
        'booking',
        v_updated_booking.id::TEXT,
        jsonb_build_object(
            'booking_code', v_updated_booking.booking_code,
            'bank_code', v_bank.code,
            'receipt_url', v_updated_booking.receipt_url,
            'idempotency_key', p_idempotency_key
        )
    );

    RETURN jsonb_build_object(
        'confirmed', true,
        'booking_id', v_updated_booking.id,
        'booking_code', v_updated_booking.booking_code,
        'status', v_updated_booking.status,
        'receipt_url', v_updated_booking.receipt_url,
        'receipt_uploaded_at', v_updated_booking.receipt_uploaded_at,
        'idempotency_key', v_updated_booking.idempotency_key,
        'idempotent_replay', false
    );
END;
$$;

-- (د) تسجيل وكالة جديدة برقم الهاتف + الرمز السري + الإقرار الإلزامي وإصدار جلسة مؤقتة
DROP FUNCTION IF EXISTS public.register_agency_by_phone(TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, BOOLEAN);
CREATE OR REPLACE FUNCTION public.register_agency_by_phone(
    p_name TEXT,
    p_phone TEXT,
    p_city TEXT,
    p_pin TEXT,
    p_lat DOUBLE PRECISION DEFAULT NULL,
    p_lng DOUBLE PRECISION DEFAULT NULL,
    p_terms_accepted BOOLEAN DEFAULT false
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    phone TEXT,
    city TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verification_status TEXT,
    rating_avg NUMERIC,
    rating_count INTEGER,
    terms_accepted_at TIMESTAMPTZ,
    trust_score NUMERIC,
    is_trusted_badge BOOLEAN,
    restriction_level TEXT,
    warning_count INTEGER,
    additional_terms TEXT,
    session_token TEXT,
    session_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_norm_phone TEXT := REGEXP_REPLACE(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
    v_clean_pin TEXT := TRIM(COALESCE(p_pin, ''));
    v_agency RECORD;
    v_session_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '4 hours';
    v_session_id UUID;
BEGIN
    IF NOT COALESCE(p_terms_accepted, false) THEN
        RAISE EXCEPTION 'يجب الموافقة على الإقرار الإلزامي وسياسة المنصة قبل التسجيل.';
    END IF;

    IF LENGTH(TRIM(COALESCE(p_name, ''))) < 2 THEN
        RAISE EXCEPTION 'يرجى إدخال اسم الوكالة الصحيح.';
    END IF;

    IF LENGTH(v_norm_phone) < 9 THEN
        RAISE EXCEPTION 'يرجى إدخال رقم هاتف مغربي صحيح.';
    END IF;

    IF LENGTH(v_clean_pin) < 4 THEN
        RAISE EXCEPTION 'الرمز السري يجب أن يتكون من 4 رموز أو أرقام على الأقل.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.agencies a
        WHERE REGEXP_REPLACE(a.phone, '[^0-9]', '', 'g') = v_norm_phone
    ) THEN
        RAISE EXCEPTION 'رقم الهاتف هذا مسجل مسبقاً. يرجى تسجيل الدخول مباشرة.';
    END IF;

    INSERT INTO public.agencies (
        owner_id,
        name,
        phone,
        city,
        latitude,
        longitude,
        pin_hash,
        terms_accepted_at,
        bank_name,
        bank_rib,
        verification_status
    ) VALUES (
        auth.uid(),
        TRIM(p_name),
        TRIM(p_phone),
        TRIM(p_city),
        p_lat,
        p_lng,
        crypt(v_clean_pin, gen_salt('bf')),
        NOW(),
        '',
        '',
        'pending'
    )
    RETURNING * INTO v_agency;

    v_session_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_session_token, 'sha256'), 'hex');

    INSERT INTO public.agency_sessions (agency_id, token_hash, auth_method, expires_at)
    VALUES (v_agency.id, v_token_hash, 'registration', v_expires_at)
    RETURNING id INTO v_session_id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_registered',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object(
            'city', v_agency.city,
            'verification_status', v_agency.verification_status,
            'session_id', v_session_id,
            'expires_at', v_expires_at
        )
    );

    RETURN QUERY SELECT
        v_agency.id,
        v_agency.name,
        v_agency.phone,
        v_agency.city,
        v_agency.latitude,
        v_agency.longitude,
        v_agency.verification_status,
        v_agency.rating_avg,
        v_agency.rating_count,
        v_agency.terms_accepted_at,
        v_agency.trust_score,
        v_agency.is_trusted_badge,
        v_agency.restriction_level,
        v_agency.warning_count,
        v_agency.additional_terms,
        v_session_token,
        v_expires_at;
END;
$$;

-- (هـ) دخول الوكالة برقم الهاتف والرمز السري وإصدار جلسة مؤقتة قابلة للإلغاء (دون تخزين PIN في المتصفح)
DROP FUNCTION IF EXISTS public.login_agency_by_phone(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.login_agency_by_phone(
    p_phone TEXT,
    p_pin TEXT
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    phone TEXT,
    city TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verification_status TEXT,
    rating_avg NUMERIC,
    rating_count INTEGER,
    terms_accepted_at TIMESTAMPTZ,
    trust_score NUMERIC,
    is_trusted_badge BOOLEAN,
    restriction_level TEXT,
    warning_count INTEGER,
    additional_terms TEXT,
    session_token TEXT,
    session_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_norm_phone TEXT := REGEXP_REPLACE(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
    v_clean_pin TEXT := TRIM(COALESCE(p_pin, ''));
    v_agency RECORD;
    v_session_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '4 hours';
    v_session_id UUID;
BEGIN
    SELECT * INTO v_agency
    FROM public.agencies a
    WHERE REGEXP_REPLACE(a.phone, '[^0-9]', '', 'g') = v_norm_phone
      AND a.pin_hash IS NOT NULL
      AND a.pin_hash = crypt(v_clean_pin, a.pin_hash);

    IF NOT FOUND THEN
        RAISE EXCEPTION 'رقم الهاتف أو الرمز السري غير صحيح.';
    END IF;

    v_session_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_session_token, 'sha256'), 'hex');

    INSERT INTO public.agency_sessions (agency_id, token_hash, auth_method, expires_at)
    VALUES (v_agency.id, v_token_hash, 'pin', v_expires_at)
    RETURNING id INTO v_session_id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_login_succeeded',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object(
            'city', v_agency.city,
            'verification_status', v_agency.verification_status,
            'session_id', v_session_id,
            'expires_at', v_expires_at
        )
    );

    RETURN QUERY SELECT
        v_agency.id,
        v_agency.name,
        v_agency.phone,
        v_agency.city,
        v_agency.latitude,
        v_agency.longitude,
        v_agency.verification_status,
        v_agency.rating_avg,
        v_agency.rating_count,
        v_agency.terms_accepted_at,
        v_agency.trust_score,
        v_agency.is_trusted_badge,
        v_agency.restriction_level,
        v_agency.warning_count,
        v_agency.additional_terms,
        v_session_token,
        v_expires_at;
END;
$$;

-- (هـ-2) دخول الوكالة عبر Supabase Auth OTP أو Magic Link وربط owner_id تلقائياً عند التحقق من الهاتف
DROP FUNCTION IF EXISTS public.login_agency_with_auth();
CREATE OR REPLACE FUNCTION public.login_agency_with_auth()
RETURNS TABLE (
    id UUID,
    name TEXT,
    phone TEXT,
    city TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verification_status TEXT,
    rating_avg NUMERIC,
    rating_count INTEGER,
    terms_accepted_at TIMESTAMPTZ,
    trust_score NUMERIC,
    is_trusted_badge BOOLEAN,
    restriction_level TEXT,
    warning_count INTEGER,
    additional_terms TEXT,
    session_token TEXT,
    session_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_user RECORD;
    v_norm_phone TEXT := '';
    v_agency RECORD;
    v_session_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '4 hours';
    v_session_id UUID;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'يجب تسجيل الدخول عبر رمز التحقق (OTP) أولاً.';
    END IF;

    SELECT * INTO v_agency
    FROM public.agencies a
    WHERE a.owner_id = v_uid
    LIMIT 1;

    IF NOT FOUND THEN
        SELECT u.phone, u.phone_confirmed_at
        INTO v_user
        FROM auth.users u
        WHERE u.id = v_uid;

        IF FOUND AND v_user.phone_confirmed_at IS NOT NULL THEN
            v_norm_phone := public.normalize_moroccan_phone(v_user.phone);
        ELSE
            v_norm_phone := public.normalize_moroccan_phone(auth.jwt() ->> 'phone');
        END IF;

        IF LENGTH(v_norm_phone) >= 8 THEN
            SELECT * INTO v_agency
            FROM public.agencies a
            WHERE public.normalize_moroccan_phone(a.phone) = v_norm_phone
              AND (a.owner_id IS NULL OR a.owner_id = v_uid)
            LIMIT 1;

            IF FOUND AND v_agency.owner_id IS NULL THEN
                UPDATE public.agencies
                SET owner_id = v_uid,
                    updated_at = NOW()
                WHERE public.agencies.id = v_agency.id
                RETURNING * INTO v_agency;

                PERFORM public.log_audit_event(
                    'agency',
                    v_agency.id::TEXT,
                    'agency_auth_owner_linked',
                    'agency',
                    v_agency.id::TEXT,
                    jsonb_build_object('owner_id', v_uid, 'via', 'otp')
                );
            END IF;
        END IF;
    END IF;

    IF v_agency.id IS NULL THEN
        RAISE EXCEPTION 'لا توجد وكالة مرتبطة بهذا الحساب أو رقم الهاتف.';
    END IF;

    v_session_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_session_token, 'sha256'), 'hex');

    INSERT INTO public.agency_sessions (agency_id, token_hash, auth_method, expires_at)
    VALUES (v_agency.id, v_token_hash, 'supabase_otp', v_expires_at)
    RETURNING id INTO v_session_id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_auth_login_succeeded',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object('owner_id', v_uid, 'session_id', v_session_id, 'expires_at', v_expires_at)
    );

    RETURN QUERY SELECT
        v_agency.id,
        v_agency.name,
        v_agency.phone,
        v_agency.city,
        v_agency.latitude,
        v_agency.longitude,
        v_agency.verification_status,
        v_agency.rating_avg,
        v_agency.rating_count,
        v_agency.terms_accepted_at,
        v_agency.trust_score,
        v_agency.is_trusted_badge,
        v_agency.restriction_level,
        v_agency.warning_count,
        v_agency.additional_terms,
        v_session_token,
        v_expires_at;
END;
$$;

-- دالة مساعدة للتحقق من جلسة الوكالة (عبر auth.uid() أو session_token مؤقت أو PIN)
DROP FUNCTION IF EXISTS public.verify_agency_credentials(UUID, TEXT);
DROP FUNCTION IF EXISTS public.verify_agency_credentials(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.verify_agency_credentials(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS public.agencies
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_clean_pin TEXT := NULLIF(TRIM(COALESCE(p_pin, '')), '');
    v_clean_token TEXT := NULLIF(TRIM(COALESCE(p_session_token, '')), '');
    v_token_hash TEXT := CASE
        WHEN NULLIF(TRIM(COALESCE(p_session_token, '')), '') IS NOT NULL
            THEN encode(extensions.digest(TRIM(p_session_token), 'sha256'), 'hex')
        ELSE NULL
    END;
BEGIN
    SELECT * INTO v_agency
    FROM public.agencies a
    WHERE a.id = p_agency_id
      AND (
          a.owner_id = auth.uid()
          OR (
              v_token_hash IS NOT NULL
              AND EXISTS (
                  SELECT 1
                  FROM public.agency_sessions s
                  WHERE s.agency_id = a.id
                    AND s.token_hash = v_token_hash
                    AND s.revoked_at IS NULL
                    AND s.expires_at > NOW()
              )
          )
          OR (
              v_clean_pin IS NOT NULL
              AND a.pin_hash IS NOT NULL
              AND a.pin_hash = crypt(v_clean_pin, a.pin_hash)
          )
      );

    IF NOT FOUND THEN
        RAISE EXCEPTION 'تعذر التحقق من صلاحية الوكالة أو انتهت الجلسة. يرجى إعادة تسجيل الدخول.';
    END IF;

    RETURN v_agency;
END;
$$;

-- التحقق من صلاحية جلسة الوكالة واسترجاع بياناتها بدون إعادة إرسال PIN
DROP FUNCTION IF EXISTS public.agency_verify_session(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.agency_verify_session(
    p_agency_id UUID DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    phone TEXT,
    city TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verification_status TEXT,
    rating_avg NUMERIC,
    rating_count INTEGER,
    terms_accepted_at TIMESTAMPTZ,
    trust_score NUMERIC,
    is_trusted_badge BOOLEAN,
    restriction_level TEXT,
    warning_count INTEGER,
    additional_terms TEXT,
    session_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_token TEXT := NULLIF(TRIM(COALESCE(p_session_token, '')), '');
    v_token_hash TEXT := CASE
        WHEN NULLIF(TRIM(COALESCE(p_session_token, '')), '') IS NOT NULL
            THEN encode(extensions.digest(TRIM(p_session_token), 'sha256'), 'hex')
        ELSE NULL
    END;
    v_agency RECORD;
    v_expires_at TIMESTAMPTZ := NULL;
BEGIN
    IF v_token_hash IS NOT NULL THEN
        SELECT a.*, s.expires_at AS active_expires_at
        INTO v_agency
        FROM public.agency_sessions s
        JOIN public.agencies a ON a.id = s.agency_id
        WHERE s.token_hash = v_token_hash
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND (p_agency_id IS NULL OR a.id = p_agency_id)
        LIMIT 1;

        IF FOUND THEN
            v_expires_at := v_agency.active_expires_at;
        END IF;
    END IF;

    IF v_agency.id IS NULL AND auth.uid() IS NOT NULL THEN
        SELECT a.* INTO v_agency
        FROM public.agencies a
        WHERE a.owner_id = auth.uid()
          AND (p_agency_id IS NULL OR a.id = p_agency_id)
        LIMIT 1;
        IF FOUND THEN
            v_expires_at := NOW() + INTERVAL '4 hours';
        END IF;
    END IF;

    IF v_agency.id IS NULL THEN
        RAISE EXCEPTION 'انتهت صلاحية جلسة الوكالة أو أنها غير صالحة.';
    END IF;

    RETURN QUERY SELECT
        v_agency.id,
        v_agency.name,
        v_agency.phone,
        v_agency.city,
        v_agency.latitude,
        v_agency.longitude,
        v_agency.verification_status,
        v_agency.rating_avg,
        v_agency.rating_count,
        v_agency.terms_accepted_at,
        v_agency.trust_score,
        v_agency.is_trusted_badge,
        v_agency.restriction_level,
        v_agency.warning_count,
        v_agency.additional_terms,
        v_expires_at;
END;
$$;

-- إلغاء جلسة الوكالة عند تسجيل الخروج
DROP FUNCTION IF EXISTS public.agency_revoke_session(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.agency_revoke_session(
    p_agency_id UUID DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_token TEXT := NULLIF(TRIM(COALESCE(p_session_token, '')), '');
    v_token_hash TEXT := CASE
        WHEN NULLIF(TRIM(COALESCE(p_session_token, '')), '') IS NOT NULL
            THEN encode(extensions.digest(TRIM(p_session_token), 'sha256'), 'hex')
        ELSE NULL
    END;
    v_revoked RECORD;
BEGIN
    IF v_token_hash IS NOT NULL THEN
        UPDATE public.agency_sessions
        SET revoked_at = NOW()
        WHERE token_hash = v_token_hash
          AND revoked_at IS NULL
          AND (p_agency_id IS NULL OR agency_id = p_agency_id)
        RETURNING id, agency_id INTO v_revoked;

        IF FOUND THEN
            PERFORM public.log_audit_event(
                'agency',
                v_revoked.agency_id::TEXT,
                'agency_session_revoked',
                'agency_session',
                v_revoked.id::TEXT,
                '{}'::JSONB
            );
            RETURN true;
        END IF;
    END IF;

    IF auth.uid() IS NOT NULL THEN
        UPDATE public.agency_sessions s
        SET revoked_at = NOW()
        FROM public.agencies a
        WHERE s.agency_id = a.id
          AND a.owner_id = auth.uid()
          AND s.revoked_at IS NULL
          AND (p_agency_id IS NULL OR a.id = p_agency_id);

        IF FOUND THEN
            PERFORM public.log_audit_event(
                'agency',
                COALESCE(p_agency_id::TEXT, auth.uid()::TEXT),
                'agency_session_revoked',
                'agency',
                COALESCE(p_agency_id::TEXT, auth.uid()::TEXT),
                jsonb_build_object('via', 'auth_uid')
            );
            RETURN true;
        END IF;
    END IF;

    RETURN false;
END;
$$;

-- ربط حساب Supabase Auth بملكية الوكالة
DROP FUNCTION IF EXISTS public.agency_link_auth_owner(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.agency_link_auth_owner(
    p_agency_id UUID,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_agency public.agencies;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'يجب تسجيل الدخول بحساب Supabase Auth أولاً لربطه بالوكالة.';
    END IF;

    v_agency := public.verify_agency_credentials(p_agency_id, NULL, p_session_token);

    UPDATE public.agencies
    SET owner_id = v_uid,
        updated_at = NOW()
    WHERE id = v_agency.id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_auth_owner_linked',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object('owner_id', v_uid)
    );

    RETURN true;
END;
$$;

-- (و) جلب أسطول الوكالة من السحابة
DROP FUNCTION IF EXISTS public.agency_get_cars(UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_get_cars(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_get_cars(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS SETOF public.agency_cars
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);
    RETURN QUERY
    SELECT * FROM public.agency_cars
    WHERE agency_id = v_agency.id
    ORDER BY created_at DESC;
END;
$$;

-- (ز) إضافة سيارة للوكالة انطلاقاً من الكتالوج المركزي مع اختيار الضمانة المالية المعتمدة
DROP FUNCTION IF EXISTS public.agency_add_catalog_car(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.agency_add_catalog_car(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, INTEGER, TEXT, NUMERIC);
DROP FUNCTION IF EXISTS public.agency_add_catalog_car(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, INTEGER, TEXT, NUMERIC, TEXT);
CREATE OR REPLACE FUNCTION public.agency_add_catalog_car(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_catalog_id UUID DEFAULT NULL,
    p_brand TEXT DEFAULT NULL,
    p_model TEXT DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_fuel_type TEXT DEFAULT 'diesel',
    p_transmission TEXT DEFAULT 'manual',
    p_daily_price NUMERIC DEFAULT NULL,
    p_model_year INTEGER DEFAULT 2025,
    p_seats INTEGER DEFAULT 5,
    p_color TEXT DEFAULT NULL,
    p_deposit_amount NUMERIC DEFAULT 0,
    p_session_token TEXT DEFAULT NULL
)
RETURNS public.agency_cars
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_catalog RECORD;
    v_brand TEXT;
    v_model TEXT;
    v_img TEXT;
    v_seats INTEGER;
    v_inserted public.agency_cars;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF v_agency.restriction_level = 'suspended' OR v_agency.verification_status = 'suspended' THEN
        RAISE EXCEPTION 'حساب الوكالة موقوف حالياً ولا يمكن إضافة سيارات جديدة.';
    END IF;

    IF p_daily_price IS NULL OR p_daily_price <= 0 THEN
        RAISE EXCEPTION 'يرجى إدخال سعر يومي صالح أكبر من 0 درهم.';
    END IF;

    IF p_catalog_id IS NOT NULL THEN
        SELECT * INTO v_catalog FROM public.car_catalog WHERE id = p_catalog_id;
    END IF;

    v_brand := COALESCE(v_catalog.brand, NULLIF(TRIM(p_brand), ''));
    v_model := COALESCE(v_catalog.model, NULLIF(TRIM(p_model), ''));
    v_img := COALESCE(NULLIF(TRIM(v_catalog.image_url), ''), NULLIF(TRIM(p_image_url), ''));
    v_seats := COALESCE(v_catalog.seats, p_seats, 5);

    IF v_brand IS NULL OR v_model IS NULL OR v_img IS NULL THEN
        RAISE EXCEPTION 'يجب اختيار السيارة من الكتالوج المركزي للمنصة.';
    END IF;

    INSERT INTO public.agency_cars (
        agency_id,
        catalog_id,
        brand,
        model,
        model_year,
        color,
        fuel_type,
        transmission,
        seats,
        primary_image_url,
        gallery_images,
        daily_price,
        deposit_amount,
        city,
        latitude,
        longitude,
        status
    ) VALUES (
        v_agency.id,
        v_catalog.id,
        v_brand,
        v_model,
        p_model_year,
        NULLIF(TRIM(COALESCE(p_color, '')), ''),
        p_fuel_type,
        p_transmission,
        v_seats,
        v_img,
        ARRAY[v_img],
        p_daily_price,
        COALESCE(p_deposit_amount, 0),
        v_agency.city,
        v_agency.latitude,
        v_agency.longitude,
        'available'
    )
    RETURNING * INTO v_inserted;

    PERFORM public.recalculate_agency_trust_score(v_agency.id);
    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'car_added',
        'agency_car',
        v_inserted.id::TEXT,
        jsonb_build_object('daily_price', p_daily_price, 'deposit_amount', COALESCE(p_deposit_amount, 0))
    );

    RETURN v_inserted;
END;
$$;

-- (ح) تعديل السعر اليومي أو الضمانة المالية أو حالة التوفر لسيارة الوكالة
DROP FUNCTION IF EXISTS public.agency_update_car(UUID, TEXT, UUID, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.agency_update_car(UUID, TEXT, UUID, NUMERIC, TEXT, NUMERIC);
DROP FUNCTION IF EXISTS public.agency_update_car(UUID, TEXT, UUID, NUMERIC, TEXT, NUMERIC, TEXT);
CREATE OR REPLACE FUNCTION public.agency_update_car(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_car_id UUID DEFAULT NULL,
    p_daily_price NUMERIC DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_deposit_amount NUMERIC DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS public.agency_cars
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_updated public.agency_cars;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF p_daily_price IS NOT NULL AND p_daily_price <= 0 THEN
        RAISE EXCEPTION 'السعر اليومي يجب أن يكون أكبر من 0 درهم.';
    END IF;

    UPDATE public.agency_cars
    SET
        daily_price = COALESCE(p_daily_price, daily_price),
        status = COALESCE(p_status, status),
        deposit_amount = COALESCE(p_deposit_amount, deposit_amount)
    WHERE id = p_car_id
      AND agency_id = v_agency.id
    RETURNING * INTO v_updated;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'السيارة غير موجودة ضمن أسطول وكالتك.';
    END IF;

    PERFORM public.recalculate_agency_trust_score(v_agency.id);
    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'car_updated',
        'agency_car',
        p_car_id::TEXT,
        jsonb_build_object(
            'daily_price', v_updated.daily_price,
            'deposit_amount', v_updated.deposit_amount,
            'status', v_updated.status
        )
    );

    RETURN v_updated;
END;
$$;

-- (ط) حذف سيارة من أسطول الوكالة
DROP FUNCTION IF EXISTS public.agency_delete_car(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.agency_delete_car(UUID, TEXT, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.agency_delete_car(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_car_id UUID DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_deleted INTEGER;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF EXISTS (
        SELECT 1 FROM public.bookings
        WHERE agency_car_id = p_car_id
          AND status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress', 'refund_requested')
    ) THEN
        RAISE EXCEPTION 'لا يمكن حذف سيارة مرتبطة بحجوزات نشطة حالياً. يمكنك جعلها غير متاحة مؤقتاً.';
    END IF;

    DELETE FROM public.agency_cars
    WHERE id = p_car_id AND agency_id = v_agency.id;

    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    IF v_deleted > 0 THEN
        PERFORM public.log_audit_event('agency', v_agency.id::TEXT, 'car_deleted', 'agency_car', p_car_id::TEXT, '{}'::JSONB);
    END IF;
    RETURN v_deleted > 0;
END;
$$;

-- (ي) تحديث بيانات الوكالة الأساسية والشروط الإضافية المتوافقة
DROP FUNCTION IF EXISTS public.agency_update_profile(UUID, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION);
DROP FUNCTION IF EXISTS public.agency_update_profile(UUID, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT);
DROP FUNCTION IF EXISTS public.agency_update_profile(UUID, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_update_profile(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_name TEXT DEFAULT NULL,
    p_phone TEXT DEFAULT NULL,
    p_city TEXT DEFAULT NULL,
    p_lat DOUBLE PRECISION DEFAULT NULL,
    p_lng DOUBLE PRECISION DEFAULT NULL,
    p_additional_terms TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    phone TEXT,
    city TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verification_status TEXT,
    rating_avg NUMERIC,
    rating_count INTEGER,
    terms_accepted_at TIMESTAMPTZ,
    trust_score NUMERIC,
    is_trusted_badge BOOLEAN,
    restriction_level TEXT,
    warning_count INTEGER,
    additional_terms TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_norm_phone TEXT := REGEXP_REPLACE(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
    v_updated public.agencies;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF EXISTS (
        SELECT 1 FROM public.agencies a
        WHERE a.id <> v_agency.id
          AND REGEXP_REPLACE(a.phone, '[^0-9]', '', 'g') = v_norm_phone
    ) THEN
        RAISE EXCEPTION 'رقم الهاتف مستعمل من طرف وكالة أخرى.';
    END IF;

    UPDATE public.agencies
    SET
        name = TRIM(p_name),
        phone = TRIM(p_phone),
        city = TRIM(p_city),
        latitude = COALESCE(p_lat, latitude),
        longitude = COALESCE(p_lng, longitude),
        additional_terms = CASE
            WHEN p_additional_terms IS NULL THEN additional_terms
            ELSE NULLIF(TRIM(p_additional_terms), '')
        END
    WHERE public.agencies.id = v_agency.id
    RETURNING * INTO v_updated;

    UPDATE public.agency_cars
    SET
        city = v_updated.city,
        latitude = v_updated.latitude,
        longitude = v_updated.longitude
    WHERE agency_id = v_updated.id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_profile_updated',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object(
            'city', v_updated.city,
            'has_additional_terms', (v_updated.additional_terms IS NOT NULL)
        )
    );

    RETURN QUERY SELECT
        v_updated.id,
        v_updated.name,
        v_updated.phone,
        v_updated.city,
        v_updated.latitude,
        v_updated.longitude,
        v_updated.verification_status,
        v_updated.rating_avg,
        v_updated.rating_count,
        v_updated.terms_accepted_at,
        v_updated.trust_score,
        v_updated.is_trusted_badge,
        v_updated.restriction_level,
        v_updated.warning_count,
        v_updated.additional_terms;
END;
$$;

-- (ي-2) تغيير الرمز السري (PIN) وإلغاء الجلسات السابقة وإصدار جلسة جديدة
DROP FUNCTION IF EXISTS public.agency_change_pin(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.agency_change_pin(UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_change_pin(
    p_agency_id UUID,
    p_current_pin TEXT DEFAULT NULL,
    p_new_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_clean_new TEXT := TRIM(COALESCE(p_new_pin, ''));
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_current_pin, p_session_token);

    IF LENGTH(v_clean_new) < 4 THEN
        RAISE EXCEPTION 'الرمز السري الجديد يجب أن يتكون من 4 أرقام أو رموز على الأقل.';
    END IF;

    IF v_clean_new = TRIM(COALESCE(p_current_pin, '')) THEN
        RAISE EXCEPTION 'الرمز السري الجديد يجب أن يكون مختلفاً عن الرمز الحالي.';
    END IF;

    UPDATE public.agencies
    SET pin_hash = extensions.crypt(v_clean_new, extensions.gen_salt('bf'))
    WHERE id = v_agency.id;

    UPDATE public.agency_sessions
    SET revoked_at = NOW()
    WHERE agency_id = v_agency.id
      AND revoked_at IS NULL;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_pin_changed',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object('previous_sessions_revoked', true)
    );

    RETURN true;
END;
$$;

-- (ك) حذف الوكالة وأسطولها نهائياً من قاعدة البيانات السحابية
DROP FUNCTION IF EXISTS public.agency_delete_account(UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_delete_account(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_delete_account(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF EXISTS (
        SELECT 1 FROM public.bookings
        WHERE agency_id = v_agency.id
          AND status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress', 'refund_requested')
    ) THEN
        RAISE EXCEPTION 'لا يمكن حذف الوكالة حالياً لوجود حجوزات نشطة قيد التنفيذ أو المراجعة.';
    END IF;

    DELETE FROM public.agencies WHERE id = v_agency.id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_account_deleted',
        'agency',
        v_agency.id::TEXT,
        jsonb_build_object('city', v_agency.city)
    );

    RETURN true;
END;
$$;

-- (ل) جلب حجوزات الوكالة (بوابة حماية الخصوصية: مكشوف فقط في الحالات المؤكدة/النشطة، ومقنّع قبل الدفع وبعد الإغلاق)
DROP FUNCTION IF EXISTS public.agency_get_bookings(UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_get_bookings(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_get_bookings(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    booking_code TEXT,
    agency_car_id UUID,
    customer_name TEXT,
    customer_cin TEXT,
    customer_phone TEXT,
    customer_license_number TEXT,
    customer_license_issue_date DATE,
    pickup_location TEXT,
    days INTEGER,
    daily_price NUMERIC,
    deposit_amount NUMERIC,
    min_license_years_required INTEGER,
    total_amount NUMERIC,
    commission_amount NUMERIC,
    agency_payout_amount NUMERIC,
    delivery_at TIMESTAMPTZ,
    status TEXT,
    selected_bank_code TEXT,
    receipt_url TEXT,
    created_at TIMESTAMPTZ,
    car_brand TEXT,
    car_model TEXT,
    car_image TEXT,
    car_city TEXT,
    agency_ack_status TEXT,
    agency_ack_at TIMESTAMPTZ,
    agency_ack_note TEXT,
    reassigned_at TIMESTAMPTZ,
    dispute_flag TEXT,
    rejected_reason TEXT,
    delivery_checklist JSONB,
    return_checklist JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    RETURN QUERY
    SELECT
        b.id,
        b.booking_code,
        b.agency_car_id,
        CASE
            WHEN b.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress') THEN 'عميل محمي الخصوصية'
            ELSE b.customer_name
        END AS customer_name,
        CASE
            WHEN b.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress') THEN '••••••••'
            ELSE b.customer_cin
        END AS customer_cin,
        CASE
            WHEN b.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress') THEN 'محجوب لحماية الخصوصية'
            ELSE b.customer_phone
        END AS customer_phone,
        CASE
            WHEN b.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress') THEN NULL::TEXT
            ELSE b.customer_license_number
        END AS customer_license_number,
        CASE
            WHEN b.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress') THEN NULL::DATE
            ELSE b.customer_license_issue_date
        END AS customer_license_issue_date,
        CASE
            WHEN b.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress') THEN COALESCE(c.city, v_agency.city)
            ELSE b.pickup_location
        END AS pickup_location,
        b.days,
        b.daily_price,
        COALESCE(b.deposit_amount, 0) AS deposit_amount,
        COALESCE(b.min_license_years_required, 2) AS min_license_years_required,
        b.total_amount,
        b.commission_amount,
        b.agency_payout_amount,
        b.delivery_at,
        b.status,
        b.selected_bank_code,
        NULL::TEXT AS receipt_url,
        b.created_at,
        c.brand AS car_brand,
        c.model AS car_model,
        c.primary_image_url AS car_image,
        COALESCE(c.city, v_agency.city) AS car_city,
        b.agency_ack_status,
        b.agency_ack_at,
        b.agency_ack_note,
        b.reassigned_at,
        b.dispute_flag,
        b.rejected_reason,
        b.delivery_checklist,
        b.return_checklist
    FROM public.bookings b
    LEFT JOIN public.agency_cars c ON c.id = b.agency_car_id
    WHERE b.agency_id = v_agency.id
      AND b.status IN (
          'payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup',
          'car_delivered', 'rental_in_progress', 'returned', 'completed',
          'refund_requested', 'refunded', 'rejected', 'disputed'
      )
    ORDER BY
        CASE
            WHEN b.status = 'payment_uploaded' THEN 0
            WHEN b.status IN ('payment_verified', 'confirmed', 'ready_for_pickup') THEN 1
            WHEN b.status IN ('car_delivered', 'rental_in_progress') THEN 2
            ELSE 3
        END,
        b.created_at DESC;
END;
$$;

-- تأكيد التوفر المسبق أو الاعتذار من طرف الوكالة (بدون كشف بيانات العميل)
DROP FUNCTION IF EXISTS public.agency_respond_precheck(UUID, TEXT, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.agency_respond_precheck(UUID, TEXT, UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_respond_precheck(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_ack_status TEXT DEFAULT NULL,
    p_note TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF p_ack_status NOT IN ('available', 'unavailable') THEN
        RAISE EXCEPTION 'حالة الاستجابة غير صالحة.';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود.';
    END IF;

    IF v_booking.status NOT IN ('payment_uploaded', 'payment_verified', 'confirmed') THEN
        RAISE EXCEPTION 'لا يمكن تعديل التوفر في هذه المرحلة.';
    END IF;

    UPDATE public.bookings
    SET
        agency_ack_status = p_ack_status,
        agency_ack_at = NOW(),
        agency_ack_note = NULLIF(TRIM(COALESCE(p_note, '')), ''),
        status = CASE
            WHEN p_ack_status = 'available' AND status = 'payment_verified' THEN 'confirmed'
            ELSE status
        END,
        agency_confirmed_at = CASE
            WHEN p_ack_status = 'available' AND status = 'payment_verified' THEN NOW()
            ELSE agency_confirmed_at
        END,
        updated_at = NOW()
    WHERE id = p_booking_id;

    IF p_ack_status = 'unavailable' AND v_booking.agency_ack_status <> 'unavailable' THEN
        UPDATE public.agencies
        SET
            strike_count = COALESCE(strike_count, 0) + 1,
            cancelled_by_agency_count = COALESCE(cancelled_by_agency_count, 0) + 1,
            last_strike_at = NOW()
        WHERE id = v_agency.id;
        PERFORM public.recalculate_agency_trust_score(v_agency.id);
    END IF;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'agency_precheck_responded',
        'booking',
        p_booking_id::TEXT,
        jsonb_build_object('ack_status', p_ack_status)
    );

    RETURN true;
END;
$$;

-- تأكيد الحجز من طرف الوكالة بعد التحقق من الدفع
DROP FUNCTION IF EXISTS public.agency_confirm_booking(UUID, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_confirm_booking(UUID, TEXT, UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_confirm_booking(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_note TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود.';
    END IF;

    IF v_booking.status NOT IN ('payment_uploaded', 'payment_verified') THEN
        RAISE EXCEPTION 'لا يمكن تأكيد هذا الحجز في حالته الحالية.';
    END IF;

    UPDATE public.bookings
    SET
        agency_ack_status = 'available',
        agency_ack_at = NOW(),
        agency_ack_note = COALESCE(NULLIF(TRIM(COALESCE(p_note, '')), ''), agency_ack_note),
        status = CASE WHEN v_booking.status = 'payment_verified' THEN 'confirmed' ELSE v_booking.status END,
        agency_confirmed_at = CASE WHEN v_booking.status = 'payment_verified' THEN NOW() ELSE agency_confirmed_at END,
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM public.log_audit_event('agency', v_agency.id::TEXT, 'booking_confirmed', 'booking', p_booking_id::TEXT, '{}'::JSONB);
    RETURN true;
END;
$$;

-- اعتذار/رفض الوكالة للحجز مع ذكر السبب
DROP FUNCTION IF EXISTS public.agency_reject_booking(UUID, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_reject_booking(UUID, TEXT, UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_reject_booking(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_reason TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود.';
    END IF;

    IF v_booking.status NOT IN ('payment_uploaded', 'payment_verified', 'confirmed') THEN
        RAISE EXCEPTION 'لا يمكن رفض الحجز في هذه المرحلة.';
    END IF;

    UPDATE public.bookings
    SET
        status = 'rejected',
        agency_ack_status = 'unavailable',
        agency_ack_at = NOW(),
        rejected_reason = COALESCE(NULLIF(TRIM(COALESCE(p_reason, '')), ''), 'اعتذرت الوكالة عن عدم توفر السيارة.'),
        agency_ack_note = COALESCE(NULLIF(TRIM(COALESCE(p_reason, '')), ''), agency_ack_note),
        refund_allowed_by_admin = true,
        updated_at = NOW()
    WHERE id = p_booking_id;

    UPDATE public.agencies
    SET
        strike_count = COALESCE(strike_count, 0) + 1,
        cancelled_by_agency_count = COALESCE(cancelled_by_agency_count, 0) + 1,
        last_strike_at = NOW()
    WHERE id = v_agency.id;

    PERFORM public.recalculate_agency_trust_score(v_agency.id);
    PERFORM public.log_audit_event('agency', v_agency.id::TEXT, 'booking_rejected', 'booking', p_booking_id::TEXT, jsonb_build_object('reason', p_reason));
    RETURN true;
END;
$$;

-- تجهيز السيارة للاستلام (Ready for Pickup)
DROP FUNCTION IF EXISTS public.agency_mark_ready_for_pickup(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.agency_mark_ready_for_pickup(UUID, TEXT, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.agency_mark_ready_for_pickup(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND OR v_booking.status NOT IN ('payment_verified', 'confirmed') THEN
        RAISE EXCEPTION 'يجب أن يكون الحجز مؤكد الدفع أولاً قبل تجهيز السيارة للاستلام.';
    END IF;

    UPDATE public.bookings
    SET
        status = 'ready_for_pickup',
        ready_for_pickup_at = NOW(),
        agency_ack_status = 'available',
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM public.log_audit_event('agency', v_agency.id::TEXT, 'booking_ready_for_pickup', 'booking', p_booking_id::TEXT, '{}'::JSONB);
    RETURN true;
END;
$$;

-- التبليغ عن مخالفة من العميل عند التسليم (رخصة أقل من المدة المعتمدة أو تغيب العميل)
DROP FUNCTION IF EXISTS public.agency_report_customer_issue(UUID, TEXT, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.agency_report_customer_issue(UUID, TEXT, UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.agency_report_customer_issue(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_issue_type TEXT DEFAULT NULL,
    p_note TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    IF p_issue_type NOT IN ('invalid_license', 'customer_no_show') THEN
        RAISE EXCEPTION 'نوع التبليغ غير صالح.';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND OR v_booking.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup') THEN
        RAISE EXCEPTION 'يمكن التبليغ فقط على الحجوزات المؤكدة قبل التسليم.';
    END IF;

    UPDATE public.bookings
    SET
        dispute_flag = p_issue_type,
        agency_ack_note = COALESCE(NULLIF(TRIM(COALESCE(p_note, '')), ''), agency_ack_note),
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'customer_issue_reported',
        'booking',
        p_booking_id::TEXT,
        jsonb_build_object('issue_type', p_issue_type)
    );

    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.agency_confirm_car_delivery(UUID, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.agency_confirm_car_delivery(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.agency_confirm_car_delivery(UUID, TEXT, UUID, JSONB);
DROP FUNCTION IF EXISTS public.agency_confirm_car_delivery(UUID, TEXT, UUID, JSONB, TEXT);
CREATE OR REPLACE FUNCTION public.agency_confirm_car_delivery(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_checklist JSONB DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND OR v_booking.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup') THEN
        RAISE EXCEPTION 'لا يمكن تأكيد التسليم قبل تأكيد دفع التسبيق من الإدارة.';
    END IF;

    UPDATE public.bookings
    SET status = 'car_delivered',
        delivered_at = NOW(),
        agency_confirmed_handover = true,
        delivery_checklist = COALESCE(p_checklist, delivery_checklist),
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_car_status', 'on', true);
    UPDATE public.agency_cars
    SET status = 'rented', updated_at = NOW()
    WHERE id = v_booking.agency_car_id;
    PERFORM set_config('karya.allow_internal_car_status', 'off', true);

    PERFORM public.log_audit_event('agency', v_agency.id::TEXT, 'car_delivered', 'booking', p_booking_id::TEXT, COALESCE(p_checklist, '{}'::JSONB));
    RETURN v_booking.id;
END;
$$;

-- بدء سريان الكراء الفعلي وتحديث حالة السيارة إلى rented
DROP FUNCTION IF EXISTS public.agency_mark_rental_in_progress(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.agency_mark_rental_in_progress(UUID, TEXT, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.agency_mark_rental_in_progress(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND OR v_booking.status <> 'car_delivered' THEN
        RAISE EXCEPTION 'يجب توثيق تسليم السيارة أولاً.';
    END IF;

    UPDATE public.bookings
    SET status = 'rental_in_progress',
        rental_started_at = NOW(),
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_car_status', 'on', true);
    UPDATE public.agency_cars
    SET status = 'rented', updated_at = NOW()
    WHERE id = v_booking.agency_car_id;
    PERFORM set_config('karya.allow_internal_car_status', 'off', true);

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'rental_started',
        'booking',
        p_booking_id::TEXT,
        jsonb_build_object('agency_car_id', v_booking.agency_car_id, 'vehicle_status', 'rented')
    );

    RETURN true;
END;
$$;

-- إغلاق الكراء وتحديث حالة السيارة التشغيلية مع معالجة الأضرار والفحص والتعارضات (Requirements 3, 4, 5)
DROP FUNCTION IF EXISTS public.agency_close_rental(UUID, TEXT, UUID, TEXT, JSONB, BOOLEAN);
DROP FUNCTION IF EXISTS public.agency_close_rental(UUID, TEXT, UUID, TEXT, JSONB, BOOLEAN, TEXT);
CREATE OR REPLACE FUNCTION public.agency_close_rental(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_next_vehicle_status TEXT DEFAULT 'inspection',
    p_return_checklist JSONB DEFAULT NULL,
    p_damage_flag BOOLEAN DEFAULT false,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
    v_clean_status TEXT := LOWER(TRIM(COALESCE(p_next_vehicle_status, 'inspection')));
    v_final_checklist JSONB;
    v_conflicting_count INTEGER;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود.';
    END IF;

    IF v_booking.status NOT IN ('car_delivered', 'rental_in_progress', 'returned') THEN
        RAISE EXCEPTION 'لا يمكن إغلاق الكراء في هذه المرحلة (يجب أن تكون السيارة مسلمة أو قيد الكراء).';
    END IF;

    IF v_clean_status NOT IN ('available', 'inspection', 'maintenance', 'unavailable') THEN
        RAISE EXCEPTION 'حالة السيارة التشغيلية التالية غير صالحة. يجب أن تكون: available, inspection, maintenance, أو unavailable.';
    END IF;

    IF COALESCE(p_damage_flag, false) AND v_clean_status = 'available' THEN
        RAISE EXCEPTION 'لا يمكن جعل السيارة متاحة للاستئجار (available) في حال وجود أضرار مسجلة (p_damage_flag = true).';
    END IF;

    v_final_checklist := COALESCE(p_return_checklist, '{}'::JSONB) || jsonb_build_object(
        'damage_reported', COALESCE(p_damage_flag, false),
        'closed_at', NOW()
    );

    IF v_clean_status = 'available' THEN
        SELECT COUNT(*) INTO v_conflicting_count
        FROM public.bookings b
        WHERE b.agency_car_id = v_booking.agency_car_id
          AND b.id <> v_booking.id
          AND b.status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress')
          AND b.delivery_at > NOW();

        IF v_conflicting_count > 0 THEN
            RAISE EXCEPTION 'لا يمكن جعل السيارة متاحة (available) لوجود حجوزات مستقبلية نشطة متعارضة على نفس السيارة.';
        END IF;
    END IF;

    UPDATE public.bookings
    SET
        status = 'completed',
        returned_at = COALESCE(returned_at, NOW()),
        completed_at = NOW(),
        return_checklist = v_final_checklist,
        updated_at = NOW()
    WHERE id = p_booking_id;

    UPDATE public.agencies
    SET completed_bookings_count = COALESCE(completed_bookings_count, 0) + 1
    WHERE id = v_agency.id;
    PERFORM public.recalculate_agency_trust_score(v_agency.id);

    PERFORM set_config('karya.allow_internal_car_status', 'on', true);
    UPDATE public.agency_cars
    SET status = v_clean_status,
        updated_at = NOW()
    WHERE id = v_booking.agency_car_id;
    PERFORM set_config('karya.allow_internal_car_status', 'off', true);

    PERFORM public.log_audit_event(
        'agency',
        v_agency.id::TEXT,
        'rental_closed_and_car_status_updated',
        'booking',
        p_booking_id::TEXT,
        jsonb_build_object(
            'agency_car_id', v_booking.agency_car_id,
            'next_vehicle_status', v_clean_status,
            'damage_flag', COALESCE(p_damage_flag, false),
            'return_checklist', v_final_checklist
        )
    );

    RETURN true;
END;
$$;

-- تأكيد إرجاع السيارة وإغلاق الحجز
DROP FUNCTION IF EXISTS public.agency_confirm_car_return(UUID, TEXT, UUID, JSONB, BOOLEAN);
DROP FUNCTION IF EXISTS public.agency_confirm_car_return(UUID, TEXT, UUID, JSONB, BOOLEAN, TEXT);
CREATE OR REPLACE FUNCTION public.agency_confirm_car_return(
    p_agency_id UUID,
    p_pin TEXT DEFAULT NULL,
    p_booking_id UUID DEFAULT NULL,
    p_return_checklist JSONB DEFAULT NULL,
    p_complete_immediately BOOLEAN DEFAULT true,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_agency public.agencies;
    v_booking RECORD;
    v_target_status TEXT;
BEGIN
    v_agency := public.verify_agency_credentials(p_agency_id, p_pin, p_session_token);

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND agency_id = v_agency.id;

    IF NOT FOUND OR v_booking.status NOT IN ('car_delivered', 'rental_in_progress', 'returned') THEN
        RAISE EXCEPTION 'لا يمكن تأكيد إرجاع السيارة في هذه المرحلة.';
    END IF;

    v_target_status := CASE WHEN p_complete_immediately THEN 'completed' ELSE 'returned' END;

    UPDATE public.bookings
    SET
        status = v_target_status,
        returned_at = COALESCE(returned_at, NOW()),
        completed_at = CASE WHEN p_complete_immediately THEN NOW() ELSE completed_at END,
        return_checklist = COALESCE(p_return_checklist, return_checklist),
        updated_at = NOW()
    WHERE id = p_booking_id;

    IF v_booking.status <> 'returned' THEN
        UPDATE public.agencies
        SET completed_bookings_count = COALESCE(completed_bookings_count, 0) + 1
        WHERE id = v_agency.id;
        PERFORM public.recalculate_agency_trust_score(v_agency.id);
    END IF;

    PERFORM public.log_audit_event('agency', v_agency.id::TEXT, 'car_returned_and_closed', 'booking', p_booking_id::TEXT, COALESCE(p_return_checklist, '{}'::JSONB));
    RETURN true;
END;
$$;

-- (م) دوال الإدارة الموحدة (تتحقق من جلسة المسؤول عبر Supabase Auth أو session_token مؤقت مرتبط بـ user_id)
DROP FUNCTION IF EXISTS public.admin_get_dashboard_data(TEXT);
DROP FUNCTION IF EXISTS public.admin_get_dashboard_data(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_get_dashboard_data(
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_bookings JSONB;
    v_payouts JSONB;
    v_agencies JSONB;
    v_catalog JSONB;
    v_available_cars JSONB;
    v_settings JSONB;
    v_complaints JSONB;
    v_audit_logs JSONB;
    v_error_events JSONB;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بالوصول لبيانات الإدارة.';
    END IF;

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::JSONB) INTO v_bookings
    FROM (
        SELECT
            b.*,
            a.name AS agency_name,
            a.phone AS agency_phone,
            c.brand AS car_brand,
            c.model AS car_model,
            COALESCE(c.city, a.city) AS car_city
        FROM public.bookings b
        LEFT JOIN public.agencies a ON a.id = b.agency_id
        LEFT JOIN public.agency_cars c ON c.id = b.agency_car_id
        ORDER BY b.created_at DESC
    ) t;

    SELECT COALESCE(jsonb_agg(row_to_json(p)), '[]'::JSONB) INTO v_payouts
    FROM (
        SELECT * FROM public.payouts ORDER BY created_at DESC
    ) p;

    SELECT COALESCE(jsonb_agg(row_to_json(ag)), '[]'::JSONB) INTO v_agencies
    FROM (
        SELECT
            id, name, phone, city, verification_status, rating_avg, rating_count,
            terms_accepted_at, COALESCE(strike_count, 0) AS strike_count, last_strike_at,
            COALESCE(trust_score, 70) AS trust_score,
            COALESCE(is_trusted_badge, false) AS is_trusted_badge,
            COALESCE(boost_priority, 0) AS boost_priority,
            commission_override,
            COALESCE(warning_count, 0) AS warning_count,
            COALESCE(restriction_level, 'none') AS restriction_level,
            COALESCE(completed_bookings_count, 0) AS completed_bookings_count,
            COALESCE(cancelled_by_agency_count, 0) AS cancelled_by_agency_count,
            additional_terms,
            created_at
        FROM public.agencies
        ORDER BY created_at DESC
    ) ag;

    SELECT COALESCE(jsonb_agg(row_to_json(cat)), '[]'::JSONB) INTO v_catalog
    FROM (
        SELECT * FROM public.car_catalog ORDER BY brand ASC, model ASC
    ) cat;

    SELECT COALESCE(jsonb_agg(row_to_json(ac)), '[]'::JSONB) INTO v_available_cars
    FROM (
        SELECT
            c.id AS car_id,
            c.agency_id,
            a.name AS agency_name,
            a.phone AS agency_phone,
            c.brand,
            c.model,
            c.city,
            c.daily_price,
            COALESCE(c.deposit_amount, 0) AS deposit_amount
        FROM public.agency_cars c
        JOIN public.agencies a ON a.id = c.agency_id
        WHERE c.status = 'available'
          AND a.verification_status = 'verified'
          AND COALESCE(a.restriction_level, 'none') <> 'suspended'
        ORDER BY c.city ASC, c.daily_price ASC
    ) ac;

    SELECT row_to_json(s)::JSONB INTO v_settings
    FROM public.platform_settings s WHERE s.id = 1;

    SELECT COALESCE(jsonb_agg(row_to_json(cp)), '[]'::JSONB) INTO v_complaints
    FROM (
        SELECT
            bc.*,
            a.name AS agency_name
        FROM public.booking_complaints bc
        LEFT JOIN public.agencies a ON a.id = bc.agency_id
        ORDER BY bc.created_at DESC
        LIMIT 200
    ) cp;

    SELECT COALESCE(jsonb_agg(row_to_json(al)), '[]'::JSONB) INTO v_audit_logs
    FROM (
        SELECT * FROM public.audit_logs ORDER BY created_at DESC LIMIT 200
    ) al;

    SELECT COALESCE(jsonb_agg(row_to_json(ee)), '[]'::JSONB) INTO v_error_events
    FROM (
        SELECT * FROM public.error_events ORDER BY created_at DESC LIMIT 100
    ) ee;

    RETURN jsonb_build_object(
        'bookings', v_bookings,
        'payouts', v_payouts,
        'agencies', v_agencies,
        'catalog', v_catalog,
        'available_cars', v_available_cars,
        'platform_settings', v_settings,
        'complaints', v_complaints,
        'audit_logs', v_audit_logs,
        'error_events', v_error_events
    );
END;
$$;

DROP FUNCTION IF EXISTS public.admin_verify_payment(UUID);
DROP FUNCTION IF EXISTS public.admin_verify_payment(UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_verify_payment(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_verify_payment(
    p_booking_id UUID,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    UPDATE public.bookings
    SET status = 'payment_verified',
        payment_verified_at = NOW()
    WHERE id = p_booking_id
      AND status = 'payment_uploaded';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير جاهز للتحقق من الدفع';
    END IF;

    PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'payment_verified', 'booking', p_booking_id::TEXT, '{}'::JSONB);
    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_verify_agency(UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_verify_agency(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_verify_agency(UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_verify_agency(
    p_agency_id UUID,
    p_status TEXT,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    IF p_status NOT IN ('pending', 'verified', 'suspended') THEN
        RAISE EXCEPTION 'حالة التوثيق غير صالحة';
    END IF;

    UPDATE public.agencies
    SET
        verification_status = p_status,
        restriction_level = CASE
            WHEN p_status = 'suspended' THEN 'suspended'
            WHEN p_status = 'verified' AND restriction_level = 'suspended' THEN 'none'
            ELSE restriction_level
        END
    WHERE id = p_agency_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    PERFORM public.recalculate_agency_trust_score(p_agency_id);
    PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'agency_verification_changed', 'agency', p_agency_id::TEXT, jsonb_build_object('status', p_status));
    RETURN true;
END;
$$;

-- تحديث إعدادات المنصة من لوحة الإدارة (الضمانات، السقف، الأقدمية، التنبيهات، الترتيب)
DROP FUNCTION IF EXISTS public.admin_update_platform_settings(JSONB, TEXT);
DROP FUNCTION IF EXISTS public.admin_update_platform_settings(JSONB, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_update_platform_settings(
    p_settings JSONB,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_updated public.platform_settings;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بتعديل إعدادات المنصة.';
    END IF;

    IF (p_settings ->> 'max_deposit_amount') IS NOT NULL
       AND ((p_settings ->> 'max_deposit_amount')::NUMERIC < 0 OR (p_settings ->> 'max_deposit_amount')::NUMERIC > 3000) THEN
        RAISE EXCEPTION 'الحد الأقصى للضمانة المالية يجب أن يكون بين 0 و 3000 درهم.';
    END IF;

    IF (p_settings ->> 'min_license_years') IS NOT NULL
       AND ((p_settings ->> 'min_license_years')::INTEGER < 1 OR (p_settings ->> 'min_license_years')::INTEGER > 10) THEN
        RAISE EXCEPTION 'أقدمية رخصة السياقة يجب أن تكون بين سنة و 10 سنوات.';
    END IF;

    UPDATE public.platform_settings
    SET
        deposit_options = COALESCE(p_settings -> 'deposit_options', deposit_options),
        max_deposit_amount = LEAST(3000, COALESCE((p_settings ->> 'max_deposit_amount')::NUMERIC, max_deposit_amount)),
        allow_zero_deposit = COALESCE((p_settings ->> 'allow_zero_deposit')::BOOLEAN, allow_zero_deposit),
        allow_check_guarantee = COALESCE((p_settings ->> 'allow_check_guarantee')::BOOLEAN, allow_check_guarantee),
        cheque_policy_note = COALESCE(NULLIF(p_settings ->> 'cheque_policy_note', ''), cheque_policy_note),
        min_license_years = COALESCE((p_settings ->> 'min_license_years')::INTEGER, min_license_years),
        quick_price_filters = COALESCE(p_settings -> 'quick_price_filters', quick_price_filters),
        price_alert_threshold_pct = COALESCE((p_settings ->> 'price_alert_threshold_pct')::NUMERIC, price_alert_threshold_pct),
        price_alert_min_sample = COALESCE((p_settings ->> 'price_alert_min_sample')::INTEGER, price_alert_min_sample),
        default_commission_rate = COALESCE((p_settings ->> 'default_commission_rate')::NUMERIC, default_commission_rate),
        ranking_weights = COALESCE(p_settings -> 'ranking_weights', ranking_weights),
        updated_at = NOW()
    WHERE id = 1
    RETURNING * INTO v_updated;

    PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'platform_settings_updated', 'platform_settings', '1', p_settings);
    RETURN row_to_json(v_updated)::JSONB;
END;
$$;

-- إدارة امتيازات ومستوى التزام الوكالة (شارة الثقة، أولوية الظهور، العمولة التفضيلية، القيود)
DROP FUNCTION IF EXISTS public.admin_manage_agency_perks(UUID, BOOLEAN, INTEGER, NUMERIC, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.admin_manage_agency_perks(UUID, BOOLEAN, INTEGER, NUMERIC, TEXT, BOOLEAN, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_manage_agency_perks(
    p_agency_id UUID,
    p_is_trusted_badge BOOLEAN DEFAULT NULL,
    p_boost_priority INTEGER DEFAULT NULL,
    p_commission_override NUMERIC DEFAULT NULL,
    p_restriction_level TEXT DEFAULT NULL,
    p_reset_warnings BOOLEAN DEFAULT false,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية.';
    END IF;

    IF p_restriction_level IS NOT NULL AND p_restriction_level NOT IN ('none', 'restricted', 'suspended') THEN
        RAISE EXCEPTION 'مستوى التقييد غير صالح.';
    END IF;

    UPDATE public.agencies
    SET
        is_trusted_badge = COALESCE(p_is_trusted_badge, is_trusted_badge),
        boost_priority = COALESCE(p_boost_priority, boost_priority),
        commission_override = CASE
            WHEN p_commission_override IS NOT NULL AND p_commission_override <= 0 THEN NULL
            WHEN p_commission_override IS NOT NULL THEN p_commission_override
            ELSE commission_override
        END,
        restriction_level = COALESCE(p_restriction_level, restriction_level),
        verification_status = CASE
            WHEN p_restriction_level = 'suspended' THEN 'suspended'
            WHEN p_restriction_level = 'none' AND verification_status = 'suspended' THEN 'verified'
            ELSE verification_status
        END,
        warning_count = CASE WHEN p_reset_warnings THEN 0 ELSE warning_count END,
        strike_count = CASE WHEN p_reset_warnings THEN 0 ELSE strike_count END
    WHERE id = p_agency_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الوكالة غير موجودة.';
    END IF;

    PERFORM public.recalculate_agency_trust_score(p_agency_id);
    PERFORM public.log_audit_event(
        'admin',
        COALESCE(auth.uid()::TEXT, 'admin'),
        'agency_perks_updated',
        'agency',
        p_agency_id::TEXT,
        jsonb_build_object(
            'is_trusted_badge', p_is_trusted_badge,
            'boost_priority', p_boost_priority,
            'restriction_level', p_restriction_level,
            'reset_warnings', p_reset_warnings
        )
    );
    RETURN true;
END;
$$;

-- معالجة الشكاوى وتطبيق العقوبات المتدرجة (تحذير -> تقييد -> إيقاف)
DROP FUNCTION IF EXISTS public.admin_handle_complaint(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_handle_complaint(UUID, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_handle_complaint(
    p_complaint_id UUID,
    p_enforcement_action TEXT,
    p_admin_note TEXT DEFAULT NULL,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_complaint RECORD;
    v_warnings INTEGER;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية.';
    END IF;

    IF p_enforcement_action NOT IN ('none', 'warning', 'restriction', 'suspension', 'dismissed') THEN
        RAISE EXCEPTION 'إجراء المعالجة غير صالح.';
    END IF;

    SELECT * INTO v_complaint FROM public.booking_complaints WHERE id = p_complaint_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'الشكوى غير موجودة.';
    END IF;

    UPDATE public.booking_complaints
    SET
        status = CASE WHEN p_enforcement_action = 'dismissed' THEN 'dismissed' ELSE 'resolved' END,
        enforcement_action = p_enforcement_action,
        admin_note = NULLIF(TRIM(COALESCE(p_admin_note, '')), ''),
        resolved_at = NOW()
    WHERE id = p_complaint_id;

    IF v_complaint.agency_id IS NOT NULL AND p_enforcement_action IN ('warning', 'restriction', 'suspension') THEN
        UPDATE public.agencies
        SET
            warning_count = COALESCE(warning_count, 0) + 1,
            strike_count = COALESCE(strike_count, 0) + 1,
            last_strike_at = NOW()
        WHERE id = v_complaint.agency_id
        RETURNING warning_count INTO v_warnings;

        IF p_enforcement_action = 'suspension' OR COALESCE(v_warnings, 0) >= 3 THEN
            UPDATE public.agencies
            SET restriction_level = 'suspended', verification_status = 'suspended', is_trusted_badge = false
            WHERE id = v_complaint.agency_id;
        ELSIF p_enforcement_action = 'restriction' OR COALESCE(v_warnings, 0) >= 2 THEN
            UPDATE public.agencies
            SET restriction_level = 'restricted', is_trusted_badge = false
            WHERE id = v_complaint.agency_id;
        END IF;

        PERFORM public.recalculate_agency_trust_score(v_complaint.agency_id);
    END IF;

    PERFORM public.log_audit_event(
        'admin',
        COALESCE(auth.uid()::TEXT, 'admin'),
        'complaint_handled',
        'booking_complaint',
        p_complaint_id::TEXT,
        jsonb_build_object('action', p_enforcement_action, 'agency_id', v_complaint.agency_id)
    );
    RETURN true;
END;
$$;

-- آلية الإنقاذ وإعادة التوجيه: تحويل الحجز لوكالة أخرى موثقة في حال اعتذار أو تقاعس الوكالة الأولى
DROP FUNCTION IF EXISTS public.admin_reassign_booking(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_reassign_booking(UUID, UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_reassign_booking(
    p_booking_id UUID,
    p_target_car_id UUID,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_booking RECORD;
    v_target_car RECORD;
    v_end_at TIMESTAMPTZ;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود.';
    END IF;

    IF v_booking.status NOT IN ('payment_uploaded', 'payment_verified', 'confirmed', 'rejected', 'refund_requested') THEN
        RAISE EXCEPTION 'لا يمكن تحويل الحجز في هذه المرحلة.';
    END IF;

    SELECT c.*, a.verification_status, COALESCE(a.restriction_level, 'none') AS restriction_level, a.name AS target_agency_name
    INTO v_target_car
    FROM public.agency_cars c
    JOIN public.agencies a ON a.id = c.agency_id
    WHERE c.id = p_target_car_id;

    IF NOT FOUND OR v_target_car.status <> 'available' OR v_target_car.verification_status <> 'verified' OR v_target_car.restriction_level = 'suspended' THEN
        RAISE EXCEPTION 'السيارة أو الوكالة البديلة غير متاحة أو غير موثقة.';
    END IF;

    IF v_target_car.agency_id = v_booking.agency_id THEN
        RAISE EXCEPTION 'السيارة المختارة تابعة لنفس الوكالة الحالية.';
    END IF;

    v_end_at := v_booking.delivery_at + (v_booking.days * INTERVAL '1 day');
    IF EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE b.agency_car_id = v_target_car.id
          AND b.id <> v_booking.id
          AND b.status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup', 'car_delivered', 'rental_in_progress')
          AND b.delivery_at < v_end_at
          AND (b.delivery_at + (b.days * INTERVAL '1 day')) > v_booking.delivery_at
    ) THEN
        RAISE EXCEPTION 'السيارة البديلة محجوزة في نفس التواريخ.';
    END IF;

    IF v_booking.agency_id IS NOT NULL AND v_booking.agency_ack_status <> 'unavailable' THEN
        UPDATE public.agencies
        SET
            strike_count = COALESCE(strike_count, 0) + 1,
            cancelled_by_agency_count = COALESCE(cancelled_by_agency_count, 0) + 1,
            last_strike_at = NOW()
        WHERE id = v_booking.agency_id;
        PERFORM public.recalculate_agency_trust_score(v_booking.agency_id);
    END IF;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);

    UPDATE public.bookings
    SET
        reassigned_from_agency_id = COALESCE(reassigned_from_agency_id, agency_id),
        reassigned_at = NOW(),
        agency_id = v_target_car.agency_id,
        agency_car_id = v_target_car.id,
        agency_ack_status = 'pending',
        agency_ack_at = NULL,
        agency_ack_note = 'تم تحويل الحجز إليكم من الإدارة لتلبية طلب العميل.',
        dispute_flag = NULL,
        refund_allowed_by_admin = false,
        status = CASE WHEN status IN ('refund_requested', 'rejected') THEN 'payment_verified' ELSE status END,
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'off', true);

    PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'booking_reassigned', 'booking', p_booking_id::TEXT, jsonb_build_object('target_car_id', p_target_car_id));
    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_allow_refund(UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_allow_refund(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_allow_refund(
    p_booking_id UUID,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    UPDATE public.bookings
    SET refund_allowed_by_admin = true,
        updated_at = NOW()
    WHERE id = p_booking_id
      AND status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'rejected');

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الحجز غير موجود أو لا يقبل فتح الاسترجاع في هذه المرحلة.';
    END IF;

    PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'admin_refund_allowed', 'booking', p_booking_id::TEXT, '{}'::JSONB);
    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_reset_agency_pin(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_reset_agency_pin(UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_reset_agency_pin(
    p_agency_id UUID,
    p_new_pin TEXT,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_pin TEXT := TRIM(COALESCE(p_new_pin, ''));
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    IF LENGTH(v_clean_pin) < 4 THEN
        RAISE EXCEPTION 'الرمز السري المؤقت يجب أن يتكون من 4 أرقام أو رموز على الأقل.';
    END IF;

    UPDATE public.agencies
    SET pin_hash = extensions.crypt(v_clean_pin, extensions.gen_salt('bf'))
    WHERE id = p_agency_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الوكالة غير موجودة.';
    END IF;

    UPDATE public.agency_sessions
    SET revoked_at = NOW()
    WHERE agency_id = p_agency_id
      AND revoked_at IS NULL;

    PERFORM public.log_audit_event(
        'admin',
        COALESCE(auth.uid()::TEXT, 'admin'),
        'agency_pin_reset_by_admin',
        'agency',
        p_agency_id::TEXT,
        jsonb_build_object('sessions_revoked', true)
    );
    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_mark_payout_sent(UUID);
DROP FUNCTION IF EXISTS public.admin_mark_payout_sent(UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_mark_payout_sent(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_mark_payout_sent(
    p_payout_id UUID,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_payout RECORD;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    UPDATE public.payouts
    SET status = 'sent', sent_at = NOW()
    WHERE id = p_payout_id
    RETURNING * INTO v_payout;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF v_payout.transfer_type = 'customer_refund' AND v_payout.booking_id IS NOT NULL THEN
        UPDATE public.bookings
        SET status = 'refunded',
            refunded_at = NOW(),
            updated_at = NOW()
        WHERE id = v_payout.booking_id
          AND status = 'refund_requested';
    END IF;

    PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'payout_sent', 'payout', p_payout_id::TEXT, jsonb_build_object('booking_id', v_payout.booking_id));
    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_upsert_catalog_car(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_upsert_catalog_car(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_upsert_catalog_car(
    p_brand TEXT,
    p_model TEXT,
    p_category TEXT DEFAULT 'Économique',
    p_seats INTEGER DEFAULT 5,
    p_default_fuel TEXT DEFAULT 'diesel',
    p_default_transmission TEXT DEFAULT 'manual',
    p_image_url TEXT DEFAULT NULL,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS public.car_catalog
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_row public.car_catalog;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بتعديل الكتالوج المركزي.';
    END IF;

    INSERT INTO public.car_catalog (
        brand, model, category, seats, default_fuel, default_transmission, image_url
    ) VALUES (
        TRIM(p_brand),
        TRIM(p_model),
        COALESCE(NULLIF(TRIM(p_category), ''), 'Économique'),
        COALESCE(p_seats, 5),
        COALESCE(NULLIF(TRIM(p_default_fuel), ''), 'diesel'),
        COALESCE(NULLIF(TRIM(p_default_transmission), ''), 'manual'),
        NULLIF(TRIM(COALESCE(p_image_url, '')), '')
    )
    ON CONFLICT (LOWER(TRIM(brand)), LOWER(TRIM(model)))
    DO UPDATE SET
        category = EXCLUDED.category,
        seats = EXCLUDED.seats,
        default_fuel = EXCLUDED.default_fuel,
        default_transmission = EXCLUDED.default_transmission,
        image_url = COALESCE(EXCLUDED.image_url, public.car_catalog.image_url)
    RETURNING * INTO v_row;

    PERFORM public.log_audit_event(
        'admin',
        COALESCE(auth.uid()::TEXT, 'admin'),
        'catalog_car_upserted',
        'car_catalog',
        v_row.id::TEXT,
        jsonb_build_object('brand', v_row.brand, 'model', v_row.model, 'category', v_row.category)
    );

    RETURN v_row;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_delete_catalog_car(UUID, TEXT);
DROP FUNCTION IF EXISTS public.admin_delete_catalog_car(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_delete_catalog_car(
    p_catalog_id UUID,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بحذف موديل من الكتالوج.';
    END IF;

    DELETE FROM public.car_catalog WHERE id = p_catalog_id;
    IF FOUND THEN
        PERFORM public.log_audit_event('admin', COALESCE(auth.uid()::TEXT, 'admin'), 'catalog_car_deleted', 'car_catalog', p_catalog_id::TEXT, '{}'::JSONB);
        RETURN true;
    END IF;
    RETURN false;
END;
$$;

-- (ن) تأكيد تسليم السيارة بالمعرف التقليدي وطلب الاسترجاع 100% وتتبع العميل والتقييم والشكاوى
CREATE OR REPLACE FUNCTION public.confirm_car_delivery(p_booking_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking RECORD;
    v_agency RECORD;
    v_actor_role TEXT;
BEGIN
    SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id;
    IF NOT FOUND OR v_booking.status NOT IN ('payment_verified', 'confirmed', 'ready_for_pickup') THEN
        RAISE EXCEPTION 'لا يمكن تأكيد التسليم قبل تأكيد دفع التسبيق';
    END IF;

    SELECT * INTO v_agency FROM public.agencies WHERE id = v_booking.agency_id;

    IF NOT (public.is_admin() OR v_agency.owner_id = auth.uid()) THEN
        RAISE EXCEPTION 'غير مصرح لك بهذه العملية';
    END IF;

    v_actor_role := CASE WHEN public.is_admin() THEN 'admin' ELSE 'agency' END;

    UPDATE public.bookings
    SET status = 'car_delivered',
        delivered_at = NOW(),
        agency_confirmed_handover = true,
        updated_at = NOW()
    WHERE id = p_booking_id;

    PERFORM set_config('karya.allow_internal_car_status', 'on', true);
    UPDATE public.agency_cars
    SET status = 'rented', updated_at = NOW()
    WHERE id = v_booking.agency_car_id;
    PERFORM set_config('karya.allow_internal_car_status', 'off', true);

    PERFORM public.log_audit_event(
        v_actor_role,
        COALESCE(auth.uid()::TEXT, v_agency.id::TEXT, 'admin'),
        'car_delivered',
        'booking',
        p_booking_id::TEXT,
        jsonb_build_object('agency_car_id', v_booking.agency_car_id, 'via', 'confirm_car_delivery')
    );

    RETURN v_booking.id;
END;
$$;

DROP FUNCTION IF EXISTS public.request_full_refund(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.request_full_refund(UUID, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.request_full_refund(UUID, TEXT, TEXT, TEXT, TEXT, UUID);
CREATE OR REPLACE FUNCTION public.request_full_refund(
    p_booking_id UUID,
    p_booking_code TEXT,
    p_customer_rib TEXT,
    p_reason TEXT,
    p_customer_phone TEXT DEFAULT NULL,
    p_idempotency_key UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking RECORD;
    v_existing_payout RECORD;
    v_payout_id UUID;
    v_norm_input_phone TEXT := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '[^0-9]', '', 'g');
    v_norm_db_phone TEXT;
    v_is_refund_eligible BOOLEAN := false;
BEGIN
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND UPPER(TRIM(booking_code)) = UPPER(TRIM(p_booking_code))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'بيانات الحجز غير صحيحة';
    END IF;

    v_norm_db_phone := REGEXP_REPLACE(COALESCE(v_booking.customer_phone, ''), '[^0-9]', '', 'g');
    IF LENGTH(v_norm_input_phone) >= 6 AND v_norm_input_phone <> v_norm_db_phone THEN
        RAISE EXCEPTION 'رقم الهاتف المدخل غير مطابق لرقم العميل المسجل في الحجز.';
    END IF;

    IF p_idempotency_key IS NOT NULL THEN
        SELECT id, booking_id INTO v_existing_payout
        FROM public.payouts
        WHERE idempotency_key = p_idempotency_key
        LIMIT 1;

        IF FOUND THEN
            IF v_existing_payout.booking_id <> v_booking.id THEN
                RAISE EXCEPTION 'مفتاح طلب الاسترجاع مستعمل مسبقاً لحجز آخر.';
            END IF;

            PERFORM public.log_audit_event(
                'customer',
                COALESCE(auth.uid()::TEXT, v_norm_db_phone),
                'refund_idempotent_replay',
                'booking',
                v_booking.id::TEXT,
                jsonb_build_object(
                    'booking_code', v_booking.booking_code,
                    'payout_id', v_existing_payout.id,
                    'idempotency_key', p_idempotency_key
                )
            );
            RETURN v_existing_payout.id;
        END IF;
    END IF;

    SELECT id INTO v_existing_payout
    FROM public.payouts
    WHERE booking_id = v_booking.id
      AND transfer_type = 'customer_refund'
    LIMIT 1;

    IF FOUND THEN
        PERFORM public.log_audit_event(
            'customer',
            COALESCE(auth.uid()::TEXT, v_norm_db_phone),
            'refund_duplicate_prevented',
            'booking',
            v_booking.id::TEXT,
            jsonb_build_object(
                'booking_code', v_booking.booking_code,
                'payout_id', v_existing_payout.id
            )
        );
        RETURN v_existing_payout.id;
    END IF;

    IF v_booking.status NOT IN ('payment_uploaded', 'payment_verified', 'confirmed', 'rejected') THEN
        RAISE EXCEPTION 'لا يمكن طلب الاسترجاع في هذه الحالة';
    END IF;

    IF v_booking.dispute_flag IS NOT NULL THEN
        RAISE EXCEPTION 'تم تسجيل مخالفة على الحجز من طرف الوكالة (عدم تطابق الرخصة أو عدم الحضور)، ولا يحق استرجاع التسبيق تلقائياً.';
    END IF;

    v_is_refund_eligible :=
        v_booking.status = 'rejected'
        OR v_booking.agency_ack_status = 'unavailable'
        OR COALESCE(v_booking.refund_allowed_by_admin, false) = true
        OR (v_booking.status IN ('payment_verified', 'confirmed') AND NOW() > v_booking.delivery_at);

    IF NOT v_is_refund_eligible THEN
        RAISE EXCEPTION 'لا يمكن طلب استرجاع التسبيق ما دامت الوكالة ملتزمة بتوفير السيارة في الموعد المحدد. يُفتح الاسترجاع فقط إذا اعتذرت الوكالة عن عدم توفر السيارة، أو تعذر التسليم بعد الموعد المحدد، أو بقرار من الإدارة.';
    END IF;

    UPDATE public.bookings
    SET status = 'refund_requested',
        customer_refund_rib = TRIM(p_customer_rib),
        refund_reason = p_reason,
        updated_at = NOW()
    WHERE id = p_booking_id;

    INSERT INTO public.payouts (
        booking_id,
        transfer_type,
        agency_id,
        amount,
        recipient_name,
        recipient_bank,
        recipient_rib,
        status,
        notes,
        idempotency_key
    ) VALUES (
        v_booking.id,
        'customer_refund',
        v_booking.agency_id,
        v_booking.commission_amount,
        v_booking.customer_name,
        COALESCE(v_booking.selected_bank_code, 'Customer Bank'),
        TRIM(p_customer_rib),
        'pending',
        'استرجاع كامل مبلغ التسبيق (10%) للعميل لعدم تسليم السيارة: ' || COALESCE(p_reason, ''),
        p_idempotency_key
    )
    RETURNING id INTO v_payout_id;

    PERFORM public.log_audit_event(
        'customer',
        COALESCE(auth.uid()::TEXT, v_norm_db_phone),
        'refund_requested',
        'booking',
        v_booking.id::TEXT,
        jsonb_build_object(
            'booking_code', v_booking.booking_code,
            'payout_id', v_payout_id,
            'previous_status', v_booking.status,
            'idempotency_key', p_idempotency_key
        )
    );

    RETURN v_payout_id;
END;
$$;

DROP FUNCTION IF EXISTS public.cancel_pending_booking(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.cancel_pending_booking(
    p_booking_id UUID,
    p_booking_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cancelled public.bookings;
BEGIN
    UPDATE public.bookings
    SET status = 'cancelled',
        updated_at = NOW()
    WHERE id = p_booking_id
      AND UPPER(TRIM(booking_code)) = UPPER(TRIM(p_booking_code))
      AND status = 'pending_payment'
    RETURNING * INTO v_cancelled;

    IF FOUND THEN
        PERFORM public.log_audit_event(
            'customer',
            COALESCE(auth.uid()::TEXT, public.normalize_moroccan_phone(v_cancelled.customer_phone), v_cancelled.booking_code),
            'pending_booking_cancelled',
            'booking',
            v_cancelled.id::TEXT,
            jsonb_build_object('booking_code', v_cancelled.booking_code)
        );
        RETURN true;
    END IF;

    RETURN false;
END;
$$;

-- ربط حجوزات الزائر السابقة بحساب العميل بعد التحقق من ملكية الهاتف أو البريد عبر OTP
DROP FUNCTION IF EXISTS public.claim_customer_bookings();
CREATE OR REPLACE FUNCTION public.claim_customer_bookings()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_user RECORD;
    v_norm_phone TEXT := '';
    v_clean_email TEXT := NULL;
    v_phone_verified BOOLEAN := false;
    v_email_verified BOOLEAN := false;
    v_claimed_count INTEGER := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'يجب تسجيل الدخول والتحقق عبر رمز التحقق (OTP) أولاً.';
    END IF;

    SELECT phone, phone_confirmed_at, email, email_confirmed_at
    INTO v_user
    FROM auth.users
    WHERE id = v_uid;

    IF FOUND THEN
        IF v_user.phone_confirmed_at IS NOT NULL AND NULLIF(TRIM(COALESCE(v_user.phone, '')), '') IS NOT NULL THEN
            v_norm_phone := public.normalize_moroccan_phone(v_user.phone);
            v_phone_verified := LENGTH(v_norm_phone) >= 8;
        END IF;
        IF v_user.email_confirmed_at IS NOT NULL AND NULLIF(TRIM(COALESCE(v_user.email, '')), '') IS NOT NULL THEN
            v_clean_email := LOWER(TRIM(v_user.email));
            v_email_verified := true;
        END IF;
    ELSE
        -- دعم احتياطي في حال وجود claim موثق مباشرة في الـ JWT
        v_norm_phone := public.normalize_moroccan_phone(auth.jwt() ->> 'phone');
        v_phone_verified := LENGTH(v_norm_phone) >= 8;
        v_clean_email := NULLIF(LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', ''))), '');
        v_email_verified := v_clean_email IS NOT NULL;
    END IF;

    IF NOT v_phone_verified AND NOT v_email_verified THEN
        RAISE EXCEPTION 'يرجى إتمام التحقق من رقم الهاتف أو البريد الإلكتروني عبر OTP قبل ربط الحجوزات.';
    END IF;

    PERFORM set_config('karya.allow_internal_booking_mutation', 'on', true);

    UPDATE public.bookings b
    SET customer_user_id = v_uid,
        updated_at = NOW()
    WHERE b.customer_user_id IS NULL
      AND (
          (v_phone_verified AND public.normalize_moroccan_phone(b.customer_phone) = v_norm_phone)
          OR (
              v_email_verified
              AND NULLIF(TRIM(COALESCE(b.customer_email, '')), '') IS NOT NULL
              AND LOWER(TRIM(b.customer_email)) = v_clean_email
          )
      );

    GET DIAGNOSTICS v_claimed_count = ROW_COUNT;

    IF v_claimed_count > 0 THEN
        PERFORM public.log_audit_event(
            'customer',
            v_uid::TEXT,
            'customer_bookings_claimed',
            'booking',
            v_uid::TEXT,
            jsonb_build_object(
                'claimed_count', v_claimed_count,
                'phone_verified', v_phone_verified,
                'email_verified', v_email_verified
            )
        );
    END IF;

    RETURN v_claimed_count;
END;
$$;

-- مسار استعادة الزائر برمز الحجز والهاتف مع حد أقصى (5 محاولات/ساعة لكل رقم) مسجل في audit_logs
DROP FUNCTION IF EXISTS public.get_customer_booking_by_phone(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.get_customer_booking_by_phone(
    p_booking_code TEXT,
    p_customer_phone TEXT
)
RETURNS TABLE (
    booking_id UUID,
    booking_code TEXT,
    car_label TEXT,
    car_image TEXT,
    agency_id UUID,
    agency_name TEXT,
    city TEXT,
    days INTEGER,
    daily_price NUMERIC,
    deposit_amount NUMERIC,
    min_license_years_required INTEGER,
    rental_terms_snapshot TEXT,
    total_amount NUMERIC,
    commission_amount NUMERIC,
    agency_payout_amount NUMERIC,
    delivery_at TIMESTAMPTZ,
    status TEXT,
    agency_ack_status TEXT,
    dispute_flag TEXT,
    rejected_reason TEXT,
    refund_allowed_by_admin BOOLEAN,
    delivery_checklist JSONB,
    return_checklist JSONB,
    has_review BOOLEAN
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_norm_phone TEXT := public.normalize_moroccan_phone(p_customer_phone);
    v_clean_code TEXT := UPPER(TRIM(COALESCE(p_booking_code, '')));
    v_recent_attempts INTEGER := 0;
    v_matched BOOLEAN := false;
BEGIN
    IF LENGTH(v_norm_phone) < 8 OR LENGTH(v_clean_code) < 4 THEN
        RAISE EXCEPTION 'يرجى إدخال رمز الحجز ورقم الهاتف بشكل صحيح.';
    END IF;

    SELECT COUNT(*) INTO v_recent_attempts
    FROM public.audit_logs al
    WHERE al.actor_role = 'customer'
      AND al.actor_id = v_norm_phone
      AND al.action = 'guest_booking_lookup_attempt'
      AND al.created_at >= NOW() - INTERVAL '1 hour';

    IF v_recent_attempts >= 5 THEN
        RAISE EXCEPTION 'تم تجاوز الحد الأقصى لمحاولات استرجاع الحجز كزائر (5 محاولات في الساعة لكل رقم). يرجى التحقق برمز OTP أو المحاولة لاحقاً.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE UPPER(TRIM(b.booking_code)) = v_clean_code
          AND public.normalize_moroccan_phone(b.customer_phone) = v_norm_phone
    ) INTO v_matched;

    PERFORM public.log_audit_event(
        'customer',
        v_norm_phone,
        'guest_booking_lookup_attempt',
        'booking',
        v_clean_code,
        jsonb_build_object(
            'booking_code', v_clean_code,
            'matched', v_matched,
            'attempts_in_window', v_recent_attempts + 1
        )
    );

    RETURN QUERY
    SELECT
        b.id AS booking_id,
        b.booking_code,
        COALESCE(c.brand || ' ' || c.model, 'سيارة اقتصادية') AS car_label,
        COALESCE(c.primary_image_url, '') AS car_image,
        b.agency_id,
        COALESCE(a.name, 'وكالة معتمدة') AS agency_name,
        COALESCE(c.city, a.city, 'Casablanca') AS city,
        b.days,
        b.daily_price,
        COALESCE(b.deposit_amount, 0) AS deposit_amount,
        COALESCE(b.min_license_years_required, 2) AS min_license_years_required,
        b.rental_terms_snapshot,
        b.total_amount,
        b.commission_amount,
        b.agency_payout_amount,
        b.delivery_at,
        b.status,
        b.agency_ack_status,
        b.dispute_flag,
        b.rejected_reason,
        COALESCE(b.refund_allowed_by_admin, false) AS refund_allowed_by_admin,
        b.delivery_checklist,
        b.return_checklist,
        EXISTS (SELECT 1 FROM public.agency_reviews r WHERE r.booking_id = b.id) AS has_review
    FROM public.bookings b
    LEFT JOIN public.agency_cars c ON c.id = b.agency_car_id
    LEFT JOIN public.agencies a ON a.id = b.agency_id
    WHERE UPPER(TRIM(b.booking_code)) = v_clean_code
      AND public.normalize_moroccan_phone(b.customer_phone) = v_norm_phone;
END;
$$;

-- تقييم الوكالة من العميل: مسموح فقط بعد إرجاع السيارة أو إغلاق الحجز
CREATE OR REPLACE FUNCTION public.submit_booking_review(
    p_booking_id UUID,
    p_booking_code TEXT,
    p_customer_phone TEXT,
    p_rating INTEGER,
    p_comment TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking RECORD;
    v_norm_input_phone TEXT := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '[^0-9]', '', 'g');
    v_norm_db_phone TEXT;
    v_avg NUMERIC(3,2);
    v_cnt INTEGER;
BEGIN
    IF p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'التقييم يجب أن يكون بين 1 و 5 نجوم.';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND UPPER(TRIM(booking_code)) = UPPER(TRIM(p_booking_code));

    IF NOT FOUND THEN
        RAISE EXCEPTION 'بيانات الحجز غير صحيحة.';
    END IF;

    v_norm_db_phone := REGEXP_REPLACE(COALESCE(v_booking.customer_phone, ''), '[^0-9]', '', 'g');
    IF LENGTH(v_norm_input_phone) < 6 OR v_norm_input_phone <> v_norm_db_phone THEN
        RAISE EXCEPTION 'تعذر التحقق من رقم هاتف صاحب الحجز.';
    END IF;

    IF v_booking.status NOT IN ('returned', 'completed') THEN
        RAISE EXCEPTION 'لا يمكن تقييم الوكالة قبل إرجاع السيارة وإغلاق الحجز.';
    END IF;

    IF v_booking.agency_id IS NULL THEN
        RAISE EXCEPTION 'الوكالة غير مرتبطة بهذا الحجز.';
    END IF;

    INSERT INTO public.agency_reviews (booking_id, agency_id, rating, comment)
    VALUES (v_booking.id, v_booking.agency_id, p_rating, NULLIF(TRIM(COALESCE(p_comment, '')), ''));

    SELECT ROUND(AVG(rating)::NUMERIC, 2), COUNT(*)::INTEGER
    INTO v_avg, v_cnt
    FROM public.agency_reviews
    WHERE agency_id = v_booking.agency_id;

    UPDATE public.agencies
    SET rating_avg = COALESCE(v_avg, 5.00),
        rating_count = COALESCE(v_cnt, 0)
    WHERE id = v_booking.agency_id;

    PERFORM public.recalculate_agency_trust_score(v_booking.agency_id);
    PERFORM public.log_audit_event(
        'customer',
        COALESCE(auth.uid()::TEXT, v_norm_db_phone),
        'booking_review_submitted',
        'agency_review',
        v_booking.id::TEXT,
        jsonb_build_object('agency_id', v_booking.agency_id, 'rating', p_rating)
    );
    RETURN true;
END;
$$;

-- الإبلاغ عن مخالفة أو محاولة كراء خارج المنصة من العميل
CREATE OR REPLACE FUNCTION public.submit_booking_complaint(
    p_booking_id UUID,
    p_booking_code TEXT,
    p_customer_phone TEXT,
    p_complaint_type TEXT,
    p_description TEXT,
    p_evidence_note TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking RECORD;
    v_norm_input_phone TEXT := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '[^0-9]', '', 'g');
    v_norm_db_phone TEXT;
    v_complaint_id UUID;
BEGIN
    IF p_complaint_type NOT IN ('off_platform_solicitation', 'deposit_mismatch', 'car_condition', 'hidden_fees', 'other') THEN
        RAISE EXCEPTION 'نوع البلاغ غير صالح.';
    END IF;

    IF LENGTH(TRIM(COALESCE(p_description, ''))) < 5 THEN
        RAISE EXCEPTION 'يرجى كتابة وصف واضح للمخالفة.';
    END IF;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND UPPER(TRIM(booking_code)) = UPPER(TRIM(p_booking_code));

    IF NOT FOUND THEN
        RAISE EXCEPTION 'بيانات الحجز غير صحيحة.';
    END IF;

    v_norm_db_phone := REGEXP_REPLACE(COALESCE(v_booking.customer_phone, ''), '[^0-9]', '', 'g');
    IF LENGTH(v_norm_input_phone) < 6 OR v_norm_input_phone <> v_norm_db_phone THEN
        RAISE EXCEPTION 'تعذر التحقق من رقم هاتف صاحب الحجز.';
    END IF;

    INSERT INTO public.booking_complaints (
        booking_id,
        booking_code,
        agency_id,
        reporter_role,
        complaint_type,
        description,
        evidence_note
    ) VALUES (
        v_booking.id,
        v_booking.booking_code,
        v_booking.agency_id,
        'customer',
        p_complaint_type,
        TRIM(p_description),
        NULLIF(TRIM(COALESCE(p_evidence_note, '')), '')
    )
    RETURNING id INTO v_complaint_id;

    PERFORM public.log_audit_event(
        'customer',
        v_norm_db_phone,
        'complaint_submitted',
        'booking_complaint',
        v_complaint_id::TEXT,
        jsonb_build_object('booking_code', v_booking.booking_code, 'type', p_complaint_type)
    );

    RETURN v_complaint_id;
END;
$$;

-- ============================================================================
-- 11B. RELIABILITY, AUDIT QUERYING, SCHEDULED EXPIRY & CONSISTENCY ALERTS
-- ============================================================================
DROP FUNCTION IF EXISTS public.admin_query_audit_logs(JSONB, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.admin_query_audit_logs(JSONB, INTEGER, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.admin_query_audit_logs(JSONB, INTEGER, INTEGER, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_query_audit_logs(
    p_filters JSONB DEFAULT '{}'::JSONB,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    actor_role TEXT,
    actor_id TEXT,
    action TEXT,
    entity_type TEXT,
    entity_id TEXT,
    details JSONB,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_filters JSONB := COALESCE(p_filters, '{}'::JSONB);
    v_actor_role TEXT := NULLIF(TRIM(COALESCE(v_filters ->> 'actor_role', '')), '');
    v_action TEXT := NULLIF(TRIM(COALESCE(v_filters ->> 'action', '')), '');
    v_entity_type TEXT := NULLIF(TRIM(COALESCE(v_filters ->> 'entity_type', '')), '');
    v_date_from_raw TEXT := NULLIF(TRIM(COALESCE(v_filters ->> 'date_from', v_filters ->> 'from', '')), '');
    v_date_to_raw TEXT := NULLIF(TRIM(COALESCE(v_filters ->> 'date_to', v_filters ->> 'to', '')), '');
    v_date_from TIMESTAMPTZ := NULL;
    v_date_to TIMESTAMPTZ := NULL;
    v_limit INTEGER := LEAST(200, GREATEST(1, COALESCE(p_limit, 50)));
    v_offset INTEGER := GREATEST(0, COALESCE(p_offset, 0));
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بالوصول لسجل التدقيق.';
    END IF;

    IF v_date_from_raw IS NOT NULL THEN
        v_date_from := v_date_from_raw::TIMESTAMPTZ;
    END IF;
    IF v_date_to_raw IS NOT NULL THEN
        IF v_date_to_raw ~ '^\d{4}-\d{2}-\d{2}$' THEN
            v_date_to := (v_date_to_raw::DATE + INTERVAL '1 day' - INTERVAL '1 microsecond')::TIMESTAMPTZ;
        ELSE
            v_date_to := v_date_to_raw::TIMESTAMPTZ;
        END IF;
    END IF;

    RETURN QUERY
    SELECT
        al.id,
        al.actor_role,
        al.actor_id,
        al.action,
        al.entity_type,
        al.entity_id,
        al.details,
        al.created_at
    FROM public.audit_logs al
    WHERE (v_actor_role IS NULL OR al.actor_role = v_actor_role)
      AND (v_action IS NULL OR al.action ILIKE '%' || v_action || '%')
      AND (v_entity_type IS NULL OR al.entity_type = v_entity_type)
      AND (v_date_from IS NULL OR al.created_at >= v_date_from)
      AND (v_date_to IS NULL OR al.created_at <= v_date_to)
    ORDER BY al.created_at DESC
    LIMIT v_limit
    OFFSET v_offset;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_query_error_events(TEXT, INTEGER, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.admin_query_error_events(TEXT, INTEGER, INTEGER, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_query_error_events(
    p_source TEXT DEFAULT NULL,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0,
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    source TEXT,
    message TEXT,
    context JSONB,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_source TEXT := NULLIF(TRIM(COALESCE(p_source, '')), '');
    v_limit INTEGER := LEAST(200, GREATEST(1, COALESCE(p_limit, 50)));
    v_offset INTEGER := GREATEST(0, COALESCE(p_offset, 0));
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بالوصول لسجل أخطاء الواجهة.';
    END IF;

    RETURN QUERY
    SELECT ee.id, ee.source, ee.message, ee.context, ee.created_at
    FROM public.error_events ee
    WHERE (v_source IS NULL OR ee.source ILIKE '%' || v_source || '%')
    ORDER BY ee.created_at DESC
    LIMIT v_limit
    OFFSET v_offset;
END;
$$;

-- مهمة مجدولة مستقلة كل 5 دقائق: إبطال حجوزات pending_payment المنتهية دون المساس بحالة السيارة
CREATE OR REPLACE FUNCTION public.expire_pending_bookings()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_rec RECORD;
    v_expired_count INTEGER := 0;
BEGIN
    FOR v_rec IN
        UPDATE public.bookings b
        SET status = 'cancelled',
            updated_at = NOW()
        WHERE b.status = 'pending_payment'
          AND b.expires_at IS NOT NULL
          AND b.expires_at < NOW()
        RETURNING b.id, b.booking_code, b.agency_car_id, b.expires_at
    LOOP
        v_expired_count := v_expired_count + 1;
        -- مهم: لا نلمس agency_cars.status نهائياً؛ الإبطال لا يعني إتاحة تلقائية
        PERFORM public.log_audit_event(
            'system',
            'cron:expire_pending_bookings',
            'pending_booking_expired',
            'booking',
            v_rec.id::TEXT,
            jsonb_build_object(
                'booking_code', v_rec.booking_code,
                'agency_car_id', v_rec.agency_car_id,
                'expires_at', v_rec.expires_at,
                'car_status_untouched', true
            )
        );
    END LOOP;

    RETURN v_expired_count;
END;
$$;

-- تنبيهات تناقض الحالة التشغيلية (قواعد حتمية 100% وتسجيل فقط في audit_logs بنوع actor_role='system')
CREATE OR REPLACE FUNCTION public.detect_operational_inconsistencies()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_car_conflict RECORD;
    v_rental_mismatch RECORD;
    v_conflicts_logged INTEGER := 0;
    v_mismatches_logged INTEGER := 0;
BEGIN
    -- (أ) سيارة حالتها available مع حجز نشط متعارض فعلياً
    FOR v_car_conflict IN
        SELECT
            c.id AS car_id,
            c.agency_id,
            c.status AS car_status,
            b.id AS booking_id,
            b.booking_code,
            b.status AS booking_status,
            b.delivery_at,
            b.days
        FROM public.agency_cars c
        JOIN public.bookings b ON b.agency_car_id = c.id
        WHERE c.status = 'available'
          AND (
              b.status IN ('car_delivered', 'rental_in_progress', 'returned')
              OR (
                  b.status IN ('payment_uploaded', 'payment_verified', 'confirmed', 'ready_for_pickup')
                  AND b.delivery_at <= NOW()
                  AND (b.delivery_at + (b.days * INTERVAL '1 day')) > NOW()
              )
          )
          AND NOT EXISTS (
              SELECT 1
              FROM public.audit_logs al
              WHERE al.actor_role = 'system'
                AND al.action = 'inconsistency_available_car_active_booking'
                AND al.entity_id = c.id::TEXT
                AND al.created_at > NOW() - INTERVAL '15 minutes'
          )
    LOOP
        v_conflicts_logged := v_conflicts_logged + 1;
        PERFORM public.log_audit_event(
            'system',
            'system:consistency_monitor',
            'inconsistency_available_car_active_booking',
            'agency_car',
            v_car_conflict.car_id::TEXT,
            jsonb_build_object(
                'rule', 'available_car_with_active_conflicting_booking',
                'car_status', v_car_conflict.car_status,
                'booking_id', v_car_conflict.booking_id,
                'booking_code', v_car_conflict.booking_code,
                'booking_status', v_car_conflict.booking_status,
                'delivery_at', v_car_conflict.delivery_at,
                'days', v_car_conflict.days
            )
        );
    END LOOP;

    -- (ب) حجز في حالة rental_in_progress مع سيارة حالتها ليست rented
    FOR v_rental_mismatch IN
        SELECT
            b.id AS booking_id,
            b.booking_code,
            b.status AS booking_status,
            b.agency_car_id,
            c.status AS car_status
        FROM public.bookings b
        JOIN public.agency_cars c ON c.id = b.agency_car_id
        WHERE b.status = 'rental_in_progress'
          AND c.status IS DISTINCT FROM 'rented'
          AND NOT EXISTS (
              SELECT 1
              FROM public.audit_logs al
              WHERE al.actor_role = 'system'
                AND al.action = 'inconsistency_rental_in_progress_car_not_rented'
                AND al.entity_id = b.id::TEXT
                AND al.created_at > NOW() - INTERVAL '15 minutes'
          )
    LOOP
        v_mismatches_logged := v_mismatches_logged + 1;
        PERFORM public.log_audit_event(
            'system',
            'system:consistency_monitor',
            'inconsistency_rental_in_progress_car_not_rented',
            'booking',
            v_rental_mismatch.booking_id::TEXT,
            jsonb_build_object(
                'rule', 'rental_in_progress_car_not_rented',
                'booking_code', v_rental_mismatch.booking_code,
                'booking_status', v_rental_mismatch.booking_status,
                'agency_car_id', v_rental_mismatch.agency_car_id,
                'car_status', v_rental_mismatch.car_status
            )
        );
    END LOOP;

    RETURN jsonb_build_object(
        'detected_available_conflicts', v_conflicts_logged,
        'detected_rental_status_mismatches', v_mismatches_logged,
        'total_detected', v_conflicts_logged + v_mismatches_logged
    );
END;
$$;

DROP FUNCTION IF EXISTS public.admin_run_reliability_maintenance(TEXT);
DROP FUNCTION IF EXISTS public.admin_run_reliability_maintenance(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_run_reliability_maintenance(
    p_admin_pin TEXT DEFAULT NULL,
    p_session_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_expired INTEGER;
    v_inconsistencies JSONB;
BEGIN
    IF NOT public.is_admin_or_pin(p_admin_pin, p_session_token) THEN
        RAISE EXCEPTION 'غير مصرح لك بتشغيل فحص الصيانة والموثوقية.';
    END IF;

    v_expired := public.expire_pending_bookings();
    v_inconsistencies := public.detect_operational_inconsistencies();

    RETURN jsonb_build_object(
        'expired_bookings', v_expired,
        'inconsistencies', v_inconsistencies,
        'executed_at', NOW()
    );
END;
$$;

-- جدولة المهام الدورية كل 5 دقائق عبر pg_cron (مع حماية آمنة عند غياب الامتداد)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
        CREATE EXTENSION IF NOT EXISTS pg_cron;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
        PERFORM cron.unschedule(jobid)
        FROM cron.job
        WHERE jobname IN ('karya_expire_pending_bookings', 'karya_detect_operational_inconsistencies');

        PERFORM cron.schedule(
            'karya_expire_pending_bookings',
            '*/5 * * * *',
            'SELECT public.expire_pending_bookings();'
        );

        PERFORM cron.schedule(
            'karya_detect_operational_inconsistencies',
            '*/5 * * * *',
            'SELECT public.detect_operational_inconsistencies();'
        );
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron scheduling skipped: %', SQLERRM;
END
$$;

-- منح صلاحيات الاستدعاء
GRANT EXECUTE ON FUNCTION public.get_platform_settings() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_error_event(TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_nearby_cars(TEXT, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, TIMESTAMPTZ, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_booking(UUID, TEXT, TEXT, TEXT, INTEGER, TIMESTAMPTZ, UUID, TEXT, TEXT, TEXT, DATE, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_pending_booking(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_payment_receipt(UUID, TEXT, UUID, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_full_refund(UUID, TEXT, TEXT, TEXT, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_customer_bookings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_customer_booking_by_phone(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_booking_review(UUID, TEXT, TEXT, INTEGER, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_booking_complaint(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_admin_pin(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_admin_session(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_admin_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_admin_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_agency_by_phone(TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_agency_by_phone(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_agency_with_auth() TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_verify_session(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_revoke_session(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_link_auth_owner(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_get_cars(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_add_catalog_car(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, INTEGER, TEXT, NUMERIC, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_update_car(UUID, TEXT, UUID, NUMERIC, TEXT, NUMERIC, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_delete_car(UUID, TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_update_profile(UUID, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_change_pin(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_delete_account(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_get_bookings(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_respond_precheck(UUID, TEXT, UUID, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_confirm_booking(UUID, TEXT, UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_reject_booking(UUID, TEXT, UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_mark_ready_for_pickup(UUID, TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_report_customer_issue(UUID, TEXT, UUID, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_confirm_car_delivery(UUID, TEXT, UUID, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_mark_rental_in_progress(UUID, TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_confirm_car_return(UUID, TEXT, UUID, JSONB, BOOLEAN, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_close_rental(UUID, TEXT, UUID, TEXT, JSONB, BOOLEAN, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_dashboard_data(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_query_audit_logs(JSONB, INTEGER, INTEGER, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_query_error_events(TEXT, INTEGER, INTEGER, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_run_reliability_maintenance(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_verify_payment(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_verify_agency(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_platform_settings(JSONB, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_manage_agency_perks(UUID, BOOLEAN, INTEGER, NUMERIC, TEXT, BOOLEAN, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_handle_complaint(UUID, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reassign_booking(UUID, UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_allow_refund(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reset_agency_pin(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_mark_payout_sent(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_catalog_car(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_catalog_car(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_car_delivery(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.detect_operational_inconsistencies() FROM PUBLIC, anon, authenticated;

-- حماية الأعمدة الحساسة وصلاحيات الجداول المباشرة عبر REST API
REVOKE ALL ON public.admin_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.agency_sessions FROM PUBLIC, anon, authenticated;
REVOKE SELECT (pin_hash, bank_name, bank_account_holder, bank_rib) ON public.agencies FROM anon, authenticated;
REVOKE SELECT (phone, whatsapp_phone, commercial_register) ON public.agencies FROM anon;
REVOKE SELECT (pin_hash) ON public.platform_admins FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.error_events FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.booking_complaints FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.agency_reviews FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.bookings FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.payouts FROM anon;

-- ============================================================================
-- 12. SUPABASE STORAGE BUCKETS (صور الكتالوج + وصولات التحويل البنكي)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('car-photos', 'car-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('payment-receipts', 'payment-receipts', false, 5242880, ARRAY['image/jpeg', 'image/png', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "car_photos_public_read" ON storage.objects;
CREATE POLICY "car_photos_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'car-photos');

DROP POLICY IF EXISTS "car_photos_agency_upload" ON storage.objects;
CREATE POLICY "car_photos_agency_upload"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'car-photos');

DROP POLICY IF EXISTS "car_photos_agency_delete" ON storage.objects;
CREATE POLICY "car_photos_agency_delete"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (bucket_id = 'car-photos');

DROP POLICY IF EXISTS "receipts_anyone_upload" ON storage.objects;
CREATE POLICY "receipts_anyone_upload"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (
    bucket_id = 'payment-receipts'
    AND name LIKE 'receipts/%'
);

DROP POLICY IF EXISTS "receipts_admin_read" ON storage.objects;

DROP POLICY IF EXISTS "receipts_customer_select" ON storage.objects;
CREATE POLICY "receipts_customer_select"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'payment-receipts'
    AND EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE (
            b.receipt_url = storage.objects.name
            OR storage.objects.name LIKE 'receipts/' || b.booking_code || '\_%' ESCAPE '\'
            OR storage.objects.name LIKE b.booking_code || '/%'
        )
        AND (
            b.customer_user_id = auth.uid()
            OR (
                b.customer_user_id IS NULL
                AND public.has_verified_phone_claim(b.customer_phone)
            )
        )
    )
);

DROP POLICY IF EXISTS "receipts_agency_select" ON storage.objects;
CREATE POLICY "receipts_agency_select"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'payment-receipts'
    AND EXISTS (
        SELECT 1
        FROM public.bookings b
        JOIN public.agencies a ON a.id = b.agency_id
        WHERE (
            b.receipt_url = storage.objects.name
            OR storage.objects.name LIKE 'receipts/' || b.booking_code || '\_%' ESCAPE '\'
            OR storage.objects.name LIKE b.booking_code || '/%'
        )
        AND a.owner_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "receipts_admin_all" ON storage.objects;
CREATE POLICY "receipts_admin_all"
ON storage.objects
FOR ALL
TO authenticated
USING (bucket_id = 'payment-receipts' AND public.is_admin())
WITH CHECK (bucket_id = 'payment-receipts' AND public.is_admin());

COMMIT;
