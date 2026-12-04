import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  content,
  type AboutSection,
  type Content,
  type FAQItem,
  type ProjectsSection,
  type ServiceItem,
  type TechnicalSpec,
} from '../data/content';
import {
  ASSET_MAP,
  defaultColors,
  defaultFaqs,
  defaultProducts,
  defaultSpecs,
  defaultThicknesses,
  resolveAssetUrl,
  staticProjects,
} from '../data/staticProjects';
import {
  fetchPublicSiteBundle,
  isValidHttpUrl,
  normalizeHexColor,
  type FaqItemRow,
  type ProductOptionItem,
  type ProjectRow,
  type PublicSiteBundle,
  type RoofColorRow,
  type RoofSpecRow,
  type SiteSettingsMap,
  type ThicknessOptionItem,
} from '../lib/supabase';

export type SiteLang = 'en' | 'ar';

export interface ResolvedSiteData extends Omit<Content, 'projects'> {
  projectsSection: ProjectsSection;
  projects: ProjectRow[];
  colorSwatches: RoofColorRow[];
  thicknessChips: ThicknessOptionItem[];
  productOptions: ProductOptionItem[];
  media: Record<string, string>;
  catalogPdfUrl: string;
  social: {
    facebookUrl: string;
    xUrl: string;
    instagramUrl: string;
  };
  googleMapsEmbedUrl: string;
}

export interface SiteDataContextValue {
  data: Record<SiteLang, ResolvedSiteData>;
  rawBundle: PublicSiteBundle | null;
  loading: boolean;
  refreshSiteData: () => Promise<void>;
}

const DEFAULT_FACTORY_ADDRESS: Record<SiteLang, string> = {
  en: 'Egypt, Menoufia, Sadat City, 5th Industrial Zone',
  ar: 'مصر، محافظة المنوفية، مدينة السادات، المنطقة الصناعية الخامسة',
};

const DEFAULT_SOCIAL = {
  facebookUrl: 'https://www.facebook.com/profile.php?id=61585448343390',
  xUrl: 'https://x.com/KananaRoof',
  instagramUrl: 'https://www.instagram.com/kananaroof/',
};

const DEFAULT_MAPS_EMBED_URL =
  'https://maps.google.com/maps?q=Kanana+Roof+Sadat+City&t=&z=15&ie=UTF8&iwloc=&output=embed';
const DEFAULT_CATALOG_PDF_URL = '/kanana-roofing-catalog.pdf';
const DEFAULT_OG_IMAGE_URL = 'https://kananaroof.com/logo.png';

interface RawServiceJsonItem {
  id?: string;
  title_ar: string;
  title_en: string;
  desc_ar: string;
  desc_en: string;
  sort_order?: number;
}

interface RawBilingualTextItem {
  title_ar: string;
  title_en: string;
  desc_ar: string;
  desc_en: string;
}

interface RawAboutJson {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseJsonSafe(raw: string | undefined): unknown {
  if (!isNonEmptyString(raw)) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function pickSetting(settings: SiteSettingsMap, key: string, fallback: string): string {
  const val = settings[key];
  return isNonEmptyString(val) ? val.trim() : fallback;
}

function pickHttpSetting(settings: SiteSettingsMap, key: string, fallback: string): string {
  const val = settings[key];
  if (typeof val === 'string' && isValidHttpUrl(val)) {
    return val.trim();
  }
  return fallback;
}

function parseProductsSetting(raw: string | undefined): ProductOptionItem[] {
  const parsed = parseJsonSafe(raw);
  if (!Array.isArray(parsed)) return defaultProducts;

  const validItems: ProductOptionItem[] = [];
  for (const item of parsed) {
    if (!isRecord(item)) continue;
    if (!isNonEmptyString(item.id) || !isNonEmptyString(item.name_ar) || !isNonEmptyString(item.name_en)) {
      continue;
    }
    validItems.push({
      id: item.id.trim(),
      name_ar: item.name_ar.trim(),
      name_en: item.name_en.trim(),
      is_active: typeof item.is_active === 'boolean' ? item.is_active : true,
      sort_order: typeof item.sort_order === 'number' ? item.sort_order : validItems.length + 1,
    });
  }

  return validItems.length > 0 ? validItems : defaultProducts;
}

function parseThicknessesSetting(raw: string | undefined): ThicknessOptionItem[] {
  const parsed = parseJsonSafe(raw);
  if (!Array.isArray(parsed)) return defaultThicknesses;

  const validItems: ThicknessOptionItem[] = [];
  for (const item of parsed) {
    if (!isRecord(item)) continue;
    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.label_ar) ||
      !isNonEmptyString(item.label_en)
    ) {
      continue;
    }
    validItems.push({
      id: item.id.trim(),
      label_ar: item.label_ar.trim(),
      label_en: item.label_en.trim(),
      purlin_ar: typeof item.purlin_ar === 'string' ? item.purlin_ar.trim() : undefined,
      purlin_en: typeof item.purlin_en === 'string' ? item.purlin_en.trim() : undefined,
      is_active: typeof item.is_active === 'boolean' ? item.is_active : true,
      sort_order: typeof item.sort_order === 'number' ? item.sort_order : validItems.length + 1,
    });
  }

  return validItems.length > 0 ? validItems : defaultThicknesses;
}

function parseServicesSetting(
  raw: string | undefined,
  lang: SiteLang,
  fallback: ServiceItem[],
): ServiceItem[] {
  const parsed = parseJsonSafe(raw);
  if (!Array.isArray(parsed)) return fallback;

  const validItems: RawServiceJsonItem[] = [];
  for (const item of parsed) {
    if (!isRecord(item)) continue;
    if (
      !isNonEmptyString(item.title_ar) ||
      !isNonEmptyString(item.title_en) ||
      !isNonEmptyString(item.desc_ar) ||
      !isNonEmptyString(item.desc_en)
    ) {
      continue;
    }
    validItems.push({
      id: typeof item.id === 'string' ? item.id.trim() : undefined,
      title_ar: item.title_ar.trim(),
      title_en: item.title_en.trim(),
      desc_ar: item.desc_ar.trim(),
      desc_en: item.desc_en.trim(),
      sort_order: typeof item.sort_order === 'number' ? item.sort_order : validItems.length + 1,
    });
  }

  if (validItems.length === 0) return fallback;

  return [...validItems]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((item) => ({
      title: lang === 'ar' ? item.title_ar : item.title_en,
      desc: lang === 'ar' ? item.desc_ar : item.desc_en,
    }));
}

function parseBilingualItems(raw: unknown): Array<{ title_ar: string; title_en: string; desc_ar: string; desc_en: string }> | null {
  if (!Array.isArray(raw)) return null;
  const items: RawBilingualTextItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    if (
      !isNonEmptyString(entry.title_ar) ||
      !isNonEmptyString(entry.title_en) ||
      !isNonEmptyString(entry.desc_ar) ||
      !isNonEmptyString(entry.desc_en)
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
  return items.length > 0 ? items : null;
}

function parseAboutSetting(
  raw: string | undefined,
  lang: SiteLang,
  fallback: AboutSection,
): AboutSection {
  const parsed = parseJsonSafe(raw);
  if (!isRecord(parsed)) return fallback;

  const data = parsed as RawAboutJson;
  const pickAboutField = (arVal: unknown, enVal: unknown, defaultVal: string): string => {
    const candidate = lang === 'ar' ? arVal : enVal;
    return isNonEmptyString(candidate) ? candidate.trim() : defaultVal;
  };

  const parsedMission = parseBilingualItems(data.mission);
  const parsedValues = parseBilingualItems(data.values);

  return {
    title: pickAboutField(data.title_ar, data.title_en, fallback.title),
    subtitle: pickAboutField(data.subtitle_ar, data.subtitle_en, fallback.subtitle),
    story: pickAboutField(data.story_ar, data.story_en, fallback.story),
    our_values_title: pickAboutField(
      data.our_values_title_ar,
      data.our_values_title_en,
      fallback.our_values_title,
    ),
    our_values_text: pickAboutField(
      data.our_values_text_ar,
      data.our_values_text_en,
      fallback.our_values_text,
    ),
    mission_title: pickAboutField(
      data.mission_title_ar,
      data.mission_title_en,
      fallback.mission_title,
    ),
    mission: parsedMission
      ? parsedMission.map((m) => ({
          title: lang === 'ar' ? m.title_ar : m.title_en,
          desc: lang === 'ar' ? m.desc_ar : m.desc_en,
        }))
      : fallback.mission,
    vision_title: pickAboutField(data.vision_title_ar, data.vision_title_en, fallback.vision_title),
    vision: pickAboutField(data.vision_ar, data.vision_en, fallback.vision),
    values_title: pickAboutField(data.values_title_ar, data.values_title_en, fallback.values_title),
    values: parsedValues
      ? parsedValues.map((v) => ({
          title: lang === 'ar' ? v.title_ar : v.title_en,
          desc: lang === 'ar' ? v.desc_ar : v.desc_en,
        }))
      : fallback.values,
  };
}

function formatThicknessChipShortLabel(item: ThicknessOptionItem, lang: SiteLang): string {
  const fullLabel = lang === 'ar' ? item.label_ar : item.label_en;
  const shortPart = fullLabel.split('(')[0]?.trim();
  return shortPart || item.id;
}

/**
 * Purely merges a fetched `PublicSiteBundle` (or `null`) over static defaults for `en` or `ar`,
 * syncing active colors, thicknesses, products, media URLs, and settings without mutating inputs.
 */
export function mergeSiteBundle(bundle: PublicSiteBundle | null, lang: SiteLang): ResolvedSiteData {
  const { projects: defaultProjectsSection, ...restBase } = content[lang];
  const base = content[lang];
  const settings: SiteSettingsMap = bundle?.site_settings ?? {};

  const rawProjects: ProjectRow[] =
    bundle?.projects && bundle.projects.length > 0 ? bundle.projects : staticProjects;
  const projects: ProjectRow[] = rawProjects
    .filter((p) => p.is_active)
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order)
    .map((p) => ({
      ...p,
      image_url: resolveAssetUrl(p.image_url),
    }));

  const rawColors: RoofColorRow[] =
    bundle?.roof_colors && bundle.roof_colors.length > 0 ? bundle.roof_colors : defaultColors;
  const colorSwatches: RoofColorRow[] = rawColors
    .filter((c) => c.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => ({
      ...c,
      hex_color: normalizeHexColor(c.hex_color),
    }));

  const rawThicknesses = parseThicknessesSetting(settings.thicknesses_json);
  const thicknessChips: ThicknessOptionItem[] = rawThicknesses
    .filter((t) => t.is_active !== false)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const rawProducts = parseProductsSetting(settings.products_json);
  const productOptions: ProductOptionItem[] = rawProducts
    .filter((p) => p.is_active !== false)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const rawSpecs: RoofSpecRow[] =
    bundle?.roof_specs && bundle.roof_specs.length > 0 ? bundle.roof_specs : defaultSpecs;
  const syncedSpecs: TechnicalSpec[] = rawSpecs
    .filter((s) => s.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => {
      let title = lang === 'ar' ? s.title_ar : s.title_en;
      let value = lang === 'ar' ? s.value_ar : s.value_en;
      const desc = lang === 'ar' ? s.desc_ar : s.desc_en;

      if (s.id === 'colors' && colorSwatches.length > 0) {
        value = colorSwatches
          .map((c) => (lang === 'ar' ? c.name_ar : c.name_en))
          .join(' · ');
        if (/^\d+/.test(title)) {
          title = title.replace(/^\d+/, String(colorSwatches.length));
        }
      } else if (s.id === 'thickness' && thicknessChips.length > 0) {
        value = thicknessChips
          .map((t) => formatThicknessChipShortLabel(t, lang))
          .join(' — ');
      }

      return { id: s.id, title, value, desc };
    });

  const rawFaqs: FaqItemRow[] =
    bundle?.faq_items && bundle.faq_items.length > 0 ? bundle.faq_items : defaultFaqs;
  const faqItems: FAQItem[] = rawFaqs
    .filter((f) => f.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((f) => ({
      question: lang === 'ar' ? f.question_ar : f.question_en,
      answer: lang === 'ar' ? f.answer_ar : f.answer_en,
    }));

  const media: Record<string, string> = {
    hero_bg: ASSET_MAP['asset:heroBg'],
    brand_logo: ASSET_MAP['asset:logo'],
    og_image: DEFAULT_OG_IMAGE_URL,
  };
  if (bundle?.site_media) {
    for (const row of bundle.site_media) {
      if (!isNonEmptyString(row.slot_key)) continue;
      const resolved = resolveAssetUrl(row.media_url);
      if (resolved) {
        media[row.slot_key.trim()] = resolved;
      }
    }
  }

  const catalogCandidate = resolveAssetUrl(settings.catalog_pdf_url ?? '');
  const catalogPdfUrl = catalogCandidate || DEFAULT_CATALOG_PDF_URL;

  const companyName = pickSetting(settings, `company_name_${lang}`, base.companyName);
  const companyOfficialName = pickSetting(
    settings,
    `company_official_name_${lang}`,
    isNonEmptyString(settings[`company_name_${lang}`]) ? companyName : base.companyOfficialName,
  );

  const quoteColors =
    colorSwatches.length > 0
      ? colorSwatches.map((c) =>
          lang === 'ar' ? `${c.name_ar} (${c.name_en})` : `${c.name_en} (${c.name_ar})`,
        )
      : base.quote.colors;

  const quoteThicknesses =
    thicknessChips.length > 0
      ? thicknessChips.map((t) => (lang === 'ar' ? t.label_ar : t.label_en))
      : base.quote.thicknesses;

  const quoteProducts =
    productOptions.length > 0
      ? productOptions.map((p) => (lang === 'ar' ? p.name_ar : p.name_en))
      : base.quote.products;

  return {
    ...restBase,
    companyName,
    companyOfficialName,
    hero: {
      ...base.hero,
      title: pickSetting(settings, `hero_title_${lang}`, base.hero.title),
      subtitle: pickSetting(settings, `hero_subtitle_${lang}`, base.hero.subtitle),
      description: pickSetting(settings, `hero_description_${lang}`, base.hero.description),
      starting_price: pickSetting(
        settings,
        `hero_starting_price_${lang}`,
        base.hero.starting_price,
      ),
    },
    about: parseAboutSetting(settings.about_json, lang, base.about),
    services: {
      ...base.services,
      items: parseServicesSetting(settings.services_json, lang, base.services.items),
    },
    specs: {
      ...base.specs,
      specs: syncedSpecs,
    },
    faq: {
      ...base.faq,
      items: faqItems,
    },
    quote: {
      ...base.quote,
      products: quoteProducts,
      thicknesses: quoteThicknesses,
      colors: quoteColors,
    },
    contact: {
      ...base.contact,
      info: {
        ...base.contact.info,
        address: pickSetting(
          settings,
          `address_${lang}`,
          base.contact.info.address || DEFAULT_FACTORY_ADDRESS[lang],
        ),
        email: pickSetting(settings, 'email', base.contact.info.email),
        phone: pickSetting(settings, 'phone', base.contact.info.phone),
        displayPhone: pickSetting(settings, 'display_phone', base.contact.info.displayPhone),
        whatsapp: pickSetting(settings, 'whatsapp', base.contact.info.whatsapp),
        workingHours: pickSetting(
          settings,
          `working_hours_${lang}`,
          base.contact.info.workingHours,
        ),
        website: pickSetting(settings, 'website', base.contact.info.website ?? ''),
        googleMapsUrl: pickHttpSetting(
          settings,
          'google_maps_url',
          base.contact.info.googleMapsUrl,
        ),
      },
    },
    projectsSection: defaultProjectsSection,
    projects,
    colorSwatches,
    thicknessChips,
    productOptions,
    media,
    catalogPdfUrl,
    social: {
      facebookUrl: pickHttpSetting(settings, 'facebook_url', DEFAULT_SOCIAL.facebookUrl),
      xUrl: pickHttpSetting(settings, 'x_url', DEFAULT_SOCIAL.xUrl),
      instagramUrl: pickHttpSetting(settings, 'instagram_url', DEFAULT_SOCIAL.instagramUrl),
    },
    googleMapsEmbedUrl: pickHttpSetting(
      settings,
      'google_maps_embed_url',
      DEFAULT_MAPS_EMBED_URL,
    ),
  };
}

const SiteDataContext = createContext<SiteDataContextValue | undefined>(undefined);

/**
 * Provides immediate static site data hydrated asynchronously from Supabase public endpoints.
 */
export const SiteDataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [rawBundle, setRawBundle] = useState<PublicSiteBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const mountedRef = useRef(true);
  const reqIdRef = useRef(0);

  const refreshSiteData = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    try {
      const bundle = await fetchPublicSiteBundle();
      if (!mountedRef.current || reqIdRef.current !== reqId) {
        return;
      }
      if (bundle) {
        setRawBundle(bundle);
      }
    } catch {
      // Keep existing static/hydrated data cleanly on unexpected transport failures.
    } finally {
      if (mountedRef.current && reqIdRef.current === reqId) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refreshSiteData();
    return () => {
      mountedRef.current = false;
    };
  }, [refreshSiteData]);

  const data = useMemo<Record<SiteLang, ResolvedSiteData>>(
    () => ({
      en: mergeSiteBundle(rawBundle, 'en'),
      ar: mergeSiteBundle(rawBundle, 'ar'),
    }),
    [rawBundle],
  );

  const value = useMemo<SiteDataContextValue>(
    () => ({
      data,
      rawBundle,
      loading,
      refreshSiteData,
    }),
    [data, rawBundle, loading, refreshSiteData],
  );

  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
};

export function useSiteData(): SiteDataContextValue {
  const context = useContext(SiteDataContext);
  if (!context) {
    throw new Error('useSiteData must be used within a SiteDataProvider');
  }
  return context;
}
