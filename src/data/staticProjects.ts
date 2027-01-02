import heroBg from '../assets/hero-bg.jpg';
import logo from '../assets/logo.png';
import logoJpg from '../assets/logo.jpg';
import project1 from '../assets/project1.webp';
import project2 from '../assets/project2.webp';
import project3 from '../assets/project3.webp';
import project4 from '../assets/project4.webp';
import project5 from '../assets/project5.webp';
import project6 from '../assets/project6.webp';
import project7 from '../assets/project7.webp';
import project8 from '../assets/project8.webp';
import project9 from '../assets/project9.webp';
import project10 from '../assets/project10.webp';
import project11 from '../assets/project11.webp';
import project12 from '../assets/project12.webp';
import project13 from '../assets/project13.webp';
import project14 from '../assets/project14.webp';
import project15 from '../assets/project15.webp';
import project16 from '../assets/project16.webp';
import project17 from '../assets/project17.webp';
import {
  isValidHttpUrl,
  isValidRootRelativePath,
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
  if (isValidRootRelativePath(trimmed)) {
    return trimmed;
  }
  if (isValidHttpUrl(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export const staticProjects: ProjectRow[] = [
  {
    id: 'carton-factory',
    slug: 'carton-factory',
    category: 'hangars',
    title_ar: 'مصنع كرتون بسقف بيج',
    title_en: 'Carton Factory with a Beige Roof',
    tag_ar: 'ألواح بيج',
    tag_en: 'Beige sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'سقف كامل بألواح UPVC بيج فوق مصنع كرتون، في صورة جوية بالدرون.',
    description_en: 'A full roof of beige UPVC sheets over a carton factory, photographed by drone.',
    image_url: '/gallery/carton-factory.webp',
    is_featured: true,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'cold-store',
    slug: 'cold-store',
    category: 'warehouses',
    title_ar: 'مصنع تبريد وتجميد فواكه',
    title_en: 'Fruit Cooling and Freezing Plant',
    tag_ar: 'ألواح بيج',
    tag_en: 'Beige sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'سقف متعدد الجمالونات فوق مصنع تبريد وتجميد، حيث يهم عزل السقف عن حرارة الشمس.',
    description_en: 'A multi-gable roof over a fruit cooling and freezing plant, where keeping the sun’s heat out matters.',
    image_url: '/gallery/cold-store.webp',
    is_featured: false,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'plastics-factory',
    slug: 'plastics-factory',
    category: 'hangars',
    title_ar: 'مصنع بلاستيك بسقف أخضر',
    title_en: 'Plastics Factory with a Green Roof',
    tag_ar: 'ألواح خضراء',
    tag_en: 'Green sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'سقف جمالون بألواح UPVC خضراء، مع فتحات تدخل ضوء النهار.',
    description_en: 'A gable roof of green UPVC sheets with openings that let daylight in.',
    image_url: '/gallery/plastics-factory.webp',
    is_featured: false,
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'production-lines',
    slug: 'production-lines',
    category: 'hangars',
    title_ar: 'مصنع خطوط إنتاج بسقف أحمر',
    title_en: 'Production Lines Factory with a Red Roof',
    tag_ar: 'ألواح حمراء',
    tag_en: 'Red sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'سقف جمالون بألواح UPVC حمراء بين مصانع مجاورة.',
    description_en: 'A gable roof of red UPVC sheets among neighbouring factories.',
    image_url: '/gallery/red-roof.webp',
    is_featured: false,
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'blue-roof',
    slug: 'blue-roof',
    category: 'hangars',
    title_ar: 'مصنع بسقف وواجهة زرقاء',
    title_en: 'Factory with a Blue Roof and Front',
    tag_ar: 'ألواح زرقاء',
    tag_en: 'Blue sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'الألواح نفسها على السقف وعلى الواجهة، بلون واحد.',
    description_en: 'The same sheets on the roof and on the front, in one colour.',
    image_url: '/gallery/blue-roof.webp',
    is_featured: false,
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'white-roof',
    slug: 'white-roof',
    category: 'hangars',
    title_ar: 'هنجر أبيض بفتحات إضاءة',
    title_en: 'White Hangar with Skylights',
    tag_ar: 'ألواح بيضاء',
    tag_en: 'White sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'سقف أبيض موزعة عليه فتحات للإضاءة الطبيعية.',
    description_en: 'A white roof with skylights spread across it for natural light.',
    image_url: '/gallery/white-roof.webp',
    is_featured: false,
    is_active: true,
    sort_order: 6,
  },
  {
    id: 'beige-roof',
    slug: 'beige-roof',
    category: 'hangars',
    title_ar: 'هنجر بسقف وجوانب بيج',
    title_en: 'Hangar with Beige Roof and Sides',
    tag_ar: 'ألواح بيج',
    tag_en: 'Beige sheets',
    location_ar: null,
    location_en: null,
    description_ar: 'سقف جمالون وجوانب بألواح UPVC بيج.',
    description_en: 'A gable roof and side walls in beige UPVC sheets.',
    image_url: '/gallery/beige-roof.webp',
    is_featured: false,
    is_active: true,
    sort_order: 7,
  },
  {
    id: 'crane-lift',
    slug: 'crane-lift',
    category: 'hangars',
    title_ar: 'رفع الألواح من التريلا إلى السقف',
    title_en: 'Lifting Sheets from the Truck to the Roof',
    tag_ar: 'أثناء التركيب',
    tag_en: 'During installation',
    location_ar: null,
    location_en: null,
    description_ar: 'الونش يرفع الألواح الخضراء من التريلا في موقع المشروع.',
    description_en: 'A crane lifts green sheets off the truck at the project site.',
    image_url: '/gallery/crane-lift.webp',
    is_featured: false,
    is_active: true,
    sort_order: 8,
  },
  {
    id: 'steel-frame',
    slug: 'steel-frame',
    category: 'hangars',
    title_ar: 'بداية التغطية على الهيكل الحديدي',
    title_en: 'First Sheets on the Steel Frame',
    tag_ar: 'أثناء التركيب',
    tag_en: 'During installation',
    location_ar: null,
    location_en: null,
    description_ar: 'أول الألواح الخضراء فوق المدادات، قبل اكتمال السقف.',
    description_en: 'The first green sheets on the purlins, before the roof is complete.',
    image_url: '/gallery/steel-frame.webp',
    is_featured: false,
    is_active: true,
    sort_order: 9,
  },
  {
    id: 'red-installation',
    slug: 'red-installation',
    category: 'hangars',
    title_ar: 'تركيب ألواح حمراء على الجمالون',
    title_en: 'Installing Red Sheets on the Frame',
    tag_ar: 'أثناء التركيب',
    tag_en: 'During installation',
    location_ar: null,
    location_en: null,
    description_ar: 'لقطة من موقع التركيب، والألواح تُفرد على الهيكل الحديدي.',
    description_en: 'From the jobsite, with sheets laid out across the steel frame.',
    image_url: 'asset:project8',
    is_featured: false,
    is_active: true,
    sort_order: 10,
  },
  {
    id: 'truck-loading',
    slug: 'truck-loading',
    category: 'warehouses',
    title_ar: 'تحميل ألواح بيج على التريلا',
    title_en: 'Loading Beige Sheets for Delivery',
    tag_ar: 'توريد للمحافظات',
    tag_en: 'Delivery across Egypt',
    location_ar: null,
    location_en: null,
    description_ar: 'ربطات ألواح جاهزة للشحن إلى موقع العميل.',
    description_en: 'Bundles of sheets ready to ship to the customer’s site.',
    image_url: '/gallery/truck-loading.webp',
    is_featured: false,
    is_active: true,
    sort_order: 11,
  },
  {
    id: 'corrugated-line',
    slug: 'corrugated-line',
    category: 'products',
    title_ar: 'ألواح كورجيت نبيتي على خط الإنتاج',
    title_en: 'Burgundy Corrugated Sheets on the Line',
    tag_ar: 'ألواح كورجيت',
    tag_en: 'Corrugated profile',
    location_ar: 'مصنع كنانة رووف - السادات',
    location_en: 'Kanana Roof factory, Sadat City',
    description_ar: 'اللوح المعرج لحظة خروجه من خط الإنتاج.',
    description_en: 'The corrugated sheet as it leaves the production line.',
    image_url: '/gallery/corrugated-line.webp',
    is_featured: false,
    is_active: true,
    sort_order: 12,
  },
  {
    id: 'orange-sheet',
    slug: 'orange-sheet',
    category: 'products',
    title_ar: 'سطح اللوح البرتقالي عن قرب',
    title_en: 'Orange Sheet Surface, Close Up',
    tag_ar: 'طبقة ASA',
    tag_en: 'ASA layer',
    location_ar: 'مصنع كنانة رووف - السادات',
    location_en: 'Kanana Roof factory, Sadat City',
    description_ar: 'ملمس السطح ولمعته على ألواح بديل الصاج.',
    description_en: 'The texture and shine of the surface on trapezoidal sheets.',
    image_url: '/gallery/orange-sheet.webp',
    is_featured: false,
    is_active: true,
    sort_order: 13,
  },
  {
    id: 'orange-blue',
    slug: 'orange-blue',
    category: 'products',
    title_ar: 'ألواح برتقالية وكحلية مثبتة بالمسامير',
    title_en: 'Orange and Navy Sheets, Screwed in Place',
    tag_ar: 'مسامير بكاب',
    tag_en: 'Capped screws',
    location_ar: 'مصنع كنانة رووف - السادات',
    location_en: 'Kanana Roof factory, Sadat City',
    description_ar: 'عينة توضح شكل الألواح بعد تثبيتها بالمسامير ذات الكاب.',
    description_en: 'A sample that shows the sheets once fixed with capped screws.',
    image_url: '/gallery/orange-blue.webp',
    is_featured: false,
    is_active: true,
    sort_order: 14,
  },
  {
    id: 'cut-edge',
    slug: 'cut-edge',
    category: 'products',
    title_ar: 'حرف الألواح: التموج والسُمك',
    title_en: 'Sheet Edge: Profile and Thickness',
    tag_ar: '2.0 - 2.5 - 3.0 مم',
    tag_en: '2.0 / 2.5 / 3.0 mm',
    location_ar: 'مصنع كنانة رووف - السادات',
    location_en: 'Kanana Roof factory, Sadat City',
    description_ar: 'ربطات ألواح يظهر من حرفها شكل التموج وسُمك اللوح.',
    description_en: 'Stacked sheets whose edge shows the profile and the thickness.',
    image_url: 'asset:project16',
    is_featured: false,
    is_active: true,
    sort_order: 15,
  },
  {
    id: 'green-bundles',
    slug: 'green-bundles',
    category: 'products',
    title_ar: 'ربطات ألواح خضراء فاتحة',
    title_en: 'Bundles of Light Green Sheets',
    tag_ar: 'جاهزة للشحن',
    tag_en: 'Ready to ship',
    location_ar: 'مصنع كنانة رووف - السادات',
    location_en: 'Kanana Roof factory, Sadat City',
    description_ar: 'ألواح UPVC خضراء مرصوصة ومربوطة قبل التحميل.',
    description_en: 'Green UPVC sheets stacked and strapped before loading.',
    image_url: 'asset:project15',
    is_featured: false,
    is_active: true,
    sort_order: 16,
  },
  {
    id: 'beige-bundles',
    slug: 'beige-bundles',
    category: 'products',
    title_ar: 'ربطات ألواح بيج في ساحة المصنع',
    title_en: 'Beige Bundles in the Factory Yard',
    tag_ar: 'جاهزة للشحن',
    tag_en: 'Ready to ship',
    location_ar: 'مصنع كنانة رووف - السادات',
    location_en: 'Kanana Roof factory, Sadat City',
    description_ar: 'ألواح بيج بأطوال حسب الطلب، مجهزة للتحميل.',
    description_en: 'Beige sheets cut to order and prepared for loading.',
    image_url: 'asset:project13',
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
