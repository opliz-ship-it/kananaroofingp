import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  Inbox,
  LogOut,
  Palette,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';

export type AdminTabId = 'leads' | 'projects' | 'specs' | 'content' | 'settings' | 'visitors';

export interface AdminSidebarProps {
  language: SiteLang;
  activeTab: AdminTabId;
  onSelectTab: (tab: AdminTabId) => void;
  newLeadsCount: number;
  projectsCount: number;
  colorsCount: number;
  missingSettingsCount: number;
  brandLogo?: string;
  companyName: string;
  sessionEmail: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSwitchLanguage: (lang: SiteLang) => void;
  onSignOut: () => void;
}

interface SidebarNavItem {
  id: AdminTabId;
  code: string;
  labelAr: string;
  labelEn: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  {
    id: 'leads',
    code: '01',
    labelAr: 'الطلبات و CRM',
    labelEn: 'Leads & CRM',
    icon: Inbox,
  },
  {
    id: 'projects',
    code: '02',
    labelAr: 'معرض المشاريع',
    labelEn: 'Projects Gallery',
    icon: FolderKanban,
  },
  {
    id: 'specs',
    code: '03',
    labelAr: 'الألوان والمواصفات',
    labelEn: 'Colors & Specs',
    icon: Palette,
  },
  {
    id: 'content',
    code: '04',
    labelAr: 'المحتوى والأسئلة',
    labelEn: 'Content & FAQ',
    icon: FileText,
  },
  {
    id: 'settings',
    code: '05',
    labelAr: 'المصنع والوسائط والـ PDF',
    labelEn: 'Factory, Media & PDF',
    icon: Settings,
  },
  {
    id: 'visitors',
    code: '06',
    labelAr: 'زوار الموقع',
    labelEn: 'Visitors',
    icon: Users,
  },
];

const AdminSidebar: React.FC<AdminSidebarProps> = ({
  language,
  activeTab,
  onSelectTab,
  newLeadsCount,
  projectsCount,
  colorsCount,
  missingSettingsCount,
  brandLogo,
  companyName,
  sessionEmail,
  mobileOpen,
  onCloseMobile,
  onSwitchLanguage,
  onSignOut,
}) => {
  const isRtl = language === 'ar';

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleSelect = (tabId: AdminTabId) => {
    onSelectTab(tabId);
    onCloseMobile();
  };

  const renderBadge = (tabId: AdminTabId, isActive: boolean) => {
    if (tabId === 'leads') {
      return (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
            newLeadsCount > 0
              ? 'bg-terracotta-500 text-white'
              : isActive
                ? 'bg-white/15 text-gray-200'
                : 'bg-white/5 text-gray-400'
          }`}
        >
          {newLeadsCount}
        </span>
      );
    }
    if (tabId === 'projects') {
      return (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
            isActive ? 'bg-terracotta-500/20 text-terracotta-300' : 'bg-white/5 text-gray-400'
          }`}
        >
          {projectsCount}
        </span>
      );
    }
    if (tabId === 'specs') {
      return (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
            isActive ? 'bg-terracotta-500/20 text-terracotta-300' : 'bg-white/5 text-gray-400'
          }`}
        >
          {colorsCount}
        </span>
      );
    }
    if (tabId === 'settings' && missingSettingsCount > 0) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-amber-500/20 text-amber-300 border border-amber-400/30">
          {missingSettingsCount}
        </span>
      );
    }
    return null;
  };

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        data-testid="admin-sidebar"
        aria-label={isRtl ? 'التنقل الإداري' : 'Admin navigation'}
        className={`fixed inset-y-0 ltr:left-0 rtl:right-0 z-40 w-72 bg-[#14181F] text-white flex flex-col ltr:border-r rtl:border-l border-white/10 transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl'
            : 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {brandLogo && (
              <div className="bg-white rounded-xl p-1.5 shrink-0 shadow-sm">
                <img
                  src={brandLogo}
                  alt={companyName}
                  className="h-8 w-8 object-contain"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{companyName}</div>
              <div className="flex items-center gap-1 text-[11px] text-terracotta-400 font-medium">
                <ShieldCheck size={12} />
                <span>{isRtl ? 'لوحة الإدارة' : 'Admin Command'}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={isRtl ? 'إغلاق القائمة' : 'Close sidebar'}
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-start transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#1C222B] text-white shadow-sm ring-1 ring-white/10'
                    : 'text-gray-400 hover:text-gray-100 hover:bg-[#1C222B]/60'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 ltr:left-0 rtl:right-0 w-1 rounded-full bg-terracotta-500"
                  />
                )}
                <span className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-terracotta-600/20 text-terracotta-400'
                        : 'bg-white/5 text-gray-400'
                    }`}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="text-[10px] font-mono text-gray-500 leading-none mb-1">
                      {item.code}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold truncate">
                      {isRtl ? item.labelAr : item.labelEn}
                    </span>
                  </span>
                </span>
                {renderBadge(item.id, isActive)}
              </button>
            );
          })}
        </nav>

        {/* Footer Controls */}
        <div className="p-4 border-t border-white/10 space-y-3 bg-[#11151B]">
          {sessionEmail && (
            <div className="px-3 py-2 rounded-xl bg-[#1C222B] border border-white/5">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                {isRtl ? 'المسؤول النشط' : 'Signed In As'}
              </div>
              <div className="text-xs font-medium text-gray-200 truncate mt-0.5" dir="ltr">
                {sessionEmail}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onSwitchLanguage(isRtl ? 'en' : 'ar');
                onCloseMobile();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1C222B] hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-colors cursor-pointer"
            >
              <Globe size={14} className="text-terracotta-400" />
              <span>{isRtl ? 'EN' : 'عربي'}</span>
            </button>

            <Link
              to={`/${language}`}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1C222B] hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-colors"
            >
              <ExternalLink size={14} className="text-terracotta-400" />
              <span>{isRtl ? 'الموقع' : 'View Site'}</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-bold text-rose-200 transition-colors cursor-pointer"
          >
            <LogOut size={15} />
            <span>{isRtl ? 'تسجيل الخروج' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
