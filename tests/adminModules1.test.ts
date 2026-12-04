import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from '../src/context/LanguageContext';
import { SiteDataProvider } from '../src/context/SiteDataContext';
import Admin from '../src/pages/Admin';
import AdminLeadsCrm, {
  buildLeadsCsv,
  filterLeads,
} from '../src/components/admin/AdminLeadsCrm';
import AdminProjectsManager, {
  applyExclusiveFlagshipLocally,
} from '../src/components/admin/AdminProjectsManager';
import {
  ADMIN_SESSION_STORAGE_KEY,
  type AdminSessionData,
  type AdminSiteBundle,
  type ProjectRow,
  type QuoteInquiryRow,
} from '../src/lib/supabase';

const {
  verifyKananaAdminMembershipMock,
  fetchAdminSiteBundleMock,
  fetchPublicSiteBundleMock,
  updateLeadInquiryMock,
  deleteLeadInquiryMock,
  upsertProjectMock,
  deleteProjectMock,
  setFeaturedProjectMock,
  uploadToKananaBucketMock,
} = vi.hoisted(() => ({
  verifyKananaAdminMembershipMock: vi.fn(),
  fetchAdminSiteBundleMock: vi.fn(),
  fetchPublicSiteBundleMock: vi.fn(),
  updateLeadInquiryMock: vi.fn(),
  deleteLeadInquiryMock: vi.fn(),
  upsertProjectMock: vi.fn(),
  deleteProjectMock: vi.fn(),
  setFeaturedProjectMock: vi.fn(),
  uploadToKananaBucketMock: vi.fn(),
}));

vi.mock('../src/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/supabase')>();
  return {
    ...actual,
    verifyKananaAdminMembership: verifyKananaAdminMembershipMock,
    fetchAdminSiteBundle: fetchAdminSiteBundleMock,
    fetchPublicSiteBundle: fetchPublicSiteBundleMock,
    updateLeadInquiry: updateLeadInquiryMock,
    deleteLeadInquiry: deleteLeadInquiryMock,
    upsertProject: upsertProjectMock,
    deleteProject: deleteProjectMock,
    setFeaturedProject: setFeaturedProjectMock,
    uploadToKananaBucket: uploadToKananaBucketMock,
  };
});

function makeSampleLeads(): QuoteInquiryRow[] {
  return [
    {
      id: 'lead-1',
      source: 'quote_modal',
      name: 'Ahmed Hassan',
      company: 'Nile Delta Logistics',
      phone: '01222522624',
      whatsapp: '+20 122 252 2624',
      email: 'ahmed@niledelta.eg',
      governorate: 'Sadat City',
      project_type: 'Industrial Hangar',
      product: 'UPVC Trapezoidal Sheets',
      quantity: '4500 sqm',
      dimensions: '90m x 50m',
      thickness: '2.5mm',
      color: 'Terracotta',
      notes: 'Urgent delivery needed',
      admin_notes: 'Sent preliminary catalog',
      status: 'new',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
    },
    {
      id: 'lead-2',
      source: 'contact_form',
      name: 'مها عبد الرحمن',
      company: 'مزارع الوادي للدواجن',
      phone: '01099887766',
      whatsapp: null,
      email: 'maha@alwadi.com',
      governorate: 'البحيرة - النوبارية',
      project_type: 'مزرعة دواجن',
      product: 'ألواح معالجة ASA',
      quantity: '1800 متر',
      dimensions: null,
      thickness: '2.0mm',
      color: 'أبيض',
      notes: 'مطلوب مقاومة للأمونيا',
      admin_notes: 'تم التواصل هاتفياً وإرسال المواصفة',
      status: 'reviewed',
      created_at: '2026-11-30T14:30:00Z',
      updated_at: '2026-11-30T15:00:00Z',
    },
    {
      id: 'lead-3',
      source: 'quote_modal',
      name: 'Tarek Mansour',
      company: 'Red Sea Cold Storage',
      phone: '01112223344',
      whatsapp: '01112223344',
      email: 'tarek@redsea.eg',
      governorate: 'Ain Sokhna',
      project_type: 'Warehouse',
      product: 'UPVC Corrugated',
      quantity: '2200 sqm',
      dimensions: null,
      thickness: '3.0mm',
      color: 'Light Grey',
      notes: 'High wind area',
      admin_notes: 'Quoted at 3.0mm purlin spec',
      status: 'quoted',
      created_at: '2026-11-28T09:00:00Z',
      updated_at: '2026-11-29T12:00:00Z',
    },
  ];
}

function makeSampleProjects(): ProjectRow[] {
  return [
    {
      id: 'proj-1',
      slug: 'static-10',
      category: 'hangars',
      title_ar: 'مجمع مصانع عملاق',
      title_en: 'Mega Factory Complex',
      tag_ar: '2.5 مم',
      tag_en: '2.5mm ASA',
      location_ar: 'السادات',
      location_en: 'Sadat City',
      description_ar: 'تغطية مصنع متكامل',
      description_en: 'Full factory roof',
      image_url: 'asset:project10',
      is_featured: true,
      is_active: true,
      sort_order: 1,
    },
    {
      id: 'proj-2',
      slug: 'static-2',
      category: 'farms',
      title_ar: 'مزرعة دواجن كبرى',
      title_en: 'Commercial Poultry Farm',
      tag_ar: 'عزل حراري',
      tag_en: 'Thermal Insulation',
      location_ar: 'طريق إسكندرية الصحراوي',
      location_en: 'Desert Road',
      description_ar: 'عزل كامل',
      description_en: 'Full insulation',
      image_url: 'asset:project2',
      is_featured: false,
      is_active: true,
      sort_order: 2,
    },
    {
      id: 'proj-3',
      slug: 'hidden-warehouse',
      category: 'warehouses',
      title_ar: 'مستودع مخفي',
      title_en: 'Hidden Logistics Hub',
      image_url: 'asset:project3',
      is_featured: false,
      is_active: false,
      sort_order: 3,
    },
  ];
}

describe('AdminLeadsCrm pure helpers', () => {
  it('buildLeadsCsv prepends UTF-8 BOM, escapes commas/quotes/newlines, and neutralizes CSV formula injection', () => {
    const leads: QuoteInquiryRow[] = [
      {
        id: 'lead-inj',
        source: 'quote_modal',
        name: '=cmd|" /C calc"!A0',
        company: 'Acme, "Roofing" Co.\nEgypt',
        phone: '+201222522624',
        whatsapp: '-20100000001',
        email: '@attacker',
        governorate: '\tCairo',
        project_type: '\rWarehouse',
        product: 'UPVC',
        quantity: '1000',
        dimensions: '20x50',
        thickness: '2.5mm',
        color: 'White',
        notes: 'Line 1\nLine 2, "quoted"',
        admin_notes: ' =HYPERLINK("http://evil.example","Click")',
        status: 'new',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
    ];

    const csv = buildLeadsCsv(leads);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=cmd|\"\" /C calc\"\"!A0");
    expect(csv).toContain('"Acme, ""Roofing"" Co.\nEgypt"');
    expect(csv).toContain("'+201222522624");
    expect(csv).toContain("'-20100000001");
    expect(csv).toContain("'@attacker");
    expect(csv).toContain("'\tCairo");
    expect(csv).toContain("'\rWarehouse");
    expect(csv).toContain('"Line 1\nLine 2, ""quoted"""');
    expect(csv).toContain("'\u0020=HYPERLINK");

    const emptyCsv = buildLeadsCsv([]);
    expect(emptyCsv.startsWith('\uFEFF')).toBe(true);
    expect(emptyCsv.trim().split('\n')).toHaveLength(1);
  });

  it('filterLeads matches Arabic and English fields across status and source filters', () => {
    const leads = makeSampleLeads();

    expect(filterLeads(leads, '', 'all', 'all')).toHaveLength(3);
    expect(filterLeads(leads, '', 'reviewed', 'all').map((l) => l.id)).toEqual(['lead-2']);
    expect(filterLeads(leads, '', 'all', 'contact_form').map((l) => l.id)).toEqual(['lead-2']);
    expect(filterLeads(leads, '', 'quoted', 'quote_modal').map((l) => l.id)).toEqual(['lead-3']);

    // English case-insensitive queries across name, company, governorate, product, admin_notes
    expect(filterLeads(leads, 'nile delta', 'all', 'all').map((l) => l.id)).toEqual(['lead-1']);
    expect(filterLeads(leads, 'ain sokhna', 'all', 'all').map((l) => l.id)).toEqual(['lead-3']);
    expect(filterLeads(leads, 'purlin spec', 'all', 'all').map((l) => l.id)).toEqual(['lead-3']);
    expect(filterLeads(leads, '01222522624', 'all', 'all').map((l) => l.id)).toEqual(['lead-1']);

    // Arabic queries across company, governorate, notes, admin_notes (including hamza/tashkeel-insensitive)
    expect(filterLeads(leads, 'مزارع الوادي', 'all', 'all').map((l) => l.id)).toEqual(['lead-2']);
    expect(filterLeads(leads, 'النوبارية', 'all', 'all').map((l) => l.id)).toEqual(['lead-2']);
    expect(filterLeads(leads, 'أمونيا', 'all', 'all').map((l) => l.id)).toEqual(['lead-2']);
    expect(filterLeads(leads, 'امونيا', 'all', 'all').map((l) => l.id)).toEqual(['lead-2']);
    expect(filterLeads(leads, 'هاتفيا', 'all', 'all').map((l) => l.id)).toEqual(['lead-2']);

    // Query combined with mismatched status returns empty
    expect(filterLeads(leads, 'Nile Delta', 'closed', 'all')).toEqual([]);
  });
});

describe('AdminProjectsManager flagship & interactive behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('applyExclusiveFlagshipLocally promotes active target and ensures only one project is featured', () => {
    const projects = makeSampleProjects();
    const promoted = applyExclusiveFlagshipLocally(projects, 'proj-2');

    expect(promoted.filter((p) => p.is_featured).map((p) => p.id)).toEqual(['proj-2']);
    expect(promoted.find((p) => p.id === 'proj-1')?.is_featured).toBe(false);

    // Refuses to promote inactive or missing project without breaking current flagship
    const inactiveAttempt = applyExclusiveFlagshipLocally(projects, 'proj-3');
    expect(inactiveAttempt.filter((p) => p.is_featured).map((p) => p.id)).toEqual(['proj-1']);

    const missingAttempt = applyExclusiveFlagshipLocally(projects, 'non-existent');
    expect(missingAttempt.filter((p) => p.is_featured).map((p) => p.id)).toEqual(['proj-1']);
  });

  it('calls setFeaturedProject RPC, keeps only one flagship badge, and disables flagship for inactive projects', async () => {
    setFeaturedProjectMock.mockResolvedValueOnce({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminProjectsManager, {
        language: 'en',
        accessToken: 'jwt-token',
        projects: makeSampleProjects(),
        onRefreshAll,
        onNotify,
      }),
    );

    expect(screen.getAllByTestId('project-flagship-badge')).toHaveLength(1);
    expect(screen.getByTestId('set-flagship-proj-3')).toBeDisabled();

    fireEvent.click(screen.getByTestId('set-flagship-proj-2'));

    await waitFor(() => {
      expect(setFeaturedProjectMock).toHaveBeenCalledWith('jwt-token', 'proj-2');
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
      expect(onNotify).toHaveBeenCalledWith('success', expect.any(String));
    });

    // Only one flagship badge exists after promotion (no stale dual-featured state)
    const badges = screen.getAllByTestId('project-flagship-badge');
    expect(badges).toHaveLength(1);
    expect(screen.queryByTestId('set-flagship-proj-2')).not.toBeInTheDocument();
  });

  it('rolls back optimistic flagship state if setFeaturedProject fails', async () => {
    setFeaturedProjectMock.mockResolvedValueOnce({ ok: false, error: 'RPC failure' });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminProjectsManager, {
        language: 'en',
        accessToken: 'jwt-token',
        projects: makeSampleProjects(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.click(screen.getByTestId('set-flagship-proj-2'));

    await waitFor(() => {
      expect(onNotify).toHaveBeenCalledWith('error', expect.stringContaining('RPC failure'));
    });

    expect(screen.getAllByTestId('project-flagship-badge')).toHaveLength(1);
    expect(screen.getByTestId('set-flagship-proj-2')).toBeInTheDocument();
  });

  it('validates project drawer fields and uploads image via kanana-media bucket before upsertProject', async () => {
    uploadToKananaBucketMock.mockResolvedValueOnce({
      url: 'https://example.supabase.co/storage/v1/object/public/kanana-media/projects/sample.png',
    });
    upsertProjectMock.mockResolvedValueOnce({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminProjectsManager, {
        language: 'en',
        accessToken: 'jwt-token',
        projects: makeSampleProjects(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /add new project/i }));

    // Empty titles fail validation before calling upsertProject
    fireEvent.click(screen.getByRole('button', { name: /create project/i }));
    expect(upsertProjectMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Unsupported SVG upload fails validateMediaFile without hitting Storage
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    const badSvg = new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' });
    fireEvent.change(fileInput, { target: { files: [badSvg] } });
    expect(uploadToKananaBucketMock).not.toHaveBeenCalled();

    // Valid PNG uploads to kanana-media/projects
    const validPng = new File(['png-bytes'], 'roof.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [validPng] } });

    await waitFor(() => {
      expect(uploadToKananaBucketMock).toHaveBeenCalledWith(
        'jwt-token',
        'kanana-media',
        validPng,
        'projects',
      );
    });

    fireEvent.change(screen.getByLabelText(/arabic title/i), {
      target: { value: 'هنجر السويس الجديد' },
    });
    fireEvent.change(screen.getByLabelText(/english title/i), {
      target: { value: 'Suez New Hangar' },
    });

    // Auto-generated kebab slug
    const slugInput = screen.getByLabelText(/slug/i) as HTMLInputElement;
    expect(slugInput.value).toBe('suez-new-hangar');

    // Invalid javascript: URL is blocked before calling upsertProject
    const urlInput = screen.getByLabelText(/image url or asset key/i) as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: /create project/i }));
    expect(upsertProjectMock).not.toHaveBeenCalled();

    // Restore uploaded URL and submit cleanly
    fireEvent.change(urlInput, {
      target: {
        value:
          'https://example.supabase.co/storage/v1/object/public/kanana-media/projects/sample.png',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /create project/i }));

    await waitFor(() => {
      expect(upsertProjectMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({
          slug: 'suez-new-hangar',
          title_ar: 'هنجر السويس الجديد',
          title_en: 'Suez New Hangar',
          image_url:
            'https://example.supabase.co/storage/v1/object/public/kanana-media/projects/sample.png',
          is_featured: false,
          is_active: true,
        }),
      );
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
    });
  });

  it('reorders non-featured projects via sort_order swap and enforces 2-step delete', async () => {
    upsertProjectMock.mockResolvedValue({ ok: true });
    deleteProjectMock.mockResolvedValueOnce({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminProjectsManager, {
        language: 'en',
        accessToken: 'jwt-token',
        projects: makeSampleProjects(),
        onRefreshAll,
        onNotify,
      }),
    );

    const moveDownButtons = screen.getAllByRole('button', { name: /move down/i });
    // Index 0 is featured (disabled), index 1 is proj-2 (enabled)
    expect(moveDownButtons[0]).toBeDisabled();
    fireEvent.click(moveDownButtons[1]);

    await waitFor(() => {
      expect(upsertProjectMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ id: 'proj-2', sort_order: 3 }),
      );
      expect(upsertProjectMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ id: 'proj-3', sort_order: 2 }),
      );
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
    });

    // After optimistic reorder, proj-3 is now at index 1 and proj-2 is at index 2
    const deleteButtons = screen.getAllByRole('button', { name: /delete project/i });
    fireEvent.click(deleteButtons[1]);
    expect(deleteProjectMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^confirm$/i }));
    await waitFor(() => {
      expect(deleteProjectMock).toHaveBeenCalledWith('jwt-token', 'proj-3');
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
    });
  });

  it('supports category tabs, handleToggleActive rollback & flagship clear, partial reorder rollback, and asset: preview', async () => {
    const onRefreshAll = vi.fn().mockResolvedValue(true);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminProjectsManager, {
        language: 'en',
        accessToken: 'jwt-token',
        projects: makeSampleProjects(),
        onRefreshAll,
        onNotify,
      }),
    );

    // Category filtering shows only matching farms project
    fireEvent.click(screen.getByRole('button', { name: /poultry & livestock farms/i }));
    expect(screen.getByText('Commercial Poultry Farm')).toBeInTheDocument();
    expect(screen.queryByText('Mega Factory Complex')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^all\d+$/i }));
    expect(screen.getByText('Mega Factory Complex')).toBeInTheDocument();

    // Asset key preview in edit drawer renders resolved Vite asset URL
    const editButtons = screen.getAllByRole('button', { name: /^edit$/i });
    fireEvent.click(editButtons[0]);
    const previewImg = screen
      .getByRole('dialog')
      .querySelector('img') as HTMLImageElement | null;
    expect(previewImg).not.toBeNull();
    expect(previewImg?.getAttribute('src')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    // handleToggleActive rolls back optimistic visibility change on failure
    upsertProjectMock.mockResolvedValueOnce({ ok: false, error: 'Toggle denied' });
    const hideBtn = screen.getAllByRole('button', { name: /hide project/i })[0];
    fireEvent.click(hideBtn);

    await waitFor(() => {
      expect(onNotify).toHaveBeenCalledWith('error', expect.stringContaining('Toggle denied'));
    });
    // Still shows flagship badge (rollback preserved proj-1 active & featured)
    expect(screen.getAllByTestId('project-flagship-badge')).toHaveLength(1);

    // handleToggleActive hiding featured project clears flagship on success
    upsertProjectMock.mockResolvedValueOnce({ ok: true });
    fireEvent.click(screen.getAllByRole('button', { name: /hide project/i })[0]);
    await waitFor(() => {
      expect(upsertProjectMock).toHaveBeenCalledWith(
        'jwt-token',
        expect.objectContaining({ id: 'proj-1', is_active: false, is_featured: false }),
      );
      expect(onNotify).toHaveBeenCalledWith(
        'success',
        expect.stringContaining('flagship badge cleared'),
      );
    });
    expect(screen.queryByTestId('project-flagship-badge')).not.toBeInTheDocument();

    // Partial handleMoveOrder failure: first write succeeds, second fails -> triggers silent refresh and error toast, no success toast
    onNotify.mockClear();
    onRefreshAll.mockClear();
    upsertProjectMock
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false, error: 'Second row write failed' });

    const moveDownBtns = screen.getAllByRole('button', { name: /move down/i });
    // proj-1 is no longer featured (sort_order 1), proj-2 (sort_order 2), proj-3 (sort_order 3)
    fireEvent.click(moveDownBtns[1]);
    await waitFor(() => {
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
      expect(onNotify).toHaveBeenCalledWith(
        'error',
        expect.stringContaining('Second row write failed'),
      );
    });
    expect(onNotify).not.toHaveBeenCalledWith('success', expect.anything());
  });
});

describe('AdminLeadsCrm interactive drawer, WhatsApp reply & 2-step delete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('opens slide-over drawer with normalized WhatsApp link, updates lead status/notes, and requires 2-step delete', async () => {
    updateLeadInquiryMock.mockResolvedValueOnce({ ok: true });
    deleteLeadInquiryMock.mockResolvedValueOnce({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      React.createElement(AdminLeadsCrm, {
        language: 'en',
        accessToken: 'jwt-token',
        leads: makeSampleLeads(),
        onRefreshAll,
        onNotify,
      }),
    );

    fireEvent.click(screen.getByTestId('inspect-lead-lead-1'));

    const waLink = screen.getByTestId('lead-whatsapp-reply');
    expect(waLink.getAttribute('href')).toContain('https://wa.me/201222522624?text=');
    expect(waLink.getAttribute('target')).toBe('_blank');

    fireEvent.change(screen.getByLabelText(/lead status/i), { target: { value: 'quoted' } });
    fireEvent.change(screen.getByLabelText(/internal notes/i), {
      target: { value: 'Followed up with formal quotation' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateLeadInquiryMock).toHaveBeenCalledWith('jwt-token', 'lead-1', {
        status: 'quoted',
        admin_notes: 'Followed up with formal quotation',
      });
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
      expect(onNotify).toHaveBeenCalledWith('success', expect.any(String));
    });

    // Re-open lead-1 and verify 2-step delete never calls deleteLeadInquiry on first click
    fireEvent.click(screen.getByTestId('inspect-lead-lead-1'));
    fireEvent.click(screen.getByRole('button', { name: /delete lead/i }));
    expect(deleteLeadInquiryMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteLeadInquiryMock).toHaveBeenCalledWith('jwt-token', 'lead-1');
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
    });
  });

  it('filters leads interactively, resets empty filter state, and exports filtered CSV', () => {
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const createObjectUrlMock = vi.fn(() => 'blob:kanana-leads');
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const onRefreshAll = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    try {
      render(
        React.createElement(AdminLeadsCrm, {
          language: 'en',
          accessToken: 'jwt-token',
          leads: makeSampleLeads(),
          onRefreshAll,
          onNotify,
        }),
      );

      fireEvent.change(screen.getByRole('searchbox', { name: /search leads/i }), {
        target: { value: 'Nile Delta' },
      });
      expect(screen.getByTestId('inspect-lead-lead-1')).toBeInTheDocument();
      expect(screen.queryByTestId('inspect-lead-lead-2')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /export csv \(1\)/i }));
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:kanana-leads');
      expect(onNotify).toHaveBeenCalledWith('success', expect.stringContaining('1'));

      fireEvent.change(screen.getByRole('searchbox', { name: /search leads/i }), {
        target: { value: 'nonexistent-company-xyz' },
      });
      expect(screen.getByText(/no inquiries match your current filters/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
      expect(screen.getByTestId('inspect-lead-lead-2')).toBeInTheDocument();
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });

  it('falls back to phone when whatsapp has < 7 digits, guards tel/mailto links, and skips success toast when refresh returns false', async () => {
    updateLeadInquiryMock.mockResolvedValueOnce({ ok: true });
    const onRefreshAll = vi.fn().mockResolvedValue(false);
    const onNotify = vi.fn();

    const leads: QuoteInquiryRow[] = [
      {
        ...makeSampleLeads()[0],
        id: 'lead-edge',
        phone: '+',
        whatsapp: 'N/A',
        email: 'bad?subject=inject@evil.com',
      },
      {
        ...makeSampleLeads()[1],
        id: 'lead-wa-fallback',
        phone: '01099887766',
        whatsapp: '123',
        email: 'clean@example.com',
      },
    ];

    render(
      React.createElement(AdminLeadsCrm, {
        language: 'ar',
        accessToken: 'jwt-token',
        leads,
        onRefreshAll,
        onNotify,
      }),
    );

    // Invalid phone '+' and 'N/A' whatsapp & ?-injected email must not render tel:, wa.me, or mailto:
    fireEvent.click(screen.getByTestId('inspect-lead-lead-edge'));
    expect(screen.queryByTestId('lead-whatsapp-reply')).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }));

    // Lead with invalid short whatsapp '123' falls back cleanly to valid phone '01099887766'
    fireEvent.click(screen.getByTestId('inspect-lead-lead-wa-fallback'));
    const waLink = screen.getByTestId('lead-whatsapp-reply');
    expect(waLink.getAttribute('href')).toContain('https://wa.me/201099887766?text=');
    expect(document.querySelector('a[href="tel:01099887766"]')).not.toBeNull();
    expect(document.querySelector('a[href="mailto:clean@example.com"]')).not.toBeNull();

    // Save when onRefreshAll returns false -> MUST NOT emit 'success' toast over Admin's error toast
    fireEvent.click(screen.getByRole('button', { name: /حفظ التغييرات/i }));
    await waitFor(() => {
      expect(updateLeadInquiryMock).toHaveBeenCalledTimes(1);
      expect(onRefreshAll).toHaveBeenCalledWith({ silent: true });
    });
    expect(onNotify).not.toHaveBeenCalledWith('success', expect.anything());
  });
});

describe('Admin page integration for Leads CRM & Projects Manager', () => {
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

  it('mounts AdminLeadsCrm and AdminProjectsManager inside Admin and refreshes silently after flagship change', async () => {
    const validSession: AdminSessionData = {
      accessToken: 'admin-jwt-token',
      refreshToken: 'refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    const initialBundle: AdminSiteBundle = {
      quote_inquiries: makeSampleLeads(),
      projects: makeSampleProjects(),
      roof_colors: [],
      roof_specs: [],
      faq_items: [],
      site_media: [],
      site_settings: {},
    };
    const promotedBundle: AdminSiteBundle = {
      ...initialBundle,
      projects: applyExclusiveFlagshipLocally(initialBundle.projects, 'proj-2'),
    };

    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(validSession));
    verifyKananaAdminMembershipMock.mockResolvedValueOnce(true);
    fetchAdminSiteBundleMock
      .mockResolvedValueOnce(initialBundle)
      .mockResolvedValueOnce(promotedBundle);
    setFeaturedProjectMock.mockResolvedValueOnce({ ok: true });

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

    // Leads CRM mounts by default
    expect(await screen.findByTestId('inspect-lead-lead-1')).toBeInTheDocument();

    // Switch to Projects Gallery tab
    fireEvent.click(screen.getByRole('button', { name: /projects gallery/i }));
    const setFlagshipBtn = await screen.findByTestId('set-flagship-proj-2');

    fireEvent.click(setFlagshipBtn);

    await waitFor(() => {
      expect(setFeaturedProjectMock).toHaveBeenCalledWith('admin-jwt-token', 'proj-2');
      expect(fetchAdminSiteBundleMock).toHaveBeenCalledTimes(2);
      expect(fetchPublicSiteBundleMock).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('status').textContent).toContain('Flagship project updated');
    });
  });

  it('preserves refresh error toast instead of overwriting with success when silent refresh fails after mutation', async () => {
    const validSession: AdminSessionData = {
      accessToken: 'admin-jwt-token',
      refreshToken: 'refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    const initialBundle: AdminSiteBundle = {
      quote_inquiries: makeSampleLeads(),
      projects: makeSampleProjects(),
      roof_colors: [],
      roof_specs: [],
      faq_items: [],
      site_media: [],
      site_settings: {},
    };

    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(validSession));
    verifyKananaAdminMembershipMock.mockResolvedValueOnce(true);
    fetchAdminSiteBundleMock
      .mockResolvedValueOnce(initialBundle)
      .mockResolvedValueOnce(null);
    setFeaturedProjectMock.mockResolvedValueOnce({ ok: true });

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

    await screen.findByTestId('inspect-lead-lead-1');
    fireEvent.click(screen.getByRole('button', { name: /projects gallery/i }));
    const setFlagshipBtn = await screen.findByTestId('set-flagship-proj-2');

    fireEvent.click(setFlagshipBtn);

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.some((el) => el.textContent?.includes('Unable to refresh admin data'))).toBe(
        true,
      );
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
