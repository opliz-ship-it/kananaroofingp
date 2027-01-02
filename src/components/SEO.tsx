import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useSiteData } from '../context/SiteDataContext';
import { DEFAULT_OG_IMAGE, LOGO_URL, PAGE_METADATA, pageUrl, SITE_ORIGIN, type PageLang, type SEOPage } from '../data/pageMeta';

interface SEOProps {
    lang: PageLang;
    page?: SEOPage;
}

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

    const canonicalUrl = pageUrl(lang, page);
    const arUrl = pageUrl('ar', page);
    const enUrl = pageUrl('en', page);
    const ogImageUrl = toAbsoluteOgImageUrl(site.media.og_image);

    const schemaData = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "additionalType": "https://schema.org/ManufacturingBusiness",
        "name": site.companyName,
        "alternateName": ["كنانة رووف", "Kanana Roof", "ألواح كنانة رووف", "Kanana Roofing"],
        "url": SITE_ORIGIN,
        "logo": LOGO_URL,
        "image": ogImageUrl,
        "telephone": site.contact.info.phone,
        "email": site.contact.info.email,
        "description": "Manufacturer and supplier of 100% virgin, recycle-free single-body UPVC (with ASA surface protection) and Polycarbonate roofing sheets with 10-year warranty for industrial hangars, factories, warehouses, and farms.",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": site.contact.info.address || "5th Industrial Zone",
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
            <meta property="og:type" content="website" />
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
