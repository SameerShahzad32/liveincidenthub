import type { SupabaseClient } from "@supabase/supabase-js";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/slack/api";
export const SLACK_CHANNEL_SETTING = "slack_incident_channel";

type SlackResponse = Record<string, any>;


function creds() {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const slackKey = process.env["SLACK_API_KEY"];
  if (!lovableKey || !slackKey) throw new Error("Slack is not connected for this project.");
  return { lovableKey, slackKey };
}

export async function slackCall(
  method: string,
  body?: Record<string, unknown>,
  query?: Record<string, string>,
): Promise<SlackResponse> {
  const { lovableKey, slackKey } = creds();
  const qs = query ? `?${new URLSearchParams(query).toString()}` : "";
  const res = await fetch(`${GATEWAY_URL}/${method}${qs}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": slackKey,
      ...(body ? { "Content-Type": "application/json; charset=utf-8" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Slack request failed [${res.status}]: ${text.slice(0, 400)}`);
  let data: SlackResponse;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Slack returned an unexpected response: ${text.slice(0, 200)}`);
  }
  if (!data["ok"]) throw new Error(`Slack error: ${data["error"] ?? "unknown"}`);
  return data;
}

export async function getChannelSetting(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", SLACK_CHANNEL_SETTING)
    .maybeSingle();
  if (!data?.value) return null;
  try {
    return JSON.parse(data.value) as { id: string; name: string };
  } catch {
    return null;
  }
}

const SEVERITY_ICON: Record<string, string> = {
  low: "🟢",
  medium: "🟡",
  high: "🟠",
  critical: "🔴",
};

type IncidentRow = {
  id: string;
  title: string;
  status: string;
  severity: string;
  ticket_count: number;
  affected_area: string;
  created_at: string;
  resolved_at: string | null;
  closed_reason: string | null;
  slack_channel_id: string | null;
  slack_message_ts: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  forming: "Assessing",
  confirmed: "Confirmed",
  resolved: "Resolved",
  closed: "Closed",
};

const STATUS_EMOJI: Record<string, string> = {
  forming: "🔎",
  confirmed: "🚨",
  resolved: "✅",
  closed: "⚪",
};

function ageLabel(from: string, to?: string | null) {
  const start = new Date(from).getTime();
  const end = to ? new Date(to).getTime() : Date.now();
  const minutes = Math.max(1, Math.round((end - start) / 60000));
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function field(label: string, value: string) {
  return { type: "mrkdwn", text: `*${label}*\n${value}` };
}

/** Fallback text used in notifications and by clients without Block Kit. */
function incidentText(incident: IncidentRow) {
  const status = STATUS_LABEL[incident.status] ?? incident.status;
  return `${STATUS_EMOJI[incident.status] ?? "•"} ${status}: ${incident.title} — ${incident.severity} severity, ${incident.ticket_count} tickets`;
}

/** One self-contained Block Kit card per incident. */
function incidentBlocks(incident: IncidentRow, appUrl: string | null) {
  const status = STATUS_LABEL[incident.status] ?? incident.status;
  const live = incident.status === "forming" || incident.status === "confirmed";
  const duration = live
    ? `open ${ageLabel(incident.created_at)}`
    : `lasted ${ageLabel(incident.created_at, incident.resolved_at)}`;

  const blocks: Record<string, unknown>[] = [
    {
      type: "header",
      text: {
        type: "plain_text",
        emoji: true,
        text: `${STATUS_EMOJI[incident.status] ?? "•"} ${incident.title}`.slice(0, 150),
      },
    },
    {
      type: "section",
      fields: [
        field("Status", status),
        field(
          "Severity",
          `${SEVERITY_ICON[incident.severity] ?? "•"} ${incident.severity.toUpperCase()}`,
        ),
        field("Tickets", `${incident.ticket_count}`),
        field("Affected area", incident.affected_area),
        field("Started", `<!date^${Math.floor(new Date(incident.created_at).getTime() / 1000)}^{time} {date_short}|${incident.created_at}>`),
        field(live ? "Duration" : "Total time", duration),
      ],
    },
  ];

  if (incident.status === "closed" && incident.closed_reason === "faded") {
    blocks.push({
      type: "context",
      elements: [
        { type: "mrkdwn", text: "_Closed automatically — incoming reports faded out._" },
      ],
    });
  }

  if (appUrl) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          style: incident.status === "confirmed" ? "danger" : "primary",
          text: { type: "plain_text", emoji: true, text: "Open incident room" },
          url: `${appUrl}/incident/${incident.id}`,
        },
      ],
    });
  }

  blocks.push({
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: `Live Monitoring Room · incident \`${incident.id.slice(0, 8)}\` · updated <!date^${Math.floor(Date.now() / 1000)}^{time}|just now>`,
      },
    ],
  });

  blocks.push({ type: "divider" });

  return blocks;
}


/**
 * Posts every incident to the configured Slack channel, editing the existing
 * message for an incident instead of posting a duplicate.
 */
export async function syncIncidentsToSlack(
  supabase: SupabaseClient,
  options: { onlyIncidentId?: string; appUrl?: string | null } = {},
) {
  const channel = await getChannelSetting(supabase);
  if (!channel) return { posted: 0, updated: 0, skipped: "no-channel" as const };

  let query = supabase
    .from("incidents")
    .select(
      "id, title, status, severity, ticket_count, affected_area, created_at, resolved_at, closed_reason, slack_channel_id, slack_message_ts, category",
    )
    .neq("category", "other")
    .order("created_at", { ascending: true });
  if (options.onlyIncidentId) query = query.eq("id", options.onlyIncidentId);

  const { data, error } = await query;
  if (error) throw error;

  let posted = 0;
  let updated = 0;

  for (const row of (data ?? []) as IncidentRow[]) {
    const text = incidentText(row);
    const blocks = incidentBlocks(row, options.appUrl ?? null);
    try {
      if (row.slack_message_ts && row.slack_channel_id === channel.id) {
        await slackCall("chat.update", {
          channel: channel.id,
          ts: row.slack_message_ts,
          text,
          blocks,
        });
        updated += 1;
      } else {
        const res = await slackCall("chat.postMessage", {
          channel: channel.id,
          text,
          blocks,
          unfurl_links: false,
          unfurl_media: false,
        });
        await supabase
          .from("incidents")
          .update({ slack_channel_id: channel.id, slack_message_ts: res["ts"] as string })
          .eq("id", row.id);
        posted += 1;
      }
    } catch (err) {
      console.error("Slack sync failed for incident", row.id, err);
    }
  }

  return { posted, updated, channel: channel.name };
}
