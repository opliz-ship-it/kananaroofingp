import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from '../src/context/LanguageContext';
import { SiteDataProvider } from '../src/context/SiteDataContext';
import Admin from '../src/pages/Admin';
import {
  ADMIN_SESSION_STORAGE_KEY,
  type AdminSessionData,
  type AdminSiteBundle,
} from '../src/lib/supabase';

const {
  signInMock,
  refreshSessionMock,
  verifyAdminMock,
  resetPasswordMock,
  fetchAdminBundleMock,
  fetchPublicBundleMock,
} = vi.hoisted(() => ({
  signInMock: vi.fn(),
  refreshSessionMock: vi.fn(),
  verifyAdminMock: vi.fn(),
  resetPasswordMock: vi.fn(),
  fetchAdminBundleMock: vi.fn(),
  fetchPublicBundleMock: vi.fn(),
}));

vi.mock('../src/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/supabase')>();
  return {
    ...actual,
    signInKananaAdmin: signInMock,
    refreshKananaSession: refreshSessionMock,
    verifyKananaAdminMembership: verifyAdminMock,
    requestAdminPasswordReset: resetPasswordMock,
    fetchAdminSiteBundle: fetchAdminBundleMock,
    fetchPublicSiteBundle: fetchPublicBundleMock,
  };
});

function makeMockBundle(overrides: Partial<AdminSiteBundle> = {}): AdminSiteBundle {
  return {
    quote_inquiries: [
      {
        id: 'lead-1',
        source: 'quote_modal',
        name: 'Ahmed Hassan',
        phone: '01222522624',
        status: 'new',
        created_at: '2026-11-30T10:00:00Z',
        updated_at: '2026-11-30T10:00:00Z',
      },
      {
        id: 'lead-2',
        source: 'contact_form',
        name: 'Mona Saeed',
        phone: '01099887766',
        status: 'reviewed',
        created_at: '2026-11-29T10:00:00Z',
        updated_at: '2026-11-29T10:00:00Z',
      },
    ],
    projects: [
      {
        id: 'proj-1',
        slug: 'static-10',
        category: 'hangars',
        title_ar: 'مجمع مصانع',
        title_en: 'Factory Complex',
        image_url: 'asset:project10',
        is_featured: true,
        is_active: true,
        sort_order: 1,
      },
      {
        id: 'proj-2',
        slug: 'static-2',
        category: 'farms',
        title_ar: 'مزرعة دواجن',
        title_en: 'Poultry Farm',
        image_url: 'asset:project2',
        is_featured: false,
        is_active: false,
        sort_order: 2,
      },
    ],
    roof_colors: [
      {
        id: 'col-1',
        code: 'terracotta',
        name_ar: 'طوبي',
        name_en: 'Terracotta',
        hex_color: 'C65D47',
        is_active: true,
        sort_order: 1,
      },
    ],
    roof_specs: [],
    faq_items: [],
    site_media: [],
    site_settings: {
      phone: '+201222522624',
      whatsapp: '',
      email: 'kananaroof@gmail.com',
      address_ar: 'المنطقة الصناعية الخامسة، قطعة 115، مدينة السادات',
      address_en: '5th Industrial Zone, Plot 115, Sadat City',
      facebook_url: 'https://www.facebook.com/profile.php?id=61585448343390',
      x_url: 'https://x.com/KananaRoof',
      instagram_url: 'https://www.instagram.com/kananaroof/',
    },
    ...overrides,
  };
}

function renderAdminAt(initialRoute = '/en/admin') {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <LanguageProvider>
          <SiteDataProvider>
            <Routes>
              <Route path="/:lang/admin" element={<Admin />} />
              <Route path="/:lang" element={<div data-testid="public-site-route">Public Site</div>} />
            </Routes>
          </SiteDataProvider>
        </LanguageProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

function expectZeroDashboardLeak() {
  expect(screen.queryByTestId('admin-sidebar')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-topbar-kpis')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-panel-leads')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-panel-projects')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-panel-specs')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-panel-content')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-panel-settings')).not.toBeInTheDocument();
}

describe('AdminAuthGate & Admin shell security', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.setItem('lang', 'en');
    vi.clearAllMocks();
    fetchPublicBundleMock.mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
  });

  it('renders only AdminAuthGate with zero sidebar, KPIs, or CRM/CMS panels when unauthenticated', async () => {
    const { container } = renderAdminAt('/en/admin');

    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('kananaroof@gmail.com');
    expectZeroDashboardLeak();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });

  it('stays strictly gated during session restoration and clears malformed sessionStorage', async () => {
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, '{invalid-json');
    renderAdminAt('/en/admin');

    await waitFor(() => {
      expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });
    expectZeroDashboardLeak();
  });

  it('clears expired sessionStorage token when refresh fails and stays strictly gated', async () => {
    const expiredSession: AdminSessionData = {
      accessToken: 'expired-access-token',
      refreshToken: 'expired-refresh-token',
      email: 'admin@example.com',
      expiresAt: Date.now() - 10_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(expiredSession));
    refreshSessionMock.mockResolvedValueOnce(null);

    renderAdminAt('/en/admin');

    await waitFor(() => {
      expect(refreshSessionMock).toHaveBeenCalledWith('expired-refresh-token');
      expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    });

    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });

  it('clears sessionStorage and stays gated when membership verification fails', async () => {
    const validTimestampSession: AdminSessionData = {
      accessToken: 'non-admin-token',
      refreshToken: 'refresh-token',
      email: 'visitor@example.com',
      expiresAt: Date.now() + 600_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(validTimestampSession));
    verifyAdminMock.mockResolvedValueOnce(false);

    renderAdminAt('/en/admin');

    await waitFor(() => {
      expect(verifyAdminMock).toHaveBeenCalledWith('non-admin-token');
      expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    });

    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });

  it('opens Forgot Password flow and invokes requestAdminPasswordReset with localized redirect URL', async () => {
    resetPasswordMock.mockResolvedValueOnce({ ok: true });
    renderAdminAt('/en/admin');

    fireEvent.click(screen.getByRole('button', { name: /forgot password/i }));

    const resetInput = screen.getByRole('textbox');
    fireEvent.change(resetInput, { target: { value: 'kananaroof' } });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(resetPasswordMock).toHaveBeenCalledWith(
        'kananaroof',
        `${window.location.origin}/en/admin`,
      );
    });

    expect(screen.getByRole('status')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });

  it('unlocks Command Sidebar, TopBar KPIs, readiness alerts, and supports sign out', async () => {
    const liveSession: AdminSessionData = {
      accessToken: 'live-admin-jwt',
      refreshToken: 'live-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    signInMock.mockResolvedValueOnce({ session: liveSession });
    fetchAdminBundleMock.mockResolvedValue(makeMockBundle());

    renderAdminAt('/en/admin');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'kananaroof' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'strong-pass' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(signInMock).toHaveBeenCalledWith('kananaroof', 'strong-pass');
      expect(screen.queryByTestId('admin-auth-gate')).not.toBeInTheDocument();
      expect(screen.getByTestId('admin-sidebar')).toBeInTheDocument();
      expect(screen.getByTestId('admin-topbar-kpis')).toBeInTheDocument();
    });

    expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toContain('live-admin-jwt');
    expect(screen.getByTestId('admin-panel-leads')).toBeInTheDocument();

    // Readiness alert detects missing whatsapp and clicking jumps to settings panel
    const readinessAlertBtn = await screen.findByTestId('admin-readiness-alert');
    fireEvent.click(readinessAlertBtn);
    expect(screen.getByTestId('admin-panel-settings')).toBeInTheDocument();

    // Sign out clears sessionStorage and removes all admin DOM nodes
    const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
    fireEvent.click(signOutButtons[0]);

    expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });
});
