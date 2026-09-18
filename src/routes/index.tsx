import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Inbox, Radio } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIdentity } from "@/lib/identity";
import { useLiveTables, useFreshIds } from "@/hooks/use-live";
import { usePresence } from "@/hooks/use-presence";
import { useTicketStream } from "@/hooks/use-ticket-stream";
import { TeamPanel } from "@/components/team-panel";
import { CategoryTag, SeverityBadge, StatusBadge, timeAgo } from "@/components/status";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Live Feed — The Live Monitoring Room" },
      {
        name: "description",
        content:
          "Watch support tickets arrive in real time and see incidents form as the team works together.",
      },
      { property: "og:title", content: "Live Feed — The Live Monitoring Room" },
      {
        property: "og:description",
        content:
          "Watch support tickets arrive in real time and see incidents form as the team works together.",
      },
    ],
  }),
  component: LiveFeed,
});

type TicketRow = {
  id: string;
  submitted_at: string;
  user_email: string;
  subject: string;
  category: string;
  incident_id: string | null;
};

function LiveFeed() {
  const { me } = useIdentity();
  useTicketStream(true);
  useLiveTables(["tickets", "incidents"], [["tickets", "feed"], ["incidents", "active"]]);
  const present = usePresence("room:global", me?.id ?? null, me?.name);

  const tickets = useQuery({
    queryKey: ["tickets", "feed"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, submitted_at, user_email, subject, category, incident_id")
        .order("submitted_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return (data ?? []) as TicketRow[];
    },
    refetchInterval: 20000,
  });

  const incidents = useQuery({
    queryKey: ["incidents", "active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incidents")
        .select("id, title, status, severity, ticket_count, created_at, affected_area")
        .in("status", ["forming", "confirmed"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const rows = tickets.data ?? [];
  const fresh = useFreshIds(rows.map((t) => t.id));

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {(incidents.data ?? []).map((incident) => (
            <Card
              key={incident.id}
              className="border-sev-high/40 bg-sev-high/5 p-4"
              role="alert"
            >
              <div className="flex flex-wrap items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-sev-high" aria-hidden />
                <h2 className="text-base font-semibold">{incident.title}</h2>
                <StatusBadge status={incident.status} />
                <SeverityBadge severity={incident.severity} />
                <span className="text-sm text-muted-foreground">
                  {incident.ticket_count} tickets · started {timeAgo(incident.created_at)} ·{" "}
                  {incident.affected_area}
                </span>
                <Button asChild size="sm" className="ml-auto">
                  <Link to="/incident/$id" params={{ id: incident.id }}>
                    View incident <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </div>
            </Card>
          ))}

          <Card className="overflow-hidden p-0">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Radio className="h-4 w-4 text-live pulse-dot" aria-hidden />
              <h2 className="text-sm font-semibold">Incoming tickets</h2>
              <span className="text-xs text-muted-foreground">live — newest first</span>
              <span className="ml-auto text-xs text-muted-foreground">
                {rows.length} in view
              </span>
            </div>
            <ul className="divide-y divide-border">
              {rows.length === 0 && (
                <li className="flex items-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                  <Inbox className="h-4 w-4" aria-hidden /> Waiting for tickets…
                </li>
              )}
              {rows.map((ticket) => (
                <li
                  key={ticket.id}
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm",
                    fresh.has(ticket.id) && "flash-in",
                  )}
                >
                  <CategoryTag category={ticket.category} />
                  <span className="min-w-0 flex-1 truncate font-medium">{ticket.subject}</span>
                  <span className="truncate text-xs text-muted-foreground">{ticket.user_email}</span>
                  {ticket.incident_id && (
                    <Link
                      to="/incident/$id"
                      params={{ id: ticket.incident_id }}
                      className="text-xs font-medium text-sev-high underline-offset-2 hover:underline"
                    >
                      linked to incident
                    </Link>
                  )}
                  <span className="w-16 shrink-0 text-right font-mono text-xs text-muted-foreground">
                    {timeAgo(ticket.submitted_at)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <TeamPanel presentIds={present.map((p) => p.id)} viewingLabel="watching now" />
          <Card className="p-4 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Demo traffic is running</p>
            <p className="mt-1">
              A new ticket arrives every 8–15 seconds. When three of the same kind land inside 15
              minutes, an incident forms automatically.
            </p>
          </Card>
        </aside>
      </div>
    </main>
  );
}
