/**
 * Typed Supabase Auth, PostgREST, RPC, Storage client and input/URL sanitizers
 * for Kanana Roof public site hydration and the Admin Dashboard.
 */

const DEFAULT_SUPABASE_URL = 'https://rjbhcdztvjgyziurkvxf.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wnMqgK0v5azqqNPy4IKlwg_Gbd89WOF';

const rawSupabaseUrl: unknown = import.meta.env.VITE_SUPABASE_URL;
const rawPublishableKey: unknown = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const SUPABASE_URL: string = (
  typeof rawSupabaseUrl === 'string' && rawSupabaseUrl.trim() ? rawSupabaseUrl : DEFAULT_SUPABASE_URL
)
  .trim()
  .replace(/\/+$/, '');
export const SUPABASE_PUBLISHABLE_KEY: string = (
  typeof rawPublishableKey === 'string' && rawPublishableKey.trim()
    ? rawPublishableKey
    : DEFAULT_SUPABASE_PUBLISHABLE_KEY
).trim();

export const KANANA_MEDIA_BUCKET = 'kanana-media' as const;
export const KANANA_DOCS_BUCKET = 'kanana-docs' as const;
export const ADMIN_SESSION_STORAGE_KEY = 'kanana_admin_session_v1';
export const MAX_MEDIA_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_UPLOAD_BYTES = 25 * 1024 * 1024;

export type KananaBucket = typeof KANANA_MEDIA_BUCKET | typeof KANANA_DOCS_BUCKET;
export type InquirySource = 'quote_modal' | 'contact_form';
export type InquiryStatusValue = 'new' | 'reviewed' | 'quoted' | 'closed';
export type ProjectCategory = 'hangars' | 'farms' | 'warehouses' | 'canopies' | 'products';
export type AdminSignInErrorCode = 'invalid_credentials' | 'not_in_admin_users' | 'network_error';
export type AdminMembershipCheckStatus = 'member' | 'denied' | 'network_error';

export interface QuoteInquiryRow {
  id: string;
  source: InquirySource;
  name: string;
  company?: string | null;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  governorate?: string | null;
  project_type?: string | null;
  product?: string | null;
  quantity?: string | null;
  dimensions?: string | null;
  thickness?: string | null;
  color?: string | null;
  notes?: string | null;
  admin_notes?: string | null;
  status: InquiryStatusValue;
  created_at: string;
  updated_at: string;
}

export interface ProjectRow {
  id: string;
  slug: string;
  category: ProjectCategory;
  title_ar: string;
  title_en: string;
  tag_ar?: string | null;
  tag_en?: string | null;
  location_ar?: string | null;
  location_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  image_url: string;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface RoofColorRow {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  hex_color: string;
  is_active: boolean;
  sort_order: number;
}

export interface RoofSpecRow {
  id: string;
  title_ar: string;
  title_en: string;
  value_ar: string;
  value_en: string;
  desc_ar: string;
  desc_en: string;
  is_active: boolean;
  sort_order: number;
}

export interface FaqItemRow {
  id: string;
  question_ar: string;
  question_en: string;
  answer_ar: string;
  answer_en: string;
  is_active: boolean;
  sort_order: number;
}

export interface SiteMediaRow {
  slot_key: string;
  label_ar: string;
  label_en: string;
  media_url: string;
  updated_at?: string;
}

export interface ProductOptionItem {
  id: string;
  name_ar: string;
  name_en: string;
  is_active?: boolean;
  sort_order?: number;
}

export interface ThicknessOptionItem {
  id: string;
  label_ar: string;
  label_en: string;
  purlin_ar?: string;
  purlin_en?: string;
  is_active?: boolean;
  sort_order?: number;
}

export type SiteSettingsMap = Record<string, string>;

export interface AdminSessionData {
  accessToken: string;
  refreshToken: string;
  email: string;
  expiresAt: number;
  userId?: string;
}

export interface PublicSiteBundle {
  projects: ProjectRow[];
  roof_colors: RoofColorRow[];
  roof_specs: RoofSpecRow[];
  faq_items: FaqItemRow[];
  site_media: SiteMediaRow[];
  site_settings: SiteSettingsMap;
}

export interface AdminSiteBundle extends PublicSiteBundle {
  quote_inquiries: QuoteInquiryRow[];
}

export type VisitSource =
  | 'qr_or_typed'
  | 'direct'
  | 'facebook'
  | 'instagram'
  | 'google'
  | 'whatsapp'
  | 'x'
  | 'other';
export type VisitDevice = 'phone' | 'tablet' | 'computer';

export interface SiteVisit {
  visitor_id: string;
  path: string;
  source: VisitSource;
  device: VisitDevice;
}

export interface VisitCount {
  key: string;
  visitors: number;
}

export interface VisitStats {
  days: Array<{ day: string; visitors: number; views: number }>;
  sources: VisitCount[];
  devices: VisitCount[];
  pages: VisitCount[];
}

export interface FileValidationResult {
  ok: boolean;
  error?: string;
}

export interface MutationResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
}

const ALLOWED_MEDIA_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_HEX_COLOR = 'C65D47';
const DEFAULT_QUOTE_TIMEOUT_MS = 3500;
const BUNDLED_ASSET_KEY_PATTERN = /^asset:[a-zA-Z0-9_-]+$/;

/**
 * Normalizes Egyptian local, +20, and 0020 phone strings into `201...` digits for wa.me links.
 */
export function normalizeWhatsAppPhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  // Handle common +20 01xx input where the local leading zero was retained after country code.
  if (digits.startsWith('200') && digits.length >= 13) {
    digits = `20${digits.slice(3)}`;
  } else if (digits.startsWith('0')) {
    digits = `20${digits.slice(1)}`;
  }

  return digits;
}

/**
 * Builds an encoded `https://wa.me/...` URL from any raw phone format and optional message.
 */
export function buildWhatsAppHref(rawPhone: string, message?: string): string {
  const digits = normalizeWhatsAppPhone(rawPhone);
  if (!digits) return '';
  const base = `https://wa.me/${digits}`;
  if (message !== undefined && message.length > 0) {
    return `${base}?text=${encodeURIComponent(message)}`;
  }
  return base;
}

/**
 * Normalizes 6-char or 3-char hex strings to uppercase 6-char hex without `#`, falling back safely.
 */
export function normalizeHexColor(raw: string): string {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) {
    return cleaned
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('')
      .toUpperCase();
  }
  return DEFAULT_HEX_COLOR;
}

/**
 * Validates that a URL uses an explicit http: or https: scheme.
 */
export function isValidHttpUrl(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates that a root-relative path starts with a single `/` without backslashes,
 * whitespace, or control characters, and stays on the same origin when resolved.
 */
export function isValidRootRelativePath(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /[\\\s\r\n\0]/.test(trimmed)) {
    return false;
  }
  try {
    return new URL(trimmed, 'https://kananaroof.com').origin === 'https://kananaroof.com';
  } catch {
    return false;
  }
}

/**
 * Validates bundled `asset:` keys, single-slash root-relative paths, or safe HTTP/HTTPS URLs.
 */
export function isValidAssetUrl(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (BUNDLED_ASSET_KEY_PATTERN.test(trimmed)) return true;
  if (isValidRootRelativePath(trimmed)) return true;
  return isValidHttpUrl(trimmed);
}

/**
 * Maps bare username `kananaroof` (case-insensitively) to `kananaroof@gmail.com`.
 */
export function normalizeAdminIdentifier(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  if (!trimmed.includes('@') && trimmed === 'kananaroof') {
    return 'kananaroof@gmail.com';
  }
  return trimmed;
}

/**
 * Validates image upload MIME type (`jpeg`, `png`, `webp`) and <= 5 MB file size.
 */
export function validateMediaFile(file: { size: number; type: string }): FileValidationResult {
  const mime = file.type.trim().toLowerCase();
  if (!ALLOWED_MEDIA_MIME_TYPES.has(mime)) {
    return { ok: false, error: 'Unsupported image format. Allowed: JPEG, PNG, WebP.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'Image file is empty.' };
  }
  if (file.size > MAX_MEDIA_UPLOAD_BYTES) {
    return { ok: false, error: 'Image file exceeds the 5 MB limit.' };
  }
  return { ok: true };
}

/**
 * Validates PDF upload MIME type (`application/pdf`) and <= 25 MB file size.
 */
export function validatePdfFile(file: { size: number; type: string }): FileValidationResult {
  const mime = file.type.trim().toLowerCase();
  if (mime !== 'application/pdf') {
    return { ok: false, error: 'Unsupported document format. Allowed: PDF.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'PDF file is empty.' };
  }
  if (file.size > MAX_PDF_UPLOAD_BYTES) {
    return { ok: false, error: 'PDF file exceeds the 25 MB limit.' };
  }
  return { ok: true };
}

function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

function buildSupabaseHeaders(
  accessToken?: string,
  extraHeaders?: Record<string, string>,
): Record<string, string> {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${accessToken || SUPABASE_PUBLISHABLE_KEY}`,
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
}

async function safeJson(res: Response): Promise<unknown> {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const candidate =
      record.message ?? record.error_description ?? record.msg ?? record.error ?? record.hint;
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return fallback;
}

async function restGet<T>(path: string, accessToken?: string): Promise<T | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: 'GET',
      headers: buildSupabaseHeaders(accessToken),
    });
    if (!res.ok) return null;
    const data = await safeJson(res);
    return data as T | null;
  } catch {
    return null;
  }
}

async function restMutateRow<T>(
  table: string,
  accessToken: string,
  payload: Record<string, unknown>,
  id?: string,
): Promise<MutationResult<T>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!accessToken) {
    return { ok: false, error: 'Admin session token is missing.' };
  }

  const isUpdate = Boolean(id);
  const url = isUpdate
    ? `${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id as string)}`
    : `${SUPABASE_URL}/rest/v1/${table}`;

  try {
    const res = await fetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: buildSupabaseHeaders(accessToken, { Prefer: 'return=representation' }),
      body: JSON.stringify(payload),
    });
    const parsed = await safeJson(res);
    if (!res.ok) {
      return { ok: false, error: extractErrorMessage(parsed, `Request failed (${res.status}).`) };
    }
    const rows = Array.isArray(parsed) ? (parsed as T[]) : [];
    return { ok: true, data: rows[0] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

async function restUpsertByKey<T>(
  table: string,
  accessToken: string,
  conflictKey: string,
  payload: Record<string, unknown>,
): Promise<MutationResult<T>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!accessToken) {
    return { ok: false, error: 'Admin session token is missing.' };
  }

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?on_conflict=${encodeURIComponent(conflictKey)}`,
      {
        method: 'POST',
        headers: buildSupabaseHeaders(accessToken, {
          Prefer: 'resolution=merge-duplicates,return=representation',
        }),
        body: JSON.stringify(payload),
      },
    );
    const parsed = await safeJson(res);
    if (!res.ok) {
      return { ok: false, error: extractErrorMessage(parsed, `Request failed (${res.status}).`) };
    }
    const rows = Array.isArray(parsed) ? (parsed as T[]) : [];
    return { ok: true, data: rows[0] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

async function restDeleteRow(
  table: string,
  accessToken: string,
  id: string,
): Promise<MutationResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!accessToken || !id) {
    return { ok: false, error: 'Missing token or record ID.' };
  }

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: buildSupabaseHeaders(accessToken),
      },
    );
    if (!res.ok) {
      const parsed = await safeJson(res);
      return { ok: false, error: extractErrorMessage(parsed, `Delete failed (${res.status}).`) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

interface AuthTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: {
    id?: string;
    email?: string;
  };
}

function parseSessionPayload(raw: unknown, fallbackEmail: string): AdminSessionData | null {
  if (!raw || typeof raw !== 'object') return null;
  const payload = raw as AuthTokenResponse;
  if (typeof payload.access_token !== 'string' || typeof payload.refresh_token !== 'string') {
    return null;
  }
  const expiresIn =
    typeof payload.expires_in === 'number' && payload.expires_in > 0 ? payload.expires_in : 3600;
  const email =
    payload.user && typeof payload.user.email === 'string' && payload.user.email
      ? payload.user.email
      : fallbackEmail;

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    email,
    expiresAt: Date.now() + expiresIn * 1000,
    userId: payload.user?.id,
  };
}

/**
 * Checks `public.admin_users` membership while distinguishing genuine denial (empty / 401 / 403)
 * from transient 5xx or network errors.
 */
export async function checkKananaAdminMembership(
  accessToken: string,
): Promise<AdminMembershipCheckStatus> {
  if (!accessToken) return 'denied';
  if (!isSupabaseConfigured()) return 'network_error';

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/admin_users?select=id&limit=1`, {
      method: 'GET',
      headers: buildSupabaseHeaders(accessToken),
    });
    if (res.status === 401 || res.status === 403) {
      return 'denied';
    }
    if (!res.ok) {
      return 'network_error';
    }
    const parsed = await safeJson(res);
    if (!Array.isArray(parsed)) {
      return 'network_error';
    }
    return parsed.length > 0 ? 'member' : 'denied';
  } catch {
    return 'network_error';
  }
}

/**
 * Verifies that the authenticated JWT belongs to an entry in `public.admin_users`.
 */
export async function verifyKananaAdminMembership(accessToken: string): Promise<boolean> {
  return (await checkKananaAdminMembership(accessToken)) === 'member';
}

/**
 * Signs in a Kanana admin via email or bare username `kananaroof`, then verifies `admin_users` membership.
 */
export async function signInKananaAdmin(
  identifier: string,
  password: string,
): Promise<{
  session: AdminSessionData | null;
  errorCode?: AdminSignInErrorCode;
}> {
  const email = normalizeAdminIdentifier(identifier);
  if (!email || !password) {
    return { session: null, errorCode: 'invalid_credentials' };
  }
  if (!isSupabaseConfigured()) {
    return { session: null, errorCode: 'network_error' };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: buildSupabaseHeaders(),
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      if (res.status === 400 || res.status === 401 || res.status === 422) {
        return { session: null, errorCode: 'invalid_credentials' };
      }
      return { session: null, errorCode: 'network_error' };
    }

    const parsed = await safeJson(res);
    const session = parseSessionPayload(parsed, email);
    if (!session) {
      return { session: null, errorCode: 'network_error' };
    }

    const membership = await checkKananaAdminMembership(session.accessToken);
    if (membership === 'network_error') {
      return { session: null, errorCode: 'network_error' };
    }
    if (membership === 'denied') {
      return { session: null, errorCode: 'not_in_admin_users' };
    }

    return { session };
  } catch {
    return { session: null, errorCode: 'network_error' };
  }
}

/**
 * Refreshes an expired admin session and re-verifies `admin_users` membership.
 */
export async function refreshKananaSession(refreshToken: string): Promise<AdminSessionData | null> {
  if (!refreshToken || !isSupabaseConfigured()) return null;

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: buildSupabaseHeaders(),
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;

    const parsed = await safeJson(res);
    const session = parseSessionPayload(parsed, '');
    if (!session) return null;

    const isAdmin = await verifyKananaAdminMembership(session.accessToken);
    return isAdmin ? session : null;
  } catch {
    return null;
  }
}

/**
 * Sends a Supabase password recovery email to the normalized admin email.
 */
export async function requestAdminPasswordReset(
  emailOrUsername: string,
  redirectTo: string,
): Promise<{ ok: boolean; error?: string }> {
  const email = normalizeAdminIdentifier(emailOrUsername);
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Please enter a valid admin email or username.' };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const query = isValidHttpUrl(redirectTo)
    ? `?redirect_to=${encodeURIComponent(redirectTo)}`
    : '';

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/recover${query}`, {
      method: 'POST',
      headers: buildSupabaseHeaders(),
      body: JSON.stringify({ email }),
    });
    if (!res.ok) {
      const parsed = await safeJson(res);
      return { ok: false, error: extractErrorMessage(parsed, 'Unable to send reset email.') };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

/**
 * Updates the currently signed-in admin's password via Supabase Auth.
 */
export async function updateAdminPassword(
  accessToken: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!accessToken) {
    return { ok: false, error: 'Admin session token is missing.' };
  }
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'PUT',
      headers: buildSupabaseHeaders(accessToken),
      body: JSON.stringify({ password: newPassword }),
    });
    if (!res.ok) {
      const parsed = await safeJson(res);
      return { ok: false, error: extractErrorMessage(parsed, 'Unable to update password.') };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

function toSettingsMap(rows: Array<{ setting_key: string; setting_value: string }>): SiteSettingsMap {
  const map: SiteSettingsMap = {};
  for (const row of rows) {
    if (typeof row.setting_key === 'string' && typeof row.setting_value === 'string') {
      map[row.setting_key] = row.setting_value;
    }
  }
  return map;
}

/**
 * Loads active public catalog, gallery, specs, FAQ, media, and settings rows in parallel.
 */
export async function fetchPublicSiteBundle(): Promise<PublicSiteBundle | null> {
  if (!isSupabaseConfigured()) return null;

  const [projects, roofColors, roofSpecs, faqItems, siteMedia, siteSettings] = await Promise.all([
    restGet<ProjectRow[]>(
      'projects?select=*&is_active=eq.true&order=is_featured.desc,sort_order.asc,created_at.desc',
    ),
    restGet<RoofColorRow[]>('roof_colors?select=*&is_active=eq.true&order=sort_order.asc'),
    restGet<RoofSpecRow[]>('roof_specs?select=*&is_active=eq.true&order=sort_order.asc'),
    restGet<FaqItemRow[]>('faq_items?select=*&is_active=eq.true&order=sort_order.asc'),
    restGet<SiteMediaRow[]>('site_media?select=*'),
    restGet<Array<{ setting_key: string; setting_value: string }>>('site_settings?select=*'),
  ]);

  if (!projects || !roofColors || !roofSpecs || !faqItems || !siteMedia || !siteSettings) {
    return null;
  }

  return {
    projects,
    roof_colors: roofColors,
    roof_specs: roofSpecs,
    faq_items: faqItems,
    site_media: siteMedia,
    site_settings: toSettingsMap(siteSettings),
  };
}

/**
 * Loads all admin records (including inactive items and quote inquiries) using the admin JWT.
 */
export async function fetchAdminSiteBundle(accessToken: string): Promise<AdminSiteBundle | null> {
  if (!accessToken || !isSupabaseConfigured()) return null;

  const [quoteInquiries, projects, roofColors, roofSpecs, faqItems, siteMedia, siteSettings] =
    await Promise.all([
      restGet<QuoteInquiryRow[]>('quote_inquiries?select=*&order=created_at.desc', accessToken),
      restGet<ProjectRow[]>(
        'projects?select=*&order=is_featured.desc,sort_order.asc,created_at.desc',
        accessToken,
      ),
      restGet<RoofColorRow[]>('roof_colors?select=*&order=sort_order.asc', accessToken),
      restGet<RoofSpecRow[]>('roof_specs?select=*&order=sort_order.asc', accessToken),
      restGet<FaqItemRow[]>('faq_items?select=*&order=sort_order.asc', accessToken),
      restGet<SiteMediaRow[]>('site_media?select=*', accessToken),
      restGet<Array<{ setting_key: string; setting_value: string }>>(
        'site_settings?select=*',
        accessToken,
      ),
    ]);

  if (
    !quoteInquiries ||
    !projects ||
    !roofColors ||
    !roofSpecs ||
    !faqItems ||
    !siteMedia ||
    !siteSettings
  ) {
    return null;
  }

  return {
    quote_inquiries: quoteInquiries,
    projects,
    roof_colors: roofColors,
    roof_specs: roofSpecs,
    faq_items: faqItems,
    site_media: siteMedia,
    site_settings: toSettingsMap(siteSettings),
  };
}

/**
 * Inserts a new customer lead into `quote_inquiries` with `status: 'new'` and `admin_notes: null`,
 * bounded by an `AbortController` timeout so public WhatsApp/Email handoff is never blocked.
 */
export async function submitQuoteInquiry(
  payload: Omit<QuoteInquiryRow, 'id' | 'status' | 'admin_notes' | 'created_at' | 'updated_at'>,
  timeoutMs = DEFAULT_QUOTE_TIMEOUT_MS,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/quote_inquiries`, {
      method: 'POST',
      signal: controller.signal,
      headers: buildSupabaseHeaders(undefined, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        ...payload,
        // RLS requires anon inserts to enter strictly as unreviewed `new` leads without admin notes.
        status: 'new',
        admin_notes: null,
      }),
    });

    if (!res.ok) {
      const parsed = await safeJson(res);
      return { ok: false, error: extractErrorMessage(parsed, `Insert failed (${res.status}).`) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed.' };
  } finally {
    clearTimeout(timer);
  }
}

/** Adds one page view. A failure is ignored: counting must never get in the way of the visitor. */
export function recordSiteVisit(visit: SiteVisit): void {
  if (!isSupabaseConfigured()) return;
  void fetch(`${SUPABASE_URL}/rest/v1/site_visits`, {
    method: 'POST',
    keepalive: true,
    headers: buildSupabaseHeaders(undefined, { Prefer: 'return=minimal' }),
    body: JSON.stringify(visit),
  }).catch(() => undefined);
}

/** Reads the visitor figures. The database answers with them only for an admin. */
export async function fetchVisitStats(accessToken: string, days: number): Promise<VisitStats | null> {
  if (!accessToken || !isSupabaseConfigured()) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/visit_stats`, {
      method: 'POST',
      headers: buildSupabaseHeaders(accessToken),
      body: JSON.stringify({ p_days: days }),
    });
    if (!res.ok) return null;
    const stats = (await safeJson(res)) as VisitStats | null;
    return stats && Array.isArray(stats.days) ? stats : null;
  } catch {
    return null;
  }
}

/**
 * Sanitizes a storage path segment, stripping leading/trailing dots and hyphens so `.` / `..` cannot persist.
 */
export function sanitizeStorageSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '');
  return cleaned || fallback;
}

/**
 * Validates file MIME/size client-side, then uploads to Supabase Storage and returns its public URL.
 */
export async function uploadToKananaBucket(
  accessToken: string,
  bucket: KananaBucket,
  file: File,
  folder: string,
): Promise<{ url?: string; error?: string }> {
  const validation = bucket === KANANA_MEDIA_BUCKET ? validateMediaFile(file) : validatePdfFile(file);
  if (!validation.ok) {
    return { error: validation.error ?? 'Invalid file.' };
  }
  if (!accessToken) {
    return { error: 'Admin session token is missing.' };
  }
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const safeFolder = sanitizeStorageSegment(folder.replace(/^\/+|\/+$/g, ''), 'uploads');
  const dotIndex = file.name.lastIndexOf('.');
  const rawBase = dotIndex > 0 ? file.name.slice(0, dotIndex) : file.name;
  const rawExt = dotIndex > 0 ? file.name.slice(dotIndex + 1) : bucket === KANANA_DOCS_BUCKET ? 'pdf' : 'jpg';
  const safeBase = sanitizeStorageSegment(rawBase, 'file');
  const safeExt = sanitizeStorageSegment(rawExt, bucket === KANANA_DOCS_BUCKET ? 'pdf' : 'jpg');
  const objectPath = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}.${safeExt}`;

  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': file.type,
        'x-upsert': 'true',
      },
      body: file,
    });
    if (!res.ok) {
      const parsed = await safeJson(res);
      return { error: extractErrorMessage(parsed, `Upload failed (${res.status}).`) };
    }

    return {
      url: `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${objectPath}`,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Upload failed.' };
  }
}

export async function updateLeadInquiry(
  accessToken: string,
  id: string,
  patch: Partial<Pick<QuoteInquiryRow, 'status' | 'admin_notes'>>,
): Promise<MutationResult<QuoteInquiryRow>> {
  return restMutateRow<QuoteInquiryRow>('quote_inquiries', accessToken, patch, id);
}

export async function deleteLeadInquiry(accessToken: string, id: string): Promise<MutationResult> {
  return restDeleteRow('quote_inquiries', accessToken, id);
}

export async function upsertProject(
  accessToken: string,
  project: Partial<ProjectRow> &
    Pick<ProjectRow, 'slug' | 'category' | 'title_ar' | 'title_en' | 'image_url'>,
): Promise<MutationResult<ProjectRow>> {
  if (!isValidAssetUrl(project.image_url)) {
    return { ok: false, error: 'Invalid project image URL.' };
  }
  const { id, created_at: _createdAt, updated_at: _updatedAt, ...fields } = project;
  return restMutateRow<ProjectRow>('projects', accessToken, fields, id);
}

export async function deleteProject(accessToken: string, id: string): Promise<MutationResult> {
  return restDeleteRow('projects', accessToken, id);
}

/**
 * Atomically promotes a single project to flagship via `public.set_featured_project`.
 */
export async function setFeaturedProject(
  accessToken: string,
  targetId: string,
): Promise<MutationResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!accessToken || !targetId) {
    return { ok: false, error: 'Missing token or project ID.' };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/set_featured_project`, {
      method: 'POST',
      headers: buildSupabaseHeaders(accessToken),
      body: JSON.stringify({ target_id: targetId }),
    });
    if (!res.ok) {
      const parsed = await safeJson(res);
      return { ok: false, error: extractErrorMessage(parsed, `RPC failed (${res.status}).`) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

export async function upsertRoofColor(
  accessToken: string,
  color: Partial<RoofColorRow> & Pick<RoofColorRow, 'code' | 'name_ar' | 'name_en' | 'hex_color'>,
): Promise<MutationResult<RoofColorRow>> {
  const { id, ...fields } = color;
  return restMutateRow<RoofColorRow>(
    'roof_colors',
    accessToken,
    {
      ...fields,
      hex_color: normalizeHexColor(color.hex_color),
    },
    id,
  );
}

export async function deleteRoofColor(accessToken: string, id: string): Promise<MutationResult> {
  return restDeleteRow('roof_colors', accessToken, id);
}

export async function upsertRoofSpec(
  accessToken: string,
  spec: RoofSpecRow,
): Promise<MutationResult<RoofSpecRow>> {
  return restUpsertByKey<RoofSpecRow>('roof_specs', accessToken, 'id', {
    id: spec.id,
    title_ar: spec.title_ar,
    title_en: spec.title_en,
    value_ar: spec.value_ar,
    value_en: spec.value_en,
    desc_ar: spec.desc_ar,
    desc_en: spec.desc_en,
    is_active: spec.is_active,
    sort_order: spec.sort_order,
  });
}

export async function upsertFaqItem(
  accessToken: string,
  faq: Partial<FaqItemRow> & Pick<FaqItemRow, 'question_ar' | 'question_en' | 'answer_ar' | 'answer_en'>,
): Promise<MutationResult<FaqItemRow>> {
  const { id, ...fields } = faq;
  return restMutateRow<FaqItemRow>('faq_items', accessToken, fields, id);
}

export async function deleteFaqItem(accessToken: string, id: string): Promise<MutationResult> {
  return restDeleteRow('faq_items', accessToken, id);
}

export async function upsertSiteMedia(
  accessToken: string,
  media: Omit<SiteMediaRow, 'updated_at'>,
): Promise<MutationResult<SiteMediaRow>> {
  if (!isValidAssetUrl(media.media_url)) {
    return { ok: false, error: 'Invalid media asset URL.' };
  }
  return restUpsertByKey<SiteMediaRow>('site_media', accessToken, 'slot_key', {
    slot_key: media.slot_key,
    label_ar: media.label_ar,
    label_en: media.label_en,
    media_url: media.media_url,
  });
}

export async function upsertSiteSettings(
  accessToken: string,
  entries: Record<string, string>,
): Promise<MutationResult> {
  const rows = Object.entries(entries).map(([setting_key, setting_value]) => ({
    setting_key,
    setting_value,
  }));
  if (rows.length === 0) {
    return { ok: true };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!accessToken) {
    return { ok: false, error: 'Admin session token is missing.' };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?on_conflict=setting_key`, {
      method: 'POST',
      headers: buildSupabaseHeaders(accessToken, {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(rows),
    });
    if (!res.ok) {
      const parsed = await safeJson(res);
      return { ok: false, error: extractErrorMessage(parsed, `Settings save failed (${res.status}).`) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}
