# Real availability badges

Replace seeded availability indicators with live presence from connected browser sessions.

## Changes
- Track each selected specialist in one global presence room for the entire app session, regardless of which page they are viewing.
- Show **Online** only for specialists currently connected to that global room; show **In room** when they are also viewing the current incident.
- Remove the seeded `is_online` fallback from badge counts and escalation quorum calculations, so stale demo values never appear as real activity.
- Stop writing permanent online flags when a specialist identity is selected.
- Keep presence self-cleaning through connection and tab lifecycle, with duplicate tabs deduplicated by specialist.

## Verification
- Open separate browser sessions as different specialists and confirm badges update live when sessions connect, navigate, and close.
- Confirm the current incident room distinguishes globally online users from users viewing that room.
