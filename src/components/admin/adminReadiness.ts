import { isValidHttpUrl, type SiteSettingsMap } from '../../lib/supabase';
import type { SiteLang } from '../../context/SiteDataContext';

export type ReadinessFieldKey =
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'address'
  | 'facebook_url'
  | 'x_url'
  | 'instagram_url';

export interface ReadinessAlertItem {
  key: ReadinessFieldKey;
  labelAr: string;
  labelEn: string;
}

const EXACT_PLACEHOLDER_STRINGS = new Set(['#', 'todo', 'tbd', 'n/a', 'none']);

const TEXT_PLACEHOLDER_PATTERNS: RegExp[] = [
  /\bplaceholder\b/i,
  /\bexample\.com\b/i,
  /\bchange-?me\b/i,
  /\byour-[a-z0-9_-]+/i,
  /\bxxx+\b/i,
  /\[[^\]]*\]/,
];

const EXACT_PLACEHOLDER_PHONES = new Set([
  '01000000000',
  '201000000000',
  '01234567890',
  '201234567890',
  '0123456789',
  '1234567890',
  '00000000000',
  '0000000000',
]);

function isMissingOrPlaceholder(
  value: string | undefined,
  kind: 'text' | 'email' | 'phone' | 'url',
): boolean {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;

  const lower = trimmed.toLowerCase();
  if (EXACT_PLACEHOLDER_STRINGS.has(lower)) {
    return true;
  }
  if (TEXT_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return true;
  }

  if (kind === 'email') {
    return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  }
  if (kind === 'phone') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 8) return true;
    if (EXACT_PLACEHOLDER_PHONES.has(digits)) return true;
    if (/^(\d)\1{7,}$/.test(digits)) return true;
    return false;
  }
  if (kind === 'url') {
    return !isValidHttpUrl(trimmed);
  }
  return false;
}

/**
 * Inspects factory `site_settings` for missing or placeholder contact, address, and social fields.
 */
export function computeSettingsReadinessAlerts(settings: SiteSettingsMap): ReadinessAlertItem[] {
  const alerts: ReadinessAlertItem[] = [];

  if (isMissingOrPlaceholder(settings.phone, 'phone')) {
    alerts.push({ key: 'phone', labelAr: 'رقم الهاتف', labelEn: 'Phone' });
  }
  if (isMissingOrPlaceholder(settings.whatsapp, 'phone')) {
    alerts.push({ key: 'whatsapp', labelAr: 'رقم الواتساب', labelEn: 'WhatsApp' });
  }
  if (isMissingOrPlaceholder(settings.email, 'email')) {
    alerts.push({ key: 'email', labelAr: 'البريد الإلكتروني', labelEn: 'Email' });
  }
  if (
    isMissingOrPlaceholder(settings.address_ar, 'text') ||
    isMissingOrPlaceholder(settings.address_en, 'text')
  ) {
    alerts.push({ key: 'address', labelAr: 'عنوان المصنع', labelEn: 'Factory Address' });
  }
  if (isMissingOrPlaceholder(settings.facebook_url, 'url')) {
    alerts.push({ key: 'facebook_url', labelAr: 'رابط فيسبوك', labelEn: 'Facebook URL' });
  }
  if (isMissingOrPlaceholder(settings.x_url, 'url')) {
    alerts.push({ key: 'x_url', labelAr: 'رابط منصة X', labelEn: 'X URL' });
  }
  if (isMissingOrPlaceholder(settings.instagram_url, 'url')) {
    alerts.push({ key: 'instagram_url', labelAr: 'رابط إنستغرام', labelEn: 'Instagram URL' });
  }

  return alerts;
}

export function formatReadinessLabel(item: ReadinessAlertItem, language: SiteLang): string {
  return language === 'ar' ? item.labelAr : item.labelEn;
}
