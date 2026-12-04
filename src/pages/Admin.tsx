import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet, HelmetData } from 'react-helmet-async';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderKanban,
  Inbox,
  Loader2,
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
  verifyKananaAdminMembership,
  type AdminSessionData,
  type AdminSiteBundle,
} from '../lib/supabase';
import AdminAuthGate from '../components/admin/AdminAuthGate';
import AdminSidebar, { type AdminTabId } from '../components/admin/AdminSidebar';
import AdminTopBar from '../components/admin/AdminTopBar';
import { computeSettingsReadinessAlerts } from '../components/admin/adminReadiness';

const adminHelmetData = new HelmetData({}, typeof document !== 'undefined');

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
    () => readSessionStorageRaw() !== null,
  );

  const [activeTab, setActiveTab] = useState<AdminTabId>('leads');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [adminBundle, setAdminBundle] = useState<AdminSiteBundle | null>(null);
  const [loadedToken, setLoadedToken] = useState<string | null>(null);
  const [bundleErrorCode, setBundleErrorCode] = useState<BundleErrorCode>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedDate, setLastSyncedDate] = useState<Date | null>(null);
  const [toast, setToast] = useState<ToastBannerState | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ id: Date.now(), type, message });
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
    const raw = readSessionStorageRaw();
    if (raw === null) {
      return;
    }

    const restoreSession = async () => {
      await Promise.resolve();
      if (!active) return;

      const stored = parseStoredSession(raw);
      if (!stored) {
        removeStoredSession();
        if (active) {
          setSession(null);
          setIsRestoringSession(false);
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
            setSession(refreshed);
            setIsRestoringSession(false);
            return;
          }
        }
        removeStoredSession();
        if (active) {
          setSession(null);
          setIsRestoringSession(false);
        }
        return;
      }

      const isMember = await verifyKananaAdminMembership(stored.accessToken);
      if (!active) return;
      if (isMember) {
        setSession(stored);
        setIsRestoringSession(false);
      } else {
        removeStoredSession();
        setSession(null);
        setIsRestoringSession(false);
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    const token = session.accessToken;

    fetchAdminSiteBundle(token)
      .then((bundle) => {
        if (!active) return;
        if (bundle) {
          setAdminBundle(bundle);
          setBundleErrorCode(null);
          setLastSyncedDate(new Date());
        } else {
          setBundleErrorCode('load_failed');
        }
      })
      .catch(() => {
        if (!active) return;
        setBundleErrorCode('load_failed');
      })
      .finally(() => {
        if (active) {
          setLoadedToken(token);
        }
      });

    return () => {
      active = false;
    };
  }, [session]);

  const handleSwitchLanguage = useCallback(
    (targetLang: SiteLang) => {
      setLanguage(targetLang);
      navigate(`/${targetLang}/admin`);
    },
    [setLanguage, navigate],
  );

  const handleAuthenticated = useCallback((nextSession: AdminSessionData) => {
    setIsRestoringSession(false);
    setBundleErrorCode(null);
    setSession(nextSession);
  }, []);

  const handleSignOut = useCallback(() => {
    removeStoredSession();
    setSession(null);
    setIsRestoringSession(false);
    setAdminBundle(null);
    setLoadedToken(null);
    setBundleErrorCode(null);
    setLastSyncedDate(null);
    setMobileSidebarOpen(false);
    setActiveTab('leads');
    setToast(null);
  }, []);

  const handleRefreshAll = useCallback(async () => {
    if (!session) return;
    setIsRefreshing(true);
    setBundleErrorCode(null);

    try {
      const [bundle] = await Promise.all([
        fetchAdminSiteBundle(session.accessToken),
        refreshSiteData(),
      ]);

      if (bundle) {
        setAdminBundle(bundle);
        setLoadedToken(session.accessToken);
        setLastSyncedDate(new Date());
        showToast(
          'success',
          language === 'ar' ? 'تمت مزامنة بيانات لوحة الإدارة بنجاح.' : 'Admin workspace synced cleanly.',
        );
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
      setBundleErrorCode('refresh_failed');
      showToast(
        'error',
        language === 'ar'
          ? 'حدث خطأ أثناء تحديث بيانات لوحة الإدارة.'
          : 'An unexpected error occurred while refreshing admin data.',
      );
    } finally {
      setIsRefreshing(false);
    }
  }, [session, refreshSiteData, language, showToast]);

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
      <Helmet helmetData={adminHelmetData}>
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
                onClick={() => void handleRefreshAll()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>{isRtl ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          )}

          <section
            data-testid={`admin-panel-${activeTab}`}
            aria-live="polite"
            className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 shadow-2xs"
          >
            {isLoadingBundle && !adminBundle ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 size={28} className="animate-spin text-terracotta-600" />
                <p className="text-sm font-semibold text-gray-600">
                  {isRtl ? 'جاري تحميل بيانات وحدة الإدارة...' : 'Loading admin workspace data...'}
                </p>
              </div>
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
    </div>
  );
};

export default Admin;
