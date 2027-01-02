import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminVisitors from '../src/components/admin/AdminVisitors';
import type { VisitStats } from '../src/lib/supabase';

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));
vi.mock('../src/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/supabase')>()),
  fetchVisitStats: fetchMock,
}));

function stats(lastDays: number[]): VisitStats {
  const days = Array.from({ length: 30 }, (_, i) => {
    const visitors = lastDays[i - (30 - lastDays.length)] ?? 0;
    return { day: new Date(Date.UTC(2026, 11, 14 + i)).toISOString().slice(0, 10), visitors, views: visitors * 3 };
  });
  return {
    days,
    sources: [{ key: 'qr_or_typed', visitors: 40 }, { key: 'facebook', visitors: 12 }],
    devices: [{ key: 'phone', visitors: 45 }, { key: 'computer', visitors: 7 }],
    pages: [{ key: '/', visitors: 40 }, { key: '/ar/projects', visitors: 9 }],
  };
}

describe('visitors section of the admin page', () => {
  afterEach(() => { cleanup(); fetchMock.mockReset(); });

  it('shows today, yesterday, the week and the month', async () => {
    fetchMock.mockResolvedValue(stats([1, 1, 2, 3, 4, 5, 6, 30]));
    render(<AdminVisitors language="ar" accessToken="t" refreshKey={1} onRefreshAll={vi.fn()} />);

    expect(await screen.findByTestId('visits-today')).toHaveTextContent('30');
    expect(screen.getByTestId('visits-yesterday')).toHaveTextContent('6');
    expect(screen.getByTestId('visits-week')).toHaveTextContent('51');
    expect(screen.getByTestId('visits-month')).toHaveTextContent('52');
    expect(fetchMock).toHaveBeenCalledWith('t', 30);
  });

  it('names the sources, devices and pages in plain words', async () => {
    fetchMock.mockResolvedValue(stats([52]));
    render(<AdminVisitors language="ar" accessToken="t" refreshKey={1} onRefreshAll={vi.fn()} />);

    const panel = await screen.findByTestId('admin-visitors');
    expect(panel).toHaveTextContent('QR أو كتابة العنوان');
    expect(panel).toHaveTextContent('فيسبوك');
    expect(panel).toHaveTextContent('موبايل');
    expect(panel).toHaveTextContent('المشاريع');
  });

  it('gives every day of the chart in a table as well', async () => {
    fetchMock.mockResolvedValue(stats([7, 9]));
    render(<AdminVisitors language="en" accessToken="t" refreshKey={1} onRefreshAll={vi.fn()} />);
    const table = await screen.findByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(15);
  });

  it('says so when nobody has visited yet', async () => {
    fetchMock.mockResolvedValue({ ...stats([]), sources: [], devices: [], pages: [] });
    render(<AdminVisitors language="ar" accessToken="t" refreshKey={1} onRefreshAll={vi.fn()} />);
    expect(await screen.findByTestId('admin-visitors')).toHaveTextContent('لا توجد زيارات بعد');
  });

  it('offers a retry that renews the session when the figures do not load', async () => {
    fetchMock.mockResolvedValue(null);
    const renew = vi.fn().mockResolvedValue(true);
    render(<AdminVisitors language="ar" accessToken="t" refreshKey={1} onRefreshAll={renew} />);
    fireEvent.click(await screen.findByRole('button', { name: 'إعادة المحاولة' }));
    expect(renew).toHaveBeenCalled();
  });
});
