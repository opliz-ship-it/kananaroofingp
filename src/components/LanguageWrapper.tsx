import React, { useEffect } from 'react';
import { useParams, useNavigate, Outlet } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const PAGES_WITHOUT_LANGUAGE = new Set(['about', 'services', 'projects', 'contact']);

const LanguageWrapper: React.FC = () => {
    const { lang } = useParams<{ lang: string }>();
    const { language, setLanguage } = useLanguage();
    const navigate = useNavigate();

    useEffect(() => {
        if (lang === 'ar' || lang === 'en') {
            if (lang !== language) {
                setLanguage(lang);
            }
        } else {
            // No language in the address: add it to a page we know, otherwise say that the page does not exist.
            const page = lang && PAGES_WITHOUT_LANGUAGE.has(lang) ? lang : 'not-found';
            navigate(`/${language}/${page}`, { replace: true });
        }
    }, [lang, language, setLanguage, navigate]);

    // If the language in URL doesn't match state (during transition), keep rendering
    // or return null to prevent flash. With the effect above, it should sync quickly.

    if (lang !== 'ar' && lang !== 'en') {
        return null; // Don't render outlet if invalid, waiting for redirect
    }

    return <Outlet />;
};

export default LanguageWrapper;
