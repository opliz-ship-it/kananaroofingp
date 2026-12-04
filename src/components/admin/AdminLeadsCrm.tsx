import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  Inbox,
  Layers,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';
import {
  buildWhatsAppHref,
  deleteLeadInquiry,
  normalizeWhatsAppPhone,
  updateLeadInquiry,
  type InquirySource,
  type InquiryStatusValue,
  type QuoteInquiryRow,
} from '../../lib/supabase';
import AdminDrawer from './AdminDrawer';

export interface AdminLeadsCrmProps {
  language: SiteLang;
  accessToken: string;
  leads: QuoteInquiryRow[];
  onRefreshAll: (options?: { silent?: boolean }) => Promise<void | boolean>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const STATUS_OPTIONS: InquiryStatusValue[] = ['new', 'reviewed', 'quoted', 'closed'];
const SOURCE_OPTIONS: Array<'all' | InquirySource> = ['all', 'quote_modal', 'contact_form'];

const STATUS_META: Record<
  InquiryStatusValue,
  {
    labelAr: string;
    labelEn: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  new: {
    labelAr: 'جديد',
    labelEn: 'New',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  reviewed: {
    labelAr: 'تمت المراجعة',
    labelEn: 'Reviewed',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  quoted: {
    labelAr: 'تم التسعير',
    labelEn: 'Quoted',
    badgeClass: 'bg-terracotta-50 text-terracotta-800 border-terracotta-200',
    dotClass: 'bg-terracotta-500',
  },
  closed: {
    labelAr: 'مغلق',
    labelEn: 'Closed',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
};

const CSV_HEADERS: Array<keyof QuoteInquiryRow> = [
  'id',
  'created_at',
  'source',
  'status',
  'name',
  'company',
  'phone',
  'whatsapp',
  'email',
  'governorate',
  'project_type',
  'product',
  'quantity',
  'dimensions',
  'thickness',
  'color',
  'notes',
  'admin_notes',
  'updated_at',
];

function sanitizeCsvCell(raw: string | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  const text = String(raw);
  const neutralized =
    /^[=+\-@\t\r]/.test(text) || /^\s+[=+\-@]/.test(text) ? `'${text}` : text;

  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Serializes CRM quote/contact inquiries to UTF-8 BOM CSV with RFC-4180 quoting
 * and spreadsheet formula-injection neutralization.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function buildLeadsCsv(leads: QuoteInquiryRow[]): string {
  const headerLine = CSV_HEADERS.join(',');
  const dataLines = leads.map((lead) =>
    CSV_HEADERS.map((key) => sanitizeCsvCell(lead[key])).join(','),
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\n')}`;
}

function normalizeSearchText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

/**
 * Filters leads by status, inquiry source, and case-insensitive AR/EN text search.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function filterLeads(
  leads: QuoteInquiryRow[],
  query: string,
  statusFilter: 'all' | InquiryStatusValue,
  sourceFilter: 'all' | InquirySource,
): QuoteInquiryRow[] {
  const normalizedQuery = normalizeSearchText(query);

  return leads.filter((lead) => {
    if (statusFilter !== 'all' && lead.status !== statusFilter) {
      return false;
    }
    if (sourceFilter !== 'all' && lead.source !== sourceFilter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    const searchableFields = [
      lead.name,
      lead.company,
      lead.phone,
      lead.whatsapp,
      lead.email,
      lead.governorate,
      lead.project_type,
      lead.product,
      lead.notes,
      lead.admin_notes,
    ];

    return searchableFields.some(
      (value) =>
        typeof value === 'string' && normalizeSearchText(value).includes(normalizedQuery),
    );
  });
}

function formatLeadDate(iso: string, isRtl: boolean, includeTime = false): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  if (includeTime) {
    return parsed.toLocaleString(isRtl ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return parsed.toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function buildLeadReplyCopy(lead: QuoteInquiryRow, isRtl: boolean): string {
  const itemHint = lead.product || lead.project_type;
  if (isRtl) {
    return `أهلاً أ/ ${lead.name}، معك فريق المبيعات الفنية في كنانة رووف بخصوص طلبك${itemHint ? ` (${itemHint})` : ''}. يسعدنا متابعة التفاصيل وتقديم عرض السعر المناسب.`;
  }
  return `Hello ${lead.name}, this is the Kanana Roof technical sales team following up on your inquiry${itemHint ? ` (${itemHint})` : ''}. Let us know if you would like a detailed quotation.`;
}

const AdminLeadsCrm: React.FC<AdminLeadsCrmProps> = ({
  language,
  accessToken,
  leads,
  onRefreshAll,
  onNotify,
}) => {
  const isRtl = language === 'ar';

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatusValue>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | InquirySource>('all');

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<InquiryStatusValue>('new');
  const [draftAdminNotes, setDraftAdminNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const selectedLead = useMemo(
    () => (selectedLeadId ? leads.find((item) => item.id === selectedLeadId) ?? null : null),
    [leads, selectedLeadId],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | InquiryStatusValue, number> = {
      all: 0,
      new: 0,
      reviewed: 0,
      quoted: 0,
      closed: 0,
    };
    for (const lead of leads) {
      if (sourceFilter !== 'all' && lead.source !== sourceFilter) continue;
      counts.all += 1;
      counts[lead.status] += 1;
    }
    return counts;
  }, [leads, sourceFilter]);

  const filteredLeads = useMemo(
    () => filterLeads(leads, query, statusFilter, sourceFilter),
    [leads, query, statusFilter, sourceFilter],
  );

  const openLeadDrawer = (lead: QuoteInquiryRow) => {
    setSelectedLeadId(lead.id);
    setDraftStatus(lead.status);
    setDraftAdminNotes(lead.admin_notes ?? '');
    setConfirmDeleteId(null);
    setDrawerError(null);
  };

  const closeLeadDrawer = () => {
    if (isSaving || isDeleting) return;
    setSelectedLeadId(null);
    setConfirmDeleteId(null);
    setDrawerError(null);
  };

  const handleResetFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setSourceFilter('all');
  };

  const handleExportCsv = () => {
    if (filteredLeads.length === 0) return;
    const csv = buildLeadsCsv(filteredLeads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `kanana-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onNotify(
        'success',
        isRtl
          ? `تم تصدير ${filteredLeads.length} طلب إلى ملف CSV.`
          : `Exported ${filteredLeads.length} lead(s) to CSV.`,
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleSaveLead = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedLead || isSaving || isDeleting) return;

    setDrawerError(null);
    setIsSaving(true);
    try {
      const trimmedNotes = draftAdminNotes.trim();
      const result = await updateLeadInquiry(accessToken, selectedLead.id, {
        status: draftStatus,
        admin_notes: trimmedNotes ? trimmedNotes : null,
      });

      if (!result.ok) {
        const msg =
          result.error ||
          (isRtl ? 'تعذر حفظ تحديثات الطلب.' : 'Failed to update lead inquiry.');
        setDrawerError(msg);
        onNotify('error', msg);
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      setSelectedLeadId(null);
      setConfirmDeleteId(null);
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم حفظ حالة الطلب والملاحظات بنجاح.' : 'Lead inquiry saved successfully.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedLead || isDeleting || isSaving) return;
    if (confirmDeleteId !== selectedLead.id) {
      setConfirmDeleteId(selectedLead.id);
      return;
    }

    setDrawerError(null);
    setIsDeleting(true);
    try {
      const result = await deleteLeadInquiry(accessToken, selectedLead.id);
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حذف الطلب.' : 'Failed to delete lead inquiry.');
        setDrawerError(msg);
        onNotify('error', msg);
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      setSelectedLeadId(null);
      setConfirmDeleteId(null);
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم حذف الطلب نهائياً.' : 'Lead inquiry deleted permanently.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const renderSourceBadge = (source: InquirySource) => {
    const isQuote = source === 'quote_modal';
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
          isQuote
            ? 'bg-slate-100 text-slate-700 border-slate-200'
            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
        }`}
      >
        {isQuote
          ? isRtl
            ? 'طلب عرض سعر'
            : 'Quote Modal'
          : isRtl
            ? 'نموذج تواصل'
            : 'Contact Form'}
      </span>
    );
  };

  const renderStatusBadge = (status: InquiryStatusValue) => {
    const meta = STATUS_META[status];
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
        <span>{isRtl ? meta.labelAr : meta.labelEn}</span>
      </span>
    );
  };

  const selectedWaPhone = (() => {
    if (!selectedLead) return '';
    const waCandidate = selectedLead.whatsapp?.trim() ?? '';
    if (waCandidate && normalizeWhatsAppPhone(waCandidate).length >= 7) {
      return waCandidate;
    }
    const phoneCandidate = selectedLead.phone.trim();
    return normalizeWhatsAppPhone(phoneCandidate).length >= 7 ? phoneCandidate : '';
  })();
  const selectedWaHref =
    selectedLead && selectedWaPhone
      ? buildWhatsAppHref(selectedWaPhone, buildLeadReplyCopy(selectedLead, isRtl))
      : '';

  const selectedTelDigits = (() => {
    if (!selectedLead) return '';
    const trimmed = selectedLead.phone.trim();
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length < 7) return '';
    return `${trimmed.startsWith('+') ? '+' : ''}${digitsOnly}`;
  })();

  const selectedEmail =
    selectedLead?.email &&
    /^[^\s<>?&#/\\]+@[^\s<>?&#/\\]+\.[^\s<>?&#/\\]+$/.test(selectedLead.email.trim())
      ? selectedLead.email.trim()
      : '';

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar Card */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', ...STATUS_OPTIONS] as const).map((statusKey) => {
              const isActive = statusFilter === statusKey;
              const label =
                statusKey === 'all'
                  ? isRtl
                    ? 'الكل'
                    : 'All'
                  : isRtl
                    ? STATUS_META[statusKey].labelAr
                    : STATUS_META[statusKey].labelEn;
              return (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setStatusFilter(statusKey)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#14181F] text-white shadow-xs'
                      : 'bg-[#F6F7F9] text-gray-700 hover:bg-gray-200/70 border border-gray-200'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      isActive ? 'bg-terracotta-500 text-white' : 'bg-white text-gray-600'
                    }`}
                  >
                    {statusCounts[statusKey]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Export CSV Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={filteredLeads.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>
                {isRtl
                  ? `تصدير CSV (${filteredLeads.length})`
                  : `Export CSV (${filteredLeads.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Search + Source Filter Row */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={isRtl ? 'بحث في الطلبات' : 'Search leads'}
              placeholder={
                isRtl
                  ? 'ابحث بالاسم، الشركة، الهاتف، المحافظة، المنتج، أو الملاحظات...'
                  : 'Search name, company, phone, governorate, product, notes...'
              }
              className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-9 rtl:pr-10 rtl:pl-9 text-xs sm:text-sm text-[#1E232A] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={isRtl ? 'مسح البحث' : 'Clear search'}
                className="absolute top-1/2 -translate-y-1/2 ltr:right-2.5 rtl:left-2.5 p-1 rounded-md text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {SOURCE_OPTIONS.map((sourceKey) => {
              const isActive = sourceFilter === sourceKey;
              const label =
                sourceKey === 'all'
                  ? isRtl
                    ? 'كل المصادر'
                    : 'All Sources'
                  : sourceKey === 'quote_modal'
                    ? isRtl
                      ? 'طلب عرض سعر'
                      : 'Quote Modal'
                    : isRtl
                      ? 'نموذج التواصل'
                      : 'Contact Form';
              return (
                <button
                  key={sourceKey}
                  type="button"
                  onClick={() => setSourceFilter(sourceKey)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-terracotta-50 border-terracotta-300 text-terracotta-800'
                      : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty States or Lead Table/Card List */}
      {leads.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-[#F6F7F9] border border-gray-200 text-gray-400 flex items-center justify-center mx-auto">
            <Inbox size={24} />
          </div>
          <h3 className="text-base font-extrabold text-[#1E232A]">
            {isRtl ? 'لا توجد طلبات واردة حتى الآن' : 'No quote or contact inquiries yet'}
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
            {isRtl
              ? 'ستظهر هنا تلقائياً جميع طلبات عروض الأسعار ورسائل نموذج التواصل فور إرسالها من الموقع.'
              : 'New submissions from the website quote modal and contact form will appear here automatically.'}
          </p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center space-y-3 shadow-2xs">
          <p className="text-sm font-bold text-[#1E232A]">
            {isRtl ? 'لا توجد طلبات مطابقة لمعايير البحث الحالية' : 'No inquiries match your current filters'}
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-100 text-xs font-bold text-gray-700 transition-colors cursor-pointer"
          >
            <X size={14} />
            <span>{isRtl ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs overflow-hidden">
          {/* Desktop Grid Table Header */}
          <div className="hidden md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.15fr)_minmax(0,1.4fr)_110px_125px_120px] gap-4 px-5 py-3 bg-[#F6F7F9] border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
            <div>{isRtl ? 'العميل والشركة' : 'Lead & Company'}</div>
            <div>{isRtl ? 'بيانات التواصل' : 'Contact'}</div>
            <div>{isRtl ? 'المواصفات والكمية' : 'Project & Specs'}</div>
            <div>{isRtl ? 'التاريخ' : 'Date'}</div>
            <div>{isRtl ? 'الحالة' : 'Status'}</div>
            <div className="text-end">{isRtl ? 'إجراء' : 'Action'}</div>
          </div>

          <div className="divide-y divide-gray-100">
            {filteredLeads.map((lead) => {
              const specsSummary = [
                lead.product || lead.project_type,
                lead.thickness,
                lead.color,
                lead.quantity,
              ]
                .filter((part): part is string => Boolean(part && part.trim()))
                .join(' · ');

              return (
                <div
                  key={lead.id}
                  className="grid grid-cols-1 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.15fr)_minmax(0,1.4fr)_110px_125px_120px] gap-3 md:gap-4 items-center px-4 sm:px-5 py-4 hover:bg-gray-50/70 transition-colors"
                >
                  {/* Lead & Company */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#1E232A] truncate">
                        {lead.name}
                      </span>
                      {renderSourceBadge(lead.source)}
                    </div>
                    {lead.company && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-600 truncate">
                        <Building2 size={13} className="text-gray-400 shrink-0" />
                        <span className="truncate">{lead.company}</span>
                      </div>
                    )}
                    {lead.governorate && (
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-500 truncate">
                        <MapPin size={12} className="text-gray-400 shrink-0" />
                        <span className="truncate">{lead.governorate}</span>
                      </div>
                    )}
                  </div>

                  {/* Contact */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E232A]">
                      <Phone size={13} className="text-terracotta-600 shrink-0" />
                      <span dir="ltr" className="truncate tabular-nums">{lead.phone}</span>
                    </div>
                    {lead.email && (
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-500 truncate">
                        <Mail size={12} className="text-gray-400 shrink-0" />
                        <span dir="ltr" className="truncate">{lead.email}</span>
                      </div>
                    )}
                  </div>

                  {/* Specs */}
                  <div className="min-w-0 space-y-1">
                    {specsSummary ? (
                      <p className="text-xs font-medium text-gray-700 line-clamp-2">{specsSummary}</p>
                    ) : (
                      <span className="text-xs text-gray-400">
                        {isRtl ? 'استفسار عام' : 'General inquiry'}
                      </span>
                    )}
                    {lead.admin_notes && (
                      <p className="text-[11px] text-terracotta-700 bg-terracotta-50/70 px-2 py-0.5 rounded-md truncate">
                        {lead.admin_notes}
                      </p>
                    )}
                  </div>

                  {/* Date */}
                  <div className="flex items-center gap-1.5 text-xs text-gray-500 tabular-nums">
                    <Calendar size={13} className="text-gray-400 md:hidden shrink-0" />
                    <span>{formatLeadDate(lead.created_at, isRtl)}</span>
                  </div>

                  {/* Status */}
                  <div>{renderStatusBadge(lead.status)}</div>

                  {/* Action */}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      data-testid={`inspect-lead-${lead.id}`}
                      onClick={() => openLeadDrawer(lead)}
                      className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-700 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer"
                    >
                      <span>{isRtl ? 'معاينة' : 'Inspect'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Slide-Over Lead Inspection Drawer */}
      <AdminDrawer
        isOpen={Boolean(selectedLead)}
        onClose={closeLeadDrawer}
        title={
          selectedLead
            ? selectedLead.name
            : isRtl
              ? 'تفاصيل الطلب'
              : 'Lead Inquiry Details'
        }
        subtitle={
          selectedLead
            ? `${selectedLead.company ? `${selectedLead.company} · ` : ''}${formatLeadDate(selectedLead.created_at, isRtl, true)}`
            : undefined
        }
        closeAriaLabel={isRtl ? 'إغلاق نافذة الطلب' : 'Close lead drawer'}
        footer={
          selectedLead ? (
            <div className="space-y-3">
              {confirmDeleteId === selectedLead.id && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <span className="font-semibold">
                    {isRtl
                      ? 'سيتم حذف هذا الطلب نهائياً من قاعدة البيانات.'
                      : 'This inquiry will be permanently removed.'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 cursor-pointer"
                    >
                      {isRtl ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleConfirmDelete()}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-60"
                    >
                      {isDeleting && <Loader2 size={13} className="animate-spin" />}
                      <span>{isRtl ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {confirmDeleteId !== selectedLead.id ? (
                  <button
                    type="button"
                    disabled={isSaving || isDeleting}
                    onClick={() => setConfirmDeleteId(selectedLead.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    <span>{isRtl ? 'حذف الطلب' : 'Delete Lead'}</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving || isDeleting}
                    onClick={closeLeadDrawer}
                    className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer disabled:opacity-50"
                  >
                    {isRtl ? 'إغلاق' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    form="admin-lead-edit-form"
                    disabled={isSaving || isDeleting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isSaving ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{isRtl ? 'حفظ التغييرات' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : undefined
        }
      >
        {selectedLead && (
          <form
            id="admin-lead-edit-form"
            onSubmit={(e) => void handleSaveLead(e)}
            className="space-y-5"
          >
            {drawerError && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
              >
                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                <span>{drawerError}</span>
              </div>
            )}

            {/* Quick Reply Channels */}
            <div className="flex flex-wrap items-center gap-2">
              {selectedWaHref ? (
                <a
                  data-testid="lead-whatsapp-reply"
                  href={selectedWaHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-colors"
                >
                  <MessageCircle size={15} />
                  <span>{isRtl ? 'رد فوري عبر واتساب' : 'Reply on WhatsApp'}</span>
                  <ExternalLink size={13} />
                </a>
              ) : (
                <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100 text-gray-400 text-xs font-semibold">
                  <MessageCircle size={14} />
                  <span>{isRtl ? 'لا يوجد رقم واتساب صالح' : 'No valid WhatsApp phone'}</span>
                </span>
              )}

              {selectedTelDigits && (
                <a
                  href={`tel:${selectedTelDigits}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 transition-colors"
                >
                  <Phone size={14} className="text-terracotta-600" />
                  <span dir="ltr">{selectedLead.phone}</span>
                </a>
              )}

              {selectedEmail && (
                <a
                  href={`mailto:${selectedEmail}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 transition-colors"
                >
                  <Mail size={14} className="text-terracotta-600" />
                  <span dir="ltr">{selectedEmail}</span>
                </a>
              )}
            </div>

            {/* Contact & Technical Specifications Card */}
            <div className="rounded-2xl border border-gray-200 bg-[#F6F7F9] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  {isRtl ? 'تفاصيل العميل والمشروع' : 'Customer & Project Specs'}
                </span>
                {renderSourceBadge(selectedLead.source)}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] text-gray-500 flex items-center gap-1">
                    <User size={12} />
                    <span>{isRtl ? 'الاسم' : 'Name'}</span>
                  </div>
                  <div className="font-bold text-[#1E232A] mt-0.5">{selectedLead.name}</div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] text-gray-500 flex items-center gap-1">
                    <Building2 size={12} />
                    <span>{isRtl ? 'الشركة / المصنع' : 'Company'}</span>
                  </div>
                  <div className="font-bold text-[#1E232A] mt-0.5">
                    {selectedLead.company || '—'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] text-gray-500 flex items-center gap-1">
                    <MapPin size={12} />
                    <span>{isRtl ? 'المحافظة / الموقع' : 'Governorate'}</span>
                  </div>
                  <div className="font-bold text-[#1E232A] mt-0.5">
                    {selectedLead.governorate || '—'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] text-gray-500 flex items-center gap-1">
                    <Layers size={12} />
                    <span>{isRtl ? 'نوع المشروع / المنتج' : 'Project / Product'}</span>
                  </div>
                  <div className="font-bold text-[#1E232A] mt-0.5">
                    {[selectedLead.project_type, selectedLead.product]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] text-gray-500">
                    {isRtl ? 'السماكة واللون' : 'Thickness & Color'}
                  </div>
                  <div className="font-bold text-[#1E232A] mt-0.5">
                    {[selectedLead.thickness, selectedLead.color].filter(Boolean).join(' · ') ||
                      '—'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] text-gray-500">
                    {isRtl ? 'الكمية والأبعاد' : 'Quantity & Dimensions'}
                  </div>
                  <div className="font-bold text-[#1E232A] mt-0.5">
                    {[selectedLead.quantity, selectedLead.dimensions]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </div>
                </div>
              </div>

              {selectedLead.notes && (
                <div className="bg-white rounded-xl p-3 border border-gray-200/70">
                  <div className="text-[11px] font-semibold text-gray-500 mb-1">
                    {isRtl ? 'ملاحظات العميل' : 'Customer Notes'}
                  </div>
                  <p className="text-xs text-[#1E232A] whitespace-pre-wrap leading-relaxed">
                    {selectedLead.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Editable CRM Status & Internal Admin Notes */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="lead-drawer-status"
                  className="block text-xs font-bold text-[#1E232A] mb-1.5"
                >
                  {isRtl ? 'حالة الطلب (Lead Status)' : 'Lead Status'}
                </label>
                <select
                  id="lead-drawer-status"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as InquiryStatusValue)}
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E232A]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {isRtl ? STATUS_META[opt].labelAr : STATUS_META[opt].labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="lead-drawer-notes"
                  className="block text-xs font-bold text-[#1E232A] mb-1.5"
                >
                  {isRtl ? 'ملاحظات المتابعة الداخلية' : 'Internal Notes'}
                </label>
                <textarea
                  id="lead-drawer-notes"
                  rows={4}
                  value={draftAdminNotes}
                  onChange={(e) => setDraftAdminNotes(e.target.value)}
                  placeholder={
                    isRtl
                      ? 'سجل تفاصيل المكالمة، العرض المرسل، أو موعد المتابعة القادم...'
                      : 'Record call outcome, quoted pricing tier, or next follow-up...'
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A] leading-relaxed"
                />
              </div>
            </div>
          </form>
        )}
      </AdminDrawer>
    </div>
  );
};

export default AdminLeadsCrm;
