-- Visitor counter. Only admins can read it, on the Visitors section of the admin page.
-- No name, phone or IP address is stored. visitor_id is a random number that the browser makes new every day,
-- so a person who comes back on another day counts again on that day.

CREATE TABLE public.site_visits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visited_at timestamptz NOT NULL DEFAULT now(),
  visitor_id uuid NOT NULL,
  path text NOT NULL CHECK (path ~ '^/[a-z0-9/-]{0,40}$'),
  source text NOT NULL CHECK (source IN ('qr_or_typed', 'direct', 'facebook', 'instagram', 'google', 'whatsapp', 'x', 'other')),
  device text NOT NULL CHECK (device IN ('phone', 'tablet', 'computer'))
);

CREATE INDEX site_visits_visited_at_idx ON public.site_visits (visited_at DESC);

ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;

-- A visitor can add a row and nothing else, and cannot choose its time.
REVOKE ALL ON public.site_visits FROM PUBLIC, anon, authenticated;
GRANT INSERT (visitor_id, path, source, device) ON public.site_visits TO anon, authenticated;
GRANT SELECT ON public.site_visits TO authenticated;

CREATE POLICY "site_visits_public_insert"
  ON public.site_visits
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (visitor_id IS NOT NULL AND char_length(path) <= 41);

CREATE POLICY "site_visits_admin_select"
  ON public.site_visits
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_kanana_admin()));

-- The figures for the admin page. It runs with the rights of the caller, so anyone else gets zeros.
CREATE FUNCTION public.visit_stats(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH span AS (
    SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS today,
           least(greatest(p_days, 1), 90) AS days
  ),
  v AS (
    SELECT (s.visited_at AT TIME ZONE 'Africa/Cairo')::date AS day, s.visitor_id, s.path, s.source, s.device
    FROM public.site_visits AS s, span
    WHERE s.visited_at >= ((span.today - (span.days - 1))::timestamp AT TIME ZONE 'Africa/Cairo')
  ),
  per_day AS (
    SELECT day, count(DISTINCT visitor_id) AS visitors, count(*) AS views FROM v GROUP BY day
  )
  SELECT jsonb_build_object(
    'days', (
      SELECT jsonb_agg(jsonb_build_object(
               'day', g.day::date,
               'visitors', coalesce(p.visitors, 0),
               'views', coalesce(p.views, 0)) ORDER BY g.day)
      FROM span
      CROSS JOIN LATERAL generate_series(
        (span.today - (span.days - 1))::timestamp, span.today::timestamp, interval '1 day') AS g(day)
      LEFT JOIN per_day AS p ON p.day = g.day::date
    ),
    'sources', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('key', t.source, 'visitors', t.n) ORDER BY t.n DESC, t.source), '[]'::jsonb)
      FROM (SELECT source, count(DISTINCT visitor_id) AS n FROM v GROUP BY source) AS t
    ),
    'devices', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('key', t.device, 'visitors', t.n) ORDER BY t.n DESC, t.device), '[]'::jsonb)
      FROM (SELECT device, count(DISTINCT visitor_id) AS n FROM v GROUP BY device) AS t
    ),
    'pages', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('key', t.path, 'visitors', t.n) ORDER BY t.n DESC, t.path), '[]'::jsonb)
      FROM (SELECT path, count(DISTINCT visitor_id) AS n FROM v GROUP BY path) AS t
    )
  );
$$;

REVOKE ALL ON FUNCTION public.visit_stats(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.visit_stats(integer) TO authenticated;
