import { supabase } from './supabase';

export interface AdminVerificationResult {
  isAdmin: boolean;
  email: string | null;
  mode: 'pin' | 'supabase' | null;
}

export interface PinVerificationResult {
  ok: boolean;
  error?: string;
  notConfigured?: boolean;
}

const LEGACY_ADMIN_TOKEN_KEY = 'karya_admin_session_token_v1';
const LEGACY_ADMIN_PIN_KEY = 'karya_admin_pin_session_v1';

let serverSessionUnlocked = false;
let inMemoryAdminSessionToken: string | null = null;
let inMemoryAdminUserId: string | null = null;

function purgeLegacyAdminStorage(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
      window.sessionStorage.removeItem(LEGACY_ADMIN_PIN_KEY);
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
      window.localStorage.removeItem(LEGACY_ADMIN_PIN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

purgeLegacyAdminStorage();

export function getAdminSessionToken(): string | null {
  return inMemoryAdminSessionToken;
}

export function getAdminUserId(): string | null {
  return inMemoryAdminUserId;
}

/**
 * Verifies the Admin PIN strictly bound to a specific admin user_id via:
 * 1) Server-side endpoint (/api/admin/verify-pin -> HttpOnly signed cookie + create_admin_session), OR
 * 2) Direct Supabase RPC (public.create_admin_session bound to p_user_id).
 *
 * Zero PINs and zero session tokens are ever written to localStorage or sessionStorage.
 */
export async function verifyAdminPin(
  pinInput: string,
  adminUserIdInput?: string,
): Promise<PinVerificationResult> {
  const pin = pinInput.trim();
  if (!pin) {
    return { ok: false, error: 'يرجى إدخال الرمز السري للإدارة.' };
  }

  let targetUserId = adminUserIdInput?.trim() || null;
  if (!targetUserId) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      targetUserId = session?.user?.id ?? null;
    } catch {
      targetUserId = null;
    }
  }

  let serverErrorMsg: string | undefined;

  // 1. Server-side verification (/api/admin/verify-pin -> HttpOnly cookie)
  try {
    const res = await fetch('/api/admin/verify-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'karya-spa',
      },
      credentials: 'include',
      body: JSON.stringify({ pin, userId: targetUserId }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sessionToken?: string | null;
      adminUserId?: string | null;
      error?: string;
      notConfigured?: boolean;
    };

    if (res.ok && payload.ok) {
      purgeLegacyAdminStorage();
      serverSessionUnlocked = true;
      inMemoryAdminSessionToken = payload.sessionToken ?? null;
      inMemoryAdminUserId = payload.adminUserId ?? targetUserId;
      return { ok: true };
    }

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: payload.error || 'الرمز السري أو معرّف المسؤول غير صحيح.',
      };
    }

    if (payload.error) {
      serverErrorMsg = payload.error;
    }
  } catch {
    // Backend unavailable; fall back to direct Supabase RPC when user_id is present
  }

  // 2. Direct Supabase RPC (create_admin_session strictly bound to p_user_id)
  if (targetUserId) {
    try {
      const { data, error } = await supabase.rpc('create_admin_session', {
        p_pin: pin,
        p_user_id: targetUserId,
      });

      if (!error && Array.isArray(data) && data[0]?.session_token) {
        purgeLegacyAdminStorage();
        serverSessionUnlocked = true;
        inMemoryAdminSessionToken = String(data[0].session_token);
        inMemoryAdminUserId = String(data[0].admin_user_id || targetUserId);
        return { ok: true };
      }

      if (error) {
        return {
          ok: false,
          error: error.message || 'الرمز السري أو معرّف المسؤول غير صحيح.',
        };
      }
    } catch {
      // Fall through
    }
  }

  return {
    ok: false,
    notConfigured: true,
    error:
      serverErrorMsg ||
      'تعذر التحقق من الرمز السري. تأكد من إدخال معرّف المسؤول (User ID) وتشغيل create_admin_session في Supabase، أو تسجيل الدخول بحساب المسؤول.',
  };
}

export async function logoutAdminAccess(): Promise<void> {
  const activeToken = inMemoryAdminSessionToken;
  serverSessionUnlocked = false;
  inMemoryAdminSessionToken = null;
  inMemoryAdminUserId = null;
  purgeLegacyAdminStorage();

  if (activeToken) {
    try {
      await supabase.rpc('revoke_admin_session', { p_session_token: activeToken });
    } catch {
      // Ignore network errors
    }
  }

  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'karya-spa',
      },
      credentials: 'include',
      body: JSON.stringify({ sessionToken: activeToken }),
    });
  } catch {
    // Ignore network errors on logout
  }
}

/**
 * Verifies that the current visitor has either:
 * 1) A valid HttpOnly signed server cookie / non-revoked admin_sessions token, OR
 * 2) An authenticated Supabase user registered in public.platform_admins.
 */
export async function verifyAdminAccess(): Promise<AdminVerificationResult> {
  purgeLegacyAdminStorage();

  // 1. Server-signed HttpOnly cookie check
  try {
    const res = await fetch('/api/admin/session', {
      method: 'GET',
      credentials: 'include',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        authenticated?: boolean;
        sessionToken?: string | null;
        adminUserId?: string | null;
      };
      if (data.authenticated) {
        serverSessionUnlocked = true;
        if (data.sessionToken) {
          inMemoryAdminSessionToken = data.sessionToken;
        }
        if (data.adminUserId) {
          inMemoryAdminUserId = data.adminUserId;
        }
        return { isAdmin: true, email: null, mode: 'pin' };
      }
    }
  } catch {
    // Ignore if backend session check fails
  }

  // 2. In-memory DB session token check (direct RPC fallback when Express is absent)
  if (inMemoryAdminSessionToken) {
    try {
      const { data, error } = await supabase.rpc('verify_admin_session', {
        p_session_token: inMemoryAdminSessionToken,
      });
      if (!error && data === true) {
        return { isAdmin: true, email: null, mode: 'pin' };
      }
      inMemoryAdminSessionToken = null;
      serverSessionUnlocked = false;
    } catch {
      if (serverSessionUnlocked) {
        return { isAdmin: true, email: null, mode: 'pin' };
      }
    }
  }

  // 3. Supabase platform_admins session check
  try {
    const {
      data: { session },
      error: sessionErr,
    } = await supabase.auth.getSession();

    const userEmail = session?.user?.email?.trim().toLowerCase() ?? null;
    if (sessionErr || !session?.user || !userEmail) {
      return { isAdmin: false, email: null, mode: null };
    }

    const { data, error } = await supabase
      .from('platform_admins')
      .select('user_id, email')
      .or(`user_id.eq.${session.user.id},email.ilike.${userEmail}`)
      .maybeSingle();

    if (error || !data) {
      return { isAdmin: false, email: userEmail, mode: null };
    }

    const matched =
      data.user_id === session.user.id ||
      (typeof data.email === 'string' && data.email.trim().toLowerCase() === userEmail);
    return {
      isAdmin: matched,
      email: userEmail,
      mode: matched ? 'supabase' : null,
    };
  } catch {
    return { isAdmin: false, email: null, mode: null };
  }
}
