import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import {
  ASSET_MAP,
  resolveAssetUrl,
  staticProjects,
  defaultColors,
  defaultThicknesses,
  defaultProducts,
  defaultSpecs,
  defaultFaqs,
} from '../src/data/staticProjects';
import * as supabaseModule from '../src/lib/supabase';
import { mergeSiteBundle, SiteDataProvider, useSiteData } from '../src/context/SiteDataContext';
import type { PublicSiteBundle } from '../src/lib/supabase';

describe('staticProjects & asset resolution', () => {
  it('exports 17 static projects with static-10 featured and static-15 thermal reduction at 60%', () => {
    expect(staticProjects).toHaveLength(17);
    expect(staticProjects[0].slug).toBe('static-10');
    expect(staticProjects[0].is_featured).toBe(true);

    const p15 = staticProjects.find((p) => p.slug === 'static-15');
    expect(p15).toBeDefined();
    expect(p15?.tag_en).toContain('60%');
    expect(p15?.tag_ar).toContain('60%');
    expect(p15?.tag_en).not.toContain('28.5%');
    expect(p15?.tag_ar).not.toContain('28.5%');
  });

  it('resolves bundled asset keys, valid URLs, and rejects unsafe schemes cleanly', () => {
    expect(ASSET_MAP['asset:heroBg']).toBeTruthy();
    expect(ASSET_MAP['asset:logo']).toBeTruthy();
    expect(ASSET_MAP['asset:logoJpg']).toBeTruthy();
    expect(ASSET_MAP['asset:project1']).toBeTruthy();
    expect(ASSET_MAP['asset:project17']).toBeTruthy();

    expect(resolveAssetUrl('asset:project10')).toBe(ASSET_MAP['asset:project10']);
    expect(resolveAssetUrl('https://cdn.example.com/roof.webp')).toBe(
      'https://cdn.example.com/roof.webp',
    );
    expect(resolveAssetUrl('/kanana-roofing-catalog.pdf')).toBe('/kanana-roofing-catalog.pdf');

    expect(resolveAssetUrl('javascript:alert(1)')).toBe('');
    expect(resolveAssetUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(resolveAssetUrl('//evil.example.com/bad.jpg')).toBe('');
    expect(resolveAssetUrl('/\\evil.com/catalog.pdf')).toBe('');
    expect(resolveAssetUrl('/bad path/file.png')).toBe('');
    expect(resolveAssetUrl('asset:doesNotExist')).toBe('');
    expect(resolveAssetUrl('')).toBe('');
  });
});

describe('mergeSiteBundle', () => {
  it('returns complete static defaults when bundle is null (EN and AR)', () => {
    const enData = mergeSiteBundle(null, 'en');
    expect(enData.projects).toHaveLength(17);
    expect(enData.projects[0].slug).toBe('static-10');
    expect(enData.projects[0].is_featured).toBe(true);

    const p15 = enData.projects.find((p) => p.slug === 'static-15');
    expect(p15?.tag_en).toContain('60%');
    expect(p15?.tag_en).not.toContain('28.5%');

    expect(enData.colorSwatches).toHaveLength(8);
    expect(enData.thicknessChips).toHaveLength(3);
    expect(enData.productOptions).toHaveLength(7);
    expect(enData.quote.products).toHaveLength(7);
    expect(enData.contact.info.address).toContain('5th Industrial Zone');
    expect(enData.contact.info.address).not.toContain('115');
    expect(enData.media.hero_bg).toBeTruthy();
    expect(enData.media.brand_logo).toBeTruthy();
    expect(enData.media.og_image).toBe('https://kananaroof.com/logo.png');
    expect(enData.catalogPdfUrl).toBe('/kanana-roofing-catalog.pdf');
    expect(enData.social.facebookUrl).toContain('facebook.com');
    expect(enData.googleMapsEmbedUrl).toContain('maps.google.com');

    const arData = mergeSiteBundle(null, 'ar');
    expect(arData.contact.info.address).toContain('المنطقة الصناعية الخامسة');
    expect(arData.contact.info.address).not.toContain('115');
    expect(arData.faq.items[3]?.answer).not.toContain('115');
    expect(arData.colorSwatches).toHaveLength(8);
  });

  it('auto-syncs active roof_colors into colors spec card, colorSwatches, and quote.colors', () => {
    const bundleWithOneColorDisabled: PublicSiteBundle = {
      projects: [],
      roof_colors: defaultColors.map((c) =>
        c.code === 'orange' ? { ...c, is_active: false } : c,
      ),
      roof_specs: defaultSpecs,
      faq_items: defaultFaqs,
      site_media: [],
      site_settings: {},
    };

    const arData = mergeSiteBundle(bundleWithOneColorDisabled, 'ar');
    expect(arData.colorSwatches).toHaveLength(7);
    expect(arData.colorSwatches.some((c) => c.code === 'orange')).toBe(false);

    const colorsSpec = arData.specs.specs.find((s) => s.id === 'colors');
    expect(colorsSpec).toBeDefined();
    expect(colorsSpec?.title).toContain('7');
    expect(colorsSpec?.value).not.toContain('برتقالي');
    expect(colorsSpec?.value).toContain('أبيض');
    expect(colorsSpec?.value).toContain('كحلي');

    expect(arData.quote.colors).toHaveLength(7);
    expect(arData.quote.colors.some((label) => label.includes('Orange'))).toBe(false);
  });

  it('auto-syncs thicknesses_json and products_json into spec card and quote options', () => {
    const customBundle: PublicSiteBundle = {
      projects: [],
      roof_colors: [],
      roof_specs: [],
      faq_items: [],
      site_media: [],
      site_settings: {
        thicknesses_json: JSON.stringify([
          ...defaultThicknesses.slice(0, 2),
          { ...defaultThicknesses[2], is_active: false },
        ]),
        products_json: JSON.stringify(defaultProducts.slice(0, 4)),
      },
    };

    const enData = mergeSiteBundle(customBundle, 'en');
    expect(enData.thicknessChips).toHaveLength(2);
    expect(enData.quote.thicknesses).toHaveLength(2);
    const thicknessSpec = enData.specs.specs.find((s) => s.id === 'thickness');
    expect(thicknessSpec?.value).toBe('2.0 mm — 2.5 mm');

    expect(enData.productOptions).toHaveLength(4);
    expect(enData.quote.products).toHaveLength(4);
  });

  it('overrides hero and contact settings while preserving untouched fallback fields', () => {
    const bundleWithCustomHero: PublicSiteBundle = {
      projects: [],
      roof_colors: [],
      roof_specs: [],
      faq_items: [],
      site_media: [
        {
          slot_key: 'hero_bg',
          label_ar: 'Hero',
          label_en: 'Hero',
          media_url: 'https://cdn.example.com/new-hero.webp',
        },
        {
          slot_key: 'brand_logo',
          label_ar: 'Logo',
          label_en: 'Logo',
          media_url: 'javascript:alert(1)',
        },
      ],
      site_settings: {
        hero_title_en: 'Kanana Industrial Roofing',
        phone: '+201099998888',
        catalog_pdf_url: 'https://cdn.example.com/catalog-2026.pdf',
      },
    };

    const enData = mergeSiteBundle(bundleWithCustomHero, 'en');
    expect(enData.hero.title).toBe('Kanana Industrial Roofing');
    expect(enData.hero.subtitle).toBe('UPVC Sheets Manufacturing & Supply');
    expect(enData.contact.info.phone).toBe('+201099998888');
    expect(enData.contact.info.email).toBe('kananaroof@gmail.com');
    expect(enData.media.hero_bg).toBe('https://cdn.example.com/new-hero.webp');
    expect(enData.media.brand_logo).toBe(ASSET_MAP['asset:logo']);
    expect(enData.catalogPdfUrl).toBe('https://cdn.example.com/catalog-2026.pdf');
  });

  it('recovers gracefully from malformed JSON in site_settings without crashing', () => {
    const malformedBundle: PublicSiteBundle = {
      projects: [],
      roof_colors: [],
      roof_specs: [],
      faq_items: [],
      site_media: [],
      site_settings: {
        products_json: '{not valid json',
        thicknesses_json: '[{"bad": true}]',
        services_json: 'null',
        about_json: '["unexpected array"]',
      },
    };

    const enData = mergeSiteBundle(malformedBundle, 'en');
    expect(enData.productOptions).toHaveLength(7);
    expect(enData.thicknessChips).toHaveLength(3);
    expect(enData.services.items).toHaveLength(5);
    expect(enData.about.mission).toHaveLength(4);
    expect(enData.about.values).toHaveLength(6);
  });

  it('filters inactive items and sorts projects with featured first then sort_order asc', () => {
    const bundleWithProjects: PublicSiteBundle = {
      projects: [
        {
          ...staticProjects[1],
          id: 'p2',
          slug: 'p2',
          is_featured: false,
          is_active: true,
          sort_order: 1,
        },
        {
          ...staticProjects[2],
          id: 'p3',
          slug: 'p3',
          is_featured: false,
          is_active: false,
          sort_order: 2,
        },
        {
          ...staticProjects[0],
          id: 'p1',
          slug: 'p1',
          is_featured: true,
          is_active: true,
          sort_order: 10,
        },
      ],
      roof_colors: [],
      roof_specs: [],
      faq_items: [
        { ...defaultFaqs[1], id: 'f2', is_active: false, sort_order: 1 },
        { ...defaultFaqs[0], id: 'f1', is_active: true, sort_order: 2 },
      ],
      site_media: [],
      site_settings: {},
    };

    const enData = mergeSiteBundle(bundleWithProjects, 'en');
    expect(enData.projects).toHaveLength(2);
    expect(enData.projects[0].slug).toBe('p1');
    expect(enData.projects[1].slug).toBe('p2');
    expect(enData.faq.items).toHaveLength(1);
    expect(enData.faq.items[0].question).toBe(defaultFaqs[0].question_en);
  });
});

function SiteDataProbe() {
  const { data, loading, refreshSiteData } = useSiteData();
  return React.createElement(
    'div',
    null,
    React.createElement('span', { 'data-testid': 'site-loading' }, String(loading)),
    React.createElement('span', { 'data-testid': 'site-phone' }, data.en.contact.info.phone),
    React.createElement(
      'button',
      { type: 'button', onClick: () => void refreshSiteData() },
      'Refresh',
    ),
  );
}

describe('SiteDataProvider request sequence & unmount safety', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('ignores stale out-of-order fetchPublicSiteBundle responses and recovers from rejections', async () => {
    let resolveSlow!: (value: PublicSiteBundle | null) => void;
    let resolveFast!: (value: PublicSiteBundle | null) => void;

    const makeBundleWithPhone = (phone: string): PublicSiteBundle => ({
      projects: [],
      roof_colors: [],
      roof_specs: [],
      faq_items: [],
      site_media: [],
      site_settings: { phone },
    });

    const spy = vi
      .spyOn(supabaseModule, 'fetchPublicSiteBundle')
      .mockImplementationOnce(
        () =>
          new Promise<PublicSiteBundle | null>((resolve) => {
            resolveSlow = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<PublicSiteBundle | null>((resolve) => {
            resolveFast = resolve;
          }),
      )
      .mockRejectedValueOnce(new Error('transient error'));

    render(
      React.createElement(SiteDataProvider, null, React.createElement(SiteDataProbe)),
    );

    // Trigger manual refresh while initial mount request is still pending
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(spy).toHaveBeenCalledTimes(2);

    // Newer refresh finishes first with +201011112222
    await act(async () => {
      resolveFast(makeBundleWithPhone('+201011112222'));
    });
    expect(screen.getByTestId('site-phone').textContent).toBe('+201011112222');
    expect(screen.getByTestId('site-loading').textContent).toBe('false');

    // Stale initial request resolves later with +209999999999 -> MUST be ignored!
    await act(async () => {
      resolveSlow(makeBundleWithPhone('+209999999999'));
    });
    expect(screen.getByTestId('site-phone').textContent).toBe('+201011112222');

    // Rejected refresh clears loading cleanly without throwing
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => {
      expect(screen.getByTestId('site-loading').textContent).toBe('false');
    });
  });

  it('ignores in-flight fetchPublicSiteBundle resolution after unmount', async () => {
    let resolveUnmounted!: (value: PublicSiteBundle | null) => void;
    vi.spyOn(supabaseModule, 'fetchPublicSiteBundle').mockImplementationOnce(
      () =>
        new Promise<PublicSiteBundle | null>((resolve) => {
          resolveUnmounted = resolve;
        }),
    );

    const { unmount } = render(
      React.createElement(SiteDataProvider, null, React.createElement(SiteDataProbe)),
    );
    unmount();

    await act(async () => {
      resolveUnmounted({
        projects: [],
        roof_colors: [],
        roof_specs: [],
        faq_items: [],
        site_media: [],
        site_settings: { phone: '+201000000001' },
      });
    });
  });
});
