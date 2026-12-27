import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import {
  SHEET_TOTAL_WIDTH_MM,
  SHEET_EFFECTIVE_WIDTH_MM,
  MAX_FACTORY_SHEET_LENGTH_M,
  calculateRoofEstimate,
} from '../src/utils/roofCalculator';
import { LanguageProvider } from '../src/context/LanguageContext';
import { SiteDataProvider } from '../src/context/SiteDataContext';
import { QuoteProvider } from '../src/context/QuoteContext';
import * as supabaseModule from '../src/lib/supabase';
import QuoteModal from '../src/components/QuoteModal';
import RoofComparisonTable from '../src/components/RoofComparisonTable';
import RoofCalculator from '../src/components/RoofCalculator';
import { content } from '../src/data/content';

describe('roofCalculator constants & validation', () => {
  it('exports Kanana Roof factory sheet constants', () => {
    expect(SHEET_TOTAL_WIDTH_MM).toBe(1080);
    expect(SHEET_EFFECTIVE_WIDTH_MM).toBe(1000);
    expect(MAX_FACTORY_SHEET_LENGTH_M).toBe(12);
  });

  it('rejects non-positive or non-finite dimensions and purlin spacing cleanly', () => {
    const zeroWidth = calculateRoofEstimate({
      roofWidthMeters: 0,
      slopeLengthMeters: 10,
      purlinSpacingCm: 100,
    });
    expect(zeroWidth.valid).toBe(false);
    expect(zeroWidth.validationError).toBe('invalid_dimensions');

    const negativeSlope = calculateRoofEstimate({
      roofWidthMeters: 10,
      slopeLengthMeters: -4,
      purlinSpacingCm: 100,
    });
    expect(negativeSlope.valid).toBe(false);
    expect(negativeSlope.validationError).toBe('invalid_dimensions');

    const nanDims = calculateRoofEstimate({
      roofWidthMeters: Number.NaN,
      slopeLengthMeters: 8,
      purlinSpacingCm: 100,
    });
    expect(nanDims.valid).toBe(false);
    expect(nanDims.validationError).toBe('invalid_dimensions');

    const badSpacing = calculateRoofEstimate({
      roofWidthMeters: 10,
      slopeLengthMeters: 8,
      purlinSpacingCm: 0,
    });
    expect(badSpacing.valid).toBe(false);
    expect(badSpacing.validationError).toBe('invalid_spacing');
  });
});

describe('calculateRoofEstimate engineering rules', () => {
  it('handles whole-metre and fractional roof widths without floating-point ceil drift', () => {
    const res = calculateRoofEstimate({
      roofWidthMeters: 8.4,
      slopeLengthMeters: 10,
      purlinSpacingCm: 100,
    });

    expect(res.valid).toBe(true);
    expect(res.validationError).toBeUndefined();
    expect(res.areaSqm).toBe(84);
    expect(res.columnsAcrossWidth).toBe(9);
    expect(res.tiersAlongSlope).toBe(1);
    expect(res.cutLengthPerSheetMeters).toBe(10);
    expect(res.totalSheets).toBe(9);
    expect(res.effectiveCoverageWidthMm).toBe(1000);
    expect(res.recommendedThicknessId).toBe('2.5mm');
    expect(res.exceedsStandardSpan).toBe(false);
    expect(res.needsEndOverlap).toBe(false);
    expect(res.estimatedWeightKg).toBe(378);

    // One sheet covers one metre, so a whole-metre roof needs exactly as many columns as metres.
    for (const metres of [1, 7, 20, 50]) {
      const whole = calculateRoofEstimate({
        roofWidthMeters: metres,
        slopeLengthMeters: 10,
        purlinSpacingCm: 100,
      });
      expect(whole.columnsAcrossWidth).toBe(metres);
    }
  });

  it('rounds partial coverage columns up and recommends thickness tiers by purlin spacing', () => {
    const standard20 = calculateRoofEstimate({
      roofWidthMeters: 10,
      slopeLengthMeters: 12,
      purlinSpacingCm: 75,
    });
    expect(standard20.valid).toBe(true);
    expect(standard20.columnsAcrossWidth).toBe(10);
    expect(standard20.tiersAlongSlope).toBe(1);
    expect(standard20.totalSheets).toBe(10);
    expect(standard20.recommendedThicknessId).toBe('2.0mm');
    expect(standard20.exceedsStandardSpan).toBe(false);
    expect(standard20.needsEndOverlap).toBe(false);
    expect(standard20.estimatedWeightKg).toBe(432);

    const heavy25 = calculateRoofEstimate({
      roofWidthMeters: 10,
      slopeLengthMeters: 10,
      purlinSpacingCm: 130,
    });
    expect(heavy25.recommendedThicknessId).toBe('2.5mm');
    expect(heavy25.exceedsStandardSpan).toBe(false);
    expect(heavy25.estimatedWeightKg).toBe(450);

    const industrial30 = calculateRoofEstimate({
      roofWidthMeters: 10,
      slopeLengthMeters: 10,
      purlinSpacingCm: 140,
    });
    expect(industrial30.recommendedThicknessId).toBe('3.0mm');
    expect(industrial30.exceedsStandardSpan).toBe(false);
    expect(industrial30.estimatedWeightKg).toBe(540);
  });

  it('flags purlin spacing > 140 cm with exceedsStandardSpan advisory and still recommends 3.0mm', () => {
    const overSpan = calculateRoofEstimate({
      roofWidthMeters: 10.5,
      slopeLengthMeters: 10,
      purlinSpacingCm: 155,
    });

    expect(overSpan.valid).toBe(true);
    expect(overSpan.recommendedThicknessId).toBe('3.0mm');
    expect(overSpan.exceedsStandardSpan).toBe(true);
    expect(overSpan.estimatedWeightKg).toBe(567);
  });

  it('splits slopes longer than 12m into longitudinal tiers with cut length <= 12m and needsEndOverlap', () => {
    const twoTiers = calculateRoofEstimate({
      roofWidthMeters: 10.5,
      slopeLengthMeters: 15,
      purlinSpacingCm: 100,
    });

    expect(twoTiers.valid).toBe(true);
    expect(twoTiers.columnsAcrossWidth).toBe(11);
    expect(twoTiers.tiersAlongSlope).toBe(2);
    expect(twoTiers.cutLengthPerSheetMeters).toBe(7.5);
    expect(twoTiers.totalSheets).toBe(22);
    expect(twoTiers.needsEndOverlap).toBe(true);

    const threeTiers = calculateRoofEstimate({
      roofWidthMeters: 5.25,
      slopeLengthMeters: 25,
      purlinSpacingCm: 70,
    });
    expect(threeTiers.columnsAcrossWidth).toBe(6);
    expect(threeTiers.tiersAlongSlope).toBe(3);
    expect(threeTiers.cutLengthPerSheetMeters).toBeLessThanOrEqual(12);
    expect(threeTiers.cutLengthPerSheetMeters).toBe(8.33);
    expect(threeTiers.totalSheets).toBe(18);
    expect(threeTiers.needsEndOverlap).toBe(true);
  });
});

async function renderWithProviders(lang: 'en' | 'ar', ui: React.ReactNode) {
  window.localStorage.setItem('lang', lang);
  vi.spyOn(supabaseModule, 'fetchPublicSiteBundle').mockResolvedValue(null);
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(
          SiteDataProvider,
          null,
          React.createElement(
            QuoteProvider,
            null,
            ui,
            React.createElement(QuoteModal),
          ),
        ),
      ),
    );
  });
  return result;
}

describe('RoofComparisonTable & RoofCalculator UI integration', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders RoofComparisonTable in EN and AR covering all 7 verified specifications', async () => {
    const { unmount } = await renderWithProviders('en', React.createElement(RoofComparisonTable));
    const table = screen.getByRole('table');
    expect(table).toBeInTheDocument();
    expect(table.textContent).toContain('100% Virgin');
    expect(table.textContent).toContain('0.14 W/m.K');
    expect(table.textContent).toContain('21.86 dB');
    expect(table.textContent).toContain('Class B1');
    expect(table.textContent).toContain('108 cm sheet width');
    expect(table.textContent).toContain('10-Year');
    unmount();

    await renderWithProviders('ar', React.createElement(RoofComparisonTable));
    const arSection = document.getElementById('comparison');
    expect(arSection).not.toBeNull();
    expect(arSection?.getAttribute('dir')).toBe('rtl');
    expect(arSection?.textContent).toContain('خام UPVC بيور 100%');
    expect(arSection?.textContent).toContain('21.86');
    expect(arSection?.textContent).toContain('10 سنوات');
    expect(arSection?.textContent).toContain('عرض اللوح 108 سم');
  });

  it('states the 108 cm sheet width everywhere and never the old 1130 / 1050 mm figures', async () => {
    const OLD_WIDTH = /1130|1050|1\.05|1\.13|113\s?(سم|cm)|105\s?(سم|cm)/;

    for (const lang of ['en', 'ar'] as const) {
      const dimensions = content[lang].specs.specs.find((spec) => spec.id === 'dimensions');
      expect(dimensions?.value).toContain('108');
      expect(dimensions?.desc).toContain('108');
      expect(JSON.stringify(content[lang])).not.toMatch(OLD_WIDTH);

      const { container, unmount } = await renderWithProviders(
        lang,
        React.createElement(
          React.Fragment,
          null,
          React.createElement(RoofComparisonTable),
          React.createElement(RoofCalculator),
        ),
      );
      expect(container.textContent).toContain('108');
      expect(container.textContent).not.toMatch(OLD_WIDTH);
      unmount();
    }
  });

  it('updates sheet count & recommended thickness dynamically and prefills QuoteModal on CTA click', async () => {
    await renderWithProviders('en', React.createElement(RoofCalculator));

    const widthInput = screen.getByLabelText(/roof width/i) as HTMLInputElement;
    const slopeInput = screen.getByLabelText(/slope length/i) as HTMLInputElement;
    const spacingInput = screen.getByLabelText(/purlin spacing/i) as HTMLInputElement;

    fireEvent.change(widthInput, { target: { value: '10.5' } });
    fireEvent.change(slopeInput, { target: { value: '15' } });
    fireEvent.change(spacingInput, { target: { value: '135' } });

    expect(screen.getByTestId('calc-total-sheets').textContent).toContain('22');
    expect(screen.getByTestId('calc-cut-length').textContent).toContain('7.5');
    expect(screen.getByTestId('calc-area-sqm').textContent).toContain('157.5');
    expect(screen.getByTestId('calc-recommended-thickness').textContent).toContain('3.0');
    expect(screen.getByTestId('calc-overlap-advisory')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('calc-request-quote-btn'));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const quantityField = dialog.querySelector('input[name="quantity"]') as HTMLInputElement;
    const dimensionsField = dialog.querySelector('input[name="dimensions"]') as HTMLInputElement;
    const thicknessField = dialog.querySelector('select[name="thickness"]') as HTMLSelectElement;
    const notesField = dialog.querySelector('textarea[name="notes"]') as HTMLTextAreaElement;

    expect(quantityField.value).toContain('22');
    expect(quantityField.value).toContain('157.5');
    expect(dimensionsField.value).toContain('7.5');
    expect(thicknessField.value).toContain('3.0');
    expect(notesField.value).toContain('135');
  });

  it('supports purlin preset buttons and surfaces span > 140 cm advisory cleanly', async () => {
    await renderWithProviders('ar', React.createElement(RoofCalculator));

    fireEvent.click(screen.getByTestId('calc-preset-75'));
    expect(screen.getByTestId('calc-recommended-thickness').textContent).toContain('2.0');

    const spacingInput = screen.getByLabelText(/المسافة بين المدادات/i) as HTMLInputElement;
    fireEvent.change(spacingInput, { target: { value: '160' } });
    expect(screen.getByTestId('calc-span-warning')).toBeInTheDocument();
  });
});
