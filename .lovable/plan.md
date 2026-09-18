# Bulk incident email draft (copy & send manually)

No email service is connected. Instead, the incident room gets a panel that builds the whole email for you — recipients and message — which you copy into Gmail/Outlook and send yourself.

## What you get

In each incident room, below the Linear ticket section, a new **Email affected users** panel:

1. **Recipients** — auto-filled with the distinct customer emails from the incident's linked tickets, shown as removable chips with a count and an add-address field. Fully editable.
2. **Subject** — auto-written from the incident title, area and severity; editable.
3. **Message body** — auto-written from the incident: what's affected, current status, severity, how many people are hit, a short summary from the incident notes, and a closing line that changes depending on whether the incident is active or resolved. Editable.
4. **Regenerate** — re-builds subject and body from the incident's latest state (asks before overwriting your edits).
5. **Copy buttons**
   - *Copy recipients* — all addresses as a comma-separated list, ready to paste into a BCC field.
   - *Copy subject*
   - *Copy message*
   - *Copy everything* — one plain-text block with To / Subject / Message as labeled lines.
   Each shows a brief "Copied!" confirmation.
6. **Open in mail app** — a mailto link that pre-fills BCC, subject and body for short recipient lists (falls back to copy when the list is too long for a mailto URL).

Edits persist, so a draft survives a refresh and teammates see the same draft.

## Technical details

- **Migration**: new `incident_email_drafts` table (`id`, `incident_id` FK cascade + unique, `recipients` text[], `subject`, `body`, `created_at`, `updated_at`), with GRANTs, RLS matching the existing open demo policies, the shared updated-at trigger, and realtime enabled — same shape as `linear_ticket_drafts`.
- **Server** (`src/lib/monitoring.functions.ts` or a new `email-draft.functions.ts`): `getEmailDraft`, `generateEmailDraft` (distinct `user_email` from linked tickets, summary from `incident_notes` + incident fields, reusing the existing impacted-user and summary helpers), and `saveEmailDraft` with debounced autosave like the Linear draft.
- **UI**: new `src/components/incident-email-panel.tsx` rendered from `src/routes/incident.$id.tsx`, using existing shadcn inputs/textarea/badges and the same read-only handling for resolved incidents (copying always allowed).
- No mail is sent from the app, so no sender domain, API key, or rate limits are involved.

## Verification

Typecheck + build, then a browser pass on the forming incident: recipients auto-fill from its tickets, generated subject/body read correctly, edits persist across reload, and each copy button puts the expected text on the clipboard.
