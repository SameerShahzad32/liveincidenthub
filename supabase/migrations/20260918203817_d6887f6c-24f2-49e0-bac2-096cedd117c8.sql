ALTER TABLE public.linear_ticket_drafts
  ADD COLUMN IF NOT EXISTS linear_team_id text,
  ADD COLUMN IF NOT EXISTS linear_issue_id text,
  ADD COLUMN IF NOT EXISTS linear_issue_identifier text,
  ADD COLUMN IF NOT EXISTS linear_issue_url text,
  ADD COLUMN IF NOT EXISTS linear_created_at timestamptz;