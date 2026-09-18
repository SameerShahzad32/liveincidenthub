import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Inbox, Radio, Search, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIdentity } from "@/lib/identity";
import { useLiveTables, useFreshIds } from "@/hooks/use-live";
import { useTicketStream } from "@/hooks/use-ticket-stream";
import { TeamPanel } from "@/components/team-panel";
import { CategoryTag, SeverityBadge, StatusBadge, timeAgo } from "@/components/status";
import { IncidentActions } from "@/components/incident-actions";
import { IncidentComparison } from "@/components/incident-comparison";
import { SlackPanel } from "@/components/slack-panel";
import { useIncidentHistoryStats } from "@/lib/incident-history";
import { IGNORED_CATEGORIES } from "@/lib/ticket-pool";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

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

type IncidentRow = {
  id: string;
  title: string;
  status: string;
  severity: string;
  ticket_count: number;
  created_at: string;
  affected_area: string;
  category: string;
};

function LiveFeed() {
  const { me } = useIdentity();
  const queryClient = useQueryClient();
  useTicketStream(true);
  useLiveTables(["tickets", "incidents"], [["tickets", "feed"], ["incidents", "active"]]);
  const history = useIncidentHistoryStats();

  const tickets = useQuery({
    queryKey: ["tickets", "feed"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, submitted_at, user_email, subject, category, incident_id")
        .not("category", "in", `(${IGNORED_CATEGORIES.join(",")})`)
        .order("submitted_at", { ascending: false })
        .limit(100);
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
        .select("id, title, status, severity, ticket_count, created_at, affected_area, category")
        .in("status", ["forming", "confirmed"])
        .not("category", "in", `(${IGNORED_CATEGORIES.join(",")})`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as IncidentRow[];
    },
  });

  const rows = tickets.data ?? [];
  const fresh = useFreshIds(rows.map((t) => t.id));
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  useEffect(() => {
    if (page !== currentPage) setPage(currentPage);
  }, [page, currentPage]);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageRows = rows.slice(firstIndex, firstIndex + PAGE_SIZE);
  const active = incidents.data ?? [];
  const confirmed = active.filter((incident) => incident.status === "confirmed");
  const potential = active.filter((incident) => incident.status !== "confirmed");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["incidents", "active"] });
    void queryClient.invalidateQueries({ queryKey: ["incidents", "archive"] });
    void queryClient.invalidateQueries({ queryKey: ["incident-history-stats"] });
  };

  const renderIncident = (incident: IncidentRow, tone: "confirmed" | "potential") => (
    <Card
      key={incident.id}
      className={cn(
        "p-4",
        tone === "confirmed"
          ? "border-sev-high/60 bg-sev-high/5"
          : "border-dashed border-sev-medium/50 bg-sev-medium/5",
      )}
      role={tone === "confirmed" ? "alert" : undefined}
    >
      <div className="flex flex-wrap items-center gap-3">
        {tone === "confirmed" ? (
          <ShieldAlert className="h-5 w-5 text-sev-high" aria-hidden />
        ) : (
          <AlertTriangle className="h-5 w-5 text-sev-medium" aria-hidden />
        )}
        <h3 className="text-base font-semibold">{incident.title}</h3>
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
      <IncidentComparison
        className="mt-3"
        category={incident.category}
        ticketCount={incident.ticket_count}
        stats={history.data}
      />
      <IncidentActions
        className="mt-3"
        incidentId={incident.id}
        currentStatus={incident.status}
        specialistId={me?.id ?? null}
        onDone={refresh}
      />
    </Card>
  );

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-sev-high" aria-hidden />
              <h2 className="text-sm font-semibold uppercase tracking-wide">Confirmed incidents</h2>
              <span className="text-xs text-muted-foreground">{confirmed.length} verified</span>
            </div>
            {confirmed.length === 0 ? (
              <Card className="p-4 text-sm text-muted-foreground">
                No confirmed incidents right now.
              </Card>
            ) : (
              confirmed.map((incident) => renderIncident(incident, "confirmed"))
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-sev-medium" aria-hidden />
              <h2 className="text-sm font-semibold uppercase tracking-wide">
                Potential incidents — being assessed
              </h2>
              <span className="text-xs text-muted-foreground">{potential.length} unverified</span>
            </div>
            {potential.length === 0 ? (
              <Card className="p-4 text-sm text-muted-foreground">
                Nothing is being assessed right now.
              </Card>
            ) : (
              potential.map((incident) => renderIncident(incident, "potential"))
            )}
          </section>

          <Card className="overflow-hidden p-0">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Radio className="h-4 w-4 text-live pulse-dot" aria-hidden />
              <h2 className="text-sm font-semibold">Incoming tickets</h2>
              <span className="text-xs text-muted-foreground">
                {currentPage === 1 ? "live — newest first" : "older tickets"}
              </span>
              <span className="ml-auto text-xs text-muted-foreground">
                {rows.length === 0
                  ? "0 in view"
                  : `${firstIndex + 1}–${firstIndex + pageRows.length} of ${rows.length}`}
              </span>
            </div>
            <ul className="divide-y divide-border">
              {rows.length === 0 && (
                <li className="flex items-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                  <Inbox className="h-4 w-4" aria-hidden /> Waiting for tickets…
                </li>
              )}
              {pageRows.map((ticket) => (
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
            {totalPages > 1 && (
              <div className="flex items-center gap-2 border-t border-border px-4 py-2.5">
                <span className="text-xs text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </span>
                <div className="ml-auto flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage === 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Newer
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  >
                    Older
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <TeamPanel />
          <SlackPanel />
          <Card className="p-4 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Demo traffic is running</p>
            <p className="mt-1">
              A new ticket arrives every 30 seconds. When three of the same kind land inside 15
              minutes, an incident forms automatically — and if the reports fade away, it closes
              itself.
            </p>
          </Card>
        </aside>
      </div>
    </main>
  );
}
