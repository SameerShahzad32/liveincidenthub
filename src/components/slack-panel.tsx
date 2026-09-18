import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Hash, RefreshCw, Send } from "lucide-react";
import { getSlackChannel, listSlackChannels, setSlackChannel, syncSlackIncidents } from "@/lib/slack.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Choose a Slack channel and mirror every incident into it. */
export function SlackPanel() {
  const loadChannel = useServerFn(getSlackChannel);
  const loadChannels = useServerFn(listSlackChannels);
  const saveChannel = useServerFn(setSlackChannel);
  const sync = useServerFn(syncSlackIncidents);
  const [status, setStatus] = useState<string | null>(null);
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(null);

  const query = useQuery({ queryKey: ["slack", "channel"], queryFn: () => loadChannel({}) });
  const current = { data: chosen ?? query.data ?? null, refetch: query.refetch };
  const channels = useQuery({ queryKey: ["slack", "channels"], queryFn: () => loadChannels({}) });

  const appUrl = typeof window === "undefined" ? null : window.location.origin;

  const choose = useMutation({
    mutationFn: async (id: string) => {
      const channel = (channels.data ?? []).find((c) => c.id === id);
      if (!channel) return;
      const result = await saveChannel({ data: { id: channel.id, name: channel.name, appUrl } });
      setChosen({ id: channel.id, name: channel.name });
      return result;
    },
    onSuccess: (result) => {
      void current.refetch();
      if (result) setStatus(`Posted ${result.posted ?? 0} incidents to #${result.channel ?? ""}`);
    },
    onError: (err: Error) => setStatus(err.message),
  });

  const pushNow = useMutation({
    mutationFn: async () => await sync({ data: { appUrl } }),
    onSuccess: (result) =>
      setStatus(
        "skipped" in result && result.skipped
          ? "Pick a channel first."
          : `Slack updated — ${result.posted} new, ${result.updated} refreshed.`,
      ),
    onError: (err: Error) => setStatus(err.message),
  });

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Hash className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h2 className="text-sm font-semibold">Slack mirror</h2>
        {current.data && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-ok">
            <Check className="h-3.5 w-3.5" aria-hidden />#{current.data.name}
          </span>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Every incident is posted to the channel you pick, and the same message is updated as the
        status, severity or ticket count changes.
      </p>

      <Select
        value={current.data?.id ?? ""}
        onValueChange={(value) => choose.mutate(value)}
        disabled={channels.isLoading || choose.isPending}
      >
        <SelectTrigger className="h-9">
          <SelectValue placeholder={channels.isLoading ? "Loading channels…" : "Choose a channel"} />
        </SelectTrigger>
        <SelectContent>
          {(channels.data ?? []).map((channel) => (
            <SelectItem key={channel.id} value={channel.id}>
              #{channel.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => pushNow.mutate()}
          disabled={pushNow.isPending || !current.data}
        >
          {pushNow.isPending ? (
            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Send className="h-4 w-4" aria-hidden />
          )}
          Post all incidents now
        </Button>
      </div>

      {(status || channels.isError) && (
        <p className="text-xs text-muted-foreground">
          {status ?? (channels.error as Error)?.message}
        </p>
      )}
    </Card>
  );
}
