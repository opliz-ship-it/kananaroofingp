import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Info,
  Layers,
  Ruler,
  Scale,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useQuote } from '../context/QuoteContext';
import { useSiteData } from '../context/SiteDataContext';
import {
  calculateRoofEstimate,
  MAX_FACTORY_SHEET_LENGTH_M,
  SHEET_EFFECTIVE_WIDTH_MM,
  SHEET_TOTAL_WIDTH_MM,
  type RecommendedThicknessId,
} from '../utils/roofCalculator';

const PURLIN_PRESETS: Array<{
  spacingCm: number;
  labelAr: string;
  labelEn: string;
  tierAr: string;
  tierEn: string;
}> = [
  {
    spacingCm: 75,
    labelAr: '≤ 75 سم',
    labelEn: '≤ 75 cm',
    tierAr: '2.0 مم',
    tierEn: '2.0 mm',
  },
  {
    spacingCm: 100,
    labelAr: '100 سم',
    labelEn: '100 cm',
    tierAr: '2.5 مم',
    tierEn: '2.5 mm',
  },
  {
    spacingCm: 135,
    labelAr: '135 سم',
    labelEn: '135 cm',
    tierAr: '3.0 مم',
    tierEn: '3.0 mm',
  },
];

function getFallbackThicknessLabel(id: RecommendedThicknessId, isRTL: boolean): string {
  if (id === '2.0mm') {
    return isRTL
      ? '2.0 مم (قياسي — مدادات ≤75 سم)'
      : '2.0 mm (Standard — Purlins ≤75 cm)';
  }
  if (id === '2.5mm') {
    return isRTL
      ? '2.5 مم (أحمال شاقة — مدادات ≤130 سم)'
      : '2.5 mm (Heavy Duty — Purlins ≤130 cm)';
  }
  return isRTL
    ? '3.0 مم (صناعي — مدادات ≤140 سم)'
    : '3.0 mm (Industrial — Purlins ≤140 cm)';
}

/**
 * Interactive engineering estimator calculating UPVC sheet quantities, factory cut lengths
 * (up to 12 m), recommended thickness by purlin spacing, and prefilling the Quote Modal.
 */
const RoofCalculator: React.FC = () => {
  const { language } = useLanguage();
  const { openQuoteModal } = useQuote();
  const { data } = useSiteData();
  const site = data[language];
  const isRTL = language === 'ar';

  const productChoices = useMemo(() => {
    if (site.productOptions.length > 0) {
      return site.productOptions.map((item) => ({
        id: item.id,
        label: isRTL ? item.name_ar : item.name_en,
      }));
    }
    return site.quote.products.map((label, idx) => ({
      id: `product-${idx}`,
      label,
    }));
  }, [site.productOptions, site.quote.products, isRTL]);

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [widthInput, setWidthInput] = useState<string>('20');
  const [slopeLengthInput, setSlopeLengthInput] = useState<string>('10');
  const [purlinSpacingInput, setPurlinSpacingInput] = useState<string>('100');

  const activeProduct = useMemo(() => {
    const found = productChoices.find((item) => item.id === selectedProductId);
    return found ?? productChoices[0] ?? { id: 'default', label: '' };
  }, [productChoices, selectedProductId]);

  const widthMeters = widthInput.trim() === '' ? Number.NaN : Number(widthInput);
  const slopeMeters = slopeLengthInput.trim() === '' ? Number.NaN : Number(slopeLengthInput);
  const purlinCm = purlinSpacingInput.trim() === '' ? Number.NaN : Number(purlinSpacingInput);

  const estimate = useMemo(
    () =>
      calculateRoofEstimate({
        roofWidthMeters: widthMeters,
        slopeLengthMeters: slopeMeters,
        purlinSpacingCm: purlinCm,
      }),
    [widthMeters, slopeMeters, purlinCm],
  );

  const matchedThicknessChip = useMemo(
    () => site.thicknessChips.find((chip) => chip.id === estimate.recommendedThicknessId),
    [site.thicknessChips, estimate.recommendedThicknessId],
  );

  const recommendedThicknessLabel = useMemo(() => {
    if (matchedThicknessChip) {
      return isRTL ? matchedThicknessChip.label_ar : matchedThicknessChip.label_en;
    }
    const normalizedTarget = estimate.recommendedThicknessId.replace('mm', '').toLowerCase();
    const fromQuote = site.quote.thicknesses.find((opt) =>
      opt.toLowerCase().replace(/\s+/g, '').includes(normalizedTarget),
    );
    return fromQuote ?? getFallbackThicknessLabel(estimate.recommendedThicknessId, isRTL);
  }, [matchedThicknessChip, estimate.recommendedThicknessId, site.quote.thicknesses, isRTL]);

  const handleRequestQuoteFromCalculator = () => {
    if (!estimate.valid) return;

    const quantityText = isRTL
      ? `${estimate.totalSheets} لوح (~${estimate.areaSqm} م²)`
      : `${estimate.totalSheets} sheets (~${estimate.areaSqm} m²)`;

    const dimensionsText = isRTL
      ? `عرض السقف ${widthMeters} م × طول الميل ${slopeMeters} م | طول القص ${estimate.cutLengthPerSheetMeters} م (${estimate.columnsAcrossWidth} عمود × ${estimate.tiersAlongSlope} صف)`
      : `Roof ${widthMeters}m × ${slopeMeters}m slope | Sheet cut ${estimate.cutLengthPerSheetMeters}m (${estimate.columnsAcrossWidth} cols × ${estimate.tiersAlongSlope} tier${estimate.tiersAlongSlope > 1 ? 's' : ''})`;

    const advisoryNotes = [
      isRTL
        ? `تقدير حاسبة الكميات: مسافة المدادات ${purlinCm} سم، الوزن التقديري ~${estimate.estimatedWeightKg} كجم.`
        : `Estimated via Roof Calculator: purlin spacing ${purlinCm} cm, approx. weight ~${estimate.estimatedWeightKg} kg.`,
      estimate.needsEndOverlap
        ? isRTL
          ? 'ملاحظة: طول الميل يتجاوز 12 م ويتطلب تقسيم الألواح مع ركوب طولي.'
          : 'Note: slope exceeds 12m max single-sheet length; longitudinal end overlap required.'
        : '',
      estimate.exceedsStandardSpan
        ? isRTL
          ? 'تنبيه هندسي: مسافة المدادات تتجاوز 140 سم — مطلوب مراجعة هندسية خاصة.'
          : 'Engineering note: purlin spacing exceeds 140 cm — custom industrial review required.'
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    openQuoteModal({
      product: activeProduct.label,
      thickness: recommendedThicknessLabel,
      quantity: quantityText,
      dimensions: dimensionsText,
      notes: advisoryNotes,
    });
  };

  return (
    <section
      id="calculator"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="py-20 sm:py-24 bg-white border-b border-gray-100"
    >
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-14">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terracotta-700 bg-terracotta-50 border border-terracotta-200/70 px-3.5 py-1.5 rounded-full mb-3">
            <Calculator size={14} />
            <span>
              {isRTL
                ? 'حاسبة المهندسين والمقاولين'
                : 'Engineering Quantity & Thickness Calculator'}
            </span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-industrial-gray mb-4">
            {isRTL
              ? 'احسب عدد الألواح والسُمك المناسب لمشروعك فوراً'
              : 'Calculate Sheet Quantities & Recommended Thickness'}
          </h2>
          <p className="text-gray-600 text-base sm:text-lg leading-relaxed">
            {isRTL
              ? `يتم الحساب وفق العرض الفعلي الصافي للوح (${SHEET_EFFECTIVE_WIDTH_MM} مم من إجمالي ${SHEET_TOTAL_WIDTH_MM} مم) وبحد أقصى للقص المصنعي ${MAX_FACTORY_SHEET_LENGTH_M} متراً.`
              : `Calculated using net effective coverage width (${SHEET_EFFECTIVE_WIDTH_MM} mm of ${SHEET_TOTAL_WIDTH_MM} mm total width) and custom factory cut lengths up to ${MAX_FACTORY_SHEET_LENGTH_M} m.`}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Inputs Card */}
          <div className="lg:col-span-5 bg-gray-50/80 border border-gray-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2.5 pb-4 border-b border-gray-200">
              <div className="w-10 h-10 rounded-xl bg-terracotta-600 text-white flex items-center justify-center shrink-0">
                <Ruler size={20} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-industrial-gray">
                  {isRTL ? 'أبعاد السقف والهيكل الحديدي' : 'Roof & Steel Frame Dimensions'}
                </h3>
                <p className="text-xs text-gray-500">
                  {isRTL
                    ? 'عدّل الأرقام أو اختر مسافة المدادات'
                    : 'Enter measurements or pick a purlin span preset'}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Roof Width */}
              <div>
                <label
                  htmlFor="calc-roof-width"
                  className="block text-xs font-bold text-industrial-gray mb-1.5"
                >
                  {isRTL ? 'عرض السقف الإجمالي (متر)' : 'Roof Width (m)'}
                </label>
                <input
                  id="calc-roof-width"
                  type="number"
                  min="0.5"
                  step="0.1"
                  dir="ltr"
                  value={widthInput}
                  onChange={(e) => setWidthInput(e.target.value)}
                  className="w-full bg-white border border-gray-300 focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 focus:outline-none rounded-xl px-4 py-3 text-sm font-bold text-industrial-gray tabular-nums"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  {isRTL
                    ? 'البعد الأفقي الموازي للمدادات (التغطية الصافية 1.05 م/لوح)'
                    : 'Horizontal span across sheets (1.05 m net coverage per sheet)'}
                </p>
              </div>

              {/* Slope Length */}
              <div>
                <label
                  htmlFor="calc-slope-length"
                  className="block text-xs font-bold text-industrial-gray mb-1.5"
                >
                  {isRTL ? 'طول ميل السقف / الجمالون (متر)' : 'Roof Slope Length (m)'}
                </label>
                <input
                  id="calc-slope-length"
                  type="number"
                  min="0.5"
                  step="0.1"
                  dir="ltr"
                  value={slopeLengthInput}
                  onChange={(e) => setSlopeLengthInput(e.target.value)}
                  className="w-full bg-white border border-gray-300 focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 focus:outline-none rounded-xl px-4 py-3 text-sm font-bold text-industrial-gray tabular-nums"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  {isRTL
                    ? `يُقص اللوح حسب الطلب حتى ${MAX_FACTORY_SHEET_LENGTH_M} متراً بدون وصلات`
                    : `Custom factory cuts up to ${MAX_FACTORY_SHEET_LENGTH_M} m prevent transverse joints`}
                </p>
              </div>

              {/* Purlin Spacing + Presets */}
              <div>
                <label
                  htmlFor="calc-purlin-spacing"
                  className="block text-xs font-bold text-industrial-gray mb-1.5"
                >
                  {isRTL
                    ? 'المسافة بين المدادات / التيوبات (سم)'
                    : 'Purlin Spacing (cm)'}
                </label>
                <input
                  id="calc-purlin-spacing"
                  type="number"
                  min="20"
                  step="5"
                  dir="ltr"
                  value={purlinSpacingInput}
                  onChange={(e) => setPurlinSpacingInput(e.target.value)}
                  className="w-full bg-white border border-gray-300 focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 focus:outline-none rounded-xl px-4 py-3 text-sm font-bold text-industrial-gray tabular-nums"
                />

                <div className="flex flex-wrap gap-2 mt-2.5">
                  {PURLIN_PRESETS.map((preset) => {
                    const isSelected = Number(purlinSpacingInput) === preset.spacingCm;
                    return (
                      <button
                        key={preset.spacingCm}
                        type="button"
                        data-testid={`calc-preset-${preset.spacingCm}`}
                        onClick={() => setPurlinSpacingInput(String(preset.spacingCm))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-terracotta-600 text-white border-terracotta-600 shadow-xs'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-terracotta-400'
                        }`}
                      >
                        {isRTL
                          ? `${preset.labelAr} (${preset.tierAr})`
                          : `${preset.labelEn} (${preset.tierEn})`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Profile Selector */}
              {productChoices.length > 0 && (
                <div>
                  <label
                    htmlFor="calc-profile-select"
                    className="block text-xs font-bold text-industrial-gray mb-1.5"
                  >
                    {isRTL ? 'قطاع اللوح المطلوب (اختياري)' : 'Sheet Profile (Optional)'}
                  </label>
                  <select
                    id="calc-profile-select"
                    value={activeProduct.id}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="w-full bg-white border border-gray-300 focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm font-medium text-industrial-gray"
                  >
                    {productChoices.map((choice) => (
                      <option key={choice.id} value={choice.id}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Results Card */}
          <div className="lg:col-span-7 bg-industrial-gray text-white rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Layers size={20} className="text-terracotta-400 shrink-0" />
                <h3 className="text-lg font-extrabold">
                  {isRTL ? 'النتيجة الهندسية المقدّرة' : 'Estimated Bill of Quantities'}
                </h3>
              </div>
              <span className="text-xs font-semibold text-gray-300 bg-white/10 px-3 py-1 rounded-full">
                {isRTL
                  ? `العرض الفعال: ${SHEET_EFFECTIVE_WIDTH_MM} مم`
                  : `Effective Width: ${SHEET_EFFECTIVE_WIDTH_MM} mm`}
              </span>
            </div>

            {!estimate.valid ? (
              <div
                role="alert"
                className="rounded-2xl bg-rose-500/15 border border-rose-400/40 p-5 text-sm text-rose-100 flex items-start gap-3"
              >
                <AlertTriangle size={20} className="text-rose-300 shrink-0 mt-0.5" />
                <span>
                  {estimate.validationError === 'invalid_spacing'
                    ? isRTL
                      ? 'يرجى إدخال مسافة مدادات صحيحة أكبر من صفر (سم).'
                      : 'Please enter a valid purlin spacing greater than zero (cm).'
                    : isRTL
                      ? 'يرجى إدخال عرض سقف وطول ميل صحيحين أكبر من صفر (متر).'
                      : 'Please enter valid roof width and slope length values greater than zero (meters).'}
                </span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Total Sheets */}
                  <div className="rounded-2xl bg-white/8 border border-white/12 p-5">
                    <div className="text-xs font-semibold text-gray-300 mb-1">
                      {isRTL ? 'إجمالي عدد الألواح المطلوبة' : 'Total Required Sheets'}
                    </div>
                    <div
                      data-testid="calc-total-sheets"
                      className="text-3xl font-black text-terracotta-400 tabular-nums"
                    >
                      {estimate.totalSheets}{' '}
                      <span className="text-base font-bold text-white">
                        {isRTL ? 'لوح' : estimate.totalSheets === 1 ? 'sheet' : 'sheets'}
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 mt-1.5">
                      {isRTL
                        ? `${estimate.columnsAcrossWidth} عمود تغطية × ${estimate.tiersAlongSlope} صف طولي`
                        : `${estimate.columnsAcrossWidth} width column${estimate.columnsAcrossWidth > 1 ? 's' : ''} × ${estimate.tiersAlongSlope} slope tier${estimate.tiersAlongSlope > 1 ? 's' : ''}`}
                    </div>
                  </div>

                  {/* Cut Length */}
                  <div className="rounded-2xl bg-white/8 border border-white/12 p-5">
                    <div className="text-xs font-semibold text-gray-300 mb-1">
                      {isRTL ? 'طول القص المصنعي للوح' : 'Factory Cut Length / Sheet'}
                    </div>
                    <div
                      data-testid="calc-cut-length"
                      className="text-3xl font-black text-white tabular-nums"
                    >
                      {estimate.cutLengthPerSheetMeters}{' '}
                      <span className="text-base font-bold text-gray-300">
                        {isRTL ? 'متر' : 'm'}
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 mt-1.5">
                      {isRTL
                        ? `الحد الأقصى للوح الواحد ${MAX_FACTORY_SHEET_LENGTH_M} م`
                        : `Max single sheet length: ${MAX_FACTORY_SHEET_LENGTH_M} m`}
                    </div>
                  </div>

                  {/* Roof Area */}
                  <div className="rounded-2xl bg-white/8 border border-white/12 p-5">
                    <div className="text-xs font-semibold text-gray-300 mb-1">
                      {isRTL ? 'المساحة الهندسية المغطاة' : 'Covered Roof Area'}
                    </div>
                    <div
                      data-testid="calc-area-sqm"
                      className="text-2xl font-extrabold text-white tabular-nums"
                    >
                      {estimate.areaSqm}{' '}
                      <span className="text-sm font-bold text-gray-300">
                        {isRTL ? 'م²' : 'm²'}
                      </span>
                    </div>
                  </div>

                  {/* Approximate Weight */}
                  <div className="rounded-2xl bg-white/8 border border-white/12 p-5">
                    <div className="text-xs font-semibold text-gray-300 mb-1 flex items-center gap-1.5">
                      <Scale size={14} className="text-terracotta-400" />
                      <span>{isRTL ? 'الوزن الإجمالي التقريبي' : 'Approx. Roof Weight'}</span>
                    </div>
                    <div
                      data-testid="calc-estimated-weight"
                      className="text-2xl font-extrabold text-white tabular-nums"
                    >
                      ~{estimate.estimatedWeightKg}{' '}
                      <span className="text-sm font-bold text-gray-300">
                        {isRTL ? 'كجم' : 'kg'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recommended Thickness Banner */}
                <div className="rounded-2xl bg-terracotta-600/20 border border-terracotta-400/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-terracotta-300 flex items-center gap-1.5">
                      <CheckCircle2 size={15} />
                      <span>
                        {isRTL
                          ? 'السُمك الموصى به وفق مسافة المدادات'
                          : 'Recommended Thickness for Purlin Spacing'}
                      </span>
                    </div>
                    <div
                      data-testid="calc-recommended-thickness"
                      className="text-base sm:text-lg font-extrabold text-white"
                    >
                      {recommendedThicknessLabel}
                    </div>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white/15 text-xs font-bold text-white shrink-0 self-start sm:self-center">
                    {isRTL ? `${purlinCm} سم مدادات` : `${purlinCm} cm purlins`}
                  </span>
                </div>

                {/* Engineering Advisories */}
                {estimate.needsEndOverlap && (
                  <div
                    data-testid="calc-overlap-advisory"
                    className="rounded-2xl bg-sky-500/15 border border-sky-400/35 p-4 text-xs sm:text-sm text-sky-100 flex items-start gap-2.5"
                  >
                    <Info size={18} className="text-sky-300 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      {isRTL
                        ? `طول الميل يتجاوز ${MAX_FACTORY_SHEET_LENGTH_M} م (أقصى طول تصنيع للوح الواحد)، لذا تم تقسيم الميل إلى ${estimate.tiersAlongSlope} صفوف بطول ${estimate.cutLengthPerSheetMeters} م لكل صف مع مراعاة ركوب طولي محكم ضد تسريب المياه.`
                        : `Slope exceeds the ${MAX_FACTORY_SHEET_LENGTH_M} m max factory sheet length, so it is split into ${estimate.tiersAlongSlope} longitudinal tiers of ${estimate.cutLengthPerSheetMeters} m each. Allow standard waterproof end-overlap at installation.`}
                    </span>
                  </div>
                )}

                {estimate.exceedsStandardSpan && (
                  <div
                    data-testid="calc-span-warning"
                    className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-4 text-xs sm:text-sm text-amber-100 flex items-start gap-2.5"
                  >
                    <AlertTriangle size={18} className="text-amber-300 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      {isRTL
                        ? 'تنبيه هندسي: مسافة المدادات تتجاوز الحد القياسي (140 سم). نوصي بالإبقاء على المدادات ≤ 140 سم أو طلب مراجعة هندسية لتحديد السماكة الصناعية المناسبة.'
                        : 'Engineering advisory: Purlin spacing exceeds the 140 cm standard span limit. Keep purlins ≤ 140 cm or request a custom industrial engineering consultation.'}
                    </span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    data-testid="calc-request-quote-btn"
                    onClick={handleRequestQuoteFromCalculator}
                    className="w-full inline-flex items-center justify-center gap-2 bg-terracotta-600 hover:bg-terracotta-500 text-white font-bold px-6 py-4 rounded-xl shadow-lg shadow-terracotta-600/30 transition-all cursor-pointer text-sm sm:text-base"
                  >
                    <Calculator size={20} />
                    <span>
                      {isRTL
                        ? 'اطلب عرض سعر رسمي بهذه الكميات والمواصفات'
                        : 'Request Official Quote With These Specs'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default RoofCalculator;
