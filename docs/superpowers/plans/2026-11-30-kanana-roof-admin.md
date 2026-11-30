# Kanana Roof Admin Dashboard & Supabase Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a dedicated bilingual (`ar`/`en`) Admin Dashboard (`/:lang/admin`) with a new Industrial Slate & Terracotta Command Sidebar UI, backed by a dedicated Supabase project (`kananaroof`) for Lead CRM, Projects CMS, Colors/Products/Specs, Content/FAQ, Media/PDF, and Factory Settings, while preserving existing copy and fixing verified frontend bugs.

**Architecture:** Provision an isolated Supabase project (`kananaroof` under org `opliz`) with 8 RLS-protected Postgres tables, a `is_kanana_admin()` helper, and two public-read storage buckets (`kanana-media` 5 MB images, `kanana-docs` 25 MB PDFs). Inside the existing React 19 + Vite SPA, hydrate public pages via a zero-flash `SiteDataProvider` backed by `content.ts`/`staticProjects` fallbacks, persist `QuoteModal`/`Contact` submissions into `quote_inquiries` before opening WhatsApp/Email, and code-split `/:lang/admin` outside the public `Layout`.

**Tech Stack:** React `19.2.0`, TypeScript `5.9.3`, Vite `7.2.4`, Tailwind CSS `4.1.18`, `react-router-dom` `7.11.0`, `react-helmet-async` `2.0.5`, `lucide-react` `0.562.0`, Supabase Auth/REST/Storage (via typed `fetch` client), `vitest` + `jsdom` (dev test runner).

**Spec:** [2026-11-30-kanana-roof-admin-design.md](file:///C:/adobe/student-(mohamed)/Work%20important/kananaroofing/docs/superpowers/specs/2026-11-30-kanana-roof-admin-design.md)

## Global Constraints

- **Copy preservation:** Preserve the 5 uncommitted Nov 18 copy updates (*"100% virgin, recycle-free single-body UPVC with ASA surface shield"*) in `index.html`, `src/components/SEO.tsx`, `src/data/content.ts`, `src/pages/Home.tsx`, and `src/pages/Projects.tsx`.
- **No inline public edit buttons:** Keep all public routes clean; editing lives strictly inside `/:lang/admin`.
- **Strict Type Safety:** Zero `any` and zero `@ts-ignore` in new or modified TypeScript files (`tsc --noEmit` must exit `0`).
- **Security Isolation:** Never touch `egypt-china-asa` (`sahckfcxcdodjqvhdfdu`); never commit passwords, `service_role` keys, or `.env.local` to git; enforce `rls_enabled = true` on all 8 tables and `storage.objects`.
- **Design Tokens:** Dark Slate sidebar (`#14181F` / `#1C222B`), Terracotta accents (`#C65D47` / `#E07A5F`), clean light workspace (`#F6F7F9` / `#FFFFFF` with `1px solid #E5E7EB`), full RTL/LTR support.
- **No framework rewrite:** Stay on React 19 + Vite SPA + `vercel.json` (`/(.*) -> /`).

## Review Focus

1. **Auth gate zero-leak invariant:** Opening `/:lang/admin` unauthenticated or with an expired/tampered `sessionStorage` token must render ONLY `AdminAuthGate` (zero sidebar, KPI cards, or CRM DOM nodes). *(Pinned by tests in Task 6.)*
2. **Non-blocking lead persistence:** Submitting `QuoteModal` or `Contact` with Supabase unreachable or failing must still validate required inputs (`name`, `phone`, `quantity`/`message`) and open the WhatsApp/Email target after a `3500ms` timeout without trapping the customer. *(Pinned by tests in Task 5.)*
3. **Exclusive flagship & URL/upload sanitization:** Switching a second project to `is_featured = true` must clear the old flagship atomically without hitting a Postgres unique-index error; `javascript:` URLs must be rejected by `isValidAssetUrl`/`isValidHttpUrl`, and oversized/wrong-MIME files must fail client validation before Storage upload. *(Pinned by tests in Task 2 & Task 7.)*
4. **Language toggle & LTR spec integrity:** Toggling `ar <-> en` must sync default select state in `QuoteModal` instead of retaining stale language defaults, and `/en` spec cards must render `dir="ltr"`. *(Pinned by tests in Task 4 & Task 5.)*
5. **Egyptian phone normalization:** Phone inputs like `01222522624`, `+20 122 252 2624`, and `00201222522624` must all normalize to `201222522624` for `https://wa.me/...` links across Footer, FloatingWhatsApp, QuoteModal, and CRM replies. *(Pinned by tests in Task 2.)*

---

### Task 1: Baseline Commit Preservation, Test Runner & TypeScript Lint Setup

**Files:**
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\package.json`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\eslint.config.js`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\main.tsx:5`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tsconfig.json`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\vitest.config.ts`

**Interfaces:**
- Produces: `npm test` (`vitest run`), `npm run typecheck` (`tsc --noEmit`), and TS-aware `npm run lint` (`eslint .` covering `*.ts, *.tsx, *.js, *.jsx`).

- [ ] **Step 1: Commit existing Nov 18 uncommitted copy changes cleanly before feature work**

Run in `C:\adobe\student-(mohamed)\Work important\kananaroofing`:
```bash
git add index.html src/components/SEO.tsx src/data/content.ts src/pages/Home.tsx src/pages/Projects.tsx
git commit -m "chore: preserve virgin single-body UPVC copy updates"
```
Expected: Clean baseline commit with working tree clean (`git status -s` empty).

- [ ] **Step 2: Install dev testing & TypeScript ESLint dependencies**

Run:
```bash
npm install -D vitest jsdom @testing-library/react @testing-library/jest-dom typescript-eslint
```
Expected: `package.json` and `package-lock.json` updated cleanly with zero peer errors.

- [ ] **Step 3: Configure `vitest.config.ts`, `package.json` scripts, `tsconfig.json`, `eslint.config.js`, and fix `src/main.tsx`**

- Add `"test": "vitest run"` and `"typecheck": "tsc --noEmit"` to `package.json`.
- Create `vitest.config.ts` using `defineConfig` from `vitest/config` with `environment: 'jsdom'` and `globals: true`.
- Update `eslint.config.js` to lint `**/*.{ts,tsx,js,jsx}` using `typescript-eslint` recommended rules and `@typescript-eslint/no-explicit-any: "error"` (temporarily scoped or fixed cleanly across existing files — replace `source: any` in `src/client.ts` / `image?: any` in `Home.tsx`/`Projects.tsx` once Sanity is replaced).
- Fix `src/main.tsx:5` from `import App from './App.jsx'` to `import App from './App'`.
- Keep `tsconfig.json` `include` covering `src` and create `tsconfig.vitest.json` or include `tests` cleanly so `tsc --noEmit` checks everything strictly.

- [ ] **Step 4: Run verification checks**

Run:
```bash
npm run typecheck && npm run build
```
Expected: Both exit `0` (`dist/` built cleanly).

- [ ] **Step 5: Commit tooling setup**

```bash
git add package.json package-lock.json eslint.config.js vitest.config.ts tsconfig.json src/main.tsx
git commit -m "chore: add vitest test runner, typecheck script, and TS lint config"
```

---

### Task 2: Typed Supabase Client, Sanitizers, Auth & Storage Helpers

**Files:**
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\lib\supabase.ts`
- Test: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tests\supabaseHelpers.test.ts`

**Interfaces:**
- Consumes: `import.meta.env.VITE_SUPABASE_URL`, `import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY`
- Produces:
  - Constants: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `KANANA_MEDIA_BUCKET = 'kanana-media'`, `KANANA_DOCS_BUCKET = 'kanana-docs'`, `ADMIN_SESSION_STORAGE_KEY = 'kanana_admin_session_v1'`, `MAX_MEDIA_UPLOAD_BYTES = 5 * 1024 * 1024`, `MAX_PDF_UPLOAD_BYTES = 25 * 1024 * 1024`
  - Types: `InquirySource`, `InquiryStatusValue`, `QuoteInquiryRow`, `ProjectCategory`, `ProjectRow`, `RoofColorRow`, `RoofSpecRow`, `FaqItemRow`, `SiteMediaRow`, `ProductOptionItem`, `ThicknessOptionItem`, `SiteSettingsMap`, `AdminSessionData`, `PublicSiteBundle`, `AdminSiteBundle`
  - Pure Helpers:
    - `normalizeWhatsAppPhone(raw: string): string`
    - `buildWhatsAppHref(rawPhone: string, message?: string): string`
    - `normalizeHexColor(raw: string): string`
    - `isValidHttpUrl(val?: string | null): boolean`
    - `isValidAssetUrl(val?: string | null): boolean`
    - `normalizeAdminIdentifier(raw: string): string`
    - `validateMediaFile(file: { size: number; type: string }): { ok: boolean; error?: string }`
    - `validatePdfFile(file: { size: number; type: string }): { ok: boolean; error?: string }`
  - Network/API Functions:
    - `signInKananaAdmin(identifier: string, password: string): Promise<{ session: AdminSessionData | null; errorCode?: 'invalid_credentials' | 'not_in_admin_users' | 'network_error' }>`
    - `refreshKananaSession(refreshToken: string): Promise<AdminSessionData | null>`
    - `verifyKananaAdminMembership(accessToken: string): Promise<boolean>`
    - `requestAdminPasswordReset(emailOrUsername: string, redirectTo: string): Promise<{ ok: boolean; error?: string }>`
    - `updateAdminPassword(accessToken: string, newPassword: string): Promise<{ ok: boolean; error?: string }>`
    - `fetchPublicSiteBundle(): Promise<PublicSiteBundle | null>`
    - `fetchAdminSiteBundle(accessToken: string): Promise<AdminSiteBundle | null>`
    - `submitQuoteInquiry(payload: Omit<QuoteInquiryRow, 'id' | 'status' | 'admin_notes' | 'created_at' | 'updated_at'>, timeoutMs?: number): Promise<{ ok: boolean; error?: string }>`
    - `uploadToKananaBucket(accessToken: string, bucket: 'kanana-media' | 'kanana-docs', file: File, folder: string): Promise<{ url?: string; error?: string }>`
    - Mutation helpers for leads, projects (including `setFeaturedProject`), colors, specs, faqs, media, and settings.

- [ ] **Step 1: Write failing unit tests in `tests/supabaseHelpers.test.ts`**

Test assertions:
- `normalizeWhatsAppPhone('01222522624') === '201222522624'`
- `normalizeWhatsAppPhone('+20 122 252 2624') === '201222522624'`
- `normalizeWhatsAppPhone('00201222522624') === '201222522624'`
- `buildWhatsAppHref('01222522624', 'hi') === 'https://wa.me/201222522624?text=hi'`
- `isValidHttpUrl('javascript:alert(1)') === false` and `isValidHttpUrl('https://kananaroof.com/logo.png') === true`
- `isValidAssetUrl('asset:project10') === true` and `isValidAssetUrl('/kanana-roofing-catalog.pdf') === true` and `isValidAssetUrl('data:text/html,<script>') === false`
- `normalizeHexColor('#c65d47') === 'C65D47'` and `normalizeHexColor('invalid') === 'C65D47'` (safe default fallback)
- `normalizeAdminIdentifier('Kananaroof') === 'kananaroof@gmail.com'` and `normalizeAdminIdentifier('other@example.com') === 'other@example.com'`
- `validateMediaFile({ size: 6 * 1024 * 1024, type: 'image/png' }).ok === false`
- `validateMediaFile({ size: 1024, type: 'image/svg+xml' }).ok === false`
- `validatePdfFile({ size: 26 * 1024 * 1024, type: 'application/pdf' }).ok === false`
- `validatePdfFile({ size: 2 * 1024 * 1024, type: 'application/pdf' }).ok === true`

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/supabaseHelpers.test.ts`
Expected: FAIL (`Cannot find module '../src/lib/supabase'`).

- [ ] **Step 3: Implement `src/lib/supabase.ts` cleanly with zero `any`**

Implement all types, URL/phone/hex/file validators, auth functions, public & admin bundle loaders, `submitQuoteInquiry` (`AbortController` timeout defaulting to `3500ms`, always sending `status: 'new'`), Storage uploaders, and typed CRUD functions (including `setFeaturedProject` calling `POST /rest/v1/rpc/set_featured_project`).

- [ ] **Step 4: Run tests and typecheck to verify pass**

Run: `npx vitest run tests/supabaseHelpers.test.ts && npm run typecheck`
Expected: All tests PASS, `tsc --noEmit` exits `0`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase.ts tests/supabaseHelpers.test.ts
git commit -m "feat: add typed Supabase client, sanitizers, auth, and storage helpers"
```

---

### Task 3: Provision Dedicated `kananaroof` Supabase Project, Schema, RLS, Buckets & Initial Seed

**Files:**
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\supabase\migrations\001_initial_schema.sql`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\supabase\seed.sql`
- Create (gitignored): `C:\adobe\student-(mohamed)\Work important\kananaroofing\.env.local`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\lib\supabase.ts` (set fallback project URL & publishable key after project provisioning)

**Interfaces:**
- Produces: Active Supabase project `kananaroof` in org `opliz` (`xflboczqtevqirzbkigc`), all 8 tables (`admin_users`, `quote_inquiries`, `projects`, `roof_colors`, `roof_specs`, `faq_items`, `site_media`, `site_settings`), `public.is_kanana_admin()`, `public.set_featured_project(target_id uuid)`, `projects_single_featured_idx`, `kanana-media` & `kanana-docs` buckets with RLS, seeded rows from `content.ts`/`staticProjects`, and `kananaroof@gmail.com` in `auth.users` + `public.admin_users`.

- [ ] **Step 1: Create Supabase project `kananaroof` via `supabase_mcp`**

Call `supabase_mcp:create_project` with `name: "kananaroof"`, `organization_id: "xflboczqtevqirzbkigc"`, `region: "eu-central-1"`, and poll `get_project` until `status === "ACTIVE_HEALTHY"`. Retrieve `get_project_url` and `get_publishable_keys`.

- [ ] **Step 2: Author `supabase/migrations/001_initial_schema.sql` and apply migration**

Include:
- `public.admin_users`, `public.is_kanana_admin()`
- `public.quote_inquiries` + `INSERT` RLS (`WITH CHECK (status = 'new' AND admin_notes IS NULL)`), admin-only `SELECT`/`UPDATE`/`DELETE`
- `public.projects` + partial unique index `projects_single_featured_idx ON public.projects (is_featured) WHERE is_featured = true` + `public.set_featured_project(target_id uuid)` (`SECURITY DEFINER` checking `public.is_kanana_admin()`, clearing existing featured flag and setting `target_id` inside one transaction!)
- `public.roof_colors`, `public.roof_specs`, `public.faq_items`, `public.site_media`, `public.site_settings`
- Storage buckets `kanana-media` (`5242880` bytes, `image/jpeg`, `image/png`, `image/webp`) and `kanana-docs` (`26214400` bytes / 25 MB, `application/pdf`) + `storage.objects` RLS policies.

Apply via `supabase_mcp:apply_migration`.

- [ ] **Step 3: Author `supabase/seed.sql` and execute seed**

Seed:
- All 17 projects (`slug: 'static-10'` featured `true`, fixing `static-15` thermal reduction to `28.5%`, `image_url: 'asset:project10'`, etc.)
- 8 ASA colors (`White` `F7F8F6`, `Cafe` `8B5A3C`, `Dark Grey` `43474D`, `Light Grey` `C5C9CE`, `Terracotta` `C65D47`, `Orange` `EA580C`, `Navy Blue` `0F3B5F`, `Light Blue` `0089B6`)
- 10 specs from `content.ts`
- 5 FAQ items from `content.ts`
- 3 `site_media` slots (`hero_bg: 'asset:heroBg'`, `brand_logo: 'asset:logo'`, `og_image: 'https://kananaroof.com/logo.png'`)
- `site_settings` keys (unified address `5th Industrial Zone, Plot 115`, phone `01222522624` / `+201222522624`, email `kananaroof@gmail.com`, `catalog_pdf_url: '/kanana-roofing-catalog.pdf'`, `products_json`, `thicknesses_json`, `services_json`, `about_json`).

Also insert `kananaroof@gmail.com` into `auth.users` / `auth.identities` (confirmed, with random generated temporary setup password passed cleanly out-of-band or owner recovery link) and `public.admin_users`.

- [ ] **Step 4: Write `.env.local` (gitignored), wire URL/key into `src/lib/supabase.ts`, and verify RLS & Security Advisors**

- Run SQL checks verifying `rls_enabled = true` on all 8 tables and `storage.objects`.
- Test REST `GET /rest/v1/quote_inquiries` with anon key returns `[]` or `401/403` (zero rows leaked), while `GET /rest/v1/projects?select=slug` returns 17 rows.
- Run `supabase_mcp:get_advisors` (`type: "security"`) and ensure zero critical issues.

- [ ] **Step 5: Commit migration/seed & `supabase.ts` URL/key config**

```bash
git status -s # confirm .env.local is NOT tracked!
git add supabase/ src/lib/supabase.ts
git commit -m "feat: add Supabase schema migration, initial seed, and project config"
```

---

### Task 4: Static Projects Deduplication & `SiteDataContext` Hydration

**Files:**
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\data\staticProjects.ts`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\context\SiteDataContext.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\App.tsx` (wrap app with `<SiteDataProvider>`)
- Delete (after Task 5 migrates consumers): `src/client.ts` (Sanity unused client)
- Test: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tests\siteDataMerge.test.ts`

**Interfaces:**
- Produces in `src/data/staticProjects.ts`:
  - `ASSET_MAP: Record<string, string>`
  - `resolveAssetUrl(urlOrAssetKey: string): string`
  - `staticProjects: ProjectRow[]` (17 items, `static-15` fixed to `28.5%`)
  - `defaultColors: RoofColorRow[]`
  - `defaultThicknesses: ThicknessOptionItem[]`
  - `defaultProducts: ProductOptionItem[]`
- Produces in `src/context/SiteDataContext.tsx`:
  - `mergeSiteBundle(bundle: PublicSiteBundle | null, lang: 'en' | 'ar'): ResolvedSiteData`
  - `SiteDataProvider` & `useSiteData(): { data: Record<'en' | 'ar', ResolvedSiteData>; rawBundle: PublicSiteBundle | null; loading: boolean; refreshSiteData: () => Promise<void> }`
  - Pure auto-sync inside `mergeSiteBundle`: active `roof_colors` regenerate the `colors` spec card's `value` and attach `colorSwatches: RoofColorRow[]`; active `thicknesses` regenerate the `thickness` spec card's `value` and attach `thicknessChips: ThicknessOptionItem[]`.

- [ ] **Step 1: Write failing tests in `tests/siteDataMerge.test.ts`**

Test assertions:
- `mergeSiteBundle(null, 'en')` returns all 17 `staticProjects` with `'static-10'` first (`is_featured: true`), `static-15` tag containing `28.5%` (never `60%`), 8 `colorSwatches`, 3 `thicknessChips`, 7 `quote.products`, and `5th Industrial Zone` address.
- `mergeSiteBundle(mockBundleWithOneColorDisabled, 'ar')` updates `specs` card `id === 'colors'` value & `colorSwatches` to `7` active colors and updates `quote.colors` accordingly.
- `mergeSiteBundle(mockBundleWithCustomHero, 'en')` overrides `hero.title` and `contact.info.phone` while preserving untouched fallback fields.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/siteDataMerge.test.ts`
Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `src/data/staticProjects.ts` and `src/context/SiteDataContext.tsx` and wrap `src/App.tsx`**

- Extract 17 projects cleanly into `src/data/staticProjects.ts` with `ASSET_MAP` resolving `asset:project1`..`asset:project17`, `asset:heroBg`, `asset:logo`.
- Build `mergeSiteBundle` and `SiteDataProvider` in `src/context/SiteDataContext.tsx`, preserving static defaults on initial render (`loading` never blocks UI!) and updating cleanly once `fetchPublicSiteBundle()` resolves.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/siteDataMerge.test.ts && npm run typecheck`
Expected: PASS and exit `0`.

- [ ] **Step 5: Commit**

```bash
git add src/data/staticProjects.ts src/context/SiteDataContext.tsx src/App.tsx tests/siteDataMerge.test.ts
git commit -m "feat: add SiteDataContext hydration and unified static fallback data"
```

---

### Task 5: Wire Public Pages, QuoteModal, Contact, SEO & Fix Audited Public Bugs

**Files:**
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Home.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Projects.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Services.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\About.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Contact.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\Navbar.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\Footer.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\FloatingWhatsApp.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\QuoteModal.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\SEO.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\index.html`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\public\sitemap.xml`
- Delete: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\client.ts`
- Test: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tests\quoteSubmission.test.ts`

**Interfaces:**
- Consumes: `useSiteData()` from `src/context/SiteDataContext.tsx`, `submitQuoteInquiry()`, `buildWhatsAppHref()` from `src/lib/supabase.ts`
- Produces:
  - Exported pure helpers `executeQuoteSubmission(...)` and `buildInitialQuoteFormState(...)` in `src/components/QuoteModal.tsx` (enabling deterministic unit testing without browser mocks)
  - `<SEO lang={language} page="home" | "about" | "services" | "projects" | "contact" />`

- [ ] **Step 1: Write failing tests in `tests/quoteSubmission.test.ts`**

Test assertions:
- `executeQuoteSubmission` rejects empty `name`, `phone`, or `quantity` (`ok: false`, validation error message, never calls opener).
- When `submitQuoteInquiry` rejects/times out (`{ ok: false, error: 'timeout' }`), `executeQuoteSubmission` STILL opens the normalized `https://wa.me/201222522624?text=...` URL and returns `{ openedChannel: 'whatsapp', savedToDb: false }`.
- `buildInitialQuoteFormState` updates default `product`, `thickness`, `color`, `projectType`, `governorate` when `language` switches from `'ar'` to `'en'` (as long as fields are still at previous defaults or when prefilled).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/quoteSubmission.test.ts`
Expected: FAIL.

- [ ] **Step 3: Wire all public pages/components to `useSiteData()` and fix audited bugs**

- **`Home.tsx`:** Consume `useSiteData()`, remove duplicated `staticProjects` & Sanity `client`, render `hero_bg` from `site_media`, render clickable Color Swatches inside the `colors` spec card (`openQuoteModal({ color })`) and clickable thickness chips inside `thickness` (`openQuoteModal({ thickness })`), fix `dir="ltr"` / `text-start` on specs for `/en`, fix `getSpecIcon` `'flexural'` case, render `catalog_pdf_url` on download buttons.
- **`Projects.tsx`:** Consume `useSiteData()`, remove duplicated `staticProjects` & Sanity `client`, remove extra `pt-20`.
- **`Services.tsx` & `About.tsx`:** Consume `useSiteData()` for dynamic Services/About/Catalog PDF, remove extra `pt-20`.
- **`Navbar.tsx`, `Footer.tsx`, `FloatingWhatsApp.tsx`:** Consume `useSiteData()` (`brand_logo`, normalized `buildWhatsAppHref`, social links, `catalog_pdf_url`, dynamic `© 2026` year).
- **`QuoteModal.tsx` & `Contact.tsx`:** Use `executeQuoteSubmission` -> persist to `quote_inquiries` (`source: 'quote_modal'` / `'contact_form'`) with non-blocking timeout -> open normalized `buildWhatsAppHref` or `mailto:`; sync defaults on language switch; close modal on backdrop click; validate required fields before sending.
- **`SEO.tsx`, `index.html`, `public/sitemap.xml`:** Add per-page title/description (`page` prop), dynamic `og:image` (`og_image` media slot), `<link rel="canonical">`, unify address to `5th Industrial Zone` in `index.html`/`SEO.tsx`, align `sitemap.xml` `x-default` to `/ar`.
- Delete unused `src/client.ts` (and verify zero imports remain; keep `@sanity/*` removed or check `package.json`).

- [ ] **Step 4: Run tests, lint, typecheck, and build**

Run: `npx vitest run && npm run typecheck && npm run lint && npm run build`
Expected: All pass with exit `0`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: wire public site to Supabase data, lead capture, swatches, and bug fixes"
```

---

### Task 6: Admin Auth Gate, Command Sidebar Shell & TopBar KPIs

**Files:**
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\App.tsx` (add lazy `/:lang/admin` route outside `<Layout />`)
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Admin.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminAuthGate.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminSidebar.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminTopBar.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminDrawer.tsx` (shared reusable slide-over drawer shell)
- Test: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tests\adminAuthGate.test.tsx`

**Interfaces:**
- Produces:
  - `AdminTabId = 'leads' | 'projects' | 'specs' | 'content' | 'settings'`
  - `AdminAuthGate` (handles `isRestoringSession`, `signInKananaAdmin`, `requestAdminPasswordReset` Forgot Password flow, zero sensitive placeholders)
  - `AdminSidebar` (`#14181F` dark slate command sidebar, RTL/LTR `start` anchored, mobile slide-out drawer)
  - `AdminTopBar` (4 KPI cards + missing-settings readiness banner + refresh + AR/EN switcher + View Site + Sign Out)
  - `AdminDrawer` (reusable RTL/LTR-aware slide-over drawer used across Tasks 7 & 8)

- [ ] **Step 1: Write failing tests in `tests/adminAuthGate.test.tsx`**

Test assertions using `@testing-library/react`:
- While `session === null` and `isRestoringSession === false`, rendering `<Admin />` displays the sign-in form (`data-testid="admin-auth-gate"`) and renders ZERO sidebar (`data-testid="admin-sidebar"`), ZERO KPI cards (`data-testid="admin-topbar-kpis"`), and ZERO CRM/CMS panels.
- Providing an expired `sessionStorage` entry clears `kanana_admin_session_v1` and remains on `AdminAuthGate` without rendering dashboard panels.
- Clicking "Forgot Password" opens the recovery confirmation/input and calls `requestAdminPasswordReset`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/adminAuthGate.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `Admin.tsx`, `AdminAuthGate.tsx`, `AdminSidebar.tsx`, `AdminTopBar.tsx`, `AdminDrawer.tsx`, and wire lazy route in `App.tsx`**

Implement strictly gated rendering (`if (isRestoringSession || !session) return <AdminAuthGate ... />`), clean `#14181F` + `#C65D47` Command Sidebar layout, mobile drawer support, and topbar readiness alerts (e.g. warning if phone/WhatsApp/address/social URLs are missing).

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/adminAuthGate.test.tsx && npm run typecheck`
Expected: PASS and exit `0`.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/pages/Admin.tsx src/components/admin/AdminAuthGate.tsx src/components/admin/AdminSidebar.tsx src/components/admin/AdminTopBar.tsx src/components/admin/AdminDrawer.tsx tests/adminAuthGate.test.tsx
git commit -m "feat: add auth-only admin gate and Command Sidebar dashboard shell"
```

---

### Task 7: Admin Leads CRM & Projects Gallery Manager

**Files:**
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminLeadsCrm.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminProjectsManager.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Admin.tsx` (mount `AdminLeadsCrm` and `AdminProjectsManager`)
- Test: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tests\adminModules1.test.ts`

**Interfaces:**
- Consumes: `AdminDrawer`, `AdminSiteBundle`, `buildWhatsAppHref`, `uploadToKananaBucket`, `setFeaturedProject`
- Produces:
  - Pure exported helpers `buildLeadsCsv(leads: QuoteInquiryRow[]): string` (UTF-8 BOM + safe CSV quoting) and `filterLeads(leads, query, statusFilter, sourceFilter)`
  - Full interactive Lead CRM (filter, search, slide-over inspect/edit status & `admin_notes`, 1-click WhatsApp reply, CSV download, 2-step delete confirmation)
  - Full Projects Manager (category tabs, exclusive Flagship button, active/hidden toggle, `sort_order` up/down reorder, slide-over Add/Edit drawer with `kanana-media` upload & live image preview).

- [ ] **Step 1: Write failing tests in `tests/adminModules1.test.ts`**

Test assertions:
- `buildLeadsCsv` prepends UTF-8 BOM `\uFEFF`, escapes commas/newlines/quotes safely (and neutralizes CSV formula injection starting with `=`, `+`, `-`, `@`).
- `filterLeads` matches Arabic/English company/name/phone/governorate queries and filters accurately by `status` and `source`.
- Project flagship handler calls `setFeaturedProject` so only one project holds `is_featured: true` in resulting state.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/adminModules1.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `AdminLeadsCrm.tsx`, `AdminProjectsManager.tsx`, and mount inside `Admin.tsx`**

- Ensure every DB mutation refreshes `adminBundle` AND calls `refreshSiteData()` so changes appear immediately on public routes.

- [ ] **Step 4: Run tests, lint, and typecheck**

Run: `npx vitest run tests/adminModules1.test.ts && npm run typecheck && npm run lint`
Expected: PASS and exit `0`.

- [ ] **Step 5: Commit**

```bash
git add src/components/admin/AdminLeadsCrm.tsx src/components/admin/AdminProjectsManager.tsx src/pages/Admin.tsx tests/adminModules1.test.ts
git commit -m "feat: implement Admin Leads CRM and Projects Gallery manager"
```

---

### Task 8: Admin Specs/Colors/Products, Content/FAQ, Media/Settings & Full E2E Verification

**Files:**
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminSpecsAndColors.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminContentAndFaq.tsx`
- Create: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\components\admin\AdminMediaAndSettings.tsx`
- Modify: `C:\adobe\student-(mohamed)\Work important\kananaroofing\src\pages\Admin.tsx` (mount remaining 3 modules)
- Test: `C:\adobe\student-(mohamed)\Work important\kananaroofing\tests\adminModules2.test.ts`

**Interfaces:**
- Consumes: `AdminDrawer`, `uploadToKananaBucket`, `updateAdminPassword`, `validateMediaFile`, `validatePdfFile`, `normalizeHexColor`
- Produces:
  - `AdminSpecsAndColors.tsx`: Color picker CRUD (`roof_colors`), quoteable products CRUD (`products_json`), thicknesses & purlin rules CRUD (`thicknesses_json`), 10 spec cards editor (`roof_specs`), and hero starting-price editor.
  - `AdminContentAndFaq.tsx`: Hero headlines/CTAs editor, Services cards CRUD (`services_json`), About story/mission/vision editor (`about_json`), and FAQ CRUD (`faq_items`).
  - `AdminMediaAndSettings.tsx`: `hero_bg`, `brand_logo`, `og_image` uploaders (`kanana-media`), Catalog PDF uploader (`kanana-docs`) + URL field, Factory Address/Phone/WhatsApp/Email/Hours/Maps/Socials form, and in-app Change Password card (`updateAdminPassword`).

- [ ] **Step 1: Write failing unit tests in `tests/adminModules2.test.ts`**

Test assertions:
- Color serializer normalizes hex (`#e07a5f` -> `E07A5F`) and validates non-empty AR/EN labels before saving.
- `products_json` / `thicknesses_json` / `services_json` serializers reject empty arrays or blank AR/EN titles cleanly without corrupting JSON settings.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/adminModules2.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `AdminSpecsAndColors.tsx`, `AdminContentAndFaq.tsx`, `AdminMediaAndSettings.tsx`, and mount inside `Admin.tsx`**

- [ ] **Step 4: Run full unit tests, lint, typecheck, and production build**

Run:
```bash
npx vitest run && npm run typecheck && npm run lint && npm run build
```
Expected: All tests pass, `tsc --noEmit` exits `0`, `eslint` exits `0`, `vite build` succeeds cleanly.

- [ ] **Step 5: Run live E2E browser & Supabase security verification**

1. Create temporary E2E test admin user in Supabase, start Vite preview (`npm run preview`), and inspect via browser subagent across `/ar`, `/en`, `/ar/admin`, `/en/admin` at desktop (`1280x800`) and mobile (`390x844`):
   - Confirm unauthenticated `/ar/admin` renders ONLY the Auth Gate (`0` sidebar/KPI/CRM nodes).
   - Submit a test quote on `/ar`, verify it writes to `quote_inquiries` (`status = 'new'`), sign into `/ar/admin`, confirm the lead appears in CRM, update status/note, edit a project/color/setting, verify live reflection on `/ar`, then clean up test inquiry + test project change + delete the temporary E2E test admin user so `public.admin_users` retains only `kananaroof@gmail.com`.
   - Confirm `0` console errors, `0` HTTP `>=400` errors, and `0` horizontal overflow on desktop & mobile.
2. Run `supabase_mcp:get_advisors` (`security`) to confirm clean posture.

- [ ] **Step 6: Final Commit**

```bash
git add -A
git commit -m "feat: complete Admin Specs, Content/FAQ, Media/Settings modules and verify E2E"
```

---

## Self-Review Results (Verified Against Spec)

- **Spec Coverage:** Every goal and table in [2026-11-30-kanana-roof-admin-design.md](file:///C:/adobe/student-(mohamed)/Work%20important/kananaroofing/docs/superpowers/specs/2026-11-30-kanana-roof-admin-design.md) maps to a task: auth gate & sidebar shell (Task 6), 8 Supabase tables + 2 buckets + RLS + `kananaroof@gmail.com` + `set_featured_project` RPC (Task 3), `SiteDataContext` + deduplicated `staticProjects` (Task 4), public hydration + color swatches + thickness chips + `QuoteModal`/`Contact` lead capture + all audited bug fixes (Task 5), Leads CRM + Projects Manager (Task 7), Specs/Colors/Products + Content/FAQ + Media/PDF/Factory Settings/Change Password + E2E verification (Task 8).
- **Type & Interface Consistency:** `AdminSiteBundle`, `PublicSiteBundle`, `QuoteInquiryRow`, `ProjectRow`, `RoofColorRow`, `RoofSpecRow`, `FaqItemRow`, `SiteSettingsMap`, `ProductOptionItem`, `ThicknessOptionItem`, `setFeaturedProject`, `normalizeWhatsAppPhone`, `buildWhatsAppHref`, `normalizeAdminIdentifier`, and `useSiteData` match consistently across Tasks 2–8.
- **Review Focus Pinning:** All 5 failure modes in `Review Focus` are pinned by explicit tests in Tasks 2, 4, 5, 6, and 7.
