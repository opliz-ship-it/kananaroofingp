import { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from '../src/context/LanguageContext';
import { SiteDataProvider } from '../src/context/SiteDataContext';
import Admin from '../src/pages/Admin';
import AdminDrawer from '../src/components/admin/AdminDrawer';
import { computeSettingsReadinessAlerts } from '../src/components/admin/adminReadiness';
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
  updatePasswordMock,
  fetchAdminBundleMock,
  fetchPublicBundleMock,
} = vi.hoisted(() => ({
  signInMock: vi.fn(),
  refreshSessionMock: vi.fn(),
  verifyAdminMock: vi.fn(),
  resetPasswordMock: vi.fn(),
  updatePasswordMock: vi.fn(),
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
    updateAdminPassword: updatePasswordMock,
    fetchAdminSiteBundle: fetchAdminBundleMock,
    fetchPublicSiteBundle: fetchPublicBundleMock,
    fetchVisitStats: vi.fn().mockResolvedValue(null),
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
      address_ar: 'المنطقة الصناعية الخامسة، مدينة السادات',
      address_en: '5th Industrial Zone, Sadat City',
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
  expect(screen.queryByTestId('admin-panel-visitors')).not.toBeInTheDocument();
  expect(screen.queryByTestId('admin-visitors')).not.toBeInTheDocument();
}

describe('AdminAuthGate & Admin shell security', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.setItem('lang', 'en');
    window.history.replaceState(null, '', '/');
    vi.clearAllMocks();
    fetchPublicBundleMock.mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');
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

    // The visitor figures live in the admin page only, and a signed-in browser stops counting as a visitor
    fireEvent.click(screen.getByRole('button', { name: /visitors/i }));
    expect(screen.getByTestId('admin-panel-visitors')).toBeInTheDocument();
    expect(window.localStorage.getItem('kanana_team_device')).toBe('1');

    // Sign out clears sessionStorage and removes all admin DOM nodes
    const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
    fireEvent.click(signOutButtons[0]);

    expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });

  it('scopes closed mobile sidebar translation with max-lg so desktop lg:translate-x-0 is never overridden', async () => {
    const validSession: AdminSessionData = {
      accessToken: 'desktop-sidebar-token',
      refreshToken: 'desktop-refresh',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(validSession));
    verifyAdminMock.mockResolvedValueOnce(true);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());

    renderAdminAt('/en/admin');

    const sidebar = await screen.findByTestId('admin-sidebar');
    expect(sidebar.className).toContain('lg:translate-x-0');
    expect(sidebar.className).toContain('max-lg:ltr:-translate-x-full');
    expect(sidebar.className).toContain('max-lg:rtl:translate-x-full');
    expect(sidebar.className).not.toMatch(/(?:^|\s)ltr:-translate-x-full(?:\s|$)/);
    expect(sidebar.className).not.toMatch(/(?:^|\s)rtl:translate-x-full(?:\s|$)/);
  });

  it('restores valid and expired-but-refreshed sessionStorage entries into the Admin shell', async () => {
    const validSession: AdminSessionData = {
      accessToken: 'valid-restored-token',
      refreshToken: 'refresh-1',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 600_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(validSession));
    verifyAdminMock.mockResolvedValueOnce(true);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());

    renderAdminAt('/en/admin');

    await waitFor(() => {
      expect(verifyAdminMock).toHaveBeenCalledWith('valid-restored-token');
      expect(screen.getByTestId('admin-sidebar')).toBeInTheDocument();
    });

    cleanup();
    window.sessionStorage.clear();
    vi.clearAllMocks();
    fetchPublicBundleMock.mockResolvedValue(null);

    const expiredSession: AdminSessionData = {
      accessToken: 'expired-token',
      refreshToken: 'good-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() - 5_000,
    };
    const refreshedSession: AdminSessionData = {
      accessToken: 'refreshed-admin-token',
      refreshToken: 'new-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(expiredSession));
    refreshSessionMock.mockResolvedValueOnce(refreshedSession);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());

    renderAdminAt('/en/admin');

    await waitFor(() => {
      expect(refreshSessionMock).toHaveBeenCalledWith('good-refresh-token');
      expect(screen.getByTestId('admin-sidebar')).toBeInTheDocument();
    });
    expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toContain(
      'refreshed-admin-token',
    );
  });

  it('handles recovery URL hash, strips hash, verifies admin, and updates password via Set New Password modal', async () => {
    window.history.replaceState(
      null,
      '',
      '/en/admin#access_token=recovery-jwt-token&refresh_token=rec-refresh&expires_in=3600&type=recovery',
    );
    verifyAdminMock.mockResolvedValueOnce(true);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());
    updatePasswordMock.mockResolvedValueOnce({ ok: true });

    renderAdminAt('/en/admin');

    const modal = await screen.findByTestId('admin-recovery-modal');
    expect(modal).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(verifyAdminMock).toHaveBeenCalledWith('recovery-jwt-token');
    expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toContain('recovery-jwt-token');

    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: 'NewStrongPass99' } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'NewStrongPass99' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(updatePasswordMock).toHaveBeenCalledWith('recovery-jwt-token', 'NewStrongPass99');
      expect(screen.queryByTestId('admin-recovery-modal')).not.toBeInTheDocument();
    });
  });

  it('localizes Forgot Password errors in Arabic UI instead of rendering raw English API text', async () => {
    window.localStorage.setItem('lang', 'ar');
    resetPasswordMock.mockResolvedValueOnce({ ok: false, error: 'Unable to send reset email.' });

    renderAdminAt('/ar/admin');

    fireEvent.click(screen.getByRole('button', { name: /نسيت كلمة المرور/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'kananaroof' } });
    fireEvent.click(screen.getByRole('button', { name: /إرسال رابط الاستعادة/i }));

    const alertEl = await screen.findByRole('alert');
    expect(alertEl.textContent).not.toContain('Unable to send reset email.');
    expect(alertEl.textContent).toContain('تعذر إرسال رابط استعادة كلمة المرور');
    expectZeroDashboardLeak();
  });

  it('ignores in-flight refresh results after Sign Out and clears expired session on refresh failure', async () => {
    const liveSession: AdminSessionData = {
      accessToken: 'race-admin-token',
      refreshToken: 'race-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(liveSession));
    verifyAdminMock.mockResolvedValueOnce(true);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());

    renderAdminAt('/en/admin');

    const refreshBtn = await screen.findByRole('button', { name: /^refresh$/i });
    await waitFor(() => {
      expect(refreshBtn).toBeEnabled();
    });

    let resolveLateBundle!: (value: AdminSiteBundle | null) => void;
    fetchAdminBundleMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLateBundle = resolve;
        }),
    );

    fireEvent.click(refreshBtn);
    const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
    fireEvent.click(signOutButtons[0]);

    await act(async () => {
      resolveLateBundle(makeMockBundle());
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();

    // Active session expires while tab is open; clicking Refresh attempts refresh and gates if it fails
    cleanup();
    window.sessionStorage.clear();
    vi.clearAllMocks();
    fetchPublicBundleMock.mockResolvedValue(null);

    const soonExpiringSession: AdminSessionData = {
      accessToken: 'soon-expiring-token',
      refreshToken: 'expiring-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 120_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(soonExpiringSession));
    verifyAdminMock.mockResolvedValueOnce(true);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());

    renderAdminAt('/en/admin');
    const secondRefreshBtn = await screen.findByRole('button', { name: /^refresh$/i });
    await waitFor(() => {
      expect(secondRefreshBtn).toBeEnabled();
    });

    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(soonExpiringSession.expiresAt - 10_000);
    refreshSessionMock.mockResolvedValueOnce(null);

    try {
      fireEvent.click(secondRefreshBtn);

      await waitFor(() => {
        expect(refreshSessionMock).toHaveBeenCalledWith('expiring-refresh-token');
        expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
      });
      expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
      expectZeroDashboardLeak();
    } finally {
      dateNowSpy.mockRestore();
    }
  });

  it('AdminDrawer supports Escape/backdrop close and restores focus to trigger element', async () => {
    function DrawerHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Drawer
          </button>
          <AdminDrawer isOpen={open} onClose={() => setOpen(false)} title="Inspect Lead">
            <p>Drawer Body</p>
          </AdminDrawer>
        </div>
      );
    }

    render(<DrawerHarness />);

    const trigger = screen.getByRole('button', { name: /open drawer/i });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(document.activeElement).toBe(dialog);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('admin-drawer-backdrop'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('adminReadiness accepts legitimate numbers like 01000000123 while flagging actual placeholders', () => {
    const cleanAlerts = computeSettingsReadinessAlerts({
      phone: '01000000123',
      whatsapp: '+201221234567',
      email: 'sales@kananaroof.com',
      address_ar: 'المنطقة الصناعية الخامسة، مدينة السادات',
      address_en: '5th Industrial Zone, Sadat City',
      facebook_url: 'https://www.facebook.com/kananaroof',
      x_url: 'https://x.com/KananaRoof',
      instagram_url: 'https://www.instagram.com/kananaroof/',
    });
    expect(cleanAlerts).toEqual([]);

    const flaggedAlerts = computeSettingsReadinessAlerts({
      phone: '01000000000',
      whatsapp: '01234567890',
      email: 'info@example.com',
      address_ar: '[placeholder]',
      address_en: 'TBD',
      facebook_url: 'https://example.com/fb',
      x_url: 'https://x.com/KananaRoof',
      instagram_url: '',
    });
    expect(flaggedAlerts.map((item) => item.key)).toEqual([
      'phone',
      'whatsapp',
      'email',
      'address',
      'facebook_url',
      'instagram_url',
    ]);
  });

  it('clears isLoadingBundle in handleRefreshAll finally when fetchAdminSiteBundle fails after token refresh, keeping Retry enabled', async () => {
    const soonExpiringSession: AdminSessionData = {
      accessToken: 'initial-expiring-token',
      refreshToken: 'valid-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 120_000,
    };
    const refreshedSession: AdminSessionData = {
      accessToken: 'rotated-fresh-token',
      refreshToken: 'rotated-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 3_600_000,
    };

    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(soonExpiringSession));
    verifyAdminMock.mockResolvedValueOnce(true);
    fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());

    renderAdminAt('/en/admin');

    const refreshBtn = await screen.findByRole('button', { name: /^refresh$/i });
    await waitFor(() => {
      expect(refreshBtn).toBeEnabled();
    });

    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(soonExpiringSession.expiresAt - 10_000);
    refreshSessionMock.mockResolvedValueOnce(refreshedSession);
    fetchAdminBundleMock.mockResolvedValueOnce(null);

    try {
      fireEvent.click(refreshBtn);

      const retryBtn = await screen.findByRole('button', { name: /^retry$/i });
      await waitFor(() => {
        expect(retryBtn).toBeEnabled();
        expect(refreshBtn).toBeEnabled();
      });

      // Clicking Retry again fetches with the rotated token and recovers cleanly
      fetchAdminBundleMock.mockResolvedValueOnce(makeMockBundle());
      fireEvent.click(retryBtn);

      await waitFor(() => {
        expect(fetchAdminBundleMock).toHaveBeenLastCalledWith('rotated-fresh-token');
        expect(screen.queryByRole('button', { name: /^retry$/i })).not.toBeInTheDocument();
      });
    } finally {
      dateNowSpy.mockRestore();
    }
  });

  it('clears isRestoringSession cleanly back to AdminAuthGate when verifyKananaAdminMembership rejects', async () => {
    const storedSession: AdminSessionData = {
      accessToken: 'rejecting-verify-token',
      refreshToken: 'rejecting-refresh-token',
      email: 'kananaroof@gmail.com',
      expiresAt: Date.now() + 600_000,
    };
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(storedSession));
    verifyAdminMock.mockRejectedValueOnce(new Error('Network failure'));

    renderAdminAt('/en/admin');

    await waitFor(() => {
      expect(verifyAdminMock).toHaveBeenCalledWith('rejecting-verify-token');
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    expect(window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('admin-auth-gate')).toBeInTheDocument();
    expectZeroDashboardLeak();
  });
});
