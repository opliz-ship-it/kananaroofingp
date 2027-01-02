const CATEGORIES = [
  { id: 'hangars', labelAr: 'مصانع وهناجر جمالون', labelEn: 'Factories & Hangars' },
  { id: 'farms', labelAr: 'مزارع دواجن وإنتاج حيواني', labelEn: 'Poultry & Livestock Farms' },
  { id: 'warehouses', labelAr: 'مستودعات ولوجستيات', labelEn: 'Logistics Warehouses' },
  { id: 'canopies', labelAr: 'مظلات وتطبيقات معمارية', labelEn: 'Canopies & Pergolas' },
  { id: 'products', labelAr: 'ألواح وقطاعات المصنع', labelEn: 'Factory Sheets & Profiles' },
];

/** The filter buttons of the gallery: everything, then only the categories that have a photo. */
export function visibleCategories(projects: ReadonlyArray<{ category: string }>) {
  const used = new Set(projects.map((p) => p.category));
  return [
    { id: 'all', labelAr: `جميع المشاريع والمنتجات (${projects.length})`, labelEn: `All (${projects.length})` },
    ...CATEGORIES.filter((c) => used.has(c.id)),
  ];
}
