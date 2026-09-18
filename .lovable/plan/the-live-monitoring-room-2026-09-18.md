# The Live Monitoring Room

A shared, real-time incident coordination screen for a support team. Everyone sees the same tickets, the same incident, and the same notes at the same moment — no refreshing.

## How it will work

**Identity:** there is no login. On first visit you pick which specialist you are from the seeded team list (stored in the browser). That drives presence ("who is online", "who is viewing this incident") and authorship of notes and votes.

**Backend:** Lovable Cloud is switched on to provide the database and live sync.

## Pages

**Home `/` — Live Feed**
- Incoming tickets stream in newest-first, each with category tag, subject, sender and timestamp; brand-new rows flash/slide in so arrivals are noticeable.
- A banner at the top whenever an incident is forming or confirmed: title, severity, ticket count, "View Incident".
- Side panel: the team, online/offline with shift region, plus who is currently on the app.

**`/incident/$id` — Incident Room**
- Header: title, status badge (forming / confirmed / resolved) with icon + text + colour, severity, ticket count, elapsed time.
- Linked tickets list that grows live as matching tickets arrive.
- Shared Understanding Log: running, timestamped notes from any specialist, appearing instantly for everyone.
- Suggested Response: shows the active canned reply; "Generate suggested response" builds one from the incident category and notes.
- Escalation: "X of Y online specialists think this needs engineering", one-click vote; at 3 votes an escalation packet is generated (summary + example tickets) and shown prominently.
- "Confirm incident" and "Resolve incident" actions.
- Read-only mode when the incident is already resolved.

**`/archive` — Incident History**
- Searchable, filterable list of past incidents: title, severity, ticket volume, time to resolve, link into the read-only incident room.

## Live traffic simulation

While the app is open, a new ticket is inserted every 8–15 seconds from a pool of realistic phrasings (domain verification failures, chat errors, billing questions, plus unrelated noise). Bursts are weighted so a cluster forms naturally during a demo. Only one browser tab drives the stream (a lock in the database) so multiple viewers don't multiply traffic.

## Automatic incident detection

After each new ticket, a server check groups unassigned tickets by category over the last 15 minutes. Three or more in the same category creates an incident with status "forming" and links them; later matching tickets attach automatically and the count updates live for everyone.

## Seeded data

6 specialists across APAC / EMEA / Americas, some online. ~45 historical tickets across categories, mostly unattached noise. 3 resolved incidents with full note history, responses and timelines for the archive. 1 incident already "forming" when the app loads.

## Technical notes

- Tables exactly as specified: `specialists`, `tickets`, `incidents`, `incident_notes`, `incident_responses`, `escalation_votes`, `escalation_packets`, all in the public schema with grants, RLS enabled, and open read/write policies for `anon`/`authenticated` (demo tool, no auth). Seed rows ship as literal INSERTs in the migration.
- Realtime: `REPLICA IDENTITY FULL` + `supabase_realtime` publication on `tickets`, `incidents`, `incident_notes`, `incident_responses`, `escalation_votes`, `escalation_packets`; React Query caches updated from channel events.
- Presence via a Supabase Realtime presence channel keyed on specialist id (global + per-incident).
- Ticket generation, incident detection, response generation and escalation packet creation run in TanStack `createServerFn` handlers (no edge functions), so the response generator is a single function that can later swap its templated logic for an AI call.
- shadcn/ui throughout; semantic colour tokens in `src/styles.css` (a dark operations-console palette), status always colour + icon + text.
- Route metadata set per page.
