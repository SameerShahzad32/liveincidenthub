# Bulk incident emails via Resend

## What you get
An incident-room email panel that bulk-emails everyone affected by an incident:

1. **Recipients section** — auto-filled with the distinct `user_email` values from the incident's linked tickets; the list is editable (add/remove addresses) before sending.
2. **Message section** — auto-generated from the incident (title, category, affected area, severity, notes, current status) with subject and body; both editable before sending.
3. **Bulk send** — one button sends to all recipients using Resend's batch endpoint (up to 100 emails per call, throttled to Resend's 10 req/s limit, with 429 retry handling). Each recipient gets an individual email (no shared CC), so addresses stay private.
4. **Send report** — per-recipient delivered/failed results shown after sending, with Resend's error text surfaced.

## What you must provide
- A **Resend API key** (connect flow will ask for it — BYOK).
- A **sending domain verified in Resend** (e.g. `notify.yourcompany.com`). Resend's shared test sender only reaches your own account's email, so until a domain is verified nothing can go to real users. I'll make the sender address configurable so you can switch to your domain the moment it's verified.

## Implementation steps
1. **Connect Resend** — open the Resend connector card; you supply the API key. This links the credentials as project secrets (`LOVABLE_API_KEY` + `RESEND_API_KEY` via gateway).
2. **Sender settings table** — small `app_settings`-style storage for the "from" address, editable in the panel (defaults to `onboarding@resend.dev` until your domain is ready).
3. **Server logic** (`src/lib/email.server.ts`, `email.functions.ts`):
   - Gather distinct recipient emails from the incident's tickets.
   - Generate subject + HTML/plain-text body from incident data (reusing the existing incident-notes/summary logic).
   - `sendBulkIncidentEmail` server function: validates recipients, chunks into batches of 100, calls the gateway `POST /emails/batch` with ~500 ms spacing, honors `retry-after` on 429, returns per-email results.
   - Rate limit + duplicate-send guard per incident (cooldown) to avoid accidental double blasts.
4. **Panel UI** in the incident room (`src/routes/incident.$id.tsx`, following the Linear ticket panel pattern):
   - Recipients list with per-address remove + add field + count.
   - Subject and body editors (auto-filled on open, with a "Regenerate" option).
   - Sender address display.
   - "Send to N recipients" button with confirmation, progress, and per-recipient results.
5. **Verification** — typecheck + build, then Playwright end-to-end: open the forming incident, check auto-filled recipients and generated message, send a small test batch, confirm Resend accepts it (real delivery to your own inbox via the shared sender works for testing; full list delivery unlocks after domain verification).

## Notes
- Resend free plan caps: 100 emails/day, 3,000/month — fine for incident-sized lists; paid plan removes the daily cap.
- If any recipient has bounced or unsubscribed in Resend, that email is marked failed and reported — nothing else in the list is affected.
