import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FolderKanban,
  Globe,
  Inbox,
  LogOut,
  Menu,
  Palette,
  RefreshCw,
} from 'lucide-react';
import type { AdminSiteBundle } from '../../lib/supabase';
import type { SiteLang } from '../../context/SiteDataContext';
import type { AdminTabId } from './AdminSidebar';
import { formatReadinessLabel, type ReadinessAlertItem } from './adminReadiness';

export interface AdminTopBarProps {
  language: SiteLang;
  activeTab: AdminTabId;
  adminBundle: AdminSiteBundle | null;
  isLoadingBundle: boolean;
  isRefreshing: boolean;
  bundleError: string | null;
  lastSyncedAt: string | null;
  readinessAlerts: ReadinessAlertItem[];
  onOpenMobileMenu: () => void;
  onRefresh: () => void;
  onSelectTab: (tab: AdminTabId) => void;
  onSwitchLanguage: (lang: SiteLang) => void;
  onSignOut: () => void;
}

const TAB_HEADINGS: Record<
  AdminTabId,
  { titleAr: string; titleEn: string; subtitleAr: string; subtitleEn: string }
> = {
  leads: {
    titleAr: 'الطلبات و CRM',
    titleEn: 'Leads & Quote CRM',
    subtitleAr: 'متابعة طلبات عروض الأسعار ورسائل التواصل وحالات التنفيذ.',
    subtitleEn: 'Track incoming quote requests, contact inquiries, and follow-up stages.',
  },
  projects: {
    titleAr: 'معرض المشاريع',
    titleEn: 'Projects & Gallery Manager',
    subtitleAr: 'إدارة مشاريع كنانة المنفذة، الصور، الترتيب، والمشروع الرئيسي.',
    subtitleEn: 'Manage showcased installations, imagery, ordering, and flagship selection.',
  },
  specs: {
    titleAr: 'الألوان والمواصفات الفنية',
    titleEn: 'Products, Colors & Specs',
    subtitleAr: 'إدارة ألوان ASA، المنتجات، السماكات، وبطاقات المواصفات الهندسية.',
    subtitleEn: 'Configure ASA color swatches, product lines, thicknesses, and spec cards.',
  },
  content: {
    titleAr: 'المحتوى والأسئلة الشائعة',
    titleEn: 'Site Content & FAQ',
    subtitleAr: 'تحديث نصوص الواجهة الرئيسية، الخدمات، نبذة المصنع، والأسئلة الشائعة.',
    subtitleEn: 'Update hero copy, services, factory profile sections, and FAQ entries.',
  },
  settings: {
    titleAr: 'المصنع والوسائط وملف PDF',
    titleEn: 'Factory Settings, Media & PDF',
    subtitleAr: 'إدارة الصور الرئيسية، الكتالوج، بيانات التواصل، وتغيير كلمة المرور.',
    subtitleEn: 'Manage media slots, catalog PDF, contact channels, and admin security.',
  },
  visitors: {
    titleAr: 'زوار الموقع',
    titleEn: 'Site Visitors',
    subtitleAr: 'كم شخصاً فتح الموقع، ومن أين جاء. هذه الأرقام لا تظهر إلا هنا.',
    subtitleEn: 'How many people opened the site and where they came from. Shown only here.',
  },
};

const AdminTopBar: React.FC<AdminTopBarProps> = ({
  language,
  activeTab,
  adminBundle,
  isLoadingBundle,
  isRefreshing,
  bundleError,
  lastSyncedAt,
  readinessAlerts,
  onOpenMobileMenu,
  onRefresh,
  onSelectTab,
  onSwitchLanguage,
  onSignOut,
}) => {
  const isRtl = language === 'ar';
  const heading = TAB_HEADINGS[activeTab];

  const totalLeads = adminBundle?.quote_inquiries.length ?? 0;
  const newLeadsCount =
    adminBundle?.quote_inquiries.filter((lead) => lead.status === 'new').length ?? 0;

  const totalProjects = adminBundle?.projects.length ?? 0;
  const activeProjectsCount =
    adminBundle?.projects.filter((project) => project.is_active).length ?? 0;

  const totalColors = adminBundle?.roof_colors.length ?? 0;
  const activeColorsCount =
    adminBundle?.roof_colors.filter((color) => color.is_active).length ?? 0;
  const activeSpecsCount =
    adminBundle?.roof_specs.filter((spec) => spec.is_active).length ?? 0;

  const syncBusy = isLoadingBundle || isRefreshing;
  const hasAlerts = adminBundle !== null && readinessAlerts.length > 0;

  const syncLabel = syncBusy
    ? isRtl
      ? 'جاري المزامنة...'
      : 'Syncing...'
    : bundleError
      ? isRtl
        ? 'خطأ مزامنة'
        : 'Sync Error'
      : hasAlerts
        ? isRtl
          ? `${readinessAlerts.length} تنبيهات`
          : `${readinessAlerts.length} Alerts`
        : isRtl
          ? 'محدّث وجاهز'
          : 'Synced & Ready';

  return (
    <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
        {/* Top Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={isRtl ? 'فتح القائمة الجانبية' : 'Open navigation menu'}
              className="lg:hidden p-2 rounded-xl border border-gray-200 bg-white text-gray-700 hover:border-terracotta-500 hover:text-terracotta-600 transition-colors cursor-pointer"
            >
              <Menu size={20} />
            </button>

            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-[#1E232A] truncate">
                {isRtl ? heading.titleAr : heading.titleEn}
              </h1>
              <p className="text-xs text-gray-500 truncate">
                {isRtl ? heading.subtitleAr : heading.subtitleEn}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onRefresh}
              disabled={syncBusy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-600 disabled:opacity-60 text-xs font-semibold text-gray-700 transition-colors cursor-pointer"
            >
              <RefreshCw size={14} className={syncBusy ? 'animate-spin text-terracotta-600' : ''} />
              <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchLanguage(isRtl ? 'en' : 'ar')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-600 text-xs font-semibold text-gray-700 transition-colors cursor-pointer"
            >
              <Globe size={14} className="text-terracotta-600" />
              <span>{isRtl ? 'English' : 'العربية'}</span>
            </button>

            <Link
              to={`/${language}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-600 text-xs font-semibold text-gray-700 transition-colors"
            >
              <span>{isRtl ? 'عرض الموقع' : 'View Site'}</span>
              <ArrowUpRight size={14} className="text-terracotta-600" />
            </Link>

            <button
              type="button"
              onClick={onSignOut}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>{isRtl ? 'خروج' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Readiness Alerts Strip */}
        {hasAlerts && (
          <button
            type="button"
            data-testid="admin-readiness-alert"
            onClick={() => onSelectTab('settings')}
            className="w-full text-start flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs sm:text-sm font-medium min-w-0">
              <AlertTriangle size={16} className="text-amber-600 shrink-0" />
              <span>
                {isRtl ? 'تنبيه جاهزية الإعدادات — يرجى مراجعة: ' : 'Settings readiness alert — missing or placeholder: '}
                <strong className="font-bold">
                  {readinessAlerts.map((item) => formatReadinessLabel(item, language)).join(isRtl ? '، ' : ', ')}
                </strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 shrink-0">
              <span>{isRtl ? 'الانتقال للإعدادات' : 'Fix in Settings'}</span>
              <ArrowUpRight size={14} />
            </span>
          </button>
        )}

        {/* 4 KPI Summary Cards */}
        <div
          data-testid="admin-topbar-kpis"
          className="grid grid-cols-2 xl:grid-cols-4 gap-3"
        >
          {/* KPI 1: New Leads */}
          <button
            type="button"
            onClick={() => onSelectTab('leads')}
            className="text-start bg-white hover:border-terracotta-300 border border-[#E5E7EB] rounded-xl p-3.5 shadow-2xs transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500">
                {isRtl ? 'طلبات جديدة' : 'New Leads'}
              </span>
              <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Inbox size={15} />
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#1E232A] tabular-nums">
                {newLeadsCount}
              </span>
              <span className="text-[11px] font-medium text-gray-500 tabular-nums">
                {isRtl ? `من إجمالي ${totalLeads}` : `of ${totalLeads} total`}
              </span>
            </div>
          </button>

          {/* KPI 2: Active Projects */}
          <button
            type="button"
            onClick={() => onSelectTab('projects')}
            className="text-start bg-white hover:border-terracotta-300 border border-[#E5E7EB] rounded-xl p-3.5 shadow-2xs transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500">
                {isRtl ? 'المشاريع النشطة' : 'Active Projects'}
              </span>
              <span className="w-7 h-7 rounded-lg bg-terracotta-50 text-terracotta-600 flex items-center justify-center">
                <FolderKanban size={15} />
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#1E232A] tabular-nums">
                {activeProjectsCount}
              </span>
              <span className="text-[11px] font-medium text-gray-500 tabular-nums">
                {isRtl ? `من ${totalProjects} مشروع` : `of ${totalProjects} total`}
              </span>
            </div>
          </button>

          {/* KPI 3: Active Colors */}
          <button
            type="button"
            onClick={() => onSelectTab('specs')}
            className="text-start bg-white hover:border-terracotta-300 border border-[#E5E7EB] rounded-xl p-3.5 shadow-2xs transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500">
                {isRtl ? 'الألوان المفعلة' : 'Active Colors'}
              </span>
              <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                <Palette size={15} />
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#1E232A] tabular-nums">
                {activeColorsCount}
              </span>
              <span className="text-[11px] font-medium text-gray-500 tabular-nums">
                {isRtl
                  ? `${totalColors} ألوان · ${activeSpecsCount} مواصفات`
                  : `${totalColors} colors · ${activeSpecsCount} specs`}
              </span>
            </div>
          </button>

          {/* KPI 4: Sync / Readiness */}
          <button
            type="button"
            disabled={syncBusy && !hasAlerts}
            onClick={() => (hasAlerts ? onSelectTab('settings') : onRefresh())}
            className="text-start bg-white hover:border-terracotta-300 disabled:opacity-75 disabled:cursor-wait border border-[#E5E7EB] rounded-xl p-3.5 shadow-2xs transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500">
                {isRtl ? 'حالة المزامنة والجاهزية' : 'Sync & Readiness'}
              </span>
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  bundleError
                    ? 'bg-rose-50 text-rose-600'
                    : hasAlerts
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {bundleError || hasAlerts ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span
                className={`text-sm sm:text-base font-extrabold truncate ${
                  bundleError
                    ? 'text-rose-700'
                    : hasAlerts
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {syncLabel}
              </span>
              {lastSyncedAt && (
                <span className="text-[11px] font-medium text-gray-400 shrink-0 tabular-nums">
                  {lastSyncedAt}
                </span>
              )}
            </div>
          </button>
        </div>
      </div>
    </header>
  );
};

export default AdminTopBar;
