-- Kanana Roof Admin & Public Hydration Initial Schema
-- Provisioned for dedicated project: kananaroof

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Shared updated_at trigger helper with fixed search_path
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Admin allowlist table
CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_users_select_self"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

-- Admin verification helper (invoker role; relies on admin_users self-SELECT policy and immutable app_metadata)
CREATE OR REPLACE FUNCTION public.is_kanana_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, auth
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.admin_users AS au
        WHERE au.id = (SELECT auth.uid())
      )
      OR COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
    );
$$;

-- 2. Customer quote & contact inquiries (Lead CRM)
CREATE TABLE IF NOT EXISTS public.quote_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'quote_modal' CHECK (source IN ('quote_modal', 'contact_form')),
  name text NOT NULL,
  company text,
  phone text NOT NULL,
  whatsapp text,
  email text,
  governorate text,
  project_type text,
  product text,
  quantity text,
  dimensions text,
  thickness text,
  color text,
  notes text,
  admin_notes text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'quoted', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quote_inquiries_created_at_idx
  ON public.quote_inquiries (created_at DESC);

CREATE INDEX IF NOT EXISTS quote_inquiries_status_idx
  ON public.quote_inquiries (status);

CREATE TRIGGER quote_inquiries_set_updated_at
  BEFORE UPDATE ON public.quote_inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.quote_inquiries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "quote_inquiries_public_insert"
  ON public.quote_inquiries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'new' AND admin_notes IS NULL);

CREATE POLICY "quote_inquiries_admin_select"
  ON public.quote_inquiries
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

CREATE POLICY "quote_inquiries_admin_update"
  ON public.quote_inquiries
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "quote_inquiries_admin_delete"
  ON public.quote_inquiries
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- 3. Executed projects & product gallery
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  category text NOT NULL CHECK (category IN ('hangars', 'farms', 'warehouses', 'canopies', 'products')),
  title_ar text NOT NULL,
  title_en text NOT NULL,
  tag_ar text,
  tag_en text,
  location_ar text,
  location_en text,
  description_ar text,
  description_en text,
  image_url text NOT NULL,
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS projects_single_featured_idx
  ON public.projects (is_featured)
  WHERE is_featured = true;

CREATE INDEX IF NOT EXISTS projects_public_order_idx
  ON public.projects (is_active, is_featured DESC, sort_order ASC, created_at DESC);

CREATE TRIGGER projects_set_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projects_public_select"
  ON public.projects
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (SELECT public.is_kanana_admin()));

CREATE POLICY "projects_admin_insert"
  ON public.projects
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "projects_admin_update"
  ON public.projects
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "projects_admin_delete"
  ON public.projects
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- Atomically promote a single project to flagship inside one transaction
CREATE OR REPLACE FUNCTION public.set_featured_project(target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_kanana_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.projects WHERE id = target_id) THEN
    RAISE EXCEPTION 'Project % not found', target_id
      USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.projects
  SET is_featured = false, updated_at = now()
  WHERE is_featured = true AND id <> target_id;

  UPDATE public.projects
  SET is_featured = true, updated_at = now()
  WHERE id = target_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_featured_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_featured_project(uuid) TO authenticated;

-- 4. ASA roof colors
CREATE TABLE IF NOT EXISTS public.roof_colors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  hex_color text NOT NULL CHECK (hex_color ~ '^[0-9A-Fa-f]{6}$'),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

ALTER TABLE public.roof_colors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "roof_colors_public_select"
  ON public.roof_colors
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (SELECT public.is_kanana_admin()));

CREATE POLICY "roof_colors_admin_insert"
  ON public.roof_colors
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "roof_colors_admin_update"
  ON public.roof_colors
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "roof_colors_admin_delete"
  ON public.roof_colors
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- 5. Engineering specification cards
CREATE TABLE IF NOT EXISTS public.roof_specs (
  id text PRIMARY KEY,
  title_ar text NOT NULL,
  title_en text NOT NULL,
  value_ar text NOT NULL,
  value_en text NOT NULL,
  desc_ar text NOT NULL,
  desc_en text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

ALTER TABLE public.roof_specs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "roof_specs_public_select"
  ON public.roof_specs
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (SELECT public.is_kanana_admin()));

CREATE POLICY "roof_specs_admin_insert"
  ON public.roof_specs
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "roof_specs_admin_update"
  ON public.roof_specs
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "roof_specs_admin_delete"
  ON public.roof_specs
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- 6. Frequently asked questions
CREATE TABLE IF NOT EXISTS public.faq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_ar text NOT NULL,
  question_en text NOT NULL,
  answer_ar text NOT NULL,
  answer_en text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

ALTER TABLE public.faq_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "faq_items_public_select"
  ON public.faq_items
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (SELECT public.is_kanana_admin()));

CREATE POLICY "faq_items_admin_insert"
  ON public.faq_items
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "faq_items_admin_update"
  ON public.faq_items
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "faq_items_admin_delete"
  ON public.faq_items
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- 7. Managed media slots
CREATE TABLE IF NOT EXISTS public.site_media (
  slot_key text PRIMARY KEY,
  label_ar text NOT NULL,
  label_en text NOT NULL,
  media_url text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER site_media_set_updated_at
  BEFORE UPDATE ON public.site_media
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY "site_media_public_select"
  ON public.site_media
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "site_media_admin_insert"
  ON public.site_media
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "site_media_admin_update"
  ON public.site_media
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "site_media_admin_delete"
  ON public.site_media
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- 8. Key-value dynamic settings and structured catalogs
CREATE TABLE IF NOT EXISTS public.site_settings (
  setting_key text PRIMARY KEY,
  setting_value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER site_settings_set_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "site_settings_public_select"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "site_settings_admin_insert"
  ON public.site_settings
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "site_settings_admin_update"
  ON public.site_settings
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()))
  WITH CHECK ((SELECT public.is_kanana_admin()));

CREATE POLICY "site_settings_admin_delete"
  ON public.site_settings
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- 9. Public-read / admin-write storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'kanana-media',
    'kanana-media',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'kanana-docs',
    'kanana-docs',
    true,
    26214400,
    ARRAY['application/pdf']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "kanana_storage_public_select"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('kanana-media', 'kanana-docs'));

CREATE POLICY "kanana_storage_admin_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('kanana-media', 'kanana-docs')
    AND (SELECT public.is_kanana_admin())
  );

CREATE POLICY "kanana_storage_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('kanana-media', 'kanana-docs')
    AND (SELECT public.is_kanana_admin())
  )
  WITH CHECK (
    bucket_id IN ('kanana-media', 'kanana-docs')
    AND (SELECT public.is_kanana_admin())
  );

CREATE POLICY "kanana_storage_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('kanana-media', 'kanana-docs')
    AND (SELECT public.is_kanana_admin())
  );
