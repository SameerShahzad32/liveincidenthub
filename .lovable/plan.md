# Why no potential incidents show — and the fix

## What's actually happening

Checked the live data:

- The only open incident right now is the **confirmed** chat incident (41 tickets). The domain-verification one was auto-closed as "faded" earlier tonight.
- In the last hour, every single chat-error and most domain-verification tickets were attached to those two existing incidents — only 2 cluster-style tickets stayed loose.
- In the last 15 minutes, zero outage-style tickets arrived; all recent traffic was billing, account access, integrations, feedback.

Two causes:

1. **Open incidents swallow their category.** Any new ticket in a category that already has an open incident (even a confirmed one) is linked to it. So chat-error tickets can never start a *new* potential incident — they just grow the confirmed one.
2. **The stream favours the already-active category.** 80% of outage-style tickets are steered to a category that already has an open incident, so the remaining categories rarely reach the 3-tickets-in-15-minutes bar needed to spin up a fresh potential incident.

Result: the board keeps a confirmed incident and no potential one.

## The fix

**Steer the stream toward "free" categories.** When no incident is in the forming state, the stream picks outage-style tickets from a category that has *no* open incident, so they accumulate into a new potential incident instead of feeding the confirmed one.

**Guarantee a potential incident.** If nothing has been forming for a few minutes, the stream sends outage-style tickets in a free category on consecutive ticks until the detection threshold (3) is hit and a potential incident appears. Once one is forming, the stream eases back to everyday traffic so the feed stays varied.

**Keep the balance.** Ordinary tickets (billing, how-to, feature requests, account access, integrations, feedback) remain the majority of the feed, and they never group into incidents.

**Reset the current board state** so the demo starts clean: one confirmed incident and one potential incident visible immediately, everything else as ordinary traffic.

## Technical notes

- `src/lib/monitoring.functions.ts`:
  - In the stream tick, compute the set of cluster categories with no open incident; when nothing is forming, bias `burstCategory` to that set instead of the active one.
  - Add a "no forming incident" pressure rule: raise the cluster chance to near-certain while the free-category loose count is below `DETECTION_THRESHOLD`, then drop back to the current ~0.3 once forming.
  - Leave `detectIncidents`, the 15-minute / 3-ticket threshold, and the fade-out rule unchanged.
- Data reset via a one-off SQL cleanup of open incidents and recent ticket links; no schema change.
