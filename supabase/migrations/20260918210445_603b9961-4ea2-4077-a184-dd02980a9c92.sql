CREATE TABLE public.incident_email_drafts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  recipients text[] NOT NULL DEFAULT '{}',
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX incident_email_drafts_incident_id_key ON public.incident_email_drafts(incident_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_email_drafts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_email_drafts TO authenticated;
GRANT ALL ON public.incident_email_drafts TO service_role;

ALTER TABLE public.incident_email_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY open_incident_email_drafts ON public.incident_email_drafts
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER update_incident_email_drafts_updated_at
BEFORE UPDATE ON public.incident_email_drafts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.incident_email_drafts REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incident_email_drafts;