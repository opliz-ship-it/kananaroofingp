import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Briefcase,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';
import { content } from '../../data/content';
import {
  deleteFaqItem,
  upsertFaqItem,
  upsertSiteSettings,
  type FaqItemRow,
  type SiteSettingsMap,
} from '../../lib/supabase';
import AdminDrawer from './AdminDrawer';
import {
  makeDraftUid,
  toKeyedDraftRows,
  type KeyedDraftRow,
} from './draftKeys';

export interface AdminContentAndFaqProps {
  language: SiteLang;
  accessToken: string;
  faqItems: FaqItemRow[];
  siteSettings: SiteSettingsMap;
  onRefreshAll: (options?: { silent?: boolean }) => Promise<void | boolean>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export interface RawServiceJsonItem {
  id?: string;
  title_ar: string;
  title_en: string;
  desc_ar: string;
  desc_en: string;
  sort_order?: number;
}

export interface RawBilingualTextItem {
  title_ar: string;
  title_en: string;
  desc_ar: string;
  desc_en: string;
}

export interface RawAboutJson {
  title_ar?: string;
  title_en?: string;
  subtitle_ar?: string;
  subtitle_en?: string;
  story_ar?: string;
  story_en?: string;
  our_values_title_ar?: string;
  our_values_title_en?: string;
  our_values_text_ar?: string;
  our_values_text_en?: string;
  mission_title_ar?: string;
  mission_title_en?: string;
  vision_title_ar?: string;
  vision_title_en?: string;
  vision_ar?: string;
  vision_en?: string;
  values_title_ar?: string;
  values_title_en?: string;
  mission?: RawBilingualTextItem[];
  values?: RawBilingualTextItem[];
}

export type ContentSerializationResult =
  | { ok: true; json: string }
  | { ok: false; error: string };

interface FaqDraft {
  id?: string;
  question_ar: string;
  question_en: string;
  answer_ar: string;
  answer_en: string;
  sort_order: number;
  is_active: boolean;
}

interface KeyedAboutDraft extends Omit<Required<RawAboutJson>, 'mission' | 'values'> {
  mission: Array<KeyedDraftRow<RawBilingualTextItem>>;
  values: Array<KeyedDraftRow<RawBilingualTextItem>>;
}

function toKeyedAboutDraft(about: Required<RawAboutJson>): KeyedAboutDraft {
  return {
    ...about,
    mission: toKeyedDraftRows('mission', about.mission),
    values: toKeyedDraftRows('val', about.values),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function slugifyServiceTitle(raw: string, fallbackIndex: number): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `service-${fallbackIndex + 1}`;
}

function defaultServicesList(): RawServiceJsonItem[] {
  return content.en.services.items.map((enItem, idx) => {
    const arItem = content.ar.services.items[idx] ?? enItem;
    return {
      id: slugifyServiceTitle(enItem.title, idx),
      title_ar: arItem.title,
      title_en: enItem.title,
      desc_ar: arItem.desc,
      desc_en: enItem.desc,
      sort_order: idx + 1,
    };
  });
}

function defaultAboutObject(): Required<RawAboutJson> {
  const ar = content.ar.about;
  const en = content.en.about;
  return {
    title_ar: ar.title,
    title_en: en.title,
    subtitle_ar: ar.subtitle,
    subtitle_en: en.subtitle,
    story_ar: ar.story,
    story_en: en.story,
    our_values_title_ar: ar.our_values_title,
    our_values_title_en: en.our_values_title,
    our_values_text_ar: ar.our_values_text,
    our_values_text_en: en.our_values_text,
    mission_title_ar: ar.mission_title,
    mission_title_en: en.mission_title,
    vision_title_ar: ar.vision_title,
    vision_title_en: en.vision_title,
    vision_ar: ar.vision,
    vision_en: en.vision,
    values_title_ar: ar.values_title,
    values_title_en: en.values_title,
    mission: en.mission.map((enItem, idx) => {
      const arItem = ar.mission[idx] ?? enItem;
      return {
        title_ar: arItem.title,
        title_en: enItem.title,
        desc_ar: arItem.desc,
        desc_en: enItem.desc,
      };
    }),
    values: en.values.map((enItem, idx) => {
      const arItem = ar.values[idx] ?? enItem;
      return {
        title_ar: arItem.title,
        title_en: enItem.title,
        desc_ar: arItem.desc,
        desc_en: enItem.desc,
      };
    }),
  };
}

function parseServicesFromSettings(raw: string | undefined): RawServiceJsonItem[] {
  if (!isNonEmpty(raw)) return defaultServicesList();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaultServicesList();
    const items: RawServiceJsonItem[] = [];
    for (const entry of parsed) {
      if (!isRecord(entry)) continue;
      if (
        !isNonEmpty(entry.title_ar) ||
        !isNonEmpty(entry.title_en) ||
        !isNonEmpty(entry.desc_ar) ||
        !isNonEmpty(entry.desc_en)
      ) {
        continue;
      }
      items.push({
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id.trim()
            : slugifyServiceTitle(entry.title_en, items.length),
        title_ar: entry.title_ar.trim(),
        title_en: entry.title_en.trim(),
        desc_ar: entry.desc_ar.trim(),
        desc_en: entry.desc_en.trim(),
        sort_order:
          typeof entry.sort_order === 'number' && Number.isFinite(entry.sort_order)
            ? Math.trunc(entry.sort_order)
            : items.length + 1,
      });
    }
    return items.length > 0
      ? items.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : defaultServicesList();
  } catch {
    return defaultServicesList();
  }
}

function parseBilingualPairs(raw: unknown, fallback: RawBilingualTextItem[]): RawBilingualTextItem[] {
  if (!Array.isArray(raw)) return fallback;
  const items: RawBilingualTextItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    if (
      !isNonEmpty(entry.title_ar) ||
      !isNonEmpty(entry.title_en) ||
      !isNonEmpty(entry.desc_ar) ||
      !isNonEmpty(entry.desc_en)
    ) {
      continue;
    }
    items.push({
      title_ar: entry.title_ar.trim(),
      title_en: entry.title_en.trim(),
      desc_ar: entry.desc_ar.trim(),
      desc_en: entry.desc_en.trim(),
    });
  }
  return items.length > 0 ? items : fallback;
}

function parseAboutFromSettings(raw: string | undefined): Required<RawAboutJson> {
  const defaults = defaultAboutObject();
  if (!isNonEmpty(raw)) return defaults;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return defaults;
    const pick = (val: unknown, fallbackVal: string) =>
      isNonEmpty(val) ? val.trim() : fallbackVal;
    return {
      title_ar: pick(parsed.title_ar, defaults.title_ar),
      title_en: pick(parsed.title_en, defaults.title_en),
      subtitle_ar: pick(parsed.subtitle_ar, defaults.subtitle_ar),
      subtitle_en: pick(parsed.subtitle_en, defaults.subtitle_en),
      story_ar: pick(parsed.story_ar, defaults.story_ar),
      story_en: pick(parsed.story_en, defaults.story_en),
      our_values_title_ar: pick(parsed.our_values_title_ar, defaults.our_values_title_ar),
      our_values_title_en: pick(parsed.our_values_title_en, defaults.our_values_title_en),
      our_values_text_ar: pick(parsed.our_values_text_ar, defaults.our_values_text_ar),
      our_values_text_en: pick(parsed.our_values_text_en, defaults.our_values_text_en),
      mission_title_ar: pick(parsed.mission_title_ar, defaults.mission_title_ar),
      mission_title_en: pick(parsed.mission_title_en, defaults.mission_title_en),
      vision_title_ar: pick(parsed.vision_title_ar, defaults.vision_title_ar),
      vision_title_en: pick(parsed.vision_title_en, defaults.vision_title_en),
      vision_ar: pick(parsed.vision_ar, defaults.vision_ar),
      vision_en: pick(parsed.vision_en, defaults.vision_en),
      values_title_ar: pick(parsed.values_title_ar, defaults.values_title_ar),
      values_title_en: pick(parsed.values_title_en, defaults.values_title_en),
      mission: parseBilingualPairs(parsed.mission, defaults.mission),
      values: parseBilingualPairs(parsed.values, defaults.values),
    };
  } catch {
    return defaults;
  }
}

/**
 * Validates and serializes bilingual services cards matching `SiteDataContext.RawServiceJsonItem`.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function serializeServicesJson(
  items: RawServiceJsonItem[],
  language: SiteLang = 'en',
): ContentSerializationResult {
  const isAr = language === 'ar';
  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      error: isAr
        ? 'يجب الإبقاء على خدمة واحدة على الأقل قبل الحفظ.'
        : 'At least one service item is required.',
    };
  }

  const normalized: RawServiceJsonItem[] = [];
  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    const titleAr = item.title_ar.trim();
    const titleEn = item.title_en.trim();
    const descAr = item.desc_ar.trim();
    const descEn = item.desc_en.trim();

    if (!titleAr || !titleEn || !descAr || !descEn) {
      return {
        ok: false,
        error: isAr
          ? `يرجى إكمال العنوان والوصف بالعربية والإنجليزية للخدمة رقم ${idx + 1}.`
          : `Service #${idx + 1} requires non-empty Arabic and English titles and descriptions.`,
      };
    }

    normalized.push({
      id: item.id?.trim() || slugifyServiceTitle(titleEn, idx),
      title_ar: titleAr,
      title_en: titleEn,
      desc_ar: descAr,
      desc_en: descEn,
      sort_order:
        typeof item.sort_order === 'number' && Number.isFinite(item.sort_order)
          ? Math.trunc(item.sort_order)
          : idx + 1,
    });
  }

  return { ok: true, json: JSON.stringify(normalized) };
}

function validateOptionalTitlePair(
  arVal: string | undefined,
  enVal: string | undefined,
): boolean {
  if (arVal !== undefined && !arVal.trim()) return false;
  if (enVal !== undefined && !enVal.trim()) return false;
  return true;
}

function validateBilingualItemsList(
  items: RawBilingualTextItem[] | undefined,
): RawBilingualTextItem[] | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const cleaned: RawBilingualTextItem[] = [];
  for (const item of items) {
    const titleAr = item.title_ar.trim();
    const titleEn = item.title_en.trim();
    const descAr = item.desc_ar.trim();
    const descEn = item.desc_en.trim();
    if (!titleAr || !titleEn || !descAr || !descEn) {
      return null;
    }
    cleaned.push({
      title_ar: titleAr,
      title_en: titleEn,
      desc_ar: descAr,
      desc_en: descEn,
    });
  }
  return cleaned;
}

/**
 * Validates and serializes the About page profile object matching `SiteDataContext.RawAboutJson`.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function serializeAboutJson(
  about: RawAboutJson,
  language: SiteLang = 'en',
): ContentSerializationResult {
  const isAr = language === 'ar';
  if (typeof about !== 'object' || about === null || Array.isArray(about)) {
    return {
      ok: false,
      error: isAr ? 'بيانات صفحة من نحن غير صالحة.' : 'Invalid About section payload.',
    };
  }

  const requiredStringValues = [
    about.subtitle_ar,
    about.subtitle_en,
    about.story_ar,
    about.story_en,
    about.our_values_title_ar,
    about.our_values_title_en,
    about.our_values_text_ar,
    about.our_values_text_en,
    about.vision_title_ar,
    about.vision_title_en,
    about.vision_ar,
    about.vision_en,
  ];

  for (const val of requiredStringValues) {
    if (typeof val !== 'string' || !val.trim()) {
      return {
        ok: false,
        error: isAr
          ? 'يرجى إكمال كافة الحقول الأساسية في قسم من نحن (القصة، الجودة، الرؤية والعناوين).'
          : 'All required About fields (subtitle, story, quality commitment, and vision) must be filled.',
      };
    }
  }

  if (
    !validateOptionalTitlePair(about.title_ar, about.title_en) ||
    !validateOptionalTitlePair(about.mission_title_ar, about.mission_title_en) ||
    !validateOptionalTitlePair(about.values_title_ar, about.values_title_en)
  ) {
    return {
      ok: false,
      error: isAr
        ? 'يرجى عدم ترك عناوين الأقسام فارغة.'
        : 'Section titles cannot be blank when provided.',
    };
  }

  const mission = validateBilingualItemsList(about.mission);
  if (!mission) {
    return {
      ok: false,
      error: isAr
        ? 'يرجى إكمال بنود المهمة (Mission) بالعربية والإنجليزية بدون حقول فارغة.'
        : 'Mission items must be non-empty with valid Arabic and English titles and descriptions.',
    };
  }

  const values = validateBilingualItemsList(about.values);
  if (!values) {
    return {
      ok: false,
      error: isAr
        ? 'يرجى إكمال بنود المزايا (Values) بالعربية والإنجليزية بدون حقول فارغة.'
        : 'Values items must be non-empty with valid Arabic and English titles and descriptions.',
    };
  }

  const payload: RawAboutJson = {
    ...(about.title_ar?.trim() ? { title_ar: about.title_ar.trim() } : {}),
    ...(about.title_en?.trim() ? { title_en: about.title_en.trim() } : {}),
    subtitle_ar: about.subtitle_ar!.trim(),
    subtitle_en: about.subtitle_en!.trim(),
    story_ar: about.story_ar!.trim(),
    story_en: about.story_en!.trim(),
    our_values_title_ar: about.our_values_title_ar!.trim(),
    our_values_title_en: about.our_values_title_en!.trim(),
    our_values_text_ar: about.our_values_text_ar!.trim(),
    our_values_text_en: about.our_values_text_en!.trim(),
    ...(about.mission_title_ar?.trim() ? { mission_title_ar: about.mission_title_ar.trim() } : {}),
    ...(about.mission_title_en?.trim() ? { mission_title_en: about.mission_title_en.trim() } : {}),
    vision_title_ar: about.vision_title_ar!.trim(),
    vision_title_en: about.vision_title_en!.trim(),
    vision_ar: about.vision_ar!.trim(),
    vision_en: about.vision_en!.trim(),
    ...(about.values_title_ar?.trim() ? { values_title_ar: about.values_title_ar.trim() } : {}),
    ...(about.values_title_en?.trim() ? { values_title_en: about.values_title_en.trim() } : {}),
    mission,
    values,
  };

  return { ok: true, json: JSON.stringify(payload) };
}

const AdminContentAndFaq: React.FC<AdminContentAndFaqProps> = ({
  language,
  accessToken,
  faqItems,
  siteSettings,
  onRefreshAll,
  onNotify,
}) => {
  const isRtl = language === 'ar';

  // --- 1. Hero Copy State ---
  const [heroForm, setHeroForm] = useState({
    company_name_ar: siteSettings.company_name_ar?.trim() || content.ar.companyName,
    company_name_en: siteSettings.company_name_en?.trim() || content.en.companyName,
    hero_title_ar: siteSettings.hero_title_ar?.trim() || content.ar.hero.title,
    hero_title_en: siteSettings.hero_title_en?.trim() || content.en.hero.title,
    hero_subtitle_ar: siteSettings.hero_subtitle_ar?.trim() || content.ar.hero.subtitle,
    hero_subtitle_en: siteSettings.hero_subtitle_en?.trim() || content.en.hero.subtitle,
    hero_description_ar: siteSettings.hero_description_ar?.trim() || content.ar.hero.description,
    hero_description_en: siteSettings.hero_description_en?.trim() || content.en.hero.description,
  });
  const [isSavingHero, setIsSavingHero] = useState(false);
  const [heroError, setHeroError] = useState<string | null>(null);

  // --- 2. Services State ---
  const [servicesDraft, setServicesDraft] = useState<Array<KeyedDraftRow<RawServiceJsonItem>>>(
    () => toKeyedDraftRows('svc', parseServicesFromSettings(siteSettings.services_json)),
  );
  const [isSavingServices, setIsSavingServices] = useState(false);
  const [servicesError, setServicesError] = useState<string | null>(null);

  // --- 3. About State ---
  const [aboutDraft, setAboutDraft] = useState<KeyedAboutDraft>(() =>
    toKeyedAboutDraft(parseAboutFromSettings(siteSettings.about_json)),
  );
  const [isSavingAbout, setIsSavingAbout] = useState(false);
  const [aboutError, setAboutError] = useState<string | null>(null);

  // --- 4. FAQ State ---
  const [busyFaqId, setBusyFaqId] = useState<string | null>(null);
  const [confirmDeleteFaqId, setConfirmDeleteFaqId] = useState<string | null>(null);
  const [isFaqDrawerOpen, setIsFaqDrawerOpen] = useState(false);
  const [faqDraft, setFaqDraft] = useState<FaqDraft>({
    question_ar: '',
    question_en: '',
    answer_ar: '',
    answer_en: '',
    sort_order: 1,
    is_active: true,
  });
  const [isSavingFaq, setIsSavingFaq] = useState(false);
  const [isDeletingFaq, setIsDeletingFaq] = useState(false);
  const [confirmDeleteFaqInDrawer, setConfirmDeleteFaqInDrawer] = useState(false);
  const [faqDrawerError, setFaqDrawerError] = useState<string | null>(null);

  useEffect(() => {
    setHeroForm({
      company_name_ar: siteSettings.company_name_ar?.trim() || content.ar.companyName,
      company_name_en: siteSettings.company_name_en?.trim() || content.en.companyName,
      hero_title_ar: siteSettings.hero_title_ar?.trim() || content.ar.hero.title,
      hero_title_en: siteSettings.hero_title_en?.trim() || content.en.hero.title,
      hero_subtitle_ar: siteSettings.hero_subtitle_ar?.trim() || content.ar.hero.subtitle,
      hero_subtitle_en: siteSettings.hero_subtitle_en?.trim() || content.en.hero.subtitle,
      hero_description_ar:
        siteSettings.hero_description_ar?.trim() || content.ar.hero.description,
      hero_description_en:
        siteSettings.hero_description_en?.trim() || content.en.hero.description,
    });
  }, [
    siteSettings.company_name_ar,
    siteSettings.company_name_en,
    siteSettings.hero_title_ar,
    siteSettings.hero_title_en,
    siteSettings.hero_subtitle_ar,
    siteSettings.hero_subtitle_en,
    siteSettings.hero_description_ar,
    siteSettings.hero_description_en,
  ]);

  useEffect(() => {
    setServicesDraft(
      toKeyedDraftRows('svc', parseServicesFromSettings(siteSettings.services_json)),
    );
  }, [siteSettings.services_json]);

  useEffect(() => {
    setAboutDraft(toKeyedAboutDraft(parseAboutFromSettings(siteSettings.about_json)));
  }, [siteSettings.about_json]);

  const orderedFaqs = useMemo(
    () =>
      [...faqItems].sort(
        (a, b) => a.sort_order - b.sort_order || a.question_en.localeCompare(b.question_en),
      ),
    [faqItems],
  );

  const nextFaqSortOrder = useMemo(() => {
    if (orderedFaqs.length === 0) return 1;
    return Math.max(...orderedFaqs.map((item) => item.sort_order)) + 1;
  }, [orderedFaqs]);

  // --- Hero Save ---
  const handleSaveHero = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingHero) return;
    setHeroError(null);

    const payload = {
      company_name_ar: heroForm.company_name_ar.trim(),
      company_name_en: heroForm.company_name_en.trim(),
      hero_title_ar: heroForm.hero_title_ar.trim(),
      hero_title_en: heroForm.hero_title_en.trim(),
      hero_subtitle_ar: heroForm.hero_subtitle_ar.trim(),
      hero_subtitle_en: heroForm.hero_subtitle_en.trim(),
      hero_description_ar: heroForm.hero_description_ar.trim(),
      hero_description_en: heroForm.hero_description_en.trim(),
    };

    if (Object.values(payload).some((val) => !val)) {
      setHeroError(
        isRtl
          ? 'يرجى إكمال جميع نصوص الواجهة الرئيسية بالعربية والإنجليزية.'
          : 'All bilingual hero copy and company name fields are required.',
      );
      return;
    }

    setIsSavingHero(true);
    try {
      const result = await upsertSiteSettings(accessToken, payload);
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ نصوص الواجهة الرئيسية.' : 'Failed to save hero copy.');
        setHeroError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم حفظ نصوص الواجهة الرئيسية بنجاح.' : 'Hero copy updated successfully.',
      );
    } finally {
      setIsSavingHero(false);
    }
  };

  // --- Services Handlers ---
  const handleAddService = () => {
    setServicesError(null);
    const nextOrder =
      servicesDraft.length > 0
        ? Math.max(...servicesDraft.map((row) => row.item.sort_order ?? 0)) + 1
        : 1;
    setServicesDraft((prev) => [
      ...prev,
      {
        uid: makeDraftUid('svc'),
        item: {
          id: `service-${nextOrder}-${Date.now().toString(36).slice(-3)}`,
          title_ar: '',
          title_en: '',
          desc_ar: '',
          desc_en: '',
          sort_order: nextOrder,
        },
      },
    ]);
  };

  const handleMoveService = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= servicesDraft.length) return;
    setServicesError(null);
    setServicesDraft((prev) => {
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

  const handleSaveServices = async () => {
    if (isSavingServices) return;
    setServicesError(null);
    const serialized = serializeServicesJson(
      servicesDraft.map((row) => row.item),
      language,
    );
    if (!serialized.ok) {
      setServicesError(serialized.error);
      return;
    }

    setIsSavingServices(true);
    try {
      const result = await upsertSiteSettings(accessToken, {
        services_json: serialized.json,
      });
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ بطاقات الخدمات.' : 'Failed to save services.');
        setServicesError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify('success', isRtl ? 'تم تحديث الخدمات بنجاح.' : 'Services updated successfully.');
    } finally {
      setIsSavingServices(false);
    }
  };

  // --- About Save ---
  const handleSaveAbout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingAbout) return;
    setAboutError(null);

    if (
      !aboutDraft.title_ar.trim() ||
      !aboutDraft.title_en.trim() ||
      !aboutDraft.mission_title_ar.trim() ||
      !aboutDraft.mission_title_en.trim() ||
      !aboutDraft.values_title_ar.trim() ||
      !aboutDraft.values_title_en.trim()
    ) {
      setAboutError(
        isRtl
          ? 'يرجى إكمال جميع عناوين صفحة من نحن بالعربية والإنجليزية.'
          : 'All About page titles (main, mission, and values) are required.',
      );
      return;
    }

    const serialized = serializeAboutJson(
      {
        ...aboutDraft,
        mission: aboutDraft.mission.map((row) => row.item),
        values: aboutDraft.values.map((row) => row.item),
      },
      language,
    );
    if (!serialized.ok) {
      setAboutError(serialized.error);
      return;
    }

    setIsSavingAbout(true);
    try {
      const result = await upsertSiteSettings(accessToken, {
        about_json: serialized.json,
      });
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ بيانات صفحة من نحن.' : 'Failed to save About section.');
        setAboutError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم تحديث صفحة من نحن بنجاح.' : 'About section updated successfully.',
      );
    } finally {
      setIsSavingAbout(false);
    }
  };

  // --- FAQ Handlers ---
  const openAddFaqDrawer = () => {
    setFaqDraft({
      question_ar: '',
      question_en: '',
      answer_ar: '',
      answer_en: '',
      sort_order: nextFaqSortOrder,
      is_active: true,
    });
    setFaqDrawerError(null);
    setConfirmDeleteFaqInDrawer(false);
    setIsFaqDrawerOpen(true);
  };

  const openEditFaqDrawer = (item: FaqItemRow) => {
    setFaqDraft({
      id: item.id,
      question_ar: item.question_ar,
      question_en: item.question_en,
      answer_ar: item.answer_ar,
      answer_en: item.answer_en,
      sort_order: item.sort_order,
      is_active: item.is_active,
    });
    setFaqDrawerError(null);
    setConfirmDeleteFaqInDrawer(false);
    setIsFaqDrawerOpen(true);
  };

  const closeFaqDrawer = () => {
    if (isSavingFaq || isDeletingFaq) return;
    setIsFaqDrawerOpen(false);
    setFaqDrawerError(null);
    setConfirmDeleteFaqInDrawer(false);
  };

  const handleSaveFaq = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingFaq || isDeletingFaq) return;
    setFaqDrawerError(null);

    const questionAr = faqDraft.question_ar.trim();
    const questionEn = faqDraft.question_en.trim();
    const answerAr = faqDraft.answer_ar.trim();
    const answerEn = faqDraft.answer_en.trim();

    if (!questionAr || !questionEn || !answerAr || !answerEn) {
      setFaqDrawerError(
        isRtl
          ? 'يرجى إدخال السؤال والإجابة باللغتين العربية والإنجليزية.'
          : 'Arabic and English questions and answers are required.',
      );
      return;
    }

    setIsSavingFaq(true);
    try {
      const result = await upsertFaqItem(accessToken, {
        ...(faqDraft.id ? { id: faqDraft.id } : {}),
        question_ar: questionAr,
        question_en: questionEn,
        answer_ar: answerAr,
        answer_en: answerEn,
        sort_order: Number.isFinite(faqDraft.sort_order) ? Math.trunc(faqDraft.sort_order) : 0,
        is_active: faqDraft.is_active,
      });

      if (!result.ok) {
        const msg = result.error || (isRtl ? 'تعذر حفظ السؤال الشائع.' : 'Failed to save FAQ item.');
        setFaqDrawerError(msg);
        onNotify('error', msg);
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      setIsFaqDrawerOpen(false);
      if (refreshed === false) return;
      onNotify(
        'success',
        faqDraft.id
          ? isRtl
            ? 'تم تحديث السؤال الشائع بنجاح.'
            : 'FAQ item updated.'
          : isRtl
            ? 'تمت إضافة السؤال الشائع بنجاح.'
            : 'New FAQ item added.',
      );
    } finally {
      setIsSavingFaq(false);
    }
  };

  const handleToggleFaqActive = async (item: FaqItemRow) => {
    if (busyFaqId) return;
    setBusyFaqId(item.id);
    try {
      const result = await upsertFaqItem(accessToken, {
        id: item.id,
        question_ar: item.question_ar,
        question_en: item.question_en,
        answer_ar: item.answer_ar,
        answer_en: item.answer_en,
        sort_order: item.sort_order,
        is_active: !item.is_active,
      });
      if (!result.ok) {
        onNotify(
          'error',
          result.error || (isRtl ? 'تعذر تغيير حالة السؤال.' : 'Failed to update FAQ visibility.'),
        );
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        !item.is_active
          ? isRtl
            ? 'تم إظهار السؤال في الموقع.'
            : 'FAQ item published.'
          : isRtl
            ? 'تم إخفاء السؤال من الموقع.'
            : 'FAQ item hidden.',
      );
    } finally {
      setBusyFaqId(null);
    }
  };

  const handleMoveFaqOrder = async (item: FaqItemRow, direction: 'up' | 'down') => {
    if (busyFaqId) return;
    const currentIndex = orderedFaqs.findIndex((entry) => entry.id === item.id);
    if (currentIndex < 0) return;
    const neighborIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    const neighbor = orderedFaqs[neighborIndex];
    if (!neighbor) return;

    setBusyFaqId(item.id);
    try {
      let updates: Array<{ target: FaqItemRow; nextOrder: number }>;
      if (item.sort_order !== neighbor.sort_order) {
        updates = [
          { target: item, nextOrder: neighbor.sort_order },
          { target: neighbor, nextOrder: item.sort_order },
        ];
      } else {
        const swapped = [...orderedFaqs];
        const temp = swapped[currentIndex];
        swapped[currentIndex] = swapped[neighborIndex];
        swapped[neighborIndex] = temp;
        updates = swapped
          .map((row, idx) => ({ target: row, nextOrder: idx + 1 }))
          .filter(({ target, nextOrder }) => target.sort_order !== nextOrder);
      }

      let persistedCount = 0;
      for (const { target, nextOrder } of updates) {
        const res = await upsertFaqItem(accessToken, {
          id: target.id,
          question_ar: target.question_ar,
          question_en: target.question_en,
          answer_ar: target.answer_ar,
          answer_en: target.answer_en,
          sort_order: nextOrder,
        });
        if (!res.ok) {
          if (persistedCount > 0) {
            await onRefreshAll({ silent: true });
          }
          onNotify(
            'error',
            res.error || (isRtl ? 'تعذر إعادة ترتيب الأسئلة.' : 'Failed to reorder FAQ items.'),
          );
          return;
        }
        persistedCount += 1;
      }

      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify('success', isRtl ? 'تم تحديث ترتيب الأسئلة.' : 'FAQ display order updated.');
    } finally {
      setBusyFaqId(null);
    }
  };

  const handleDeleteFaqById = async (faqId: string) => {
    if (busyFaqId || isDeletingFaq) return;
    setBusyFaqId(faqId);
    setIsDeletingFaq(true);
    setFaqDrawerError(null);
    try {
      const result = await deleteFaqItem(accessToken, faqId);
      if (!result.ok) {
        const msg = result.error || (isRtl ? 'تعذر حذف السؤال.' : 'Failed to delete FAQ item.');
        setFaqDrawerError(msg);
        onNotify('error', msg);
        return;
      }
      setConfirmDeleteFaqId(null);
      setConfirmDeleteFaqInDrawer(false);
      setIsFaqDrawerOpen(false);
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify('success', isRtl ? 'تم حذف السؤال الشائع بنجاح.' : 'FAQ item deleted.');
    } finally {
      setBusyFaqId(null);
      setIsDeletingFaq(false);
    }
  };

  return (
    <div data-testid="admin-content-faq-module" className="space-y-6">
      {/* 1. Hero Headlines & Copy */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-terracotta-50 border border-terracotta-200 text-terracotta-600 flex items-center justify-center shrink-0">
            <FileText size={20} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'نصوص الواجهة الرئيسية واسم الشركة' : 'Hero Copy & Brand Name'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'تتحكم في عنوان الواجهة الرئيسية والوصف التعريفي واسم المصنع.'
                : 'Controls company branding and primary Hero section messaging.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveHero(e)} noValidate className="space-y-4">
          {heroError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{heroError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="content-company-name-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'اسم الشركة (عربي)' : 'Company Name (Arabic)'}
              </label>
              <input
                id="content-company-name-ar"
                type="text"
                dir="rtl"
                value={heroForm.company_name_ar}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, company_name_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-company-name-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'اسم الشركة (إنجليزي)' : 'Company Name (English)'}
              </label>
              <input
                id="content-company-name-en"
                type="text"
                dir="ltr"
                value={heroForm.company_name_en}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, company_name_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-hero-title-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الرئيسي (عربي)' : 'Hero Title (Arabic)'}
              </label>
              <input
                id="content-hero-title-ar"
                type="text"
                dir="rtl"
                value={heroForm.hero_title_ar}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, hero_title_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-hero-title-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الرئيسي (إنجليزي)' : 'Hero Title (English)'}
              </label>
              <input
                id="content-hero-title-en"
                type="text"
                dir="ltr"
                value={heroForm.hero_title_en}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, hero_title_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-hero-subtitle-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الفرعي (عربي)' : 'Hero Subtitle (Arabic)'}
              </label>
              <input
                id="content-hero-subtitle-ar"
                type="text"
                dir="rtl"
                value={heroForm.hero_subtitle_ar}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, hero_subtitle_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-hero-subtitle-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الفرعي (إنجليزي)' : 'Hero Subtitle (English)'}
              </label>
              <input
                id="content-hero-subtitle-en"
                type="text"
                dir="ltr"
                value={heroForm.hero_subtitle_en}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, hero_subtitle_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-hero-desc-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'وصف الواجهة الرئيسية (عربي)' : 'Hero Description (Arabic)'}
              </label>
              <textarea
                id="content-hero-desc-ar"
                rows={3}
                dir="rtl"
                value={heroForm.hero_description_ar}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, hero_description_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="content-hero-desc-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'وصف الواجهة الرئيسية (إنجليزي)' : 'Hero Description (English)'}
              </label>
              <textarea
                id="content-hero-desc-en"
                rows={3}
                dir="ltr"
                value={heroForm.hero_description_en}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, hero_description_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingHero}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingHero ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isRtl ? 'حفظ نصوص الواجهة' : 'Save Hero Copy'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Services Manager */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Briefcase size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                {isRtl ? 'بطاقات الخدمات والدعم الهندسي' : 'Services & Engineering Cards'}
              </h2>
              <p className="text-xs text-gray-500">
                {isRtl
                  ? 'تظهر أول 3 خدمات بالصفحة الرئيسية وتظهر جميعها في صفحة الخدمات.'
                  : 'First 3 appear on Home; all cards render on the Services page.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddService}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200/70 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>{isRtl ? 'إضافة خدمة' : 'Add Service'}</span>
            </button>
            <button
              type="button"
              disabled={isSavingServices}
              onClick={() => void handleSaveServices()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingServices ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>{isRtl ? 'حفظ الخدمات' : 'Save Services'}</span>
            </button>
          </div>
        </div>

        {servicesError && (
          <div
            role="alert"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
          >
            <AlertCircle size={16} className="text-rose-600 shrink-0" />
            <span>{servicesError}</span>
          </div>
        )}

        <div className="space-y-3">
          {servicesDraft.map((row, idx) => {
            const service = row.item;
            return (
              <div
                key={row.uid}
                className="rounded-xl border border-gray-200 bg-[#F6F7F9]/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#1E232A]">
                    {isRtl ? `الخدمة #${idx + 1}` : `Service #${idx + 1}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveService(idx, 'up')}
                      aria-label={isRtl ? 'تحريك الخدمة لأعلى' : 'Move service up'}
                      className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === servicesDraft.length - 1}
                      onClick={() => handleMoveService(idx, 'down')}
                      aria-label={isRtl ? 'تحريك الخدمة لأسفل' : 'Move service down'}
                      className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={servicesDraft.length <= 1}
                      onClick={() =>
                        setServicesDraft((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      aria-label={isRtl ? 'حذف الخدمة' : 'Remove service'}
                      className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`svc-title-ar-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'عنوان الخدمة (عربي)' : 'Service Title (Arabic)'}
                    </label>
                    <input
                      id={`svc-title-ar-${row.uid}`}
                      type="text"
                      dir="rtl"
                      value={service.title_ar}
                      onChange={(e) => {
                        const val = e.target.value;
                        setServicesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, title_ar: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-[#1E232A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`svc-title-en-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'عنوان الخدمة (إنجليزي)' : 'Service Title (English)'}
                    </label>
                    <input
                      id={`svc-title-en-${row.uid}`}
                      type="text"
                      dir="ltr"
                      value={service.title_en}
                      onChange={(e) => {
                        const val = e.target.value;
                        setServicesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, title_en: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-[#1E232A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`svc-desc-ar-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'وصف الخدمة (عربي)' : 'Service Description (Arabic)'}
                    </label>
                    <textarea
                      id={`svc-desc-ar-${row.uid}`}
                      rows={2}
                      dir="rtl"
                      value={service.desc_ar}
                      onChange={(e) => {
                        const val = e.target.value;
                        setServicesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, desc_ar: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-[#1E232A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`svc-desc-en-${row.uid}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'وصف الخدمة (إنجليزي)' : 'Service Description (English)'}
                    </label>
                    <textarea
                      id={`svc-desc-en-${row.uid}`}
                      rows={2}
                      dir="ltr"
                      value={service.desc_en}
                      onChange={(e) => {
                        const val = e.target.value;
                        setServicesDraft((prev) =>
                          prev.map((entry, rIdx) =>
                            rIdx === idx
                              ? { ...entry, item: { ...entry.item, desc_en: val } }
                              : entry,
                          ),
                        );
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-[#1E232A]"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. About Page Content */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
            <BookOpen size={20} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'محتوى صفحة من نحن (القصة والرؤية والمهمة)' : 'About Section (Story, Mission & Vision)'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'إدارة قصة المصنع والتزام الجودة والرؤية وبنود المهمة والقيم.'
                : 'Manage factory story, quality commitment, vision, mission, and value pillars.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveAbout(e)} noValidate className="space-y-5">
          {aboutError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{aboutError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="about-title-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الرئيسي (عربي)' : 'About Title (Arabic)'}
              </label>
              <input
                id="about-title-ar"
                type="text"
                dir="rtl"
                value={aboutDraft.title_ar}
                onChange={(e) => setAboutDraft((prev) => ({ ...prev, title_ar: e.target.value }))}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-title-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الرئيسي (إنجليزي)' : 'About Title (English)'}
              </label>
              <input
                id="about-title-en"
                type="text"
                dir="ltr"
                value={aboutDraft.title_en}
                onChange={(e) => setAboutDraft((prev) => ({ ...prev, title_en: e.target.value }))}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="about-subtitle-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الفرعي (عربي)' : 'About Subtitle (Arabic)'}
              </label>
              <input
                id="about-subtitle-ar"
                type="text"
                dir="rtl"
                value={aboutDraft.subtitle_ar}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, subtitle_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-subtitle-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان الفرعي (إنجليزي)' : 'About Subtitle (English)'}
              </label>
              <input
                id="about-subtitle-en"
                type="text"
                dir="ltr"
                value={aboutDraft.subtitle_en}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, subtitle_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="about-story-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'قصة المصنع (عربي)' : 'Factory Story (Arabic)'}
              </label>
              <textarea
                id="about-story-ar"
                rows={3}
                dir="rtl"
                value={aboutDraft.story_ar}
                onChange={(e) => setAboutDraft((prev) => ({ ...prev, story_ar: e.target.value }))}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-story-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'قصة المصنع (إنجليزي)' : 'Factory Story (English)'}
              </label>
              <textarea
                id="about-story-en"
                rows={3}
                dir="ltr"
                value={aboutDraft.story_en}
                onChange={(e) => setAboutDraft((prev) => ({ ...prev, story_en: e.target.value }))}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="about-quality-title-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'عنوان التزام الجودة (عربي)' : 'Quality Commitment Title (Arabic)'}
              </label>
              <input
                id="about-quality-title-ar"
                type="text"
                dir="rtl"
                value={aboutDraft.our_values_title_ar}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, our_values_title_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-quality-title-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'عنوان التزام الجودة (إنجليزي)' : 'Quality Commitment Title (English)'}
              </label>
              <input
                id="about-quality-title-en"
                type="text"
                dir="ltr"
                value={aboutDraft.our_values_title_en}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, our_values_title_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="about-quality-text-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'نص التزام الجودة (عربي)' : 'Quality Commitment Text (Arabic)'}
              </label>
              <textarea
                id="about-quality-text-ar"
                rows={2}
                dir="rtl"
                value={aboutDraft.our_values_text_ar}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, our_values_text_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-quality-text-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'نص التزام الجودة (إنجليزي)' : 'Quality Commitment Text (English)'}
              </label>
              <textarea
                id="about-quality-text-en"
                rows={2}
                dir="ltr"
                value={aboutDraft.our_values_text_en}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, our_values_text_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="about-vision-title-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'عنوان الرؤية (عربي)' : 'Vision Title (Arabic)'}
              </label>
              <input
                id="about-vision-title-ar"
                type="text"
                dir="rtl"
                value={aboutDraft.vision_title_ar}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, vision_title_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-vision-title-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'عنوان الرؤية (إنجليزي)' : 'Vision Title (English)'}
              </label>
              <input
                id="about-vision-title-en"
                type="text"
                dir="ltr"
                value={aboutDraft.vision_title_en}
                onChange={(e) =>
                  setAboutDraft((prev) => ({ ...prev, vision_title_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="about-vision-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'نص الرؤية (عربي)' : 'Vision Statement (Arabic)'}
              </label>
              <textarea
                id="about-vision-ar"
                rows={2}
                dir="rtl"
                value={aboutDraft.vision_ar}
                onChange={(e) => setAboutDraft((prev) => ({ ...prev, vision_ar: e.target.value }))}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
            <div>
              <label
                htmlFor="about-vision-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'نص الرؤية (إنجليزي)' : 'Vision Statement (English)'}
              </label>
              <textarea
                id="about-vision-en"
                rows={2}
                dir="ltr"
                value={aboutDraft.vision_en}
                onChange={(e) => setAboutDraft((prev) => ({ ...prev, vision_en: e.target.value }))}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
          </div>

          {/* Mission Items */}
          <div className="rounded-xl border border-gray-200 bg-[#F6F7F9]/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-[#1E232A]">
                {isRtl ? 'بنود المهمة (Mission)' : 'Mission Pillars'}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setAboutDraft((prev) => ({
                    ...prev,
                    mission: [
                      ...prev.mission,
                      {
                        uid: makeDraftUid('mission'),
                        item: { title_ar: '', title_en: '', desc_ar: '', desc_en: '' },
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-xs font-bold text-[#1E232A] cursor-pointer"
              >
                <Plus size={13} />
                <span>{isRtl ? 'إضافة بند مهمة' : 'Add Mission Item'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="about-mission-title-ar"
                  className="block text-[11px] font-semibold text-gray-600 mb-1"
                >
                  {isRtl ? 'عنوان قسم المهمة (عربي)' : 'Mission Heading (Arabic)'}
                </label>
                <input
                  id="about-mission-title-ar"
                  type="text"
                  dir="rtl"
                  value={aboutDraft.mission_title_ar}
                  onChange={(e) =>
                    setAboutDraft((prev) => ({ ...prev, mission_title_ar: e.target.value }))
                  }
                  className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="about-mission-title-en"
                  className="block text-[11px] font-semibold text-gray-600 mb-1"
                >
                  {isRtl ? 'عنوان قسم المهمة (إنجليزي)' : 'Mission Heading (English)'}
                </label>
                <input
                  id="about-mission-title-en"
                  type="text"
                  dir="ltr"
                  value={aboutDraft.mission_title_en}
                  onChange={(e) =>
                    setAboutDraft((prev) => ({ ...prev, mission_title_en: e.target.value }))
                  }
                  className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {aboutDraft.mission.map((row, idx) => {
                const item = row.item;
                return (
                  <div
                    key={row.uid}
                    className="rounded-xl border border-gray-200 bg-white p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 relative"
                  >
                    <div className="md:col-span-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gray-500">#{idx + 1}</span>
                      <button
                        type="button"
                        disabled={aboutDraft.mission.length <= 1}
                        onClick={() =>
                          setAboutDraft((prev) => ({
                            ...prev,
                            mission: prev.mission.filter((_, rIdx) => rIdx !== idx),
                          }))
                        }
                        aria-label={isRtl ? 'حذف بند المهمة' : 'Remove mission item'}
                        className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div>
                      <label
                        htmlFor={`mission-title-ar-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'العنوان بالعربية' : 'Arabic title'}
                      </label>
                      <input
                        id={`mission-title-ar-${row.uid}`}
                        type="text"
                        dir="rtl"
                        placeholder={isRtl ? 'العنوان بالعربية' : 'Arabic title'}
                        value={item.title_ar}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            mission: prev.mission.map((entry, mIdx) =>
                              mIdx === idx
                                ? { ...entry, item: { ...entry.item, title_ar: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`mission-title-en-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'العنوان بالإنجليزية' : 'English title'}
                      </label>
                      <input
                        id={`mission-title-en-${row.uid}`}
                        type="text"
                        dir="ltr"
                        placeholder={isRtl ? 'العنوان بالإنجليزية' : 'English title'}
                        value={item.title_en}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            mission: prev.mission.map((entry, mIdx) =>
                              mIdx === idx
                                ? { ...entry, item: { ...entry.item, title_en: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`mission-desc-ar-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'الوصف بالعربية' : 'Arabic description'}
                      </label>
                      <textarea
                        id={`mission-desc-ar-${row.uid}`}
                        rows={2}
                        dir="rtl"
                        placeholder={isRtl ? 'الوصف بالعربية' : 'Arabic description'}
                        value={item.desc_ar}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            mission: prev.mission.map((entry, mIdx) =>
                              mIdx === idx
                                ? { ...entry, item: { ...entry.item, desc_ar: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`mission-desc-en-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'الوصف بالإنجليزية' : 'English description'}
                      </label>
                      <textarea
                        id={`mission-desc-en-${row.uid}`}
                        rows={2}
                        dir="ltr"
                        placeholder={isRtl ? 'الوصف بالإنجليزية' : 'English description'}
                        value={item.desc_en}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            mission: prev.mission.map((entry, mIdx) =>
                              mIdx === idx
                                ? { ...entry, item: { ...entry.item, desc_en: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Values Items */}
          <div className="rounded-xl border border-gray-200 bg-[#F6F7F9]/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-[#1E232A]">
                {isRtl ? 'مميزات وقيم المصنع (Values)' : 'Value Pillars'}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setAboutDraft((prev) => ({
                    ...prev,
                    values: [
                      ...prev.values,
                      {
                        uid: makeDraftUid('val'),
                        item: { title_ar: '', title_en: '', desc_ar: '', desc_en: '' },
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-xs font-bold text-[#1E232A] cursor-pointer"
              >
                <Plus size={13} />
                <span>{isRtl ? 'إضافة ميزة' : 'Add Value Item'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="about-values-title-ar"
                  className="block text-[11px] font-semibold text-gray-600 mb-1"
                >
                  {isRtl ? 'عنوان قسم القيم (عربي)' : 'Values Heading (Arabic)'}
                </label>
                <input
                  id="about-values-title-ar"
                  type="text"
                  dir="rtl"
                  value={aboutDraft.values_title_ar}
                  onChange={(e) =>
                    setAboutDraft((prev) => ({ ...prev, values_title_ar: e.target.value }))
                  }
                  className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="about-values-title-en"
                  className="block text-[11px] font-semibold text-gray-600 mb-1"
                >
                  {isRtl ? 'عنوان قسم القيم (إنجليزي)' : 'Values Heading (English)'}
                </label>
                <input
                  id="about-values-title-en"
                  type="text"
                  dir="ltr"
                  value={aboutDraft.values_title_en}
                  onChange={(e) =>
                    setAboutDraft((prev) => ({ ...prev, values_title_en: e.target.value }))
                  }
                  className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {aboutDraft.values.map((row, idx) => {
                const item = row.item;
                return (
                  <div
                    key={row.uid}
                    className="rounded-xl border border-gray-200 bg-white p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5"
                  >
                    <div className="md:col-span-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gray-500">#{idx + 1}</span>
                      <button
                        type="button"
                        disabled={aboutDraft.values.length <= 1}
                        onClick={() =>
                          setAboutDraft((prev) => ({
                            ...prev,
                            values: prev.values.filter((_, rIdx) => rIdx !== idx),
                          }))
                        }
                        aria-label={isRtl ? 'حذف الميزة' : 'Remove value item'}
                        className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div>
                      <label
                        htmlFor={`value-title-ar-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'العنوان بالعربية' : 'Arabic title'}
                      </label>
                      <input
                        id={`value-title-ar-${row.uid}`}
                        type="text"
                        dir="rtl"
                        placeholder={isRtl ? 'العنوان بالعربية' : 'Arabic title'}
                        value={item.title_ar}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            values: prev.values.map((entry, vIdx) =>
                              vIdx === idx
                                ? { ...entry, item: { ...entry.item, title_ar: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`value-title-en-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'العنوان بالإنجليزية' : 'English title'}
                      </label>
                      <input
                        id={`value-title-en-${row.uid}`}
                        type="text"
                        dir="ltr"
                        placeholder={isRtl ? 'العنوان بالإنجليزية' : 'English title'}
                        value={item.title_en}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            values: prev.values.map((entry, vIdx) =>
                              vIdx === idx
                                ? { ...entry, item: { ...entry.item, title_en: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`value-desc-ar-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'الوصف بالعربية' : 'Arabic description'}
                      </label>
                      <textarea
                        id={`value-desc-ar-${row.uid}`}
                        rows={2}
                        dir="rtl"
                        placeholder={isRtl ? 'الوصف بالعربية' : 'Arabic description'}
                        value={item.desc_ar}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            values: prev.values.map((entry, vIdx) =>
                              vIdx === idx
                                ? { ...entry, item: { ...entry.item, desc_ar: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`value-desc-en-${row.uid}`}
                        className="block text-[11px] font-semibold text-gray-600 mb-1"
                      >
                        {isRtl ? 'الوصف بالإنجليزية' : 'English description'}
                      </label>
                      <textarea
                        id={`value-desc-en-${row.uid}`}
                        rows={2}
                        dir="ltr"
                        placeholder={isRtl ? 'الوصف بالإنجليزية' : 'English description'}
                        value={item.desc_en}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAboutDraft((prev) => ({
                            ...prev,
                            values: prev.values.map((entry, vIdx) =>
                              vIdx === idx
                                ? { ...entry, item: { ...entry.item, desc_en: val } }
                                : entry,
                            ),
                          }));
                        }}
                        className="w-full bg-[#F6F7F9] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingAbout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingAbout ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isRtl ? 'حفظ صفحة من نحن' : 'Save About Section'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 4. FAQ Manager */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <HelpCircle size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                {isRtl ? 'إدارة الأسئلة الشائعة (FAQ)' : 'Frequently Asked Questions (FAQ)'}
              </h2>
              <p className="text-xs text-gray-500">
                {isRtl
                  ? 'أضف أو عدل أو أعد ترتيب الأسئلة الشائعة بالعربية والإنجليزية.'
                  : 'Add, edit, toggle visibility, and reorder bilingual FAQ items.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddFaqDrawer}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>{isRtl ? 'إضافة سؤال شائع' : 'Add FAQ'}</span>
          </button>
        </div>

        {orderedFaqs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-[#F6F7F9] p-8 text-center text-xs sm:text-sm text-gray-500">
            {isRtl ? 'لا توجد أسئلة شائعة مسجلة حالياً.' : 'No FAQ items configured yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {orderedFaqs.map((faq, idx) => {
              const isBusy = busyFaqId === faq.id;
              return (
                <article
                  key={faq.id}
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors ${
                    faq.is_active
                      ? 'border-[#E5E7EB] bg-[#F6F7F9]/50'
                      : 'border-gray-200 bg-gray-100 opacity-75'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-[10px] font-mono text-gray-500 tabular-nums">
                        #{faq.sort_order}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          faq.is_active
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        {faq.is_active
                          ? isRtl
                            ? 'ظاهر'
                            : 'Active'
                          : isRtl
                            ? 'مخفي'
                            : 'Hidden'}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#1E232A]">
                      {isRtl ? faq.question_ar : faq.question_en}
                    </h3>
                    <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">
                      {isRtl ? faq.answer_ar : faq.answer_en}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0 || busyFaqId !== null}
                      onClick={() => void handleMoveFaqOrder(faq, 'up')}
                      aria-label={isRtl ? 'تحريك السؤال لأعلى' : 'Move FAQ up'}
                      className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedFaqs.length - 1 || busyFaqId !== null}
                      onClick={() => void handleMoveFaqOrder(faq, 'down')}
                      aria-label={isRtl ? 'تحريك السؤال لأسفل' : 'Move FAQ down'}
                      className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 text-gray-700 cursor-pointer"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={busyFaqId !== null}
                      onClick={() => void handleToggleFaqActive(faq)}
                      aria-label={
                        faq.is_active
                          ? isRtl
                            ? 'إخفاء السؤال'
                            : 'Hide FAQ'
                          : isRtl
                            ? 'إظهار السؤال'
                            : 'Show FAQ'
                      }
                      className={`p-2 rounded-xl border cursor-pointer disabled:opacity-50 ${
                        faq.is_active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-gray-200 bg-white text-gray-600'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : faq.is_active ? (
                        <Eye size={13} />
                      ) : (
                        <EyeOff size={13} />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busyFaqId !== null}
                      onClick={() => openEditFaqDrawer(faq)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-700 text-xs font-bold text-[#1E232A] cursor-pointer"
                    >
                      <Pencil size={13} />
                      <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                    </button>

                    {confirmDeleteFaqId === faq.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyFaqId !== null}
                          onClick={() => void handleDeleteFaqById(faq.id)}
                          className="px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {isRtl ? 'تأكيد' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={busyFaqId !== null}
                          onClick={() => setConfirmDeleteFaqId(null)}
                          className="px-2 py-2 rounded-xl border border-gray-200 bg-white text-[11px] font-semibold text-gray-600 cursor-pointer"
                        >
                          {isRtl ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyFaqId !== null}
                        onClick={() => setConfirmDeleteFaqId(faq.id)}
                        aria-label={isRtl ? 'حذف السؤال' : 'Delete FAQ'}
                        className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit FAQ Drawer */}
      <AdminDrawer
        isOpen={isFaqDrawerOpen}
        onClose={closeFaqDrawer}
        widthClassName="max-w-2xl"
        title={
          faqDraft.id
            ? isRtl
              ? 'تعديل السؤال الشائع'
              : 'Edit FAQ Item'
            : isRtl
              ? 'إضافة سؤال شائع'
              : 'Add FAQ Item'
        }
        closeAriaLabel={isRtl ? 'إغلاق نافذة السؤال' : 'Close FAQ drawer'}
        footer={
          <div className="space-y-3">
            {faqDraft.id && confirmDeleteFaqInDrawer && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <span className="font-semibold">
                  {isRtl ? 'حذف هذا السؤال نهائياً؟' : 'Permanently delete this FAQ item?'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isDeletingFaq}
                    onClick={() => setConfirmDeleteFaqInDrawer(false)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 font-semibold cursor-pointer"
                  >
                    {isRtl ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingFaq}
                    onClick={() => faqDraft.id && void handleDeleteFaqById(faqDraft.id)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                  >
                    {isDeletingFaq && <Loader2 size={12} className="animate-spin" />}
                    <span>{isRtl ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {faqDraft.id && !confirmDeleteFaqInDrawer ? (
                <button
                  type="button"
                  disabled={isSavingFaq || isDeletingFaq}
                  onClick={() => setConfirmDeleteFaqInDrawer(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>{isRtl ? 'حذف السؤال' : 'Delete FAQ'}</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingFaq || isDeletingFaq}
                  onClick={closeFaqDrawer}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  form="admin-faq-form"
                  disabled={isSavingFaq || isDeletingFaq}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isSavingFaq ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  <span>{isRtl ? 'حفظ السؤال' : 'Save FAQ'}</span>
                </button>
              </div>
            </div>
          </div>
        }
      >
        <form
          id="admin-faq-form"
          onSubmit={(e) => void handleSaveFaq(e)}
          noValidate
          className="space-y-4"
        >
          {faqDrawerError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{faqDrawerError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="faq-question-ar"
              className="block text-xs font-bold text-[#1E232A] mb-1"
            >
              {isRtl ? 'السؤال (عربي) *' : 'Arabic Question *'}
            </label>
            <input
              id="faq-question-ar"
              type="text"
              dir="rtl"
              value={faqDraft.question_ar}
              onChange={(e) =>
                setFaqDraft((prev) => ({ ...prev, question_ar: e.target.value }))
              }
              className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
            />
          </div>

          <div>
            <label
              htmlFor="faq-question-en"
              className="block text-xs font-bold text-[#1E232A] mb-1"
            >
              {isRtl ? 'السؤال (إنجليزي) *' : 'English Question *'}
            </label>
            <input
              id="faq-question-en"
              type="text"
              dir="ltr"
              value={faqDraft.question_en}
              onChange={(e) =>
                setFaqDraft((prev) => ({ ...prev, question_en: e.target.value }))
              }
              className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
            />
          </div>

          <div>
            <label
              htmlFor="faq-answer-ar"
              className="block text-xs font-bold text-[#1E232A] mb-1"
            >
              {isRtl ? 'الإجابة (عربي) *' : 'Arabic Answer *'}
            </label>
            <textarea
              id="faq-answer-ar"
              rows={4}
              dir="rtl"
              value={faqDraft.answer_ar}
              onChange={(e) =>
                setFaqDraft((prev) => ({ ...prev, answer_ar: e.target.value }))
              }
              className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
            />
          </div>

          <div>
            <label
              htmlFor="faq-answer-en"
              className="block text-xs font-bold text-[#1E232A] mb-1"
            >
              {isRtl ? 'الإجابة (إنجليزي) *' : 'English Answer *'}
            </label>
            <textarea
              id="faq-answer-en"
              rows={4}
              dir="ltr"
              value={faqDraft.answer_en}
              onChange={(e) =>
                setFaqDraft((prev) => ({ ...prev, answer_en: e.target.value }))
              }
              className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1E232A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
            <div>
              <label
                htmlFor="faq-sort-order"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'ترتيب العرض' : 'Sort Order'}
              </label>
              <input
                id="faq-sort-order"
                type="number"
                value={faqDraft.sort_order}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  setFaqDraft((prev) => ({
                    ...prev,
                    sort_order: Number.isFinite(num) ? num : 0,
                  }));
                }}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A] tabular-nums"
              />
            </div>

            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#F6F7F9] cursor-pointer">
              <span className="text-xs font-bold text-[#1E232A]">
                {isRtl ? 'ظاهر في صفحة الأسئلة الشائعة' : 'Active in Public FAQ'}
              </span>
              <input
                type="checkbox"
                checked={faqDraft.is_active}
                onChange={(e) =>
                  setFaqDraft((prev) => ({ ...prev, is_active: e.target.checked }))
                }
                className="h-4 w-4 accent-terracotta-600 rounded cursor-pointer"
              />
            </label>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
};

export default AdminContentAndFaq;
