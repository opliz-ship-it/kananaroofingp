import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useSiteData } from '../context/SiteDataContext';

export type SEOPage = 'home' | 'about' | 'services' | 'projects' | 'contact';

interface SEOProps {
    lang: 'en' | 'ar';
    page?: SEOPage;
}

interface PageMetaEntry {
    title: string;
    description: string;
    keywords?: string;
}

const SITE_ORIGIN = 'https://kananaroof.com';
const DEFAULT_OG_IMAGE = 'https://kananaroof.com/logo.png';

const PAGE_METADATA: Record<SEOPage, Record<'en' | 'ar', PageMetaEntry>> = {
    home: {
        en: {
            title: "Kanana Roof | UPVC Sheets Manufacturing & Supply Egypt",
            description: "Official manufacturer of 100% virgin, recycle-free single-body UPVC & Polycarbonate roofing sheets engineered with an ASA anti-weathering surface shield. Factory in 5th Industrial Zone, Plot 115, Sadat City, Egypt. 10-Year Warranty.",
            keywords: "Kanana Roof, UPVC Roofing Sheets Egypt, Kanana Roofing, Corrugated plastic roof sheets, UPVC manufacturer Sadat City, Factory roofing alternatives, ASA roofing tiles Egypt"
        },
        ar: {
            title: "كنانة رووف | مصنع ألواح UPVC للأسقف وبديل الصاج المعرج - مدينة السادات",
            description: "المصنع الرسمي لإنتاج وتوريد ألواح UPVC المصبوبة من خام بيور 100% خالٍ من الريسيكل مع غلاف حماية سطحي ASA وألواح البولي كربونايت المعزولة حرارياً بضمان 10 سنوات. المنطقة الصناعية الخامسة، قطعة 115، مدينة السادات."
        }
    },
    about: {
        en: {
            title: "About Us | Kanana Roof — Sadat City UPVC Manufacturer",
            description: "Learn about Kanana Roof in 5th Industrial Zone, Plot 115, Sadat City — Egyptian manufacturer of 100% virgin single-body UPVC with ASA surface protection and Polycarbonate roofing sheets."
        },
        ar: {
            title: "من نحن | كنانة رووف — مصنع ألواح UPVC بالمنطقة الصناعية الخامسة بالسادات",
            description: "تعرف على مصنع كنانة رووف في المنطقة الصناعية الخامسة، قطعة 115، مدينة السادات المتخصص في إنتاج ألواح UPVC من خام بيور 100% خالٍ من الريسيكل مع غلاف حماية ASA وبضمان 10 سنوات."
        }
    },
    services: {
        en: {
            title: "Services & Engineering Support | Kanana Roof",
            description: "UPVC & Polycarbonate roofing sheet manufacturing with custom cut lengths up to 12m, nationwide logistics across Egypt, BOQ calculation, and technical purlin guidance."
        },
        ar: {
            title: "خدماتنا والدعم الهندسي | كنانة رووف",
            description: "تصنيع وتوريد ألواح UPVC والبولي كربونايت بأطوال مخصصة حتى 12 متراً، شحن لجميع محافظات مصر، حساب الكميات، واستشارات هندسية متكاملة."
        }
    },
    projects: {
        en: {
            title: "Executed Projects Gallery | Kanana Roof",
            description: "Explore Kanana Roof installations across industrial hangars, poultry farms, logistics warehouses, canopies, and factory UPVC & ASA roofing profiles across Egypt."
        },
        ar: {
            title: "معرض المشاريع المنفذة | كنانة رووف",
            description: "تصفح مشاريع كنانة رووف المنفذة في المصانع، الهناجر، مزارع الدواجن، المستودعات اللوجستية، والمظلات بألواح UPVC المعزولة بضمان 10 سنوات."
        }
    },
    contact: {
        en: {
            title: "Contact Factory & Request Quote | Kanana Roof",
            description: "Contact Kanana Roof factory in 5th Industrial Zone, Plot 115, Sadat City, Menoufia for UPVC roofing quotes, factory visits, and technical inquiries."
        },
        ar: {
            title: "تواصل معنا واطلب عرض سعر | كنانة رووف",
            description: "تواصل مع مصنع كنانة رووف في المنطقة الصناعية الخامسة، قطعة 115، مدينة السادات لطلبات عروض الأسعار وزيارات المصنع والاستفسارات الفنية."
        }
    }
};

function toAbsoluteOgImageUrl(raw: string | undefined): string {
    if (!raw || !raw.trim()) return DEFAULT_OG_IMAGE;
    const trimmed = raw.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return `${SITE_ORIGIN}${trimmed}`;
    return DEFAULT_OG_IMAGE;
}

const SEO: React.FC<SEOProps> = ({ lang, page = 'home' }) => {
    const { data } = useSiteData();
    const site = data[lang];
    const isArabic = lang === 'ar';
    const currentMeta = PAGE_METADATA[page][lang];

    const pageSuffix = page === 'home' ? '' : `/${page}`;
    const canonicalUrl = `${SITE_ORIGIN}/${lang}${pageSuffix}`;
    const arUrl = `${SITE_ORIGIN}/ar${pageSuffix}`;
    const enUrl = `${SITE_ORIGIN}/en${pageSuffix}`;
    const ogImageUrl = toAbsoluteOgImageUrl(site.media.og_image);

    const schemaData = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "additionalType": "https://schema.org/ManufacturingBusiness",
        "name": site.companyName,
        "alternateName": ["كنانة رووف", "Kanana Roof", "ألواح كنانة رووف", "Kanana Roofing"],
        "url": SITE_ORIGIN,
        "logo": ogImageUrl,
        "image": ogImageUrl,
        "telephone": site.contact.info.phone,
        "email": site.contact.info.email,
        "description": "Manufacturer and supplier of 100% virgin, recycle-free single-body UPVC (with ASA surface protection) and Polycarbonate roofing sheets with 10-year warranty for industrial hangars, factories, warehouses, and farms.",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": site.contact.info.address || "5th Industrial Zone, Plot 115",
            "addressLocality": "Sadat City",
            "addressRegion": "Menoufia",
            "addressCountry": "EG"
        },
        "geo": {
            "@type": "GeoCoordinates",
            "latitude": "30.387001",
            "longitude": "30.562778"
        },
        "hasMap": site.contact.info.googleMapsUrl,
        "openingHoursSpecification": [
            {
                "@type": "OpeningHoursSpecification",
                "dayOfWeek": ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
                "opens": "08:00",
                "closes": "17:00"
            }
        ],
        "priceRange": "$$",
        "areaServed": [
            {
                "@type": "Country",
                "name": "Egypt"
            },
            {
                "@type": "AdministrativeArea",
                "name": "Middle East & Africa"
            }
        ],
        "sameAs": [
            site.social.facebookUrl,
            site.social.xUrl,
            site.social.instagramUrl
        ].filter(Boolean)
    };

    return (
        <Helmet>
            <html lang={lang} dir={isArabic ? 'rtl' : 'ltr'} />
            <title>{currentMeta.title}</title>
            <meta name="description" content={currentMeta.description} />
            {!isArabic && currentMeta.keywords && (
                <meta name="keywords" content={currentMeta.keywords} />
            )}
            <link rel="canonical" href={canonicalUrl} />

            {/* Open Graph / Facebook */}
            <meta property="og:type" content="business.business" />
            <meta property="og:title" content={currentMeta.title} />
            <meta property="og:description" content={currentMeta.description} />
            <meta property="og:url" content={canonicalUrl} />
            <meta property="og:image" content={ogImageUrl} />
            <meta property="og:site_name" content={site.companyName} />

            {/* Twitter Card */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={currentMeta.title} />
            <meta name="twitter:description" content={currentMeta.description} />
            <meta name="twitter:image" content={ogImageUrl} />

            {/* Hreflang Tags */}
            <link rel="alternate" hrefLang="ar-EG" href={arUrl} />
            <link rel="alternate" hrefLang="en" href={enUrl} />
            <link rel="alternate" hrefLang="x-default" href={arUrl} />

            {/* Structured Data (Google Maps & Search Sync) */}
            <script type="application/ld+json">
                {JSON.stringify(schemaData)}
            </script>
        </Helmet>
    );
};

export default SEO;
