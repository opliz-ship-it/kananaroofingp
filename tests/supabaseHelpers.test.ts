import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  KANANA_DOCS_BUCKET,
  KANANA_MEDIA_BUCKET,
  ADMIN_SESSION_STORAGE_KEY,
  MAX_MEDIA_UPLOAD_BYTES,
  MAX_PDF_UPLOAD_BYTES,
  normalizeWhatsAppPhone,
  buildWhatsAppHref,
  normalizeHexColor,
  isValidHttpUrl,
  isValidAssetUrl,
  normalizeAdminIdentifier,
  validateMediaFile,
  validatePdfFile,
  uploadToKananaBucket,
  submitQuoteInquiry,
  setFeaturedProject,
  signInKananaAdmin,
} from '../src/lib/supabase';

describe('supabase constants', () => {
  it('exposes expected bucket names, storage key, and size limits', () => {
    expect(KANANA_MEDIA_BUCKET).toBe('kanana-media');
    expect(KANANA_DOCS_BUCKET).toBe('kanana-docs');
    expect(ADMIN_SESSION_STORAGE_KEY).toBe('kanana_admin_session_v1');
    expect(MAX_MEDIA_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
    expect(MAX_PDF_UPLOAD_BYTES).toBe(25 * 1024 * 1024);
  });
});

describe('normalizeWhatsAppPhone & buildWhatsAppHref', () => {
  it('normalizes Egyptian local, +20, and 0020 phone formats to 201...', () => {
    expect(normalizeWhatsAppPhone('01222522624')).toBe('201222522624');
    expect(normalizeWhatsAppPhone('+20 122 252 2624')).toBe('201222522624');
    expect(normalizeWhatsAppPhone('00201222522624')).toBe('201222522624');
    expect(normalizeWhatsAppPhone('+20 0122 252 2624')).toBe('201222522624');
    expect(normalizeWhatsAppPhone('   ')).toBe('');
  });

  it('builds encoded wa.me URLs cleanly', () => {
    expect(buildWhatsAppHref('01222522624', 'hi')).toBe('https://wa.me/201222522624?text=hi');
    expect(buildWhatsAppHref('01222522624')).toBe('https://wa.me/201222522624');
    expect(buildWhatsAppHref('+20 122 252 2624', 'hello world')).toBe(
      'https://wa.me/201222522624?text=hello%20world',
    );
    expect(buildWhatsAppHref('')).toBe('');
  });
});

describe('URL & hex sanitizers', () => {
  it('validates HTTP/HTTPS URLs and rejects unsafe protocols', () => {
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('data:text/html,<script>')).toBe(false);
    expect(isValidHttpUrl('/relative/path.png')).toBe(false);
    expect(isValidHttpUrl(null)).toBe(false);
    expect(isValidHttpUrl('')).toBe(false);
    expect(isValidHttpUrl('https://kananaroof.com/logo.png')).toBe(true);
    expect(isValidHttpUrl('http://localhost:5173/test')).toBe(true);
  });

  it('validates asset keys, root-relative paths, and safe HTTP URLs while rejecting unsafe schemes', () => {
    expect(isValidAssetUrl('asset:project10')).toBe(true);
    expect(isValidAssetUrl('/kanana-roofing-catalog.pdf')).toBe(true);
    expect(isValidAssetUrl('https://kananaroof.com/logo.png')).toBe(true);
    expect(isValidAssetUrl('data:text/html,<script>')).toBe(false);
    expect(isValidAssetUrl('javascript:alert(1)')).toBe(false);
    expect(isValidAssetUrl('//evil.example.com/payload.js')).toBe(false);
    expect(isValidAssetUrl('/\\evil.com/catalog.pdf')).toBe(false);
    expect(isValidAssetUrl('/path with space/catalog.pdf')).toBe(false);
    expect(isValidAssetUrl(undefined)).toBe(false);
  });

  it('normalizes 6-char and 3-char hex colors and falls back safely to C65D47', () => {
    expect(normalizeHexColor('#c65d47')).toBe('C65D47');
    expect(normalizeHexColor('0f3b5f')).toBe('0F3B5F');
    expect(normalizeHexColor('#abc')).toBe('AABBCC');
    expect(normalizeHexColor('invalid')).toBe('C65D47');
    expect(normalizeHexColor('')).toBe('C65D47');
  });
});

describe('normalizeAdminIdentifier', () => {
  it('maps bare kananaroof case-insensitively and preserves explicit emails', () => {
    expect(normalizeAdminIdentifier('Kananaroof')).toBe('kananaroof@gmail.com');
    expect(normalizeAdminIdentifier('  KANANAROOF  ')).toBe('kananaroof@gmail.com');
    expect(normalizeAdminIdentifier('other@example.com')).toBe('other@example.com');
    expect(normalizeAdminIdentifier('Admin@KananaRoof.com')).toBe('admin@kananaroof.com');
  });
});

describe('file upload validators', () => {
  it('validates media MIME types and 5MB cap', () => {
    expect(validateMediaFile({ size: 6 * 1024 * 1024, type: 'image/png' }).ok).toBe(false);
    expect(validateMediaFile({ size: 1024, type: 'image/svg+xml' }).ok).toBe(false);
    expect(validateMediaFile({ size: 0, type: 'image/png' }).ok).toBe(false);
    expect(validateMediaFile({ size: 1024, type: 'image/webp' }).ok).toBe(true);
    expect(validateMediaFile({ size: MAX_MEDIA_UPLOAD_BYTES, type: 'image/jpeg' }).ok).toBe(true);
  });

  it('validates PDF MIME type and 25MB cap', () => {
    expect(validatePdfFile({ size: 26 * 1024 * 1024, type: 'application/pdf' }).ok).toBe(false);
    expect(validatePdfFile({ size: 2 * 1024 * 1024, type: 'application/pdf' }).ok).toBe(true);
    expect(validatePdfFile({ size: 1024, type: 'text/plain' }).ok).toBe(false);
    expect(validatePdfFile({ size: 0, type: 'application/pdf' }).ok).toBe(false);
  });
});

describe('network helpers guards & request shapes', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://kanana-test.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test_key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uploadToKananaBucket rejects oversized or invalid-MIME files before calling fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const mod = await import('../src/lib/supabase');
    const oversizedPng = new File([new Uint8Array(10)], 'big.png', { type: 'image/png' });
    Object.defineProperty(oversizedPng, 'size', { value: 6 * 1024 * 1024 });

    const badSizeRes = await mod.uploadToKananaBucket('token-123', 'kanana-media', oversizedPng, 'projects');
    expect(badSizeRes.url).toBeUndefined();
    expect(badSizeRes.error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    const svgFile = new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' });
    const badMimeRes = await mod.uploadToKananaBucket('token-123', 'kanana-media', svgFile, 'projects');
    expect(badMimeRes.url).toBeUndefined();
    expect(badMimeRes.error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    const bigPdf = new File([new Uint8Array(10)], 'catalog.pdf', { type: 'application/pdf' });
    Object.defineProperty(bigPdf, 'size', { value: 26 * 1024 * 1024 });
    const badPdfRes = await mod.uploadToKananaBucket('token-123', 'kanana-docs', bigPdf, 'catalog');
    expect(badPdfRes.url).toBeUndefined();
    expect(badPdfRes.error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uploadToKananaBucket uploads valid media and returns public bucket URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ Key: 'kanana-media/projects/ok.webp' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const mod = await import('../src/lib/supabase');
    const validImg = new File(['abc'], 'Roof Photo.webp', { type: 'image/webp' });
    const res = await mod.uploadToKananaBucket('jwt-token', 'kanana-media', validImg, 'projects');

    expect(res.error).toBeUndefined();
    expect(res.url).toMatch(/^https:\/\/kanana-test\.supabase\.co\/storage\/v1\/object\/public\/kanana-media\/projects\/.*\.webp$/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [reqUrl, reqInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(reqUrl).toContain('/storage/v1/object/kanana-media/projects/');
    expect(reqInit.method).toBe('POST');
  });

  it('submitQuoteInquiry always sends status: "new", admin_notes: null, Prefer: return=minimal, and aborts on timeout', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const mod = await import('../src/lib/supabase');
    const res = await mod.submitQuoteInquiry({
      source: 'quote_modal',
      name: 'Ahmed',
      phone: '01222522624',
      quantity: '500 sqm',
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://kanana-test.supabase.co/rest/v1/quote_inquiries');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['Prefer']).toBe('return=minimal');
    const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(parsedBody.status).toBe('new');
    expect(parsedBody.admin_notes).toBeNull();
    expect(parsedBody.name).toBe('Ahmed');

    // Timeout abort check
    const abortFetch = vi.fn((_input: string, req?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        req?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      });
    });
    vi.stubGlobal('fetch', abortFetch);
    const timeoutRes = await mod.submitQuoteInquiry(
      { source: 'contact_form', name: 'Mona', phone: '01000000000', notes: 'Need quote' },
      20,
    );
    expect(timeoutRes.ok).toBe(false);
    expect(timeoutRes.error).toBeTruthy();
  });

  it('setFeaturedProject posts target_id to /rest/v1/rpc/set_featured_project', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const mod = await import('../src/lib/supabase');
    const res = await mod.setFeaturedProject('jwt-token', 'proj-uuid-1');

    expect(res.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://kanana-test.supabase.co/rest/v1/rpc/set_featured_project');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ target_id: 'proj-uuid-1' });
  });

  it('upsertSiteMedia rejects unsafe backslash or protocol-relative asset URLs before calling fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const mod = await import('../src/lib/supabase');
    const backslashRes = await mod.upsertSiteMedia('jwt-token', {
      slot_key: 'hero_bg',
      label_ar: 'Hero',
      label_en: 'Hero',
      media_url: '/\\evil.com/x.png',
    });
    expect(backslashRes.ok).toBe(false);

    const protocolRelRes = await mod.upsertSiteMedia('jwt-token', {
      slot_key: 'hero_bg',
      label_ar: 'Hero',
      label_en: 'Hero',
      media_url: '//evil.com/x.png',
    });
    expect(protocolRelRes.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signInKananaAdmin normalizes username and enforces admin_users membership', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'access-1',
            refresh_token: 'refresh-1',
            expires_in: 3600,
            user: { id: 'user-1', email: 'kananaroof@gmail.com' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'user-1' }]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const mod = await import('../src/lib/supabase');
    const res = await mod.signInKananaAdmin('Kananaroof', 'secret-pass');

    expect(res.errorCode).toBeUndefined();
    expect(res.session?.email).toBe('kananaroof@gmail.com');
    expect(res.session?.accessToken).toBe('access-1');
    const [, authInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(authInit.body))).toEqual({
      email: 'kananaroof@gmail.com',
      password: 'secret-pass',
    });

    // Non-admin user check
    const nonAdminFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'access-2',
            refresh_token: 'refresh-2',
            expires_in: 3600,
            user: { id: 'user-2', email: 'other@example.com' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal('fetch', nonAdminFetch);

    const blockedRes = await mod.signInKananaAdmin('other@example.com', 'secret-pass');
    expect(blockedRes.session).toBeNull();
    expect(blockedRes.errorCode).toBe('not_in_admin_users');
  });

  it('exports typed reference helpers without crashing when env is unset', async () => {
    expect(typeof uploadToKananaBucket).toBe('function');
    expect(typeof submitQuoteInquiry).toBe('function');
    expect(typeof setFeaturedProject).toBe('function');
    expect(typeof signInKananaAdmin).toBe('function');
  });

  it('sanitizeStorageSegment strips leading/trailing dots and prevents . or .. segments', async () => {
    const mod = await import('../src/lib/supabase');
    expect(mod.sanitizeStorageSegment('.', 'file')).toBe('file');
    expect(mod.sanitizeStorageSegment('..', 'file')).toBe('file');
    expect(mod.sanitizeStorageSegment('...my-photo..', 'file')).toBe('my-photo');
    expect(mod.sanitizeStorageSegment('..hidden..', 'uploads')).toBe('hidden');
  });

  it('signInKananaAdmin returns network_error when admin_users membership returns 5xx or throws', async () => {
    const serverErrorFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'access-500',
            refresh_token: 'refresh-500',
            expires_in: 3600,
            user: { id: 'user-1', email: 'kananaroof@gmail.com' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Internal Error' }), { status: 500 }));
    vi.stubGlobal('fetch', serverErrorFetch);

    const mod = await import('../src/lib/supabase');
    const res500 = await mod.signInKananaAdmin('kananaroof', 'secret-pass');
    expect(res500.session).toBeNull();
    expect(res500.errorCode).toBe('network_error');

    const networkThrowFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'access-net',
            refresh_token: 'refresh-net',
            expires_in: 3600,
            user: { id: 'user-1', email: 'kananaroof@gmail.com' },
          }),
          { status: 200 },
        ),
      )
      .mockRejectedValueOnce(new Error('ECONNRESET'));
    vi.stubGlobal('fetch', networkThrowFetch);

    const resThrow = await mod.signInKananaAdmin('kananaroof', 'secret-pass');
    expect(resThrow.session).toBeNull();
    expect(resThrow.errorCode).toBe('network_error');
  });

  it('fetchPublicSiteBundle and fetchAdminSiteBundle assemble bundles and return null on failure', async () => {
    const mod = await import('../src/lib/supabase');

    const publicOkFetch = vi.fn((url: string) => {
      if (url.includes('/projects?')) return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      if (url.includes('/roof_colors?')) return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      if (url.includes('/roof_specs?')) return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      if (url.includes('/faq_items?')) return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      if (url.includes('/site_media?')) return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      return Promise.resolve(
        new Response(JSON.stringify([{ setting_key: 'phone', setting_value: '+201222522624' }]), {
          status: 200,
        }),
      );
    });
    vi.stubGlobal('fetch', publicOkFetch);

    const pubBundle = await mod.fetchPublicSiteBundle();
    expect(pubBundle).not.toBeNull();
    expect(pubBundle?.site_settings.phone).toBe('+201222522624');

    const partialFailFetch = vi.fn((url: string) => {
      if (url.includes('/site_settings?')) return Promise.resolve(new Response(null, { status: 500 }));
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
    });
    vi.stubGlobal('fetch', partialFailFetch);
    expect(await mod.fetchPublicSiteBundle()).toBeNull();

    expect(await mod.fetchAdminSiteBundle('')).toBeNull();
    const adminOkFetch = vi.fn((url: string) => {
      if (url.includes('/site_settings?')) {
        return Promise.resolve(
          new Response(JSON.stringify([{ setting_key: 'email', setting_value: 'kananaroof@gmail.com' }]), {
            status: 200,
          }),
        );
      }
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
    });
    vi.stubGlobal('fetch', adminOkFetch);
    const adminBundle = await mod.fetchAdminSiteBundle('jwt-token');
    expect(adminBundle).not.toBeNull();
    expect(adminBundle?.quote_inquiries).toEqual([]);
    expect(adminBundle?.site_settings.email).toBe('kananaroof@gmail.com');
  });

  it('covers refreshKananaSession, requestAdminPasswordReset, updateAdminPassword, and upsertProject URL guard', async () => {
    const mod = await import('../src/lib/supabase');

    // upsertProject rejects unsafe URLs before hitting fetch
    const noFetch = vi.fn();
    vi.stubGlobal('fetch', noFetch);
    const badProj = await mod.upsertProject('jwt-token', {
      slug: 'bad-url',
      category: 'hangars',
      title_ar: 'مشروع',
      title_en: 'Bad Project',
      image_url: 'javascript:alert(1)',
    });
    expect(badProj.ok).toBe(false);
    expect(noFetch).not.toHaveBeenCalled();

    // refreshKananaSession succeeds when token refreshes and admin_users confirms membership
    const refreshOkFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'new-access',
            refresh_token: 'new-refresh',
            expires_in: 3600,
            user: { id: 'admin-1', email: 'kananaroof@gmail.com' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'admin-1' }]), { status: 200 }));
    vi.stubGlobal('fetch', refreshOkFetch);
    const refreshed = await mod.refreshKananaSession('old-refresh');
    expect(refreshed?.accessToken).toBe('new-access');

    // refreshKananaSession returns null if admin_users is empty
    const refreshDeniedFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'non-admin-access',
            refresh_token: 'new-refresh',
            expires_in: 3600,
            user: { id: 'u2', email: 'user@example.com' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal('fetch', refreshDeniedFetch);
    expect(await mod.refreshKananaSession('old-refresh')).toBeNull();

    // requestAdminPasswordReset validates email and calls /auth/v1/recover
    const badReset = await mod.requestAdminPasswordReset('   ', 'https://kananaroof.com/ar/admin');
    expect(badReset.ok).toBe(false);

    const resetFetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal('fetch', resetFetch);
    const okReset = await mod.requestAdminPasswordReset('kananaroof', 'https://kananaroof.com/ar/admin');
    expect(okReset.ok).toBe(true);
    expect((resetFetch.mock.calls[0] as [string])[0]).toContain('/auth/v1/recover?redirect_to=');

    // updateAdminPassword validates length and calls PUT /auth/v1/user
    const shortPass = await mod.updateAdminPassword('jwt-token', '12345');
    expect(shortPass.ok).toBe(false);

    const updatePassFetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal('fetch', updatePassFetch);
    const okPass = await mod.updateAdminPassword('jwt-token', 'StrongPass123!');
    expect(okPass.ok).toBe(true);
    expect((updatePassFetch.mock.calls[0] as [string, RequestInit])[1].method).toBe('PUT');
  });
});
