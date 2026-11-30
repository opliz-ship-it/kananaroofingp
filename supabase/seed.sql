-- Kanana Roof Initial Seed Data (idempotent, zero secrets)
-- Derived verbatim from src/data/content.ts and src/pages/Home.tsx

-- 1. Projects (17 baseline projects; static-10 featured; static-15 fixed to 28.5%)
INSERT INTO public.projects (
  slug,
  category,
  title_ar,
  title_en,
  tag_ar,
  tag_en,
  location_ar,
  location_en,
  description_ar,
  description_en,
  image_url,
  is_featured,
  is_active,
  sort_order
)
VALUES
  (
    'static-10',
    'hangars',
    'مجمع مصانع عملاق - تغطية ألواح كنانة الحمراء',
    'Mega Factory Complex — Terracotta UPVC Roofing',
    'ألواح UPVC سماكة 2.5 مم معالجة ASA',
    '2.5mm Heavy-Duty ASA UPVC',
    'المنطقة الصناعية - السادات',
    'Sadat City Industrial Zone',
    'تغطية جمالونات مصنع صناعي متكامل بمساحة تتجاوز 4,500 م² بألواح كنانة المقاومة للأحماض والعوامل الجوية.',
    'Complete industrial roofing spanning over 4,500 sqm with chemical and weather resistant Kanana UPVC sheets.',
    'asset:project10',
    true,
    true,
    1
  ),
  (
    'static-2',
    'farms',
    'مزرعة دواجن كبرى - عزل حراري وصوتي ثلاثي',
    'Commercial Poultry Farm — Triple Thermal Insulation',
    'خفض درجات الحرارة حتى 10 درجات مئوية',
    'Cuts Heat by 10°C — 28 dB Sound Absorption',
    'طريق مصر إسكندرية الصحراوي',
    'Cairo-Alexandria Desert Road',
    'عزل كامل لحظائر الدواجن لحماية القطيع من الإجهاد الحراري مع عزل صوتي للأمطار والرياح لزيادة إنتاجية المزرعة.',
    'Full thermal and acoustic insulation protecting poultry from heat stress and severe rain noise.',
    'asset:project2',
    false,
    true,
    2
  ),
  (
    'static-11',
    'farms',
    'مزرعة نموذجية - هناجر إنتاج داجني وحيواني',
    'Modern Poultry & Livestock Agricultural Hangars',
    'مقاومة 100% لأبخرة الأمونيا والرطوبة',
    '100% Immune to Ammonia & Moisture',
    'محافظة البحيرة - النوبارية',
    'Nubaria, Beheira',
    'تركيب ألواح كنانة المقاومة لغاز الأمونيا بدون أي صدأ أو تآكل مع إضاءة وعزل متكاملين.',
    'Installation of Kanana ammonia-immune sheets providing zero rust and superior interior climate.',
    'asset:project11',
    false,
    true,
    3
  ),
  (
    'static-1',
    'hangars',
    'مصنع أسمدة وكيماويات - مقاومة التآكل والأحماض',
    'Chemical & Fertilizer Plant — Full Acid Resistance',
    'مقاوم للأحماض والقلويات والأملاح',
    'Resistant to Acids, Alkalis & Salts',
    'العين السخنة - المنطقة الاقتصادية',
    'Ain Sokhna Economic Zone',
    'البديل المثالي للصاج المعدني المتآكل في بيئات التصنيع الكيميائي والأسمدة ذات الانبعاثات الحارقة.',
    'The ultimate alternative to corroded metal sheets in harsh chemical and fertilizer manufacturing plants.',
    'asset:project1',
    false,
    true,
    4
  ),
  (
    'static-3',
    'warehouses',
    'مستودعات تخزين لوجستي كبرى',
    'Logistics Hub & Mega Storage Warehouses',
    'أطوال مخصصة حتى 12 متراً لمنع التسريب',
    'Custom Cut Lengths up to 12m',
    'مدينة العاشر من رمضان',
    '10th of Ramadan City',
    'تغطية هناجر لوجستية بأطوال مخصصة حتى 12 متراً تلغي الوصلات العرضية وتضمن عدم تسريب مياه الأمطار نهائياً.',
    'Continuous sheet lengths up to 12 meters preventing leaks and protecting high-value stored inventory.',
    'asset:project3',
    false,
    true,
    5
  ),
  (
    'static-12',
    'canopies',
    'مظلات شحن ومستودعات تجارية ومواقف أسطول',
    'Logistics Shade Canopy & Fleet Parking Structure',
    'حماية تامة من الأشعة فوق البنفسجية ASA',
    'ASA UV Weathering Shield',
    'مدينة 6 أكتوبر',
    '6th of October City',
    'مظلات واسعة بألواح UPVC زرقاء محمية بغلاف ASA السطحي المقاوم للبهتان وتغير الألوان.',
    'Wide-span architectural blue UPVC canopies engineered with ASA weatherable protective skin.',
    'asset:project12',
    false,
    true,
    6
  ),
  (
    'static-4',
    'hangars',
    'منشأة صناعية - تغطية UPVC بالكامل',
    'Industrial Facility UPVC Complete Enclosure',
    'متانة عالية ضد الصدمات والرياح',
    'High Impact & Wind Load Resistance',
    'مدينة السادات - المنوفية',
    'Sadat City Industrial Park',
    'سقف UPVC من خام بيور 100% خالٍ من الريسيكل مع غلاف حماية ASA، يجمع بين المتانة الميكانيكية العالية والعزل الكهربائي التام لتأمين المنشآت الصناعية.',
    '100% virgin, recycle-free single-body UPVC roofing with an ASA surface shield combining structural durability with electrical non-conductivity.',
    'asset:project4',
    false,
    true,
    7
  ),
  (
    'static-5',
    'farms',
    'حظيرة مواشي كبيرة - عزل متكامل للبيئة الحيوانية',
    'Livestock Barn — Comprehensive Bio-Insulation',
    'عزل صوتي يمنع هلع المواشي أثناء العواصف',
    'Sound Dampening for Livestock Comfort',
    'محافظة الإسماعيلية',
    'Ismailia Governorate',
    'تغطية مزارع الأبقار والمواشي بألواح كنانة لتخفيض درجات الحرارة وكتم أصوات الرعد والأمطار لبيئة إنتاجية مثالية.',
    'Optimal barn climate with Kanana sheets reducing stress and maintaining livestock productivity.',
    'asset:project5',
    false,
    true,
    8
  ),
  (
    'static-8',
    'hangars',
    'أعمال تركيب ألواح كنانة على الهياكل الفولاذية',
    'On-Site UPVC Installation on Structural Steel Purlins',
    'سهولة وسرعة التركيب بمسامير محكمة',
    'Fast & Secure Purlin Fastening',
    'مشروع قيد التنفيذ - مدينة السادات',
    'Active Jobsite, Sadat City',
    'لقطة حية من موقع التركيب توضح خفة وزن الألواح وتثبيتها السهل على المسافات الهندسية للمدادات.',
    'Real jobsite capture demonstrating lightweight handling and precise fastening to structural purlins.',
    'asset:project8',
    false,
    true,
    9
  ),
  (
    'static-6',
    'hangars',
    'مشروع هنجر جمالون صناعي ضخم',
    'Mega Industrial Steel Hangar Project',
    'تصميم مخصص للبحور الإنشائية الواسعة',
    'Engineered for Wide-Span Steel Frames',
    'مدينة برج العرب الجديدة',
    'New Borg El Arab City',
    'تغطية سقف جمالون بارتفاع شاهق وبحر واسع يقلل الأحمال الميتة على الأساسات الحديدية بنسبة تصل إلى 50%.',
    'High-clearance hangar roof slashing dead load on structural foundations by up to 50%.',
    'asset:project6',
    false,
    true,
    10
  ),
  (
    'static-7',
    'canopies',
    'كنانة رووف - سقف يعتمد عليه (اعتماد المصنع)',
    'Kanana Roof — Certified Engineering Performance',
    'ضمان رسمي موثق لمدة 10 سنوات',
    '10-Year Documented Factory Warranty',
    'المصنع الرئيسي - مدينة السادات',
    'Main Factory, Sadat City',
    'شعار وهوية كنانة رووف المعبرة عن سقف يعتمد عليه في كبرى مشاريع مصر والشرق الأوسط.',
    'The official mark of Kanana Roof durability across prominent industrial and agricultural projects.',
    'asset:project7',
    false,
    true,
    11
  ),
  (
    'static-9',
    'hangars',
    'هيكل جمالون صناعي متطور قبل استكمال التغطية',
    'Industrial Structural Steel Framework Prior to Cladding',
    'دعم فني لتحديد مسافات المدادات',
    'Purlin Pitch Consultation Support',
    'محافظة القليوبية',
    'Qalyubia Governorate',
    'تنسيق هندسي مباشر مع مهندسي الموقع لمطابقة مسافات المدادات مع سماكة ألواح UPVC المختارة.',
    'Direct engineering collaboration matching purlin spacing to the selected UPVC sheet thickness.',
    'asset:project9',
    false,
    true,
    12
  ),
  (
    'static-13',
    'products',
    'توريد ألواح كنانة رووف المعرجة - جاهزية الشحن المباشر',
    'Kanana Corrugated UPVC Roofing Sheets — Dispatch Ready',
    'ألواح معالجة ASA - مقاومة للأشعة فوق البنفسجية',
    'ASA Treated - Full UV & Weather Shield',
    'مقر المصنع - المنطقة الصناعية الخامسة بالسادات',
    'Factory Yard - 5th Industrial Zone, Sadat City',
    'شحنات ألواح كنانة رووف الصفراء المعرجة مجهزة ومعبأة ومغلفة بأعلى معايير الأمان للتحميل المباشر إلى مواقع المشاريع.',
    'Bundles of yellow corrugated Kanana UPVC sheets securely palletized and inspected for direct delivery to project sites.',
    'asset:project13',
    false,
    true,
    13
  ),
  (
    'static-14',
    'products',
    'إكسسوارات وقطع ألواح كنانة رووف للجمالونات وذروة السقف',
    'Kanana UPVC Ridge Caps & Flashing Accessories',
    'قطع تكميلية محكمة لمنع تسريب مياه الأمطار',
    'Complementary Ridge Caps for Leak-Proof Sealing',
    'مستودعات الإنتاج - مدينة السادات',
    'Production Storage, Sadat City',
    'تصنيع قطع الإكسسوارات والذروات وكفرات الزوايا من نفس خامة ألواح UPVC لضمان إحكام تام وعزل كامل للمياه والرياح.',
    'Factory-fabricated ridge caps and flashings engineered from identical UPVC resin ensuring seamless watertight integrity.',
    'asset:project14',
    false,
    true,
    14
  ),
  (
    'static-15',
    'farms',
    'ألواح كنانة رووف الخضراء العازلة لمزارع الدواجن والجمالونات',
    'Green Insulated UPVC Sheets for Poultry & Industrial Hangars',
    'عزل حراري 28.5% ومقاومة تامة لغاز الأمونيا',
    '28.5% Thermal Reduction & 100% Ammonia Immune',
    'خطوط إنتاج المصنع - السادات',
    'Manufacturing Lines, Sadat City',
    'ألواح UPVC خضراء مميزة ومخصصة لبيئات الإنتاج الحيواني ومزارع الدواجن والهناجر لمقاومة غازات التخمر والرطوبة المرتفعة.',
    'Specialized green UPVC sheets engineered for agricultural poultry farms and high-humidity environments.',
    'asset:project15',
    false,
    true,
    15
  ),
  (
    'static-16',
    'products',
    'قطاع موجات وسماكات ألواح كنانة UPVC الخام البيور',
    '100% Virgin Recycle-Free UPVC Wave Profile & Thickness',
    'خام بيور 100% بدون ريسيكل + حماية ASA - سماكات حتى 3.0 مم',
    '100% Virgin Recycle-Free + ASA Shield — Up to 3.0mm',
    'مختبر الجودة والإنتاج - السادات',
    'Quality & Testing Lab, Sadat City',
    'مقطع دقيق يوضح تموجات اللوح وتجانس خامة الـ UPVC البيور الخالية من الريسيكل تماماً مع غلاف حماية ASA السطحي الذي يضمن المتانة والصلابة لعشرات السنوات.',
    'Detailed profile cross-section demonstrating corrugation depth, homogeneous recycle-free virgin UPVC density, and genuine ASA weather skin.',
    'asset:project16',
    false,
    true,
    16
  ),
  (
    'static-17',
    'warehouses',
    'تجهيز وتحميل طلبيات ألواح كنانة لكبرى المشاريع الهندسية',
    'Heavy-Duty Bundles Prepared for Major Engineering Projects',
    'أطوال مخصصة حتى 12 متراً وتحميل سريع',
    'Custom Lengths up to 12m with Rapid Loading',
    'ساحة التحميل المباشر - مدينة السادات',
    'Dispatch Yard, Sadat City',
    'رصات منتجات كنانة رووف جاهزة للتوزيع لكبرى شركات المقاولات والإنشاءات الصناعية بجميع محافظات مصر.',
    'Fully prepared consignments of Kanana roofing sheets ready for nationwide delivery to construction contractors.',
    'asset:project17',
    false,
    true,
    17
  )
ON CONFLICT (slug) DO NOTHING;

-- 2. ASA Roof Colors (8 factory colors)
INSERT INTO public.roof_colors (code, name_ar, name_en, hex_color, is_active, sort_order)
VALUES
  ('white', 'أبيض', 'White', 'F7F8F6', true, 1),
  ('cafe', 'كافيه', 'Cafe', '8B5A3C', true, 2),
  ('dark-grey', 'رمادي غامق', 'Dark Grey', '43474D', true, 3),
  ('light-grey', 'رمادي فاتح', 'Light Grey', 'C5C9CE', true, 4),
  ('terracotta', 'طوبي / قرميدي', 'Terracotta', 'C65D47', true, 5),
  ('orange', 'برتقالي', 'Orange', 'EA580C', true, 6),
  ('navy-blue', 'كحلي', 'Navy Blue', '0F3B5F', true, 7),
  ('light-blue', 'أزرق فاتح', 'Light Blue', '0089B6', true, 8)
ON CONFLICT (code) DO NOTHING;

-- 3. Engineering Specifications (10 cards from src/data/content.ts)
INSERT INTO public.roof_specs (
  id,
  title_ar,
  title_en,
  value_ar,
  value_en,
  desc_ar,
  desc_en,
  is_active,
  sort_order
)
VALUES
  (
    'thickness',
    'السُمك المتاح (Thickness)',
    'Thickness Options',
    '2.0 مم — 2.5 مم — 3.0 مم',
    '2.0mm — 2.5mm — 3.0mm',
    'ثلاث سماكات مصنعية معتمدة مصبوبة في طبقة واحدة متجانسة من خام UPVC بيور خالٍ من الريسيكل ومحمية بغلاف ASA سطحي، مُختارة وفق الحمل الإنشائي والمسافات بين المدادات: 2.0 مم (قياسي) — للمدادات بمسافة ≤75 سم؛ 2.5 مم (أحمال شاقة) — يستوعب مسافات ≤130 سم؛ 3.0 مم (صناعي) — مُصمَّم للجمالونات ذات الفتحات الواسعة ومسافات ≤140 سم. سماكات صناعية خاصة متاحة حسب الطلب للمشاريع الكبرى.',
    'Three factory-certified UPVC thicknesses engineered for different structural loads: 2.0 mm (Standard) — ideal for purlin spacing ≤75 cm; 2.5 mm (Heavy-Duty) — supports spacing ≤130 cm; 3.0 mm (Industrial Grade) — designed for wide-span structures with spacing ≤140 cm. All thicknesses are extruded as one homogeneous 100% virgin UPVC body (zero recycled material) with a protective ASA surface shield. Custom industrial thicknesses available on request for large-scale projects.',
    true,
    1
  ),
  (
    'dimensions',
    'الأبعاد والعرض (Dimensions)',
    'Dimensions & Width',
    'الإجمالي: 1130 مم | الصافي الفعال: 1050 مم',
    'Total: 1130 mm | Effective: 1050 mm',
    'العرض الكلي للوح 1130مم والتغطية الصافية الفعلية 1050مم بعد الركوب، مع إمكانية تصنيع أي طول مطلوب حتى 12 متراً لتفادي الوصلات.',
    'Total sheet width 1130mm with a net effective roofing coverage of 1050mm after overlap. Custom cut lengths up to 12 meters to eliminate joints.',
    true,
    2
  ),
  (
    'weight',
    'الوزن الهندسي (Weight)',
    'Unit Weight',
    '3.2 إلى 5.5 كجم / م²',
    '3.2 – 5.5 kg/m²',
    'خفيف الوزن يقلل الحمل الميت على الهياكل والجمالونات المعدنية مع متانة فائقة ضد الكسر والصدمات في الظروف الجوية القاسية.',
    'Lightweight profile drastically lowers dead structural load on steel frames while providing superior impact resistance compared to metal sheets.',
    true,
    3
  ),
  (
    'colors',
    '8 ألوان مصنعية (غلاف حماية ASA)',
    '8 Factory Colors (ASA Surface Shield)',
    'أبيض · كافيه · رمادي غامق · رمادي فاتح · طوبي · برتقالي · كحلي · أزرق فاتح',
    'White · Cafe · Dark Grey · Light Grey · Terracotta · Orange · Navy Blue · Light Blue',
    '8 ألوان مصنعية رئيسية مدموجة في غلاف الحماية السطحي ASA الخارجي بضمان كامل ضد الأشعة فوق البنفسجية والبهتان والتطاير لعقود.',
    '8 premium factory colors integrated into the outer ASA surface protection shield, guaranteeing zero fading, zero chalking, and full UV resistance for decades.',
    true,
    4
  ),
  (
    'thermal',
    'العزل الحراري (ASTM C1363)',
    'Thermal Insulation (ASTM C1363)',
    'معامل توصيل 0.14 W/m.K — خفض 28.54%',
    'Conductivity 0.14 W/m.K — Reduces heat by 28.54%',
    'معتمد بكود ASTM C1363 المعملي. يخفض درجات حرارة الداخل بمقدار 8-10 درجات مئوية مقارنة بالصاج مما يوفر فاتورة التكييف والكهرباء.',
    'Certified by ASTM C1363 lab test. Cuts indoor temperature by 8–10°C vs. galvanized steel sheets, drastically reducing cooling electricity bills.',
    true,
    5
  ),
  (
    'sound',
    'العزل الصوتي (ASTM E90)',
    'Sound Insulation (ASTM E90)',
    '21.86 ديسيبل معتمدة (حتى 30 ديسيبل خفض)',
    '21.86 dB certified (up to 30 dB reduction)',
    'نتيجة اختبار ASTM E90 المعتمدة: 21.86 ديسيبل. يمنع تماماً ضجيج الأمطار الشديدة والبرد — مثالي للمصانع، حظائر الدواجن، والمنشآت الحيوانية.',
    'Certified ASTM E90 test result of 21.86 dB. Eliminates torrential rain and hail noise — ideal for factories, poultry farms, and livestock facilities.',
    true,
    6
  ),
  (
    'corrosion',
    'مقاومة التآكل والكيماويات',
    'Chemical & Corrosion Resistance',
    'مقاومة 100%: أحماض · قلويات · أملاح · أمونيا',
    '100% Immune: Acids · Alkalis · Salt · Ammonia',
    'لا يصدأ ولا يتآكل نهائياً. مثالي لمصانع الكيماويات، الأسمدة، المناطق الساحلية، مزارع الدواجن، وأي بيئة ذات رطوبة أو أبخرة كيميائية.',
    'Will NEVER rust or corrode. Ideal for chemical plants, fertilizer factories, coastal warehouses, poultry farms, and high-humidity industrial zones.',
    true,
    7
  ),
  (
    'fire',
    'مقاومة الحريق (UL 94)',
    'Fire Safety Rating (UL 94)',
    'فئة B1 — ذاتي الإطفاء',
    'Class B1 — Self-Extinguishing',
    'معتمد بكود UL 94 فئة B1. مادة ذاتية الإطفاء تتوقف عن الاشتعال فور إبعاد مصدر اللهب ولا تنتج قطرات مشتعلة ولا تساهم في انتشار الحريق.',
    'Certified UL 94 Class B1 flame retardant. Self-extinguishing — stops burning immediately once flame source is removed, producing zero flaming droplets.',
    true,
    8
  ),
  (
    'flexural',
    'مقاومة الانحناء (ASTM D790)',
    'Flexural Strength (ASTM D790)',
    '27.19 نيوتن/مم² مقاومة انحناء',
    '27.19 N/mm² Bending Resistance',
    'نتيجة اختبار ASTM D790 المعتمدة: 27.19 نيوتن/مم². مرونة الخامة البيور المتجانسة الخالية من الريسيكل تتحمل تساقط البرد الكبير وأحمال الصيانة والثلوج دون تشقق أو انكسار.',
    'Lab-certified ASTM D790 flexural strength of 27.19 N/mm². Dense homogeneous virgin UPVC elasticity withstands hail impacts, walking loads, and heavy snow without cracking.',
    true,
    9
  ),
  (
    'warranty',
    'الضمان المعتمد (Warranty)',
    'Manufacturer Warranty',
    'ضمان رسمي موثق لمدة 10 سنوات',
    'Official 10-Year Written Warranty',
    'ضمان مصنعي رسمي موثق بمدينة السادات ضد عيوب التصنيع، تدهور المواد، وتغير اللون غير الطبيعي في ظروف التعرض لأشعة الشمس المباشرة.',
    'Comprehensive 10-year factory warranty against manufacturing defects, material degradation, structural integrity failure, and abnormal color fading.',
    true,
    10
  )
ON CONFLICT (id) DO NOTHING;

-- 4. FAQ Items (5 items from src/data/content.ts)
WITH seed_faqs (question_ar, question_en, answer_ar, answer_en, is_active, sort_order) AS (
  VALUES
    (
      'لماذا أختار ألواح UPVC كبديل للصاج المعرج والزنك؟',
      'Why should I choose UPVC roofing sheets over traditional corrugated steel / galvanized sheets (الصاج)?',
      'الصاج التقليدي يتعرض للصدأ السريع والتآكل بفعل الرطوبة والكيماويات، ويسرب حرارة شديدة داخل المكان، ويصدر صوتاً مزعجاً للغاية عند هطول الأمطار. في المقابل، ألواح كنانة UPVC لا تصدأ نهائياً، وتوفر عزلاً حرارياً يخفض الحرارة حتى 10 درجات، وتكتم صوت الأمطار حتى 30 ديسيبل، وتتحمل الكيماويات مع ضمان 10 سنوات.',
      'Traditional corrugated sheets rust, transfer extreme summer heat indoors, amplify deafening rain noise, and need replacement every few years. Kanana Roof UPVC sheets NEVER rust, cut indoor temperature by up to 10°C, dampen rain sound by up to 30 dB, and come with a 10-year documented warranty.',
      true,
      1
    ),
    (
      'هل ألواح UPVC مقاومة للحريق والاشتعال؟',
      'Are Kanana Roof UPVC sheets fire resistant?',
      'نعم، ألواح كنانة مصنفة Class B1 لمقاومة الحريق، وهي مادة ذاتية الإطفاء (Self-extinguishing)؛ أي أنها تتوقف عن الاشتعال ذاتياً بمجرد إبعاد مصدر اللهب، ولا تساهم في انتشار الحريق ولا تسقط قطرات مشتعلة.',
      'Yes, our sheets are rated Class B1 flame retardant. They are self-extinguishing—meaning if exposed to flame, they will not fuel or propagate the fire and will stop burning immediately once the heat source is removed.',
      true,
      2
    ),
    (
      'ما هي مدة الضمان وما هي البنود التي يغطيها؟',
      'What is the warranty period and what does it cover?',
      'نقدم ضماناً مصنعياً موثقاً لمدة 10 سنوات يشمل عيوب الصناعة، ثبات اللون (بفضل غلاف الحماية السطحي ASA المقاوم للأشعة فوق البنفسجية)، ومقاومة التقوس والتآكل وتسريب المياه في الظروف الجوية الطبيعية.',
      'We provide an official 10-year manufacturer warranty covering manufacturing defects, material degradation, structural integrity, and abnormal color fading under direct sunlight (due to our genuine ASA protective layer).',
      true,
      3
    ),
    (
      'هل يتم التوريد والشحن إلى جميع محافظات مصر؟',
      'Do you supply and deliver to all Egyptian governorates?',
      'نعم، يتم التوريد والشحن المباشر من مصنعنا في مدينة السادات (المنطقة الصناعية الخامسة، قطعة 115) إلى كافة محافظات الجمهورية (القاهرة، الجيزة، الإسكندرية، الدلتا، القناة، والصعيد) بأسطول نقل آمن وبأسرع وقت.',
      'Yes, we dispatch directly from our factory in Sadat City (5th Industrial Zone) to all Egyptian governorates—including Cairo, Giza, Alexandria, Delta, Suez Canal, and Upper Egypt—with secure loading and fast turnaround.',
      true,
      4
    ),
    (
      'هل يمكن تفصيل وقص أطوال محددة وفقاً لمخطط الجمالون أو المصنع؟',
      'Can I order custom sheet lengths to match my steel frame design?',
      'بالتأكيد، نوفر إمكانية قص وتصنيع أطوال مخصصة حسب طلب العميل ومخطط المشروع حتى طول 12 متراً للوح الواحد، لتجنب الوصلات العرضية وضمان العزل التام ضد المياه.',
      'Absolutely! We manufacture custom lengths tailored to your project requirements up to 12 meters per sheet, eliminating transverse overlaps and preventing water leaks.',
      true,
      5
    )
)
INSERT INTO public.faq_items (question_ar, question_en, answer_ar, answer_en, is_active, sort_order)
SELECT sf.question_ar, sf.question_en, sf.answer_ar, sf.answer_en, sf.is_active, sf.sort_order
FROM seed_faqs AS sf
WHERE NOT EXISTS (
  SELECT 1
  FROM public.faq_items AS existing
  WHERE existing.question_en = sf.question_en
);

-- 5. Managed Site Media Slots
INSERT INTO public.site_media (slot_key, label_ar, label_en, media_url)
VALUES
  ('hero_bg', 'صورة الخلفية الرئيسية (Hero)', 'Hero Background Image', 'asset:heroBg'),
  ('brand_logo', 'شعار الشركة (Logo)', 'Brand Logo', 'asset:logo'),
  ('og_image', 'صورة المشاركة الاجتماعية (OG Image)', 'Social Share Image (OG)', 'https://kananaroof.com/logo.png')
ON CONFLICT (slot_key) DO NOTHING;

-- 6. Dynamic Site Settings & Structured Catalogs
INSERT INTO public.site_settings (setting_key, setting_value)
VALUES
  ('company_name_ar', 'كنانة رووف'),
  ('company_name_en', 'Kanana Roof'),
  ('hero_title_ar', 'كنانة رووف'),
  ('hero_title_en', 'Kanana Roof'),
  ('hero_subtitle_ar', 'تصنيع وتوريد ألواح UPVC للأسقف'),
  ('hero_subtitle_en', 'UPVC Sheets Manufacturing & Supply'),
  (
    'hero_description_ar',
    'المصنع المتخصص في إنتاج وتوريد ألواح الـ UPVC المصبوبة في طبقة واحدة من خام بيور 100% خالٍ من الريسيكل تماماً والمحمية بغلاف ASA سطحي ضد العوامل الجوية، وألواح البولي كربونايت المعزولة حرارياً، البديل الهندسي الأقوى للصاج المعرج للمصانع، الهناجر، المستودعات، والمزارع.'
  ),
  (
    'hero_description_en',
    'Direct manufacturer of 100% virgin, recycle-free single-body UPVC (with an ASA anti-weathering surface shield) & Polycarbonate roofing sheets for industrial hangars, commercial facilities, and residential roofs.'
  ),
  ('hero_starting_price_ar', 'تبدأ من أسعار المصنع التنافسية / م²'),
  ('hero_starting_price_en', 'Starting from competitive factory prices / m²'),
  ('phone', '+201222522624'),
  ('display_phone', '01222522624'),
  ('whatsapp', '+201222522624'),
  ('email', 'kananaroof@gmail.com'),
  ('address_ar', 'مصر، محافظة المنوفية، مدينة السادات، المنطقة الصناعية الخامسة، قطعة 115'),
  ('address_en', 'Egypt, Menoufia, Sadat City, 5th Industrial Zone, Plot 115'),
  ('working_hours_ar', 'السبت - الخميس: 8:00 ص - 5:00 م (الجمعة عطلة أسبوعية)'),
  ('working_hours_en', 'Saturday - Thursday: 8:00 AM - 5:00 PM (Friday Closed)'),
  ('website', 'www.kananaroof.com'),
  ('google_maps_url', 'https://maps.google.com/?q=30.387001,30.562778'),
  ('google_maps_embed_url', 'https://maps.google.com/maps?q=Kanana+Roof+Sadat+City&t=&z=15&ie=UTF8&iwloc=&output=embed'),
  ('facebook_url', 'https://www.facebook.com/profile.php?id=61585448343390'),
  ('x_url', 'https://x.com/KananaRoof'),
  ('instagram_url', 'https://www.instagram.com/kananaroof/'),
  ('catalog_pdf_url', '/kanana-roofing-catalog.pdf'),
  (
    'products_json',
    $json$[
      {"id":"upvc-trapezoidal","name_ar":"ألواح UPVC مصمتة ترابيزية (بديل الصاج)","name_en":"UPVC Trapezoidal Roofing Sheets (Solid)","is_active":true,"sort_order":1},
      {"id":"upvc-corrugated","name_ar":"ألواح UPVC كورجيت (Corrugated — معرجة)","name_en":"UPVC Corrugated Sheets (Corgit)","is_active":true,"sort_order":2},
      {"id":"upvc-tile-wave","name_ar":"ألواح UPVC شكل القرميد (Tile Wave)","name_en":"UPVC Tile Wave Sheets (Qarmid Profile)","is_active":true,"sort_order":3},
      {"id":"polycarbonate","name_ar":"ألواح بولي كربونايت للإضاءة الطبيعية","name_en":"Polycarbonate Roofing Sheets","is_active":true,"sort_order":4},
      {"id":"rain-gutters","name_ar":"مجرى مطر UPVC (30×25×10 سم)","name_en":"UPVC Rain Gutters (30×25×10 cm)","is_active":true,"sort_order":5},
      {"id":"accessories","name_ar":"ملحقات (طلمبوشة، مسامير 7 سم، كابات PVC ملونة)","name_en":"Accessories (Ridge Caps, Screws & PVC Caps)","is_active":true,"sort_order":6},
      {"id":"complete-system","name_ar":"نظام سقف متكامل (ألواح + استشارة تركيب)","name_en":"Complete Roofing System (Sheets + Technical Advice)","is_active":true,"sort_order":7}
    ]$json$
  ),
  (
    'thicknesses_json',
    $json$[
      {"id":"2.0mm","label_ar":"2.0 مم (قياسي — مدادات ≤75 سم)","label_en":"2.0 mm (Standard — Purlins ≤75 cm)","purlin_ar":"مدادات ≤75 سم","purlin_en":"Purlins ≤75 cm","is_active":true,"sort_order":1},
      {"id":"2.5mm","label_ar":"2.5 مم (أحمال شاقة — مدادات ≤130 سم)","label_en":"2.5 mm (Heavy Duty — Purlins ≤130 cm)","purlin_ar":"مدادات ≤130 سم","purlin_en":"Purlins ≤130 cm","is_active":true,"sort_order":2},
      {"id":"3.0mm","label_ar":"3.0 مم (صناعي — مدادات ≤140 سم)","label_en":"3.0 mm (Industrial — Purlins ≤140 cm)","purlin_ar":"مدادات ≤140 سم","purlin_en":"Purlins ≤140 cm","is_active":true,"sort_order":3}
    ]$json$
  ),
  (
    'services_json',
    $json$[
      {"id":"upvc-supply","title_ar":"تصنيع وتوريد ألواح UPVC","title_en":"UPVC Sheets Manufacturing & Supply","desc_ar":"خطوط إنتاج آلية حديثة بطاقات استيعابية عالية مع قص أطوال خاصة حتى 12 متراً لتلبية احتياجات الهناجر والمصانع.","desc_en":"Continuous automated manufacturing with tailored custom lengths up to 12 meters per sheet for large-scale hangars.","sort_order":1},
      {"id":"polycarbonate","title_ar":"ألواح بولي كربونايت عالية الجودة","title_en":"Polycarbonate Roofing Sheets","desc_ar":"ألواح مصمتة ومفرغة لنفاذية الضوء الطبيعي وتغطيات القباب السماوية، والمظلات، والصوبات الزراعية.","desc_en":"High-transparency and tinted polycarbonate sheets engineered for daylight skylights, swimming pools, and architectural canopy covers.","sort_order":2},
      {"id":"logistics","title_ar":"التوريد والشحن لكافة المحافظات","title_en":"Nationwide Supply & Logistics","desc_ar":"شحن آمن وتوصيل مباشر من مصنعنا بمدينة السادات إلى موقع مشروعك في أي مكان داخل مصر.","desc_en":"Secure packaging and prompt heavy transport dispatch directly from our Sadat City plant to any jobsite across Egypt.","sort_order":3},
      {"id":"engineering-support","title_ar":"الدعم الفني والاستشارات الهندسية","title_en":"Engineering Technical Support","desc_ar":"توجيهات فنية للمهندسين والمقاولين لتحديد المسافات المثالية للهياكل الحديدية وطرق التثبيت المعتمدة.","desc_en":"Structural guidance on steel purlin pitch, fixing accessories, thermal expansion allowances, and slope specifications.","sort_order":4},
      {"id":"boq-consultation","title_ar":"حساب الكميات وتفصيل المقاسات","title_en":"Custom Quantity & Color Consultation","desc_ar":"مراجعة المخططات الهندسية لحساب عدد الأمتار والألواح والملحقات لمنع الهدر وتقليل التكلفة الإجمالية.","desc_en":"Personalized design consultations and BOQ optimization to prevent material waste and reduce client costs.","sort_order":5}
    ]$json$
  ),
  (
    'about_json',
    $json${
      "subtitle_ar": "كنانة رووف - المنطقة الصناعية الخامسة بمدينة السادات",
      "subtitle_en": "Kanana Roof - Sadat City Industrial Zone",
      "story_ar": "شركة كنانة رووف هي أحد الصروح الصناعية المتخصصة في إنتاج وتصنيع أنظمة الأسقف الحديثة من ألواح UPVC والبولي كربونايت. انطلاقاً من مصنعنا المتطور في المنطقة الصناعية الخامسة بمدينة السادات بمحافظة المنوفية، نقدم حلولاً هندسية متكاملة تعالج كافة عيوب الصاج التقليدي والمعادن المعرضة للتآكل.",
      "story_en": "Kanana Roof is a premier Egyptian manufacturer specialized in co-extruded UPVC and Polycarbonate roofing systems. From our modern industrial plant in Sadat City, Menoufia, we provide industrial complexes, agricultural hangars, and commercial projects with state-of-the-art roofing alternatives to outdated metal sheets.",
      "our_values_title_ar": "التزامنا بالجودة",
      "our_values_title_en": "Our Quality Commitment",
      "our_values_text_ar": "نحن لا نقبل المساومة في خاماتنا؛ نعتمد على خام UPVC بيور 100% خالٍ تماماً من الريسيكل مع إضافات الحماية الأوروبية وغلاف الـ ASA السطحي لضمان منتج يعيش لعقود، مدعوماً بضمان معتمد لمدة 10 سنوات.",
      "our_values_text_en": "We make no compromises in raw material purity. Our products are formulated with European-grade stabilizers and top-tier ASA weatherable resin, backed by an official 10-year manufacturer guarantee.",
      "vision_title_ar": "رؤيتنا",
      "vision_title_en": "Our Vision",
      "vision_ar": "أن تصبح ألواح كنانة الخيار الهندسي الأول والموثوق لكل مصنع، هنجر، مزرعة، ومنشأة تبحث عن الأمان الكامل، العزل الفائق، والاستدامة الاقتصادية في مصر والشرق الأوسط.",
      "vision_en": "To be the leading and most trusted manufacturer of high-performance architectural and industrial roofing sheets in Egypt, the Middle East, and Africa.",
      "mission": [
        {"title_ar":"الابتكار الصناعي","title_en":"Advanced Manufacturing","desc_ar":"استخدام أحدث خطوط الإنتاج وخامات UPVC بيور بدون ريسيكل مع غلاف حماية ASA سطحي لتوفير أسقف ذات عمر افتراضي طويل وألوان ثابتة.","desc_en":"Extruding 100% virgin, recycle-free UPVC with ASA weatherable surface protection to ensure decades of color stability and physical integrity."},
        {"title_ar":"حلول مستدامة وخضراء","title_en":"Eco-Friendly Engineering","desc_ar":"توفير منتج صديق للبيئة، خالٍ من الأسبستوس، موفر للطاقة، وبديل متفوق للألواح المعدنية.","desc_en":"Supplying 100% recyclable, asbestos-free, and energy-saving roofing alternatives to toxic or corrosive traditional sheets."},
        {"title_ar":"أعلى معايير الأمان","title_en":"Certified Reliability","desc_ar":"تطبيق معايير السلامة المهنية ومقاومة الحريق والعزل الحراري والصوتي المعتمد دولياً.","desc_en":"Enforcing rigorous testing protocols for flame retardancy, acoustic attenuation, and extreme temperature tolerance."},
        {"title_ar":"تغطية كافة محافظات مصر والتصدير","title_en":"Nationwide & Regional Reach","desc_ar":"التوريد السريع بأسطول نقل متخصص من مدينة السادات إلى جميع المشروعات في أنحاء الجمهورية والأسواق الإقليمية.","desc_en":"Prompt logistics and specialized technical support delivered directly from our Sadat City factory across all Egyptian governorates."}
      ],
      "values": [
        {"title_ar":"تقنية ASA المتطورة","title_en":"Advanced ASA UV Shield","desc_ar":"تضمن ثباتاً استثنائياً للألوان ومقاومة قصوى للأشعة فوق البنفسجية UV في شمس الصيف الحارقة.","desc_en":"Our surface layer uses co-extruded ASA resin ensuring vibrant, fade-proof colors despite scorching Egyptian summer sunlight."},
        {"title_ar":"عزل ثلاثي المفعول","title_en":"Triple Action Insulation","desc_ar":"عزل حراري لخفض الحرارة، عزل صوتي يمتص ضجيج الأمطار، وعزل كامل للكهرباء لأقصى أمان.","desc_en":"Simultaneous thermal reduction, acoustic silence during rainstorms, and superior electrical non-conductivity."},
        {"title_ar":"أمان تام ومقاوم للحريق","title_en":"Maximum Safety & Fire Retardancy","desc_ar":"ألواح ذاتية الإطفاء مصنعة وفق تصنيف B1 الصارم لسلامة المنشآت والمستودعات والمصانع.","desc_en":"Meets international Class B1 self-extinguishing safety codes for industrial plants and hazardous warehouses."},
        {"title_ar":"ضمان حقيقي موثق 10 سنوات","title_en":"Official 10-Year Warranty","desc_ar":"لأننا نصنع بأعلى المعايير في مدينة السادات، نمنح عملاءنا ضماناً رسمياً موثقاً لمدة 10 سنوات.","desc_en":"Genuine documentation guaranteeing chemical stability, zero leakage, and structural durability."},
        {"title_ar":"اقتصادية وصديقة للبيئة","title_en":"Green & Energy Saving","desc_ar":"تخفض استهلاك الكهرباء، ولا تحتاج لصيانة دورية أو دهانات ضد الصدأ، وتدوم أضعاف عمر الصاج.","desc_en":"Reduces thermal heat transfer into buildings, slashing cooling loads and electrical consumption."},
        {"title_ar":"دعم فني واستشارات هندسية","title_en":"Dedicated Engineering Support","desc_ar":"فريقنا الهندسي يقدم لكم المشورة حول توزيع التيوبات، طريقة التثبيت، وحساب المقاسات بدقة.","desc_en":"Our technical team offers purlin spacing guidelines, bill-of-quantities calculations, and installation guidance."}
      ]
    }$json$
  )
ON CONFLICT (setting_key) DO NOTHING;

-- 7. Link provisioned admin account (auth user is provisioned out-of-band; no secrets stored in git)
INSERT INTO public.admin_users (id, email, display_name)
SELECT id, email, 'Kanana Roof Admin'
FROM auth.users
WHERE email = 'kananaroof@gmail.com'
ON CONFLICT (id) DO NOTHING;
