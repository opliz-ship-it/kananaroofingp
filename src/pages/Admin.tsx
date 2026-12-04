import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Inbox,
  KeyRound,
  Loader2,
  Lock,
  Palette,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteData, type SiteLang } from '../context/SiteDataContext';
import {
  ADMIN_SESSION_STORAGE_KEY,
  fetchAdminSiteBundle,
  refreshKananaSession,
  updateAdminPassword,
  verifyKananaAdminMembership,
  type AdminSessionData,
  type AdminSiteBundle,
} from '../lib/supabase';
import AdminAuthGate from '../components/admin/AdminAuthGate';
import AdminSidebar, { type AdminTabId } from '../components/admin/AdminSidebar';
import AdminTopBar from '../components/admin/AdminTopBar';
import AdminLeadsCrm from '../components/admin/AdminLeadsCrm';
import AdminProjectsManager from '../components/admin/AdminProjectsManager';
import { computeSettingsReadinessAlerts } from '../components/admin/adminReadiness';

interface ToastBannerState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

type BundleErrorCode = 'load_failed' | 'refresh_failed' | null;

function readSessionStorageRaw(): string | null {
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveStoredSession(session: AdminSessionData): void {
  try {
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / privacy mode restrictions; session remains in state.
  }
}

function removeStoredSession(): void {
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

function parseStoredSession(raw: string): AdminSessionData | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.accessToken !== 'string' ||
      !record.accessToken.trim() ||
      typeof record.refreshToken !== 'string' ||
      typeof record.email !== 'string' ||
      typeof record.expiresAt !== 'number' ||
      !Number.isFinite(record.expiresAt)
    ) {
      return null;
    }
    return {
      accessToken: record.accessToken,
      refreshToken: record.refreshToken,
      email: record.email,
      expiresAt: record.expiresAt,
      userId: typeof record.userId === 'string' ? record.userId : undefined,
    };
  } catch {
    return null;
  }
}

function decodeJwtClaims(token: string): { email?: string; sub?: string } {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return {};
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = window.atob(padded);
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    return {
      email: typeof record.email === 'string' ? record.email : undefined,
      sub: typeof record.sub === 'string' ? record.sub : undefined,
    };
  } catch {
    return {};
  }
}

function parseRecoveryHash(hash: string): AdminSessionData | null {
  if (!hash || hash.length <= 1 || !hash.startsWith('#')) return null;
  const params = new URLSearchParams(hash.slice(1));
  if (params.get('type') !== 'recovery') return null;

  const accessToken = params.get('access_token')?.trim() ?? '';
  if (!accessToken) return null;

  const refreshToken = params.get('refresh_token')?.trim() ?? '';
  const expiresAtRaw = Number(params.get('expires_at'));
  const expiresInRaw = Number(params.get('expires_in'));
  const expiresAt =
    Number.isFinite(expiresAtRaw) && expiresAtRaw > 0
      ? expiresAtRaw < 1e12
        ? expiresAtRaw * 1000
        : expiresAtRaw
      : Date.now() + (Number.isFinite(expiresInRaw) && expiresInRaw > 0 ? expiresInRaw : 3600) * 1000;

  const claims = decodeJwtClaims(accessToken);
  return {
    accessToken,
    refreshToken,
    email: claims.email ?? '',
    expiresAt,
    userId: claims.sub,
  };
}

function mapUpdatePasswordError(rawError: string | undefined, language: SiteLang): string {
  const isAr = language === 'ar';
  const normalized = (rawError ?? '').trim().toLowerCase();

  if (normalized.includes('at least 6')) {
    return isAr
      ? 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
      : 'Password must be at least 6 characters.';
  }
  if (normalized.includes('different from the old')) {
    return isAr
      ? 'يجب أن تكون كلمة المرور الجديدة مختلفة عن كلمة المرور الحالية.'
      : 'New password must be different from your current password.';
  }
  if (normalized.includes('token') || normalized.includes('expired') || normalized.includes('jwt')) {
    return isAr
      ? 'انتهت صلاحية رابط الاستعادة. يرجى طلب رابط جديد.'
      : 'Recovery session expired. Please request a new reset link.';
  }
  if (normalized.includes('network') || normalized.includes('fetch')) {
    return isAr
      ? 'تعذر الاتصال بالخادم لتحديث كلمة المرور.'
      : 'Unable to reach server while updating password.';
  }
  return isAr
    ? 'تعذر تحديث كلمة المرور. يرجى المحاولة مرة أخرى.'
    : 'Unable to update password. Please try again.';
}

interface TabPlaceholderSpec {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

const TAB_PLACEHOLDERS: Record<AdminTabId, TabPlaceholderSpec> = {
  leads: {
    icon: Inbox,
    titleAr: 'وحدة إدارة الطلبات والعملاء (CRM)',
    titleEn: 'Leads & Quote Inquiries Workspace',
    descAr: 'جاهزة لعرض طلبات عروض الأسعار ورسائل التواصل وتحديث حالاتها وملاحظات المتابعة.',
    descEn: 'Ready to inspect incoming quote requests, update statuses, export CSV, and reply via WhatsApp.',
  },
  projects: {
    icon: FolderKanban,
    titleAr: 'وحدة إدارة معرض المشاريع',
    titleEn: 'Projects & Gallery Workspace',
    descAr: 'جاهزة لإضافة المشاريع وتعديلها ورفع الصور وتحديد المشروع الرئيسي للموقع.',
    descEn: 'Ready to manage showcased installations, media uploads, sort order, and flagship status.',
  },
  specs: {
    icon: Palette,
    titleAr: 'وحدة الألوان والمنتجات والمواصفات',
    titleEn: 'Products, Colors & Technical Specs Workspace',
    descAr: 'جاهزة لإدارة ألوان ألواح ASA، خطوط المنتجات، السماكات، وبطاقات المواصفات الهندسية.',
    descEn: 'Ready to configure ASA color swatches, product lines, thicknesses, and 10 technical spec cards.',
  },
  content: {
    icon: FileText,
    titleAr: 'وحدة المحتوى والأسئلة الشائعة',
    titleEn: 'Site Content & FAQ Workspace',
    descAr: 'جاهزة لتحرير نصوص الواجهة الرئيسية، الخدمات، نبذة المصنع، والأسئلة الشائعة.',
    descEn: 'Ready to edit hero copy, services cards, about story/mission/vision, and bilingual FAQs.',
  },
  settings: {
    icon: Settings,
    titleAr: 'وحدة إعدادات المصنع والوسائط والـ PDF',
    titleEn: 'Factory Settings, Media & Catalog PDF Workspace',
    descAr: 'جاهزة لإدارة شعار المصنع وصورة الخلفية وملف الكتالوج وبيانات التواصل وكلمة المرور.',
    descEn: 'Ready to manage brand media slots, catalog PDF, contact channels, socials, and admin password.',
  },
};

const Admin: React.FC = () => {
  const { language, setLanguage } = useLanguage();
  const { data, refreshSiteData } = useSiteData();
  const navigate = useNavigate();

  const isRtl = language === 'ar';
  const site = data[language];

  const [session, setSession] = useState<AdminSessionData | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(
    () =>
      readSessionStorageRaw() !== null ||
      (typeof window !== 'undefined' && parseRecoveryHash(window.location.hash) !== null),
  );

  const [activeTab, setActiveTab] = useState<AdminTabId>('leads');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [adminBundle, setAdminBundle] = useState<AdminSiteBundle | null>(null);
  const [loadedToken, setLoadedToken] = useState<string | null>(null);
  const [bundleErrorCode, setBundleErrorCode] = useState<BundleErrorCode>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedDate, setLastSyncedDate] = useState<Date | null>(null);
  const [toast, setToast] = useState<ToastBannerState | null>(null);

  const [isRecoveryModalOpen, setIsRecoveryModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const sessionEpochRef = useRef(0);
  const bundleRequestIdRef = useRef(0);
  const toastIdRef = useRef(0);
  const skipAutoLoadTokenRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let active = true;
    const recoverySession =
      typeof window !== 'undefined' ? parseRecoveryHash(window.location.hash) : null;
    const raw = readSessionStorageRaw();

    if (!recoverySession && raw === null) {
      return;
    }

    const restoreSession = async () => {
      try {
        await Promise.resolve();
        if (!active) return;

        if (recoverySession) {
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}${window.location.search}`,
          );
          const isMember = await verifyKananaAdminMembership(recoverySession.accessToken);
          if (!active) return;
          if (isMember) {
            saveStoredSession(recoverySession);
            sessionEpochRef.current += 1;
            setSession(recoverySession);
            setIsRecoveryModalOpen(true);
            return;
          }
          removeStoredSession();
          setSession(null);
          return;
        }

        if (raw === null) {
          return;
        }

        const stored = parseStoredSession(raw);
        if (!stored) {
          removeStoredSession();
          if (active) {
            setSession(null);
          }
          return;
        }

        const isExpiredOrExpiring = stored.expiresAt <= Date.now() + 60_000;
        if (isExpiredOrExpiring) {
          if (stored.refreshToken) {
            const refreshed = await refreshKananaSession(stored.refreshToken);
            if (!active) return;
            if (refreshed) {
              saveStoredSession(refreshed);
              sessionEpochRef.current += 1;
              setSession(refreshed);
              return;
            }
          }
          removeStoredSession();
          if (active) {
            setSession(null);
          }
          return;
        }

        const isMember = await verifyKananaAdminMembership(stored.accessToken);
        if (!active) return;
        if (isMember) {
          sessionEpochRef.current += 1;
          setSession(stored);
        } else {
          removeStoredSession();
          setSession(null);
        }
      } catch {
        removeStoredSession();
        if (active) {
          setSession(null);
        }
      } finally {
        if (active) {
          setIsRestoringSession(false);
        }
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const token = session.accessToken;
    if (skipAutoLoadTokenRef.current === token) {
      skipAutoLoadTokenRef.current = null;
      return;
    }

    const epoch = sessionEpochRef.current;
    const reqId = ++bundleRequestIdRef.current;

    fetchAdminSiteBundle(token)
      .then((bundle) => {
        if (!mountedRef.current || sessionEpochRef.current !== epoch || bundleRequestIdRef.current !== reqId) {
          return;
        }
        if (bundle) {
          setAdminBundle(bundle);
          setBundleErrorCode(null);
          setLastSyncedDate(new Date());
        } else {
          setBundleErrorCode('load_failed');
        }
      })
      .catch(() => {
        if (!mountedRef.current || sessionEpochRef.current !== epoch || bundleRequestIdRef.current !== reqId) {
          return;
        }
        setBundleErrorCode('load_failed');
      })
      .finally(() => {
        if (mountedRef.current && sessionEpochRef.current === epoch && bundleRequestIdRef.current === reqId) {
          setLoadedToken(token);
        }
      });
  }, [session]);

  const handleSwitchLanguage = useCallback(
    (targetLang: SiteLang) => {
      setLanguage(targetLang);
      navigate(`/${targetLang}/admin`);
    },
    [setLanguage, navigate],
  );

  const handleAuthenticated = useCallback((nextSession: AdminSessionData) => {
    sessionEpochRef.current += 1;
    bundleRequestIdRef.current += 1;
    skipAutoLoadTokenRef.current = null;
    setIsRestoringSession(false);
    setBundleErrorCode(null);
    setSession(nextSession);
  }, []);

  const handleSignOut = useCallback(() => {
    sessionEpochRef.current += 1;
    bundleRequestIdRef.current += 1;
    skipAutoLoadTokenRef.current = null;
    removeStoredSession();
    setSession(null);
    setIsRestoringSession(false);
    setAdminBundle(null);
    setLoadedToken(null);
    setBundleErrorCode(null);
    setIsRefreshing(false);
    setLastSyncedDate(null);
    setMobileSidebarOpen(false);
    setIsRecoveryModalOpen(false);
    setNewPassword('');
    setConfirmPassword('');
    setRecoveryError(null);
    setActiveTab('leads');
    setToast(null);
  }, []);

  const handleRefreshAll = useCallback(
    async (options?: { silent?: boolean }) => {
      const currentSession = session;
      if (!currentSession) return;

      const epoch = sessionEpochRef.current;
      const reqId = ++bundleRequestIdRef.current;
      let activeSession = currentSession;
      setIsRefreshing(true);
      setBundleErrorCode(null);

      try {
        if (currentSession.expiresAt <= Date.now() + 60_000) {
          const refreshed = currentSession.refreshToken
            ? await refreshKananaSession(currentSession.refreshToken)
            : null;
          if (
            !mountedRef.current ||
            sessionEpochRef.current !== epoch ||
            bundleRequestIdRef.current !== reqId
          ) {
            return;
          }
          if (!refreshed) {
            handleSignOut();
            return;
          }
          saveStoredSession(refreshed);
          skipAutoLoadTokenRef.current = refreshed.accessToken;
          activeSession = refreshed;
          setSession(refreshed);
        }

        const [bundle] = await Promise.all([
          fetchAdminSiteBundle(activeSession.accessToken),
          refreshSiteData(),
        ]);
        if (
          !mountedRef.current ||
          sessionEpochRef.current !== epoch ||
          bundleRequestIdRef.current !== reqId
        ) {
          return;
        }

        if (bundle) {
          setAdminBundle(bundle);
          setLastSyncedDate(new Date());
          if (!options?.silent) {
            showToast(
              'success',
              language === 'ar'
                ? 'تمت مزامنة بيانات لوحة الإدارة بنجاح.'
                : 'Admin workspace synced cleanly.',
            );
          }
        } else {
          setBundleErrorCode('refresh_failed');
          showToast(
            'error',
            language === 'ar'
              ? 'تعذر تحديث البيانات. يرجى التحقق من الاتصال أو الجلسة.'
              : 'Unable to refresh admin data. Please check your connection or session.',
          );
        }
      } catch {
        if (
          !mountedRef.current ||
          sessionEpochRef.current !== epoch ||
          bundleRequestIdRef.current !== reqId
        ) {
          return;
        }
        setBundleErrorCode('refresh_failed');
        showToast(
          'error',
          language === 'ar'
            ? 'حدث خطأ أثناء تحديث بيانات لوحة الإدارة.'
            : 'An unexpected error occurred while refreshing admin data.',
        );
      } finally {
        if (
          mountedRef.current &&
          sessionEpochRef.current === epoch &&
          bundleRequestIdRef.current === reqId
        ) {
          setLoadedToken(activeSession.accessToken);
          setIsRefreshing(false);
        }
      }
    },
    [session, refreshSiteData, language, showToast, handleSignOut],
  );

  const handleCloseRecoveryModal = useCallback(() => {
    if (isUpdatingPassword) return;
    setIsRecoveryModalOpen(false);
    setNewPassword('');
    setConfirmPassword('');
    setRecoveryError(null);
  }, [isUpdatingPassword]);

  const handleRecoverySubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setRecoveryError(null);

      if (!session) return;
      if (newPassword.length < 6) {
        setRecoveryError(
          isRtl
            ? 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
            : 'Password must be at least 6 characters.',
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        setRecoveryError(
          isRtl ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.',
        );
        return;
      }

      const epoch = sessionEpochRef.current;
      setIsUpdatingPassword(true);
      try {
        const result = await updateAdminPassword(session.accessToken, newPassword);
        if (!mountedRef.current || sessionEpochRef.current !== epoch) return;
        if (!result.ok) {
          setRecoveryError(mapUpdatePasswordError(result.error, language));
          return;
        }
        setIsRecoveryModalOpen(false);
        setNewPassword('');
        setConfirmPassword('');
        setRecoveryError(null);
        showToast(
          'success',
          isRtl ? 'تم تحديث كلمة المرور بنجاح.' : 'Admin password updated successfully.',
        );
      } catch {
        if (!mountedRef.current || sessionEpochRef.current !== epoch) return;
        setRecoveryError(mapUpdatePasswordError(undefined, language));
      } finally {
        if (mountedRef.current && sessionEpochRef.current === epoch) {
          setIsUpdatingPassword(false);
        }
      }
    },
    [session, newPassword, confirmPassword, isRtl, language, showToast],
  );

  const readinessAlerts = useMemo(
    () => (adminBundle ? computeSettingsReadinessAlerts(adminBundle.site_settings) : []),
    [adminBundle],
  );

  const isLoadingBundle = Boolean(session && loadedToken !== session.accessToken);

  const bundleError = useMemo(() => {
    if (!bundleErrorCode) return null;
    if (bundleErrorCode === 'refresh_failed') {
      return isRtl
        ? 'تعذر تحديث بيانات لوحة الإدارة. حاول مرة أخرى أو أعد تسجيل الدخول.'
        : 'Failed to refresh admin workspace data. Retry or sign in again.';
    }
    return isRtl
      ? 'تعذر تحميل بيانات لوحة الإدارة من الخادم.'
      : 'Unable to load admin workspace data from the server.';
  }, [bundleErrorCode, isRtl]);

  const lastSyncedAt = useMemo(() => {
    if (!lastSyncedDate) return null;
    return lastSyncedDate.toLocaleTimeString(isRtl ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [lastSyncedDate, isRtl]);

  // Strict Auth Gate Invariant: render ONLY AdminAuthGate while restoring or unauthenticated.
  if (isRestoringSession || !session) {
    return (
      <AdminAuthGate
        language={language}
        brandLogo={site.media.brand_logo}
        companyName={site.companyName}
        isRestoringSession={isRestoringSession}
        onAuthenticated={handleAuthenticated}
        onSwitchLanguage={handleSwitchLanguage}
      />
    );
  }

  const newLeadsCount =
    adminBundle?.quote_inquiries.filter((lead) => lead.status === 'new').length ?? 0;
  const projectsCount = adminBundle?.projects.length ?? 0;
  const colorsCount = adminBundle?.roof_colors.length ?? 0;

  const placeholder = TAB_PLACEHOLDERS[activeTab];
  const PlaceholderIcon = placeholder.icon;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F6F7F9] text-[#1E232A] flex">
      <Helmet>
        <html lang={language} dir={isRtl ? 'rtl' : 'ltr'} />
        <title>
          {isRtl ? `لوحة الإدارة | ${site.companyName}` : `Admin Dashboard | ${site.companyName}`}
        </title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <AdminSidebar
        language={language}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        newLeadsCount={newLeadsCount}
        projectsCount={projectsCount}
        colorsCount={colorsCount}
        missingSettingsCount={readinessAlerts.length}
        brandLogo={site.media.brand_logo}
        companyName={site.companyName}
        sessionEmail={session.email}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSwitchLanguage={handleSwitchLanguage}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopBar
          language={language}
          activeTab={activeTab}
          adminBundle={adminBundle}
          isLoadingBundle={isLoadingBundle}
          isRefreshing={isRefreshing}
          bundleError={bundleError}
          lastSyncedAt={lastSyncedAt}
          readinessAlerts={readinessAlerts}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onRefresh={() => void handleRefreshAll()}
          onSelectTab={setActiveTab}
          onSwitchLanguage={handleSwitchLanguage}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {toast && (
            <div
              role={toast.type === 'error' ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-xs text-xs sm:text-sm font-medium ${
                toast.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {toast.type === 'error' ? (
                  <AlertCircle size={16} className="text-rose-600 shrink-0" />
                ) : (
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                )}
                <span className="truncate">{toast.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label={isRtl ? 'إغلاق الإشعار' : 'Dismiss notification'}
                className="p-1 rounded-lg hover:bg-black/5 transition-colors cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {bundleError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                <AlertCircle size={17} className="text-rose-600 shrink-0" />
                <span>{bundleError}</span>
              </div>
              <button
                type="button"
                disabled={isLoadingBundle || isRefreshing}
                onClick={() => void handleRefreshAll()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw size={13} className={isLoadingBundle || isRefreshing ? 'animate-spin' : ''} />
                <span>{isRtl ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          )}

          <section
            data-testid={`admin-panel-${activeTab}`}
            className={
              adminBundle && (activeTab === 'leads' || activeTab === 'projects')
                ? 'space-y-5'
                : 'bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 shadow-2xs'
            }
          >
            {isLoadingBundle && !adminBundle ? (
              <div
                role="status"
                aria-live="polite"
                className="py-12 flex flex-col items-center justify-center gap-3 text-center"
              >
                <Loader2 size={28} className="animate-spin text-terracotta-600" />
                <p className="text-sm font-semibold text-gray-600">
                  {isRtl ? 'جاري تحميل بيانات وحدة الإدارة...' : 'Loading admin workspace data...'}
                </p>
              </div>
            ) : adminBundle && activeTab === 'leads' ? (
              <AdminLeadsCrm
                language={language}
                accessToken={session.accessToken}
                leads={adminBundle.quote_inquiries}
                onRefreshAll={handleRefreshAll}
                onNotify={showToast}
              />
            ) : adminBundle && activeTab === 'projects' ? (
              <AdminProjectsManager
                language={language}
                accessToken={session.accessToken}
                projects={adminBundle.projects}
                onRefreshAll={handleRefreshAll}
                onNotify={showToast}
              />
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-terracotta-50 border border-terracotta-200 text-terracotta-600 flex items-center justify-center shrink-0">
                    <PlaceholderIcon size={24} />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                      {isRtl ? placeholder.titleAr : placeholder.titleEn}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 max-w-2xl">
                      {isRtl ? placeholder.descAr : placeholder.descEn}
                    </p>
                  </div>
                </div>

                {adminBundle && (
                  <div className="grid grid-cols-3 gap-3 shrink-0">
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-center">
                      <div className="text-lg font-extrabold text-[#1E232A] tabular-nums">
                        {adminBundle.quote_inquiries.length}
                      </div>
                      <div className="text-[11px] font-medium text-gray-500">
                        {isRtl ? 'الطلبات' : 'Leads'}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-center">
                      <div className="text-lg font-extrabold text-[#1E232A] tabular-nums">
                        {adminBundle.projects.length}
                      </div>
                      <div className="text-[11px] font-medium text-gray-500">
                        {isRtl ? 'المشاريع' : 'Projects'}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-center">
                      <div className="text-lg font-extrabold text-[#1E232A] tabular-nums">
                        {adminBundle.roof_colors.length}
                      </div>
                      <div className="text-[11px] font-medium text-gray-500">
                        {isRtl ? 'الألوان' : 'Colors'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      </div>

      {isRecoveryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <section
            data-testid="admin-recovery-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-recovery-modal-title"
            className="w-full max-w-md bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-terracotta-50 text-terracotta-600 flex items-center justify-center shrink-0">
                  <KeyRound size={17} />
                </span>
                <h2
                  id="admin-recovery-modal-title"
                  className="text-base sm:text-lg font-extrabold text-[#1E232A] truncate"
                >
                  {isRtl ? 'تعيين كلمة مرور جديدة' : 'Set New Password'}
                </h2>
              </div>

              <button
                type="button"
                disabled={isUpdatingPassword}
                onClick={handleCloseRecoveryModal}
                aria-label={isRtl ? 'إغلاق' : 'Close'}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => void handleRecoverySubmit(e)} noValidate className="p-6 space-y-4">
              <p className="text-xs sm:text-sm text-gray-600">
                {isRtl
                  ? 'تم التحقق من رابط الاستعادة. أدخل كلمة المرور الجديدة لحساب الإدارة.'
                  : 'Recovery link verified. Enter a new password for your admin account.'}
              </p>

              <div>
                <label
                  htmlFor="admin-recovery-new-password"
                  className="block text-xs font-semibold text-gray-700 mb-1.5"
                >
                  {isRtl ? 'كلمة المرور الجديدة' : 'New Password'}
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                  />
                  <input
                    id="admin-recovery-new-password"
                    type={showRecoveryPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#1E232A] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRecoveryPassword((prev) => !prev)}
                    aria-label={
                      showRecoveryPassword
                        ? isRtl
                          ? 'إخفاء الحروف'
                          : 'Hide input'
                        : isRtl
                          ? 'إظهار الحروف'
                          : 'Reveal input'
                    }
                    className="absolute top-1/2 -translate-y-1/2 ltr:right-3 rtl:left-3 text-gray-400 hover:text-gray-700 p-1 rounded-md transition-colors"
                  >
                    {showRecoveryPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-recovery-confirm-password"
                  className="block text-xs font-semibold text-gray-700 mb-1.5"
                >
                  {isRtl ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                  />
                  <input
                    id="admin-recovery-confirm-password"
                    type={showRecoveryPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm text-[#1E232A] transition-colors"
                  />
                </div>
              </div>

              {recoveryError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700"
                >
                  {recoveryError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isUpdatingPassword}
                  onClick={handleCloseRecoveryModal}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 text-xs sm:text-sm font-semibold text-gray-700 transition-colors cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>{isRtl ? 'جاري الحفظ...' : 'Saving...'}</span>
                    </>
                  ) : (
                    <span>{isRtl ? 'حفظ كلمة المرور' : 'Update Password'}</span>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default Admin;
