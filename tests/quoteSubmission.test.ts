import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { content } from '../src/data/content';
import { LanguageProvider } from '../src/context/LanguageContext';
import { SiteDataProvider } from '../src/context/SiteDataContext';
import { QuoteProvider, useQuote } from '../src/context/QuoteContext';
import * as supabaseModule from '../src/lib/supabase';
import QuoteModal, {
  buildInitialQuoteFormState,
  executeQuoteSubmission,
  type QuoteChannel,
  type QuoteFormData,
} from '../src/components/QuoteModal';
import { executeContactSubmission } from '../src/pages/Contact';

const DEFAULT_CONTACT_INFO = {
  whatsapp: '+201222522624',
  phone: '+201222522624',
  email: 'kananaroof@gmail.com',
};

function makeValidQuoteForm(overrides: Partial<QuoteFormData> = {}): QuoteFormData {
  return {
    ...buildInitialQuoteFormState(content.en.quote),
    name: 'Mohamed Ali',
    company: 'Delta Steel',
    phone: '01222522624',
    whatsapp: '01222522624',
    quantity: '600 m2',
    dimensions: '8m sheets',
    notes: 'Factory hangar roof',
    ...overrides,
  };
}

describe('buildInitialQuoteFormState', () => {
  it('initializes defaults and updates default selects when language switches from ar to en', () => {
    const arInitial = buildInitialQuoteFormState(content.ar.quote);
    expect(arInitial.projectType).toBe(content.ar.quote.projectTypes[0]);
    expect(arInitial.governorate).toBe(content.ar.quote.governorates[0]);
    expect(arInitial.product).toBe(content.ar.quote.products[0]);
    expect(arInitial.thickness).toBe(content.ar.quote.thicknesses[1]);
    expect(arInitial.color).toBe(content.ar.quote.colors[0]);

    const typedInAr: QuoteFormData = {
      ...arInitial,
      name: 'أحمد حسن',
      phone: '01012345678',
      quantity: '450 م²',
      notes: 'هنجر صناعي',
    };

    const switchedToEn = buildInitialQuoteFormState(content.en.quote, undefined, {
      formData: typedInAr,
      labels: content.ar.quote,
    });

    expect(switchedToEn.projectType).toBe(content.en.quote.projectTypes[0]);
    expect(switchedToEn.governorate).toBe(content.en.quote.governorates[0]);
    expect(switchedToEn.product).toBe(content.en.quote.products[0]);
    expect(switchedToEn.thickness).toBe(content.en.quote.thicknesses[1]);
    expect(switchedToEn.color).toBe(content.en.quote.colors[0]);
    expect(switchedToEn.name).toBe('أحمد حسن');
    expect(switchedToEn.phone).toBe('01012345678');
    expect(switchedToEn.quantity).toBe('450 م²');
    expect(switchedToEn.notes).toBe('هنجر صناعي');
  });

  it('resolves prefilled color, thickness, and product to matching select options and translates on lang switch', () => {
    const prefilledAr = buildInitialQuoteFormState(content.ar.quote, {
      color: 'Terracotta',
      thickness: '2.0mm',
      product: 'Polycarbonate',
    });

    expect(prefilledAr.color).toBe('طوبي / قرميدي (Terracotta)');
    expect(prefilledAr.thickness).toBe(content.ar.quote.thicknesses[0]);
    expect(prefilledAr.product).toBe(content.ar.quote.products[3]);

    const switchedToEn = buildInitialQuoteFormState(content.en.quote, undefined, {
      formData: prefilledAr,
      labels: content.ar.quote,
    });

    expect(switchedToEn.color).toBe('Terracotta (طوبي / قرميدي)');
    expect(switchedToEn.thickness).toBe(content.en.quote.thicknesses[0]);
    expect(switchedToEn.product).toBe(content.en.quote.products[3]);
  });

  it('preserves selected option when same-language options are reordered on hydration', () => {
    const initial = buildInitialQuoteFormState(content.en.quote, { color: 'Terracotta' });
    expect(initial.color).toBe('Terracotta (طوبي / قرميدي)');

    const reorderedLabels = {
      ...content.en.quote,
      colors: [...content.en.quote.colors].reverse(),
    };
    const updated = buildInitialQuoteFormState(reorderedLabels, undefined, {
      formData: initial,
      labels: content.en.quote,
    });

    expect(updated.color).toBe('Terracotta (طوبي / قرميدي)');
  });

  it('preserves prefill overrides when prefill changes across modal opens', () => {
    const current = buildInitialQuoteFormState(content.en.quote);
    const updated = buildInitialQuoteFormState(
      content.en.quote,
      {
        color: 'Navy Blue',
        thickness: '3.0 mm',
        quantity: '20 sheets (~210 m²)',
        dimensions: '10.5m × 20m',
        notes: 'Calculator estimate',
      },
      { formData: current, labels: content.en.quote },
    );

    expect(updated.color).toBe('Navy Blue (كحلي)');
    expect(updated.thickness).toBe(content.en.quote.thicknesses[2]);
    expect(updated.quantity).toBe('20 sheets (~210 m²)');
    expect(updated.dimensions).toBe('10.5m × 20m');
    expect(updated.notes).toBe('Calculator estimate');

    const arInitial = buildInitialQuoteFormState(content.ar.quote, {
      quantity: '16 لوح (~150 م²)',
      dimensions: 'طول 10 م',
      notes: 'تقدير الحاسبة',
    });
    expect(arInitial.quantity).toBe('16 لوح (~150 م²)');
    expect(arInitial.dimensions).toBe('طول 10 م');
    expect(arInitial.notes).toBe('تقدير الحاسبة');

    const switchedToEn = buildInitialQuoteFormState(content.en.quote, undefined, {
      formData: arInitial,
      labels: content.ar.quote,
    });
    expect(switchedToEn.quantity).toBe('16 لوح (~150 م²)');
    expect(switchedToEn.dimensions).toBe('طول 10 م');
    expect(switchedToEn.notes).toBe('تقدير الحاسبة');
  });
});

describe('executeQuoteSubmission', () => {
  it('rejects empty name, phone, or quantity without calling submitInquiry or opener', async () => {
    const submitMock = vi.fn();
    const openMock = vi.fn();

    for (const badField of [
      { name: '   ' },
      { phone: '' },
      { quantity: '  ' },
    ] satisfies Array<Partial<QuoteFormData>>) {
      const res = await executeQuoteSubmission({
        formData: makeValidQuoteForm(badField),
        channel: 'whatsapp',
        language: 'en',
        contactInfo: DEFAULT_CONTACT_INFO,
        submitInquiry: submitMock,
        openTarget: openMock,
      });

      expect(res.ok).toBe(false);
      expect(res.error).toBeTruthy();
    }

    expect(submitMock).not.toHaveBeenCalled();
    expect(openMock).not.toHaveBeenCalled();
  });

  it('opens WhatsApp synchronously BEFORE a pending submitInquiry promise resolves', async () => {
    let resolveSubmit!: (value: { ok: boolean }) => void;
    const pendingSubmit = vi.fn(
      () =>
        new Promise<{ ok: boolean }>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const openMock = vi.fn<(url: string, channel: QuoteChannel) => boolean>(() => true);

    const submissionPromise = executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'whatsapp',
      language: 'en',
      contactInfo: DEFAULT_CONTACT_INFO,
      submitInquiry: pendingSubmit,
      openTarget: openMock,
    });

    expect(pendingSubmit).toHaveBeenCalledTimes(1);
    expect(pendingSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'quote_modal',
        name: 'Mohamed Ali',
        phone: '01222522624',
        quantity: '600 m2',
      }),
    );
    expect(openMock).toHaveBeenCalledTimes(1);

    resolveSubmit({ ok: true });
    const res = await submissionPromise;
    expect(res.ok).toBe(true);
    expect(res.savedToDb).toBe(true);
    expect(res.popupBlocked).toBe(false);
    expect(res.targetUrl).toMatch(/^https:\/\/wa\.me\/201222522624\?text=/);
  });

  it('does NOT open mailto until submitInquiry settles for email channel and sanitizes recipient', async () => {
    let resolveSubmit!: (value: { ok: boolean }) => void;
    const pendingSubmit = vi.fn(
      () =>
        new Promise<{ ok: boolean }>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const emailOpenMock = vi.fn<(url: string, channel: QuoteChannel) => boolean>(() => true);

    const submissionPromise = executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'email',
      language: 'en',
      contactInfo: { ...DEFAULT_CONTACT_INFO, email: 'kananaroof@gmail.com\r\n?bcc=evil' },
      submitInquiry: pendingSubmit,
      openTarget: emailOpenMock,
    });

    expect(pendingSubmit).toHaveBeenCalledTimes(1);
    expect(emailOpenMock).not.toHaveBeenCalled();

    resolveSubmit({ ok: true });
    const res = await submissionPromise;
    expect(emailOpenMock).toHaveBeenCalledTimes(1);
    expect(res.ok).toBe(true);
    expect(res.openedChannel).toBe('email');
    expect(res.targetUrl).toMatch(/^mailto:kananaroof@gmail\.combcc=evil\?subject=/);
  });

  it('surfaces popupBlocked: true and targetUrl when openTarget returns false', async () => {
    const okSubmit = vi.fn().mockResolvedValue({ ok: true });
    const blockedOpen = vi.fn<(url: string, channel: QuoteChannel) => boolean>(() => false);

    const res = await executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'whatsapp',
      language: 'en',
      contactInfo: DEFAULT_CONTACT_INFO,
      submitInquiry: okSubmit,
      openTarget: blockedOpen,
    });

    expect(res.ok).toBe(true);
    expect(res.popupBlocked).toBe(true);
    expect(res.targetUrl).toMatch(/^https:\/\/wa\.me\/201222522624\?text=/);
  });

  it('still opens normalized WhatsApp URL and returns savedToDb: false when submitQuoteInquiry times out or rejects', async () => {
    const timeoutSubmit = vi.fn().mockResolvedValue({ ok: false, error: 'timeout' });
    const openMock = vi.fn<(url: string, channel: QuoteChannel) => boolean>(() => true);

    const resTimeout = await executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'whatsapp',
      language: 'en',
      contactInfo: { ...DEFAULT_CONTACT_INFO, whatsapp: '01222522624' },
      submitInquiry: timeoutSubmit,
      openTarget: openMock,
    });

    expect(resTimeout.ok).toBe(true);
    expect(resTimeout.openedChannel).toBe('whatsapp');
    expect(resTimeout.savedToDb).toBe(false);
    expect(resTimeout.popupBlocked).toBe(false);
    expect(openMock).toHaveBeenCalledTimes(1);
    const [openedUrl, openedChannel] = openMock.mock.calls[0];
    expect(openedChannel).toBe('whatsapp');
    expect(openedUrl.startsWith('https://wa.me/201222522624?text=')).toBe(true);

    const rejectingSubmit = vi.fn().mockRejectedValue(new Error('network down'));
    const openMock2 = vi.fn<(url: string, channel: QuoteChannel) => boolean>(() => true);

    const resRejected = await executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'whatsapp',
      language: 'ar',
      contactInfo: { ...DEFAULT_CONTACT_INFO, whatsapp: '+20 122 252 2624' },
      submitInquiry: rejectingSubmit,
      openTarget: openMock2,
    });

    expect(resRejected.ok).toBe(true);
    expect(resRejected.openedChannel).toBe('whatsapp');
    expect(resRejected.savedToDb).toBe(false);
    expect(openMock2).toHaveBeenCalledTimes(1);
    const [openedUrl2] = openMock2.mock.calls[0];
    expect(openedUrl2.startsWith('https://wa.me/201222522624?text=')).toBe(true);
  });
});

describe('executeContactSubmission', () => {
  it('validates required name, phone, and message before persisting or opening WhatsApp', async () => {
    const submitMock = vi.fn();
    const openMock = vi.fn();

    for (const patch of [
      { name: '' },
      { phone: '   ' },
      { message: '' },
    ]) {
      const res = await executeContactSubmission({
        formState: {
          name: 'Tarek',
          company: '',
          email: 'tarek@example.com',
          phone: '01099887766',
          projectType: content.en.quote.projectTypes[0],
          message: 'Need pricing for 300 sqm',
          ...patch,
        },
        language: 'en',
        contactInfo: DEFAULT_CONTACT_INFO,
        submitInquiry: submitMock,
        openTarget: openMock,
      });

      expect(res.ok).toBe(false);
      expect(res.error).toBeTruthy();
    }

    expect(submitMock).not.toHaveBeenCalled();
    expect(openMock).not.toHaveBeenCalled();
  });

  it('opens WhatsApp synchronously before submitInquiry resolves and surfaces popupBlocked/targetUrl', async () => {
    let resolveSubmit!: (value: { ok: boolean }) => void;
    const pendingSubmit = vi.fn(
      () =>
        new Promise<{ ok: boolean }>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const blockedOpen = vi.fn(() => false);

    const promise = executeContactSubmission({
      formState: {
        name: 'Tarek',
        company: 'Nile Logistics',
        email: 'tarek@example.com',
        phone: '01099887766',
        projectType: content.en.quote.projectTypes[2],
        message: 'Need pricing for 300 sqm warehouse',
      },
      language: 'en',
      contactInfo: { ...DEFAULT_CONTACT_INFO, whatsapp: '01222522624' },
      submitInquiry: pendingSubmit,
      openTarget: blockedOpen,
    });

    expect(pendingSubmit).toHaveBeenCalledTimes(1);
    expect(pendingSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'contact_form',
        name: 'Tarek',
        phone: '01099887766',
        notes: 'Need pricing for 300 sqm warehouse',
      }),
    );
    expect(blockedOpen).toHaveBeenCalledTimes(1);

    resolveSubmit({ ok: false });
    const res = await promise;

    expect(res.ok).toBe(true);
    expect(res.savedToDb).toBe(false);
    expect(res.openedChannel).toBe('whatsapp');
    expect(res.popupBlocked).toBe(true);
    expect(res.targetUrl).toMatch(/^https:\/\/wa\.me\/201222522624\?text=/);
  });
});

function QuoteModalLauncher() {
  const { openQuoteModal } = useQuote();
  return React.createElement(
    'button',
    { type: 'button', onClick: () => openQuoteModal({ quantity: '200 m²' }) },
    'Launch Quote',
  );
}

describe('QuoteModal UI fallback link attributes', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('omits target="_blank" and rel on mailto fallback link while keeping them on WhatsApp', async () => {
    window.localStorage.setItem('lang', 'en');
    vi.spyOn(supabaseModule, 'fetchPublicSiteBundle').mockResolvedValue(null);
    vi.spyOn(supabaseModule, 'submitQuoteInquiry').mockResolvedValue({ ok: true });
    vi.spyOn(window, 'open').mockReturnValue(null);
    const originalLocation = window.location;
    vi.stubGlobal('location', { ...originalLocation, href: '' });

    render(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(
          SiteDataProvider,
          null,
          React.createElement(
            QuoteProvider,
            null,
            React.createElement(QuoteModalLauncher),
            React.createElement(QuoteModal),
          ),
        ),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Launch Quote' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(dialog.querySelector('input[name="name"]') as HTMLInputElement, {
      target: { value: 'Youssef' },
    });
    fireEvent.change(dialog.querySelector('input[name="phone"]') as HTMLInputElement, {
      target: { value: '01222522624' },
    });

    // Email channel fallback omits target="_blank" and rel
    fireEvent.click(screen.getByRole('button', { name: /send via email/i }));
    const emailAnchor = await screen.findByRole('link', { name: /open email app/i });
    expect(emailAnchor.getAttribute('href')).toMatch(/^mailto:/);
    expect(emailAnchor.hasAttribute('target')).toBe(false);
    expect(emailAnchor.hasAttribute('rel')).toBe(false);

    // Close and re-open for WhatsApp channel fallback
    fireEvent.click(screen.getAllByRole('button', { name: /close/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Launch Quote' }));
    const dialog2 = screen.getByRole('dialog');
    fireEvent.change(dialog2.querySelector('input[name="name"]') as HTMLInputElement, {
      target: { value: 'Youssef' },
    });
    fireEvent.change(dialog2.querySelector('input[name="phone"]') as HTMLInputElement, {
      target: { value: '01222522624' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send via whatsapp/i }));

    const waAnchor = await screen.findByRole('link', { name: /open whatsapp now/i });
    expect(waAnchor.getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(waAnchor.getAttribute('target')).toBe('_blank');
    expect(waAnchor.getAttribute('rel')).toBe('noreferrer');
  });
});
