import { beforeEach, describe, expect, it, vi } from 'vitest';
import { classifySource, createVisitCounter, deviceOf, markTeamDevice, normalizePath } from '../src/utils/visitCounter';

const PHONE = 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const NOON = new Date('2027-01-09T10:00:00Z');

function makeCounter(over: Partial<Parameters<typeof createVisitCounter>[0]> = {}) {
  const send = vi.fn();
  const count = createVisitCounter({
    host: 'kananaroof.com',
    landingPath: '/',
    landingSearch: '',
    referrer: '',
    userAgent: PHONE,
    automated: false,
    storage: window.localStorage,
    now: () => NOON,
    send,
    ...over,
  });
  return { send, count };
}

describe('visit counter', () => {
  beforeEach(() => window.localStorage.clear());

  it('counts a phone that opened the bare address, as the QR does', () => {
    const { send, count } = makeCounter();
    count('/ar');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({ path: '/', source: 'qr_or_typed', device: 'phone' });
    expect(send.mock.calls[0][0].visitor_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('keeps one visitor and one source for the whole day, whatever page comes next', () => {
    const { send, count } = makeCounter();
    count('/ar');
    count('/ar/projects');
    const later = makeCounter({ landingPath: '/ar', referrer: 'https://www.google.com/' });
    later.count('/ar');
    const rows = [...send.mock.calls, ...later.send.mock.calls].map((c) => c[0]);
    expect(rows.map((r) => r.path)).toEqual(['/', '/ar/projects', '/ar']);
    expect(new Set(rows.map((r) => r.visitor_id)).size).toBe(1);
    expect(new Set(rows.map((r) => r.source))).toEqual(new Set(['qr_or_typed']));
  });

  it('makes a new random number on the next day in Cairo', () => {
    const a = makeCounter();
    a.count('/ar');
    const b = makeCounter({ now: () => new Date('2027-01-09T22:30:00Z') });
    b.count('/ar');
    expect(b.send.mock.calls[0][0].visitor_id).not.toBe(a.send.mock.calls[0][0].visitor_id);
  });

  it('does not count the same page twice in a row', () => {
    const { send, count } = makeCounter();
    count('/ar');
    count('/ar');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('leaves out test copies of the site, robots and the team', () => {
    for (const over of [{ host: 'localhost' }, { host: 'x.vercel.app' }, { automated: true }, { userAgent: 'Googlebot/2.1' }, { userAgent: 'facebookexternalhit/1.1' }]) {
      const { send, count } = makeCounter(over);
      count('/ar');
      expect(send, JSON.stringify(over)).not.toHaveBeenCalled();
    }
    markTeamDevice(window.localStorage);
    const { send, count } = makeCounter();
    count('/ar');
    expect(send).not.toHaveBeenCalled();
  });

  it('still counts when the browser blocks storage', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    const { send, count } = makeCounter({ storage: blocked });
    expect(() => { count('/ar'); count('/ar/about'); }).not.toThrow();
    expect(send.mock.calls[0][0].visitor_id).toBe(send.mock.calls[1][0].visitor_id);
  });

  it('names where people come from', () => {
    expect(classifySource('', '/', '')).toBe('qr_or_typed');
    expect(classifySource('', '/ar/projects', '')).toBe('direct');
    expect(classifySource('https://kananaroof.com/ar', '/ar', '')).toBe('direct');
    expect(classifySource('https://l.facebook.com/', '/ar', '')).toBe('facebook');
    expect(classifySource('', '/', '?fbclid=abc')).toBe('facebook');
    expect(classifySource('https://l.instagram.com/', '/', '?fbclid=abc')).toBe('instagram');
    expect(classifySource('https://www.google.com.eg/', '/ar', '')).toBe('google');
    expect(classifySource('https://t.co/x', '/ar', '')).toBe('x');
    expect(classifySource('https://wa.me/', '/ar', '')).toBe('whatsapp');
    expect(classifySource('https://example.com/', '/ar', '')).toBe('other');
    expect(classifySource('not a url', '/ar', '')).toBe('direct');
  });

  it('names devices and keeps only known addresses', () => {
    expect(deviceOf(PHONE)).toBe('phone');
    expect(deviceOf('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('tablet');
    expect(deviceOf('Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 Safari/537.36')).toBe('tablet');
    expect(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('computer');
    expect(normalizePath('/ar/projects/')).toBe('/ar/projects');
    expect(normalizePath('/en')).toBe('/en');
    expect(normalizePath('/ar/some-person@mail.com')).toBe('/404');
  });
});
