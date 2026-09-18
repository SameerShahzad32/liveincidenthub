
CREATE TABLE public.specialists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  avatar_color text NOT NULL DEFAULT '#6366f1',
  is_online boolean NOT NULL DEFAULT false,
  current_shift_region text NOT NULL DEFAULT 'EMEA',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  status text NOT NULL DEFAULT 'forming',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  ticket_count integer NOT NULL DEFAULT 0,
  severity text NOT NULL DEFAULT 'medium',
  affected_area text NOT NULL DEFAULT 'unknown',
  category text NOT NULL DEFAULT 'other'
);

CREATE TABLE public.tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  user_email text NOT NULL,
  subject text NOT NULL,
  body_text text NOT NULL,
  category text NOT NULL DEFAULT 'other',
  incident_id uuid REFERENCES public.incidents(id) ON DELETE SET NULL,
  added_by_specialist_id uuid REFERENCES public.specialists(id) ON DELETE SET NULL
);
CREATE INDEX tickets_submitted_at_idx ON public.tickets (submitted_at DESC);
CREATE INDEX tickets_incident_idx ON public.tickets (incident_id);

CREATE TABLE public.incident_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  specialist_id uuid REFERENCES public.specialists(id) ON DELETE SET NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.incident_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  suggested_response_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.escalation_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  specialist_id uuid NOT NULL REFERENCES public.specialists(id) ON DELETE CASCADE,
  voted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (incident_id, specialist_id)
);

CREATE TABLE public.escalation_packets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  generated_at timestamptz NOT NULL DEFAULT now(),
  summary_text text NOT NULL,
  example_ticket_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft'
);

CREATE TABLE public.stream_lock (
  id text PRIMARY KEY,
  holder text NOT NULL,
  heartbeat_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.specialists TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incidents TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tickets TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_notes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_responses TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.escalation_votes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.escalation_packets TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stream_lock TO anon, authenticated;
GRANT ALL ON public.specialists, public.incidents, public.tickets, public.incident_notes,
  public.incident_responses, public.escalation_votes, public.escalation_packets, public.stream_lock TO service_role;

ALTER TABLE public.specialists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalation_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalation_packets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stream_lock ENABLE ROW LEVEL SECURITY;

CREATE POLICY "open_specialists" ON public.specialists FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_incidents" ON public.incidents FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_tickets" ON public.tickets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_incident_notes" ON public.incident_notes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_incident_responses" ON public.incident_responses FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_escalation_votes" ON public.escalation_votes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_escalation_packets" ON public.escalation_packets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "open_stream_lock" ON public.stream_lock FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.specialists REPLICA IDENTITY FULL;
ALTER TABLE public.incidents REPLICA IDENTITY FULL;
ALTER TABLE public.tickets REPLICA IDENTITY FULL;
ALTER TABLE public.incident_notes REPLICA IDENTITY FULL;
ALTER TABLE public.incident_responses REPLICA IDENTITY FULL;
ALTER TABLE public.escalation_votes REPLICA IDENTITY FULL;
ALTER TABLE public.escalation_packets REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.specialists;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incident_notes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incident_responses;
ALTER PUBLICATION supabase_realtime ADD TABLE public.escalation_votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.escalation_packets;

-- Specialists
INSERT INTO public.specialists (id, name, avatar_color, is_online, current_shift_region) VALUES
 ('11111111-1111-4111-8111-000000000001','Maya Lindqvist','#f97316',true,'EMEA'),
 ('11111111-1111-4111-8111-000000000002','Diego Alvarez','#06b6d4',true,'Americas'),
 ('11111111-1111-4111-8111-000000000003','Priya Raman','#a855f7',true,'APAC'),
 ('11111111-1111-4111-8111-000000000004','Tom Okafor','#22c55e',true,'EMEA'),
 ('11111111-1111-4111-8111-000000000005','Hana Sato','#eab308',false,'APAC'),
 ('11111111-1111-4111-8111-000000000006','Ruth Delgado','#ef4444',false,'Americas');

-- Resolved past incidents
INSERT INTO public.incidents (id, title, status, created_at, resolved_at, ticket_count, severity, affected_area, category) VALUES
 ('22222222-2222-4222-8222-000000000001','Custom domain verification failing for new domains','resolved', now() - interval '6 days', now() - interval '6 days' + interval '52 minutes', 9,'high','Domains / DNS','domain_verification'),
 ('22222222-2222-4222-8222-000000000002','Cloud project provisioning timeouts in EU region','resolved', now() - interval '3 days', now() - interval '3 days' + interval '2 hours 14 minutes', 14,'critical','Cloud / Provisioning','cloud_outage'),
 ('22222222-2222-4222-8222-000000000003','Chat messages failing to send intermittently','resolved', now() - interval '28 hours', now() - interval '26 hours', 6,'medium','Chat / Messaging','chat_error');

INSERT INTO public.incident_notes (incident_id, specialist_id, content, created_at) VALUES
 ('22222222-2222-4222-8222-000000000001','11111111-1111-4111-8111-000000000001','Four users in 10 minutes all say TXT record verification is stuck on "pending".', now() - interval '6 days' + interval '3 minutes'),
 ('22222222-2222-4222-8222-000000000001','11111111-1111-4111-8111-000000000003','Reproduced with a fresh domain. Verification job never picks the record up.', now() - interval '6 days' + interval '12 minutes'),
 ('22222222-2222-4222-8222-000000000001','11111111-1111-4111-8111-000000000002','Engineering says the DNS resolver cache was poisoned by a bad upstream. Flush in progress.', now() - interval '6 days' + interval '35 minutes'),
 ('22222222-2222-4222-8222-000000000001','11111111-1111-4111-8111-000000000001','Verified fixed on three affected accounts. Closing out.', now() - interval '6 days' + interval '50 minutes'),
 ('22222222-2222-4222-8222-000000000002','11111111-1111-4111-8111-000000000004','Big wave of "project stuck deploying" reports, all EU.', now() - interval '3 days' + interval '5 minutes'),
 ('22222222-2222-4222-8222-000000000002','11111111-1111-4111-8111-000000000001','Escalated to platform on-call. Status page updated.', now() - interval '3 days' + interval '22 minutes'),
 ('22222222-2222-4222-8222-000000000002','11111111-1111-4111-8111-000000000002','Root cause: quota exhaustion on the EU provisioning pool.', now() - interval '3 days' + interval '1 hour'),
 ('22222222-2222-4222-8222-000000000002','11111111-1111-4111-8111-000000000004','Pool expanded, backlog drained, all pending projects created.', now() - interval '3 days' + interval '2 hours 10 minutes'),
 ('22222222-2222-4222-8222-000000000003','11111111-1111-4111-8111-000000000005','Several reports of chat spinner then "something went wrong".', now() - interval '28 hours' + interval '4 minutes'),
 ('22222222-2222-4222-8222-000000000003','11111111-1111-4111-8111-000000000003','Only affects long messages. Looks like a payload size limit regression.', now() - interval '28 hours' + interval '30 minutes'),
 ('22222222-2222-4222-8222-000000000003','11111111-1111-4111-8111-000000000005','Rollback shipped, no new reports in the last 40 minutes.', now() - interval '26 hours' - interval '5 minutes');

INSERT INTO public.incident_responses (incident_id, suggested_response_text, is_active, created_at) VALUES
 ('22222222-2222-4222-8222-000000000001','Thanks for flagging this. We had a temporary issue with custom domain verification that has now been fixed. Please retry verification — it should complete within a few minutes.', true, now() - interval '6 days' + interval '38 minutes'),
 ('22222222-2222-4222-8222-000000000002','We experienced a regional outage affecting project provisioning in Europe. This has been resolved and all pending projects have been created. Sorry for the disruption.', true, now() - interval '3 days' + interval '1 hour 5 minutes'),
 ('22222222-2222-4222-8222-000000000003','We had a short-lived issue sending longer chat messages. It is fixed now — please try sending your message again.', true, now() - interval '27 hours');

INSERT INTO public.escalation_packets (incident_id, generated_at, summary_text, status) VALUES
 ('22222222-2222-4222-8222-000000000002', now() - interval '3 days' + interval '25 minutes','14 tickets in 20 minutes, all EU project provisioning timeouts. Needs platform on-call immediately.','sent');

-- The incident already forming when the app loads
INSERT INTO public.incidents (id, title, status, created_at, ticket_count, severity, affected_area, category) VALUES
 ('22222222-2222-4222-8222-000000000009','Possible incident: domain_verification reports spiking','forming', now() - interval '6 minutes', 4,'medium','Domains / DNS','domain_verification');

INSERT INTO public.incident_notes (incident_id, specialist_id, content, created_at) VALUES
 ('22222222-2222-4222-8222-000000000009','11111111-1111-4111-8111-000000000002','Seeing repeat reports of domains stuck on pending again. Watching to see if it keeps climbing.', now() - interval '4 minutes');

INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id) VALUES
 (now() - interval '6 minutes','lena@brightfold.co','Custom domain won''t verify','I added the TXT record hours ago and it still says pending verification.','domain_verification','22222222-2222-4222-8222-000000000009'),
 (now() - interval '5 minutes','marcus@northgate.io','Domain verification stuck','My domain has been "verifying" for 40 minutes now. DNS is definitely correct.','domain_verification','22222222-2222-4222-8222-000000000009'),
 (now() - interval '3 minutes','sofia@petalstudio.com','Cannot verify my custom domain','Verification keeps failing even though the record shows up in a DNS lookup.','domain_verification','22222222-2222-4222-8222-000000000009'),
 (now() - interval '1 minute','ben@lakeviewapps.dev','Domain stuck pending','Tried removing and re-adding the domain, still stuck on pending.','domain_verification','22222222-2222-4222-8222-000000000009');

-- Historical noise + tickets belonging to the resolved incidents
INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id)
SELECT now() - (interval '1 minute' * v.mins), v.email, v.subject, v.body, v.cat, v.inc::uuid
FROM (VALUES
 (22,'ada@fernhill.co','How do I change my billing email?','I need invoices to go to our finance inbox instead.','billing',NULL),
 (35,'ken@studioarc.io','Chat is really slow today','Messages take about 20 seconds to send but they do go through eventually.','chat_error',NULL),
 (48,'nina@pixelbarn.com','Export as PDF?','Is there any way to export a page as a PDF from the editor?','other',NULL),
 (61,'oscar@tidewater.app','Invoice missing VAT number','Our VAT number is not showing on the last invoice.','billing',NULL),
 (72,'imani@brightbyte.dev','Cannot upload images over 5MB','Anything bigger than about 5MB fails silently.','other',NULL),
 (84,'yuki@harborlab.jp','Chat error when sending a link','I get an error toast whenever my message contains a URL.','chat_error',NULL),
 (97,'raul@casaverde.mx','Downgrade my plan','I want to move from Pro back to the free tier before renewal.','billing',NULL),
 (108,'fiona@greenline.ie','Domain shows as connected but site is blank','The domain resolves but I only see a white page.','domain_verification',NULL),
 (121,'sam@hollowtree.co','Feature request: dark mode','Would love a dark theme for the dashboard.','other',NULL),
 (133,'ling@novapath.cn','Deploy is queued forever','My deploy has been queued for 15 minutes.','cloud_outage',NULL),
 (145,'emil@fjordworks.no','Refund for duplicate charge','I was charged twice this month.','billing',NULL),
 (158,'aisha@sunmark.ae','Chat history disappeared','All my previous conversations are gone from the sidebar.','chat_error',NULL),
 (170,'paul@redoak.us','Where are my old projects?','I had five projects, now I only see two.','other',NULL),
 (183,'greta@altmuller.de','Domain verification email never arrived','I never received the verification email for my domain.','domain_verification',NULL),
 (196,'tomas@vialuz.pt','Cannot invite teammate','Invites bounce back with an error.','other',NULL),
 (208,'jade@coralcode.au','Database connection dropped','My app suddenly cannot reach its database.','cloud_outage',NULL),
 (219,'niall@stonebridge.uk','Change card on file','I need to update the credit card on the account.','billing',NULL),
 (231,'mei@lanternhq.sg','Chat keeps logging me out','Every few minutes I get signed out of chat.','chat_error',NULL),
 (244,'ivan@steppe.kz','How do I roll back a deploy?','Is there a way to revert to yesterday''s version?','other',NULL),
 (256,'lucia@varela.ar','Storage upload 500 error','Uploading to storage returns a 500.','cloud_outage',NULL),
 (268,'karl@brunner.at','Annual billing discount?','Do you offer a discount for paying annually?','billing',NULL),
 (281,'zoe@mapleford.ca','Subdomain not verifying','app.mysite.com will not verify, root domain works fine.','domain_verification',NULL),
 (293,'ahmed@nilecrest.eg','Chat attachments fail','PDF attachments never finish uploading in chat.','chat_error',NULL),
 (306,'hana@kirin.jp','Account deletion request','Please tell me how to delete my account and data.','other',NULL),
 (318,'dan@oakbridge.us','Functions timing out','My server function hits the timeout every time.','cloud_outage',NULL),
 (331,'elena@borealis.fi','Seat count wrong on invoice','We were billed for 8 seats but only have 5.','billing',NULL),
 (343,'pedro@lumenar.br','Domain verification says conflicting record','It complains about an existing CNAME I cannot find.','domain_verification',NULL),
 (356,'grace@windmere.nz','Chat sends duplicates','Each message gets posted twice.','chat_error',NULL),
 (368,'viktor@kolos.pl','Cannot connect GitHub','GitHub connection fails at the last step.','other',NULL),
 (381,'amara@zuriflow.ke','Edge function cold starts','First request after idle takes 10 seconds.','cloud_outage',NULL),
 (394,'jonas@hallberg.se','Billing portal blank','The billing page just spins forever.','billing',NULL),
 (406,'rita@almeida.pt','Need a receipt for last year','Can I get a consolidated receipt for 2025?','billing',NULL),
 (418,'noah@driftwood.us','Search is not finding my files','Search returns nothing even for exact names.','other',NULL),
 (430,'sara@tekla.tr','Domain propagation question','How long should DNS propagation take on your side?','domain_verification',NULL),
 (443,'liu@bambooly.cn','Chat error 429','Getting rate limited constantly in chat.','chat_error',NULL),
 (455,'omar@saharatech.ma','Project stuck in provisioning','New project has been provisioning for 20 minutes.','cloud_outage',NULL),
 -- tickets tied to resolved incident 1
 (8700,'claire@hedgerow.uk','Domain verification pending forever','TXT is in place but verification never completes.','domain_verification','22222222-2222-4222-8222-000000000001'),
 (8695,'felix@nordstern.de','Cannot verify domain','Verification just spins.','domain_verification','22222222-2222-4222-8222-000000000001'),
 (8690,'anita@bluecrest.in','Domain pending verification','Been waiting an hour.','domain_verification','22222222-2222-4222-8222-000000000001'),
 (8685,'joel@ridgeway.us','TXT record not detected','Your system cannot see my TXT record.','domain_verification','22222222-2222-4222-8222-000000000001'),
 -- tickets tied to resolved incident 2
 (4330,'mila@ostvind.dk','Project stuck deploying','Deploy has not moved in 25 minutes.','cloud_outage','22222222-2222-4222-8222-000000000002'),
 (4325,'hugo@lemaire.fr','Provisioning timeout','Getting a timeout creating a new project.','cloud_outage','22222222-2222-4222-8222-000000000002'),
 (4320,'stefan@alpenblick.ch','Everything is down for us','None of our projects respond.','cloud_outage','22222222-2222-4222-8222-000000000002'),
 (4315,'petra@novasol.es','Cannot create project','Creation fails with an internal error.','cloud_outage','22222222-2222-4222-8222-000000000002'),
 -- tickets tied to resolved incident 3
 (1690,'tara@willowfox.us','Chat error when I send','Red error every time I hit send.','chat_error','22222222-2222-4222-8222-000000000003'),
 (1685,'bruno@ferraz.br','Message failed to send','Long messages always fail.','chat_error','22222222-2222-4222-8222-000000000003'),
 (1680,'kim@seorae.kr','Something went wrong in chat','Cannot send anything longer than a paragraph.','chat_error','22222222-2222-4222-8222-000000000003')
) AS v(mins, email, subject, body, cat, inc);
