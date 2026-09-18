import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  CATEGORY_AREAS,
  CATEGORY_LABELS,
  CLUSTER_POOL,
  INCIDENT_CATEGORIES,
  NOISE_POOL,
  SENDER_POOL,
  type Category,
} from "./ticket-pool";

const DETECTION_WINDOW_MINUTES = 15;
const DETECTION_THRESHOLD = 3;
const ESCALATION_THRESHOLD = 3;
const LOCK_ID = "ticket_stream";
const LOCK_STALE_SECONDS = 75;
const FADE_WINDOW_MINUTES = 5;
const FADE_MIN_AGE_MINUTES = 10;

function serverClient(): SupabaseClient {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

function severityFor(count: number): string {
  if (count >= 12) return "critical";
  if (count >= 7) return "high";
  if (count >= 4) return "medium";
  return "low";
}

/** Mirrors incident state into Slack when a channel has been chosen. */
async function mirrorToSlack(supabase: SupabaseClient, incidentId?: string) {
  try {
    const { syncIncidentsToSlack } = await import("./slack.server");
    await syncIncidentsToSlack(supabase, incidentId ? { onlyIncidentId: incidentId } : {});
  } catch (err) {
    console.error("Slack mirror failed", err);
  }
}

/** Groups recent unassigned tickets and creates/extends incidents. */
async function detectIncidents(supabase: SupabaseClient) {
  const since = new Date(Date.now() - DETECTION_WINDOW_MINUTES * 60_000).toISOString();

  const { data: loose } = await supabase
    .from("tickets")
    .select("id, category, submitted_at")
    .is("incident_id", null)
    .gte("submitted_at", since)
    .order("submitted_at", { ascending: true });

  if (!loose || loose.length === 0) return null;

  const byCategory = new Map<string, string[]>();
  for (const ticket of loose) {
    const list = byCategory.get(ticket.category) ?? [];
    list.push(ticket.id);
    byCategory.set(ticket.category, list);
  }

  let touched: string | null = null;

  for (const [category, ticketIds] of byCategory) {
    // Only outage-style categories can group into an incident. Everyday
    // traffic (billing, how-to, feature requests, ...) always stays loose.
    if (!INCIDENT_CATEGORIES.includes(category)) continue;
    const { data: open } = await supabase
      .from("incidents")
      .select("id, ticket_count, status, severity_locked")
      .eq("category", category)
      .in("status", ["forming", "confirmed"])
      .order("created_at", { ascending: false })
      .limit(1);

    let incidentId = open?.[0]?.id as string | undefined;
    const severityLocked = Boolean(open?.[0]?.severity_locked);

    if (!incidentId) {
      if (ticketIds.length < DETECTION_THRESHOLD) continue;
      const label = CATEGORY_LABELS[category as Category] ?? category;
      const { data: created } = await supabase
        .from("incidents")
        .insert({
          title: `Possible incident: ${label} reports spiking`,
          status: "forming",
          severity: severityFor(ticketIds.length),
          affected_area: CATEGORY_AREAS[category as Category] ?? "General",
          category,
          ticket_count: 0,
        })
        .select("id")
        .single();
      if (!created) continue;
      incidentId = created.id as string;
      await supabase.from("incident_notes").insert({
        incident_id: incidentId,
        content: `Auto-detected: ${ticketIds.length} ${label.toLowerCase()} tickets arrived within ${DETECTION_WINDOW_MINUTES} minutes.`,
      });
    }

    await supabase.from("tickets").update({ incident_id: incidentId }).in("id", ticketIds);

    const { count } = await supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("incident_id", incidentId);

    const total = count ?? ticketIds.length;
    await supabase
      .from("incidents")
      .update(
        severityLocked
          ? { ticket_count: total }
          : { ticket_count: total, severity: severityFor(total) },
      )
      .eq("id", incidentId);

    touched = incidentId;
  }

  return touched;
}

/**
 * Closes unconfirmed incidents whose reports are fading out.
 *
 * Fading = still "forming", at least FADE_MIN_AGE_MINUTES old, and across the
 * last three consecutive 5-minute windows the number of newly linked tickets
 * went down every time, with 1 or fewer in the most recent window.
 */
async function fadeOutStaleIncidents(supabase: SupabaseClient) {
  const cutoff = new Date(Date.now() - FADE_MIN_AGE_MINUTES * 60_000).toISOString();
  const { data: forming } = await supabase
    .from("incidents")
    .select("id, created_at")
    .eq("status", "forming")
    .lte("created_at", cutoff);

  if (!forming || forming.length === 0) return;

  const now = Date.now();
  for (const incident of forming) {
    const counts: number[] = [];
    for (const windowIndex of [3, 2, 1]) {
      const from = new Date(now - windowIndex * FADE_WINDOW_MINUTES * 60_000).toISOString();
      const to = new Date(now - (windowIndex - 1) * FADE_WINDOW_MINUTES * 60_000).toISOString();
      const { count } = await supabase
        .from("tickets")
        .select("id", { count: "exact", head: true })
        .eq("incident_id", incident.id)
        .gte("submitted_at", from)
        .lt("submitted_at", to);
      counts.push(count ?? 0);
    }

    const [first, second, third] = counts as [number, number, number];
    const decreasing = first > second && second > third && third <= 1;
    if (!decreasing) continue;

    await supabase
      .from("incidents")
      .update({
        status: "closed",
        closed_reason: "faded",
        resolved_at: new Date().toISOString(),
      })
      .eq("id", incident.id)
      .eq("status", "forming");

    await supabase.from("incident_notes").insert({
      incident_id: incident.id,
      content: `Closed automatically: reports faded (${first} → ${second} → ${third} new tickets over the last three ${FADE_WINDOW_MINUTES}-minute windows).`,
    });
  }
}

/** Confirm / resolve / close an incident, with a note recording who did it. */
export const setIncidentStatus = createServerFn({ method: "POST" })
  .inputValidator(
    (input: { incidentId: string; status: "confirmed" | "resolved" | "closed"; specialistId?: string | null }) =>
      input,
  )
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const patch: Record<string, unknown> =
      data.status === "confirmed"
        ? { status: "confirmed", resolved_at: null, closed_reason: null }
        : {
            status: data.status,
            resolved_at: new Date().toISOString(),
            closed_reason: data.status === "closed" ? "closed_by_specialist" : null,
          };

    const { error } = await supabase.from("incidents").update(patch).eq("id", data.incidentId);
    if (error) throw error;

    const wording =
      data.status === "confirmed"
        ? "confirmed this incident"
        : data.status === "resolved"
          ? "marked this incident resolved"
          : "closed this incident";
    await supabase.from("incident_notes").insert({
      incident_id: data.incidentId,
      specialist_id: data.specialistId ?? null,
      content: `Status change: ${wording}.`,
    });

    await mirrorToSlack(supabase, data.incidentId);

    return { status: data.status };
  });

/** Manual severity change, logged for accountability. */
export const setIncidentSeverity = createServerFn({ method: "POST" })
  .inputValidator((input: { incidentId: string; severity: string; specialistId?: string | null }) => input)
  .handler(async ({ data }) => {
    const supabase = serverClient();

    const { data: incident } = await supabase
      .from("incidents")
      .select("severity")
      .eq("id", data.incidentId)
      .single();
    if (!incident) throw new Error("Incident not found");
    if (incident.severity === data.severity) return { severity: data.severity, changed: false };

    const { error } = await supabase
      .from("incidents")
      .update({ severity: data.severity, severity_locked: true })
      .eq("id", data.incidentId);
    if (error) throw error;

    await supabase.from("incident_severity_changes").insert({
      incident_id: data.incidentId,
      specialist_id: data.specialistId ?? null,
      from_severity: incident.severity,
      to_severity: data.severity,
    });

    await mirrorToSlack(supabase, data.incidentId);

    return { severity: data.severity, changed: true };
  });

/**
 * Claims the stream lock and, if held, inserts one simulated ticket and
 * re-runs incident detection. Only one browser tab ever wins the lock.
 */
export const streamTick = createServerFn({ method: "POST" })
  .inputValidator((input: { holder: string }) => input)
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const staleBefore = new Date(Date.now() - LOCK_STALE_SECONDS * 1000).toISOString();

    const { data: lock } = await supabase
      .from("stream_lock")
      .select("holder, heartbeat_at")
      .eq("id", LOCK_ID)
      .maybeSingle();

    if (!lock) {
      const { error } = await supabase
        .from("stream_lock")
        .insert({ id: LOCK_ID, holder: data.holder, heartbeat_at: new Date().toISOString() });
      if (error) return { claimed: false, ticket: null };
    } else if (lock.holder === data.holder || lock.heartbeat_at < staleBefore) {
      await supabase
        .from("stream_lock")
        .update({ holder: data.holder, heartbeat_at: new Date().toISOString() })
        .eq("id", LOCK_ID)
        .or(`holder.eq.${data.holder},heartbeat_at.lt.${staleBefore}`);
    } else {
      return { claimed: false, ticket: null };
    }

    // Traffic mix: most tickets are ordinary, varied day-to-day questions that
    // never join an incident. Outage-style reports arrive in bursts instead of
    // a steady trickle, so a cluster still forms visibly during a demo.
    const clusterKeys = Object.keys(CLUSTER_POOL);
    const { data: openIncidents } = await supabase
      .from("incidents")
      .select("category, status")
      .in("status", ["forming", "confirmed"]);
    const activeCategories = (openIncidents ?? [])
      .map((row) => row.category as string)
      .filter((category) => clusterKeys.includes(category));
    const hasForming = (openIncidents ?? []).some((row) => row.status === "forming");

    // Keep a potential incident on the board most of the time: when nothing is
    // forming, cluster tickets arrive often enough to spin one up; once one is
    // forming, ease off so everyday tickets still dominate the feed.
    const clusterChance = hasForming ? 0.3 : activeCategories.length > 0 ? 0.45 : 0.55;
    const useCluster = Math.random() < clusterChance;
    const burstCategory =
      activeCategories.length > 0 && Math.random() < 0.8
        ? pick(activeCategories)
        : pick(clusterKeys);
    const item = useCluster ? pick(CLUSTER_POOL[burstCategory]!) : pick(NOISE_POOL);

    const { data: ticket } = await supabase
      .from("tickets")
      .insert({
        user_email: pick(SENDER_POOL),
        subject: item.subject,
        body_text: item.body,
        category: item.category,
      })
      .select("id")
      .single();

    const incidentId = await detectIncidents(supabase);
    await fadeOutStaleIncidents(supabase);
    await mirrorToSlack(supabase);
    return { claimed: true, ticket: ticket?.id ?? null, incidentId };
  });

/**
 * Builds a customer-facing reply for an incident. Templated today; the shape
 * is intentionally a single call so it can be swapped for a real model later.
 */
export const generateSuggestedResponse = createServerFn({ method: "POST" })
  .inputValidator((input: { incidentId: string }) => input)
  .handler(async ({ data }) => {
    const supabase = serverClient();

    const { data: incident } = await supabase
      .from("incidents")
      .select("id, title, category, affected_area, ticket_count, severity")
      .eq("id", data.incidentId)
      .single();
    if (!incident) throw new Error("Incident not found");

    const { data: notes } = await supabase
      .from("incident_notes")
      .select("content")
      .eq("incident_id", data.incidentId)
      .order("created_at", { ascending: false })
      .limit(3);

    const templates: Record<string, string> = {
      domain_verification:
        "Thanks for reaching out — you're not alone here. We're currently investigating an issue where custom domain verification stays on “pending” even when the DNS record is correct. You don't need to change anything on your side; we'll update you as soon as verification is processing normally again.",
      chat_error:
        "Thanks for the report — we're aware of an issue causing errors when sending chat messages and we're actively working on it. Your message content isn't lost. We'll let you know the moment sending is reliable again.",
      cloud_outage:
        "Thanks for flagging this. We're investigating a platform issue affecting project deploys and provisioning. Your project and data are safe — no action is needed from you. We'll follow up here with an update shortly.",
      billing:
        "Thanks for getting in touch. We're looking into a billing issue affecting a number of accounts. Nothing further is needed from you right now and we'll make sure any incorrect charges are corrected.",
      other:
        "Thanks for reporting this. We're seeing a cluster of similar reports and are investigating. We'll follow up here as soon as we know more.",
    };

    const base = templates[incident.category] ?? templates["other"]!;
    const context = (notes ?? [])[0]?.content;
    const text = context
      ? `${base}\n\nCurrent status: ${context}`
      : `${base}\n\nCurrent status: ${incident.ticket_count} reports received so far, affecting ${incident.affected_area}.`;

    await supabase
      .from("incident_responses")
      .update({ is_active: false })
      .eq("incident_id", data.incidentId);

    const { data: inserted, error } = await supabase
      .from("incident_responses")
      .insert({ incident_id: data.incidentId, suggested_response_text: text, is_active: true })
      .select("id")
      .single();
    if (error) throw error;
    return { id: inserted.id, text };
  });

const CAUSE_HINTS = [
  "because",
  "caused by",
  "root cause",
  "looks like",
  "started after",
  "deploy",
  "regression",
  "rollout",
  "config change",
];

/** Finds the common phrasing across ticket bodies and turns it into numbered steps. */
function deriveSteps(bodies: string[], label: string, area: string): string {
  const stop = new Set([
    "the","and","for","that","this","with","from","have","has","was","are","but","not","you","your","our","its",
    "when","then","get","got","i'm","im","it's","its","they","there","been","just","still","after","about","into",
    "we","a","an","of","to","in","on","is","it","my","me","at","as","be","do","does","did","can","cant","won't",
  ]);
  const freq = new Map<string, number>();
  for (const body of bodies) {
    const seen = new Set(
      body
        .toLowerCase()
        .replace(/[^a-z0-9'\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3 && !stop.has(w)),
    );
    for (const word of seen) freq.set(word, (freq.get(word) ?? 0) + 1);
  }
  const common = [...freq.entries()]
    .filter(([, n]) => n >= Math.max(2, Math.ceil(bodies.length * 0.4)))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w);

  const firstAction =
    bodies
      .map((b) => b.split(/(?<=[.!?])\s/)[0]?.trim())
      .filter((s): s is string => Boolean(s && s.length > 15))
      .sort((a, b) => a.length - b.length)[0] ?? "";

  const steps = [
    `1. Open the ${area} area of the product as an affected customer.`,
    `2. ${
      firstAction
        ? `Reproduce the shared pattern — customers describe it as: “${firstAction
            .replace(/\bI\b/g, "the customer")
            .replace(/\bmy\b/gi, "their")
            .replace(/\bme\b/gi, "them")}”.`
        : `Trigger the ${label.toLowerCase()} flow the customers describe.`
    }`,
    common.length
      ? `3. Observe the failure customers keep reporting — recurring wording across reports: ${common.join(", ")}.`
      : "3. Observe the failure the customers keep reporting.",
    `4. Repeat: ${bodies.length} separate customers hit the same result, so it reproduces consistently rather than one-off.`,
  ];
  return steps.join("\n");
}

/**
 * Builds an editable engineering ticket draft from the incident, its notes and
 * its linked tickets. Templated today, one call so it can become an AI call later.
 */
export const generateLinearTicketDraft = createServerFn({ method: "POST" })
  .inputValidator((input: { incidentId: string }) => input)
  .handler(async ({ data }) => {
    const supabase = serverClient();

    const { data: incident } = await supabase
      .from("incidents")
      .select("id, title, category, affected_area, severity, ticket_count, created_at")
      .eq("id", data.incidentId)
      .single();
    if (!incident) throw new Error("Incident not found");

    const { data: tickets } = await supabase
      .from("tickets")
      .select("user_email, body_text, subject")
      .eq("incident_id", data.incidentId);

    const { data: notes } = await supabase
      .from("incident_notes")
      .select("content, created_at")
      .eq("incident_id", data.incidentId)
      .order("created_at", { ascending: true });

    const rows = tickets ?? [];
    const noteRows = notes ?? [];
    const label = CATEGORY_LABELS[incident.category as Category] ?? incident.category;
    const usersImpacted = new Set(rows.map((t) => t.user_email)).size;

    const title = `${label}: ${incident.title.replace(/^Possible incident:\s*/i, "")}`.slice(0, 160);

    const noteSummary = noteRows
      .slice(-3)
      .map((n) => `- ${n.content}`)
      .join("\n");
    const description = [
      `${usersImpacted} customers have reported ${label.toLowerCase()} problems affecting ${incident.affected_area}.`,
      `${rows.length} support tickets are linked to this incident, opened since ${new Date(incident.created_at).toUTCString()}.`,
      noteSummary ? `\nWhat support knows so far:\n${noteSummary}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const steps = rows.length
      ? deriveSteps(rows.map((t) => t.body_text), label, incident.affected_area)
      : "";

    const causeNote = [...noteRows]
      .reverse()
      .map((n) => n.content)
      .find((content) => CAUSE_HINTS.some((hint) => content.toLowerCase().includes(hint)));

    const draft = {
      incident_id: data.incidentId,
      title,
      description,
      users_impacted_count: usersImpacted,
      steps_to_reproduce: steps,
      likely_cause: causeNote ?? "",
      severity: incident.severity,
      updated_at: new Date().toISOString(),
    };

    const { data: saved, error } = await supabase
      .from("linear_ticket_drafts")
      .upsert(draft, { onConflict: "incident_id" })
      .select("*")
      .single();
    if (error) throw error;
    return saved;
  });

/** Records an escalation vote and generates a packet once the threshold is met. */
export const castEscalationVote = createServerFn({ method: "POST" })
  .inputValidator((input: { incidentId: string; specialistId: string }) => input)
  .handler(async ({ data }) => {
    const supabase = serverClient();

    await supabase
      .from("escalation_votes")
      .upsert(
        { incident_id: data.incidentId, specialist_id: data.specialistId },
        { onConflict: "incident_id,specialist_id" },
      );

    const { count: votes } = await supabase
      .from("escalation_votes")
      .select("id", { count: "exact", head: true })
      .eq("incident_id", data.incidentId);

    if ((votes ?? 0) < ESCALATION_THRESHOLD) return { votes: votes ?? 0, packet: false };

    const { count: existing } = await supabase
      .from("escalation_packets")
      .select("id", { count: "exact", head: true })
      .eq("incident_id", data.incidentId);
    if ((existing ?? 0) > 0) return { votes: votes ?? 0, packet: true };

    const { data: incident } = await supabase
      .from("incidents")
      .select("title, category, severity, affected_area, ticket_count, created_at")
      .eq("id", data.incidentId)
      .single();

    const { data: examples } = await supabase
      .from("tickets")
      .select("id, subject, user_email")
      .eq("incident_id", data.incidentId)
      .order("submitted_at", { ascending: false })
      .limit(5);

    const { data: notes } = await supabase
      .from("incident_notes")
      .select("content")
      .eq("incident_id", data.incidentId)
      .order("created_at", { ascending: true });

    const minutes = incident
      ? Math.max(1, Math.round((Date.now() - new Date(incident.created_at).getTime()) / 60000))
      : 0;

    const summary = [
      `${incident?.title ?? "Incident"} — ${incident?.severity ?? "medium"} severity`,
      `Area: ${incident?.affected_area ?? "unknown"} • ${incident?.ticket_count ?? 0} tickets in ${minutes} minutes`,
      `${votes} specialists flagged this as needing engineering.`,
      "",
      "Team understanding:",
      ...(notes ?? []).map((n) => `- ${n.content}`),
      "",
      "Example tickets:",
      ...(examples ?? []).map((t) => `- ${t.subject} (${t.user_email})`),
    ].join("\n");

    await supabase.from("escalation_packets").insert({
      incident_id: data.incidentId,
      summary_text: summary,
      example_ticket_ids: (examples ?? []).map((t) => t.id),
      status: "draft",
    });

    await supabase
      .from("incidents")
      .update({ status: "confirmed" })
      .eq("id", data.incidentId)
      .eq("status", "forming");

    return { votes: votes ?? 0, packet: true };
  });
