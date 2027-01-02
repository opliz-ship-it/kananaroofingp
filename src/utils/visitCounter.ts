import type { SiteVisit, VisitDevice, VisitSource } from '../lib/supabase';

const VISITOR_KEY = 'kanana_visitor_day';
const TEAM_KEY = 'kanana_team_device';
const COUNTED_HOSTS = new Set(['kananaroof.com', 'www.kananaroof.com']);
const KNOWN_PATHS = /^\/(ar|en)(\/(about|services|projects|contact))?$/;
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp\//i;

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

interface DayVisitor {
  day: string;
  id: string;
  source: VisitSource;
}

export interface VisitCounterOptions {
  host: string;
  /** The address and referrer of the first page, read before the app redirects "/" to "/ar". */
  landingPath: string;
  landingSearch: string;
  referrer: string;
  userAgent: string;
  automated: boolean;
  storage: KeyValueStorage;
  now: () => Date;
  send: (visit: SiteVisit) => void;
}

/** The browser of someone who signed in to the admin page no longer counts as a visitor. */
export function markTeamDevice(storage: KeyValueStorage): void {
  try {
    storage.setItem(TEAM_KEY, '1');
  } catch {
    // Storage is blocked; this browser simply keeps counting.
  }
}

export function classifySource(referrer: string, landingPath: string, search: string): VisitSource {
  let host = '';
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    // No referrer, or not an address.
  }
  const from = (domain: string) => host === domain || host.endsWith(`.${domain}`);

  if (from('instagram.com')) return 'instagram';
  if (from('facebook.com') || from('fb.com') || from('messenger.com')) return 'facebook';
  if (from('whatsapp.com') || from('wa.me')) return 'whatsapp';
  if (from('t.co') || from('x.com') || from('twitter.com')) return 'x';
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';

  const params = new URLSearchParams(search);
  if (params.has('fbclid')) return 'facebook';
  if (params.has('gclid')) return 'google';
  if (host && !from('kananaroof.com')) return 'other';
  return landingPath === '/' ? 'qr_or_typed' : 'direct';
}

export function deviceOf(userAgent: string): VisitDevice {
  if (/ipad|tablet/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) return 'tablet';
  return /mobile|iphone|ipod|android/i.test(userAgent) ? 'phone' : 'computer';
}

/** Only the addresses of the site itself are kept. Anything else a person typed becomes "/404". */
export function normalizePath(pathname: string): string {
  const path = pathname.replace(/\/+$/, '');
  return KNOWN_PATHS.test(path) ? path : '/404';
}

function cairoDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(date);
}

function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Returns a function to call with every page that opens. It sends one row per page view. */
export function createVisitCounter(options: VisitCounterOptions): (pathname: string) => void {
  let visitor: DayVisitor | null = null;
  let lastPathname: string | null = null;

  const isCounted = () => {
    if (!COUNTED_HOSTS.has(options.host) || options.automated || ROBOT.test(options.userAgent)) return false;
    try {
      return options.storage.getItem(TEAM_KEY) !== '1';
    } catch {
      return true;
    }
  };

  const visitorOfToday = (): DayVisitor => {
    const day = cairoDay(options.now());
    if (visitor?.day === day) return visitor;
    try {
      const saved = JSON.parse(options.storage.getItem(VISITOR_KEY) ?? 'null') as DayVisitor | null;
      if (saved?.day === day && saved.id && saved.source) return (visitor = saved);
    } catch {
      // Storage is blocked or holds something else.
    }
    visitor = {
      day,
      id: randomId(),
      source: classifySource(options.referrer, options.landingPath, options.landingSearch),
    };
    try {
      options.storage.setItem(VISITOR_KEY, JSON.stringify(visitor));
    } catch {
      // The number then lasts until the tab closes.
    }
    return visitor;
  };

  return (pathname) => {
    if (pathname === lastPathname || !isCounted()) return;
    const path = lastPathname === null && options.landingPath === '/' ? '/' : normalizePath(pathname);
    lastPathname = pathname;
    const { id, source } = visitorOfToday();
    options.send({ visitor_id: id, path, source, device: deviceOf(options.userAgent) });
  };
}
