import React from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import { EXPO_MAP_URL, isExpoNoticeActive } from '../data/expo';

interface ExpoBannerProps {
    language: 'en' | 'ar';
    now?: Date;
}

const ExpoBanner: React.FC<ExpoBannerProps> = ({ language, now }) => {
    if (!isExpoNoticeActive(now)) return null;
    const isArabic = language === 'ar';

    return (
        <aside
            aria-label={isArabic ? 'معرض AFROPLAST 2027' : 'AFROPLAST 2027 exhibition'}
            className="bg-[#0F2942] text-white border-b-2 border-terracotta-500"
        >
            <div className="container mx-auto px-4 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-center text-sm">
                <span className="font-bold">
                    {isArabic ? 'زورونا في معرض ' : 'Meet us at '}
                    <bdi className="text-terracotta-300">AFROPLAST 2027</bdi>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={15} className="text-terracotta-300 shrink-0" aria-hidden="true" />
                    {isArabic ? 'من 9 إلى 12 يناير' : '9 to 12 January'}
                </span>
                <span className="font-bold bg-terracotta-600 rounded-md px-2.5 py-0.5">
                    {isArabic ? 'قاعة 1 · جناح ' : 'Hall 1 · Booth '}
                    <bdi>1C7</bdi>
                </span>
                <a
                    href={EXPO_MAP_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 py-1 underline underline-offset-4 decoration-white/40 hover:decoration-white"
                >
                    <MapPin size={15} className="text-terracotta-300 shrink-0" aria-hidden="true" />
                    {isArabic ? 'مركز مصر للمعارض الدولية' : 'Egypt International Exhibition Center'}
                </a>
            </div>
        </aside>
    );
};

export default ExpoBanner;
