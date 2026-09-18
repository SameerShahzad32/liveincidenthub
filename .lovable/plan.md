# Dashboard update: incident triage, trends and controls

## 1. Confirmed vs. potential incidents

The live feed splits active incidents into two labelled sections:

- **Confirmed incidents** — solid red-bordered cards, siren icon, listed first.
- **Potential incidents (being assessed)** — muted amber, dashed border, "Assessing" label.

Each section shows a count, and an empty section shows a short "none right now" line.

## 2. Historical comparison

Each incident card and the incident room header show a one-line comparison against
past resolved incidents of the same category:

- How many of this type happened in the last 30 days.
- Whether the current ticket volume is below, around, or above the typical volume
  for that type (compared against the median of past incidents).
- Typical time to resolve for that type, e.g. "usually resolved in about 40 min".
- A plain verdict chip: **Typical** or **Unusual** (unusual = volume more than
  1.5x the median, or no past incident of this type).

With no history for a category, it reads "First incident of this type".

## 3. Ticket frequency and the "Other" category

- Simulated tickets arrive every **30 seconds** instead of 8-15 seconds.
- The "Other" category is removed everywhere: no longer generated, excluded from
  incident detection, and filtered out of the live feed and counts. Existing
  "Other" tickets stay in the database but are never shown or counted.

## 4. Auto-removal of fading potential incidents

Definition used: an incident is fading when it is still unconfirmed and, over the
last **three consecutive 5-minute windows**, the number of new linked tickets
decreased each time and the most recent window had **zero or one** new ticket.
Minimum age of 10 minutes before it can be auto-removed.

When that happens, the incident is set to status **closed** with an auto-note
("Closed automatically: reports faded"), disappears from the active lists, and
still appears in the archive marked as auto-closed. Confirmed incidents are never
auto-closed.

## 5. Three actions on every incident

Every incident (confirmed or not) gets exactly three buttons — **Confirm**,
**Resolve**, **Close** — on the incident card in the feed and in the incident room.
Each sets the status, writes a note recording who did it, and updates everyone's
screen instantly. The current status's own button is disabled.

## 6. Manual severity change with an audit trail

A severity selector (low / medium / high / critical) in the incident room lets any
specialist change severity. Each change is logged with who changed it, from what to
what, and when, shown as a small "Severity history" list under the selector. Manual
changes are not overwritten by the automatic severity-by-volume rule.

## Technical notes

- Migration: add `closed` to allowed incident statuses; add
  `severity_locked boolean default false` and `closed_reason text` on `incidents`;
  new table `public.incident_severity_changes` (incident_id FK, specialist_id FK,
  from_severity, to_severity, created_at) with grants, RLS enabled, open demo
  policy, and added to the realtime publication.
- `src/lib/ticket-pool.ts`: drop `other` from `Category`, labels, areas and the
  noise pool (noise becomes billing-only phrasings so clusters still stand out).
- `src/lib/monitoring.functions.ts`: stream interval constant to 30s (in
  `use-ticket-stream.ts`), detection skips `other`, severity auto-update respects
  `severity_locked`, new `fadeOutStaleIncidents` step in the tick, plus new server
  functions `setIncidentStatus` and `setIncidentSeverity` (logs the change).
- Historical comparison via a `incident-history-stats` query grouping resolved
  incidents by category (count, median ticket_count, median resolve minutes),
  rendered by a new `src/components/incident-comparison.tsx`.
- `src/routes/index.tsx`: two grouped sections + action buttons + comparison line.
- `src/routes/incident.$id.tsx`: action buttons, severity control and history.
- `src/routes/archive.tsx`: include `closed` incidents, labelled "Closed".
