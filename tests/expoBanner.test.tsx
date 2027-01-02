import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ExpoBanner from '../src/components/ExpoBanner';
import { isExpoNoticeActive } from '../src/data/expo';
import { staticProjects } from '../src/data/staticProjects';

describe('AFROPLAST notice', () => {
  it('shows until the end of 12 January 2027 in Cairo, then disappears by itself', () => {
    expect(isExpoNoticeActive(new Date('2027-01-02T12:00:00Z'))).toBe(true);
    expect(isExpoNoticeActive(new Date('2027-01-12T21:59:00Z'))).toBe(true);
    expect(isExpoNoticeActive(new Date('2027-01-12T22:00:00Z'))).toBe(false);
  });

  it('names the expo, the dates, the hall and the booth in Arabic', () => {
    render(<ExpoBanner language="ar" now={new Date('2027-01-05T10:00:00Z')} />);
    const text = screen.getByRole('complementary').textContent ?? '';

    expect(text).toContain('AFROPLAST 2027');
    expect(text).toContain('9');
    expect(text).toContain('12 يناير');
    expect(text).toContain('قاعة 1');
    expect(text).toContain('1C7');
  });

  it('has an English version and a link to the place on the map', () => {
    render(<ExpoBanner language="en" now={new Date('2027-01-05T10:00:00Z')} />);

    expect(screen.getByRole('complementary').textContent).toContain('Hall 1');
    expect(screen.getByRole('link').getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\//);
  });

  it('renders nothing after the expo', () => {
    const { container } = render(<ExpoBanner language="ar" now={new Date('2027-01-13T08:00:00Z')} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('heat figures', () => {
  it('does not show a 60% heat claim next to the 28.54% of the specs', () => {
    const texts = staticProjects.flatMap((p) => [p.tag_ar, p.tag_en, p.description_ar, p.description_en]);
    expect(texts.filter((t) => t?.includes('60%'))).toEqual([]);
  });
});
