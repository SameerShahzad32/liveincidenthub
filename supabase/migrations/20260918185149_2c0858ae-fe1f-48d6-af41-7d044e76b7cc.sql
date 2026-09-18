CREATE TABLE public.linear_ticket_drafts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  users_impacted_count integer NOT NULL DEFAULT 0,
  steps_to_reproduce text NOT NULL DEFAULT '',
  likely_cause text NOT NULL DEFAULT '',
  severity text NOT NULL DEFAULT 'medium',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX linear_ticket_drafts_incident_id_key ON public.linear_ticket_drafts(incident_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.linear_ticket_drafts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.linear_ticket_drafts TO authenticated;
GRANT ALL ON public.linear_ticket_drafts TO service_role;

ALTER TABLE public.linear_ticket_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY open_linear_ticket_drafts ON public.linear_ticket_drafts
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_linear_ticket_drafts_updated_at
BEFORE UPDATE ON public.linear_ticket_drafts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.linear_ticket_drafts REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.linear_ticket_drafts;