import heroBg from '../assets/hero-bg.jpg';
import logo from '../assets/logo.png';
import logoJpg from '../assets/logo.jpg';
import project1 from '../assets/project1.jpg';
import project2 from '../assets/project2.jpg';
import project3 from '../assets/project3.jpg';
import project4 from '../assets/project4.jpg';
import project5 from '../assets/project5.jpg';
import project6 from '../assets/project6.jpg';
import project7 from '../assets/project7.jpg';
import project8 from '../assets/project8.jpg';
import project9 from '../assets/project9.jpg';
import project10 from '../assets/project10.jpg';
import project11 from '../assets/project11.jpg';
import project12 from '../assets/project12.jpg';
import project13 from '../assets/project13.jpg';
import project14 from '../assets/project14.jpg';
import project15 from '../assets/project15.jpg';
import project16 from '../assets/project16.jpg';
import project17 from '../assets/project17.jpg';
import {
  isValidHttpUrl,
  type FaqItemRow,
  type ProductOptionItem,
  type ProjectRow,
  type RoofColorRow,
  type RoofSpecRow,
  type ThicknessOptionItem,
} from '../lib/supabase';
import { content } from './content';

export const ASSET_MAP: Record<string, string> = {
  'asset:heroBg': heroBg,
  'asset:logo': logo,
  'asset:logoJpg': logoJpg,
  'asset:project1': project1,
  'asset:project2': project2,
  'asset:project3': project3,
  'asset:project4': project4,
  'asset:project5': project5,
  'asset:project6': project6,
  'asset:project7': project7,
  'asset:project8': project8,
  'asset:project9': project9,
  'asset:project10': project10,
  'asset:project11': project11,
  'asset:project12': project12,
  'asset:project13': project13,
  'asset:project14': project14,
  'asset:project15': project15,
  'asset:project16': project16,
  'asset:project17': project17,
};

const BUNDLED_ASSET_URLS = new Set(Object.values(ASSET_MAP));

/**
 * Resolves bundled `asset:` keys to Vite URLs and passes safe HTTP(S) or root-relative paths.
 */
export function resolveAssetUrl(urlOrAssetKey: string, fallback = ''): string {
  if (typeof urlOrAssetKey !== 'string') return fallback;
  const trimmed = urlOrAssetKey.trim();
  if (!trimmed) return fallback;

  if (Object.prototype.hasOwnProperty.call(ASSET_MAP, trimmed)) {
    return ASSET_MAP[trimmed];
  }
  if (BUNDLED_ASSET_URLS.has(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !/[\r\n\0]/.test(trimmed)) {
    return trimmed;
  }
  if (isValidHttpUrl(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export const staticProjects: ProjectRow[] = [
  {
    id: 'static-10',
    slug: 'static-10',
    category: 'hangars',
    title_ar: 'مجمع مصانع عملاق - تغطية ألواح كنانة الحمراء',
    title_en: 'Mega Factory Complex — Terracotta UPVC Roofing',
    tag_ar: 'ألواح UPVC سماكة 2.5 مم معالجة ASA',
    tag_en: '2.5mm Heavy-Duty ASA UPVC',
    location_ar: 'المنطقة الصناعية - السادات',
    location_en: 'Sadat City Industrial Zone',
    description_ar:
      'تغطية جمالونات مصنع صناعي متكامل بمساحة تتجاوز 4,500 م² بألواح كنانة المقاومة للأحماض والعوامل الجوية.',
    description_en:
      'Complete industrial roofing spanning over 4,500 sqm with chemical and weather resistant Kanana UPVC sheets.',
    image_url: 'asset:project10',
    is_featured: true,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'static-2',
    slug: 'static-2',
    category: 'farms',
    title_ar: 'مزرعة دواجن كبرى - عزل حراري وصوتي ثلاثي',
    title_en: 'Commercial Poultry Farm — Triple Thermal Insulation',
    tag_ar: 'خفض درجات الحرارة حتى 10 درجات مئوية',
    tag_en: 'Cuts Heat by 10°C — 28 dB Sound Absorption',
    location_ar: 'طريق مصر إسكندرية الصحراوي',
    location_en: 'Cairo-Alexandria Desert Road',
    description_ar:
      'عزل كامل لحظائر الدواجن لحماية القطيع من الإجهاد الحراري مع عزل صوتي للأمطار والرياح لزيادة إنتاجية المزرعة.',
    description_en:
      'Full thermal and acoustic insulation protecting poultry from heat stress and severe rain noise.',
    image_url: 'asset:project2',
    is_featured: false,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'static-11',
    slug: 'static-11',
    category: 'farms',
    title_ar: 'مزرعة نموذجية - هناجر إنتاج داجني وحيواني',
    title_en: 'Modern Poultry & Livestock Agricultural Hangars',
    tag_ar: 'مقاومة 100% لأبخرة الأمونيا والرطوبة',
    tag_en: '100% Immune to Ammonia & Moisture',
    location_ar: 'محافظة البحيرة - النوبارية',
    location_en: 'Nubaria, Beheira',
    description_ar:
      'تركيب ألواح كنانة المقاومة لغاز الأمونيا بدون أي صدأ أو تآكل مع إضاءة وعزل متكاملين.',
    description_en:
      'Installation of Kanana ammonia-immune sheets providing zero rust and superior interior climate.',
    image_url: 'asset:project11',
    is_featured: false,
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'static-1',
    slug: 'static-1',
    category: 'hangars',
    title_ar: 'مصنع أسمدة وكيماويات - مقاومة التآكل والأحماض',
    title_en: 'Chemical & Fertilizer Plant — Full Acid Resistance',
    tag_ar: 'مقاوم للأحماض والقلويات والأملاح',
    tag_en: 'Resistant to Acids, Alkalis & Salts',
    location_ar: 'العين السخنة - المنطقة الاقتصادية',
    location_en: 'Ain Sokhna Economic Zone',
    description_ar:
      'البديل المثالي للصاج المعدني المتآكل في بيئات التصنيع الكيميائي والأسمدة ذات الانبعاثات الحارقة.',
    description_en:
      'The ultimate alternative to corroded metal sheets in harsh chemical and fertilizer manufacturing plants.',
    image_url: 'asset:project1',
    is_featured: false,
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'static-3',
    slug: 'static-3',
    category: 'warehouses',
    title_ar: 'مستودعات تخزين لوجستي كبرى',
    title_en: 'Logistics Hub & Mega Storage Warehouses',
    tag_ar: 'أطوال مخصصة حتى 12 متراً لمنع التسريب',
    tag_en: 'Custom Cut Lengths up to 12m',
    location_ar: 'مدينة العاشر من رمضان',
    location_en: '10th of Ramadan City',
    description_ar:
      'تغطية هناجر لوجستية بأطوال مخصصة حتى 12 متراً تلغي الوصلات العرضية وتضمن عدم تسريب مياه الأمطار نهائياً.',
    description_en:
      'Continuous sheet lengths up to 12 meters preventing leaks and protecting high-value stored inventory.',
    image_url: 'asset:project3',
    is_featured: false,
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'static-12',
    slug: 'static-12',
    category: 'canopies',
    title_ar: 'مظلات شحن ومستودعات تجارية ومواقف أسطول',
    title_en: 'Logistics Shade Canopy & Fleet Parking Structure',
    tag_ar: 'حماية تامة من الأشعة فوق البنفسجية ASA',
    tag_en: 'ASA UV Weathering Shield',
    location_ar: 'مدينة 6 أكتوبر',
    location_en: '6th of October City',
    description_ar:
      'مظلات واسعة بألواح UPVC زرقاء محمية بغلاف ASA السطحي المقاوم للبهتان وتغير الألوان.',
    description_en:
      'Wide-span architectural blue UPVC canopies engineered with ASA weatherable protective skin.',
    image_url: 'asset:project12',
    is_featured: false,
    is_active: true,
    sort_order: 6,
  },
  {
    id: 'static-4',
    slug: 'static-4',
    category: 'hangars',
    title_ar: 'منشأة صناعية - تغطية UPVC بالكامل',
    title_en: 'Industrial Facility UPVC Complete Enclosure',
    tag_ar: 'متانة عالية ضد الصدمات والرياح',
    tag_en: 'High Impact & Wind Load Resistance',
    location_ar: 'مدينة السادات - المنوفية',
    location_en: 'Sadat City Industrial Park',
    description_ar:
      'سقف UPVC من خام بيور 100% خالٍ من الريسيكل مع غلاف حماية ASA، يجمع بين المتانة الميكانيكية العالية والعزل الكهربائي التام لتأمين المنشآت الصناعية.',
    description_en:
      '100% virgin, recycle-free single-body UPVC roofing with an ASA surface shield combining structural durability with electrical non-conductivity.',
    image_url: 'asset:project4',
    is_featured: false,
    is_active: true,
    sort_order: 7,
  },
  {
    id: 'static-5',
    slug: 'static-5',
    category: 'farms',
    title_ar: 'حظيرة مواشي كبيرة - عزل متكامل للبيئة الحيوانية',
    title_en: 'Livestock Barn — Comprehensive Bio-Insulation',
    tag_ar: 'عزل صوتي يمنع هلع المواشي أثناء العواصف',
    tag_en: 'Sound Dampening for Livestock Comfort',
    location_ar: 'محافظة الإسماعيلية',
    location_en: 'Ismailia Governorate',
    description_ar:
      'تغطية مزارع الأبقار والمواشي بألواح كنانة لتخفيض درجات الحرارة وكتم أصوات الرعد والأمطار لبيئة إنتاجية مثالية.',
    description_en:
      'Optimal barn climate with Kanana sheets reducing stress and maintaining livestock productivity.',
    image_url: 'asset:project5',
    is_featured: false,
    is_active: true,
    sort_order: 8,
  },
  {
    id: 'static-8',
    slug: 'static-8',
    category: 'hangars',
    title_ar: 'أعمال تركيب ألواح كنانة على الهياكل الفولاذية',
    title_en: 'On-Site UPVC Installation on Structural Steel Purlins',
    tag_ar: 'سهولة وسرعة التركيب بمسامير محكمة',
    tag_en: 'Fast & Secure Purlin Fastening',
    location_ar: 'مشروع قيد التنفيذ - مدينة السادات',
    location_en: 'Active Jobsite, Sadat City',
    description_ar:
      'لقطة حية من موقع التركيب توضح خفة وزن الألواح وتثبيتها السهل على المسافات الهندسية للمدادات.',
    description_en:
      'Real jobsite capture demonstrating lightweight handling and precise fastening to structural purlins.',
    image_url: 'asset:project8',
    is_featured: false,
    is_active: true,
    sort_order: 9,
  },
  {
    id: 'static-6',
    slug: 'static-6',
    category: 'hangars',
    title_ar: 'مشروع هنجر جمالون صناعي ضخم',
    title_en: 'Mega Industrial Steel Hangar Project',
    tag_ar: 'تصميم مخصص للبحور الإنشائية الواسعة',
    tag_en: 'Engineered for Wide-Span Steel Frames',
    location_ar: 'مدينة برج العرب الجديدة',
    location_en: 'New Borg El Arab City',
    description_ar:
      'تغطية سقف جمالون بارتفاع شاهق وبحر واسع يقلل الأحمال الميتة على الأساسات الحديدية بنسبة تصل إلى 50%.',
    description_en:
      'High-clearance hangar roof slashing dead load on structural foundations by up to 50%.',
    image_url: 'asset:project6',
    is_featured: false,
    is_active: true,
    sort_order: 10,
  },
  {
    id: 'static-7',
    slug: 'static-7',
    category: 'canopies',
    title_ar: 'كنانة رووف - سقف يعتمد عليه (اعتماد المصنع)',
    title_en: 'Kanana Roof — Certified Engineering Performance',
    tag_ar: 'ضمان رسمي موثق لمدة 10 سنوات',
    tag_en: '10-Year Documented Factory Warranty',
    location_ar: 'المصنع الرئيسي - مدينة السادات',
    location_en: 'Main Factory, Sadat City',
    description_ar:
      'شعار وهوية كنانة رووف المعبرة عن سقف يعتمد عليه في كبرى مشاريع مصر والشرق الأوسط.',
    description_en:
      'The official mark of Kanana Roof durability across prominent industrial and agricultural projects.',
    image_url: 'asset:project7',
    is_featured: false,
    is_active: true,
    sort_order: 11,
  },
  {
    id: 'static-9',
    slug: 'static-9',
    category: 'hangars',
    title_ar: 'هيكل جمالون صناعي متطور قبل استكمال التغطية',
    title_en: 'Industrial Structural Steel Framework Prior to Cladding',
    tag_ar: 'دعم فني لتحديد مسافات المدادات',
    tag_en: 'Purlin Pitch Consultation Support',
    location_ar: 'محافظة القليوبية',
    location_en: 'Qalyubia Governorate',
    description_ar:
      'تنسيق هندسي مباشر مع مهندسي الموقع لمطابقة مسافات المدادات مع سماكة ألواح UPVC المختارة.',
    description_en:
      'Direct engineering collaboration matching purlin spacing to the selected UPVC sheet thickness.',
    image_url: 'asset:project9',
    is_featured: false,
    is_active: true,
    sort_order: 12,
  },
  {
    id: 'static-13',
    slug: 'static-13',
    category: 'products',
    title_ar: 'توريد ألواح كنانة رووف المعرجة - جاهزية الشحن المباشر',
    title_en: 'Kanana Corrugated UPVC Roofing Sheets — Dispatch Ready',
    tag_ar: 'ألواح معالجة ASA - مقاومة للأشعة فوق البنفسجية',
    tag_en: 'ASA Treated - Full UV & Weather Shield',
    location_ar: 'مقر المصنع - المنطقة الصناعية الخامسة بالسادات',
    location_en: 'Factory Yard - 5th Industrial Zone, Sadat City',
    description_ar:
      'شحنات ألواح كنانة رووف الصفراء المعرجة مجهزة ومعبأة ومغلفة بأعلى معايير الأمان للتحميل المباشر إلى مواقع المشاريع.',
    description_en:
      'Bundles of yellow corrugated Kanana UPVC sheets securely palletized and inspected for direct delivery to project sites.',
    image_url: 'asset:project13',
    is_featured: false,
    is_active: true,
    sort_order: 13,
  },
  {
    id: 'static-14',
    slug: 'static-14',
    category: 'products',
    title_ar: 'إكسسوارات وقطع ألواح كنانة رووف للجمالونات وذروة السقف',
    title_en: 'Kanana UPVC Ridge Caps & Flashing Accessories',
    tag_ar: 'قطع تكميلية محكمة لمنع تسريب مياه الأمطار',
    tag_en: 'Complementary Ridge Caps for Leak-Proof Sealing',
    location_ar: 'مستودعات الإنتاج - مدينة السادات',
    location_en: 'Production Storage, Sadat City',
    description_ar:
      'تصنيع قطع الإكسسوارات والذروات وكفرات الزوايا من نفس خامة ألواح UPVC لضمان إحكام تام وعزل كامل للمياه والرياح.',
    description_en:
      'Factory-fabricated ridge caps and flashings engineered from identical UPVC resin ensuring seamless watertight integrity.',
    image_url: 'asset:project14',
    is_featured: false,
    is_active: true,
    sort_order: 14,
  },
  {
    id: 'static-15',
    slug: 'static-15',
    category: 'farms',
    title_ar: 'ألواح كنانة رووف الخضراء العازلة لمزارع الدواجن والجمالونات',
    title_en: 'Green Insulated UPVC Sheets for Poultry & Industrial Hangars',
    tag_ar: 'عزل حراري 28.5% ومقاومة تامة لغاز الأمونيا',
    tag_en: '28.5% Thermal Reduction & 100% Ammonia Immune',
    location_ar: 'خطوط إنتاج المصنع - السادات',
    location_en: 'Manufacturing Lines, Sadat City',
    description_ar:
      'ألواح UPVC خضراء مميزة ومخصصة لبيئات الإنتاج الحيواني ومزارع الدواجن والهناجر لمقاومة غازات التخمر والرطوبة المرتفعة.',
    description_en:
      'Specialized green UPVC sheets engineered for agricultural poultry farms and high-humidity environments.',
    image_url: 'asset:project15',
    is_featured: false,
    is_active: true,
    sort_order: 15,
  },
  {
    id: 'static-16',
    slug: 'static-16',
    category: 'products',
    title_ar: 'قطاع موجات وسماكات ألواح كنانة UPVC الخام البيور',
    title_en: '100% Virgin Recycle-Free UPVC Wave Profile & Thickness',
    tag_ar: 'خام بيور 100% بدون ريسيكل + حماية ASA - سماكات حتى 3.0 مم',
    tag_en: '100% Virgin Recycle-Free + ASA Shield — Up to 3.0mm',
    location_ar: 'مختبر الجودة والإنتاج - السادات',
    location_en: 'Quality & Testing Lab, Sadat City',
    description_ar:
      'مقطع دقيق يوضح تموجات اللوح وتجانس خامة الـ UPVC البيور الخالية من الريسيكل تماماً مع غلاف حماية ASA السطحي الذي يضمن المتانة والصلابة لعشرات السنوات.',
    description_en:
      'Detailed profile cross-section demonstrating corrugation depth, homogeneous recycle-free virgin UPVC density, and genuine ASA weather skin.',
    image_url: 'asset:project16',
    is_featured: false,
    is_active: true,
    sort_order: 16,
  },
  {
    id: 'static-17',
    slug: 'static-17',
    category: 'warehouses',
    title_ar: 'تجهيز وتحميل طلبيات ألواح كنانة لكبرى المشاريع الهندسية',
    title_en: 'Heavy-Duty Bundles Prepared for Major Engineering Projects',
    tag_ar: 'أطوال مخصصة حتى 12 متراً وتحميل سريع',
    tag_en: 'Custom Lengths up to 12m with Rapid Loading',
    location_ar: 'ساحة التحميل المباشر - مدينة السادات',
    location_en: 'Dispatch Yard, Sadat City',
    description_ar:
      'رصات منتجات كنانة رووف جاهزة للتوزيع لكبرى شركات المقاولات والإنشاءات الصناعية بجميع محافظات مصر.',
    description_en:
      'Fully prepared consignments of Kanana roofing sheets ready for nationwide delivery to construction contractors.',
    image_url: 'asset:project17',
    is_featured: false,
    is_active: true,
    sort_order: 17,
  },
];

export const defaultColors: RoofColorRow[] = [
  { id: 'white', code: 'white', name_ar: 'أبيض', name_en: 'White', hex_color: 'F7F8F6', is_active: true, sort_order: 1 },
  { id: 'cafe', code: 'cafe', name_ar: 'كافيه', name_en: 'Cafe', hex_color: '8B5A3C', is_active: true, sort_order: 2 },
  { id: 'dark-grey', code: 'dark-grey', name_ar: 'رمادي غامق', name_en: 'Dark Grey', hex_color: '43474D', is_active: true, sort_order: 3 },
  { id: 'light-grey', code: 'light-grey', name_ar: 'رمادي فاتح', name_en: 'Light Grey', hex_color: 'C5C9CE', is_active: true, sort_order: 4 },
  { id: 'terracotta', code: 'terracotta', name_ar: 'طوبي / قرميدي', name_en: 'Terracotta', hex_color: 'C65D47', is_active: true, sort_order: 5 },
  { id: 'orange', code: 'orange', name_ar: 'برتقالي', name_en: 'Orange', hex_color: 'EA580C', is_active: true, sort_order: 6 },
  { id: 'navy-blue', code: 'navy-blue', name_ar: 'كحلي', name_en: 'Navy Blue', hex_color: '0F3B5F', is_active: true, sort_order: 7 },
  { id: 'light-blue', code: 'light-blue', name_ar: 'أزرق فاتح', name_en: 'Light Blue', hex_color: '0089B6', is_active: true, sort_order: 8 },
];

export const defaultThicknesses: ThicknessOptionItem[] = [
  {
    id: '2.0mm',
    label_ar: content.ar.quote.thicknesses[0],
    label_en: content.en.quote.thicknesses[0],
    purlin_ar: 'مدادات ≤75 سم',
    purlin_en: 'Purlins ≤75 cm',
    is_active: true,
    sort_order: 1,
  },
  {
    id: '2.5mm',
    label_ar: content.ar.quote.thicknesses[1],
    label_en: content.en.quote.thicknesses[1],
    purlin_ar: 'مدادات ≤130 سم',
    purlin_en: 'Purlins ≤130 cm',
    is_active: true,
    sort_order: 2,
  },
  {
    id: '3.0mm',
    label_ar: content.ar.quote.thicknesses[2],
    label_en: content.en.quote.thicknesses[2],
    purlin_ar: 'مدادات ≤140 سم',
    purlin_en: 'Purlins ≤140 cm',
    is_active: true,
    sort_order: 3,
  },
];

export const defaultProducts: ProductOptionItem[] = [
  {
    id: 'upvc-trapezoidal',
    name_ar: content.ar.quote.products[0],
    name_en: content.en.quote.products[0],
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'upvc-corrugated',
    name_ar: content.ar.quote.products[1],
    name_en: content.en.quote.products[1],
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'upvc-tile-wave',
    name_ar: content.ar.quote.products[2],
    name_en: content.en.quote.products[2],
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'polycarbonate',
    name_ar: content.ar.quote.products[3],
    name_en: content.en.quote.products[3],
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'rain-gutters',
    name_ar: content.ar.quote.products[4],
    name_en: content.en.quote.products[4],
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'accessories',
    name_ar: content.ar.quote.products[5],
    name_en: content.en.quote.products[5],
    is_active: true,
    sort_order: 6,
  },
  {
    id: 'complete-system',
    name_ar: content.ar.quote.products[6],
    name_en: content.en.quote.products[6],
    is_active: true,
    sort_order: 7,
  },
];

export const defaultSpecs: RoofSpecRow[] = content.en.specs.specs.map((specEn, index) => {
  const specAr = content.ar.specs.specs[index] ?? specEn;
  return {
    id: specEn.id,
    title_ar: specAr.title,
    title_en: specEn.title,
    value_ar: specAr.value,
    value_en: specEn.value,
    desc_ar: specAr.desc,
    desc_en: specEn.desc,
    is_active: true,
    sort_order: index + 1,
  };
});

export const defaultFaqs: FaqItemRow[] = content.en.faq.items.map((faqEn, index) => {
  const faqAr = content.ar.faq.items[index] ?? faqEn;
  return {
    id: `faq-${index + 1}`,
    question_ar: faqAr.question,
    question_en: faqEn.question,
    answer_ar: faqAr.answer,
    answer_en: faqEn.answer,
    is_active: true,
    sort_order: index + 1,
  };
});
