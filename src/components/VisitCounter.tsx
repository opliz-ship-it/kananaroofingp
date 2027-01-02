import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { recordSiteVisit } from '../lib/supabase';
import { createVisitCounter } from '../utils/visitCounter';

// Reading window.localStorage can itself throw, so it is touched only inside the calls.
const countPage = createVisitCounter({
    host: window.location.hostname,
    landingPath: window.location.pathname,
    landingSearch: window.location.search,
    referrer: document.referrer,
    userAgent: navigator.userAgent,
    automated: navigator.webdriver === true,
    storage: {
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, value) => window.localStorage.setItem(key, value),
    },
    now: () => new Date(),
    send: recordSiteVisit,
});

/** Counts the public pages. It draws nothing: the figures are on the admin page only. */
const VisitCounter: React.FC = () => {
    const { pathname } = useLocation();

    useEffect(() => {
        countPage(pathname);
    }, [pathname]);

    return null;
};

export default VisitCounter;
