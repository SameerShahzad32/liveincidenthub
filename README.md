# Live Incident Hub

Build "The Live Monitering Room" — a real-time, shared incident-coordination tool for a support team (Product Experience Specialists). Unlike a personal ticket tool, this is multiplayer: multiple specialists see the same live data at the same time, as if watching a shared screen during an outage.

Use Lovable Cloud (Supabase), including Supabase Realtime for live sync across users. Since there's no real production data, seed realistic dummy data and include a simulated live ticket stream so an incident visibly forms in real time during a demo.

1. Database schema (create tables + seed with dummy data)

specialists

id, name, avatar_color, is_online (boolean), current_shift_region (APAC/EMEA/Americas)

tickets

id, submitted_at, user_email, subject, body_text, category (auto-tagged, e.g. "cloud_outage", "domain_verification", "chat_error", "billing", "other"), incident_id (nullable FK), added_by_specialist_id (FK, nullable)

incidents

id, title, status (forming / confirmed / resolved), created_at, resolved_at (nullable), ticket_count (computed/denormalized), severity (low/medium/high/critical), affected_area (text)

incident_notes

id, incident_id (FK), specialist_id (FK), content, created_at (This is the shared, live-updating "current understanding" panel — a running log, not a single editable field, so history isn't lost as understanding evolves.)

incident_responses

id, incident_id (FK), suggested_response_text, created_at, is_active (boolean) (The canned response the team can copy-paste to affected users once an incident is confirmed.)

escalation_votes

id, incident_id (FK), specialist_id (FK), voted_at (Used to compute how many specialists have flagged "this needs engineering now.")

escalation_packets

id, incident_id (FK), generated_at, summary_text, example_ticket_ids (array), status (draft/sent)

Seed data:

5–6 specialists across different shift regions, some online, some offline

40–50 historical tickets spread across categories, most NOT tied to any incident (normal ticket noise)

2–3 resolved past incidents with full note history, a response, and a resolution timeline (for the archive view)

1 incident that should appear already "forming" when the app loads (several tickets with the same category submitted within a short time window, not yet confirmed) — this is what the simulated stream builds on top of

2. Simulated live ticket stream (this is essential — build it, don't skip it)

Implement a mechanism (a simple interval-based function client-side, or a Supabase Edge Function triggered on a timer/cron) that inserts a new ticket into the tickets table every 8–15 seconds while the app is open, cycling through realistic ticket text drawn from a preset pool (e.g. multiple phrasings of "my custom domain won't verify," "getting chat errors when I send a message," mixed in with unrelated normal tickets). This should feel like real traffic arriving, not a one-time seed.

3. Incident auto-detection logic

Implement a check (edge function or scheduled logic) that:

Groups incoming tickets by category within a rolling time window (e.g. last 15 minutes)

If 3 or more tickets in the same category land within that window and aren't yet tied to an incident, automatically creates a new incidents row with status forming and links those tickets to it

Once created, any further matching tickets in that window auto-attach to the existing incident and increment its ticket_count live

4. Pages

Page 1: / — Live Feed / Ticket Stream

A live-updating feed of incoming tickets (newest at top), each showing category, subject, and timestamp — updates in real time via Supabase Realtime subscriptions, no manual refresh

A prominent banner/card at the top whenever an incident is forming or confirmed: title, ticket count, severity, a "View Incident" button

Specialists list on the side showing who's currently online and their shift region

Page 2: /incident/:id — Incident Room This is the shared collaborative space. Sections top to bottom:

Header: incident title, status badge (forming/confirmed/resolved), severity, ticket count, time since it started

Linked tickets feed: live list of every ticket tied to this incident, updating in real time as new ones attach

Shared Understanding Log: a running list of notes added by any specialist (incident_notes), each timestamped with who wrote it — anyone can add a new note, and it appears for everyone instantly (Realtime)

Suggested Response: shows the current incident_responses entry if one exists; a button to "Generate suggested response" that creates one based on the incident's category and notes (can use simple templated logic keyed to category — write it so it could later call a real AI model)

Escalation Vote: shows "X of Y online specialists think this needs engineering" with a one-click vote button for the current user; once votes cross a threshold (e.g. 3), auto-generate an escalation_packets row with a summary and the linked example tickets, and surface it clearly

Resolve Incident button: marks status resolved, sets resolved_at, and moves it into the archive

Page 3: /archive — Incident History A searchable/filterable timeline of past incidents: title, severity, how many tickets came in, how long it took to resolve (resolved_at - created_at), and a link to view the full incident room in read-only mode. This is what makes the tool valuable over time, not just during a live outage.

5. UI/UX requirements

Real-time feel is the entire point — new tickets and notes should visibly appear without any refresh, ideally with a subtle animation/highlight so specialists notice new activity

Show specialist presence clearly (who's online, who's viewing this incident) — this reinforces "shared room," not "personal dashboard"

Use shadcn/ui components, clean modern styling, status conveyed via color + icon + text (never color alone)

Keep the Live Feed page dense but scannable — this is a screen support teams would realistically keep open in a tab all day

6. Build this in one pass

Please implement the full schema, seed data, the simulated live ticket stream, incident auto-detection, Realtime sync, and all three pages together now, rather than in stages, so the end-to-end effect — tickets streaming in, an incident forming automatically, specialists collaborating live, and escalation triggering — is demoable immediately after the first build.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://liveincidenthub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6691287c-371a-4e85-b093-7561c8f421d7).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
