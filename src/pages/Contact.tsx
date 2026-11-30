import React, { useState } from 'react';
import SEO from '../components/SEO';
import { useLanguage } from '../context/LanguageContext';
import { useQuote } from '../context/QuoteContext';
import { useSiteData } from '../context/SiteDataContext';
import { buildWhatsAppHref, submitQuoteInquiry } from '../lib/supabase';
import { Phone, Mail, MapPin, Clock, MessageCircle, Calculator, CheckCircle2 } from 'lucide-react';

export interface ContactFormData {
    name: string;
    company: string;
    email: string;
    phone: string;
    projectType: string;
    message: string;
}

export interface ContactSubmissionOptions {
    formState: ContactFormData;
    language: 'en' | 'ar';
    contactInfo: {
        whatsapp: string;
        phone: string;
    };
    submitInquiry?: typeof submitQuoteInquiry;
    openTarget?: (url: string) => boolean | void;
}

export interface ContactSubmissionResult {
    ok: boolean;
    error?: string;
    openedChannel?: 'whatsapp';
    targetUrl?: string;
    popupBlocked?: boolean;
    savedToDb?: boolean;
}

const FALLBACK_WHATSAPP = '+201222522624';

function formatContactMessageText(formState: ContactFormData, language: 'en' | 'ar'): string {
    if (language === 'en') {
        return (
            `*New Website Contact Inquiry - Kanana Roof*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `👤 *Name:* ${formState.name.trim()}\n` +
            `🏢 *Company:* ${formState.company.trim() || '-'}\n` +
            `📞 *Phone:* ${formState.phone.trim()}\n` +
            `✉️ *Email:* ${formState.email.trim() || '-'}\n` +
            `🏗️ *Project Type:* ${formState.projectType}\n` +
            `📝 *Message:* ${formState.message.trim()}\n` +
            `━━━━━━━━━━━━━━━━━━━━`
        );
    }

    return (
        `*رسالة جديدة عبر نموذج اتصل بنا بالموقع*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *الاسم:* ${formState.name.trim()}\n` +
        `🏢 *الشركة:* ${formState.company.trim() || '-'}\n` +
        `📞 *الهاتف:* ${formState.phone.trim()}\n` +
        `✉️ *البريد:* ${formState.email.trim() || '-'}\n` +
        `🏗️ *نوع المشروع:* ${formState.projectType}\n` +
        `📝 *الرسالة:* ${formState.message.trim()}\n` +
        `━━━━━━━━━━━━━━━━━━━━`
    );
}

function defaultOpenWhatsApp(url: string): boolean {
    if (typeof window === 'undefined') return false;
    return window.open(url, '_blank', 'noopener,noreferrer') !== null;
}

/**
 * Validates required contact fields, opens the normalized WhatsApp link synchronously before
 * awaiting Supabase persistence (non-blocking on failure/timeout), and surfaces popup status.
 */
// eslint-disable-next-line react-refresh/only-export-components
export async function executeContactSubmission(
    options: ContactSubmissionOptions,
): Promise<ContactSubmissionResult> {
    const {
        formState,
        language,
        contactInfo,
        submitInquiry = submitQuoteInquiry,
        openTarget = defaultOpenWhatsApp,
    } = options;

    const trimmedName = formState.name.trim();
    const trimmedPhone = formState.phone.trim();
    const trimmedMessage = formState.message.trim();

    if (!trimmedName) {
        return {
            ok: false,
            error: language === 'ar' ? 'يرجى إدخال الاسم.' : 'Please enter your name.',
        };
    }
    if (!trimmedPhone) {
        return {
            ok: false,
            error: language === 'ar' ? 'يرجى إدخال رقم الهاتف.' : 'Please enter your phone number.',
        };
    }
    if (!trimmedMessage) {
        return {
            ok: false,
            error:
                language === 'ar'
                    ? 'يرجى كتابة الرسالة أو تفاصيل الطلب.'
                    : 'Please enter your message or inquiry details.',
        };
    }

    const msgText = formatContactMessageText(formState, language);
    const rawWa = contactInfo.whatsapp || contactInfo.phone || FALLBACK_WHATSAPP;
    const targetUrl =
        buildWhatsAppHref(rawWa, msgText) || buildWhatsAppHref(FALLBACK_WHATSAPP, msgText);

    let inquiryPromise: Promise<{ ok: boolean; error?: string }>;
    try {
        inquiryPromise = submitInquiry({
            source: 'contact_form',
            name: trimmedName,
            company: formState.company.trim() || null,
            phone: trimmedPhone,
            whatsapp: trimmedPhone || null,
            email: formState.email.trim() || null,
            project_type: formState.projectType || null,
            notes: trimmedMessage,
        }).catch(() => ({ ok: false }));
    } catch {
        inquiryPromise = Promise.resolve({ ok: false });
    }

    const popupBlocked = openTarget(targetUrl) === false;
    const dbRes = await inquiryPromise;
    const savedToDb = Boolean(dbRes.ok);

    return {
        ok: true,
        openedChannel: 'whatsapp',
        targetUrl,
        popupBlocked,
        savedToDb,
    };
}

function syncProjectTypeOnLanguageSwitch(
    currentValue: string,
    prevTypes: string[],
    nextTypes: string[],
): string {
    const fallback = nextTypes[0] ?? '';
    if (!currentValue) return fallback;
    const idx = prevTypes.indexOf(currentValue);
    if (idx >= 0 && nextTypes[idx]) return nextTypes[idx];
    if (nextTypes.includes(currentValue)) return currentValue;
    return prevTypes.includes(currentValue) ? fallback : currentValue;
}

const Contact: React.FC = () => {
    const { language } = useLanguage();
    const { openQuoteModal } = useQuote();
    const { data } = useSiteData();
    const text = data[language];
    const formLabels = text.contact.form;
    const info = text.contact.info;
    const projectTypes = text.quote.projectTypes;

    const [formState, setFormState] = useState<ContactFormData>({
        name: '',
        company: '',
        email: '',
        phone: '',
        projectType: projectTypes[0] ?? '',
        message: ''
    });

    const [prevProjectTypes, setPrevProjectTypes] = useState(projectTypes);
    const [submittedInfo, setSubmittedInfo] = useState<{
        targetUrl: string;
        popupBlocked: boolean;
    } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [validationError, setValidationError] = useState<string | null>(null);

    if (projectTypes !== prevProjectTypes) {
        const previous = prevProjectTypes;
        setPrevProjectTypes(projectTypes);
        setFormState((prev) => ({
            ...prev,
            projectType: syncProjectTypeOnLanguageSwitch(prev.projectType, previous, projectTypes),
        }));
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        if (validationError) setValidationError(null);
        setFormState(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        setValidationError(null);
        setIsSubmitting(true);

        try {
            const result = await executeContactSubmission({
                formState,
                language,
                contactInfo: {
                    whatsapp: info.whatsapp,
                    phone: info.phone,
                },
            });

            if (!result.ok) {
                setValidationError(
                    result.error ??
                        (language === 'ar'
                            ? 'يرجى استكمال الحقول المطلوبة.'
                            : 'Please complete all required fields.'),
                );
                return;
            }

            setSubmittedInfo({
                targetUrl: result.targetUrl ?? '',
                popupBlocked: Boolean(result.popupBlocked),
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const directWhatsAppHref = buildWhatsAppHref(
        info.whatsapp || info.phone || FALLBACK_WHATSAPP,
        language === 'ar' ? 'السلام عليكم، أود التواصل مع إدارة مبيعات كنانة رووف' : 'Hello, inquiring about Kanana Roof UPVC Sheets',
    );

    const websiteHref = info.website
        ? /^https?:\/\//i.test(info.website)
            ? info.website
            : `https://${info.website}`
        : '';

    return (
        <div>
            <SEO lang={language} page="contact" />

            {/* Header */}
            <section className="bg-gradient-to-r from-terracotta-600 to-terracotta-500 py-16 text-white text-center">
                <div className="container mx-auto px-4 max-w-4xl">
                    <span className="text-xs font-bold uppercase tracking-wider bg-white/10 px-3 py-1 rounded-full inline-block mb-3">
                        {text.companyOfficialName}
                    </span>
                    <h1 className="text-3xl md:text-5xl font-extrabold mb-4">{text.contact.title}</h1>
                    <p className="text-lg md:text-xl opacity-90">{text.contact.subtitle}</p>
                </div>
            </section>

            <section className="py-20 bg-industrial-light">
                <div className="container mx-auto px-4 max-w-6xl">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">

                        {/* Contact Info & Working Hours */}
                        <div className="flex flex-col gap-8">
                            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                                <h3 className="text-2xl font-bold text-terracotta-600 mb-6 border-b pb-4">
                                    {language === 'en' ? 'Factory & Office Details' : 'بيانات المصنع والتواصل المباشر'}
                                </h3>

                                <div className="flex flex-col gap-6">
                                    <div className="flex items-start gap-4">
                                        <div className="bg-terracotta-50 p-3 rounded-xl text-terracotta-600 shrink-0">
                                            <MapPin size={24} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">{language === 'en' ? 'Factory Address' : 'عنوان المصنع'}</h4>
                                            <p className="text-gray-600 text-sm leading-relaxed">{info.address}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4">
                                        <div className="bg-terracotta-50 p-3 rounded-xl text-terracotta-600 shrink-0">
                                            <Phone size={24} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">{language === 'en' ? 'Official Phone' : 'الهاتف الرسمي'}</h4>
                                            <a href={`tel:${info.phone}`} className="text-terracotta-600 font-mono font-bold hover:underline" dir="ltr">
                                                {info.displayPhone}
                                            </a>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4">
                                        <div className="bg-terracotta-50 p-3 rounded-xl text-terracotta-600 shrink-0">
                                            <Clock size={24} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">{language === 'en' ? 'Working Hours' : 'مواعيد العمل الرسمية'}</h4>
                                            <p className="text-gray-600 text-sm">{info.workingHours}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4">
                                        <div className="bg-terracotta-50 p-3 rounded-xl text-terracotta-600 shrink-0">
                                            <Mail size={24} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">{language === 'en' ? 'Email Address' : 'البريد الإلكتروني'}</h4>
                                            <a href={`mailto:${info.email}`} className="text-gray-600 hover:text-terracotta-600 text-sm">
                                                {info.email}
                                            </a>
                                        </div>
                                    </div>

                                    {/* Website */}
                                    {info.website && (
                                    <div className="flex items-center gap-4">
                                        <div className="bg-terracotta-50 p-3 rounded-xl text-terracotta-600 shrink-0">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">{language === 'en' ? 'Official Website' : 'الموقع الرسمي'}</h4>
                                            <a href={websiteHref} target="_blank" rel="noreferrer" className="text-terracotta-600 hover:underline text-sm font-medium" dir="ltr">
                                                {info.website}
                                            </a>
                                        </div>
                                    </div>
                                    )}
                                </div>

                                <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
                                    <a
                                        href={directWhatsAppHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex-1 inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold py-3 px-4 rounded-xl shadow-md transition-all text-sm"
                                    >
                                        <MessageCircle size={18} />
                                        <span>{language === 'ar' ? 'واتساب مباشر' : 'WhatsApp Chat'}</span>
                                    </a>

                                    <button
                                        type="button"
                                        onClick={() => openQuoteModal()}
                                        className="flex-1 inline-flex items-center justify-center gap-2 bg-terracotta-600 hover:bg-terracotta-700 text-white font-bold py-3 px-4 rounded-xl shadow-md transition-all text-sm"
                                    >
                                        <Calculator size={18} />
                                        <span>{text.nav.quote}</span>
                                    </button>
                                </div>
                            </div>

                            {/* Google Map Box */}
                            <div className="bg-white p-2 rounded-2xl shadow-sm h-72 overflow-hidden border border-gray-100 relative">
                                <iframe
                                    src={text.googleMapsEmbedUrl}
                                    width="100%"
                                    height="100%"
                                    style={{ border: 0 }}
                                    allowFullScreen={true}
                                    loading="lazy"
                                    title="Kanana Roof Location in Sadat City"
                                    className="w-full h-full rounded-xl"
                                ></iframe>
                            </div>
                        </div>

                        {/* Interactive Message Form */}
                        <div className="bg-white p-8 md:p-10 rounded-2xl shadow-lg border-t-8 border-terracotta-500">
                            <h3 className="text-2xl font-bold mb-2 text-gray-800">
                                {language === 'en' ? 'Send an Inquiry' : 'أرسل استفسارك مباشرة'}
                            </h3>
                            <p className="text-gray-500 text-sm mb-6">
                                {language === 'en' ? 'Our technical sales team will reply swiftly.' : 'فريق المبيعات الفنية سيتواصل معك للإجابة عن كافة التفاصيل.'}
                            </p>

                            {submittedInfo ? (
                                <div className="p-8 text-center space-y-4 bg-green-50 rounded-xl border border-green-200">
                                    <CheckCircle2 size={48} className="text-green-600 mx-auto" />
                                    <h4 className="text-xl font-bold text-gray-900">
                                        {language === 'ar' ? 'تم تجهيز وإرسال الرسالة!' : 'Message Prepared & Sent!'}
                                    </h4>
                                    <p className="text-gray-600 text-sm">
                                        {language === 'ar' ? 'شكراً لتواصلك معنا، تم فتح المحادثة المباشرة وسنرد عليك فوراً.' : 'Thank you for reaching out. We will get back to you shortly.'}
                                    </p>
                                    {submittedInfo.popupBlocked && (
                                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium">
                                            {language === 'ar'
                                                ? 'تم حظر النافذة المنبثقة بواسطة المتصفح. اضغط على الزر أدناه لفتح واتساب مباشرة.'
                                                : 'Your browser blocked the automatic popup. Click the button below to open WhatsApp directly.'}
                                        </div>
                                    )}
                                    <div className="flex flex-col sm:flex-row gap-3 justify-center items-center pt-2">
                                        {submittedInfo.targetUrl && (
                                            <a
                                                href={submittedInfo.targetUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
                                            >
                                                <MessageCircle size={18} />
                                                <span>{language === 'ar' ? 'فتح واتساب الآن' : 'Open WhatsApp Now'}</span>
                                            </a>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setSubmittedInfo(null)}
                                            className="text-terracotta-600 font-bold text-sm underline px-3 py-2"
                                        >
                                            {language === 'ar' ? 'إرسال رسالة أخرى' : 'Send another message'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                                    {validationError && (
                                        <div
                                            role="alert"
                                            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold"
                                        >
                                            {validationError}
                                        </div>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">{formLabels.name} *</label>
                                            <input 
                                                type="text" 
                                                required
                                                name="name"
                                                value={formState.name}
                                                onChange={handleChange}
                                                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none" 
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">{formLabels.company}</label>
                                            <input 
                                                type="text" 
                                                name="company"
                                                value={formState.company}
                                                onChange={handleChange}
                                                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none" 
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">{formLabels.phone} *</label>
                                            <input 
                                                type="tel" 
                                                required
                                                dir="ltr"
                                                name="phone"
                                                value={formState.phone}
                                                onChange={handleChange}
                                                placeholder="01222522624"
                                                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none text-left" 
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">{formLabels.email}</label>
                                            <input 
                                                type="email" 
                                                name="email"
                                                value={formState.email}
                                                onChange={handleChange}
                                                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none" 
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 mb-1">{formLabels.projectType}</label>
                                        <select
                                            name="projectType"
                                            value={formState.projectType}
                                            onChange={handleChange}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none bg-white"
                                        >
                                            {projectTypes.map((pt, i) => (
                                                <option key={i} value={pt}>{pt}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 mb-1">{formLabels.message} *</label>
                                        <textarea 
                                            required
                                            rows={4} 
                                            name="message"
                                            value={formState.message}
                                            onChange={handleChange}
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:border-terracotta-500 focus:ring-2 focus:ring-terracotta-200 outline-none"
                                        />
                                    </div>

                                    <button 
                                        type="submit" 
                                        disabled={isSubmitting}
                                        className="bg-terracotta-600 text-white font-bold py-3.5 rounded-xl hover:bg-terracotta-700 disabled:opacity-60 transition-colors shadow-lg shadow-terracotta-600/30 flex items-center justify-center gap-2"
                                    >
                                        <MessageCircle size={20} />
                                        <span>{isSubmitting ? text.quote.submitting : formLabels.submit}</span>
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default Contact;
