import { DEFAULT_OG_IMAGE, NOT_FOUND_TITLE, PAGE_METADATA, pageUrl, type PageLang, type SEOPage } from '../data/pageMeta';

const HEAD_BLOCK = /<!--page-head-->[\s\S]*?<!--\/page-head-->/;
const SITE_NAME: Record<PageLang, string> = { ar: 'كنانة رووف', en: 'Kanana Roof' };

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Puts one page's title and share tags into the built HTML. WhatsApp, Facebook and X read the HTML
 * without running the app, so tags added later by SEO.tsx never reach them.
 * `data-rh` lets react-helmet-async take the same tags over once the app runs.
 */
export function renderPageHtml(template: string, lang: PageLang, page: SEOPage): string {
  const meta = PAGE_METADATA[page][lang];
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const url = pageUrl(lang, page);

  const head = [
    `<title>${title}</title>`,
    `<meta data-rh="true" name="description" content="${description}" />`,
    `<link data-rh="true" rel="canonical" href="${url}" />`,
    `<meta data-rh="true" property="og:type" content="website" />`,
    `<meta data-rh="true" property="og:title" content="${title}" />`,
    `<meta data-rh="true" property="og:description" content="${description}" />`,
    `<meta data-rh="true" property="og:url" content="${url}" />`,
    `<meta data-rh="true" property="og:image" content="${DEFAULT_OG_IMAGE}" />`,
    `<meta data-rh="true" property="og:image:width" content="1200" />`,
    `<meta data-rh="true" property="og:image:height" content="630" />`,
    `<meta data-rh="true" property="og:site_name" content="${SITE_NAME[lang]}" />`,
    `<meta data-rh="true" name="twitter:card" content="summary_large_image" />`,
    `<meta data-rh="true" name="twitter:title" content="${title}" />`,
    `<meta data-rh="true" name="twitter:description" content="${description}" />`,
    `<meta data-rh="true" name="twitter:image" content="${DEFAULT_OG_IMAGE}" />`,
    `<link data-rh="true" rel="alternate" hreflang="ar-EG" href="${pageUrl('ar', page)}" />`,
    `<link data-rh="true" rel="alternate" hreflang="en" href="${pageUrl('en', page)}" />`,
    `<link data-rh="true" rel="alternate" hreflang="x-default" href="${pageUrl('ar', page)}" />`,
  ].join('\n  ');

  return fillTemplate(template, lang, head);
}

function fillTemplate(template: string, lang: PageLang, head: string): string {
  if (!HEAD_BLOCK.test(template)) throw new Error('index.html has no <!--page-head--> block');
  return template
    .replace(/<html[^>]*>/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
    .replace(HEAD_BLOCK, () => head);
}

/** Vercel serves this file, with status 404, for an address that has no page. */
function renderNotFoundHtml(template: string): string {
  const head = [
    `<title>${escapeHtml(NOT_FOUND_TITLE.ar)}</title>`,
    '<meta data-rh="true" name="robots" content="noindex" />',
  ].join('\n  ');
  return fillTemplate(template, 'ar', head);
}

/** Every page in both languages, plus the bare domain, which opens in Arabic, and the page for wrong addresses. */
export function buildStaticPages(template: string): Array<{ file: string; html: string }> {
  const pages = Object.keys(PAGE_METADATA) as SEOPage[];
  const langs: PageLang[] = ['ar', 'en'];

  return [
    { file: 'index.html', html: renderPageHtml(template, 'ar', 'home') },
    { file: '404.html', html: renderNotFoundHtml(template) },
    ...langs.flatMap((lang) =>
      pages.map((page) => ({
        file: page === 'home' ? `${lang}/index.html` : `${lang}/${page}/index.html`,
        html: renderPageHtml(template, lang, page),
      })),
    ),
  ];
}
