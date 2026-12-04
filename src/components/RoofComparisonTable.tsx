import React from 'react';
import { CheckCircle2, XCircle, ShieldCheck, Calculator } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useQuote } from '../context/QuoteContext';

interface ComparisonRow {
  id: string;
  criterionAr: string;
  criterionEn: string;
  kananaAr: string;
  kananaEn: string;
  steelAr: string;
  steelEn: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    id: 'composition',
    criterionAr: 'الخامة والتكوين الهندسي',
    criterionEn: 'Material Composition',
    kananaAr: 'خام UPVC بيور 100% خالٍ من الريسيكل في جسم واحد + غلاف حماية ASA',
    kananaEn: '100% Virgin Recycle-Free Single-Body UPVC + ASA Surface Shield',
    steelAr: 'صاج معدني مجلفن أو مدهون معرض للخدش وتقشر الطلاء',
    steelEn: 'Galvanized / painted sheet metal prone to surface scratches & peeling',
  },
  {
    id: 'corrosion',
    criterionAr: 'مقاومة الصدأ والأحماض والأمونيا',
    criterionEn: 'Corrosion, Ammonia & Acids',
    kananaAr: 'مقاومة 100% للأحماض والقلويات والأملاح وغاز الأمونيا (لا يصدأ نهائياً)',
    kananaEn: '100% Immune to Acids, Alkalis, Salt & Ammonia (Zero Rust)',
    steelAr: 'يصدأ ويتآكل سريعاً مع الرطوبة، الأملاح الساحلية، وأبخرة الأمونيا',
    steelEn: 'Rusts & corrodes rapidly under humidity, coastal salt, and ammonia fumes',
  },
  {
    id: 'thermal',
    criterionAr: 'العزل الحراري ومعامل التوصيل',
    criterionEn: 'Thermal Insulation & Conductivity',
    kananaAr: 'معامل توصيل 0.14 W/m.K — خفض 28.54% (ASTM C1363) وأبرد بـ 8–10°م',
    kananaEn: '0.14 W/m.K — ASTM C1363 28.54% heat reduction (8–10°C cooler indoors)',
    steelAr: 'موصل عالٍ للحرارة — ينقل حرارة الصيف القاسية مباشرة داخل المبنى',
    steelEn: 'High thermal conductivity — radiates intense summer heat indoors',
  },
  {
    id: 'acoustic',
    criterionAr: 'العزل الصوتي لضجيج الأمطار',
    criterionEn: 'Acoustic Rain Noise Reduction',
    kananaAr: '21.86 ديسيبل معتمدة (ASTM E90) — خفض يصل إلى 30 ديسيبل',
    kananaEn: '21.86 dB certified (ASTM E90) — up to 30 dB storm noise reduction',
    steelAr: 'يضخم ضوضاء الأمطار الغزيرة والبرد والرياح مما يربك المصانع والمزارع',
    steelEn: 'Amplifies deafening rain, hail, and wind noise across hangars & barns',
  },
  {
    id: 'fire',
    criterionAr: 'أمان الحريق ومقاومة الاشتعال',
    criterionEn: 'Fire Safety Rating',
    kananaAr: 'معتمد UL 94 فئة B1 — ذاتي الإطفاء (لا ينتج قطرات مشتعلة)',
    kananaEn: 'UL 94 Class B1 Self-Extinguishing (Zero flaming droplets)',
    steelAr: 'معدن غير مشتعل لكنه ينقل الحرارة الشديدة ويشكل خطراً كهربائياً',
    steelEn: 'Non-combustible base, yet conducts severe heat and electrical current',
  },
  {
    id: 'weight-lengths',
    criterionAr: 'الوزن الهندسي والعرض والأطوال',
    criterionEn: 'Structural Weight & Sheet Lengths',
    kananaAr: '3.2–5.5 كجم/م²، عرض صافي 1050 مم (كلي 1130 مم)، أطوال حتى 12 م',
    kananaEn: '3.2–5.5 kg/m², 1050 mm net width (1130 mm total), custom lengths up to 12m',
    steelAr: 'حمل ميت أعلى على الهياكل المعدنية مع وصلات عرضية أكثر للتسريب',
    steelEn: 'Heavier structural load and shorter panels requiring more leak-prone joints',
  },
  {
    id: 'warranty',
    criterionAr: 'الضمان وتكلفة الصيانة',
    criterionEn: 'Warranty & Lifecycle Cost',
    kananaAr: 'ضمان مصنعي رسمي موثق لمدة 10 سنوات بدون دهانات أو صيانة دورية',
    kananaEn: 'Official 10-Year Certified Factory Warranty with zero repainting cycle',
    steelAr: 'دورة دهان وعزل أقصر مع تكاليف صيانة واستبدال متكررة بسبب الصدأ',
    steelEn: 'Shorter paint/rust lifecycle requiring recurring maintenance & replacement',
  },
];

/**
 * Bilingual comparison matrix contrasting Kanana Virgin UPVC + ASA sheets against
 * traditional corrugated metal steel across 7 verified engineering dimensions.
 */
const RoofComparisonTable: React.FC = () => {
  const { language } = useLanguage();
  const { openQuoteModal } = useQuote();
  const isRTL = language === 'ar';

  return (
    <section
      id="comparison"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="py-20 sm:py-24 bg-industrial-light border-b border-gray-200/80"
    >
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-14">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terracotta-700 bg-terracotta-50 border border-terracotta-200/70 px-3.5 py-1.5 rounded-full mb-3">
            <ShieldCheck size={14} />
            <span>
              {isRTL ? 'مقارنة هندسية موثقة' : 'Verified Engineering Comparison'}
            </span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-industrial-gray mb-4">
            {isRTL
              ? 'لماذا يتفوق UPVC كنانة بيور على الصاج المعرج التقليدي؟'
              : 'Kanana Virgin UPVC + ASA vs. Traditional Corrugated Steel'}
          </h2>
          <p className="text-gray-600 text-base sm:text-lg leading-relaxed">
            {isRTL
              ? 'مقارنة فنية مباشرة مبنية على نتائج الاختبارات المعملية المعتمدة للمصانع، الهناجر، والمزارع.'
              : 'Side-by-side engineering benchmark across certified lab metrics, thermal comfort, corrosion immunity, and lifecycle value.'}
          </p>
        </div>

        {/* Desktop Semantic Comparison Table */}
        <div className="hidden md:block bg-white rounded-3xl border border-gray-200 shadow-lg overflow-hidden">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="bg-industrial-gray text-white">
                <th scope="col" className="py-5 px-6 text-sm font-extrabold w-[26%] text-start">
                  {isRTL ? 'المعيار الهندسي' : 'Engineering Criterion'}
                </th>
                <th
                  scope="col"
                  className="py-5 px-6 text-sm font-extrabold w-[40%] text-start bg-terracotta-700/95 border-x border-white/10"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-emerald-300 shrink-0" />
                    <span>
                      {isRTL
                        ? 'كنانة رووف — UPVC بيور + ASA'
                        : 'Kanana Roof — Pure Virgin UPVC + ASA'}
                    </span>
                  </div>
                </th>
                <th scope="col" className="py-5 px-6 text-sm font-bold w-[34%] text-start text-gray-200">
                  <div className="flex items-center gap-2">
                    <XCircle size={18} className="text-rose-300 shrink-0" />
                    <span>
                      {isRTL
                        ? 'الصاج المعرج / المعدني التقليدي'
                        : 'Traditional Corrugated Metal Steel'}
                    </span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {COMPARISON_ROWS.map((row, idx) => (
                <tr
                  key={row.id}
                  className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}
                >
                  <th
                    scope="row"
                    className="py-4.5 px-6 text-sm font-extrabold text-industrial-gray align-top text-start spec-card-font"
                  >
                    {isRTL ? row.criterionAr : row.criterionEn}
                  </th>
                  <td className="py-4.5 px-6 text-sm font-semibold text-gray-900 bg-terracotta-50/45 border-x border-terracotta-100/80 align-top">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2
                        size={17}
                        className="text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">
                        {isRTL ? row.kananaAr : row.kananaEn}
                      </span>
                    </div>
                  </td>
                  <td className="py-4.5 px-6 text-sm text-gray-600 align-top">
                    <div className="flex items-start gap-2.5">
                      <XCircle
                        size={17}
                        className="text-rose-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">
                        {isRTL ? row.steelAr : row.steelEn}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards (zero horizontal overflow at 390px) */}
        <div className="md:hidden space-y-4">
          {COMPARISON_ROWS.map((row) => (
            <article
              key={row.id}
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 space-y-3"
            >
              <h3 className="text-sm font-extrabold text-industrial-gray spec-card-font">
                {isRTL ? row.criterionAr : row.criterionEn}
              </h3>

              <div className="rounded-xl bg-terracotta-50/70 border border-terracotta-200/70 p-3 space-y-1">
                <div className="text-[11px] font-bold text-terracotta-700 flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  <span>
                    {isRTL ? 'كنانة رووف (UPVC بيور + ASA)' : 'Kanana Roof (Virgin UPVC + ASA)'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-gray-900 leading-relaxed">
                  {isRTL ? row.kananaAr : row.kananaEn}
                </p>
              </div>

              <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3 space-y-1">
                <div className="text-[11px] font-bold text-gray-500 flex items-center gap-1.5">
                  <XCircle size={14} className="text-rose-400 shrink-0" />
                  <span>{isRTL ? 'الصاج المعرج التقليدي' : 'Traditional Corrugated Steel'}</span>
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {isRTL ? row.steelAr : row.steelEn}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => openQuoteModal()}
            className="inline-flex items-center justify-center gap-2 bg-industrial-gray hover:bg-gray-800 text-white font-bold px-7 py-3.5 rounded-xl shadow-md transition-all cursor-pointer text-sm"
          >
            <Calculator size={18} className="text-terracotta-400" />
            <span>
              {isRTL
                ? 'استبدل الصاج القديم الآن — اطلب عرض سعر'
                : 'Upgrade from Corrugated Steel — Request a Quote'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default RoofComparisonTable;
