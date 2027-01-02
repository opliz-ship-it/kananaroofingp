export type SEOPage = 'home' | 'about' | 'services' | 'projects' | 'contact';
export type PageLang = 'en' | 'ar';

export interface PageMetaEntry {
    title: string;
    description: string;
    keywords?: string;
}

export const SITE_ORIGIN = 'https://kananaroof.com';
export const LOGO_URL = `${SITE_ORIGIN}/logo.png`;
// The picture WhatsApp, Facebook and X show next to a shared link. 1200 x 630.
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.jpg`;

export const PAGE_METADATA: Record<SEOPage, Record<'en' | 'ar', PageMetaEntry>> = {
    home: {
        en: {
            title: "Kanana Roof | UPVC Sheets Manufacturing & Supply Egypt",
            description: "Official manufacturer of 100% virgin, recycle-free single-body UPVC & Polycarbonate roofing sheets engineered with an ASA anti-weathering surface shield. Factory in 5th Industrial Zone, Sadat City, Egypt. 10-Year Warranty.",
            keywords: "Kanana Roof, UPVC Roofing Sheets Egypt, Kanana Roofing, Corrugated plastic roof sheets, UPVC manufacturer Sadat City, Factory roofing alternatives, ASA roofing tiles Egypt"
        },
        ar: {
            title: "كنانة رووف | مصنع ألواح UPVC للأسقف وبديل الصاج المعرج - مدينة السادات",
            description: "المصنع الرسمي لإنتاج وتوريد ألواح UPVC المصبوبة من خام بيور 100% خالٍ من الريسيكل مع غلاف حماية سطحي ASA وألواح البولي كربونايت المعزولة حرارياً بضمان 10 سنوات. المنطقة الصناعية الخامسة، مدينة السادات."
        }
    },
    about: {
        en: {
            title: "About Us | Kanana Roof — Sadat City UPVC Manufacturer",
            description: "Learn about Kanana Roof in 5th Industrial Zone, Sadat City — Egyptian manufacturer of 100% virgin single-body UPVC with ASA surface protection and Polycarbonate roofing sheets."
        },
        ar: {
            title: "من نحن | كنانة رووف — مصنع ألواح UPVC بالمنطقة الصناعية الخامسة بالسادات",
            description: "تعرف على مصنع كنانة رووف في المنطقة الصناعية الخامسة، مدينة السادات المتخصص في إنتاج ألواح UPVC من خام بيور 100% خالٍ من الريسيكل مع غلاف حماية ASA وبضمان 10 سنوات."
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
            description: "Contact Kanana Roof factory in 5th Industrial Zone, Sadat City, Menoufia for UPVC roofing quotes, factory visits, and technical inquiries."
        },
        ar: {
            title: "تواصل معنا واطلب عرض سعر | كنانة رووف",
            description: "تواصل مع مصنع كنانة رووف في المنطقة الصناعية الخامسة، مدينة السادات لطلبات عروض الأسعار وزيارات المصنع والاستفسارات الفنية."
        }
    }
};

export function pageUrl(lang: PageLang, page: SEOPage): string {
    return `${SITE_ORIGIN}/${lang}${page === 'home' ? '' : `/${page}`}`;
}

export const NOT_FOUND_TITLE: Record<PageLang, string> = {
    en: 'Page not found | Kanana Roof',
    ar: 'الصفحة غير موجودة | كنانة رووف',
};
