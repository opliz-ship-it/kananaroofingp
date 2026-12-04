import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Package,
  Palette,
  Pencil,
  Plus,
  Ruler,
  Save,
  SlidersHorizontal,
  Tag,
  Trash2,
} from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';
import { content } from '../../data/content';
import { defaultProducts, defaultSpecs, defaultThicknesses } from '../../data/staticProjects';
import {
  deleteRoofColor,
  normalizeHexColor,
  upsertRoofColor,
  upsertRoofSpec,
  upsertSiteSettings,
  type ProductOptionItem,
  type RoofColorRow,
  type RoofSpecRow,
  type SiteSettingsMap,
  type ThicknessOptionItem,
} from '../../lib/supabase';
import AdminDrawer from './AdminDrawer';
import {
  makeDraftUid,
  toKeyedDraftRows,
  type KeyedDraftRow,
} from './draftKeys';

export interface AdminSpecsAndColorsProps {
  language: SiteLang;
  accessToken: string;
  roofColors: RoofColorRow[];
  roofSpecs: RoofSpecRow[];
  siteSettings: SiteSettingsMap;
  onRefreshAll: (options?: { silent?: boolean }) => Promise<void | boolean>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export interface RoofColorPayloadInput {
  id?: string;
  code: string;
  name_ar: string;
  name_en: string;
  hex_color: string;
  is_active: boolean;
  sort_order: number;
}

export type PrepareRoofColorResult =
  | {
      ok: true;
      payload: Omit<RoofColorRow, 'id'> & { id?: string };
    }
  | {
      ok: false;
      error: string;
    };

export type JsonSerializationResult =
  | { ok: true; json: string }
  | { ok: false; error: string };

const COLOR_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const VALID_HEX_PATTERN = /^#?(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;
const FULL_6_HEX_PATTERN = /^#?[0-9A-Fa-f]{6}$/;

function slugifyIdentifier(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseProductsFromSettings(raw: string | undefined): ProductOptionItem[] {
  if (!isNonEmpty(raw)) return defaultProducts.map((item) => ({ ...item }));
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaultProducts.map((item) => ({ ...item }));
    const items: ProductOptionItem[] = [];
    for (const entry of parsed) {
      if (!isRecord(entry)) continue;
      if (!isNonEmpty(entry.id) || !isNonEmpty(entry.name_ar) || !isNonEmpty(entry.name_en)) {
        continue;
      }
      items.push({
        id: entry.id.trim(),
        name_ar: entry.name_ar.trim(),
        name_en: entry.name_en.trim(),
        is_active: typeof entry.is_active === 'boolean' ? entry.is_active : true,
        sort_order:
          typeof entry.sort_order === 'number' && Number.isFinite(entry.sort_order)
            ? Math.trunc(entry.sort_order)
            : items.length + 1,
      });
    }
    return items.length > 0 ? items : defaultProducts.map((item) => ({ ...item }));
  } catch {
    return defaultProducts.map((item) => ({ ...item }));
  }
}

function parseThicknessesFromSettings(raw: string | undefined): ThicknessOptionItem[] {
  if (!isNonEmpty(raw)) return defaultThicknesses.map((item) => ({ ...item }));
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaultThicknesses.map((item) => ({ ...item }));
    const items: ThicknessOptionItem[] = [];
    for (const entry of parsed) {
      if (!isRecord(entry)) continue;
      if (!isNonEmpty(entry.id) || !isNonEmpty(entry.label_ar) || !isNonEmpty(entry.label_en)) {
        continue;
      }
      items.push({
        id: entry.id.trim(),
        label_ar: entry.label_ar.trim(),
        label_en: entry.label_en.trim(),
        purlin_ar: typeof entry.purlin_ar === 'string' ? entry.purlin_ar.trim() : undefined,
        purlin_en: typeof entry.purlin_en === 'string' ? entry.purlin_en.trim() : undefined,
        is_active: typeof entry.is_active === 'boolean' ? entry.is_active : true,
        sort_order:
          typeof entry.sort_order === 'number' && Number.isFinite(entry.sort_order)
            ? Math.trunc(entry.sort_order)
            : items.length + 1,
      });
    }
    return items.length > 0 ? items : defaultThicknesses.map((item) => ({ ...item }));
  } catch {
    return defaultThicknesses.map((item) => ({ ...item }));
  }
}

/**
 * Validates and normalizes an ASA roof color payload before saving to Supabase,
 * rejecting invalid hex codes or blank bilingual names instead of falling back silently.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function prepareRoofColorPayload(
  input: RoofColorPayloadInput,
  language: SiteLang = 'en',
): PrepareRoofColorResult {
  const isAr = language === 'ar';
  const code = input.code.trim().toLowerCase();
  const nameAr = input.name_ar.trim();
  const nameEn = input.name_en.trim();
  const rawHex = input.hex_color.trim();

  if (!code || !COLOR_CODE_PATTERN.test(code)) {
    return {
      ok: false,
      error: isAr
        ? 'كود اللون مطلوب ويجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط.'
        : 'Color code must contain lowercase letters, numbers, hyphens, or underscores.',
    };
  }
  if (!nameAr || !nameEn) {
    return {
      ok: false,
      error: isAr
        ? 'يرجى إدخال اسم اللون باللغتين العربية والإنجليزية.'
        : 'Both Arabic and English color names are required.',
    };
  }
  if (!VALID_HEX_PATTERN.test(rawHex)) {
    return {
      ok: false,
      error: isAr
        ? 'كود اللون (Hex) غير صالح. أدخل 6 خانات مثل #C65D47.'
        : 'Invalid Hex color code. Enter a valid 6-character hex value like #C65D47.',
    };
  }

  return {
    ok: true,
    payload: {
      ...(input.id ? { id: input.id } : {}),
      code,
      name_ar: nameAr,
      name_en: nameEn,
      hex_color: normalizeHexColor(rawHex),
      is_active: Boolean(input.is_active),
      sort_order: Number.isFinite(input.sort_order) ? Math.trunc(input.sort_order) : 0,
    },
  };
}

/**
 * Validates and serializes quoteable product lines for `site_settings.products_json`.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function serializeProductsJson(
  items: ProductOptionItem[],
  language: SiteLang = 'en',
): JsonSerializationResult {
  const isAr = language === 'ar';
  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      error: isAr
        ? 'يجب الإبقاء على منتج واحد على الأقل قبل الحفظ.'
        : 'At least one quoteable product is required.',
    };
  }

  const seenIds = new Set<string>();
  const normalized: ProductOptionItem[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const id = item.id.trim();
    const nameAr = item.name_ar.trim();
    const nameEn = item.name_en.trim();

    if (!id || !nameAr || !nameEn) {
      return {
        ok: false,
        error: isAr
          ? `يرجى إكمال المعرف والاسم العربي والإنجليزي للمنتج رقم ${index + 1}.`
          : `Product #${index + 1} requires a non-empty ID, Arabic name, and English name.`,
      };
    }

    const lowerId = id.toLowerCase();
    if (seenIds.has(lowerId)) {
      return {
        ok: false,
        error: isAr
          ? `معرف المنتج "${id}" مكرر. يجب أن يكون كل معرف فريداً.`
          : `Duplicate product ID "${id}". Each product ID must be unique.`,
      };
    }
    seenIds.add(lowerId);

    normalized.push({
      id,
      name_ar: nameAr,
      name_en: nameEn,
      is_active: item.is_active !== false,
      sort_order:
        typeof item.sort_order === 'number' && Number.isFinite(item.sort_order)
          ? Math.trunc(item.sort_order)
          : index + 1,
    });
  }

  return { ok: true, json: JSON.stringify(normalized) };
}

/**
 * Validates and serializes UPVC thicknesses and purlin spacing rules for `site_settings.thicknesses_json`.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function serializeThicknessesJson(
  items: ThicknessOptionItem[],
  language: SiteLang = 'en',
): JsonSerializationResult {
  const isAr = language === 'ar';
  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      error: isAr
        ? 'يجب الإبقاء على سماكة واحدة على الأقل قبل الحفظ.'
        : 'At least one thickness option is required.',
    };
  }

  const seenIds = new Set<string>();
  const normalized: ThicknessOptionItem[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const id = item.id.trim();
    const labelAr = item.label_ar.trim();
    const labelEn = item.label_en.trim();
    const purlinAr = item.purlin_ar?.trim() ?? '';
    const purlinEn = item.purlin_en?.trim() ?? '';

    if (!id || !labelAr || !labelEn) {
      return {
        ok: false,
        error: isAr
          ? `يرجى إكمال القيمة والاسم العربي والإنجليزي للسماكة رقم ${index + 1}.`
          : `Thickness #${index + 1} requires a non-empty ID/value, Arabic label, and English label.`,
      };
    }

    const lowerId = id.toLowerCase();
    if (seenIds.has(lowerId)) {
      return {
        ok: false,
        error: isAr
          ? `قيمة السماكة "${id}" مكررة. يجب أن تكون كل قيمة فريدة.`
          : `Duplicate thickness ID "${id}". Each thickness ID must be unique.`,
      };
    }
    seenIds.add(lowerId);

    normalized.push({
      id,
      label_ar: labelAr,
      label_en: labelEn,
      ...(purlinAr ? { purlin_ar: purlinAr } : {}),
      ...(purlinEn ? { purlin_en: purlinEn } : {}),
      is_active: item.is_active !== false,
      sort_order:
        typeof item.sort_order === 'number' && Number.isFinite(item.sort_order)
          ? Math.trunc(item.sort_order)
          : index + 1,
    });
  }

  return { ok: true, json: JSON.stringify(normalized) };
}

function getContrastTextClass(hex: string): string {
  const normalized = normalizeHexColor(hex);
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? 'text-[#1E232A]' : 'text-white';
}

const AdminSpecsAndColors: React.FC<AdminSpecsAndColorsProps> = ({
  language,
  accessToken,
  roofColors,
  roofSpecs,
  siteSettings,
  onRefreshAll,
  onNotify,
}) => {
  const isRtl = language === 'ar';

  // --- 1. Factory ASA Colors state ---
  const [busyColorId, setBusyColorId] = useState<string | null>(null);
  const [confirmDeleteColorId, setConfirmDeleteColorId] = useState<string | null>(null);
  const [isColorDrawerOpen, setIsColorDrawerOpen] = useState(false);
  const [colorCodeTouched, setColorCodeTouched] = useState(false);
  const [colorDraft, setColorDraft] = useState<RoofColorPayloadInput>({
    code: '',
    name_ar: '',
    name_en: '',
    hex_color: '#C65D47',
    is_active: true,
    sort_order: 1,
  });
  const [isSavingColor, setIsSavingColor] = useState(false);
  const [isDeletingColor, setIsDeletingColor] = useState(false);
  const [confirmDeleteColorInDrawer, setConfirmDeleteColorInDrawer] = useState(false);
  const [colorDrawerError, setColorDrawerError] = useState<string | null>(null);

  // --- 2. Hero Starting Price state ---
  const [startingPriceAr, setStartingPriceAr] = useState(
    () => siteSettings.hero_starting_price_ar?.trim() || content.ar.hero.starting_price,
  );
  const [startingPriceEn, setStartingPriceEn] = useState(
    () => siteSettings.hero_starting_price_en?.trim() || content.en.hero.starting_price,
  );
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);

  // --- 3. Quoteable Products state ---
  const [productsDraft, setProductsDraft] = useState<Array<KeyedDraftRow<ProductOptionItem>>>(() =>
    toKeyedDraftRows('prod', parseProductsFromSettings(siteSettings.products_json)),
  );
  const [isSavingProducts, setIsSavingProducts] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);

  // --- 4. Thicknesses state ---
  const [thicknessesDraft, setThicknessesDraft] = useState<
    Array<KeyedDraftRow<ThicknessOptionItem>>
  >(() => toKeyedDraftRows('thick', parseThicknessesFromSettings(siteSettings.thicknesses_json)));
  const [isSavingThicknesses, setIsSavingThicknesses] = useState(false);
  const [thicknessesError, setThicknessesError] = useState<string | null>(null);

  // --- 5. Technical Specs state ---
  const [busySpecId, setBusySpecId] = useState<string | null>(null);
  const [editingSpec, setEditingSpec] = useState<RoofSpecRow | null>(null);
  const [isSavingSpec, setIsSavingSpec] = useState(false);
  const [specDrawerError, setSpecDrawerError] = useState<string | null>(null);

  useEffect(() => {
    setStartingPriceAr(
      siteSettings.hero_starting_price_ar?.trim() || content.ar.hero.starting_price,
    );
    setStartingPriceEn(
      siteSettings.hero_starting_price_en?.trim() || content.en.hero.starting_price,
    );
  }, [siteSettings.hero_starting_price_ar, siteSettings.hero_starting_price_en]);

  useEffect(() => {
    setProductsDraft(toKeyedDraftRows('prod', parseProductsFromSettings(siteSettings.products_json)));
  }, [siteSettings.products_json]);

  useEffect(() => {
    setThicknessesDraft(
      toKeyedDraftRows('thick', parseThicknessesFromSettings(siteSettings.thicknesses_json)),
    );
  }, [siteSettings.thicknesses_json]);

  const orderedColors = useMemo(
    () => [...roofColors].sort((a, b) => a.sort_order - b.sort_order || a.code.localeCompare(b.code)),
    [roofColors],
  );

  const orderedSpecs = useMemo(() => {
    const byId = new Map<string, RoofSpecRow>();
    for (const fallback of defaultSpecs) {
      byId.set(fallback.id, fallback);
    }
    for (const row of roofSpecs) {
      byId.set(row.id, row);
    }
    return [...byId.values()].sort(
      (a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id),
    );
  }, [roofSpecs]);

  const nextColorSortOrder = useMemo(() => {
    if (orderedColors.length === 0) return 1;
    return Math.max(...orderedColors.map((item) => item.sort_order)) + 1;
  }, [orderedColors]);

  // --- Color Handlers ---
  const openAddColorDrawer = () => {
    setColorCodeTouched(false);
    setColorDraft({
      code: '',
      name_ar: '',
      name_en: '',
      hex_color: '#C65D47',
      is_active: true,
      sort_order: nextColorSortOrder,
    });
    setColorDrawerError(null);
    setConfirmDeleteColorInDrawer(false);
    setIsColorDrawerOpen(true);
  };

  const openEditColorDrawer = (color: RoofColorRow) => {
    setColorCodeTouched(true);
    setColorDraft({
      id: color.id,
      code: color.code,
      name_ar: color.name_ar,
      name_en: color.name_en,
      hex_color: `#${normalizeHexColor(color.hex_color)}`,
      is_active: color.is_active,
      sort_order: color.sort_order,
    });
    setColorDrawerError(null);
    setConfirmDeleteColorInDrawer(false);
    setIsColorDrawerOpen(true);
  };

  const closeColorDrawer = () => {
    if (isSavingColor || isDeletingColor) return;
    setIsColorDrawerOpen(false);
    setColorDrawerError(null);
    setConfirmDeleteColorInDrawer(false);
  };

  const handleColorNameEnChange = (value: string) => {
    setColorDraft((prev) => {
      if (!prev.id && !colorCodeTouched) {
        return { ...prev, name_en: value, code: slugifyIdentifier(value) };
      }
      return { ...prev, name_en: value };
    });
  };

  const handleSaveColor = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingColor || isDeletingColor) return;
    setColorDrawerError(null);

    const prepared = prepareRoofColorPayload(colorDraft, language);
    if (!prepared.ok) {
      setColorDrawerError(prepared.error);
      return;
    }

    const codeCollision = roofColors.some(
      (c) => c.code.toLowerCase() === prepared.payload.code && c.id !== colorDraft.id,
    );
    if (codeCollision) {
      setColorDrawerError(
        isRtl
          ? 'يوجد لون آخر بنفس الكود. اختر كوداً فريداً.'
          : 'Another color already uses this code. Choose a unique code.',
      );
      return;
    }

    setIsSavingColor(true);
    try {
      const result = await upsertRoofColor(accessToken, prepared.payload);
      if (!result.ok) {
        const msg = result.error || (isRtl ? 'تعذر حفظ اللون.' : 'Failed to save roof color.');
        setColorDrawerError(msg);
        onNotify('error', msg);
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      setIsColorDrawerOpen(false);
      if (refreshed === false) return;
      onNotify(
        'success',
        colorDraft.id
          ? isRtl
            ? 'تم تحديث بيانات اللون بنجاح.'
            : 'Roof color updated successfully.'
          : isRtl
            ? 'تمت إضافة اللون الجديد بنجاح.'
            : 'New roof color added.',
      );
    } finally {
      setIsSavingColor(false);
    }
  };

  const handleToggleColorActive = async (color: RoofColorRow) => {
    if (busyColorId) return;
    setBusyColorId(color.id);
    try {
      const result = await upsertRoofColor(accessToken, {
        id: color.id,
        code: color.code,
        name_ar: color.name_ar,
        name_en: color.name_en,
        hex_color: color.hex_color,
        is_active: !color.is_active,
        sort_order: color.sort_order,
      });
      if (!result.ok) {
        onNotify(
          'error',
          result.error || (isRtl ? 'تعذر تغيير حالة اللون.' : 'Failed to update color status.'),
        );
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        !color.is_active
          ? isRtl
            ? 'تم تفعيل اللون في الموقع.'
            : 'Color enabled on public site.'
          : isRtl
            ? 'تم إخفاء اللون من الموقع.'
            : 'Color hidden from public site.',
      );
    } finally {
      setBusyColorId(null);
    }
  };

  const handleDeleteColorById = async (colorId: string) => {
    if (busyColorId || isDeletingColor) return;
    setBusyColorId(colorId);
    setIsDeletingColor(true);
    setColorDrawerError(null);
    try {
      const result = await deleteRoofColor(accessToken, colorId);
      if (!result.ok) {
        const msg = result.error || (isRtl ? 'تعذر حذف اللون.' : 'Failed to delete color.');
        setColorDrawerError(msg);
        onNotify('error', msg);
        return;
      }
      setConfirmDeleteColorId(null);
      setConfirmDeleteColorInDrawer(false);
      setIsColorDrawerOpen(false);
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify('success', isRtl ? 'تم حذف اللون بنجاح.' : 'Roof color deleted.');
    } finally {
      setBusyColorId(null);
      setIsDeletingColor(false);
    }
  };

  // --- Starting Price Handler ---
  const handleSaveStartingPrice = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingPrice) return;
    setPriceError(null);

    const ar = startingPriceAr.trim();
    const en = startingPriceEn.trim();
    if (!ar || !en) {
      setPriceError(
        isRtl
          ? 'يرجى إدخال عبارة السعر الابتدائي باللغتين العربية والإنجليزية.'
          : 'Both Arabic and English starting price texts are required.',
      );
      return;
    }

    setIsSavingPrice(true);
    try {
      const result = await upsertSiteSettings(accessToken, {
        hero_starting_price_ar: ar,
        hero_starting_price_en: en,
      });
      if (!result.ok) {
        const msg = result.error || (isRtl ? 'تعذر حفظ السعر الابتدائي.' : 'Failed to save price.');
        setPriceError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم تحديث عبارة السعر الابتدائي بنجاح.' : 'Hero starting price updated.',
      );
    } finally {
      setIsSavingPrice(false);
    }
  };

  // --- Products Handlers ---
  const handleAddProduct = () => {
    setProductsError(null);
    const nextOrder =
      productsDraft.length > 0
        ? Math.max(...productsDraft.map((row) => row.item.sort_order ?? 0)) + 1
        : 1;
    setProductsDraft((prev) => [
      ...prev,
      {
        uid: makeDraftUid('prod'),
        item: {
          id: `product-${nextOrder}-${Date.now().toString(36).slice(-3)}`,
          name_ar: '',
          name_en: '',
          is_active: true,
          sort_order: nextOrder,
        },
      },
    ]);
  };

  const handleMoveProduct = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= productsDraft.length) return;
    setProductsError(null);
    setProductsDraft((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next.map((row, idx) => ({
        ...row,
        item: { ...row.item, sort_order: idx + 1 },
      }));
    });
  };

  const handleSaveProducts = async () => {
    if (isSavingProducts) return;
    setProductsError(null);
    const serialized = serializeProductsJson(
      productsDraft.map((row) => row.item),
      language,
    );
    if (!serialized.ok) {
      setProductsError(serialized.error);
      return;
    }

    setIsSavingProducts(true);
    try {
      const result = await upsertSiteSettings(accessToken, {
        products_json: serialized.json,
      });
      if (!result.ok) {
        const msg = result.error || (isRtl ? 'تعذر حفظ المنتجات.' : 'Failed to save products.');
        setProductsError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify('success', isRtl ? 'تم حفظ قائمة المنتجات بنجاح.' : 'Quoteable products saved.');
    } finally {
      setIsSavingProducts(false);
    }
  };

  // --- Thicknesses Handlers ---
  const handleAddThickness = () => {
    setThicknessesError(null);
    const nextOrder =
      thicknessesDraft.length > 0
        ? Math.max(...thicknessesDraft.map((row) => row.item.sort_order ?? 0)) + 1
        : 1;
    setThicknessesDraft((prev) => [
      ...prev,
      {
        uid: makeDraftUid('thick'),
        item: {
          id: '',
          label_ar: '',
          label_en: '',
          purlin_ar: '',
          purlin_en: '',
          is_active: true,
          sort_order: nextOrder,
        },
      },
    ]);
  };

  const handleMoveThickness = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= thicknessesDraft.length) return;
    setThicknessesError(null);
    setThicknessesDraft((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next.map((row, idx) => ({
        ...row,
        item: { ...row.item, sort_order: idx + 1 },
      }));
    });
  };

  const handleSaveThicknesses = async () => {
    if (isSavingThicknesses) return;
    setThicknessesError(null);
    const serialized = serializeThicknessesJson(
      thicknessesDraft.map((row) => row.item),
      language,
    );
    if (!serialized.ok) {
      setThicknessesError(serialized.error);
      return;
    }

    setIsSavingThicknesses(true);
    try {
      const result = await upsertSiteSettings(accessToken, {
        thicknesses_json: serialized.json,
      });
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ السماكات.' : 'Failed to save thicknesses.');
        setThicknessesError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم حفظ السماكات وقواعد المدادات بنجاح.' : 'Thicknesses & purlin rules saved.',
      );
    } finally {
      setIsSavingThicknesses(false);
    }
  };

  // --- Specs Handlers ---
  const handleToggleSpecActive = async (spec: RoofSpecRow) => {
    if (busySpecId) return;
    setBusySpecId(spec.id);
    try {
      const result = await upsertRoofSpec(accessToken, {
        ...spec,
        is_active: !spec.is_active,
      });
      if (!result.ok) {
        onNotify(
          'error',
          result.error || (isRtl ? 'تعذر تحديث حالة المواصفة.' : 'Failed to update spec status.'),
        );
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        !spec.is_active
          ? isRtl
            ? 'تم تفعيل بطاقة المواصفة.'
            : 'Specification card activated.'
          : isRtl
            ? 'تم إخفاء بطاقة المواصفة.'
            : 'Specification card hidden.',
      );
    } finally {
      setBusySpecId(null);
    }
  };

  const handleSaveSpec = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingSpec || isSavingSpec) return;
    setSpecDrawerError(null);

    const payload: RoofSpecRow = {
      id: editingSpec.id.trim(),
      title_ar: editingSpec.title_ar.trim(),
      title_en: editingSpec.title_en.trim(),
      value_ar: editingSpec.value_ar.trim(),
      value_en: editingSpec.value_en.trim(),
      desc_ar: editingSpec.desc_ar.trim(),
      desc_en: editingSpec.desc_en.trim(),
      is_active: editingSpec.is_active,
      sort_order: Number.isFinite(editingSpec.sort_order) ? Math.trunc(editingSpec.sort_order) : 0,
    };

    if (
      !payload.title_ar ||
      !payload.title_en ||
      !payload.value_ar ||
      !payload.value_en ||
      !payload.desc_ar ||
      !payload.desc_en
    ) {
      setSpecDrawerError(
        isRtl
          ? 'يرجى إكمال جميع الحقول العربية والإنجليزية لبطاقة المواصفة.'
          : 'All Arabic and English title, value, and description fields are required.',
      );
      return;
    }

    setIsSavingSpec(true);
    try {
      const result = await upsertRoofSpec(accessToken, payload);
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ المواصفة.' : 'Failed to save specification card.');
        setSpecDrawerError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      setEditingSpec(null);
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم تحديث بطاقة المواصفة الفنية بنجاح.' : 'Technical spec card updated.',
      );
    } finally {
      setIsSavingSpec(false);
    }
  };

  const pickerHexValue = FULL_6_HEX_PATTERN.test(colorDraft.hex_color.trim())
    ? `#${colorDraft.hex_color.trim().replace(/^#/, '').toLowerCase()}`
    : '#c65d47';

  return (
    <div data-testid="admin-specs-colors-module" className="space-y-6">
      {/* 1. Factory ASA Colors */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-terracotta-50 border border-terracotta-200 text-terracotta-600 flex items-center justify-center shrink-0">
              <Palette size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                {isRtl ? 'ألوان المصنع المعتمدة (ASA)' : 'Factory ASA Roof Colors'}
              </h2>
              <p className="text-xs text-gray-500">
                {isRtl
                  ? 'الألوان المفعلة تنعكس تلقائياً في مواصفات الموقع وقائمة طلب عرض السعر.'
                  : 'Active colors automatically sync to the public spec card and Quote modal.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddColorDrawer}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>{isRtl ? 'إضافة لون جديد' : 'Add Color'}</span>
          </button>
        </div>

        {orderedColors.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-[#F6F7F9] p-8 text-center text-xs sm:text-sm text-gray-500">
            {isRtl
              ? 'لا توجد ألوان مسجلة حالياً في قاعدة البيانات.'
              : 'No factory colors configured yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {orderedColors.map((color) => {
              const hex = normalizeHexColor(color.hex_color);
              const isBusy = busyColorId === color.id;
              return (
                <article
                  key={color.id}
                  className={`rounded-2xl border overflow-hidden transition-colors flex flex-col ${
                    color.is_active
                      ? 'border-[#E5E7EB] bg-white'
                      : 'border-gray-200 bg-gray-50 opacity-80'
                  }`}
                >
                  <div
                    className="h-20 px-3.5 py-2.5 flex items-start justify-between border-b border-black/10"
                    style={{ backgroundColor: `#${hex}` }}
                  >
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-900/80 backdrop-blur-xs text-white shadow-xs">
                      #{hex}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        color.is_active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800/80 text-amber-200'
                      }`}
                    >
                      {color.is_active
                        ? isRtl
                          ? 'مفعل'
                          : 'Active'
                        : isRtl
                          ? 'مخفي'
                          : 'Hidden'}
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold text-[#1E232A]">
                        {isRtl ? color.name_ar : color.name_en}
                      </div>
                      <div className="text-xs text-gray-500">
                        {isRtl ? color.name_en : color.name_ar}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-mono text-gray-400">
                        <span>{color.code}</span>
                        <span>•</span>
                        <span>#{color.sort_order}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-gray-100">
                      <button
                        type="button"
                        disabled={busyColorId !== null}
                        onClick={() => void handleToggleColorActive(color)}
                        aria-label={
                          color.is_active
                            ? isRtl
                              ? 'إخفاء اللون'
                              : 'Hide color'
                            : isRtl
                              ? 'تفعيل اللون'
                              : 'Activate color'
                        }
                        className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                          color.is_active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'border-gray-200 bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : color.is_active ? (
                          <Eye size={14} />
                        ) : (
                          <EyeOff size={14} />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyColorId !== null}
                        onClick={() => openEditColorDrawer(color)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-700 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Pencil size={13} />
                        <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                      </button>

                      {confirmDeleteColorId === color.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyColorId !== null}
                            onClick={() => void handleDeleteColorById(color.id)}
                            className="px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {isRtl ? 'تأكيد' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            disabled={busyColorId !== null}
                            onClick={() => setConfirmDeleteColorId(null)}
                            className="px-2 py-2 rounded-xl border border-gray-200 bg-white text-[11px] font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                          >
                            {isRtl ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyColorId !== null}
                          onClick={() => setConfirmDeleteColorId(color.id)}
                          aria-label={isRtl ? 'حذف اللون' : 'Delete color'}
                          className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Hero Starting Price */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <Tag size={19} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'شريط السعر الابتدائي بالواجهة الرئيسية' : 'Hero Starting Price Banner'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'يظهر أسفل وصف المصنع في القسم الرئيسي للموقع.'
                : 'Displayed prominently in the public Hero section.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveStartingPrice(e)} noValidate className="space-y-4">
          {priceError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{priceError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="hero-starting-price-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1.5"
              >
                {isRtl ? 'السعر الابتدائي (عربي)' : 'Starting Price (Arabic)'}
              </label>
              <input
                id="hero-starting-price-ar"
                type="text"
                dir="rtl"
                value={startingPriceAr}
                onChange={(e) => setStartingPriceAr(e.target.value)}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="hero-starting-price-en"
                className="block text-xs font-bold text-[#1E232A] mb-1.5"
              >
                {isRtl ? 'السعر الابتدائي (إنجليزي)' : 'Starting Price (English)'}
              </label>
              <input
                id="hero-starting-price-en"
                type="text"
                dir="ltr"
                value={startingPriceEn}
                onChange={(e) => setStartingPriceEn(e.target.value)}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingPrice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingPrice ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isRtl ? 'حفظ السعر الابتدائي' : 'Save Starting Price'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Quoteable Products */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Package size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                {isRtl ? 'المنتجات المتاحة لعرض السعر' : 'Quoteable Product Lines'}
              </h2>
              <p className="text-xs text-gray-500">
                {isRtl
                  ? 'تتحكم هذه القائمة في خيارات المنتجات داخل نموذج طلب عرض السعر.'
                  : 'Controls the product options inside the public Quote Request modal.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddProduct}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200/70 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>{isRtl ? 'إضافة منتج' : 'Add Product'}</span>
            </button>
            <button
              type="button"
              disabled={isSavingProducts}
              onClick={() => void handleSaveProducts()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingProducts ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>{isRtl ? 'حفظ المنتجات' : 'Save Products'}</span>
            </button>
          </div>
        </div>

        {productsError && (
          <div
            role="alert"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
          >
            <AlertCircle size={16} className="text-rose-600 shrink-0" />
            <span>{productsError}</span>
          </div>
        )}

        <div className="space-y-3">
          {productsDraft.map((row, idx) => {
            const item = row.item;
            return (
              <div
                key={row.uid}
                className={`rounded-xl border p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end ${
                  item.is_active !== false
                    ? 'border-gray-200 bg-[#F6F7F9]/60'
                    : 'border-gray-200 bg-gray-100/70 opacity-75'
                }`}
              >
                <div className="lg:col-span-2">
                  <label
                    htmlFor={`prod-id-${row.uid}`}
                    className="block text-[11px] font-semibold text-gray-600 mb-1"
                  >
                    {isRtl ? 'المعرف (ID)' : 'ID'}
                  </label>
                  <input
                    id={`prod-id-${row.uid}`}
                    type="text"
                    dir="ltr"
                    value={item.id}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductsDraft((prev) =>
                        prev.map((entry, rIdx) =>
                          rIdx === idx ? { ...entry, item: { ...entry.item, id: val } } : entry,
                        ),
                      );
                    }}
                    className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs font-mono text-[#1E232A]"
                  />
                </div>

                <div className="lg:col-span-4">
                  <label
                    htmlFor={`prod-ar-${row.uid}`}
                    className="block text-[11px] font-semibold text-gray-600 mb-1"
                  >
                    {isRtl ? 'اسم المنتج (عربي)' : 'Arabic Name'}
                  </label>
                  <input
                    id={`prod-ar-${row.uid}`}
                    type="text"
                    dir="rtl"
                    value={item.name_ar}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductsDraft((prev) =>
                        prev.map((entry, rIdx) =>
                          rIdx === idx
                            ? { ...entry, item: { ...entry.item, name_ar: val } }
                            : entry,
                        ),
                      );
                    }}
                    className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs text-[#1E232A]"
                  />
                </div>

                <div className="lg:col-span-4">
                  <label
                    htmlFor={`prod-en-${row.uid}`}
                    className="block text-[11px] font-semibold text-gray-600 mb-1"
                  >
                    {isRtl ? 'اسم المنتج (إنجليزي)' : 'English Name'}
                  </label>
                  <input
                    id={`prod-en-${row.uid}`}
                    type="text"
                    dir="ltr"
                    value={item.name_en}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductsDraft((prev) =>
                        prev.map((entry, rIdx) =>
                          rIdx === idx
                            ? { ...entry, item: { ...entry.item, name_en: val } }
                            : entry,
                        ),
                      );
                    }}
                    className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs text-[#1E232A]"
                  />
                </div>

                <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveProduct(idx, 'up')}
                    aria-label={isRtl ? 'تحريك المنتج لأعلى' : 'Move product up'}
                    className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === productsDraft.length - 1}
                    onClick={() => handleMoveProduct(idx, 'down')}
                    aria-label={isRtl ? 'تحريك المنتج لأسفل' : 'Move product down'}
                    className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProductsDraft((prev) =>
                        prev.map((entry, rIdx) =>
                          rIdx === idx
                            ? {
                                ...entry,
                                item: {
                                  ...entry.item,
                                  is_active: entry.item.is_active === false,
                                },
                              }
                            : entry,
                        ),
                      )
                    }
                    aria-label={
                      item.is_active !== false
                        ? isRtl
                          ? 'إخفاء المنتج'
                          : 'Disable product'
                        : isRtl
                          ? 'تفعيل المنتج'
                          : 'Enable product'
                    }
                    className={`p-2 rounded-lg border cursor-pointer ${
                      item.is_active !== false
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-gray-200 bg-gray-200 text-gray-600'
                    }`}
                  >
                    {item.is_active !== false ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button
                    type="button"
                    disabled={productsDraft.length <= 1}
                    onClick={() =>
                      setProductsDraft((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                    }
                    aria-label={isRtl ? 'حذف المنتج' : 'Remove product'}
                    className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Thicknesses & Purlin Rules */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              <Ruler size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                {isRtl ? 'السماكات ومسافات المدادات' : 'Thicknesses & Purlin Rules'}
              </h2>
              <p className="text-xs text-gray-500">
                {isRtl
                  ? 'السماكات المفعلة تنعكس تلقائياً في بطاقة السماكات ونموذج طلب عرض السعر.'
                  : 'Active thicknesses sync dynamically to the Thickness spec card and Quote modal.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddThickness}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200/70 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>{isRtl ? 'إضافة سماكة' : 'Add Thickness'}</span>
            </button>
            <button
              type="button"
              disabled={isSavingThicknesses}
              onClick={() => void handleSaveThicknesses()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingThicknesses ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>{isRtl ? 'حفظ السماكات' : 'Save Thicknesses'}</span>
            </button>
          </div>
        </div>

        {thicknessesError && (
          <div
            role="alert"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
          >
            <AlertCircle size={16} className="text-rose-600 shrink-0" />
            <span>{thicknessesError}</span>
          </div>
        )}

        <div className="space-y-3">
          {thicknessesDraft.map((row, idx) => {
            const item = row.item;
            return (
              <div
                key={row.uid}
                className={`rounded-xl border p-3.5 space-y-3 ${
                  item.is_active !== false
                    ? 'border-gray-200 bg-[#F6F7F9]/60'
                    : 'border-gray-200 bg-gray-100/70 opacity-75'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`thick-id-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'السُمك (ID)' : 'Value / ID'}
                    </label>
                    <input
                      id={`thick-id-${row.uid}`}
                      type="text"
                      dir="ltr"
                      value={item.id}
                      placeholder="2.0mm"
                      onChange={(e) => {
                        const val = e.target.value;
                        setThicknessesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx ? { ...entry, item: { ...entry.item, id: val } } : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs font-mono text-[#1E232A]"
                    />
                  </div>

                  <div className="lg:col-span-4">
                    <label
                      htmlFor={`thick-ar-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'العنوان (عربي)' : 'Arabic Label'}
                    </label>
                    <input
                      id={`thick-ar-${row.uid}`}
                      type="text"
                      dir="rtl"
                      value={item.label_ar}
                      onChange={(e) => {
                        const val = e.target.value;
                        setThicknessesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, label_ar: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs text-[#1E232A]"
                    />
                  </div>

                  <div className="lg:col-span-4">
                    <label
                      htmlFor={`thick-en-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'العنوان (إنجليزي)' : 'English Label'}
                    </label>
                    <input
                      id={`thick-en-${row.uid}`}
                      type="text"
                      dir="ltr"
                      value={item.label_en}
                      onChange={(e) => {
                        const val = e.target.value;
                        setThicknessesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, label_en: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs text-[#1E232A]"
                    />
                  </div>

                  <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveThickness(idx, 'up')}
                      aria-label={isRtl ? 'تحريك السماكة لأعلى' : 'Move thickness up'}
                      className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === thicknessesDraft.length - 1}
                      onClick={() => handleMoveThickness(idx, 'down')}
                      aria-label={isRtl ? 'تحريك السماكة لأسفل' : 'Move thickness down'}
                      className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setThicknessesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? {
                                  ...entry,
                                  item: {
                                    ...entry.item,
                                    is_active: entry.item.is_active === false,
                                  },
                                }
                              : entry,
                          ),
                        )
                      }
                      aria-label={
                        item.is_active !== false
                          ? isRtl
                            ? 'إخفاء السماكة'
                            : 'Disable thickness'
                          : isRtl
                            ? 'تفعيل السماكة'
                            : 'Enable thickness'
                      }
                      className={`p-2 rounded-lg border cursor-pointer ${
                        item.is_active !== false
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-gray-200 bg-gray-200 text-gray-600'
                      }`}
                    >
                      {item.is_active !== false ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                    <button
                      type="button"
                      disabled={thicknessesDraft.length <= 1}
                      onClick={() =>
                        setThicknessesDraft((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      aria-label={isRtl ? 'حذف السماكة' : 'Remove thickness'}
                      className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`thick-purlin-ar-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'قاعدة المدادات (عربي)' : 'Purlin Rule (Arabic)'}
                    </label>
                    <input
                      id={`thick-purlin-ar-${row.uid}`}
                      type="text"
                      dir="rtl"
                      value={item.purlin_ar ?? ''}
                      placeholder="مدادات ≤75 سم"
                      onChange={(e) => {
                        const val = e.target.value;
                        setThicknessesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, purlin_ar: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs text-[#1E232A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`thick-purlin-en-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'قاعدة المدادات (إنجليزي)' : 'Purlin Rule (English)'}
                    </label>
                    <input
                      id={`thick-purlin-en-${row.uid}`}
                      type="text"
                      dir="ltr"
                      value={item.purlin_en ?? ''}
                      placeholder="Purlins ≤75 cm"
                      onChange={(e) => {
                        const val = e.target.value;
                        setThicknessesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, purlin_en: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-2.5 py-2 text-xs text-[#1E232A]"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. 10 Technical Specifications Cards */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <SlidersHorizontal size={20} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'بطاقات المواصفات الهندسية (10 بطاقات)' : 'Technical Specification Cards'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'تعديل قيم وأوصاف الاختبارات الهندسية (ASTM / UL 94) والضمان.'
                : 'Edit engineering lab values (ASTM / UL 94), technical copy, and visibility.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orderedSpecs.map((spec) => {
            const isBusy = busySpecId === spec.id;
            return (
              <article
                key={spec.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  spec.is_active
                    ? 'border-[#E5E7EB] bg-[#F6F7F9]/50'
                    : 'border-gray-200 bg-gray-100 opacity-75'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-gray-400">
                        <Layers size={11} />
                        {spec.id} · #{spec.sort_order}
                      </span>
                      <h3 className="text-sm font-extrabold text-[#1E232A]">
                        {isRtl ? spec.title_ar : spec.title_en}
                      </h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        spec.is_active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {spec.is_active
                        ? isRtl
                          ? 'ظاهر'
                          : 'Active'
                        : isRtl
                          ? 'مخفي'
                          : 'Hidden'}
                    </span>
                  </div>

                  <div className="inline-block px-2.5 py-1 rounded-lg bg-terracotta-50 border border-terracotta-200 text-xs font-bold text-terracotta-800">
                    {isRtl ? spec.value_ar : spec.value_en}
                  </div>

                  <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                    {isRtl ? spec.desc_ar : spec.desc_en}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200/80">
                  <button
                    type="button"
                    disabled={busySpecId !== null}
                    onClick={() => void handleToggleSpecActive(spec)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                      spec.is_active
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : spec.is_active ? (
                      <Eye size={13} />
                    ) : (
                      <EyeOff size={13} />
                    )}
                    <span>
                      {spec.is_active
                        ? isRtl
                          ? 'مفعل'
                          : 'Active'
                        : isRtl
                          ? 'مخفي'
                          : 'Hidden'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid={`edit-spec-${spec.id}`}
                    disabled={busySpecId !== null}
                    onClick={() => {
                      setSpecDrawerError(null);
                      setEditingSpec({ ...spec });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-700 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer"
                  >
                    <Pencil size={13} />
                    <span>{isRtl ? 'تعديل المواصفة' : 'Edit Spec'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Add / Edit Color Drawer */}
      <AdminDrawer
        isOpen={isColorDrawerOpen}
        onClose={closeColorDrawer}
        widthClassName="max-w-lg"
        title={
          colorDraft.id
            ? isRtl
              ? 'تعديل لون المصنع'
              : 'Edit Factory Color'
            : isRtl
              ? 'إضافة لون مصنع جديد'
              : 'Add Factory Color'
        }
        subtitle={
          isRtl
            ? 'اختر الدرجة اللونية وأدخل الأسماء بالعربية والإنجليزية.'
            : 'Choose a hex color swatch and enter bilingual names.'
        }
        closeAriaLabel={isRtl ? 'إغلاق نافذة اللون' : 'Close color drawer'}
        footer={
          <div className="space-y-3">
            {colorDraft.id && confirmDeleteColorInDrawer && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <span className="font-semibold">
                  {isRtl ? 'حذف هذا اللون نهائياً؟' : 'Delete this roof color permanently?'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isDeletingColor}
                    onClick={() => setConfirmDeleteColorInDrawer(false)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 font-semibold cursor-pointer"
                  >
                    {isRtl ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingColor}
                    onClick={() => colorDraft.id && void handleDeleteColorById(colorDraft.id)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                  >
                    {isDeletingColor && <Loader2 size={12} className="animate-spin" />}
                    <span>{isRtl ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {colorDraft.id && !confirmDeleteColorInDrawer ? (
                <button
                  type="button"
                  disabled={isSavingColor || isDeletingColor}
                  onClick={() => setConfirmDeleteColorInDrawer(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>{isRtl ? 'حذف اللون' : 'Delete Color'}</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingColor || isDeletingColor}
                  onClick={closeColorDrawer}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  form="admin-color-form"
                  disabled={isSavingColor || isDeletingColor}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isSavingColor ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  <span>{isRtl ? 'حفظ اللون' : 'Save Color'}</span>
                </button>
              </div>
            </div>
          </div>
        }
      >
        <form
          id="admin-color-form"
          onSubmit={(e) => void handleSaveColor(e)}
          noValidate
          className="space-y-4"
        >
          {colorDrawerError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{colorDrawerError}</span>
            </div>
          )}

          {/* Swatch Preview + Native Color Picker + Hex Text */}
          <div className="rounded-2xl border border-gray-200 bg-[#F6F7F9] p-4 space-y-3">
            <div
              className={`h-16 rounded-xl border border-black/10 flex items-center justify-between px-4 ${getContrastTextClass(pickerHexValue)}`}
              style={{ backgroundColor: pickerHexValue }}
            >
              <span className="text-xs font-bold">
                {colorDraft.name_en || colorDraft.name_ar || (isRtl ? 'معاينة اللون' : 'Swatch Preview')}
              </span>
              <span className="font-mono text-xs font-bold">{colorDraft.hex_color}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label
                  htmlFor="color-native-picker"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'منتقي اللون' : 'Color Picker'}
                </label>
                <input
                  id="color-native-picker"
                  type="color"
                  value={pickerHexValue}
                  onChange={(e) =>
                    setColorDraft((prev) => ({
                      ...prev,
                      hex_color: e.target.value.toUpperCase(),
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-gray-200 bg-white p-1 cursor-pointer"
                />
              </div>

              <div>
                <label
                  htmlFor="color-hex-code"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'كود اللون (Hex Code)' : 'Hex Code'}
                </label>
                <input
                  id="color-hex-code"
                  type="text"
                  dir="ltr"
                  value={colorDraft.hex_color}
                  onChange={(e) =>
                    setColorDraft((prev) => ({ ...prev, hex_color: e.target.value }))
                  }
                  placeholder="#C65D47"
                  className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="color-name-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'اسم اللون (عربي) *' : 'Arabic Color Name *'}
              </label>
              <input
                id="color-name-ar"
                type="text"
                dir="rtl"
                value={colorDraft.name_ar}
                onChange={(e) =>
                  setColorDraft((prev) => ({ ...prev, name_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="color-name-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'اسم اللون (إنجليزي) *' : 'English Color Name *'}
              </label>
              <input
                id="color-name-en"
                type="text"
                dir="ltr"
                value={colorDraft.name_en}
                onChange={(e) => handleColorNameEnChange(e.target.value)}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label htmlFor="color-code" className="block text-xs font-bold text-[#1E232A] mb-1">
                {isRtl ? 'الكود البرمجي (Code) *' : 'Color Code *'}
              </label>
              <input
                id="color-code"
                type="text"
                dir="ltr"
                value={colorDraft.code}
                onChange={(e) => {
                  setColorCodeTouched(true);
                  setColorDraft((prev) => ({ ...prev, code: e.target.value }));
                }}
                placeholder="terracotta"
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="color-sort-order"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'ترتيب العرض' : 'Sort Order'}
              </label>
              <input
                id="color-sort-order"
                type="number"
                value={colorDraft.sort_order}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  setColorDraft((prev) => ({
                    ...prev,
                    sort_order: Number.isFinite(num) ? num : 0,
                  }));
                }}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A] tabular-nums"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#F6F7F9] cursor-pointer">
            <span className="text-xs font-bold text-[#1E232A]">
              {isRtl ? 'لون مفعل وظاهر للعملاء' : 'Active & Visible on Public Site'}
            </span>
            <input
              type="checkbox"
              checked={colorDraft.is_active}
              onChange={(e) =>
                setColorDraft((prev) => ({ ...prev, is_active: e.target.checked }))
              }
              className="h-4 w-4 accent-terracotta-600 rounded cursor-pointer"
            />
          </label>
        </form>
      </AdminDrawer>

      {/* Edit Technical Spec Drawer */}
      <AdminDrawer
        isOpen={Boolean(editingSpec)}
        onClose={() => {
          if (!isSavingSpec) {
            setEditingSpec(null);
            setSpecDrawerError(null);
          }
        }}
        widthClassName="max-w-2xl"
        title={isRtl ? 'تعديل بطاقة المواصفة الفنية' : 'Edit Technical Specification Card'}
        subtitle={editingSpec ? editingSpec.id : undefined}
        closeAriaLabel={isRtl ? 'إغلاق نافذة المواصفة' : 'Close specification drawer'}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSavingSpec}
              onClick={() => {
                setEditingSpec(null);
                setSpecDrawerError(null);
              }}
              className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="admin-spec-form"
              disabled={isSavingSpec}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
            >
              {isSavingSpec ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isRtl ? 'حفظ المواصفة' : 'Save Spec'}</span>
            </button>
          </div>
        }
      >
        {editingSpec && (
          <form
            id="admin-spec-form"
            onSubmit={(e) => void handleSaveSpec(e)}
            noValidate
            className="space-y-4"
          >
            {specDrawerError && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
              >
                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                <span>{specDrawerError}</span>
              </div>
            )}

            {(editingSpec.id === 'colors' || editingSpec.id === 'thickness') && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isRtl
                    ? 'ملاحظة: يتم تحديث قيمة هذه البطاقة تلقائياً على الموقع حسب الألوان أو السماكات المفعلة أعلاه.'
                    : 'Note: The public site dynamically derives this card value from your active colors or thicknesses above.'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="spec-title-ar"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'عنوان المواصفة (عربي) *' : 'Arabic Title *'}
                </label>
                <input
                  id="spec-title-ar"
                  type="text"
                  dir="rtl"
                  value={editingSpec.title_ar}
                  onChange={(e) =>
                    setEditingSpec((prev) => (prev ? { ...prev, title_ar: e.target.value } : prev))
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
                />
              </div>

              <div>
                <label
                  htmlFor="spec-title-en"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'عنوان المواصفة (إنجليزي) *' : 'English Title *'}
                </label>
                <input
                  id="spec-title-en"
                  type="text"
                  dir="ltr"
                  value={editingSpec.title_en}
                  onChange={(e) =>
                    setEditingSpec((prev) => (prev ? { ...prev, title_en: e.target.value } : prev))
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
                />
              </div>

              <div>
                <label
                  htmlFor="spec-value-ar"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'القيمة الهندسية (عربي) *' : 'Arabic Value *'}
                </label>
                <input
                  id="spec-value-ar"
                  type="text"
                  dir="rtl"
                  value={editingSpec.value_ar}
                  onChange={(e) =>
                    setEditingSpec((prev) => (prev ? { ...prev, value_ar: e.target.value } : prev))
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
                />
              </div>

              <div>
                <label
                  htmlFor="spec-value-en"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'القيمة الهندسية (إنجليزي) *' : 'English Value *'}
                </label>
                <input
                  id="spec-value-en"
                  type="text"
                  dir="ltr"
                  value={editingSpec.value_en}
                  onChange={(e) =>
                    setEditingSpec((prev) => (prev ? { ...prev, value_en: e.target.value } : prev))
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="spec-desc-ar"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'الوصف التفصيلي (عربي) *' : 'Arabic Description *'}
                </label>
                <textarea
                  id="spec-desc-ar"
                  rows={4}
                  dir="rtl"
                  value={editingSpec.desc_ar}
                  onChange={(e) =>
                    setEditingSpec((prev) => (prev ? { ...prev, desc_ar: e.target.value } : prev))
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
                />
              </div>

              <div>
                <label
                  htmlFor="spec-desc-en"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'الوصف التفصيلي (إنجليزي) *' : 'English Description *'}
                </label>
                <textarea
                  id="spec-desc-en"
                  rows={4}
                  dir="ltr"
                  value={editingSpec.desc_en}
                  onChange={(e) =>
                    setEditingSpec((prev) => (prev ? { ...prev, desc_en: e.target.value } : prev))
                  }
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
              <div>
                <label
                  htmlFor="spec-sort-order"
                  className="block text-xs font-bold text-[#1E232A] mb-1"
                >
                  {isRtl ? 'ترتيب العرض' : 'Sort Order'}
                </label>
                <input
                  id="spec-sort-order"
                  type="number"
                  value={editingSpec.sort_order}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setEditingSpec((prev) =>
                      prev ? { ...prev, sort_order: Number.isFinite(num) ? num : 0 } : prev,
                    );
                  }}
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A] tabular-nums"
                />
              </div>

              <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#F6F7F9] cursor-pointer">
                <span className="text-xs font-bold text-[#1E232A]">
                  {isRtl ? 'ظاهر في صفحة المواصفات' : 'Active in Public Specs'}
                </span>
                <input
                  type="checkbox"
                  checked={editingSpec.is_active}
                  onChange={(e) =>
                    setEditingSpec((prev) =>
                      prev ? { ...prev, is_active: e.target.checked } : prev,
                    )
                  }
                  className="h-4 w-4 accent-terracotta-600 rounded cursor-pointer"
                />
              </label>
            </div>
          </form>
        )}
      </AdminDrawer>
    </div>
  );
};

export default AdminSpecsAndColors;
