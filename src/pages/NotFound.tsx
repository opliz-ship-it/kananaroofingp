import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Calculator, Home as HomeIcon, Images } from 'lucide-react';
import Link from '../components/Link';
import { useLanguage } from '../context/LanguageContext';
import { useQuote } from '../context/QuoteContext';
import { NOT_FOUND_TITLE } from '../data/pageMeta';

const NotFound: React.FC = () => {
    const { language } = useLanguage();
    const { openQuoteModal } = useQuote();
    const isArabic = language === 'ar';

    return (
        <section data-testid="not-found" className="bg-industrial-light py-20 sm:py-28 px-4">
            <Helmet>
                <html lang={language} dir={isArabic ? 'rtl' : 'ltr'} />
                <title>{NOT_FOUND_TITLE[language]}</title>
                <meta name="robots" content="noindex" />
            </Helmet>
            <div className="max-w-2xl mx-auto text-center">
                {/* A roof with one sheet missing */}
                <svg viewBox="0 0 240 96" className="w-56 mx-auto mb-8" aria-hidden="true">
                    {[0, 1, 2, 3, 4, 5].map((i) =>
                        i === 3 ? (
                            <rect key={i} x={i * 40 + 2} y="14" width="36" height="68" rx="3" fill="none" stroke="#9CA3AF" strokeWidth="2" strokeDasharray="6 5" />
                        ) : (
                            <g key={i}>
                                <rect x={i * 40 + 2} y="14" width="36" height="68" rx="3" fill="#C65D47" />
                                <rect x={i * 40 + 14} y="14" width="4" height="68" fill="#A34836" />
                                <rect x={i * 40 + 26} y="14" width="4" height="68" fill="#A34836" />
                            </g>
                        ),
                    )}
                </svg>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-industrial-gray mb-4">
                    {isArabic ? 'هذه الصفحة غير موجودة' : 'This page does not exist'}
                </h1>
                <p className="text-gray-600 text-base sm:text-lg leading-relaxed mb-10">
                    {isArabic
                        ? 'قد يكون الرابط قديماً أو مكتوباً بشكل خاطئ. اختر من هنا ما تبحث عنه.'
                        : 'The link may be old or mistyped. Pick what you were looking for.'}
                </p>
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
                    <Link
                        to="/"
                        className="inline-flex items-center justify-center gap-2 bg-terracotta-600 hover:bg-terracotta-700 text-white font-bold px-7 py-3.5 rounded-xl transition-colors"
                    >
                        <HomeIcon size={18} />
                        <span>{isArabic ? 'الصفحة الرئيسية' : 'Home page'}</span>
                    </Link>
                    <Link
                        to="/projects"
                        className="inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-100 border border-gray-200 text-industrial-gray font-bold px-7 py-3.5 rounded-xl transition-colors"
                    >
                        <Images size={18} className="text-terracotta-600" />
                        <span>{isArabic ? 'مشاريعنا' : 'Our projects'}</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => openQuoteModal()}
                        className="inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-100 border border-gray-200 text-industrial-gray font-bold px-7 py-3.5 rounded-xl transition-colors cursor-pointer"
                    >
                        <Calculator size={18} className="text-terracotta-600" />
                        <span>{isArabic ? 'اطلب عرض سعر' : 'Request a quote'}</span>
                    </button>
                </div>
            </div>
        </section>
    );
};

export default NotFound;
