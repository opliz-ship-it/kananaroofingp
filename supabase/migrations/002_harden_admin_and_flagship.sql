-- Harden admin verification to rely strictly on public.admin_users allowlist
-- and serialize/validate active flagship project promotion.

CREATE OR REPLACE FUNCTION public.is_kanana_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, auth
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.admin_users AS au
      WHERE au.id = (SELECT auth.uid())
    );
$$;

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

  PERFORM pg_advisory_xact_lock(hashtext('kanana_featured_project'));

  IF NOT EXISTS (
    SELECT 1
    FROM public.projects
    WHERE id = target_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Active project % not found', target_id
      USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.projects
  SET is_featured = false
  WHERE is_featured = true AND id <> target_id;

  UPDATE public.projects
  SET is_featured = true
  WHERE id = target_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_featured_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_featured_project(uuid) TO authenticated;
