import { describe, expect, it } from 'vitest';
import { buildStaticPages, renderPageHtml } from '../src/utils/staticHead';
import { DEFAULT_OG_IMAGE, PAGE_METADATA } from '../src/data/pageMeta';

const TEMPLATE = `<!doctype html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <!--page-head-->
  <meta name="description" content="Fallback" />
  <title>Fallback</title>
  <!--/page-head-->
  <script type="module" crossorigin src="/assets/index-abc.js"></script>
</head>

<body>
  <div id="root"></div>
</body>

</html>`;

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('static page heads for link previews', () => {
  it('writes the Arabic title, description, picture and direction into the HTML itself', () => {
    const doc = parse(renderPageHtml(TEMPLATE, 'ar', 'home'));
    const og = (name: string) => doc.querySelector(`meta[property="og:${name}"]`)?.getAttribute('content');

    expect(doc.documentElement.lang).toBe('ar');
    expect(doc.documentElement.dir).toBe('rtl');
    expect(doc.title).toBe(PAGE_METADATA.home.ar.title);
    expect(og('title')).toBe(PAGE_METADATA.home.ar.title);
    expect(og('description')).toBe(PAGE_METADATA.home.ar.description);
    expect(og('url')).toBe('https://kananaroof.com/ar');
    expect(og('image')).toBe(DEFAULT_OG_IMAGE);
    expect(og('image:width')).toBe('1200');
    expect(og('image:height')).toBe('630');
  });

  it('keeps one title and one description, and the app script', () => {
    const doc = parse(renderPageHtml(TEMPLATE, 'en', 'projects'));

    expect(doc.documentElement.lang).toBe('en');
    expect(doc.documentElement.dir).toBe('ltr');
    expect(doc.querySelectorAll('title')).toHaveLength(1);
    expect(doc.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://kananaroof.com/en/projects');
    expect(doc.querySelector('script[src="/assets/index-abc.js"]')).not.toBeNull();
  });

  it('marks its tags so that react-helmet-async replaces them instead of adding a second set', () => {
    const doc = parse(renderPageHtml(TEMPLATE, 'ar', 'contact'));
    const own = doc.querySelectorAll('meta[property], meta[name="description"], meta[name^="twitter"], link[rel="canonical"], link[rel="alternate"]');

    expect(own.length).toBeGreaterThan(8);
    own.forEach((el) => expect(el.getAttribute('data-rh')).toBe('true'));
  });

  it('escapes markup characters in titles', () => {
    expect(renderPageHtml(TEMPLATE, 'en', 'home')).toContain('Manufacturing &amp; Supply');
  });

  it('fails loudly when the template lost its markers', () => {
    expect(() => renderPageHtml('<html lang="en"><head></head></html>', 'ar', 'home')).toThrow(/page-head/);
  });

  it('covers the bare domain in Arabic and every page in both languages', () => {
    const pages = buildStaticPages(TEMPLATE);
    const files = pages.map((p) => p.file).sort();

    expect(files).toEqual(
      [
        'index.html',
        '404.html',
        ...['ar', 'en'].flatMap((l) => [
          `${l}/index.html`,
          ...['about', 'contact', 'projects', 'services'].map((p) => `${l}/${p}/index.html`),
        ]),
      ].sort(),
    );
    const root = parse(pages.find((p) => p.file === 'index.html')!.html);
    expect(root.documentElement.lang).toBe('ar');
    expect(root.title).toBe(PAGE_METADATA.home.ar.title);
  });

  it('gives wrong addresses their own page, kept out of search results', () => {
    const doc = parse(buildStaticPages(TEMPLATE).find((p) => p.file === '404.html')!.html);
    expect(doc.title).toContain('غير موجودة');
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.querySelector('script[src="/assets/index-abc.js"]')).not.toBeNull();
  });
});
