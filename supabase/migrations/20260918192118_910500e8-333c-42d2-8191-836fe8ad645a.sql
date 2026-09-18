ALTER TABLE public.incidents ADD COLUMN IF NOT EXISTS severity_locked boolean NOT NULL DEFAULT false;
ALTER TABLE public.incidents ADD COLUMN IF NOT EXISTS closed_reason text;

CREATE TABLE IF NOT EXISTS public.incident_severity_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  specialist_id uuid REFERENCES public.specialists(id) ON DELETE SET NULL,
  from_severity text NOT NULL,
  to_severity text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_severity_changes TO authenticated;
GRANT SELECT, INSERT ON public.incident_severity_changes TO anon;
GRANT ALL ON public.incident_severity_changes TO service_role;

ALTER TABLE public.incident_severity_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "open_incident_severity_changes" ON public.incident_severity_changes
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.incident_severity_changes REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incident_severity_changes;

CREATE INDEX IF NOT EXISTS incident_severity_changes_incident_idx
  ON public.incident_severity_changes (incident_id, created_at DESC);