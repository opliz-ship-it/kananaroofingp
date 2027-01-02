import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';
import { fetchVisitStats, type VisitCount, type VisitStats } from '../../lib/supabase';

const DAYS_LOADED = 30;
const DAYS_IN_CHART = 14;

type Label = { ar: string; en: string };

const SOURCES: Record<string, Label> = {
  qr_or_typed: { ar: 'QR أو كتابة العنوان', en: 'QR or typed address' },
  direct: { ar: 'لينك مباشر (واتساب غالباً)', en: 'Direct link (often WhatsApp)' },
  facebook: { ar: 'فيسبوك', en: 'Facebook' },
  instagram: { ar: 'إنستجرام', en: 'Instagram' },
  google: { ar: 'جوجل', en: 'Google' },
  whatsapp: { ar: 'واتساب', en: 'WhatsApp' },
  x: { ar: 'إكس (تويتر)', en: 'X (Twitter)' },
  other: { ar: 'موقع آخر', en: 'Another site' },
};

const DEVICES: Record<string, Label> = {
  phone: { ar: 'موبايل', en: 'Phone' },
  tablet: { ar: 'تابلت', en: 'Tablet' },
  computer: { ar: 'كمبيوتر', en: 'Computer' },
};

const PAGES: Record<string, Label> = {
  '': { ar: 'الرئيسية', en: 'Home' },
  '/about': { ar: 'من نحن', en: 'About' },
  '/services': { ar: 'الخدمات', en: 'Services' },
  '/projects': { ar: 'المشاريع', en: 'Projects' },
  '/contact': { ar: 'تواصل معنا', en: 'Contact' },
};

function pageLabel(path: string, lang: SiteLang): string {
  if (path === '/') return lang === 'ar' ? 'الرئيسية (من العنوان المباشر)' : 'Home (from the bare address)';
  if (path === '/404') return lang === 'ar' ? 'رابط غير موجود' : 'Wrong address';
  const name = PAGES[path.slice(3)]?.[lang] ?? path;
  return path.startsWith('/en') ? `${name} (${lang === 'ar' ? 'إنجليزي' : 'English'})` : name;
}

function sumVisitors(days: VisitStats['days']): number {
  return days.reduce((total, d) => total + d.visitors, 0);
}

interface AdminVisitorsProps {
  language: SiteLang;
  accessToken: string;
  /** Changes whenever the admin page syncs, so that these figures are read again too. */
  refreshKey: number;
  onRefreshAll: (options?: { silent?: boolean }) => Promise<boolean>;
}

const AdminVisitors: React.FC<AdminVisitorsProps> = ({ language, accessToken, refreshKey, onRefreshAll }) => {
  const isRtl = language === 'ar';
  const [stats, setStats] = useState<VisitStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchVisitStats(accessToken, DAYS_LOADED).then((next) => {
      if (!active) return;
      if (next) setStats(next);
      setFailed(next === null);
    });
    return () => {
      active = false;
    };
  }, [accessToken, refreshKey]);

  if (failed) {
    return (
      <div role="alert" className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-4">
        <AlertCircle size={26} className="mx-auto text-rose-600" />
        <p className="text-sm font-semibold text-[#1E232A]">
          {isRtl ? 'تعذر تحميل أرقام الزوار.' : 'The visitor figures could not be loaded.'}
        </p>
        <button
          type="button"
          onClick={() => void onRefreshAll()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-700 text-white text-sm font-bold transition-colors cursor-pointer"
        >
          <RefreshCw size={15} />
          <span>{isRtl ? 'إعادة المحاولة' : 'Try again'}</span>
        </button>
      </div>
    );
  }

  if (!stats) {
    return (
      <div role="status" className="bg-white border border-[#E5E7EB] rounded-2xl p-10 flex justify-center">
        <Loader2 size={26} className="animate-spin text-terracotta-600" />
        <span className="sr-only">{isRtl ? 'جاري تحميل أرقام الزوار' : 'Loading the visitor figures'}</span>
      </div>
    );
  }

  const number = new Intl.NumberFormat('en-US');
  const dayName = new Intl.DateTimeFormat(isRtl ? 'ar-EG-u-nu-latn' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const formatDay = (day: string) => dayName.format(new Date(`${day}T00:00:00Z`));

  const month = stats.days.slice(-DAYS_LOADED);
  const chartDays = stats.days.slice(-DAYS_IN_CHART);
  const highest = Math.max(1, ...chartDays.map((d) => d.visitors));
  const highestIndex = chartDays.findIndex((d) => d.visitors === highest);
  const isEmpty = sumVisitors(month) === 0;

  const tiles = [
    { id: 'today', label: { ar: 'اليوم', en: 'Today' }, value: sumVisitors(stats.days.slice(-1)) },
    { id: 'yesterday', label: { ar: 'أمس', en: 'Yesterday' }, value: sumVisitors(stats.days.slice(-2, -1)) },
    { id: 'week', label: { ar: 'آخر 7 أيام', en: 'Last 7 days' }, value: sumVisitors(stats.days.slice(-7)) },
    { id: 'month', label: { ar: 'آخر 30 يوماً', en: 'Last 30 days' }, value: sumVisitors(month) },
  ];

  const renderList = (title: string, rows: VisitCount[], labelOf: (key: string) => string) => {
    const top = Math.max(1, ...rows.map((r) => r.visitors));
    return (
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6">
        <h3 className="text-sm font-bold text-[#1E232A] mb-4">{title}</h3>
        <ul className="space-y-3.5">
          {rows.slice(0, 8).map((row) => (
            <li key={row.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm mb-1.5">
                <span className="text-gray-700">{labelOf(row.key)}</span>
                <span className="font-bold text-[#1E232A] tabular-nums">{number.format(row.visitors)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-terracotta-50" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-terracotta-600"
                  style={{ width: `${Math.max(2, (row.visitors / top) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div data-testid="admin-visitors" className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {tiles.map((tile) => (
          <div key={tile.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-gray-500 font-medium">{tile.label[language]}</div>
            <div data-testid={`visits-${tile.id}`} className="text-3xl sm:text-4xl font-bold text-[#1E232A] mt-1">
              {number.format(tile.value)}
            </div>
          </div>
        ))}
      </div>

      {isEmpty ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center">
          <p className="text-sm font-bold text-[#1E232A]">{isRtl ? 'لا توجد زيارات بعد' : 'No visits yet'}</p>
          <p className="text-sm text-gray-500 mt-1">
            {isRtl ? 'يبدأ العد من أول زائر يفتح الموقع.' : 'Counting starts with the first visitor.'}
          </p>
        </div>
      ) : (
        <>
          <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6">
            <h3 className="text-sm font-bold text-[#1E232A] mb-5">
              {isRtl ? `الزوار كل يوم، آخر ${DAYS_IN_CHART} يوماً` : `Visitors per day, last ${DAYS_IN_CHART} days`}
            </h3>
            <div className="flex items-end h-48 border-b border-gray-200" aria-hidden="true">
              {chartDays.map((d, i) => {
                const isLabelled = d.visitors > 0 && (i === chartDays.length - 1 || i === highestIndex);
                return (
                  <div key={d.day} className="group relative flex-1 h-full flex flex-col justify-end items-center">
                    <div className="pointer-events-none absolute bottom-full mb-1 z-10 hidden group-hover:block whitespace-nowrap rounded-lg bg-[#14181F] text-white text-xs px-2.5 py-1.5">
                      {formatDay(d.day)}: {number.format(d.visitors)}
                    </div>
                    {isLabelled && (
                      <span className="text-xs font-bold text-[#1E232A] mb-1">{number.format(d.visitors)}</span>
                    )}
                    <div
                      className="w-3/5 max-w-6 rounded-t bg-terracotta-600 group-hover:bg-terracotta-700 transition-colors"
                      style={{ height: d.visitors === 0 ? 0 : `${Math.max(2, (d.visitors / highest) * 84)}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex pt-2" aria-hidden="true">
              {chartDays.map((d) => (
                <span key={d.day} className="flex-1 text-center text-[11px] text-gray-500 tabular-nums">
                  {Number(d.day.slice(8))}
                </span>
              ))}
            </div>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-gray-600 font-medium">
                {isRtl ? 'الأرقام في جدول' : 'The figures in a table'}
              </summary>
              <table className="w-full mt-3">
                <thead>
                  <tr className="text-gray-500 border-b border-gray-200">
                    <th className="py-2 text-start font-medium">{isRtl ? 'اليوم' : 'Day'}</th>
                    <th className="py-2 text-end font-medium">{isRtl ? 'الزوار' : 'Visitors'}</th>
                    <th className="py-2 text-end font-medium">{isRtl ? 'الصفحات المفتوحة' : 'Pages opened'}</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {[...chartDays].reverse().map((d) => (
                    <tr key={d.day} className="border-b border-gray-100">
                      <td className="py-2">{formatDay(d.day)}</td>
                      <td className="py-2 text-end font-bold">{number.format(d.visitors)}</td>
                      <td className="py-2 text-end">{number.format(d.views)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>

          <div className="grid gap-5 lg:grid-cols-3">
            {renderList(isRtl ? 'من أين جاءوا' : 'Where they came from', stats.sources, (k) => SOURCES[k]?.[language] ?? k)}
            {renderList(isRtl ? 'الصفحات' : 'Pages', stats.pages, (k) => pageLabel(k, language))}
            {renderList(isRtl ? 'الأجهزة' : 'Devices', stats.devices, (k) => DEVICES[k]?.[language] ?? k)}
          </div>
        </>
      )}

      <p className="text-xs text-gray-500 leading-relaxed">
        {isRtl
          ? 'الشخص الواحد يُحسب مرة في اليوم على نفس الجهاز، ويُحسب من جديد إذا عاد في يوم آخر. الأجهزة التي سجلت الدخول هنا لا تُحسب. القوائم عن آخر 30 يوماً، ولا يُحفظ أي اسم أو رقم.'
          : 'One person counts once a day per device, and again on another day. Devices that signed in here are not counted. The lists cover the last 30 days, and no name or number is stored.'}
      </p>
    </div>
  );
};

export default AdminVisitors;
