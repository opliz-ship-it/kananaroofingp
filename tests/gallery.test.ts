import { describe, expect, it } from 'vitest';
import { ASSET_MAP, staticProjects } from '../src/data/staticProjects';
import { visibleCategories } from '../src/data/galleryCategories';

const galleryFiles = Object.keys(import.meta.glob('../public/gallery/*.webp')).map((f) => f.replace('../public', ''));

describe('gallery', () => {
  it('has a picture behind every item, and no picture twice', () => {
    const urls = staticProjects.map((p) => p.image_url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) {
      if (url.startsWith('asset:')) expect(ASSET_MAP[url]).toBeTruthy();
      else if (url.startsWith('/')) expect(galleryFiles).toContain(url);
      else expect(url).toMatch(/^https:\/\//);
    }
  });

  it('states no roof area until the owner has confirmed it', () => {
    for (const p of staticProjects) {
      const words = [p.title_ar, p.title_en, p.tag_ar, p.tag_en, p.description_ar, p.description_en].join(' ');
      expect(words).not.toMatch(/m²|م²|متر مربع|sqm/);
      expect(`${p.slug} ${p.image_url}`).not.toMatch(/\d{4}/);
    }
  });

  it('offers only the categories that have something to show', () => {
    expect(visibleCategories(staticProjects).map((c) => c.id)).toEqual(['all', 'hangars', 'warehouses', 'products']);
    expect(visibleCategories([{ category: 'farms' }]).map((c) => c.id)).toEqual(['all', 'farms']);
  });

  it('counts the items on the first button', () => {
    expect(visibleCategories(staticProjects)[0].labelAr).toContain(`(${staticProjects.length})`);
  });
});
