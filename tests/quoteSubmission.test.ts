import { describe, it, expect, vi } from 'vitest';
import { content } from '../src/data/content';
import {
  buildInitialQuoteFormState,
  executeQuoteSubmission,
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

  it('preserves prefill overrides when prefill changes across modal opens', () => {
    const current = buildInitialQuoteFormState(content.en.quote);
    const updated = buildInitialQuoteFormState(
      content.en.quote,
      { color: 'Navy Blue', thickness: '3.0 mm' },
      { formData: current, labels: content.en.quote },
    );

    expect(updated.color).toBe('Navy Blue (كحلي)');
    expect(updated.thickness).toBe(content.en.quote.thicknesses[2]);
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

  it('still opens normalized WhatsApp URL and returns savedToDb: false when submitQuoteInquiry times out or rejects', async () => {
    const timeoutSubmit = vi.fn().mockResolvedValue({ ok: false, error: 'timeout' });
    const openMock = vi.fn();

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
    expect(openMock).toHaveBeenCalledTimes(1);
    const [openedUrl, openedChannel] = openMock.mock.calls[0] as [string, string];
    expect(openedChannel).toBe('whatsapp');
    expect(openedUrl.startsWith('https://wa.me/201222522624?text=')).toBe(true);

    const rejectingSubmit = vi.fn().mockRejectedValue(new Error('network down'));
    const openMock2 = vi.fn();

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
    const [openedUrl2] = openMock2.mock.calls[0] as [string, string];
    expect(openedUrl2.startsWith('https://wa.me/201222522624?text=')).toBe(true);
  });

  it('persists quote_modal payload and opens email or whatsapp cleanly when DB succeeds', async () => {
    const okSubmit = vi.fn().mockResolvedValue({ ok: true });
    const openMock = vi.fn();

    const waRes = await executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'whatsapp',
      language: 'en',
      contactInfo: DEFAULT_CONTACT_INFO,
      submitInquiry: okSubmit,
      openTarget: openMock,
    });

    expect(waRes.ok).toBe(true);
    expect(waRes.openedChannel).toBe('whatsapp');
    expect(waRes.savedToDb).toBe(true);
    expect(okSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'quote_modal',
        name: 'Mohamed Ali',
        phone: '01222522624',
        quantity: '600 m2',
      }),
    );

    const emailOpenMock = vi.fn();
    const timeoutSubmit = vi.fn().mockResolvedValue({ ok: false, error: 'timeout' });
    const emailRes = await executeQuoteSubmission({
      formData: makeValidQuoteForm(),
      channel: 'email',
      language: 'en',
      contactInfo: DEFAULT_CONTACT_INFO,
      submitInquiry: timeoutSubmit,
      openTarget: emailOpenMock,
    });

    expect(emailRes.ok).toBe(true);
    expect(emailRes.openedChannel).toBe('email');
    expect(emailRes.savedToDb).toBe(false);
    expect(emailOpenMock).toHaveBeenCalledTimes(1);
    const [mailtoUrl, channel] = emailOpenMock.mock.calls[0] as [string, string];
    expect(channel).toBe('email');
    expect(mailtoUrl.startsWith('mailto:kananaroof@gmail.com?subject=')).toBe(true);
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

  it('still opens normalized WhatsApp URL on DB failure and sends source: contact_form', async () => {
    const submitMock = vi.fn().mockResolvedValue({ ok: false, error: 'timeout' });
    const openMock = vi.fn();

    const res = await executeContactSubmission({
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
      submitInquiry: submitMock,
      openTarget: openMock,
    });

    expect(res.ok).toBe(true);
    expect(res.savedToDb).toBe(false);
    expect(res.openedChannel).toBe('whatsapp');
    expect(submitMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'contact_form',
        name: 'Tarek',
        phone: '01099887766',
        notes: 'Need pricing for 300 sqm warehouse',
      }),
    );
    expect(openMock).toHaveBeenCalledTimes(1);
    expect(openMock.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/201222522624\?text=/);
  });
});
