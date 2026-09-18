import { createServerFn } from "@tanstack/react-start";

/** Public channels the connected Slack account can post to. */
export const listSlackChannels = createServerFn({ method: "POST" }).handler(async () => {
  const { slackCall } = await import("./slack.server");
  const channels: { id: string; name: string }[] = [];
  let cursor = "";
  do {
    const page = await slackCall("conversations.list", undefined, {
      limit: "100",
      types: "public_channel",
      exclude_archived: "true",
      ...(cursor ? { cursor } : {}),
    });
    for (const channel of (page["channels"] ?? []) as any[]) {
      channels.push({ id: channel.id, name: channel.name });
    }
    cursor = page["response_metadata"]?.next_cursor ?? "";
  } while (cursor);
  return channels.sort((a, b) => a.name.localeCompare(b.name));
});

/** The channel incidents are mirrored to, if one has been chosen. */
export const getSlackChannel = createServerFn({ method: "GET" }).handler(async () => {
  const { serverClient } = await import("./supabase-server");
  const { getChannelSetting } = await import("./slack.server");
  return await getChannelSetting(serverClient());
});

export const setSlackChannel = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string; name: string; appUrl?: string | null }) => input)
  .handler(async ({ data }) => {
    const { serverClient } = await import("./supabase-server");
    const { SLACK_CHANNEL_SETTING, syncIncidentsToSlack } = await import("./slack.server");
    const supabase = serverClient();
    const { error } = await supabase.from("app_settings").upsert(
      {
        key: SLACK_CHANNEL_SETTING,
        value: JSON.stringify({ id: data.id, name: data.name }),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
    if (error) throw error;
    const result = await syncIncidentsToSlack(supabase, { appUrl: data.appUrl ?? null });
    return { channel: { id: data.id, name: data.name }, ...result };
  });

/** Pushes every incident to Slack, updating messages already posted. */
export const syncSlackIncidents = createServerFn({ method: "POST" })
  .inputValidator((input: { appUrl?: string | null; incidentId?: string } | undefined) => input ?? {})
  .handler(async ({ data }) => {
    const { serverClient } = await import("./supabase-server");
    const { syncIncidentsToSlack } = await import("./slack.server");
    return await syncIncidentsToSlack(serverClient(), {
      appUrl: data.appUrl ?? null,
      ...(data.incidentId ? { onlyIncidentId: data.incidentId } : {}),
    });
  });
