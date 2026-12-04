import React, { useState } from 'react';
import SEO from '../components/SEO';
import { useLanguage } from '../context/LanguageContext';
import { useQuote } from '../context/QuoteContext';
import { useSiteData } from '../context/SiteDataContext';
import { resolveAssetUrl } from '../data/staticProjects';
import type { ProjectRow } from '../lib/supabase';
import { MapPin, Calculator, Eye, X, Sparkles } from 'lucide-react';

const Projects: React.FC = () => {
    const { language } = useLanguage();
    const { openQuoteModal } = useQuote();
    const { data } = useSiteData();
    const text = data[language];
    const isRTL = language === 'ar';

    const [activeCategory, setActiveCategory] = useState<string>('all');
    const [lightboxProject, setLightboxProject] = useState<ProjectRow | null>(null);

    const rawProjects = text.projects;
    const activeProjects = activeCategory === 'all'
        ? rawProjects
        : rawProjects.filter(p => p.category === activeCategory);

    const getTitle = (proj: ProjectRow) =>
        isRTL ? (proj.title_ar || proj.title_en || 'مشروع') : (proj.title_en || proj.title_ar || 'Project');
    const getTag = (proj: ProjectRow) =>
        isRTL ? (proj.tag_ar || proj.tag_en) : (proj.tag_en || proj.tag_ar);
    const getLocation = (proj: ProjectRow) =>
        isRTL ? (proj.location_ar || proj.location_en) : (proj.location_en || proj.location_ar);
    const getDesc = (proj: ProjectRow) =>
        isRTL ? (proj.description_ar || proj.description_en || '') : (proj.description_en || proj.description_ar || '');

    return (
        <div>
            <SEO lang={language} page="projects" />
            <section className="bg-gradient-to-r from-industrial-gray via-gray-900 to-industrial-gray py-20 text-white text-center relative overflow-hidden">
                <div className="absolute inset-0 bg-terracotta-600/10 pointer-events-none"></div>
                <div className="container mx-auto px-4 relative z-10">
                    <span className="text-xs font-bold uppercase tracking-wider text-terracotta-400 bg-white/10 px-4 py-1.5 rounded-full inline-block mb-3 border border-white/10">
                        {isRTL ? 'معرض المشاريع المنفذة' : 'Completed Projects Showcase'}
                    </span>
                    <h1 className="text-4xl md:text-5xl font-extrabold mb-4">{text.projectsSection.title}</h1>
                    <p className="text-lg md:text-xl text-gray-300 max-w-2xl mx-auto">{text.projectsSection.subtitle}</p>
                </div>
            </section>

            <section className="py-20 bg-gray-50/50">
                <div className="container mx-auto px-4 max-w-7xl">
                    <p className="text-center text-gray-600 mb-10 text-lg max-w-2xl mx-auto">{text.projectsSection.desc}</p>

                    {/* Category Filter Pills */}
                    <div className="flex flex-wrap items-center justify-center gap-2.5 mb-12">
                        {[
                            { id: 'all', labelAr: `جميع المشاريع والمنتجات (${rawProjects.length})`, labelEn: `All (${rawProjects.length})` },
                            { id: 'hangars', labelAr: 'مصانع وهناجر جمالون', labelEn: 'Factories & Hangars' },
                            { id: 'farms', labelAr: 'مزارع دواجن وإنتاج حيواني', labelEn: 'Poultry & Livestock Farms' },
                            { id: 'warehouses', labelAr: 'مستودعات ولوجستيات', labelEn: 'Logistics Warehouses' },
                            { id: 'canopies', labelAr: 'مظلات وتطبيقات معمارية', labelEn: 'Canopies & Pergolas' },
                            { id: 'products', labelAr: 'ألواح وقطاعات المصنع', labelEn: 'Factory Sheets & Profiles' },
                        ].map((cat) => {
                            const isActive = activeCategory === cat.id;
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => setActiveCategory(cat.id)}
                                    className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-300 flex items-center gap-2 ${isActive
                                            ? 'bg-terracotta-600 text-white shadow-md shadow-terracotta-600/30 scale-105'
                                            : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200/80 shadow-xs'
                                        }`}
                                >
                                    <span>{language === 'ar' ? cat.labelAr : cat.labelEn}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {activeProjects.length === 0 ? (
                            <div className="col-span-full bg-white rounded-2xl border border-gray-200 p-12 text-center text-gray-500">
                                {isRTL ? 'لا توجد مشاريع في هذا التصنيف حالياً.' : 'No projects available in this category.'}
                            </div>
                        ) : (
                            activeProjects.map((proj) => {
                                const title = getTitle(proj);
                                const tag = getTag(proj);
                                const location = getLocation(proj);
                                const desc = getDesc(proj);
                                const imgSrc = resolveAssetUrl(proj.image_url);

                                return (
                                    <div
                                        key={proj.id}
                                        onClick={() => setLightboxProject(proj)}
                                        className="group relative overflow-hidden rounded-2xl shadow-md hover:shadow-2xl transition-all duration-300 cursor-pointer bg-gray-900 border border-gray-200 hover:border-terracotta-500/50 flex flex-col justify-between"
                                    >
                                        <div className="relative aspect-4/3 overflow-hidden bg-black">
                                            {imgSrc ? (
                                                <img
                                                    src={imgSrc}
                                                    alt={title}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                                                />
                                            ) : (
                                                <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-400 text-sm">
                                                    {isRTL ? 'لا توجد صورة' : 'No Image'}
                                                </div>
                                            )}

                                            {/* Tag badge */}
                                            {tag && (
                                                <div className="absolute top-3 ltr:left-3 rtl:right-3 z-10 pointer-events-none">
                                                    <span className="bg-black/60 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-md border border-white/10">
                                                        {tag}
                                                    </span>
                                                </div>
                                            )}

                                            <div className="absolute top-3 ltr:right-3 rtl:left-3 w-9 h-9 rounded-xl bg-white/90 text-gray-900 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 shadow-md z-10">
                                                <Eye size={18} className="text-terracotta-600" />
                                            </div>

                                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-5">
                                                {location && (
                                                    <span className="text-gray-300 text-xs flex items-center gap-1 mb-1">
                                                        <MapPin size={12} className="text-terracotta-400" />
                                                        <span>{location}</span>
                                                    </span>
                                                )}
                                                <h3 className="text-white text-lg font-bold group-hover:text-terracotta-300 transition-colors leading-snug">
                                                    {title}
                                                </h3>
                                            </div>
                                        </div>

                                        {desc && (
                                            <div className="p-4 bg-white border-t border-gray-100">
                                                <p className="text-gray-600 text-xs line-clamp-2 leading-relaxed">
                                                    {desc}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Bottom CTA */}
                    <div className="mt-16 text-center bg-white p-8 md:p-12 rounded-3xl border border-gray-200/80 shadow-lg max-w-3xl mx-auto space-y-4">
                        <div className="inline-flex items-center gap-2 text-terracotta-600 font-bold text-sm bg-terracotta-50 px-4 py-1.5 rounded-full">
                            <Sparkles size={16} />
                            <span>{language === 'ar' ? 'توريد وتنفيذ لكافة المحافظات' : 'Nationwide Supply & Support'}</span>
                        </div>
                        <h3 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                            {language === 'ar' ? 'هل تخطط لتغطية مصنع، مزرعة، أو هنجر قريباً؟' : 'Planning to Roof a Factory, Farm, or Warehouse Soon?'}
                        </h3>
                        <p className="text-gray-600 text-sm md:text-base max-w-xl mx-auto leading-relaxed">
                            {language === 'ar'
                                ? 'مهندسونا مستعدون لمراجعة مخططاتك الهندسية وتحديد أطوال وسماكات ألواح UPVC الأنسب لمشروعك، وتقديم عرض سعر رسمي فوري من المصنع.'
                                : 'Our technical engineers will review your drawings, specify optimal UPVC sheet lengths and purlin spans, and provide an official factory quotation.'}
                        </p>
                        <div className="pt-2">
                            <button
                                onClick={() => openQuoteModal()}
                                className="inline-flex items-center gap-2 bg-terracotta-600 hover:bg-terracotta-700 text-white font-bold px-9 py-4 rounded-xl shadow-lg shadow-terracotta-600/30 transition-all hover:scale-105"
                            >
                                <Calculator size={18} />
                                <span>{text.nav.quote}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Lightbox Preview Modal */}
            {lightboxProject && (
                <div
                    className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
                    onClick={() => setLightboxProject(null)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl relative animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setLightboxProject(null)}
                            aria-label={isRTL ? 'إغلاق المعاينة' : 'Close Preview'}
                            className="absolute top-4 ltr:right-4 rtl:left-4 z-20 w-10 h-10 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center transition-colors"
                        >
                            <X size={20} />
                        </button>

                        <div className="relative aspect-video bg-black max-h-[60vh] overflow-hidden">
                            {(() => {
                                const lightboxImg = resolveAssetUrl(lightboxProject.image_url);
                                return lightboxImg ? (
                                    <img
                                        src={lightboxImg}
                                        alt={getTitle(lightboxProject)}
                                        className="w-full h-full object-contain"
                                    />
                                ) : (
                                    <div className="w-full h-full bg-gray-900 flex items-center justify-center text-gray-400 text-sm">
                                        {isRTL ? 'لا توجد صورة' : 'No Image'}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="p-6 md:p-8">
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                                {getTag(lightboxProject) && (
                                    <span className="text-xs font-bold text-terracotta-700 bg-terracotta-50 border border-terracotta-100 px-3 py-1 rounded-md">
                                        {getTag(lightboxProject)}
                                    </span>
                                )}
                                {getLocation(lightboxProject) && (
                                    <span className="text-xs text-gray-500 flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-md">
                                        <MapPin size={12} className="text-gray-400" />
                                        <span>{getLocation(lightboxProject)}</span>
                                    </span>
                                )}
                            </div>

                            <h3 className="text-2xl font-extrabold text-gray-900 mb-2">
                                {getTitle(lightboxProject)}
                            </h3>

                            <p className="text-gray-600 text-sm md:text-base leading-relaxed mb-6">
                                {getDesc(lightboxProject)}
                            </p>

                            <div className="flex flex-wrap gap-4 pt-4 border-t border-gray-100">
                                <button
                                    onClick={() => {
                                        const projTitle = getTitle(lightboxProject);
                                        setLightboxProject(null);
                                        openQuoteModal({ product: projTitle });
                                    }}
                                    className="inline-flex items-center gap-2 bg-terracotta-600 hover:bg-terracotta-700 text-white font-bold px-7 py-3 rounded-xl transition-all shadow-md text-sm hover:scale-105"
                                >
                                    <Calculator size={18} />
                                    <span>{language === 'ar' ? 'طلب عرض سعر لمشروع مماثل' : 'Request Quote for Similar Project'}</span>
                                </button>
                                <button
                                    onClick={() => setLightboxProject(null)}
                                    className="inline-flex items-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-6 py-3 rounded-xl transition-colors text-sm"
                                >
                                    <span>{language === 'ar' ? 'إغلاق المعاينة' : 'Close Preview'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Projects;
