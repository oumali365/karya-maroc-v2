import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Shield,
  Wallet,
  Building2,
  Loader2,
  LogOut,
  CarFront,
  Plus,
  Trash2,
  Upload,
  KeyRound,
  MessageCircle,
  ArrowRightLeft,
  AlertTriangle,
  FileText,
  X,
  RefreshCw,
  Search,
  Award,
  Settings,
  History,
  ShieldAlert,
} from 'lucide-react';
import { supabase, formatDH, getCityLabelAr } from '../lib/supabase';
import {
  getAdminSessionToken,
  logoutAdminAccess,
  verifyAdminAccess,
} from '../lib/adminAuth';
import {
  DEFAULT_PLATFORM_SETTINGS,
  buildAuditLogFilterPayload,
  fetchSignedReceiptUrl,
  filterAuditLogsClientSide,
  getBookingStatusLabelAr,
  getDepositTierInfo,
  isSignedReceiptUrl,
  mergePlatformSettings,
  reportRpcError,
  setCachedPlatformSettings,
} from '../lib/bookingPolicy';
import { useRealtimeTableSync } from '../lib/useRealtimeSync';
import { compressImageFile, formatFileSize } from '../lib/imageCompression';
import {
  KNOWN_ECONOMIC_BRANDS,
  MAX_CATALOG_CARS,
  STARTER_CATALOG,
  mapCatalogRow,
} from '../data/starterData';
import type {
  ActorRole,
  AdminReassignCarOption,
  AgencyBookingRecord,
  AgencyProfile,
  AuditLogEntry,
  AuditLogQueryFilters,
  BookingComplaint,
  CatalogCar,
  EnforcementAction,
  ErrorEventRecord,
  FuelType,
  PayoutRecord,
  PlatformSettings,
  TransmissionType,
} from '../types/karya';

interface AdminConsoleProps {
  onUnauthorized: () => void;
  onLogout?: () => void;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({ onUnauthorized, onLogout }) => {
  const [tab, setTab] = useState<
    'receipts' | 'payouts' | 'agencies' | 'catalog' | 'complaints' | 'settings' | 'audit'
  >('receipts');
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const [bookings, setBookings] = useState<AgencyBookingRecord[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [agencies, setAgencies] = useState<AgencyProfile[]>([]);
  const [catalog, setCatalog] = useState<CatalogCar[]>([]);
  const [availableCars, setAvailableCars] = useState<AdminReassignCarOption[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS,
  );
  const [settingsDraft, setSettingsDraft] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [complaints, setComplaints] = useState<BookingComplaint[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [allAuditLogsCache, setAllAuditLogsCache] = useState<AuditLogEntry[]>([]);
  const [errorEvents, setErrorEvents] = useState<ErrorEventRecord[]>([]);
  const [auditSubTab, setAuditSubTab] = useState<'audit' | 'errors'>('audit');
  const [auditFilters, setAuditFilters] = useState<AuditLogQueryFilters>({
    actor_role: '',
    action: '',
    entity_type: '',
    date_from: '',
    date_to: '',
  });
  const [auditOffset, setAuditOffset] = useState(0);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [maintenanceBusy, setMaintenanceBusy] = useState(false);
  const [maintenanceFeedback, setMaintenanceFeedback] = useState<string | null>(null);
  const [complaintNotes, setComplaintNotes] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reassignBookingId, setReassignBookingId] = useState<string | null>(null);
  const [reassignTargetCarId, setReassignTargetCarId] = useState<string>('');
  const [reassigning, setReassigning] = useState(false);
  const [reassignFeedback, setReassignFeedback] = useState<string | null>(null);
  const [resetAgencyId, setResetAgencyId] = useState<string | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');
  const [resettingPin, setResettingPin] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [bookingFilter, setBookingFilter] = useState<
    'all' | 'pending' | 'unavailable' | 'disputes' | 'verified'
  >('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [payoutFilter, setPayoutFilter] = useState<'all' | 'pending' | 'sent'>('all');
  const [agencyFilter, setAgencyFilter] = useState<'all' | 'pending' | 'verified' | 'suspended'>('all');
  const [agencySearch, setAgencySearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{
    bookingId: string;
    bookingCode: string;
    customerName: string;
    bankCode?: string | null;
    commissionAmount: number;
    status: string;
    url: string;
    isPdf: boolean;
  } | null>(null);

  const loadAdminData = async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const { isAdmin, mode } = await verifyAdminAccess();
      if (!isAdmin) {
        setAuthorized(false);
        onUnauthorized();
        return;
      }

      setAuthorized(true);
      const adminSessionToken = getAdminSessionToken();

      // Primary: Unified SECURITY DEFINER RPC (works for both Admin Session Token & Supabase Auth)
      const { data: dashData, error: dashErr } = await supabase.rpc('admin_get_dashboard_data', {
        p_admin_pin: null,
        p_session_token: adminSessionToken,
      });

      if (!dashErr && dashData && typeof dashData === 'object') {
        const payload = dashData as Record<string, unknown>;
        setBookings(((payload.bookings as AgencyBookingRecord[]) || []) as AgencyBookingRecord[]);
        setPayouts(((payload.payouts as PayoutRecord[]) || []) as PayoutRecord[]);
        setAgencies(((payload.agencies as AgencyProfile[]) || []) as AgencyProfile[]);
        setAvailableCars(((payload.available_cars as AdminReassignCarOption[]) || []) as AdminReassignCarOption[]);
        setCatalog(
          Array.isArray(payload.catalog) && payload.catalog.length > 0
            ? payload.catalog.map((r) => mapCatalogRow(r as Record<string, any>))
            : STARTER_CATALOG,
        );
        const mergedSettings = mergePlatformSettings(
          ((payload.platform_settings ?? payload.settings) as Partial<PlatformSettings> | undefined) ||
            null,
        );
        setPlatformSettings(mergedSettings);
        setSettingsDraft(mergedSettings);
        setCachedPlatformSettings(mergedSettings);
        setComplaints(((payload.complaints as BookingComplaint[]) || []) as BookingComplaint[]);
        const initialLogs = ((payload.audit_logs as AuditLogEntry[]) || []) as AuditLogEntry[];
        setAllAuditLogsCache(initialLogs);
        setAuditLogs(initialLogs);
        setAuditHasMore(initialLogs.length >= 200);
        setErrorEvents(((payload.error_events as ErrorEventRecord[]) || []) as ErrorEventRecord[]);
        setLastRefreshedAt(new Date());
        setLoading(false);
        setRefreshing(false);
        return;
      }

      // Fallback direct table queries if admin logged in via Supabase Auth or schema RPC isn't updated yet
      const [bRes, pRes, aRes, cRes, sRes, compRes, auditRes, errRes] = await Promise.all([
        supabase
          .from('bookings')
          .select('*, agencies(name), agency_cars(brand, model)')
          .order('created_at', { ascending: false }),
        supabase.from('payouts').select('*').order('created_at', { ascending: false }),
        supabase
          .from('agencies')
          .select(
            'id, name, phone, whatsapp_phone, city, address, latitude, longitude, verification_status, rating_avg, rating_count, terms_accepted_at, strike_count, last_strike_at, trust_score, is_trusted_badge, commission_override, boost_priority, warning_count, restriction_level, completed_bookings_count, cancelled_by_agency_count, additional_terms, created_at',
          )
          .order('created_at', { ascending: false }),
        supabase.from('car_catalog').select('*').order('brand', { ascending: true }),
        supabase.from('platform_settings').select('*').limit(1),
        supabase.from('booking_complaints').select('*').order('created_at', { ascending: false }),
        supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('error_events').select('*').order('created_at', { ascending: false }).limit(100),
      ]);

      if (bRes.error && mode === 'supabase') throw new Error(bRes.error.message);
      if (pRes.error && mode === 'supabase') throw new Error(pRes.error.message);
      if (aRes.error && mode === 'supabase') throw new Error(aRes.error.message);

      setBookings(
        (bRes.data || []).map((r: Record<string, any>) => ({
          ...r,
          agency_name: r.agencies?.name,
          car_brand: r.agency_cars?.brand,
          car_model: r.agency_cars?.model,
        })) as AgencyBookingRecord[],
      );
      setPayouts((pRes.data || []) as PayoutRecord[]);
      setAgencies((aRes.data || []) as AgencyProfile[]);
      setCatalog(
        !cRes.error && Array.isArray(cRes.data) && cRes.data.length > 0
          ? cRes.data.map((r) => mapCatalogRow(r as Record<string, any>))
          : STARTER_CATALOG,
      );
      if (!sRes.error && Array.isArray(sRes.data) && sRes.data[0]) {
        const merged = mergePlatformSettings(sRes.data[0] as Partial<PlatformSettings>);
        setPlatformSettings(merged);
        setSettingsDraft(merged);
        setCachedPlatformSettings(merged);
      }
      if (!compRes.error && Array.isArray(compRes.data)) {
        setComplaints(compRes.data as BookingComplaint[]);
      }
      if (!auditRes.error && Array.isArray(auditRes.data)) {
        const fallbackLogs = auditRes.data as AuditLogEntry[];
        setAllAuditLogsCache(fallbackLogs);
        setAuditLogs(fallbackLogs);
      }
      if (!errRes.error && Array.isArray(errRes.data)) {
        setErrorEvents(errRes.data as ErrorEventRecord[]);
      }
      setLastRefreshedAt(new Date());
    } catch (err) {
      void reportRpcError('AdminConsole.loadAdminData', err);
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحميل بيانات الإدارة من قاعدة البيانات.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  useRealtimeTableSync({
    enabled: authorized,
    channelName: 'admin-console-live',
    targets: [
      { table: 'bookings' },
      { table: 'agency_cars' },
      { table: 'agencies' },
      { table: 'payouts' },
    ],
    onSync: () => loadAdminData(true),
  });

  const queryAuditLogs = async (
    nextFilters: AuditLogQueryFilters = auditFilters,
    nextOffset: number = 0,
  ) => {
    setAuditLoading(true);
    setErrorMsg(null);
    const limit = 50;
    const adminSessionToken = getAdminSessionToken();
    try {
      const { data, error } = await supabase.rpc('admin_query_audit_logs', {
        p_filters: buildAuditLogFilterPayload(nextFilters),
        p_limit: limit,
        p_offset: nextOffset,
        p_admin_pin: null,
        p_session_token: adminSessionToken,
      });

      if (error) {
        void reportRpcError('AdminConsole.admin_query_audit_logs', error, {
          filters: buildAuditLogFilterPayload(nextFilters),
          offset: nextOffset,
        });
        const filtered = filterAuditLogsClientSide(allAuditLogsCache, nextFilters);
        setAuditLogs(filtered.slice(nextOffset, nextOffset + limit));
        setAuditOffset(nextOffset);
        setAuditHasMore(filtered.length > nextOffset + limit);
        return;
      }

      const rows = (Array.isArray(data) ? data : []) as AuditLogEntry[];
      setAuditLogs(rows);
      setAuditOffset(nextOffset);
      setAuditHasMore(rows.length === limit);
    } finally {
      setAuditLoading(false);
    }
  };

  const handleRunReliabilityMaintenance = async () => {
    setMaintenanceBusy(true);
    setMaintenanceFeedback(null);
    setErrorMsg(null);
    const adminSessionToken = getAdminSessionToken();
    try {
      const { data, error } = await supabase.rpc('admin_run_reliability_maintenance', {
        p_admin_pin: null,
        p_session_token: adminSessionToken,
      });
      if (error) {
        void reportRpcError('AdminConsole.admin_run_reliability_maintenance', error);
        throw new Error(error.message);
      }
      const res = (data || {}) as {
        expired_bookings?: number;
        inconsistencies?: {
          detected_available_conflicts?: number;
          detected_rental_status_mismatches?: number;
          total_detected?: number;
        };
      };
      const expired = Number(res.expired_bookings ?? 0);
      const totalInc = Number(res.inconsistencies?.total_detected ?? 0);
      setMaintenanceFeedback(
        `تم فحص الصيانة والموثوقية: إبطال ${expired} حجز(ات) منتهية الصلاحية، ورصد ${totalInc} حالة تناقض تشغيلية.`,
      );
      await loadAdminData(true);
      await queryAuditLogs(auditFilters, 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تشغيل فحص الموثوقية.');
    } finally {
      setMaintenanceBusy(false);
    }
  };

  const handleVerifyPayment = async (bookingId: string) => {
    const adminSessionToken = getAdminSessionToken();
    const { error } = await supabase.rpc('admin_verify_payment', {
      p_booking_id: bookingId,
      p_admin_pin: null,
      p_session_token: adminSessionToken,
    });
    if (error) {
      void reportRpcError('AdminConsole.admin_verify_payment', error, { booking_id: bookingId });
      setErrorMsg(error.message);
      return;
    }
    loadAdminData();
  };

  const handleAllowRefund = async (bookingId: string) => {
    setErrorMsg(null);
    const adminSessionToken = getAdminSessionToken();
    const { error } = await supabase.rpc('admin_allow_refund', {
      p_booking_id: bookingId,
      p_admin_pin: null,
      p_session_token: adminSessionToken,
    });
    if (error) {
      void reportRpcError('AdminConsole.admin_allow_refund', error, { booking_id: bookingId });
      setErrorMsg(error.message);
      return;
    }
    setReassignFeedback('تم فتح خيار طلب الاسترجاع للعميل في صفحة "حجوزاتي".');
    await loadAdminData();
  };

  const handleMarkPayoutSent = async (payoutId: string) => {
    const adminSessionToken = getAdminSessionToken();
    const { error } = await supabase.rpc('admin_mark_payout_sent', {
      p_payout_id: payoutId,
      p_admin_pin: null,
      p_session_token: adminSessionToken,
    });
    if (error) {
      await supabase
        .from('payouts')
        .update({ status: 'sent', sent_at: new Date().toISOString() })
        .eq('id', payoutId);
    }
    loadAdminData();
  };

  const handleVerifyAgency = async (agencyId: string, status: 'verified' | 'suspended') => {
    const adminSessionToken = getAdminSessionToken();
    const { error } = await supabase.rpc('admin_verify_agency', {
      p_agency_id: agencyId,
      p_status: status,
      p_admin_pin: null,
      p_session_token: adminSessionToken,
    });
    if (error) {
      await supabase.from('agencies').update({ verification_status: status }).eq('id', agencyId);
    }
    loadAdminData();
  };

  const handleResetAgencyPin = async (e: React.FormEvent, ag: AgencyProfile) => {
    e.preventDefault();
    setResetError(null);
    setResetFeedback(null);

    const cleanPin = resetPinValue.trim();
    if (cleanPin.length < 4) {
      setResetError('الرمز السري المؤقت يجب أن يتكون من 4 أرقام أو رموز على الأقل.');
      return;
    }

    setResettingPin(true);
    try {
      const adminSessionToken = getAdminSessionToken();
      const { error } = await supabase.rpc('admin_reset_agency_pin', {
        p_agency_id: ag.id,
        p_new_pin: cleanPin,
        p_admin_pin: null,
        p_session_token: adminSessionToken,
      });
      if (error) {
        void reportRpcError('AdminConsole.admin_reset_agency_pin', error, { agency_id: ag.id });
        throw new Error(error.message);
      }

      setResetFeedback(
        `تم تعيين رمز سري مؤقت للوكالة "${ag.name}" (${ag.phone}): ${cleanPin} — يرجى إبلاغ صاحب الوكالة لتغييره بعد الدخول.`,
      );
      setResetAgencyId(null);
      setResetPinValue('');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'تعذر إعادة تعيين الرمز السري.');
    } finally {
      setResettingPin(false);
    }
  };

  const handleReassignBooking = async (e: React.FormEvent, bookingId: string) => {
    e.preventDefault();
    if (!reassignTargetCarId) return;

    setReassigning(true);
    setErrorMsg(null);
    setReassignFeedback(null);
    try {
      const adminSessionToken = getAdminSessionToken();
      const { error } = await supabase.rpc('admin_reassign_booking', {
        p_booking_id: bookingId,
        p_target_car_id: reassignTargetCarId,
        p_admin_pin: null,
        p_session_token: adminSessionToken,
      });
      if (error) {
        void reportRpcError('AdminConsole.admin_reassign_booking', error, {
          booking_id: bookingId,
          target_car_id: reassignTargetCarId,
        });
        throw new Error(error.message);
      }

      setReassignFeedback('تم تحويل الطلب إلى الوكالة البديلة بنجاح. يمكنك الآن إشعار الوكالة الجديدة عبر واتساب.');
      setReassignBookingId(null);
      setReassignTargetCarId('');
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحويل الطلب للوكالة البديلة.');
    } finally {
      setReassigning(false);
    }
  };

  const handleManageAgencyPerks = async (
    agencyId: string,
    patch: {
      is_trusted_badge?: boolean;
      boost_priority?: number;
      commission_override?: number | null;
      restriction_level?: 'none' | 'restricted' | 'suspended';
      reset_warnings?: boolean;
    },
  ) => {
    setBusyActionId(agencyId);
    setErrorMsg(null);
    const adminSessionToken = getAdminSessionToken();
    const { error } = await supabase.rpc('admin_manage_agency_perks', {
      p_agency_id: agencyId,
      p_admin_pin: null,
      p_session_token: adminSessionToken,
      p_is_trusted_badge: patch.is_trusted_badge ?? null,
      p_boost_priority: patch.boost_priority ?? null,
      p_commission_override:
        patch.commission_override === undefined ? null : patch.commission_override,
      p_restriction_level: patch.restriction_level ?? null,
      p_reset_warnings: patch.reset_warnings ?? false,
    });
    setBusyActionId(null);
    if (error) {
      void reportRpcError('AdminConsole.admin_manage_agency_perks', error, { agency_id: agencyId });
      setErrorMsg(error.message);
      return;
    }
    await loadAdminData(true);
  };

  const handleResolveComplaint = async (
    complaintId: string,
    action: EnforcementAction | 'dismissed',
  ) => {
    setBusyActionId(complaintId);
    setErrorMsg(null);
    const adminSessionToken = getAdminSessionToken();
    const resolutionNote =
      complaintNotes[complaintId]?.trim() ||
      (action === 'dismissed'
        ? 'تمت مراجعة التبليغ وإغلاقه بدون مخالفة'
        : action === 'warning'
          ? 'تم توجيه تنبيه رسمي للوكالة بضرورة الالتزام بشروط المنصة'
          : action === 'restriction'
            ? 'تم تقييد ظهور الوكالة مؤقتاً لمخالفة السياسة'
            : 'تم تعليق حساب الوكالة بسبب مخالفة جسيمة أو تكرر التحايل');
    const { error } = await supabase.rpc('admin_handle_complaint', {
      p_complaint_id: complaintId,
      p_enforcement_action: action,
      p_admin_note: resolutionNote,
      p_admin_pin: null,
      p_session_token: adminSessionToken,
    });
    setBusyActionId(null);
    if (error) {
      void reportRpcError('AdminConsole.admin_handle_complaint', error, {
        complaint_id: complaintId,
        action,
      });
      setErrorMsg(error.message);
      return;
    }
    await loadAdminData(true);
  };

  const handleSavePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsFeedback(null);
    setErrorMsg(null);

    try {
      const normalized = mergePlatformSettings(settingsDraft);
      const adminSessionToken = getAdminSessionToken();
      const { error } = await supabase.rpc('admin_update_platform_settings', {
        p_admin_pin: null,
        p_session_token: adminSessionToken,
        p_settings: normalized,
      });
      if (error) {
        void reportRpcError('AdminConsole.admin_update_platform_settings', error);
        throw new Error(error.message);
      }
      setPlatformSettings(normalized);
      setSettingsDraft(normalized);
      setCachedPlatformSettings(normalized);
      setSettingsFeedback('تم حفظ إعدادات المنصة وتطبيقها مباشرة.');
      await loadAdminData(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ إعدادات المنصة.');
    } finally {
      setSavingSettings(false);
    }
  };

  const minLicenseLabel =
    platformSettings.min_license_years === 2
      ? 'سنتين'
      : platformSettings.min_license_years === 1
        ? 'سنة واحدة'
        : `${platformSettings.min_license_years} سنوات`;

  const buildAgencyWhatsAppUrl = (b: AgencyBookingRecord): string | null => {
    const rawPhone = (b.agency_phone || '').replace(/[^0-9]/g, '');
    if (!rawPhone) return null;

    let waPhone = rawPhone;
    if (waPhone.startsWith('00')) waPhone = waPhone.slice(2);
    else if (waPhone.startsWith('0')) waPhone = `212${waPhone.slice(1)}`;
    else if (!waPhone.startsWith('212')) waPhone = `212${waPhone}`;

    const formattedDate = (() => {
      const dt = new Date(b.delivery_at);
      return Number.isNaN(dt.getTime())
        ? b.delivery_at
        : dt.toLocaleDateString('ar-MA', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
    })();

    const depAmt = Number(b.deposit_amount ?? 0);
    const depLine =
      depAmt === 0
        ? 'الكراء بدون ضمانة مالية (0 درهم)'
        : `الضمانة المالية عند الاستلام: ${formatDH(depAmt)}`;

    const lines = [
      `السلام عليكم وكالة ${b.agency_name || ''}،`,
      `لديكم حجز مؤكد من منصة Karya (${depLine}):`,
      `• رمز الحجز: ${b.booking_code}`,
      `• السيارة: ${b.car_brand || ''} ${b.car_model || ''}`.trim(),
      `• المدة: ${b.days} أيام | موعد الاستلام: ${formattedDate}`,
      b.pickup_location ? `• مكان الاستلام: ${b.pickup_location}` : '',
      `• العميل: ${b.customer_name} | الهاتف: ${b.customer_phone}`,
      `• البطاقة الوطنية: ${b.customer_cin}${b.customer_license_number ? ` | الرخصة: ${b.customer_license_number}` : ''}`,
      `• المبلغ المتبقي عند التسليم (90%): ${formatDH(Number(b.agency_payout_amount))}`,
      `ملاحظة: يرجى التحقق من البطاقة الوطنية ورخصة السياقة (منذ ${minLicenseLabel}+) وتوقيع عقد الكراء الرسمي، ثم توثيق تسليم السيارة في بوابة الوكالات.`,
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/${waPhone}?text=${encodeURIComponent(lines)}`;
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text.replace(/\s+/g, ''));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const openReceiptPreview = async (b: AgencyBookingRecord) => {
    const receiptPath = b.receipt_url;
    if (!receiptPath || receiptPath.startsWith('local://')) return;
    setErrorMsg(null);
    const { signedUrl, error } = await fetchSignedReceiptUrl(receiptPath, 300);
    if (error || !signedUrl || !isSignedReceiptUrl(signedUrl)) {
      setErrorMsg(
        error || 'تعذر فتح وصل التحويل: يتطلب الوصول رابطاً مؤقتاً موقّعاً وصلاحية نشطة.',
      );
      return;
    }
    const isPdf = receiptPath.toLowerCase().split('?')[0].endsWith('.pdf');
    setReceiptPreview({
      bookingId: b.id,
      bookingCode: b.booking_code,
      customerName: b.customer_name,
      bankCode: b.selected_bank_code,
      commissionAmount: Number(b.commission_amount || 0),
      status: b.status,
      url: signedUrl,
      isPdf,
    });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--karya-primary)]" />
      </div>
    );
  }

  if (!authorized) {
    return null;
  }

  const verifiedStatuses = [
    'payment_verified',
    'confirmed',
    'ready_for_pickup',
    'car_delivered',
    'rental_in_progress',
    'returned',
    'completed',
  ];

  const totalCommission = bookings
    .filter((b) => verifiedStatuses.includes(b.status))
    .reduce((sum, b) => sum + Number(b.commission_amount || 0), 0);

  const totalAgencyPayoutsVolume = bookings
    .filter((b) => verifiedStatuses.includes(b.status))
    .reduce((sum, b) => sum + Number(b.agency_payout_amount || 0), 0);

  const pendingReceiptsCount = bookings.filter((b) => b.status === 'payment_uploaded').length;
  const unavailableBookingsCount = bookings.filter((b) => b.agency_ack_status === 'unavailable').length;
  const disputeBookingsCount = bookings.filter((b) => Boolean(b.dispute_flag)).length;
  const pendingPayoutsCount = payouts.filter((p) => p.status === 'pending').length;
  const pendingAgenciesCount = agencies.filter((a) => a.verification_status === 'pending').length;
  const verifiedAgenciesCount = agencies.filter((a) => a.verification_status === 'verified').length;
  const openComplaintsCount = complaints.filter(
    (c) => c.status === 'open' || c.status === 'under_review',
  ).length;
  const urgentActionsTotal =
    pendingReceiptsCount +
    unavailableBookingsCount +
    pendingPayoutsCount +
    pendingAgenciesCount +
    openComplaintsCount;

  const availableCarCountByAgency = availableCars.reduce<Record<string, number>>((acc, car) => {
    acc[car.agency_id] = (acc[car.agency_id] || 0) + 1;
    return acc;
  }, {});

  const getBookingStatusMeta = (status: AgencyBookingRecord['status']) => {
    const label = getBookingStatusLabelAr(status);
    switch (status) {
      case 'payment_uploaded':
        return { label, cls: 'text-amber-700' };
      case 'payment_verified':
      case 'confirmed':
      case 'ready_for_pickup':
      case 'returned':
      case 'completed':
        return { label, cls: 'text-emerald-700' };
      case 'car_delivered':
      case 'rental_in_progress':
        return { label, cls: 'text-[var(--karya-primary)]' };
      case 'refund_requested':
      case 'refunded':
      case 'cancelled':
      case 'rejected':
      case 'disputed':
        return { label, cls: 'text-red-700' };
      default:
        return { label, cls: 'text-[var(--karya-text-muted)]' };
    }
  };

  const handleLogout = async () => {
    await logoutAdminAccess();
    if (onLogout) {
      onLogout();
    } else {
      onUnauthorized();
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[var(--karya-text-muted)] mb-0.5">الإدارة / مراجعة العمليات</div>
          <h1 className="text-2xl font-extrabold text-[var(--karya-primary)]">لوحة إدارة الوساطة</h1>
          <p className="text-xs sm:text-sm text-[var(--karya-text-muted)] mt-0.5">
            تأكيد وصولات الحجز (10%)، متابعة طلبات الاسترجاع، توثيق الوكالات، وإدارة الكتالوج المركزي.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {lastRefreshedAt && (
            <span className="text-[11px] text-[var(--karya-text-muted)] font-mono-tabular hidden sm:inline">
              آخر تحديث:{' '}
              {lastRefreshedAt.toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadAdminData(true)}
            className="min-h-[42px] rounded-xl border border-[var(--karya-border)] bg-[var(--karya-surface)] hover:bg-[var(--karya-surface-muted)] text-[var(--karya-primary)] px-3.5 py-2 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>تحديث البيانات</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[42px] rounded-xl border border-[var(--karya-border)] bg-[var(--karya-surface)] hover:bg-red-50 hover:border-red-200 text-[var(--karya-text-muted)] hover:text-red-700 px-3.5 py-2 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <LogOut className="w-4 h-4" />
            <span>قفل الإدارة</span>
          </button>
        </div>
      </div>

      {/* 3-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs p-5">
          <div className="text-xs font-semibold text-[var(--karya-text-muted)]">عائدات المنصة المؤكدة (10%)</div>
          <div className="font-mono-tabular font-extrabold text-2xl text-[var(--karya-action)] mt-1">
            {formatDH(totalCommission)}
          </div>
          <div className="text-[11px] text-[var(--karya-text-muted)] mt-1 font-mono-tabular">
            مستحقات الوكالات عند التسليم (90%): {formatDH(totalAgencyPayoutsVolume)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (pendingReceiptsCount > 0) {
              setTab('receipts');
              setBookingFilter('pending');
            } else if (unavailableBookingsCount > 0) {
              setTab('receipts');
              setBookingFilter('unavailable');
            } else if (pendingPayoutsCount > 0) {
              setTab('payouts');
              setPayoutFilter('pending');
            } else if (pendingAgenciesCount > 0) {
              setTab('agencies');
              setAgencyFilter('pending');
            }
          }}
          className="text-right bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] hover:border-[var(--karya-action)]/45 shadow-xs p-5 transition-colors"
        >
          <div className="text-xs font-semibold text-[var(--karya-text-muted)]">مهام تحتاج تدخلك الآن</div>
          <div className="font-mono-tabular font-extrabold text-2xl text-[var(--karya-primary)] mt-1">
            {urgentActionsTotal}
          </div>
          <div className="text-[11px] text-[var(--karya-action)] font-semibold mt-1">
            وصولات ({pendingReceiptsCount}) · وكالات جديدة ({pendingAgenciesCount}) · استرجاع ({pendingPayoutsCount})
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('catalog')}
          className="text-right bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] hover:border-[var(--karya-action)]/45 shadow-xs p-5 transition-colors"
        >
          <div className="text-xs font-semibold text-[var(--karya-text-muted)]">الكتالوج والوكالات الموثقة</div>
          <div className="font-mono-tabular font-extrabold text-2xl text-[var(--karya-primary)] mt-1">
            {catalog.length} / {MAX_CATALOG_CARS}
          </div>
          <div className="text-[11px] text-[var(--karya-text-muted)] mt-1">
            وكالات موثقة: <strong className="font-mono-tabular text-[var(--karya-primary)]">{verifiedAgenciesCount}</strong> من أصل <span className="font-mono-tabular">{agencies.length}</span>
          </div>
        </button>
      </div>

      {/* Urgent Action Queue Bar */}
      {urgentActionsTotal > 0 && (
        <div className="rounded-xl border border-[var(--karya-action)]/30 bg-[var(--karya-action-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--karya-primary)]">
            <AlertTriangle className="w-4 h-4 text-[var(--karya-accent)] shrink-0" />
            <span>صندوق المهام العاجلة:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pendingReceiptsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTab('receipts');
                  setBookingFilter('pending');
                }}
                className="rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-3 py-1.5 text-xs font-bold transition-colors"
              >
                وصولات للمراجعة ({pendingReceiptsCount})
              </button>
            )}
            {unavailableBookingsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTab('receipts');
                  setBookingFilter('unavailable');
                }}
                className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-xs font-bold transition-colors"
              >
                تحتاج تحويل بديل ({unavailableBookingsCount})
              </button>
            )}
            {pendingPayoutsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTab('payouts');
                  setPayoutFilter('pending');
                }}
                className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold transition-colors"
              >
                استرجاعات معلقة ({pendingPayoutsCount})
              </button>
            )}
            {pendingAgenciesCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTab('agencies');
                  setAgencyFilter('pending');
                }}
                className="rounded-lg bg-[var(--karya-primary)] hover:bg-[var(--karya-primary-hover)] text-white px-3 py-1.5 text-xs font-bold transition-colors"
              >
                وكالات بانتظار التوثيق ({pendingAgenciesCount})
              </button>
            )}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--karya-surface)] border border-[var(--karya-border)] rounded-xl self-start w-fit shadow-xs">
        <button
          type="button"
          onClick={() => setTab('receipts')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'receipts'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>الوصولات ({pendingReceiptsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('payouts')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'payouts'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>الاسترجاع ({pendingPayoutsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('agencies')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'agencies'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>الوكالات ({agencies.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('complaints')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'complaints'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>التبليغات ({openComplaintsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'catalog'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <CarFront className="w-3.5 h-3.5" />
          <span>الكتالوج ({catalog.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'settings'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>السياسات والإعدادات</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            tab === 'audit'
              ? 'bg-[var(--karya-primary)] text-white'
              : 'text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>سجل العمليات</span>
        </button>
      </div>

      {tab === 'receipts' && (
        <div className="space-y-4">
          {reassignFeedback && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800 flex items-center justify-between gap-3">
              <span>{reassignFeedback}</span>
              <button
                type="button"
                onClick={() => setReassignFeedback(null)}
                className="text-xs font-bold text-emerald-700 shrink-0"
              >
                إغلاق
              </button>
            </div>
          )}

          {bookings.length > 0 && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'all', label: `الكل (${bookings.length})` },
                    { key: 'pending', label: `وصولات للمراجعة (${pendingReceiptsCount})` },
                    {
                      key: 'unavailable',
                      label: `تحتاج تحويل (${unavailableBookingsCount})`,
                    },
                    {
                      key: 'disputes',
                      label: `نزاعات (${disputeBookingsCount})`,
                    },
                    {
                      key: 'verified',
                      label: `مؤكدة (${bookings.filter((b) => b.status === 'payment_verified').length})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setBookingFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      bookingFilter === f.key
                        ? 'bg-[var(--karya-primary)] text-white'
                        : 'bg-[var(--karya-surface)] border border-[var(--karya-border)] text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[var(--karya-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="بحث برمز الحجز، العميل، أو الوكالة..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] pr-9 pl-3 py-1.5 text-xs sm:text-sm text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden">
            {bookings.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--karya-text-muted)]">
                لا توجد طلبات بانتظار المراجعة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-[var(--karya-border)]">
                {bookings
                  .filter((b) => {
                    if (bookingFilter === 'pending' && b.status !== 'payment_uploaded') return false;
                    if (bookingFilter === 'unavailable' && b.agency_ack_status !== 'unavailable') return false;
                    if (bookingFilter === 'disputes' && !b.dispute_flag) return false;
                    if (bookingFilter === 'verified' && b.status !== 'payment_verified') return false;
                    const q = bookingSearch.trim().toLowerCase();
                    if (q) {
                      const hay = `${b.booking_code} ${b.customer_name} ${b.customer_phone} ${b.agency_name || ''} ${b.car_brand || ''} ${b.car_model || ''}`.toLowerCase();
                      if (!hay.includes(q)) return false;
                    }
                    return true;
                  })
                  .map((b) => {
                  const statusMeta = getBookingStatusMeta(b.status);
                  const waUrl = buildAgencyWhatsAppUrl(b);
                  const candidateCars = availableCars
                    .filter((c) => c.agency_id !== b.agency_id)
                    .sort((a, c2) => {
                      const sameCityA =
                        b.car_city && a.city.toLowerCase() === b.car_city.toLowerCase() ? 0 : 1;
                      const sameCityB =
                        b.car_city && c2.city.toLowerCase() === b.car_city.toLowerCase() ? 0 : 1;
                      if (sameCityA !== sameCityB) return sameCityA - sameCityB;
                      return a.daily_price - c2.daily_price;
                    });
                  const canReassign =
                    b.status === 'payment_uploaded' ||
                    b.status === 'payment_verified' ||
                    b.status === 'refund_requested';

                  return (
                    <div
                      key={b.id}
                      className={`p-4 space-y-3 transition-colors ${
                        b.agency_ack_status === 'unavailable'
                          ? 'bg-red-50/40'
                          : 'hover:bg-[var(--karya-surface-muted)]'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular font-extrabold text-[var(--karya-primary)]">
                              {b.booking_code}
                            </span>
                            <span className="text-[var(--karya-border)]">·</span>
                            <span className="font-bold text-[var(--karya-text)]">
                              {b.car_brand} {b.car_model}
                            </span>
                            <span className="text-[var(--karya-border)]">·</span>
                            <span className="text-xs text-[var(--karya-text-muted)] font-medium">
                              {b.agency_name}
                              {b.agency_phone ? ` (${b.agency_phone})` : ''}
                            </span>
                            {b.reassigned_at && (
                              <span className="rounded-md bg-[var(--karya-action-soft)] text-[var(--karya-action)] px-2 py-0.5 text-[11px] font-bold">
                                تم تحويله لوكالة بديلة
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-[var(--karya-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span>
                              العميل: <strong className="text-[var(--karya-primary)]">{b.customer_name}</strong>{' '}
                              (<span dir="ltr" className="font-mono">{b.customer_phone}</span>)
                            </span>
                            <span>·</span>
                            <span>
                              البنك: <span className="font-bold text-[var(--karya-text)]">{b.selected_bank_code || 'غير محدد'}</span>
                            </span>
                            <span>·</span>
                            <span>
                              لتأكيد الحجز (10%):{' '}
                              <span className="font-mono-tabular font-bold text-[var(--karya-action)]">
                                {formatDH(Number(b.commission_amount))}
                              </span>
                            </span>
                            <span>·</span>
                            <span>
                              مستحقات الوكالة (90%):{' '}
                              <span className="font-mono-tabular font-bold text-[var(--karya-primary)]">
                                {formatDH(Number(b.agency_payout_amount))}
                              </span>
                            </span>
                            <span>·</span>
                            <span>
                              الضمانة المالية:{' '}
                              <span className="font-mono-tabular font-bold text-[var(--karya-primary)]">
                                {getDepositTierInfo(Number(b.deposit_amount ?? 0)).shortLabelAr}
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`font-semibold px-2 py-0.5 rounded-md ${
                                b.agency_ack_status === 'available'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : b.agency_ack_status === 'unavailable'
                                    ? 'bg-red-100 text-red-800 border border-red-200 font-bold'
                                    : 'bg-[var(--karya-bg)] text-[var(--karya-text-muted)] border border-[var(--karya-border)]'
                              }`}
                            >
                              {b.agency_ack_status === 'available'
                                ? 'الوكالة أكدت: السيارة متاحة'
                                : b.agency_ack_status === 'unavailable'
                                  ? 'الوكالة اعتذرت: غير متاحة (يُرجى التحويل!)'
                                  : 'بانتظار رد الوكالة على التوفر'}
                            </span>

                            {b.dispute_flag && (
                              <span className="bg-red-100 text-red-800 border border-red-200 px-2 py-0.5 rounded-md font-bold">
                                تبليغ الوكالة:{' '}
                                {b.dispute_flag === 'invalid_license'
                                  ? `رخصة < ${minLicenseLabel}`
                                  : 'تغيب العميل'}
                              </span>
                            )}

                            {b.refund_allowed_by_admin && (
                              <span className="bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-md font-bold">
                                الاسترجاع مفتوح للعميل
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className={`text-xs font-bold ${statusMeta.cls}`}>
                            {statusMeta.label}
                          </span>

                          {b.receipt_url && !b.receipt_url.startsWith('local://') && (
                            <button
                              type="button"
                              onClick={() => openReceiptPreview(b)}
                              className="min-h-[38px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] hover:bg-[var(--karya-surface-muted)] text-[var(--karya-primary)] px-3 py-2 text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                            >
                              <FileText className="w-3.5 h-3.5 text-[var(--karya-action)]" />
                              <span>عرض الوصل</span>
                            </button>
                          )}

                          {b.status === 'payment_uploaded' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyPayment(b.id)}
                              className="min-h-[38px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-3.5 py-2 text-xs font-bold transition-colors"
                            >
                              تأكيد الاستلام
                            </button>
                          )}

                          {waUrl && (b.status === 'payment_verified' || b.status === 'payment_uploaded') && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] rounded-lg bg-[var(--karya-primary)] hover:bg-[var(--karya-primary-hover)] text-white px-3 py-2 text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[var(--karya-accent)]" />
                              <span>إشعار الوكالة واتساب</span>
                            </a>
                          )}

                          {canReassign && (
                            <button
                              type="button"
                              onClick={() => {
                                if (reassignBookingId === b.id) {
                                  setReassignBookingId(null);
                                  setReassignTargetCarId('');
                                } else {
                                  setReassignBookingId(b.id);
                                  setReassignTargetCarId(candidateCars[0]?.car_id || '');
                                }
                              }}
                              className={`min-h-[38px] rounded-lg px-3 py-2 text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                                b.agency_ack_status === 'unavailable'
                                  ? 'bg-red-600 hover:bg-red-700 border-red-600 text-white'
                                  : 'bg-[var(--karya-surface)] hover:bg-[var(--karya-surface-muted)] border-[var(--karya-border)] text-[var(--karya-text)]'
                              }`}
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              <span>تحويل لوكالة أخرى</span>
                            </button>
                          )}

                          {(b.status === 'payment_uploaded' || b.status === 'payment_verified') &&
                            !b.refund_allowed_by_admin && (
                              <button
                                type="button"
                                onClick={() => handleAllowRefund(b.id)}
                                className="min-h-[38px] rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 px-3 py-2 text-xs font-bold transition-colors"
                              >
                                فتح الاسترجاع للعميل
                              </button>
                            )}
                        </div>
                      </div>

                      {reassignBookingId === b.id && (
                        <form
                          onSubmit={(e) => handleReassignBooking(e, b.id)}
                          className="rounded-xl border border-[var(--karya-border)] bg-[var(--karya-action-soft)] p-3.5 space-y-2.5"
                        >
                          <div className="text-xs font-bold text-[var(--karya-primary)]">
                            تحويل الطلب {b.booking_code} إلى وكالة بديلة موثقة ({getCityLabelAr(b.car_city || '')})
                          </div>
                          {candidateCars.length === 0 ? (
                            <div className="text-xs text-red-700">
                              لا توجد حالياً سيارات متاحة لدى وكالات أخرى موثقة لإتمام التحويل.
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row gap-2">
                              <select
                                required
                                value={reassignTargetCarId}
                                onChange={(e) => setReassignTargetCarId(e.target.value)}
                                className="flex-1 min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] px-3 py-2 text-xs font-semibold text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                              >
                                {candidateCars.some(
                                  (c) =>
                                    b.car_city &&
                                    c.city.toLowerCase() === b.car_city.toLowerCase(),
                                ) && (
                                  <optgroup label={`في نفس المدينة (${getCityLabelAr(b.car_city || '')})`}>
                                    {candidateCars
                                      .filter(
                                        (c) =>
                                          b.car_city &&
                                          c.city.toLowerCase() === b.car_city.toLowerCase(),
                                      )
                                      .map((c) => (
                                        <option key={c.car_id} value={c.car_id}>
                                          {c.agency_name} — {c.brand} {c.model} ({c.daily_price} DH/يوم) · {c.agency_phone}
                                        </option>
                                      ))}
                                  </optgroup>
                                )}
                                {candidateCars.some(
                                  (c) =>
                                    !b.car_city ||
                                    c.city.toLowerCase() !== b.car_city.toLowerCase(),
                                ) && (
                                  <optgroup label="مدن أخرى">
                                    {candidateCars
                                      .filter(
                                        (c) =>
                                          !b.car_city ||
                                          c.city.toLowerCase() !== b.car_city.toLowerCase(),
                                      )
                                      .map((c) => (
                                        <option key={c.car_id} value={c.car_id}>
                                          {c.agency_name} ({getCityLabelAr(c.city)}) — {c.brand} {c.model} ({c.daily_price} DH/يوم) · {c.agency_phone}
                                        </option>
                                      ))}
                                  </optgroup>
                                )}
                              </select>
                              <button
                                type="submit"
                                disabled={reassigning}
                                className="min-h-[40px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] disabled:opacity-60 text-white px-4 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                              >
                                {reassigning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                <span>تأكيد التحويل الآن</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReassignBookingId(null);
                                  setReassignTargetCarId('');
                                }}
                                className="min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] px-3 py-2 text-xs font-semibold text-[var(--karya-text-muted)]"
                              >
                                إلغاء
                              </button>
                            </div>
                          )}
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="space-y-4">
          {payouts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all', label: `الكل (${payouts.length})` },
                  { key: 'pending', label: `بانتظار التحويل (${pendingPayoutsCount})` },
                  { key: 'sent', label: `تم التحويل (${payouts.length - pendingPayoutsCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setPayoutFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    payoutFilter === f.key
                      ? 'bg-[var(--karya-primary)] text-white'
                      : 'bg-[var(--karya-surface)] border border-[var(--karya-border)] text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden">
            {payouts.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--karya-text-muted)]">
                لا توجد طلبات استرجاع مسجلة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-[var(--karya-border)]">
                {payouts
                  .filter((p) => {
                    if (payoutFilter === 'pending') return p.status === 'pending';
                    if (payoutFilter === 'sent') return p.status !== 'pending';
                    return true;
                  })
                  .map((p) => (
                    <div
                      key={p.id}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--karya-surface-muted)] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[var(--karya-primary)]">استرجاع مبلغ تأكيد الحجز للعميل</span>
                          <span className="text-[var(--karya-text-muted)]">·</span>
                          <span className="text-sm text-[var(--karya-text)]">{p.recipient_name}</span>
                        </div>
                        <div className="text-xs text-[var(--karya-text-muted)] flex flex-wrap items-center gap-2">
                          <span>{p.recipient_bank}</span>
                          <span dir="ltr" className="font-mono text-[var(--karya-text)]">
                            {p.recipient_rib}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(p.id, p.recipient_rib)}
                            className="inline-flex items-center gap-1 text-[var(--karya-action)] font-semibold hover:underline"
                          >
                            {copiedId === p.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === p.id ? 'نُسخ' : 'نسخ الحساب / الهاتف'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular font-extrabold text-base text-[var(--karya-primary)]">
                          {formatDH(Number(p.amount))}
                        </span>
                        {p.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => handleMarkPayoutSent(p.id)}
                            className="min-h-[38px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-3.5 py-2 text-xs font-bold transition-colors"
                          >
                            تأكيد إرسال الاسترجاع
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>تم التحويل</span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'agencies' && (
        <div className="space-y-4">
          {resetFeedback && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800 flex items-center justify-between gap-3">
              <span>{resetFeedback}</span>
              <button
                type="button"
                onClick={() => setResetFeedback(null)}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-900 shrink-0"
              >
                إغلاق
              </button>
            </div>
          )}

          {agencies.length > 0 && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'all', label: `الكل (${agencies.length})` },
                    { key: 'pending', label: `بانتظار التوثيق (${pendingAgenciesCount})` },
                    { key: 'verified', label: `موثقة (${verifiedAgenciesCount})` },
                    {
                      key: 'suspended',
                      label: `موقوفة (${agencies.filter((a) => a.verification_status === 'suspended').length})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setAgencyFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      agencyFilter === f.key
                        ? 'bg-[var(--karya-primary)] text-white'
                        : 'bg-[var(--karya-surface)] border border-[var(--karya-border)] text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[var(--karya-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="بحث باسم الوكالة، المدينة، أو الهاتف..."
                  value={agencySearch}
                  onChange={(e) => setAgencySearch(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] pr-9 pl-3 py-1.5 text-xs sm:text-sm text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden">
            {agencies.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--karya-text-muted)]">
                لا توجد وكالات مسجلة للمراجعة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-[var(--karya-border)]">
                {[...agencies]
                  .sort((a, b) => {
                    const order = (s: AgencyProfile['verification_status']) =>
                      s === 'pending' ? 0 : s === 'verified' ? 1 : 2;
                    return order(a.verification_status) - order(b.verification_status);
                  })
                  .filter((ag) => {
                    if (agencyFilter !== 'all' && ag.verification_status !== agencyFilter) return false;
                    const q = agencySearch.trim().toLowerCase();
                    if (q) {
                      const hay = `${ag.name} ${ag.phone} ${ag.city} ${getCityLabelAr(ag.city)}`.toLowerCase();
                      if (!hay.includes(q)) return false;
                    }
                    return true;
                  })
                  .map((ag) => (
                  <div
                    key={ag.id}
                    className="p-4 space-y-3 hover:bg-[var(--karya-surface-muted)] transition-colors"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-[var(--karya-primary)]">
                            {ag.name} · {getCityLabelAr(ag.city)}
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              ag.verification_status === 'verified'
                                ? 'text-emerald-700'
                                : ag.verification_status === 'suspended'
                                  ? 'text-red-600'
                                  : 'text-amber-700'
                            }`}
                          >
                            {ag.verification_status === 'verified'
                              ? 'موثقة'
                              : ag.verification_status === 'suspended'
                                ? 'موقوفة'
                                : 'قيد المراجعة'}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--karya-text-muted)] bg-[var(--karya-bg)] border border-[var(--karya-border)] px-2 py-0.5 rounded">
                            سيارات متاحة: <span className="font-mono-tabular font-bold text-[var(--karya-primary)]">{availableCarCountByAgency[ag.id] || 0}</span>
                          </span>
                          {ag.is_trusted_badge && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                              <Award className="w-3 h-3" />
                              <span>وكالة موثوقة</span>
                            </span>
                          )}
                          <span className="text-[11px] font-mono-tabular font-bold text-[var(--karya-primary)] bg-[var(--karya-bg)] border border-[var(--karya-border)] px-2 py-0.5 rounded">
                            الثقة: {ag.trust_score ?? 80}/100
                          </span>
                        </div>
                        <div className="text-xs text-[var(--karya-text-muted)] flex flex-wrap items-center gap-2">
                          <span>
                            الهاتف: <span dir="ltr" className="font-mono text-[var(--karya-text)]">{ag.phone}</span>
                          </span>
                          <span>·</span>
                          <span className={ag.terms_accepted_at ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                            {ag.terms_accepted_at
                              ? 'موافق على شروط المنصة والضمانة المرنة + عمولة 10%'
                              : 'إقرار قديم'}
                          </span>
                          <span>·</span>
                          <span>حجوزات مكتملة: <strong className="font-mono-tabular text-[var(--karya-primary)]">{ag.completed_bookings_count ?? 0}</strong></span>
                          {(ag.warning_count ?? 0) > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-amber-700 font-bold">تنبيهات: {ag.warning_count}</span>
                            </>
                          )}
                          {ag.restriction_level && ag.restriction_level !== 'none' && (
                            <>
                              <span>·</span>
                              <span className="text-red-700 font-bold">
                                التقييد: {ag.restriction_level === 'restricted' ? 'مقيد في البحث' : ag.restriction_level === 'suspended' ? 'موقوف' : 'إنذار'}
                              </span>
                            </>
                          )}
                          {(ag.strike_count ?? 0) > 0 && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-red-700 font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                <span>عدم توفر / تحويل: {ag.strike_count}</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyActionId === ag.id}
                          onClick={() =>
                            handleManageAgencyPerks(ag.id, {
                              is_trusted_badge: !ag.is_trusted_badge,
                              boost_priority: !ag.is_trusted_badge ? 10 : 0,
                            })
                          }
                          className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
                            ag.is_trusted_badge
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-[var(--karya-border)] bg-[var(--karya-surface)] text-[var(--karya-primary)] hover:bg-[var(--karya-bg)]'
                          }`}
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>{ag.is_trusted_badge ? 'إلغاء شارة الثقة' : 'منح شارة موثوقة + أولوية'}</span>
                        </button>
                        {(ag.restriction_level === 'restricted' || (ag.warning_count ?? 0) > 0) && (
                          <button
                            type="button"
                            disabled={busyActionId === ag.id}
                            onClick={() =>
                              handleManageAgencyPerks(ag.id, {
                                restriction_level: 'none',
                                reset_warnings: true,
                              })
                            }
                            className="min-h-[38px] rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 px-3 py-1.5 text-xs font-bold"
                          >
                            رفع التقييد
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (resetAgencyId === ag.id) {
                              setResetAgencyId(null);
                              setResetPinValue('');
                              setResetError(null);
                            } else {
                              setResetAgencyId(ag.id);
                              setResetPinValue('');
                              setResetError(null);
                            }
                          }}
                          className="min-h-[38px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] hover:bg-[var(--karya-bg)] text-[var(--karya-text)] px-3 py-1.5 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[var(--karya-action)]" />
                          <span>إعادة تعيين الرمز</span>
                        </button>
                        {ag.verification_status !== 'verified' ? (
                          <button
                            type="button"
                            onClick={() => handleVerifyAgency(ag.id, 'verified')}
                            className="min-h-[38px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-4 py-2 text-xs font-bold transition-colors"
                          >
                            توثيق الوكالة
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleVerifyAgency(ag.id, 'suspended')}
                            className="min-h-[38px] rounded-lg border border-[var(--karya-border)] hover:bg-[var(--karya-bg)] text-[var(--karya-text-muted)] px-3 py-1.5 text-xs font-semibold transition-colors"
                          >
                            إيقاف مؤقت
                          </button>
                        )}
                      </div>
                    </div>

                    {resetAgencyId === ag.id && (
                      <form
                        onSubmit={(e) => handleResetAgencyPin(e, ag)}
                        className="rounded-xl border border-[var(--karya-border)] bg-[var(--karya-action-soft)] p-3 space-y-2.5"
                      >
                        <div className="text-xs font-semibold text-[var(--karya-primary)]">
                          إدخال رمز سري مؤقت جديد للوكالة ({ag.phone})
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            required
                            minLength={4}
                            dir="ltr"
                            placeholder="مثال: 4820"
                            value={resetPinValue}
                            onChange={(e) => setResetPinValue(e.target.value)}
                            className="flex-1 min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] px-3 py-2 text-sm font-mono text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={resettingPin}
                            className="min-h-[40px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] disabled:opacity-60 text-white px-4 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            {resettingPin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>حفظ الرمز المؤقت</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetAgencyId(null);
                              setResetPinValue('');
                              setResetError(null);
                            }}
                            className="min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] px-3 py-2 text-xs font-semibold text-[var(--karya-text-muted)]"
                          >
                            إلغاء
                          </button>
                        </div>
                        {resetError && (
                          <div className="text-xs text-red-700">{resetError}</div>
                        )}
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'complaints' && (
        <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden">
          {complaints.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--karya-text-muted)]">
              لا توجد شكاوى أو تبليغات مسجلة حالياً.
            </div>
          ) : (
            <div className="divide-y divide-[var(--karya-border)]">
              {complaints.map((c) => {
                const isResolved = c.status === 'resolved' || c.status === 'dismissed';
                const linkedBooking = bookings.find((b) => b.id === c.booking_id);
                return (
                  <div key={c.id} className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm text-[var(--karya-primary)]">
                            {c.complaint_type === 'off_platform_solicitation'
                              ? 'طلب حجز خارج المنصة'
                              : c.complaint_type === 'deposit_mismatch'
                                ? 'اختلاف مبلغ الضمانة المالية'
                                : c.complaint_type === 'hidden_fees'
                                  ? 'رسوم أو شروط مخفية'
                                  : c.complaint_type === 'car_condition'
                                    ? 'حالة السيارة غير مطابقة'
                                    : 'شكوى خدمة'}
                          </span>
                          {linkedBooking && (
                            <span className="font-mono-tabular text-xs font-bold bg-[var(--karya-bg)] border border-[var(--karya-border)] px-2 py-0.5 rounded">
                              {linkedBooking.booking_code}
                            </span>
                          )}
                          {c.agency_name && (
                            <span className="text-xs font-bold text-[var(--karya-text-muted)]">
                              · {c.agency_name}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--karya-text)] leading-relaxed">{c.description}</p>
                        <div className="text-[11px] text-[var(--karya-text-muted)]">
                          الحالة:{' '}
                          <strong className="text-[var(--karya-primary)]">
                            {c.status === 'open'
                              ? 'مفتوح'
                              : c.status === 'resolved'
                                ? 'تمت المعالجة'
                                : c.status === 'dismissed'
                                  ? 'مغلق بدون مخالفة'
                                  : 'قيد المراجعة'}
                          </strong>
                          {(c.admin_note || c.enforcement_action) &&
                            ` · الإجراء: ${c.admin_note || c.enforcement_action}`}
                        </div>
                      </div>
                    </div>

                    {!isResolved && (
                      <div className="space-y-2.5 pt-2 border-t border-[var(--karya-border)]">
                        <input
                          type="text"
                          placeholder="ملاحظة الإدارة على القرار (اختياري)..."
                          value={complaintNotes[c.id] || ''}
                          onChange={(e) =>
                            setComplaintNotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          className="w-full min-h-[38px] rounded-lg border border-[var(--karya-border)] px-3 py-1.5 text-xs focus:border-[var(--karya-action)] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyActionId === c.id}
                            onClick={() => handleResolveComplaint(c.id, 'warning')}
                            className="min-h-[36px] rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 px-3 py-1.5 text-xs font-bold"
                          >
                            إصدار تنبيه للوكالة
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === c.id}
                            onClick={() => handleResolveComplaint(c.id, 'restriction')}
                            className="min-h-[36px] rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-900 px-3 py-1.5 text-xs font-bold"
                          >
                            تقييد مؤقت في البحث
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === c.id}
                            onClick={() => handleResolveComplaint(c.id, 'suspension')}
                            className="min-h-[36px] rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-xs font-bold"
                          >
                            تعليق حساب الوكالة
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === c.id}
                            onClick={() => handleResolveComplaint(c.id, 'dismissed')}
                            className="min-h-[36px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-bg)] text-[var(--karya-text-muted)] px-3 py-1.5 text-xs font-semibold"
                          >
                            إغلاق بدون إجراء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'catalog' && (
        <AdminCatalogManager catalog={catalog} onRefresh={loadAdminData} />
      )}

      {tab === 'settings' && (
        <form
          onSubmit={handleSavePlatformSettings}
          className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs p-5 sm:p-6 space-y-5 max-w-3xl"
        >
          <div>
            <h2 className="text-lg font-extrabold text-[var(--karya-primary)]">
              إعدادات السياسة والضمانة المالية والأسعار
            </h2>
            <p className="text-xs text-[var(--karya-text-muted)] mt-0.5">
              تتحكم هذه القواعد في خيارات الضمانة المالية، شرط أقدمية رخصة السياقة، وتنبيهات الأسعار عبر المنصة.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
                الحد الأقصى للضمانة المالية (درهم)
              </label>
              <input
                type="number"
                min={0}
                max={3000}
                step={500}
                value={settingsDraft.max_deposit_amount}
                onChange={(e) => {
                  const max = Math.min(3000, Math.max(0, Number(e.target.value)));
                  setSettingsDraft((prev) => ({
                    ...prev,
                    max_deposit_amount: max,
                    deposit_options: prev.deposit_options.filter((v) => v <= max),
                  }));
                }}
                className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono-tabular focus:border-[var(--karya-action)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
                الحد الأدنى لأقدمية رخصة السياقة (بالسنوات)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={settingsDraft.min_license_years}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    min_license_years: Math.max(1, Number(e.target.value)),
                  }))
                }
                className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono-tabular focus:border-[var(--karya-action)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
                نسبة تنبيه ارتفاع السعر عن متوسط السوق (%)
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={settingsDraft.price_alert_threshold_pct}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    price_alert_threshold_pct: Math.max(5, Number(e.target.value)),
                  }))
                }
                className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono-tabular focus:border-[var(--karya-action)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
                الحد الأدنى لحجم العينة لمقارنة السوق
              </label>
              <input
                type="number"
                min={2}
                max={20}
                value={settingsDraft.price_alert_min_sample}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    price_alert_min_sample: Math.max(2, Number(e.target.value)),
                  }))
                }
                className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono-tabular focus:border-[var(--karya-action)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
                نسبة تسبيق تأكيد الحجز الافتراضية (مثال: 0.10 = 10%)
              </label>
              <input
                type="number"
                step={0.01}
                min={0.05}
                max={0.5}
                value={settingsDraft.default_commission_rate}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    default_commission_rate: Math.min(0.5, Math.max(0.05, Number(e.target.value))),
                  }))
                }
                className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono-tabular focus:border-[var(--karya-action)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
                فلاتر الأسعار اليومية السريعة للعملاء (مفصولة بفاصلة)
              </label>
              <input
                type="text"
                dir="ltr"
                value={settingsDraft.quick_price_filters.join(', ')}
                onChange={(e) => {
                  const nums = e.target.value
                    .split(',')
                    .map((s) => Number(s.trim()))
                    .filter((n) => !Number.isNaN(n) && n > 0);
                  if (nums.length > 0) {
                    setSettingsDraft((prev) => ({ ...prev, quick_price_filters: nums }));
                  }
                }}
                className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono focus:border-[var(--karya-action)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-[var(--karya-primary)]">
              خيارات الضمانة المالية المفعّلة للوكالات
            </span>
            <div className="flex flex-wrap gap-2">
              {[0, 1000, 2000, 3000].map((val) => {
                const enabled = settingsDraft.deposit_options.includes(val);
                const overMax = val > settingsDraft.max_deposit_amount;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={overMax}
                    onClick={() => {
                      setSettingsDraft((prev) => {
                        const exists = prev.deposit_options.includes(val);
                        const next = exists
                          ? prev.deposit_options.filter((x) => x !== val)
                          : [...prev.deposit_options, val].sort((a, b) => a - b);
                        return { ...prev, deposit_options: next.length ? next : [val] };
                      });
                    }}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                      overMax
                        ? 'opacity-40 cursor-not-allowed border-[var(--karya-border)] bg-[var(--karya-bg)]'
                        : enabled
                          ? 'border-[var(--karya-action)] bg-[var(--karya-action-soft)] text-[var(--karya-primary)]'
                          : 'border-[var(--karya-border)] bg-white text-[var(--karya-text-muted)]'
                    }`}
                  >
                    {val === 0 ? 'الكراء بدون ضمانة مالية (0 درهم)' : `${val} درهم`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2 rounded-xl border border-[var(--karya-border)] bg-[var(--karya-bg)] p-3 text-xs font-bold text-[var(--karya-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.allow_zero_deposit}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, allow_zero_deposit: e.target.checked }))
                }
                className="w-4 h-4 accent-[var(--karya-action)]"
              />
              <span>السماح بخيار «الكراء بدون ضمانة مالية»</span>
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-[var(--karya-border)] bg-[var(--karya-bg)] p-3 text-xs font-bold text-[var(--karya-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.allow_check_guarantee}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, allow_check_guarantee: e.target.checked }))
                }
                className="w-4 h-4 accent-[var(--karya-action)]"
              />
              <span>تفعيل شيك الضمان (غير معتمد حالياً)</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--karya-primary)] mb-1">
              نص سياسة شيك الضمان المعروض في المنصة
            </label>
            <input
              type="text"
              value={settingsDraft.cheque_policy_note}
              onChange={(e) =>
                setSettingsDraft((prev) => ({ ...prev, cheque_policy_note: e.target.value }))
              }
              className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-xs focus:border-[var(--karya-action)] focus:outline-none"
            />
          </div>

          {settingsFeedback && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-bold">
              {settingsFeedback}
            </div>
          )}

          <div className="flex items-center justify-end pt-2 border-t border-[var(--karya-border)]">
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] rounded-xl bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] disabled:opacity-60 text-white px-5 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2"
            >
              {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>حفظ وتحديث إعدادات السياسة</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'audit' && (
        <div className="space-y-4">
          {/* Sub-tabs + Maintenance action */}
          <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAuditSubTab('audit')}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                  auditSubTab === 'audit'
                    ? 'bg-[var(--karya-primary)] text-white'
                    : 'bg-[var(--karya-bg)] text-[var(--karya-primary)] border border-[var(--karya-border)]'
                }`}
              >
                سجل التدقيق ({auditLogs.length})
              </button>
              <button
                type="button"
                onClick={() => setAuditSubTab('errors')}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                  auditSubTab === 'errors'
                    ? 'bg-[var(--karya-primary)] text-white'
                    : 'bg-[var(--karya-bg)] text-[var(--karya-primary)] border border-[var(--karya-border)]'
                }`}
              >
                أخطاء الواجهة ({errorEvents.length})
              </button>
            </div>

            <button
              type="button"
              disabled={maintenanceBusy}
              onClick={handleRunReliabilityMaintenance}
              className="min-h-[38px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] disabled:opacity-60 text-white px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              {maintenanceBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>تشغيل فحص الصيانة والتناقض الآن</span>
            </button>
          </div>

          {maintenanceFeedback && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-bold">
              {maintenanceFeedback}
            </div>
          )}

          {auditSubTab === 'audit' ? (
            <div className="space-y-3">
              {/* Filter Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void queryAuditLogs(auditFilters, 0);
                }}
                className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-bold text-[var(--karya-text-muted)] mb-1">
                    الدور (actor_role)
                  </label>
                  <select
                    value={auditFilters.actor_role || ''}
                    onChange={(e) =>
                      setAuditFilters((prev) => ({
                        ...prev,
                        actor_role: (e.target.value as ActorRole | '') || '',
                      }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-[var(--karya-border)] bg-white px-2.5 text-xs"
                  >
                    <option value="">الكل</option>
                    <option value="customer">customer</option>
                    <option value="agency">agency</option>
                    <option value="admin">admin</option>
                    <option value="system">system</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[var(--karya-text-muted)] mb-1">
                    الكيان (entity_type)
                  </label>
                  <select
                    value={auditFilters.entity_type || ''}
                    onChange={(e) =>
                      setAuditFilters((prev) => ({ ...prev, entity_type: e.target.value }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-[var(--karya-border)] bg-white px-2.5 text-xs"
                  >
                    <option value="">الكل</option>
                    <option value="booking">booking</option>
                    <option value="agency">agency</option>
                    <option value="agency_car">agency_car</option>
                    <option value="payout">payout</option>
                    <option value="booking_complaint">booking_complaint</option>
                    <option value="agency_review">agency_review</option>
                    <option value="car_catalog">car_catalog</option>
                    <option value="platform_settings">platform_settings</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[var(--karya-text-muted)] mb-1">
                    العملية (action)
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: expired أو login"
                    value={auditFilters.action || ''}
                    onChange={(e) =>
                      setAuditFilters((prev) => ({ ...prev, action: e.target.value }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-[var(--karya-border)] px-2.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[var(--karya-text-muted)] mb-1">
                    من تاريخ
                  </label>
                  <input
                    type="date"
                    value={auditFilters.date_from || ''}
                    onChange={(e) =>
                      setAuditFilters((prev) => ({ ...prev, date_from: e.target.value }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-[var(--karya-border)] px-2.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[var(--karya-text-muted)] mb-1">
                    إلى تاريخ
                  </label>
                  <input
                    type="date"
                    value={auditFilters.date_to || ''}
                    onChange={(e) =>
                      setAuditFilters((prev) => ({ ...prev, date_to: e.target.value }))
                    }
                    className="w-full min-h-[38px] rounded-lg border border-[var(--karya-border)] px-2.5 text-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={auditLoading}
                    className="flex-1 min-h-[38px] rounded-lg bg-[var(--karya-primary)] text-white px-3 text-xs font-extrabold inline-flex items-center justify-center gap-1"
                  >
                    {auditLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>تصفية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const reset: AuditLogQueryFilters = {
                        actor_role: '',
                        action: '',
                        entity_type: '',
                        date_from: '',
                        date_to: '',
                      };
                      setAuditFilters(reset);
                      void queryAuditLogs(reset, 0);
                    }}
                    className="min-h-[38px] rounded-lg border border-[var(--karya-border)] px-2.5 text-xs font-bold text-[var(--karya-text-muted)]"
                  >
                    إعادة
                  </button>
                </div>
              </form>

              <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden">
                {auditLogs.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[var(--karya-text-muted)]">
                    لا توجد عمليات مطابقة لمعايير البحث في سجل التدقيق.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--karya-border)]">
                    {auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[var(--karya-primary)]">
                              {log.action}
                            </span>
                            <span className="rounded bg-[var(--karya-bg)] border border-[var(--karya-border)] px-2 py-0.5 text-[11px] font-bold text-[var(--karya-text-muted)]">
                              {log.actor_role} · {log.entity_type}
                            </span>
                            {log.actor_id && (
                              <span className="text-[11px] font-mono text-[var(--karya-text-muted)]">
                                #{log.actor_id}
                              </span>
                            )}
                          </div>
                          {log.details && Object.keys(log.details).length > 0 && (
                            <div className="text-[11px] text-[var(--karya-text-muted)] font-mono truncate max-w-2xl">
                              {JSON.stringify(log.details)}
                            </div>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--karya-text-muted)] font-mono-tabular shrink-0">
                          {new Date(log.created_at).toLocaleString('ar-MA')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(auditOffset > 0 || auditHasMore) && (
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={auditOffset === 0 || auditLoading}
                    onClick={() => void queryAuditLogs(auditFilters, Math.max(0, auditOffset - 50))}
                    className="min-h-[36px] rounded-lg border border-[var(--karya-border)] bg-white px-3 font-bold disabled:opacity-50"
                  >
                    السابق
                  </button>
                  <span className="font-mono-tabular text-[var(--karya-text-muted)]">
                    عرض {auditOffset + 1} - {auditOffset + auditLogs.length}
                  </span>
                  <button
                    type="button"
                    disabled={!auditHasMore || auditLoading}
                    onClick={() => void queryAuditLogs(auditFilters, auditOffset + 50)}
                    className="min-h-[36px] rounded-lg border border-[var(--karya-border)] bg-white px-3 font-bold disabled:opacity-50"
                  >
                    التالي
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden">
              {errorEvents.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--karya-text-muted)]">
                  لا توجد أخطاء RPC مسجلة من الواجهة.
                </div>
              ) : (
                <div className="divide-y divide-[var(--karya-border)]">
                  {errorEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-rose-700">{ev.source}</span>
                          <span className="text-[var(--karya-primary)] font-bold">
                            {ev.message}
                          </span>
                        </div>
                        {ev.context && Object.keys(ev.context).length > 0 && (
                          <div className="text-[11px] text-[var(--karya-text-muted)] font-mono truncate max-w-2xl">
                            {JSON.stringify(ev.context)}
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--karya-text-muted)] font-mono-tabular shrink-0">
                        {new Date(ev.created_at).toLocaleString('ar-MA')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {receiptPreview && (
        <div
          className="fixed inset-0 z-50 bg-[#173B57]/70 backdrop-blur-xs flex items-center justify-center p-4"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          onClick={() => setReceiptPreview(null)}
        >
          <div
            className="bg-[var(--karya-surface)] rounded-xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[var(--karya-border)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--karya-border)]">
              <div className="space-y-0.5 min-w-0">
                <div className="font-extrabold text-sm text-[var(--karya-primary)] truncate">
                  وصل التحويل البنكي — <span className="font-mono-tabular">{receiptPreview.bookingCode}</span>
                </div>
                <div className="text-xs text-[var(--karya-text-muted)] flex flex-wrap items-center gap-2">
                  <span>{receiptPreview.customerName}</span>
                  <span>·</span>
                  <span>{receiptPreview.bankCode || 'بنك غير محدد'}</span>
                  <span>·</span>
                  <span className="font-mono-tabular font-extrabold text-[var(--karya-action)]">
                    المبلغ المطلوب (10%): {formatDH(receiptPreview.commissionAmount)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                aria-label="إغلاق المعاينة"
                className="p-1.5 rounded-lg text-[var(--karya-text-muted)] hover:bg-[var(--karya-bg)] hover:text-[var(--karya-primary)] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[var(--karya-bg)] flex flex-col items-center justify-center gap-3 max-h-[68vh] overflow-auto">
              {isSignedReceiptUrl(receiptPreview.url) ? (
                <>
                  {receiptPreview.isPdf ? (
                    <a
                      href={receiptPreview.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-5 py-2.5 text-sm font-bold inline-flex items-center gap-2"
                    >
                      <FileText className="w-4 h-4" />
                      <span>فتح ملف الوصل (PDF)</span>
                    </a>
                  ) : (
                    <img
                      src={receiptPreview.url}
                      alt={`وصل التحويل ${receiptPreview.bookingCode}`}
                      className="max-h-[58vh] w-auto rounded-xl object-contain border border-[var(--karya-border)] bg-[var(--karya-surface)]"
                    />
                  )}
                  <a
                    href={receiptPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[var(--karya-action)] hover:underline"
                  >
                    فتح في نافذة مستقلة
                  </a>
                </>
              ) : (
                <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                  رابط الوصل غير موقّع ولا يمكن عرضه.
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--karya-border)] bg-[var(--karya-surface)] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="min-h-[40px] rounded-lg border border-[var(--karya-border)] px-4 py-2 text-xs font-bold text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]"
              >
                إغلاق
              </button>
              {receiptPreview.status === 'payment_uploaded' && (
                <button
                  type="button"
                  onClick={async () => {
                    const idToVerify = receiptPreview.bookingId;
                    setReceiptPreview(null);
                    await handleVerifyPayment(idToVerify);
                  }}
                  className="min-h-[40px] rounded-lg bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] text-white px-5 py-2 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد استلام الوصل الآن</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* ============================================================================
   CENTRAL ECONOMIC CAR CATALOG MANAGER (ADMIN ONLY, MAX 50 MODELS)
   ============================================================================ */
const AdminCatalogManager: React.FC<{
  catalog: CatalogCar[];
  onRefresh: () => void;
}> = ({ catalog, onRefresh }) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [brand, setBrand] = useState('Dacia');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState('Économique');
  const [seats, setSeats] = useState(5);
  const [defaultFuel, setDefaultFuel] = useState<FuelType>('diesel');
  const [defaultTransmission, setDefaultTransmission] =
    useState<TransmissionType>('manual');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const brands = useMemo(
    () => Array.from(new Set(catalog.map((c) => c.brand))).sort(),
    [catalog],
  );

  const filtered = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalog.filter((c) => {
      if (brandFilter !== 'all' && c.brand !== brandFilter) return false;
      if (q) {
        const hay = `${c.brand} ${c.model} ${c.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, brandFilter, catalogSearch]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setCompressing(true);
    setErrorMsg(null);

    try {
      const result = await compressImageFile(rawFile, {
        maxWidth: 1280,
        maxHeight: 960,
        quality: 0.8,
      });
      setImageFile(result.file);
      setImagePreview(URL.createObjectURL(result.file));
      setFeedback(`تم تجهيز الصورة (${formatFileSize(result.compressedBytes)})`);
    } finally {
      setCompressing(false);
    }
  };

  const openAddModal = () => {
    setErrorMsg(null);
    setFeedback(null);
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    if (saving) return;
    setShowAddModal(false);
    setErrorMsg(null);
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (catalog.length >= MAX_CATALOG_CARS) {
      setErrorMsg(`تم بلوغ الحد الأقصى (${MAX_CATALOG_CARS} سيارة). احذف موديلاً لإضافة آخر.`);
      return;
    }

    if (!brand.trim() || !model.trim()) {
      setErrorMsg('يرجى تحديد الماركة واسم الموديل.');
      return;
    }

    setSaving(true);
    try {
      let finalUrl = imageUrlInput.trim();

      if (imageFile) {
        const ext = imageFile.name.split('.').pop() || 'jpg';
        const objectPath = `catalog/${brand.trim().toLowerCase()}-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('car-photos')
          .upload(objectPath, imageFile, { upsert: true });

        if (uploadErr) {
          throw new Error(`تعذر رفع الصورة للتخزين السحابي: ${uploadErr.message}`);
        }
        const { data: pubData } = supabase.storage.from('car-photos').getPublicUrl(objectPath);
        finalUrl = pubData.publicUrl;
      }

      const { error } = await supabase.rpc('admin_upsert_catalog_car', {
        p_brand: brand.trim(),
        p_model: model.trim(),
        p_category: category,
        p_seats: seats,
        p_default_fuel: defaultFuel,
        p_default_transmission: defaultTransmission,
        p_image_url: finalUrl || null,
        p_admin_pin: null,
        p_session_token: getAdminSessionToken(),
      });

      if (error) {
        void reportRpcError('AdminConsole.admin_upsert_catalog_car', error, {
          brand: brand.trim(),
          model: model.trim(),
        });
        throw new Error(error.message);
      }

      setModel('');
      setImageFile(null);
      setImagePreview(null);
      setImageUrlInput('');
      setShowAddModal(false);
      setFeedback('تمت إضافة الموديل إلى الكتالوج المركزي بنجاح.');
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ الموديل في الكتالوج.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteModel = async (item: CatalogCar) => {
    setErrorMsg(null);
    setFeedback(null);
    const { error } = await supabase.rpc('admin_delete_catalog_car', {
      p_catalog_id: item.id,
      p_admin_pin: null,
      p_session_token: getAdminSessionToken(),
    });
    if (error) {
      void reportRpcError('AdminConsole.admin_delete_catalog_car', error, {
        catalog_id: item.id,
      });
      setErrorMsg(error.message);
      return;
    }
    setFeedback(`تم حذف ${item.brand} ${item.model} من الكتالوج.`);
    onRefresh();
  };

  const previewImageSrc = imagePreview || imageUrlInput.trim() || null;

  return (
    <div className="space-y-5">
      {/* Clean Header Bar */}
      <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--karya-primary)]">
              الكتالوج المركزي للسيارات
            </h2>
            <span className="font-mono-tabular text-xs font-bold rounded-lg bg-[var(--karya-bg)] border border-[var(--karya-border)] text-[var(--karya-action)] px-2.5 py-0.5">
              {catalog.length} / {MAX_CATALOG_CARS}
            </span>
          </div>
          <p className="text-xs text-[var(--karya-text-muted)] mt-0.5">
            مكتبة صور موحدة عالية الجودة تختار منها الوكالات سياراتها مباشرة
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={catalog.length >= MAX_CATALOG_CARS}
          className="min-h-[42px] rounded-xl bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] disabled:opacity-60 text-white px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة موديل للكتالوج</span>
        </button>
      </div>

      {/* Feedback / Error Banner outside modal */}
      {!showAddModal && errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="إخفاء التنبيه"
            className="text-red-500 hover:text-red-700 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {!showAddModal && feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="إخفاء التنبيه"
            className="text-emerald-600 hover:text-emerald-800 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Brand Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--karya-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="ابحث بالماركة أو الموديل (مثال: Clio, Sandero...)"
              className="w-full min-h-[40px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] pr-9 pl-3 py-2 text-xs text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
            />
          </div>
          <div className="text-xs text-[var(--karya-text-muted)] font-mono-tabular">
            عرض {filtered.length} من {catalog.length} موديل
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setBrandFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              brandFilter === 'all'
                ? 'bg-[var(--karya-primary)] text-white'
                : 'bg-[var(--karya-surface)] border border-[var(--karya-border)] text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
            }`}
          >
            كل الشركات ({catalog.length})
          </button>
          {brands.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBrandFilter(b)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                brandFilter === b
                  ? 'bg-[var(--karya-primary)] text-white'
                  : 'bg-[var(--karya-surface)] border border-[var(--karya-border)] text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] p-10 text-center text-sm text-[var(--karya-text-muted)]">
            لا توجد موديلات مطابقة للبحث الحالي في الكتالوج.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="bg-[var(--karya-surface)] rounded-xl border border-[var(--karya-border)] shadow-xs overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[var(--karya-surface-muted)]">
                  <img
                    src={item.image_url}
                    alt={`${item.brand} ${item.model}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--karya-primary)] truncate">
                      {item.brand} {item.model}
                    </div>
                    <div className="text-[11px] text-[var(--karya-text-muted)] truncate">
                      {item.category} · {item.seats} مقاعد
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteModel(item)}
                    aria-label={`حذف ${item.brand} ${item.model}`}
                    className="p-1.5 rounded-lg text-[var(--karya-text-muted)] hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Catalog Model Modal / Bottom-Sheet */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-[#173B57]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          onClick={closeAddModal}
        >
          <div
            className="bg-[var(--karya-surface)] w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl border border-[var(--karya-border)] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--karya-border)]">
              <div>
                <h3 className="text-base font-extrabold text-[var(--karya-primary)]">
                  إضافة سيارة اقتصادية للكتالوج المركزي
                </h3>
                <p className="text-xs text-[var(--karya-text-muted)] mt-0.5">
                  متاح إضافة حتى {MAX_CATALOG_CARS} موديلاً ({catalog.length} / {MAX_CATALOG_CARS})
                </p>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                aria-label="إغلاق النافذة"
                className="p-1.5 rounded-lg text-[var(--karya-text-muted)] hover:bg-[var(--karya-bg)] hover:text-[var(--karya-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddModel} className="overflow-y-auto p-5 space-y-4">
              {/* Live Image Preview */}
              <div className="rounded-xl border border-[var(--karya-border)] bg-[var(--karya-bg)] p-3 flex flex-col sm:flex-row items-center gap-3">
                <div className="w-full sm:w-44 aspect-[16/10] rounded-lg overflow-hidden bg-[var(--karya-surface-muted)] border border-[var(--karya-border)] flex items-center justify-center shrink-0">
                  {previewImageSrc ? (
                    <img
                      src={previewImageSrc}
                      alt="معاينة صورة الموديل"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] text-[var(--karya-text-muted)] px-2 text-center">
                      معاينة الصورة ستظهر هنا
                    </span>
                  )}
                </div>
                <div className="flex-1 w-full space-y-2">
                  <label className="block text-xs font-semibold text-[var(--karya-text)]">
                    صورة الموديل (رفع صورة أو رابط URL)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      dir="ltr"
                      placeholder="https://... (اختياري إذا تم رفع ملف)"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      className="flex-1 min-h-[42px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] px-3 py-2 text-xs font-mono text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                    />
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={compressing}
                      onClick={() => fileRef.current?.click()}
                      className="min-h-[42px] rounded-lg border border-[var(--karya-border)] bg-[var(--karya-surface)] hover:bg-[var(--karya-surface-muted)] px-3 py-2 text-xs font-bold text-[var(--karya-text)] flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--karya-text-muted)]" />
                      <span>{imagePreview ? 'تغيير الصورة' : 'رفع صورة'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--karya-text)] mb-1">الشركة (Brand)</label>
                  <input
                    required
                    list="known-economic-brands"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Dacia, Renault, Peugeot..."
                    className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                  />
                  <datalist id="known-economic-brands">
                    {KNOWN_ECONOMIC_BRANDS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--karya-text)] mb-1">الموديل (Model)</label>
                  <input
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Sandero Stepway, Clio 5..."
                    className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--karya-text)] mb-1">الفئة</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm text-[var(--karya-text)] bg-[var(--karya-surface)] focus:border-[var(--karya-action)] focus:outline-none"
                  >
                    <option value="Économique">اقتصادية (Économique)</option>
                    <option value="Citadine">مدينية صغيرة (Citadine)</option>
                    <option value="SUV Économique">SUV اقتصادية</option>
                    <option value="Berline Économique">سيدان اقتصادية</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--karya-text)] mb-1">المقاعد</label>
                  <input
                    type="number"
                    min={2}
                    max={9}
                    value={seats}
                    onChange={(e) => setSeats(Number(e.target.value))}
                    className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm font-mono-tabular text-[var(--karya-text)] focus:border-[var(--karya-action)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--karya-text)] mb-1">الوقود الافتراضي</label>
                  <select
                    value={defaultFuel}
                    onChange={(e) => setDefaultFuel(e.target.value as FuelType)}
                    className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm text-[var(--karya-text)] bg-[var(--karya-surface)] focus:border-[var(--karya-action)] focus:outline-none"
                  >
                    <option value="diesel">ديزل</option>
                    <option value="essence">بنزين</option>
                    <option value="hybrid">هجين</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--karya-text)] mb-1">ناقل الحركة</label>
                  <select
                    value={defaultTransmission}
                    onChange={(e) => setDefaultTransmission(e.target.value as TransmissionType)}
                    className="w-full min-h-[42px] rounded-lg border border-[var(--karya-border)] px-3 py-2 text-sm text-[var(--karya-text)] bg-[var(--karya-surface)] focus:border-[var(--karya-action)] focus:outline-none"
                  >
                    <option value="manual">يدوي</option>
                    <option value="automatic">أوتوماتيك</option>
                  </select>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
              {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                  {feedback}
                </div>
              )}

              <div className="pt-2 border-t border-[var(--karya-border)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={saving}
                  className="min-h-[42px] rounded-xl border border-[var(--karya-border)] px-4 py-2 text-xs font-bold text-[var(--karya-text-muted)] hover:text-[var(--karya-primary)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving || compressing || catalog.length >= MAX_CATALOG_CARS}
                  className="min-h-[42px] rounded-xl bg-[var(--karya-action)] hover:bg-[var(--karya-action-hover)] disabled:opacity-60 text-white px-5 py-2 text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>إضافة للكتالوج</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

