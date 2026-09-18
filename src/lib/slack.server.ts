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

const STATUS_ICON: Record<string, string> = {
  forming: "🔎 Assessing",
  confirmed: "🚨 Confirmed",
  resolved: "✅ Resolved",
  closed: "⚪ Closed",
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

function incidentText(incident: IncidentRow, appUrl: string | null) {
  const started = new Date(incident.created_at);
  const minutes = Math.max(1, Math.round((Date.now() - started.getTime()) / 60000));
  const age = minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  const lines = [
    `${STATUS_ICON[incident.status] ?? incident.status}  *${incident.title}*`,
    `${SEVERITY_ICON[incident.severity] ?? "•"} ${incident.severity} severity · ${incident.ticket_count} tickets · ${incident.affected_area} · open ${age}`,
  ];
  if (incident.status === "closed" && incident.closed_reason === "faded") {
    lines.push("_Closed automatically — reports faded out._");
  }
  if (appUrl) lines.push(`<${appUrl}/incident/${incident.id}|Open the incident room>`);
  return lines.join("\n");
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
    const text = incidentText(row, options.appUrl ?? null);
    try {
      if (row.slack_message_ts && row.slack_channel_id === channel.id) {
        await slackCall("chat.update", { channel: channel.id, ts: row.slack_message_ts, text });
        updated += 1;
      } else {
        const res = await slackCall("chat.postMessage", { channel: channel.id, text });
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
