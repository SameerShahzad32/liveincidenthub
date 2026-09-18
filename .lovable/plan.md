# Linear ticket draft in the Incident Room

Add a "Generate Linear Ticket" panel to the incident room that turns an incident into an editable engineering ticket draft, saved so it survives a refresh.

## What the specialist sees

A new card below the suggested response, titled "Linear ticket draft".

- Empty state: a short line plus a **Generate Linear Ticket** button.
- After generating: six separate, individually editable fields, pre-filled from the incident:
  - **Title** (single-line) — from the incident title and category.
  - **Description** (textarea) — short summary built from the incident's notes and affected area.
  - **Users impacted** (number) — count of distinct sender addresses across the linked tickets.
  - **Steps to reproduce** (textarea) — the common pattern across the linked ticket bodies, written as numbered steps, not a verbatim list.
  - **Likely cause** (textarea) — taken from a note that reads like a cause; left blank with a "fill this in" placeholder when nothing suggests one.
  - **Severity** (single-line) — the incident's severity.
- Edits save automatically a moment after typing stops, with a quiet "Saved" indicator; reopening or refreshing the page shows the edited draft.
- **Copy formatted for Linear** button below the fields copies everything as one labelled plain-text block, and briefly shows "Copied!".
- **Regenerate** re-derives all six fields from current incident data (with a confirm, since it overwrites edits).
- When an incident is resolved the room is read-only, so fields render disabled and only copying stays available.

## Copy format

```text
Title: <title>

Description:
<description>

Users impacted: <count>

Steps to reproduce:
<steps>

Likely cause:
<likely cause>

Severity: <severity>
```

## Technical notes

- Migration creates `public.linear_ticket_drafts` (`id` uuid pk, `incident_id` uuid FK to `incidents` on delete cascade, `title` text, `description` text, `users_impacted_count` int, `steps_to_reproduce` text, `likely_cause` text, `severity` text, `created_at`, `updated_at` timestamptz), with a unique index on `incident_id` (one draft per incident), GRANTs for `anon`/`authenticated`/`service_role`, RLS enabled with the same open demo policies as the other tables, `REPLICA IDENTITY FULL` and membership in `supabase_realtime` so the draft syncs between viewers.
- New `generateLinearTicketDraft` server function in `src/lib/monitoring.functions.ts`: loads the incident, its notes and linked tickets; computes distinct `user_email` count; derives steps by picking the most frequent phrasing signals across `body_text` (shared keywords/first-action sentence) into 3–4 numbered steps; scans notes for cause-suggesting wording ("because", "caused by", "root cause", "looks like", "started after", "deploy") and uses the best match, else empty; upserts the row on `incident_id`. Templated today, same single-call shape as the existing response generator so it can be swapped for AI later.
- Saving edits goes directly through the Supabase client from the route (an update on `linear_ticket_drafts`, `updated_at` refreshed), debounced ~700ms.
- `src/routes/incident.$id.tsx` gains a `linear-draft` query, the table in its `useLiveTables` subscription list, local field state synced from the query, the debounced save, and the copy handler with a 2s "Copied!" state.
- Uses existing shadcn `Card`, `Input`, `Textarea`, `Button`, `Label` and semantic tokens; no new dependencies.
