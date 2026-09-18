-- Reset all incident/ticket demo data (specialists and settings are kept)
DELETE FROM public.escalation_packets WHERE true;
DELETE FROM public.escalation_votes WHERE true;
DELETE FROM public.incident_severity_changes WHERE true;
DELETE FROM public.incident_notes WHERE true;
DELETE FROM public.incident_responses WHERE true;
DELETE FROM public.linear_ticket_drafts WHERE true;
DELETE FROM public.incident_email_drafts WHERE true;
DELETE FROM public.tickets WHERE true;
DELETE FROM public.incidents WHERE true;

-- ============ Archive: resolved + closed incidents ============
INSERT INTO public.incidents (id, title, status, created_at, resolved_at, ticket_count, severity, affected_area, category, closed_reason) VALUES
 ('22222222-2222-4222-8222-000000000101', 'Chat errors on send across all regions', 'resolved', now() - interval '9 days', now() - interval '9 days' + interval '52 minutes', 11, 'high', 'Chat / Messaging', 'chat_error', NULL),
 ('22222222-2222-4222-8222-000000000102', 'Domain verification failing for new domains', 'resolved', now() - interval '6 days', now() - interval '6 days' + interval '1 hour 35 minutes', 7, 'medium', 'Domains / DNS', 'domain_verification', NULL),
 ('22222222-2222-4222-8222-000000000103', 'Provisioning timeouts creating projects', 'resolved', now() - interval '3 days', now() - interval '3 days' + interval '2 hours 10 minutes', 14, 'critical', 'Cloud / Provisioning', 'cloud_outage', NULL),
 ('22222222-2222-4222-8222-000000000104', 'Possible incident: Chat error reports spiking', 'closed', now() - interval '2 days', now() - interval '2 days' + interval '28 minutes', 3, 'low', 'Chat / Messaging', 'chat_error', 'faded'),
 ('22222222-2222-4222-8222-000000000105', 'Possible incident: Domain verification reports spiking', 'closed', now() - interval '28 hours', now() - interval '27 hours', 3, 'low', 'Domains / DNS', 'domain_verification', 'faded');

-- ============ Active: confirmed incident ============
INSERT INTO public.incidents (id, title, status, created_at, ticket_count, severity, affected_area, category, severity_locked) VALUES
 ('22222222-2222-4222-8222-000000000201', 'Chat errors when sending messages', 'confirmed', now() - interval '26 minutes', 8, 'high', 'Chat / Messaging', 'chat_error', true);

-- ============ Active: forming incident ============
INSERT INTO public.incidents (id, title, status, created_at, ticket_count, severity, affected_area, category) VALUES
 ('22222222-2222-4222-8222-000000000202', 'Possible incident: Domain verification reports spiking', 'forming', now() - interval '7 minutes', 4, 'medium', 'Domains / DNS', 'domain_verification');

-- ============ Tickets linked to archived incidents ============
INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id)
SELECT now() - interval '9 days' + (g || ' minutes')::interval,
       (ARRAY['lena@brightfold.co','marcus@northgate.io','sofia@petalstudio.com','ben@lakeviewapps.dev','yuki@harborlab.jp','amara@zuriflow.ke','hugo@lemaire.fr','zoe@mapleford.ca','liu@bambooly.cn','rita@almeida.pt','dan@oakbridge.us'])[g],
       'Chat error on send', 'The spinner runs for a while and then I get a red error toast.', 'chat_error',
       '22222222-2222-4222-8222-000000000101'
FROM generate_series(1,11) g;

INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id)
SELECT now() - interval '6 days' + (g * 4 || ' minutes')::interval,
       (ARRAY['elena@borealis.fi','dan@oakbridge.us','rita@almeida.pt','liu@bambooly.cn','zoe@mapleford.ca','hugo@lemaire.fr','amara@zuriflow.ke'])[g],
       'Domain verification stuck on pending', 'It has been over 30 minutes and my domain is still verifying.', 'domain_verification',
       '22222222-2222-4222-8222-000000000102'
FROM generate_series(1,7) g;

INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id)
SELECT now() - interval '3 days' + (g * 3 || ' minutes')::interval,
       (ARRAY['lena@brightfold.co','marcus@northgate.io','sofia@petalstudio.com','ben@lakeviewapps.dev','yuki@harborlab.jp','amara@zuriflow.ke','hugo@lemaire.fr','zoe@mapleford.ca','liu@bambooly.cn','rita@almeida.pt','dan@oakbridge.us','elena@borealis.fi','lena@brightfold.co','marcus@northgate.io'])[g],
       'Project stuck deploying', 'My deploy has been queued for over 15 minutes with no progress.', 'cloud_outage',
       '22222222-2222-4222-8222-000000000103'
FROM generate_series(1,14) g;

INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id)
SELECT now() - interval '2 days' + (g * 5 || ' minutes')::interval,
       (ARRAY['zoe@mapleford.ca','liu@bambooly.cn','rita@almeida.pt'])[g],
       'Messages failing in chat', 'None of my messages are going through this morning.', 'chat_error',
       '22222222-2222-4222-8222-000000000104'
FROM generate_series(1,3) g;

INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id)
SELECT now() - interval '28 hours' + (g * 5 || ' minutes')::interval,
       (ARRAY['hugo@lemaire.fr','elena@borealis.fi','dan@oakbridge.us'])[g],
       'Cannot verify custom domain', 'Verification keeps failing even though a DNS lookup shows the record.', 'domain_verification',
       '22222222-2222-4222-8222-000000000105'
FROM generate_series(1,3) g;

-- ============ Tickets for the active incidents ============
INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category, incident_id) VALUES
 (now() - interval '26 minutes', 'lena@brightfold.co', 'Getting chat errors when I send a message', 'Every message I send comes back with ''something went wrong''.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '24 minutes', 'marcus@northgate.io', 'Chat error on send', 'The spinner runs for a while and then I get a red error toast.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '21 minutes', 'sofia@petalstudio.com', 'Messages failing in chat', 'None of my messages are going through this morning.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '18 minutes', 'ben@lakeviewapps.dev', 'Chat error on send', 'Started about twenty minutes ago, every send fails.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '14 minutes', 'yuki@harborlab.jp', 'Getting chat errors when I send a message', 'Error toast appears each time I hit send.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '11 minutes', 'amara@zuriflow.ke', 'Messages failing in chat', 'Nothing sends, retrying does not help.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '7 minutes', 'hugo@lemaire.fr', 'Chat error on send', 'Same problem on two different browsers.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '3 minutes', 'zoe@mapleford.ca', 'Getting chat errors when I send a message', 'Still failing as of right now.', 'chat_error', '22222222-2222-4222-8222-000000000201'),
 (now() - interval '7 minutes', 'liu@bambooly.cn', 'Custom domain won''t verify', 'I added the TXT record but the dashboard still says pending verification.', 'domain_verification', '22222222-2222-4222-8222-000000000202'),
 (now() - interval '5 minutes', 'rita@almeida.pt', 'Domain verification stuck on pending', 'It has been over 30 minutes and my domain is still verifying.', 'domain_verification', '22222222-2222-4222-8222-000000000202'),
 (now() - interval '3 minutes', 'dan@oakbridge.us', 'Cannot verify custom domain', 'Verification keeps failing even though a DNS lookup shows the record.', 'domain_verification', '22222222-2222-4222-8222-000000000202'),
 (now() - interval '1 minute', 'elena@borealis.fi', 'Domain stuck verifying after re-adding', 'I removed and re-added the domain and it is still stuck.', 'domain_verification', '22222222-2222-4222-8222-000000000202');

-- ============ Everyday unlinked traffic (variety) ============
INSERT INTO public.tickets (submitted_at, user_email, subject, body_text, category) VALUES
 (now() - interval '2 minutes',  'lena@brightfold.co',    'How do I invite a teammate?', 'I cannot find where to add someone to my workspace.', 'how_to'),
 (now() - interval '6 minutes',  'marcus@northgate.io',   'Refund for a duplicate charge', 'I was charged twice this month.', 'billing'),
 (now() - interval '9 minutes',  'sofia@petalstudio.com', 'Password reset email never arrived', 'I have tried three times and nothing lands in my inbox.', 'account_access'),
 (now() - interval '13 minutes', 'ben@lakeviewapps.dev',  'Please add dark mode to the mobile view', 'The desktop app has it but my phone does not.', 'feature_request'),
 (now() - interval '17 minutes', 'yuki@harborlab.jp',     'How do I connect GitHub?', 'I want commits to show up against my project.', 'integrations'),
 (now() - interval '22 minutes', 'amara@zuriflow.ke',     'Love the new layout', 'Much easier to find what I need now.', 'feedback'),
 (now() - interval '27 minutes', 'hugo@lemaire.fr',       'Seat count looks wrong', 'We were billed for more seats than we have.', 'billing'),
 (now() - interval '33 minutes', 'zoe@mapleford.ca',      'Where do I find my usage history?', 'I would like to review what we used last month.', 'how_to'),
 (now() - interval '39 minutes', 'liu@bambooly.cn',       'Two-factor code not accepted', 'My authenticator codes are being rejected since I changed phones.', 'account_access'),
 (now() - interval '45 minutes', 'rita@almeida.pt',       'Bulk actions would save us hours', 'Selecting items one by one is slow for large lists.', 'feature_request'),
 (now() - interval '52 minutes', 'dan@oakbridge.us',      'Zapier step returns an empty payload', 'The trigger fires but the fields come through blank.', 'integrations'),
 (now() - interval '58 minutes', 'elena@borealis.fi',     'Invoice VAT number is missing', 'Our finance team needs the VAT number on invoices.', 'billing'),
 (now() - interval '65 minutes', 'lena@brightfold.co',    'Can I rename a project?', 'I picked the wrong name when I created it.', 'how_to'),
 (now() - interval '72 minutes', 'marcus@northgate.io',   'Onboarding was confusing', 'It took me a while to understand the first screen.', 'feedback'),
 (now() - interval '80 minutes', 'sofia@petalstudio.com', 'Locked out after too many attempts', 'Could you unlock my account please?', 'account_access'),
 (now() - interval '88 minutes', 'ben@lakeviewapps.dev',  'Request: custom roles', 'We need something between viewer and admin.', 'feature_request'),
 (now() - interval '96 minutes', 'yuki@harborlab.jp',     'Card declined on renewal', 'Our renewal payment failed even though the card is valid.', 'billing'),
 (now() - interval '105 minutes','amara@zuriflow.ke',     'How do I export my data?', 'We need a copy of our records for an internal review.', 'how_to'),
 (now() - interval '115 minutes','hugo@lemaire.fr',       'Slack notifications stopped for my workspace', 'Only my own workspace seems affected since I reinstalled the app.', 'integrations'),
 (now() - interval '126 minutes','zoe@mapleford.ca',      'Thanks for the quick fix yesterday', 'Just wanted to say the team was very helpful.', 'feedback'),
 (now() - interval '138 minutes','liu@bambooly.cn',       'Annual billing discount?', 'Do you offer a discount for paying yearly?', 'billing'),
 (now() - interval '150 minutes','rita@almeida.pt',       'Need to transfer workspace ownership', 'Our previous admin has left the company.', 'account_access'),
 (now() - interval '165 minutes','dan@oakbridge.us',      'Can we get weekly summary emails?', 'A Monday digest would help the team stay aligned.', 'feature_request'),
 (now() - interval '180 minutes','elena@borealis.fi',     'Best way to organise environments?', 'Should I use separate projects for staging and production?', 'how_to'),
 (now() - interval '200 minutes','lena@brightfold.co',    'How do I change my billing email?', 'Invoices should go to our finance inbox.', 'billing');

-- ============ Notes, responses, votes, packets ============
INSERT INTO public.incident_notes (incident_id, specialist_id, content, created_at) VALUES
 ('22222222-2222-4222-8222-000000000101', '11111111-1111-4111-8111-000000000001', 'Chat sends failing across all regions, engineering paged.', now() - interval '9 days' + interval '5 minutes'),
 ('22222222-2222-4222-8222-000000000101', '11111111-1111-4111-8111-000000000003', 'Root cause was a bad deploy on the messaging service; rolled back.', now() - interval '9 days' + interval '45 minutes'),
 ('22222222-2222-4222-8222-000000000102', '11111111-1111-4111-8111-000000000002', 'DNS checker was rate limited by the upstream resolver.', now() - interval '6 days' + interval '20 minutes'),
 ('22222222-2222-4222-8222-000000000103', '11111111-1111-4111-8111-000000000004', 'Provisioning queue backed up after a capacity change.', now() - interval '3 days' + interval '15 minutes'),
 ('22222222-2222-4222-8222-000000000103', '11111111-1111-4111-8111-000000000005', 'Capacity restored, queue drained, monitoring for an hour.', now() - interval '3 days' + interval '2 hours'),
 ('22222222-2222-4222-8222-000000000201', NULL, 'Auto-detected: 3 chat error tickets arrived within 15 minutes.', now() - interval '26 minutes'),
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000001', 'Reproduced on my own account — sends fail with a 500 from the messaging API.', now() - interval '20 minutes'),
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000003', 'Likely cause: the messaging service deploy that went out 30 minutes ago.', now() - interval '15 minutes'),
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000005', 'Raised severity to high, reports still coming in from multiple regions.', now() - interval '10 minutes'),
 ('22222222-2222-4222-8222-000000000202', NULL, 'Auto-detected: 3 domain verification tickets arrived within 15 minutes.', now() - interval '7 minutes'),
 ('22222222-2222-4222-8222-000000000202', '11111111-1111-4111-8111-000000000002', 'Checking whether this is the same resolver rate limit as last week.', now() - interval '4 minutes');

INSERT INTO public.incident_responses (incident_id, suggested_response_text, created_at, is_active) VALUES
 ('22222222-2222-4222-8222-000000000101', 'Thanks for your patience — chat sending has been restored after a rollback. Please retry any failed messages.', now() - interval '9 days' + interval '50 minutes', true),
 ('22222222-2222-4222-8222-000000000201', 'Thanks for reporting this. We are aware of an issue affecting chat message sending and our engineering team is actively working on it. We will update you as soon as it is resolved.', now() - interval '12 minutes', true);

INSERT INTO public.escalation_votes (incident_id, specialist_id, voted_at) VALUES
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000001', now() - interval '14 minutes'),
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000003', now() - interval '13 minutes'),
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000005', now() - interval '12 minutes');

INSERT INTO public.escalation_packets (incident_id, generated_at, summary_text, example_ticket_ids, status)
SELECT '22222222-2222-4222-8222-000000000201', now() - interval '11 minutes',
 'Chat message sending is failing for customers across multiple regions. 8 tickets in 26 minutes, all reporting a server error on send. Suspected cause: recent messaging service deploy.',
 ARRAY(SELECT id FROM public.tickets WHERE incident_id = '22222222-2222-4222-8222-000000000201' ORDER BY submitted_at LIMIT 3),
 'ready';

INSERT INTO public.incident_severity_changes (incident_id, specialist_id, from_severity, to_severity, created_at) VALUES
 ('22222222-2222-4222-8222-000000000201', '11111111-1111-4111-8111-000000000005', 'medium', 'high', now() - interval '10 minutes');

-- ============ Engineering + customer email drafts ============
INSERT INTO public.linear_ticket_drafts (incident_id, title, description, users_impacted_count, steps_to_reproduce, likely_cause, severity)
VALUES ('22222222-2222-4222-8222-000000000201',
 'Chat message sending fails with server error',
 'Customers across multiple regions cannot send chat messages. Affected area: Chat / Messaging. 8 tickets received in the last 26 minutes.',
 8,
 '1. Open a chat conversation.\n2. Type a message and press send.\n3. The spinner runs and a server error toast appears; the message is never delivered.',
 'Messaging service deploy released roughly 30 minutes before the first report.',
 'high');

INSERT INTO public.incident_email_drafts (incident_id, recipients, subject, body)
SELECT '22222222-2222-4222-8222-000000000201',
 ARRAY(SELECT DISTINCT user_email FROM public.tickets WHERE incident_id = '22222222-2222-4222-8222-000000000201'),
 'Update: chat message sending issue',
 E'Hello,\n\nWe are aware that sending chat messages is currently failing and our engineering team is actively working on a fix. Affected area: Chat / Messaging.\n\nWe will email you again as soon as service is fully restored. Thank you for your patience.\n\n— Support team';
