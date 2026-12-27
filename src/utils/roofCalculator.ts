export const SHEET_TOTAL_WIDTH_MM = 1080;
// Coverage after the side overlap, used only to estimate the sheet count and never shown.
// It dates from the old 1130 mm figure: replace it once the factory confirms the coverage of the 1080 mm sheet.
export const SHEET_EFFECTIVE_WIDTH_MM = 1050;
export const MAX_FACTORY_SHEET_LENGTH_M = 12;

export type RecommendedThicknessId = '2.0mm' | '2.5mm' | '3.0mm';

export type RoofCalculationValidationError = 'invalid_dimensions' | 'invalid_spacing';

export interface RoofCalculationInput {
  roofWidthMeters: number;
  slopeLengthMeters: number;
  purlinSpacingCm: number;
}

export interface RoofCalculationResult {
  valid: boolean;
  validationError?: RoofCalculationValidationError;
  areaSqm: number;
  columnsAcrossWidth: number;
  tiersAlongSlope: number;
  cutLengthPerSheetMeters: number;
  totalSheets: number;
  effectiveCoverageWidthMm: typeof SHEET_EFFECTIVE_WIDTH_MM;
  recommendedThicknessId: RecommendedThicknessId;
  exceedsStandardSpan: boolean;
  estimatedWeightKg: number;
  needsEndOverlap: boolean;
}

const WEIGHT_KG_PER_SQM: Record<RecommendedThicknessId, number> = {
  '2.0mm': 3.6,
  '2.5mm': 4.5,
  '3.0mm': 5.4,
};

const EFFECTIVE_WIDTH_M = SHEET_EFFECTIVE_WIDTH_MM / 1000;
const FLOAT_EPSILON = 1e-9;

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveThicknessForSpacing(purlinSpacingCm: number): RecommendedThicknessId {
  if (purlinSpacingCm <= 75) return '2.0mm';
  if (purlinSpacingCm <= 130) return '2.5mm';
  return '3.0mm';
}

function buildInvalidResult(validationError: RoofCalculationValidationError): RoofCalculationResult {
  return {
    valid: false,
    validationError,
    areaSqm: 0,
    columnsAcrossWidth: 0,
    tiersAlongSlope: 0,
    cutLengthPerSheetMeters: 0,
    totalSheets: 0,
    effectiveCoverageWidthMm: SHEET_EFFECTIVE_WIDTH_MM,
    recommendedThicknessId: '2.5mm',
    exceedsStandardSpan: false,
    estimatedWeightKg: 0,
    needsEndOverlap: false,
  };
}

/**
 * Estimates Kanana Roof sheet counts, factory cut lengths (<= 12m), recommended UPVC
 * thickness by steel purlin spacing, and approximate roof weight.
 */
export function calculateRoofEstimate(input: RoofCalculationInput): RoofCalculationResult {
  const { roofWidthMeters, slopeLengthMeters, purlinSpacingCm } = input;

  if (
    !Number.isFinite(roofWidthMeters) ||
    roofWidthMeters <= 0 ||
    !Number.isFinite(slopeLengthMeters) ||
    slopeLengthMeters <= 0
  ) {
    return buildInvalidResult('invalid_dimensions');
  }

  if (!Number.isFinite(purlinSpacingCm) || purlinSpacingCm <= 0) {
    return buildInvalidResult('invalid_spacing');
  }

  const areaSqm = roundTwoDecimals(roofWidthMeters * slopeLengthMeters);
  const columnsAcrossWidth = Math.max(
    1,
    Math.ceil(roofWidthMeters / EFFECTIVE_WIDTH_M - FLOAT_EPSILON),
  );
  const tiersAlongSlope = Math.max(
    1,
    Math.ceil(slopeLengthMeters / MAX_FACTORY_SHEET_LENGTH_M - FLOAT_EPSILON),
  );
  const cutLengthPerSheetMeters = Math.min(
    MAX_FACTORY_SHEET_LENGTH_M,
    roundTwoDecimals(slopeLengthMeters / tiersAlongSlope),
  );
  const totalSheets = columnsAcrossWidth * tiersAlongSlope;
  const recommendedThicknessId = resolveThicknessForSpacing(purlinSpacingCm);
  const exceedsStandardSpan = purlinSpacingCm > 140;
  const needsEndOverlap = tiersAlongSlope > 1;
  const estimatedWeightKg = roundTwoDecimals(areaSqm * WEIGHT_KG_PER_SQM[recommendedThicknessId]);

  return {
    valid: true,
    areaSqm,
    columnsAcrossWidth,
    tiersAlongSlope,
    cutLengthPerSheetMeters,
    totalSheets,
    effectiveCoverageWidthMm: SHEET_EFFECTIVE_WIDTH_MM,
    recommendedThicknessId,
    exceedsStandardSpan,
    estimatedWeightKg,
    needsEndOverlap,
  };
}
