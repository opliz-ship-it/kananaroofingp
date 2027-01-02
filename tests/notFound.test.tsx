import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

vi.mock('../src/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/supabase')>()),
  fetchPublicSiteBundle: vi.fn().mockResolvedValue(null),
}));

function openAt(path: string) {
  window.history.replaceState(null, '', path);
  return render(<HelmetProvider><App /></HelmetProvider>);
}

describe('addresses that do not exist', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });
  afterEach(cleanup);

  it('shows a message with the menu and ways out, in Arabic', async () => {
    openAt('/ar/no-such-page');
    expect(await screen.findByTestId('not-found')).toHaveTextContent('هذه الصفحة غير موجودة');
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    const hrefs = screen.getByTestId('not-found').querySelectorAll('a');
    expect([...hrefs].map((a) => a.getAttribute('href'))).toEqual(expect.arrayContaining(['/ar', '/ar/projects']));
  });

  it('shows it in English too, and for deeper addresses', async () => {
    openAt('/en/projects/old/one');
    expect(await screen.findByTestId('not-found')).toHaveTextContent('This page does not exist');
  });

  it('shows it for an address without a language, in the language of the visitor', async () => {
    openAt('/nonsense/deep');
    expect(await screen.findByTestId('not-found')).toHaveTextContent('هذه الصفحة غير موجودة');
    expect(window.location.pathname).toBe('/ar/not-found');
  });

  it('adds the missing language to a known page', async () => {
    openAt('/projects');
    await waitFor(() => expect(window.location.pathname).toBe('/ar/projects'));
    expect(screen.queryByTestId('not-found')).toBeNull();
  });

  it('leaves real pages alone', async () => {
    openAt('/ar/contact');
    await waitFor(() => expect(screen.getByRole('navigation')).toBeInTheDocument());
    expect(screen.queryByTestId('not-found')).toBeNull();
  });
});
