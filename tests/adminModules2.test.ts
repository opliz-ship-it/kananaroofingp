import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from '../src/context/LanguageContext';
import { SiteDataProvider, mergeSiteBundle } from '../src/context/SiteDataContext';
import Admin from '../src/pages/Admin';
import AdminSpecsAndColors, {
  prepareRoofColorPayload,
  serializeProductsJson,
  serializeThicknessesJson,
} from '../src/components/admin/AdminSpecsAndColors';
import AdminContentAndFaq, {
  serializeAboutJson,
  serializeServicesJson,
  type RawAboutJson,
  type RawServiceJsonItem,
} from '../src/components/admin/AdminContentAndFaq';
import AdminMediaAndSettings from '../src/components/admin/AdminMediaAndSettings';
import {
  ADMIN_SESSION_STORAGE_KEY,
  KANANA_DOCS_BUCKET,
  KANANA_MEDIA_BUCKET,
  type AdminSessionData,
  type AdminSiteBundle,
  type FaqItemRow,
  type ProductOptionItem,
  type RoofColorRow,
  type RoofSpecRow,
  type SiteMediaRow,
  type ThicknessOptionItem,
} from '../src/lib/supabase';

const {
  verifyKananaAdminMembershipMock,
  fetchAdminSiteBundleMock,
  fetchPublicSiteBundleMock,
  upsertRoofColorMock,
  deleteRoofColorMock,
  upsertRoofSpecMock,
  upsertFaqItemMock,
  deleteFaqItemMock,
  upsertSiteMediaMock,
  upsertSiteSettingsMock,
  uploadToKananaBucketMock,
  updateAdminPasswordMock,
} = vi.hoisted(() => ({
  verifyKananaAdminMembershipMock: vi.fn(),
  fetchAdminSiteBundleMock: vi.fn(),
  fetchPublicSiteBundleMock: vi.fn(),
  upsertRoofColorMock: vi.fn(),
  deleteRoofColorMock: vi.fn(),
  upsertRoofSpecMock: vi.fn(),
  upsertFaqItemMock: vi.fn(),
  deleteFaqItemMock: vi.fn(),
  upsertSiteMediaMock: vi.fn(),
  upsertSiteSettingsMock: vi.fn(),
  uploadToKananaBucketMock: vi.fn(),
  updateAdminPasswordMock: vi.fn(),
}));

vi.mock('../src/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/supabase')>();
  return {
    ...actual,
    verifyKananaAdminMembership: verifyKananaAdminMembershipMock,
    fetchAdminSiteBundle: fetchAdminSiteBundleMock,
    fetchPublicSiteBundle: fetchPublicSiteBundleMock,
    upsertRoofColor: upsertRoofColorMock,
    deleteRoofColor: deleteRoofColorMock,
    upsertRoofSpec: upsertRoofSpecMock,
    upsertFaqItem: upsertFaqItemMock,
    deleteFaqItem: deleteFaqItemMock,
    upsertSiteMedia: upsertSiteMediaMock,
    upsertSiteSettings: upsertSiteSettingsMock,
    uploadToKananaBucket: uploadToKananaBucketMock,
    updateAdminPassword: updateAdminPasswordMock,
  };
});

function makeSampleColors(): RoofColorRow[] {
  return [
    {
      id: 'col-1',
      code: 'terracotta',
      name_ar: 'طوبي / قرميدي',
      name_en: 'Terracotta',
      hex_color: 'C65D47',
      is_active: true,
      sort_order: 1,
    },
    {
      id: 'col-2',
      code: 'navy-blue',
      name_ar: 'كحلي',
      name_en: 'Navy Blue',
      hex_color: '0F3B5F',
      is_active: false,
      sort_order: 2,
    },
  ];
}

function makeSampleSpecs(): RoofSpecRow[] {
  return [
    {
      id: 'thermal',
      title_ar: 'العزل الحراري',
      title_en: 'Thermal Insulation',
      value_ar: '0.14 W/m.K',
      value_en: '0.14 W/m.K',
      desc_ar: 'عزل حراري فائق',
      desc_en: 'Superior thermal barrier',
      is_active: true,
      sort_order: 1,
    },
  ];
}

function makeSampleFaqs(): FaqItemRow[] {
  return [
    {
      id: 'faq-1',
      question_ar: 'هل الألواح مقاومة للحريق؟',
      question_en: 'Are sheets fire resistant?',
      answer_ar: 'نعم، تصنيف B1.',
      answer_en: 'Yes, Class B1 self-extinguishing.',
      is_active: true,
      sort_order: 1,
    },
    {
      id: 'faq-2',
      question_ar: 'ما مدة الضمان؟',
      question_en: 'What is the warranty?',
      answer_ar: '10 سنوات.',
      answer_en: '10 years.',
      is_active: true,
      sort_order: 2,
    },
  ];
}

function makeSampleMedia(): SiteMediaRow[] {
  return [
    {
      slot_key: 'hero_bg',
      label_ar: 'صورة الخلفية الرئيسية (Hero)',
      label_en: 'Hero Background Image',
      media_url: 'asset:heroBg',
    },
    {
      slot_key: 'brand_logo',
      label_ar: 'شعار الشركة (Logo)',
      label_en: 'Brand Logo',
      media_url: 'asset:logo',
    },
    {
      slot_key: 'og_image',
      label_ar: 'صورة المشاركة الاجتماعية (OG Image)',
      label_en: 'Social Share Image (OG)',
      media_url: 'https://kananaroof.com/logo.png',
    },
  ];
}

function makeSampleSettings(): Record<string, string> {
  return {
    company_name_ar: 'كنانة رووف',
    company_name_en: 'Kanana Roof',
    hero_title_ar: 'كنانة رووف',
    hero_title_en: 'Kanana Roof',
    hero_subtitle_ar: 'تصنيع وتوريد ألواح UPVC للأسقف',
    hero_subtitle_en: 'UPVC Sheets Manufacturing & Supply',
    hero_description_ar: 'وصف المصنع بالعربية',
    hero_description_en: 'Factory description in English',
    hero_starting_price_ar: 'تبدأ من أسعار المصنع التنافسية / م²',
    hero_starting_price_en: 'Starting from competitive factory prices / m²',
    phone: '+201222522624',
    display_phone: '01222522624',
    whatsapp: '+201222522624',
    email: 'kananaroof@gmail.com',
    website: 'www.kananaroof.com',
    address_ar: 'مصر، محافظة المنوفية، مدينة السادات، المنطقة الصناعية الخامسة، قطعة 115',
    address_en: 'Egypt, Menoufia, Sadat City, 5th Industrial Zone, Plot 115',
    working_hours_ar: 'السبت - الخميس: 8:00 ص - 5:00 م',
    working_hours_en: 'Saturday - Thursday: 8:00 AM - 5:00 PM',
    google_maps_url: 'https://maps.google.com/?q=30.387001,30.562778',
    google_maps_embed_url: 'https://maps.google.com/maps?q=Kanana+Roof+Sadat+City&output=embed',
    facebook_url: 'https://www.facebook.com/profile.php?id=61585448343390',
    x_url: 'https://x.com/KananaRoof',
    instagram_url: 'https://www.instagram.com/kananaroof/',
    catalog_pdf_url: '/kanana-roofing-catalog.pdf',
  };
}

describe('AdminSpecsAndColors & AdminContentAndFaq pure serializers', () => {
  it('prepareRoofColorPayload normalizes #e07a5f -> E07A5F and rejects invalid hex or blank labels', () => {
    const valid = prepareRoofColorPayload({
      code: '  Coral-Clay ',
      name_ar: ' مرجاني ',
      name_en: ' Coral ',
      hex_color: '#e07a5f',
      is_active: true,
      sort_order: 9,
    });
    expect(valid).toEqual({
      ok: true,
      payload: {
        code: 'coral-clay',
        name_ar: 'مرجاني',
        name_en: 'Coral',
        hex_color: 'E07A5F',
        is_active: true,
        sort_order: 9,
      },
    });

    const invalidHex = prepareRoofColorPayload({
      code: 'coral',
      name_ar: 'مرجاني',
      name_en: 'Coral',
      hex_color: 'not-a-hex',
      is_active: true,
      sort_order: 9,
    });
    expect(invalidHex.ok).toBe(false);

    const shortInvalidHex = prepareRoofColorPayload({
      code: 'coral',
      name_ar: 'مرجاني',
      name_en: 'Coral',
      hex_color: '#12345',
      is_active: true,
      sort_order: 9,
    });
    expect(shortInvalidHex.ok).toBe(false);

    const blankAr = prepareRoofColorPayload({
      code: 'coral',
      name_ar: '   ',
      name_en: 'Coral',
      hex_color: '#e07a5f',
      is_active: true,
      sort_order: 9,
    });
    expect(blankAr.ok).toBe(false);

    const blankEn = prepareRoofColorPayload({
      code: 'coral',
      name_ar: 'مرجاني',
      name_en: '',
      hex_color: '#e07a5f',
      is_active: true,
      sort_order: 9,
    });
    expect(blankEn.ok).toBe(false);

    const blankCode = prepareRoofColorPayload({
      code: '',
      name_ar: 'مرجاني',
      name_en: 'Coral',
      hex_color: '#e07a5f',
      is_active: true,
      sort_order: 9,
    });
    expect(blankCode.ok).toBe(false);
  });

  it('serializeProductsJson rejects empty arrays or blank AR/EN titles and serializes cleanly', () => {
    expect(serializeProductsJson([]).ok).toBe(false);

    const blankEn: ProductOptionItem[] = [
      { id: 'upvc-solid', name_ar: 'ألواح مصمتة', name_en: '  ', is_active: true, sort_order: 1 },
    ];
    expect(serializeProductsJson(blankEn).ok).toBe(false);

    const blankAr: ProductOptionItem[] = [
      { id: 'upvc-solid', name_ar: '', name_en: 'UPVC Solid', is_active: true, sort_order: 1 },
    ];
    expect(serializeProductsJson(blankAr).ok).toBe(false);

    const valid: ProductOptionItem[] = [
      {
        id: ' upvc-solid ',
        name_ar: ' ألواح UPVC مصمتة ',
        name_en: ' UPVC Solid Sheets ',
        is_active: true,
        sort_order: 1,
      },
    ];
    const result = serializeProductsJson(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const merged = mergeSiteBundle(
        {
          projects: [],
          roof_colors: [],
          roof_specs: [],
          faq_items: [],
          site_media: [],
          site_settings: { products_json: result.json },
        },
        'en',
      );
      expect(merged.productOptions).toHaveLength(1);
      expect(merged.productOptions[0].name_en).toBe('UPVC Solid Sheets');
    }
  });

  it('serializeThicknessesJson rejects empty arrays or blank ID/labels and serializes cleanly', () => {
    expect(serializeThicknessesJson([]).ok).toBe(false);

    const blankId: ThicknessOptionItem[] = [
      { id: '  ', label_ar: '2.0 مم', label_en: '2.0 mm', is_active: true, sort_order: 1 },
    ];
    expect(serializeThicknessesJson(blankId).ok).toBe(false);

    const blankLabelAr: ThicknessOptionItem[] = [
      { id: '2.0mm', label_ar: '', label_en: '2.0 mm', is_active: true, sort_order: 1 },
    ];
    expect(serializeThicknessesJson(blankLabelAr).ok).toBe(false);

    const valid: ThicknessOptionItem[] = [
      {
        id: ' 3.5mm ',
        label_ar: ' 3.5 مم (فائق القوة) ',
        label_en: ' 3.5 mm (Super Heavy) ',
        purlin_ar: ' مدادات ≤150 سم ',
        purlin_en: ' Purlins ≤150 cm ',
        is_active: true,
        sort_order: 1,
      },
    ];
    const result = serializeThicknessesJson(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const merged = mergeSiteBundle(
        {
          projects: [],
          roof_colors: [],
          roof_specs: [],
          faq_items: [],
          site_media: [],
          site_settings: { thicknesses_json: result.json },
        },
        'en',
      );
      expect(merged.thicknessChips).toHaveLength(1);
      expect(merged.thicknessChips[0].id).toBe('3.5mm');
    }
  });

  it('serializeServicesJson and serializeAboutJson validate required fields and preserve SiteDataContext shapes', () => {
    expect(serializeServicesJson([]).ok).toBe(false);

    const invalidService: RawServiceJsonItem[] = [
      {
        id: 'supply',
        title_ar: 'توريد',
        title_en: '',
        desc_ar: 'وصف',
        desc_en: 'Desc',
        sort_order: 1,
      },
    ];
    expect(serializeServicesJson(invalidService).ok).toBe(false);

    const validServices: RawServiceJsonItem[] = [
      {
        id: 'supply',
        title_ar: 'تصنيع وتوريد',
        title_en: 'Manufacturing & Supply',
        desc_ar: 'توريد لجميع المحافظات',
        desc_en: 'Nationwide supply',
        sort_order: 1,
      },
    ];
    const svcRes = serializeServicesJson(validServices);
    expect(svcRes.ok).toBe(true);

    const invalidAbout: RawAboutJson = {
      subtitle_ar: 'كنانة',
      subtitle_en: 'Kanana',
      story_ar: '',
      story_en: 'Story',
      our_values_title_ar: 'القيم',
      our_values_title_en: 'Values',
      our_values_text_ar: 'نص',
      our_values_text_en: 'Text',
      vision_title_ar: 'رؤيتنا',
      vision_title_en: 'Vision',
      vision_ar: 'الرؤية',
      vision_en: 'Vision text',
      mission: [{ title_ar: 'مهمة', title_en: 'Mission', desc_ar: 'وصف', desc_en: 'Desc' }],
      values: [{ title_ar: 'ميزة', title_en: 'Value', desc_ar: 'وصف', desc_en: 'Desc' }],
    };
    expect(serializeAboutJson(invalidAbout).ok).toBe(false);

    const validAbout: RawAboutJson = {
      ...invalidAbout,
      story_ar: 'قصة المصنع',
    };
    const aboutRes = serializeAboutJson(validAbout);
    expect(aboutRes.ok).toBe(true);
    if (aboutRes.ok) {
      const merged = mergeSiteBundle(
        {
          projects: [],
          roof_colors: [],
          roof_specs: [],
          faq_items: [],
          site_media: [],
          site_settings: { about_json: aboutRes.json },
        },
        'ar',
      );
      expect(merged.about.story).toBe('قصة المصنع');
      expect(merged.about.mission).toHaveLength(1);
    }
  });
});

describe('AdminSpecsAndColors interactive workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('validates and saves new roof color in drawer and enforces 2-step delete', async () => {
    upsertRoofColorMock.mockResolvedValue({ ok: true });
    deleteRoofColorMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminSpecsAndColors, {
        language: 'en',
        accessToken: 'jwt-token',
        roofColors: makeSampleColors(),
        roofSpecs: makeSampleSpecs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /add color/i }));

    fireEvent.change(screen.getByLabelText(/english color name/i), {
      target: { value: 'Coral Clay' },
    });
    fireEvent.change(screen.getByLabelText(/arabic color name/i), {
      target: { value: 'مرجاني' },
    });
    fireEvent.change(screen.getByLabelText(/hex code/i), {
      target: { value: 'invalid-hex' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save color/i }));
    expect(upsertRoofColorMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/hex code/i), {
      target: { value: '#e07a5f' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save color/i }));

    await waitFor(() => {
      expect(upsertRoofColorMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          code: 'coral-clay',
          name_ar: 'مرجاني',
          name_en: 'Coral Clay',
          hex_color: 'E07A5F',
          is_active: true,
        }),
      );
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
    });

    const deleteButtons = screen.getAllByRole('button', { name: /delete color/i });
    fireEvent.click(deleteButtons[0]);
    expect(deleteRoofColorMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^confirm$/i }));
    await waitFor(() => {
      expect(deleteRoofColorMock).toHaveBeenCalledWith('jwt-token', 'col-1');
    });
  });

  it('saves hero starting price and technical spec updates', async () => {
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    upsertRoofSpecMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminSpecsAndColors, {
        language: 'en',
        accessToken: 'jwt-token',
        roofColors: makeSampleColors(),
        roofSpecs: makeSampleSpecs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.change(screen.getByLabelText(/starting price \(english\)/i), {
      target: { value: 'From 350 EGP / m²' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save starting price/i }));

    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith('jwt-token', {
        hero_starting_price_ar: 'تبدأ من أسعار المصنع التنافسية / م²',
        hero_starting_price_en: 'From 350 EGP / m²',
      });
    });

    fireEvent.click(screen.getByTestId('edit-spec-thermal'));
    fireEvent.change(screen.getByLabelText(/english value/i), {
      target: { value: '0.13 W/m.K Certified' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save spec/i }));

    await waitFor(() => {
      expect(upsertRoofSpecMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          id: 'thermal',
          value_en: '0.13 W/m.K Certified',
        }),
      );
    });
  });

  it('toggles color active status and saves products_json and thicknesses_json cleanly', async () => {
    upsertRoofColorMock.mockResolvedValue({ ok: true });
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminSpecsAndColors, {
        language: 'en',
        accessToken: 'jwt-token',
        roofColors: makeSampleColors(),
        roofSpecs: makeSampleSpecs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /hide color/i }));
    await waitFor(() => {
      expect(upsertRoofColorMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ id: 'col-1', is_active: false }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /save products/i }));
    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ products_json: expect.stringContaining('upvc-trapezoidal') }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /add thickness/i }));
    fireEvent.click(screen.getByRole('button', { name: /save thicknesses/i }));
    // Newly added blank thickness row blocks saving without corrupting thicknesses_json
    expect(upsertSiteSettingsMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('merges partial DB roof_specs with defaultSpecs and reorders thicknesses cleanly', async () => {
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminSpecsAndColors, {
        language: 'en',
        accessToken: 'jwt-token',
        roofColors: makeSampleColors(),
        roofSpecs: makeSampleSpecs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    // Partial roofSpecs (1 DB row) still displays all 10 technical spec cards
    expect(screen.getByTestId('edit-spec-thermal')).toBeInTheDocument();
    expect(screen.getByTestId('edit-spec-warranty')).toBeInTheDocument();
    expect(screen.getByTestId('edit-spec-fire')).toBeInTheDocument();

    // Move first thickness down and save
    const moveDownThicknessBtns = screen.getAllByRole('button', { name: /move thickness down/i });
    fireEvent.click(moveDownThicknessBtns[0]);
    fireEvent.click(screen.getByRole('button', { name: /save thicknesses/i }));

    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ thicknesses_json: expect.any(String) }),
      );
    });
    const savedArg = upsertSiteSettingsMock.mock.calls[0][1] as { thicknesses_json: string };
    const parsed = JSON.parse(savedArg.thicknesses_json) as ThicknessOptionItem[];
    expect(parsed[0].id).toBe('2.5mm');
    expect(parsed[1].id).toBe('2.0mm');
  });
});

describe('AdminContentAndFaq interactive workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('saves hero copy and creates/deletes FAQ items with 2-step confirmation', async () => {
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    upsertFaqItemMock.mockResolvedValue({ ok: true });
    deleteFaqItemMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminContentAndFaq, {
        language: 'en',
        accessToken: 'jwt-token',
        faqItems: makeSampleFaqs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.change(screen.getByLabelText(/hero title \(english\)/i), {
      target: { value: 'Kanana Industrial UPVC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save hero copy/i }));

    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          hero_title_en: 'Kanana Industrial UPVC',
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /add faq/i }));
    fireEvent.change(screen.getByLabelText(/arabic question/i), {
      target: { value: 'ما الألوان المتاحة؟' },
    });
    fireEvent.change(screen.getByLabelText(/english question/i), {
      target: { value: 'What colors are available?' },
    });
    fireEvent.change(screen.getByLabelText(/arabic answer/i), {
      target: { value: 'ثمانية ألوان مصنعية.' },
    });
    fireEvent.change(screen.getByLabelText(/english answer/i), {
      target: { value: 'Eight factory colors.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save faq/i }));

    await waitFor(() => {
      expect(upsertFaqItemMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          question_ar: 'ما الألوان المتاحة؟',
          question_en: 'What colors are available?',
          answer_ar: 'ثمانية ألوان مصنعية.',
          answer_en: 'Eight factory colors.',
        }),
      );
    });

    const deleteFaqBtns = screen.getAllByRole('button', { name: /delete faq/i });
    fireEvent.click(deleteFaqBtns[0]);
    expect(deleteFaqItemMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^confirm$/i }));
    await waitFor(() => {
      expect(deleteFaqItemMock).toHaveBeenCalledWith('jwt-token', 'faq-1');
    });
  });

  it('saves services_json, saves about_json, and reorders FAQs', async () => {
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    upsertFaqItemMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminContentAndFaq, {
        language: 'en',
        accessToken: 'jwt-token',
        faqItems: makeSampleFaqs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /save services/i }));
    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ services_json: expect.stringContaining('title_ar') }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /save about section/i }));
    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ about_json: expect.stringContaining('vision_en') }),
      );
    });

    const moveDownBtns = screen.getAllByRole('button', { name: /move faq down/i });
    fireEvent.click(moveDownBtns[0]);
    await waitFor(() => {
      expect(upsertFaqItemMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ id: 'faq-1', sort_order: 2 }),
      );
      expect(upsertFaqItemMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ id: 'faq-2', sort_order: 1 }),
      );
    });
  });

  it('calls onRefreshAll if FAQ reorder fails midway after persisting an earlier write', async () => {
    upsertFaqItemMock
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false, error: 'Mid-reorder failure' });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminContentAndFaq, {
        language: 'en',
        accessToken: 'jwt-token',
        faqItems: makeSampleFaqs(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    const moveDownBtns = screen.getAllByRole('button', { name: /move faq down/i });
    fireEvent.click(moveDownBtns[0]);

    await waitFor(() => {
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
      expect(onNotify).toHaveBeenCalledWith('error', expect.stringContaining('Mid-reorder failure'));
    });
  });
});

describe('AdminMediaAndSettings interactive workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('validates media/PDF uploads, rejects unsafe URLs, saves factory settings, and updates password', async () => {
    uploadToKananaBucketMock
      .mockResolvedValueOnce({
        url: 'https://example.supabase.co/storage/v1/object/public/kanana-media/media/hero.webp',
      })
      .mockResolvedValueOnce({
        url: 'https://example.supabase.co/storage/v1/object/public/kanana-docs/catalog/2026.pdf',
      });
    upsertSiteMediaMock.mockResolvedValue({ ok: true });
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    updateAdminPasswordMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminMediaAndSettings, {
        language: 'en',
        accessToken: 'jwt-token',
        siteMedia: makeSampleMedia(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    // Media upload: reject invalid SVG, accept valid WebP, block unsafe URL, save valid slot
    const heroFileInput = screen.getByTestId('media-upload-hero_bg') as HTMLInputElement;
    fireEvent.change(heroFileInput, {
      target: { files: [new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' })] },
    });
    expect(uploadToKananaBucketMock).not.toHaveBeenCalled();

    const validWebp = new File(['webp-bytes'], 'hero.webp', { type: 'image/webp' });
    fireEvent.change(heroFileInput, { target: { files: [validWebp] } });
    await waitFor(() => {
      expect(uploadToKananaBucketMock).toHaveBeenCalledWith(
        'jwt-token',
        KANANA_MEDIA_BUCKET,
        validWebp,
        'hero_bg',
      );
    });

    const heroUrlInput = screen.getByTestId('media-url-hero_bg') as HTMLInputElement;
    fireEvent.change(heroUrlInput, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByTestId('media-save-hero_bg'));
    expect(upsertSiteMediaMock).not.toHaveBeenCalled();

    fireEvent.change(heroUrlInput, {
      target: {
        value: 'https://example.supabase.co/storage/v1/object/public/kanana-media/media/hero.webp',
      },
    });
    fireEvent.click(screen.getByTestId('media-save-hero_bg'));
    await waitFor(() => {
      expect(upsertSiteMediaMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          slot_key: 'hero_bg',
          media_url:
            'https://example.supabase.co/storage/v1/object/public/kanana-media/media/hero.webp',
        }),
      );
    });

    // Catalog PDF: reject non-PDF, upload PDF to kanana-docs/catalog, save setting
    const pdfInput = screen.getByTestId('catalog-pdf-upload') as HTMLInputElement;
    fireEvent.change(pdfInput, {
      target: { files: [new File(['text'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(uploadToKananaBucketMock).toHaveBeenCalledTimes(1);

    const validPdf = new File(['%PDF-1.7'], 'catalog.pdf', { type: 'application/pdf' });
    fireEvent.change(pdfInput, { target: { files: [validPdf] } });
    await waitFor(() => {
      expect(uploadToKananaBucketMock).toHaveBeenCalledWith(
        'jwt-token',
        KANANA_DOCS_BUCKET,
        validPdf,
        'catalog',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /save catalog pdf/i }));
    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith('jwt-token', {
        catalog_pdf_url:
          'https://example.supabase.co/storage/v1/object/public/kanana-docs/catalog/2026.pdf',
      });
    });

    // Factory info & URL validation
    const fbInput = screen.getByLabelText(/facebook url/i);
    fireEvent.change(fbInput, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: /save factory settings/i }));
    expect(upsertSiteSettingsMock).toHaveBeenCalledTimes(1);

    fireEvent.change(fbInput, { target: { value: 'https://facebook.com/kananaroof' } });
    fireEvent.click(screen.getByRole('button', { name: /save factory settings/i }));
    await waitFor(() => {
      expect(upsertSiteSettingsMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          facebook_url: 'https://facebook.com/kananaroof',
          phone: '+201222522624',
        }),
      );
    });

    // Change Password validation & submission
    const newPassInput = screen.getByLabelText(/^new password$/i);
    const confirmPassInput = screen.getByLabelText(/confirm new password/i);
    fireEvent.change(newPassInput, { target: { value: 'short' } });
    fireEvent.change(confirmPassInput, { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /update admin password/i }));
    expect(updateAdminPasswordMock).not.toHaveBeenCalled();

    fireEvent.change(newPassInput, { target: { value: 'ValidPass123' } });
    fireEvent.change(confirmPassInput, { target: { value: 'Mismatch123' } });
    fireEvent.click(screen.getByRole('button', { name: /update admin password/i }));
    expect(updateAdminPasswordMock).not.toHaveBeenCalled();

    fireEvent.change(confirmPassInput, { target: { value: 'ValidPass123' } });
    fireEvent.click(screen.getByRole('button', { name: /update admin password/i }));
    await waitFor(() => {
      expect(updateAdminPasswordMock).toHaveBeenCalledWith('jwt-token', 'ValidPass123');
    });
  });

  it('localizes password update failures in Arabic UI without leaking raw English errors', async () => {
    updateAdminPasswordMock.mockResolvedValueOnce({
      ok: false,
      error: 'New password should be different from the old password.',
    });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminMediaAndSettings, {
        language: 'ar',
        accessToken: 'jwt-token',
        siteMedia: makeSampleMedia(),
        siteSettings: makeSampleSettings(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.change(screen.getByLabelText(/^كلمة المرور الجديدة$/i), {
      target: { value: 'StrongPass99' },
    });
    fireEvent.change(screen.getByLabelText(/تأكيد كلمة المرور الجديدة/i), {
      target: { value: 'StrongPass99' },
    });
    fireEvent.click(screen.getByRole('button', { name: /تحديث كلمة مرور الإدارة/i }));

    const alertEl = await screen.findByRole('alert');
    expect(alertEl.textContent).not.toContain('different from the old');
    expect(alertEl.textContent).toContain('يجب أن تختلف كلمة المرور الجديدة');
  });

  it('rejects backslash/protocol-relative URLs and invalid phones, and preserves unsaved drafts across refresh', async () => {
    uploadToKananaBucketMock.mockResolvedValueOnce({
      url: 'https://example.supabase.co/storage/v1/object/public/kanana-media/brand_logo/new-logo.webp',
    });
    upsertSiteMediaMock.mockResolvedValue({ ok: true });
    upsertSiteSettingsMock.mockResolvedValue({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    const initialMedia = makeSampleMedia();
    const initialSettings = makeSampleSettings();

    const { rerender } = render(
      React.createElement(AdminMediaAndSettings, {
        language: 'en',
        accessToken: 'jwt-token',
        siteMedia: initialMedia,
        siteSettings: initialSettings,
        onRefreshAll,
        onNotify,
      }),
    );

    // Reject /\\evil.com and //evil.com in media slot and catalog PDF
    const heroUrlInput = screen.getByTestId('media-url-hero_bg') as HTMLInputElement;
    fireEvent.change(heroUrlInput, { target: { value: '/\\evil.com/x.png' } });
    fireEvent.click(screen.getByTestId('media-save-hero_bg'));
    expect(upsertSiteMediaMock).not.toHaveBeenCalled();

    fireEvent.change(heroUrlInput, { target: { value: '//evil.com/x.png' } });
    fireEvent.click(screen.getByTestId('media-save-hero_bg'));
    expect(upsertSiteMediaMock).not.toHaveBeenCalled();

    const pdfUrlInput = screen.getByLabelText(/catalog pdf url/i) as HTMLInputElement;
    fireEvent.change(pdfUrlInput, { target: { value: '/\\evil.com/catalog.pdf' } });
    fireEvent.click(screen.getByRole('button', { name: /save catalog pdf/i }));
    expect(upsertSiteSettingsMock).not.toHaveBeenCalled();

    // Reject invalid phone like "abc"
    const phoneInput = screen.getByLabelText(/^phone number \*/i) as HTMLInputElement;
    fireEvent.change(phoneInput, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /save factory settings/i }));
    expect(upsertSiteSettingsMock).not.toHaveBeenCalled();

    // Stage unsaved brand_logo upload and unsaved phone edit
    fireEvent.change(phoneInput, { target: { value: '+201099887766' } });
    const logoUpload = screen.getByTestId('media-upload-brand_logo') as HTMLInputElement;
    fireEvent.change(logoUpload, {
      target: { files: [new File(['logo'], 'logo.webp', { type: 'image/webp' })] },
    });
    await waitFor(() => {
      expect((screen.getByTestId('media-url-brand_logo') as HTMLInputElement).value).toContain(
        'new-logo.webp',
      );
    });

    // Simulate saving hero_bg and parent refreshing with new array/object references
    fireEvent.change(heroUrlInput, { target: { value: 'https://cdn.example.com/hero-v2.webp' } });
    fireEvent.click(screen.getByTestId('media-save-hero_bg'));
    await waitFor(() => {
      expect(upsertSiteMediaMock).toHaveBeenCalledTimes(1);
    });

    rerender(
      React.createElement(AdminMediaAndSettings, {
        language: 'en',
        accessToken: 'jwt-token',
        siteMedia: initialMedia.map((row) =>
          row.slot_key === 'hero_bg'
            ? { ...row, media_url: 'https://cdn.example.com/hero-v2.webp' }
            : { ...row },
        ),
        siteSettings: { ...initialSettings },
        onRefreshAll,
        onNotify,
      }),
    );

    // Unsaved brand_logo upload & unsaved phone edit remain intact!
    expect((screen.getByTestId('media-url-brand_logo') as HTMLInputElement).value).toContain(
      'new-logo.webp',
    );
    expect((screen.getByLabelText(/^phone number \*/i) as HTMLInputElement).value).toBe(
      '+201099887766',
    );
  });
});

describe('Admin page integration for Specs, Content & Settings modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.setItem('lang', 'en');
    fetchPublicSiteBundleMock.mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
  });

  it('mounts AdminSpecsAndColors, AdminContentAndFaq, and AdminMediaAndSettings across tabs without placeholders', async () => {
    const validSession: AdminSessionData = {
      accessToken: 'admin-jwt-token',
      refreshToken: 'refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    const bundle: AdminSiteBundle = {
      quote_inquiries: [],
      projects: [],
      roof_colors: makeSampleColors(),
      roof_specs: makeSampleSpecs(),
      faq_items: makeSampleFaqs(),
      site_media: makeSampleMedia(),
      site_settings: makeSampleSettings(),
    };

    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(validSession));
    verifyKananaAdminMembershipMock.mockResolvedValueOnce(true);
    fetchAdminSiteBundleMock.mockResolvedValue(bundle);

    render(
      React.createElement(
        HelmetProvider,
        null,
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/en/admin'] },
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(
              SiteDataProvider,
              null,
              React.createElement(
                Routes,
                null,
                React.createElement(Route, {
                  path: '/:lang/admin',
                  element: React.createElement(Admin),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    await screen.findByTestId('admin-panel-leads');

    fireEvent.click(screen.getByRole('button', { name: /colors & specs/i }));
    expect(await screen.findByTestId('admin-specs-colors-module')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /content & faq/i }));
    expect(await screen.findByTestId('admin-content-faq-module')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /factory, media & pdf/i }));
    expect(await screen.findByTestId('admin-media-settings-module')).toBeInTheDocument();
  });

  it('enforces minimum 8-character password in recovery modal matching AdminMediaAndSettings', async () => {
    window.history.replaceState(
      null,
      '',
      '/en/admin#access_token=rec-jwt&refresh_token=rec-ref&expires_in=3600&type=recovery',
    );
    verifyKananaAdminMembershipMock.mockResolvedValueOnce(true);
    fetchAdminSiteBundleMock.mockResolvedValueOnce({
      quote_inquiries: [],
      projects: [],
      roof_colors: makeSampleColors(),
      roof_specs: makeSampleSpecs(),
      faq_items: makeSampleFaqs(),
      site_media: makeSampleMedia(),
      site_settings: makeSampleSettings(),
    });

    render(
      React.createElement(
        HelmetProvider,
        null,
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/en/admin'] },
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(
              SiteDataProvider,
              null,
              React.createElement(
                Routes,
                null,
                React.createElement(Route, {
                  path: '/:lang/admin',
                  element: React.createElement(Admin),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    await screen.findByTestId('admin-recovery-modal');
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: '1234567' } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: '1234567' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    expect(updateAdminPasswordMock).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent(/8 characters/i);
  });
});
