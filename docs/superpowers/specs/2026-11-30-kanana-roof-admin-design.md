# Kanana Roof — Bilingual Admin Dashboard & Dynamic Backend Design Specification

**Date:** 2026-11-30  
**Repository:** `C:\adobe\student-(mohamed)\Work important\kananaroofing` (`https://github.com/opliz-ship-it/kananaroofingp.git`)  
**Status:** Ready for Owner Approval (Builder Check Completed & Resolved)  

---

## 1. Intent & Why

**Kanana Roof** (`kananaroof.com`) currently runs as a static React 19 + Vite SPA (`src/data/content.ts` and hardcoded 17 `staticProjects` with an unconfigured Sanity fallback `jvy33o8t`). Customer quote requests (`QuoteModal.tsx`) and contact inquiries (`Contact.tsx`) only open `wa.me` or `mailto:` links without persisting lead records, and updating factory photos, project showcases, colors, or contact details requires editing source files and redeploying.

The owner wants a **dedicated bilingual Admin Dashboard (`/:lang/admin`)** modeled functionally on the sibling **Egypt China for ASA** admin portal (`Supabase Auth + RLS + Lead CRM + CMS + Cloud Media`), **but with a brand-new visual design** tailored to Kanana Roof's identity (replacing ASA's Imperial Navy/Gold top-tab layout with an Industrial Slate & Terracotta Command Sidebar + Slide-over Drawer experience), while keeping all public site pages clean (no inline edit overlays on public routes).

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Strict Auth-Only Admin Gate (`/:lang/admin`):** Hide all dashboard KPIs, sidebar navigation, tabs, and data tables behind a clean sign-in screen until authenticated with Supabase Auth and verified in `public.admin_users`. Support seamless session restoration (`sessionStorage`) without flashing sensitive UI.
2. **New Visual Identity ("Command Sidebar & Slide-Over Drawers"):**
   - Dedicated layout for `/ar/admin` and `/en/admin` (does NOT share the public `Navbar`/`Footer`).
   - Full RTL/LTR bilingual support (`ar` / `en`) and code-splitting via `React.lazy` so regular site visitors download zero admin bundle bytes.
3. **Full 5-Module Management Scope:**
   - **Leads & Quote CRM:** Persist every submission from `QuoteModal` and `Contact` into Supabase (`quote_inquiries`) before triggering WhatsApp/Email; filter/search, update status (`new` -> `reviewed` -> `quoted` -> `closed`), save internal follow-up notes, 1-click WhatsApp reply, CSV export, and delete.
   - **Projects & Gallery Manager:** Full CRUD for projects (`projects` table), including photo upload (`kanana-media` bucket), category (`hangars`, `farms`, `warehouses`, `canopies`, `products`), exclusive single-flagship `is_featured` toggle, sort order, visibility (`is_active`), and bilingual titles/tags/locations/descriptions. Seeded cleanly with all 17 existing static projects so nothing disappears on launch; both `Home.tsx` and `Projects.tsx` render all active projects sorted by `is_featured DESC, sort_order ASC, created_at DESC`.
   - **Products, Colors & Technical Specs Manager:** Toggle/reorder the 8 ASA factory colors (`hex_color`, AR/EN labels, `is_active`), manage quoteable product lines (`products_json` — the 7 products shown in `QuoteModal`), thicknesses (`thicknesses_json` — `2.0 mm / 2.5 mm / 3.0 mm` + purlin rules), engineering spec cards (`roof_specs`), and the hero starting-price callout. On `Home.tsx` (`#specs`), the Colors card displays clickable visual color swatches (`hex_color` + tooltip) and the Thickness card displays clickable thickness chips that open `QuoteModal` prefilled with the selected color/thickness, while the active color/thickness summaries auto-sync with `QuoteModal`.
   - **Site Content & FAQ Manager:** Manage Hero copy/CTAs, Services items, About mission/vision/values, and FAQ Q&A entries with instant static fallback from `content.ts`.
   - **Media, Factory Settings & Catalog PDF:** Manage active visual slots (`hero_bg`, `brand_logo`, `og_image`), Factory Address, Phone, WhatsApp, Email, Working Hours, Google Maps link/coordinates, Social links (Facebook, X, Instagram), and downloadable Catalog PDF upload (`kanana-docs`) / URL override.
4. **Live Public Hydration with Zero-Flash Fallback:** Wrap the public site in a `SiteDataProvider` that immediately renders static defaults (`content.ts` + `staticProjects` fallback) and seamlessly applies live Supabase overrides when fetched, preventing blank screens or layout shift if offline.
5. **Preserve Existing Uncommitted Copy + Fix Verified Bugs:** Keep all 5 uncommitted Nov 18 copy updates (*"100% virgin, recycle-free single-body UPVC with ASA surface shield"*) intact and fix verified issues discovered during codebase audit:
   - Unify factory address discrepancy (`7th Industrial Zone` in `index.html`/`SEO.tsx` vs `5th Industrial Zone, Plot 115` in `content.ts`/`Home.tsx`/`Projects.tsx`) via the central `site_settings` baseline (defaulting to `5th Industrial Zone, Plot 115`).
   - Fix `Projects.tsx` `static-15` thermal reduction mismatch (`60%` -> `28.5%`).
   - Fix `Home.tsx` hardcoded `dir="rtl"` / `text-right` on spec badges & descriptions so `/en` renders proper LTR.
   - Fix `Home.tsx` `getSpecIcon` key (`'strength'` -> `'flexural'`).
   - Remove redundant `pt-20` spacing below sticky `Navbar` on `About`, `Services`, `Projects`, and `Contact`.
   - Fix `QuoteModal.tsx` validation (`type="submit"` or manual form validation before WhatsApp/email so `required` fields cannot be bypassed), sync defaults when toggling language, allow backdrop click to close, and read phone/email from live settings.
   - Fix `Footer.tsx` copyright year (`2025` -> `2026` or dynamic current year) and `SEO.tsx` per-route title/description, `og:image`, `<link rel="canonical">`, and `sitemap.xml` `x-default` consistency (`/ar`).
   - Fix `src/main.tsx` import (`'./App.jsx'` -> `'./App'`) and extend `eslint.config.js` to lint `.ts`/`.tsx` files.

### Non-Goals
- **No inline edit buttons on public pages:** Confirmed by the owner; editing happens exclusively inside `/:lang/admin`.
- **No Next.js migration:** Keep React 19 + Vite + `react-router-dom` + Vercel SPA deployment (`vercel.json`).
- **No shared DB with `egypt-china-asa`:** Never connect to or modify `sahckfcxcdodjqvhdfdu`.
- **No admin password or `service_role` key in client code:** All admin writes go through Supabase Auth JWTs verified against Postgres RLS.

### Anti-Goals
- Copying ASA's Navy/Gold top-tab box UI verbatim.
- Breaking public site rendering if Supabase is unavailable or unseeded.
- Breaking existing `/ar/...` and `/en/...` URLs or `QuoteModal` WhatsApp handoff speed (if the DB insert fails/times out, still allow the user's WhatsApp/email action to open cleanly while logging the error, or save async without blocking user conversion).

---

## 3. Approaches Considered & Chosen Architecture

During discovery, three approaches were evaluated:

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **Path A: Dedicated `kananaroof` Supabase Project + `/:lang/admin` in Vite SPA** | Provision a dedicated Supabase project under org `opliz` (`Auth + Postgres + RLS + Storage`), add lazy-loaded `/:lang/admin` route + `SiteDataProvider` directly inside `kananaroofing`. | Clean security isolation from ASA; zero extra server to maintain; works seamlessly with Vercel static SPA; replaces unused Sanity fallback (`jvy33o8t`). | **Chosen** |
| **Path B: Hybrid Sanity (`jvy33o8t`) + Supabase for CRM** | Deploy Sanity Studio externally for projects/images + custom `/admin` only for leads and settings. | Splits workflow across 2 logins/dashboards; Sanity UI cannot match the requested custom design; requires separate Studio setup. | Rejected |
| **Path C: Full Next.js Rewrite + Supabase** | Rebuild `kananaroofing` into Next.js App Router like `ASA`. | High rewrite effort (~3–4x scope) and regression risk with minimal benefit since Supabase Auth + RLS + Storage work directly from Vite SPA. | Rejected |

---

## 4. Visual Design Direction ("Command Sidebar & Slide-Over Drawers")

Completely distinct from ASA's boxed Navy/Gold top-tabs layout:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ [SIDEBAR: #14181F Dark Slate] │ [TOPBAR: Glass Sticky Header]           │
│                               │  Title + Readiness Badge + Refresh      │
│  [Logo] Kanana Roof Admin     ├─────────────────────────────────────────┤
│  ─────────────────────────    │ ┌────────┐ ┌────────┐ ┌────────┐ ┌────┐│
│  ● 01. الطلبات و CRM   (3)    │ │ New    │ │ Active │ │ Colors │ │Live││
│  ○ 02. معرض المشاريع   (17)   │ │ Leads  │ │Projects│ │ /Specs │ │Sync││
│  ○ 03. الألوان والمواصفات     │ └────────┘ └────────┘ └────────┘ └────┘│
│  ○ 04. المحتوى والأسئلة       ├─────────────────────────────────────────┤
│  ○ 05. المصنع والوسائط والـPDF│  WORKSPACE CANVAS (#F6F7F9)             │
│                               │  - Filter Pills + Search                │
│  ─────────────────────────    │  - Crisp 1px-bordered Cards / Table     │
│  [AR/EN]  [↗ View Site]       │  - Clicking "Edit/Add" opens a clean    │
│  [Sign Out]                   │    Slide-Over Drawer on the side        │
└───────────────────────────────┴─────────────────────────────────────────┘
```

### Visual Tokens & UX Principles
- **Palette:** Deep Graphite Sidebar (`#14181F`), Slate Surface (`#1C222B` for active/hover sidebar items), Terracotta Brand Accent (`#C65D47` primary / `#E07A5F` highlight), Clean Architectural Workspace (`#F6F7F9`), Elevated Cards (`#FFFFFF` with `1px solid #E5E7EB` and subtle elevation), Status pills (`Emerald` for active/closed, `Amber` for pending/new, `Rose` for alerts/delete).
- **RTL & LTR Aware:** Sidebar pins to `start` (right in `/ar`, left in `/en`); slide-over edit drawers slide in from `end` (left in `/ar`, right in `/en`). On mobile (`< lg`), sidebar collapses into a clean slide-out drawer triggered from the topbar.
- **Unauthenticated Screen:** Centered split/card Auth Gate on a dark slate gradient backdrop with Kanana logo, `username or email` + `password` inputs, non-flashing `isRestoringSession` check, clear error banner, and a "Back to Website" link. Zero admin tabs, KPI counts, or sidebar items render while `session === null`.

---

## 5. Backend & Data Architecture (Dedicated Supabase Project)

### 5.1 Provisioning
- Create a new Supabase project named **`kananaroof`** in organization **`opliz`** (`xflboczqtevqirzbkigc`), region `eu-central-1` (matching `egypt-china-asa`).
- Store `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local `.env.local` (gitignored) AND expose safe fallback public URL + publishable key constants in `src/lib/supabase.ts` (same pattern as ASA; publishable anon key is safe for client bundles because RLS enforces all security) + configure Vercel env vars when deploying.

### 5.2 Database Schema (Postgres + RLS)

#### 1. `public.admin_users`
- `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `email text NOT NULL UNIQUE`
- `display_name text`
- `created_at timestamptz NOT NULL DEFAULT now()`
- **Helper function:** `public.is_kanana_admin()` (`SECURITY DEFINER` or `STABLE` SQL checking `EXISTS (SELECT 1 FROM public.admin_users WHERE id = auth.uid())` OR `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`).
- **RLS:** `SELECT` allowed only for `authenticated` where `auth.uid() = id`. No public read/write.

#### 2. `public.quote_inquiries`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `source text NOT NULL DEFAULT 'quote_modal' CHECK (source IN ('quote_modal', 'contact_form'))`
- `name text NOT NULL`
- `company text`
- `phone text NOT NULL`
- `whatsapp text`
- `email text`
- `governorate text`
- `project_type text`
- `product text`
- `quantity text`
- `dimensions text`
- `thickness text`
- `color text`
- `notes text`
- `admin_notes text`
- `status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'quoted', 'closed'))`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- **RLS:**
  - `INSERT` allowed for `anon, authenticated` ONLY with `WITH CHECK (status = 'new' AND admin_notes IS NULL)`.
  - `SELECT`, `UPDATE`, `DELETE` allowed ONLY for `authenticated` passing `public.is_kanana_admin()`.

#### 3. `public.projects`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `slug text NOT NULL UNIQUE` (seeded with `'static-10'`, `'static-2'`, etc. so existing 17 projects map cleanly)
- `category text NOT NULL CHECK (category IN ('hangars', 'farms', 'warehouses', 'canopies', 'products'))`
- `title_ar text NOT NULL`
- `title_en text NOT NULL`
- `tag_ar text`
- `tag_en text`
- `location_ar text`
- `location_en text`
- `description_ar text`
- `description_en text`
- `image_url text NOT NULL` (either bundled fallback key like `asset:project10` or full `https://...` Storage URL)
- `is_featured boolean NOT NULL DEFAULT false` *(single exclusive flagship enforced via partial unique index `WHERE is_featured = true` + Admin helper clearing any prior flagship before setting a new one)*
- `is_active boolean NOT NULL DEFAULT true`
- `sort_order integer NOT NULL DEFAULT 0`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- **RLS:** Public `SELECT` where `is_active = true OR public.is_kanana_admin()`. `INSERT`/`UPDATE`/`DELETE` strictly `public.is_kanana_admin()`.

#### 4. `public.roof_colors`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `code text NOT NULL UNIQUE` (e.g., `'white'`, `'cafe'`, `'dark-grey'`, `'light-grey'`, `'terracotta'`, `'orange'`, `'navy-blue'`, `'light-blue'`)
- `name_ar text NOT NULL`
- `name_en text NOT NULL`
- `hex_color text NOT NULL` (6-char hex without `#`, validated; seeded with standard initial approximations editable in Admin Color Picker: White `F7F8F6`, Cafe `8B5A3C`, Dark Grey `43474D`, Light Grey `C5C9CE`, Terracotta `C65D47`, Orange `EA580C`, Navy Blue `0F3B5F`, Light Blue `0089B6`)
- `is_active boolean NOT NULL DEFAULT true`
- `sort_order integer NOT NULL DEFAULT 0`
- **RLS:** Public `SELECT` (`is_active = true OR public.is_kanana_admin()`), admin-only mutations.

#### 5. `public.roof_specs`
- `id text PRIMARY KEY` (matches existing spec keys: `'thickness'`, `'dimensions'`, `'weight'`, `'colors'`, `'thermal'`, `'sound'`, `'corrosion'`, `'fire'`, `'flexural'`, `'warranty'`)
- `title_ar text NOT NULL`
- `title_en text NOT NULL`
- `value_ar text NOT NULL`
- `value_en text NOT NULL`
- `desc_ar text NOT NULL`
- `desc_en text NOT NULL`
- `is_active boolean NOT NULL DEFAULT true`
- `sort_order integer NOT NULL DEFAULT 0`
- **Note:** For `'colors'` and `'thickness'`, the public UI automatically derives the active count/color list and thickness options from `roof_colors` and `thicknesses_json` while preserving editable titles/descriptions.
- **RLS:** Public `SELECT` (`is_active = true OR public.is_kanana_admin()`), admin-only mutations.

#### 6. `public.faq_items`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `question_ar text NOT NULL`
- `question_en text NOT NULL`
- `answer_ar text NOT NULL`
- `answer_en text NOT NULL`
- `is_active boolean NOT NULL DEFAULT true`
- `sort_order integer NOT NULL DEFAULT 0`
- **RLS:** Public `SELECT` (`is_active = true OR public.is_kanana_admin()`), admin-only mutations.

#### 7. `public.site_media`
- `slot_key text PRIMARY KEY` (`hero_bg`, `brand_logo`, `og_image` — each actively wired to `Home.tsx`, `Navbar.tsx`/`Footer.tsx`, and `SEO.tsx`)
- `label_ar text NOT NULL`
- `label_en text NOT NULL`
- `media_url text NOT NULL`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- **RLS:** Public `SELECT`, admin-only `INSERT`/`UPDATE`/`DELETE`.

#### 8. `public.site_settings`
- `setting_key text PRIMARY KEY`
- `setting_value text NOT NULL`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- **Keys managed:** `company_name_ar`, `company_name_en`, `hero_title_ar`, `hero_title_en`, `hero_subtitle_ar`, `hero_subtitle_en`, `hero_description_ar`, `hero_description_en`, `hero_starting_price_ar`, `hero_starting_price_en`, `phone`, `display_phone`, `whatsapp`, `email`, `address_ar`, `address_en`, `working_hours_ar`, `working_hours_en`, `website`, `google_maps_url`, `google_maps_embed_url`, `facebook_url`, `x_url`, `instagram_url`, `catalog_pdf_url`, `products_json`, `thicknesses_json`, `services_json`, `about_json`.
- **RLS:** Public `SELECT`, admin-only `INSERT`/`UPDATE`/`DELETE`.

### 5.3 Storage Bucket (`kanana-media`)
- Create public read bucket `kanana-media` with `5 MB` (`5242880` bytes) file limit and allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
- **Note on PDF Catalog:** Because the existing `public/kanana-roofing-catalog.pdf` is `21.58 MB` (>5 MB), Tab 5 (`Factory, Media & PDF`) allows setting a hosted `catalog_pdf_url` (defaulting to `/kanana-roofing-catalog.pdf`) or optionally uploading PDFs only if a separate `kanana-docs` bucket (`25 MB`, `application/pdf`) is created. Let's include a dedicated `kanana-docs` bucket (`25 MB`, `application/pdf`) OR URL input so the owner can both replace the PDF directly or paste an external link! *(Wait: Supabase free tier max file upload per object is 50 MB, so a `25 MB` `kanana-docs` bucket works cleanly on Supabase!)*
- **Storage RLS (`storage.objects`):** Public `SELECT` on `kanana-media` and `kanana-docs`; `INSERT`/`UPDATE`/`DELETE` restricted to `public.is_kanana_admin()`.

---

## 6. Auth, Recovery & Username Login Design

- **Real Mailbox + Username Alias:** Provision the initial admin user under the company's real mailbox **`kananaroof@gmail.com`**. On the login form, accept either full email OR bare username `kananaroof` (normalized case-insensitively: if input has no `@` and matches `kananaroof`, map to `kananaroof@gmail.com`; otherwise show explicit email hint or invalid-credentials message).
- **Password Recovery & In-App Password Change:**
  - Include a **"Forgot Password"** trigger on `AdminAuthGate` calling Supabase `/auth/v1/recover` so recovery emails land in `kananaroof@gmail.com` (`redirect_to` pointing to `/:lang/admin`).
  - Include a **"Change Password"** section inside Admin Settings calling `PUT /auth/v1/user` with the active JWT.
- **Zero credentials in source code:** No default password or real username placeholder is committed anywhere (`placeholder="username / email"`).
- **Provisioning & E2E Testing Hygiene:** Set an initial temporary password out-of-band (or trigger a recovery invite to `kananaroof@gmail.com`) during Supabase provisioning. During automated E2E verification, test via an isolated temporary admin user that is deleted immediately afterward so `public.admin_users` retains only the owner's account.
- Store session token object (`accessToken`, `refreshToken`, `email`, `expiresAt`) in `window.sessionStorage` (`kanana_admin_session_v1`) with automatic silent refresh check on page reload.

---

## 7. Frontend Architecture & Module Map

### New / Updated Files in `kananaroofing`
1. `src/lib/supabase.ts` — Typed Supabase REST/Auth/Storage client (no `@supabase/supabase-js` bloat needed, or clean `fetch` wrapper mirroring ASA's proven zero-overhead pattern + URL sanitizers `isValidHttpUrl`, `isValidAssetUrl`, `normalizeWhatsAppPhone`, `buildWhatsAppHref`, `normalizeHexColor`).
2. `src/data/staticProjects.ts` — Deduplicated single source of truth for the 17 static fallback projects (resolving `static-15` thermal reduction mismatch `60%` -> `28.5%` and resolving local asset imports cleanly via an `asset:...` key map).
3. `src/context/SiteDataContext.tsx` — Fetches public Supabase bundle (`projects`, `roof_colors`, `roof_specs`, `faq_items`, `site_media`, `site_settings`) on mount, merges with `content.ts` + `staticProjects` fallbacks, and exposes `refreshSiteData()` so Admin edits reflect immediately across all pages without a hard reload.
4. `src/App.tsx` — Add lazy-loaded `<Route path="admin" element={<Suspense ...><Admin /></Suspense>} />` inside `/:lang` *outside* `<Layout />` (so the Admin Command Sidebar uses the full viewport without the public Navbar/Footer/FloatingWhatsApp overlapping it!).
5. Public pages & components wired to `useSiteData()`:
   - `Home.tsx`, `Projects.tsx`, `Services.tsx`, `About.tsx`, `Contact.tsx`, `Navbar.tsx`, `Footer.tsx`, `FloatingWhatsApp.tsx`, `QuoteModal.tsx`, `SEO.tsx`.
   - `QuoteModal.tsx` & `Contact.tsx`: On submit, insert row into `quote_inquiries` (`source: 'quote_modal'` or `'contact_form'`, `status: 'new'`) with non-blocking timeout/fallback before opening WhatsApp/Email, and enforce HTML5/custom required-field validation before sending.
6. Modular Admin UI (`src/pages/Admin.tsx` + `src/components/admin/`):
   - `AdminAuthGate.tsx` — Standalone dark-slate authentication gate.
   - `AdminSidebar.tsx` — Responsive Command Sidebar + mobile drawer.
   - `AdminTopBar.tsx` — KPI summary strip + readiness alerts + refresh + locale switcher + back-to-site.
   - `AdminLeadsCrm.tsx` — Quote & contact leads table/cards, search, status/source filters, slide-over lead inspection drawer (edit status + internal notes, 1-click WhatsApp reply), CSV export, delete with confirmation.
   - `AdminProjectsManager.tsx` — Grid/list view of projects, category filter, flagship featured toggle, active/hidden toggle, slide-over editor drawer with drag/click image upload to `kanana-media`, reorder arrows (`sort_order`).
   - `AdminSpecsAndColors.tsx` — Live color swatch manager (color picker + hex + AR/EN names + active toggle), quoteable products list (`products_json`), thicknesses/purlin rules editor (`thicknesses_json`), and 10 engineering spec cards editor + starting price string.
   - `AdminContentAndFaq.tsx` — Hero text editor, Services items editor, About summary editor, and FAQ items CRUD.
   - `AdminMediaAndSettings.tsx` — `hero_bg`, `brand_logo`, and `og_image` uploaders, Catalog PDF uploader (`kanana-docs`) / URL field, Factory Address, Phone, WhatsApp, Email, Hours, Maps URLs, Social Links (Facebook, X, Instagram), and in-app Change Password form.

---

## 8. Verification Plan (Post-Implementation)

1. **Static & Type Safety:** `tsc --noEmit`, `npm run lint` (covering `.ts`/`.tsx`), `npm run build` all pass with exit code `0` and zero `any` / `@ts-ignore`.
2. **Database & Security Verification:** Confirm `rls_enabled = true` on all 8 tables + `storage.objects`, test `anon` cannot `SELECT`/`UPDATE`/`DELETE` `quote_inquiries` or `admin_users`, verify `anon` can insert `quote_inquiries` only with `status = 'new'`, and run Supabase `get_advisors`.
3. **Browser E2E Verification (`playwright` / browser subagent):**
   - Verify `/ar/admin` & `/en/admin` show ONLY the Auth Gate while signed out (zero KPI/sidebar/panel leak in DOM).
   - Verify public `QuoteModal` & `Contact` submissions validate required fields, insert into `quote_inquiries`, and open WhatsApp cleanly.
   - Verify authenticated Admin flow: sign in, view/filter/update a lead in CRM, edit/upload a project photo, toggle a color, update a factory setting, verify live update on `/ar` & `/en` with `0` console/HTTP `>=400` errors and `0` horizontal overflow on desktop (`1280px`) and mobile (`390px`).
4. **Git & Deployment:** Commit cleanly (preserving the Nov 18 copy updates) after owner review and verify Vercel production build.

---

## 9. Left to the Builder

- Exact internal sub-component props, form state helpers, toast feedback component, and Tailwind utility composition inside `src/components/admin/*`.
- Exact SQL migration chunk ordering and seed script formatting (`seed_initial_data.sql`) derived from `src/data/content.ts` and `src/data/staticProjects.ts`.
- Visual micro-animations and slide-over drawer transition timings within the defined `#14181F` / `#C65D47` / `#F6F7F9` design tokens.
