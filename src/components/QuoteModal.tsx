import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useQuote } from '../context/QuoteContext';
import { useSiteData } from '../context/SiteDataContext';
import type { QuoteFormLabels } from '../data/content';
import { buildWhatsAppHref, submitQuoteInquiry } from '../lib/supabase';
import { X, MessageCircle, Mail, CheckCircle2, Building, User, Layers, Ruler, FileText } from 'lucide-react';

export type QuoteChannel = 'whatsapp' | 'email';

export interface QuoteFormData {
    name: string;
    company: string;
    phone: string;
    whatsapp: string;
    projectType: string;
    governorate: string;
    product: string;
    quantity: string;
    dimensions: string;
    thickness: string;
    color: string;
    notes: string;
}

export interface QuotePrefillInput {
    product?: string;
    thickness?: string;
    color?: string;
    quantity?: string;
    dimensions?: string;
    notes?: string;
}

export interface QuoteSubmissionOptions {
    formData: QuoteFormData;
    channel: QuoteChannel;
    language: 'en' | 'ar';
    contactInfo: {
        whatsapp: string;
        phone: string;
        email: string;
    };
    submitInquiry?: typeof submitQuoteInquiry;
    openTarget?: (url: string, channel: QuoteChannel) => boolean | void;
}

export interface QuoteSubmissionResult {
    ok: boolean;
    error?: string;
    openedChannel?: QuoteChannel;
    targetUrl?: string;
    popupBlocked?: boolean;
    savedToDb?: boolean;
}

const FALLBACK_WHATSAPP = '+201222522624';
const FALLBACK_EMAIL = 'kananaroof@gmail.com';

const PRODUCT_KEYWORD_GROUPS: Array<{ tokens: string[]; index: number }> = [
    { tokens: ['trapezoid', 'ترابيز', 'solid', 'مصمت'], index: 0 },
    { tokens: ['corrugat', 'corgit', 'كورجيت', 'معرج'], index: 1 },
    { tokens: ['tile', 'qarmid', 'قرميد'], index: 2 },
    { tokens: ['polycarbonate', 'بولي كربونايت', 'بولي كربونيت'], index: 3 },
    { tokens: ['gutter', 'مجرى مطر'], index: 4 },
    { tokens: ['accessor', 'ridge', 'flashing', 'ملحق', 'طلمبوش', 'ذرو', 'إكسسوار'], index: 5 },
    { tokens: ['complete', 'system', 'متكامل'], index: 6 },
];

function normalizeUnitText(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, '').replace(/مم/g, 'mm');
}

function findMatchedOption(candidate: string | undefined, options: string[]): string | null {
    if (!candidate || !candidate.trim() || options.length === 0) return null;
    const trimmed = candidate.trim();
    const lower = trimmed.toLowerCase();
    const normalized = normalizeUnitText(trimmed);

    const exact = options.find((opt) => opt.trim().toLowerCase() === lower);
    if (exact) return exact;

    const normalizedExact = options.find((opt) => normalizeUnitText(opt) === normalized);
    if (normalizedExact) return normalizedExact;

    const prefix = options.find((opt) => {
        const optLower = opt.trim().toLowerCase();
        return optLower.startsWith(lower) || normalizeUnitText(opt).startsWith(normalized);
    });
    if (prefix) return prefix;

    const substring = options.find((opt) => {
        const optLower = opt.trim().toLowerCase();
        return optLower.includes(lower) || normalizeUnitText(opt).includes(normalized);
    });
    return substring ?? null;
}

function resolveProductOption(
    candidate: string | undefined,
    options: string[],
    fallback: string,
): string {
    const directMatch = findMatchedOption(candidate, options);
    if (directMatch) return directMatch;

    if (candidate && candidate.trim() && options.length > 0) {
        const lower = candidate.trim().toLowerCase();
        for (const group of PRODUCT_KEYWORD_GROUPS) {
            if (group.tokens.some((token) => lower.includes(token))) {
                const keywordOption = options.find((opt) =>
                    group.tokens.some((token) => opt.toLowerCase().includes(token)),
                );
                if (keywordOption) return keywordOption;
                if (options[group.index]) return options[group.index];
            }
        }
    }

    return fallback;
}

function translateSelectValue(
    currentValue: string,
    prevOptions: string[],
    nextOptions: string[],
    fallbackIndex = 0,
): string {
    const fallback = nextOptions[fallbackIndex] ?? nextOptions[0] ?? '';
    if (!currentValue) return fallback;

    if (nextOptions.includes(currentValue)) {
        return currentValue;
    }
    const prevIndex = prevOptions.indexOf(currentValue);
    if (prevIndex >= 0 && nextOptions[prevIndex]) {
        return nextOptions[prevIndex];
    }
    return prevOptions.includes(currentValue) ? fallback : currentValue;
}

/**
 * Builds or updates quote modal form defaults on initial open, prefill change, or language switch
 * while preserving user-entered contact text and custom selections.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function buildInitialQuoteFormState(
    labels: QuoteFormLabels,
    prefill?: QuotePrefillInput,
    previous?: {
        formData: QuoteFormData;
        labels: QuoteFormLabels;
    },
): QuoteFormData {
    const defaultThicknessIdx = labels.thicknesses.length > 1 ? 1 : 0;

    if (!previous) {
        return {
            name: '',
            company: '',
            phone: '',
            whatsapp: '',
            projectType: labels.projectTypes[0] ?? '',
            governorate: labels.governorates[0] ?? '',
            product: resolveProductOption(prefill?.product, labels.products, labels.products[0] ?? ''),
            quantity: prefill?.quantity?.trim() ?? '',
            dimensions: prefill?.dimensions?.trim() ?? '',
            thickness:
                findMatchedOption(prefill?.thickness, labels.thicknesses) ??
                labels.thicknesses[defaultThicknessIdx] ??
                '',
            color: findMatchedOption(prefill?.color, labels.colors) ?? labels.colors[0] ?? '',
            notes: prefill?.notes?.trim() ?? '',
        };
    }

    const prevData = previous.formData;
    const prevLabels = previous.labels;

    const translatedProduct = translateSelectValue(
        prevData.product,
        prevLabels.products,
        labels.products,
        0,
    );
    const translatedThickness = translateSelectValue(
        prevData.thickness,
        prevLabels.thicknesses,
        labels.thicknesses,
        defaultThicknessIdx,
    );
    const translatedColor = translateSelectValue(prevData.color, prevLabels.colors, labels.colors, 0);

    return {
        ...prevData,
        projectType: translateSelectValue(
            prevData.projectType,
            prevLabels.projectTypes,
            labels.projectTypes,
            0,
        ),
        governorate: translateSelectValue(
            prevData.governorate,
            prevLabels.governorates,
            labels.governorates,
            0,
        ),
        product: prefill?.product
            ? resolveProductOption(prefill.product, labels.products, translatedProduct)
            : translatedProduct,
        quantity: prefill?.quantity !== undefined ? prefill.quantity.trim() : prevData.quantity,
        dimensions: prefill?.dimensions !== undefined ? prefill.dimensions.trim() : prevData.dimensions,
        thickness: prefill?.thickness
            ? findMatchedOption(prefill.thickness, labels.thicknesses) ?? translatedThickness
            : translatedThickness,
        color: prefill?.color
            ? findMatchedOption(prefill.color, labels.colors) ?? translatedColor
            : translatedColor,
        notes: prefill?.notes !== undefined ? prefill.notes.trim() : prevData.notes,
    };
}

function formatQuoteMessageText(formData: QuoteFormData, language: 'en' | 'ar'): string {
    if (language === 'en') {
        return (
            `*Official Quote Request - Kanana Roof*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `👤 *Name:* ${formData.name.trim() || '-'}\n` +
            `🏢 *Company:* ${formData.company.trim() || '-'}\n` +
            `📞 *Phone:* ${formData.phone.trim() || '-'}\n` +
            `💬 *WhatsApp:* ${formData.whatsapp.trim() || formData.phone.trim() || '-'}\n` +
            `📍 *Governorate:* ${formData.governorate}\n` +
            `🏗️ *Project Type:* ${formData.projectType}\n` +
            `📦 *Product:* ${formData.product}\n` +
            `📏 *Quantity:* ${formData.quantity.trim() || '-'}\n` +
            `📐 *Dimensions:* ${formData.dimensions.trim() || '-'}\n` +
            `🛡️ *Thickness:* ${formData.thickness}\n` +
            `🎨 *Color:* ${formData.color}\n` +
            `📝 *Notes:* ${formData.notes.trim() || 'No additional notes'}\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `Sent from Kanana Roof official website`
        );
    }

    return (
        `*طلب عرض سعر رسمي - كنانة رووف (Kanana Roof)*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *الاسم:* ${formData.name.trim() || '-'}\n` +
        `🏢 *الشركة/المنشأة:* ${formData.company.trim() || '-'}\n` +
        `📞 *الهاتف:* ${formData.phone.trim() || '-'}\n` +
        `💬 *الواتساب:* ${formData.whatsapp.trim() || formData.phone.trim() || '-'}\n` +
        `📍 *المحافظة:* ${formData.governorate}\n` +
        `🏗️ *نوع المشروع:* ${formData.projectType}\n` +
        `📦 *المنتج المطلوب:* ${formData.product}\n` +
        `📏 *الكمية:* ${formData.quantity.trim() || '-'}\n` +
        `📐 *المقاسات والأبعاد:* ${formData.dimensions.trim() || '-'}\n` +
        `🛡️ *السُمك:* ${formData.thickness}\n` +
        `🎨 *اللون:* ${formData.color}\n` +
        `📝 *ملاحظات/المخطط:* ${formData.notes.trim() || 'لا توجد ملاحظات إضافية'}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `مرسل من موقع كنانة رووف الرسمي`
    );
}

function defaultOpenTarget(url: string, channel: QuoteChannel): boolean {
    if (typeof window === 'undefined') return false;
    if (channel === 'whatsapp') {
        return window.open(url, '_blank', 'noopener,noreferrer') !== null;
    }
    window.location.href = url;
    return true;
}

/**
 * Validates required quote fields, persists the lead via Supabase (non-blocking on failure/timeout),
 * and opens the normalized WhatsApp (synchronously before awaiting DB) or Email handoff channel.
 */
// eslint-disable-next-line react-refresh/only-export-components
export async function executeQuoteSubmission(
    options: QuoteSubmissionOptions,
): Promise<QuoteSubmissionResult> {
    const {
        formData,
        channel,
        language,
        contactInfo,
        submitInquiry = submitQuoteInquiry,
        openTarget = defaultOpenTarget,
    } = options;

    const trimmedName = formData.name.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedQuantity = formData.quantity.trim();

    if (!trimmedName) {
        return {
            ok: false,
            error:
                language === 'ar'
                    ? 'يرجى إدخال الاسم بالكامل.'
                    : 'Please enter your full name.',
        };
    }
    if (!trimmedPhone) {
        return {
            ok: false,
            error:
                language === 'ar'
                    ? 'يرجى إدخال رقم الهاتف للتواصل.'
                    : 'Please enter your contact phone number.',
        };
    }
    if (!trimmedQuantity) {
        return {
            ok: false,
            error:
                language === 'ar'
                    ? 'يرجى إدخال الكمية التقريبية المطلوبة.'
                    : 'Please enter the estimated quantity.',
        };
    }

    const messageText = formatQuoteMessageText(formData, language);
    let targetUrl: string;

    if (channel === 'whatsapp') {
        const rawWa = contactInfo.whatsapp || contactInfo.phone || FALLBACK_WHATSAPP;
        targetUrl =
            buildWhatsAppHref(rawWa, messageText) || buildWhatsAppHref(FALLBACK_WHATSAPP, messageText);
    } else {
        const sanitizedRecipient = contactInfo.email.trim().replace(/[\r\n?#&]/g, '');
        const recipient = sanitizedRecipient || FALLBACK_EMAIL;
        const subjectLabel = language === 'ar' ? 'طلب عرض سعر جديد' : 'New Quote Request';
        const subject = encodeURIComponent(
            `${subjectLabel} - ${formData.company.trim() || trimmedName}`,
        );
        const body = encodeURIComponent(messageText);
        targetUrl = `mailto:${recipient}?subject=${subject}&body=${body}`;
    }

    let inquiryPromise: Promise<{ ok: boolean; error?: string }>;
    try {
        inquiryPromise = submitInquiry({
            source: 'quote_modal',
            name: trimmedName,
            company: formData.company.trim() || null,
            phone: trimmedPhone,
            whatsapp: formData.whatsapp.trim() || trimmedPhone || null,
            governorate: formData.governorate || null,
            project_type: formData.projectType || null,
            product: formData.product || null,
            quantity: trimmedQuantity,
            dimensions: formData.dimensions.trim() || null,
            thickness: formData.thickness || null,
            color: formData.color || null,
            notes: formData.notes.trim() || null,
        }).catch(() => ({ ok: false }));
    } catch {
        inquiryPromise = Promise.resolve({ ok: false });
    }

    let popupBlocked = false;
    if (channel === 'whatsapp') {
        popupBlocked = openTarget(targetUrl, 'whatsapp') === false;
    }

    const dbRes = await inquiryPromise;
    const savedToDb = Boolean(dbRes.ok);

    if (channel === 'email') {
        popupBlocked = openTarget(targetUrl, 'email') === false;
    }

    return {
        ok: true,
        openedChannel: channel,
        targetUrl,
        popupBlocked,
        savedToDb,
    };
}

interface QuoteSuccessState {
    targetUrl: string;
    channel: QuoteChannel;
    popupBlocked: boolean;
}

const QuoteModal: React.FC = () => {
    const { language } = useLanguage();
    const { isOpen, closeQuoteModal, prefill } = useQuote();
    const { data } = useSiteData();
    const t = data[language].quote;
    const info = data[language].contact.info;

    const [formData, setFormData] = useState<QuoteFormData>(() =>
        buildInitialQuoteFormState(t, prefill),
    );

    const [submittedInfo, setSubmittedInfo] = useState<QuoteSuccessState | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [validationError, setValidationError] = useState<string | null>(null);
    const pendingChannelRef = useRef<QuoteChannel>('whatsapp');
    const [prevSync, setPrevSync] = useState({ prefill, t, isOpen });

    if (prefill !== prevSync.prefill || t !== prevSync.t || isOpen !== prevSync.isOpen) {
        const prefillChanged = prefill !== prevSync.prefill;
        const labelsChanged = t !== prevSync.t;
        const openedNow = isOpen && !prevSync.isOpen;
        const prevLabels = prevSync.t;

        setPrevSync({ prefill, t, isOpen });

        if (openedNow) {
            setSubmittedInfo(null);
            setValidationError(null);
        }

        if (prefillChanged || labelsChanged) {
            setFormData((prev) =>
                buildInitialQuoteFormState(t, prefillChanged ? prefill : undefined, {
                    formData: prev,
                    labels: prevLabels,
                }),
            );
        }
    }

    const handleClose = useCallback(() => {
        if (isSubmitting) return;
        setSubmittedInfo(null);
        setValidationError(null);
        closeQuoteModal();
    }, [isSubmitting, closeQuoteModal]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) {
                handleClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, handleClose]);

    if (!isOpen) return null;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        if (validationError) setValidationError(null);
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isSubmitting) return;

        const channel = pendingChannelRef.current;
        setValidationError(null);
        setIsSubmitting(true);

        try {
            const result = await executeQuoteSubmission({
                formData,
                channel,
                language,
                contactInfo: {
                    whatsapp: info.whatsapp,
                    phone: info.phone,
                    email: info.email,
                },
            });

            if (!result.ok) {
                setValidationError(
                    result.error ??
                        (language === 'ar'
                            ? 'يرجى استكمال البيانات المطلوبة.'
                            : 'Please complete all required fields.'),
                );
                return;
            }

            setSubmittedInfo({
                targetUrl: result.targetUrl ?? '',
                channel,
                popupBlocked: Boolean(result.popupBlocked),
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={handleClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="quote-modal-title"
                className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100 max-h-[92vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="bg-gradient-to-r from-terracotta-600 to-terracotta-500 text-white p-5 sm:p-6 relative shrink-0">
                    <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleClose}
                        className="absolute top-4 ltr:right-4 rtl:left-4 text-white/80 hover:text-white disabled:opacity-50 p-2 rounded-full hover:bg-white/10 transition-colors"
                        aria-label={t.close}
                    >
                        <X size={24} />
                    </button>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 sm:p-3 bg-white/10 rounded-xl shrink-0">
                            <Layers size={26} className="text-white" />
                        </div>
                        <div>
                            <h2 id="quote-modal-title" className="text-xl sm:text-2xl font-bold">{t.modalTitle}</h2>
                            <p className="text-xs sm:text-sm text-white/90 mt-0.5">{t.modalSubtitle}</p>
                        </div>
                    </div>
                </div>

                {submittedInfo ? (
                    <div className="p-8 text-center space-y-4 overflow-y-auto">
                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                            <CheckCircle2 size={40} />
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900">{t.successTitle}</h3>
                        <p className="text-gray-600 max-w-md mx-auto">{t.successDesc}</p>
                        {submittedInfo.popupBlocked && (
                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium max-w-md mx-auto">
                                {language === 'ar'
                                    ? 'تم حظر النافذة المنبثقة بواسطة المتصفح. اضغط على الزر أدناه لفتح المحادثة مباشرة.'
                                    : 'Your browser blocked the automatic popup. Click the button below to open directly.'}
                            </div>
                        )}
                        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center items-center">
                            {submittedInfo.targetUrl && (
                                <a
                                    href={submittedInfo.targetUrl}
                                    target={submittedInfo.channel === 'whatsapp' ? '_blank' : undefined}
                                    rel={submittedInfo.channel === 'whatsapp' ? 'noreferrer' : undefined}
                                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold rounded-lg transition-colors"
                                >
                                    {submittedInfo.channel === 'whatsapp' ? (
                                        <>
                                            <MessageCircle size={18} />
                                            <span>{language === 'ar' ? 'فتح واتساب الآن' : 'Open WhatsApp Now'}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Mail size={18} />
                                            <span>{language === 'ar' ? 'فتح البريد الإلكتروني' : 'Open Email App'}</span>
                                        </>
                                    )}
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={handleClose}
                                className="px-6 py-2.5 bg-terracotta-600 hover:bg-terracotta-700 text-white font-medium rounded-lg transition-colors"
                            >
                                {t.close}
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-8 space-y-6 overflow-y-auto">
                        {validationError && (
                            <div
                                role="alert"
                                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold"
                            >
                                {validationError}
                            </div>
                        )}
                        {/* Section 1: Client & Enterprise Info */}
                        <div className="space-y-4">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-terracotta-600 flex items-center gap-2">
                                <User size={16} />
                                {language === 'ar' ? '1. بيانات العميل والشركة' : '1. Client & Company Details'}
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.name} *</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            name="name"
                                            required
                                            value={formData.name}
                                            onChange={handleChange}
                                            placeholder={t.namePlaceholder}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.company}</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            name="company"
                                            value={formData.company}
                                            onChange={handleChange}
                                            placeholder={t.companyPlaceholder}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.phone} *</label>
                                    <div className="relative">
                                        <input
                                            type="tel"
                                            name="phone"
                                            required
                                            dir="ltr"
                                            value={formData.phone}
                                            onChange={handleChange}
                                            placeholder={t.phonePlaceholder}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none text-left"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.whatsapp}</label>
                                    <div className="relative">
                                        <input
                                            type="tel"
                                            name="whatsapp"
                                            dir="ltr"
                                            value={formData.whatsapp}
                                            onChange={handleChange}
                                            placeholder={t.whatsappPlaceholder}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none text-left"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Location & Project Type */}
                        <div className="space-y-4 pt-2 border-t border-gray-100">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-terracotta-600 flex items-center gap-2">
                                <Building size={16} />
                                {language === 'ar' ? '2. موقع وطبيعة المشروع' : '2. Project Location & Type'}
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.projectType}</label>
                                    <select
                                        name="projectType"
                                        value={formData.projectType}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none bg-white"
                                    >
                                        {t.projectTypes.map((pt, i) => (
                                            <option key={i} value={pt}>{pt}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.governorate}</label>
                                    <select
                                        name="governorate"
                                        value={formData.governorate}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none bg-white"
                                    >
                                        {t.governorates.map((gov, i) => (
                                            <option key={i} value={gov}>{gov}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Technical Specifications */}
                        <div className="space-y-4 pt-2 border-t border-gray-100">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-terracotta-600 flex items-center gap-2">
                                <Ruler size={16} />
                                {language === 'ar' ? '3. مواصفات الألواح والكميات المطلوبة' : '3. Sheets Specs & Quantity'}
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.product}</label>
                                    <select
                                        name="product"
                                        value={formData.product}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none bg-white"
                                    >
                                        {t.products.map((p, i) => (
                                            <option key={i} value={p}>{p}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.quantity} *</label>
                                    <input
                                        type="text"
                                        name="quantity"
                                        required
                                        value={formData.quantity}
                                        onChange={handleChange}
                                        placeholder={t.quantityPlaceholder}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.dimensions}</label>
                                    <input
                                        type="text"
                                        name="dimensions"
                                        value={formData.dimensions}
                                        onChange={handleChange}
                                        placeholder={t.dimensionsPlaceholder}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.thickness}</label>
                                    <select
                                        name="thickness"
                                        value={formData.thickness}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none bg-white"
                                    >
                                        {t.thicknesses.map((th, i) => (
                                            <option key={i} value={th}>{th}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">{t.color}</label>
                                    <select
                                        name="color"
                                        value={formData.color}
                                        onChange={handleChange}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none bg-white"
                                    >
                                        {t.colors.map((c, i) => (
                                            <option key={i} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Section 4: Blueprint & Notes */}
                        <div className="space-y-4 pt-2 border-t border-gray-100">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-terracotta-600 flex items-center gap-2">
                                <FileText size={16} />
                                {language === 'ar' ? '4. ملاحظات أو مواصفات خاصة بالمخطط' : '4. Notes & Blueprint Details'}
                            </h4>
                            <div>
                                <textarea
                                    name="notes"
                                    rows={3}
                                    value={formData.notes}
                                    onChange={handleChange}
                                    placeholder={t.notesPlaceholder}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none"
                                />
                            </div>
                        </div>

                        {/* Submission Buttons */}
                        <div className="pt-4 flex flex-col sm:flex-row gap-3">
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                onClick={() => {
                                    pendingChannelRef.current = 'whatsapp';
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] disabled:opacity-60 text-white font-bold py-3.5 px-6 rounded-xl transition-all shadow-lg shadow-green-600/20 hover:scale-[1.01]"
                            >
                                <MessageCircle size={20} />
                                <span>{isSubmitting ? t.submitting : t.submitWhatsApp}</span>
                            </button>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                onClick={() => {
                                    pendingChannelRef.current = 'email';
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-2 bg-terracotta-600 hover:bg-terracotta-700 disabled:opacity-60 text-white font-bold py-3.5 px-6 rounded-xl transition-all shadow-lg shadow-terracotta-600/20 hover:scale-[1.01]"
                            >
                                <Mail size={20} />
                                <span>{isSubmitting ? t.submitting : t.submitEmail}</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default QuoteModal;
