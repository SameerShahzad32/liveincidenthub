import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SeverityBadge, StatusBadge, duration } from "@/components/status";
import { useLiveTables } from "@/hooks/use-live";
import { ArrowRight, History } from "lucide-react";

export const Route = createFileRoute("/archive")({
  head: () => ({
    meta: [
      { title: "Incident Archive — The Live Monitoring Room" },
      {
        name: "description",
        content: "Every past incident: severity, ticket volume and how long it took to resolve.",
      },
      { property: "og:title", content: "Incident Archive — The Live Monitoring Room" },
      {
        property: "og:description",
        content: "Every past incident: severity, ticket volume and how long it took to resolve.",
      },
    ],
  }),
  component: Archive,
});

const SEVERITIES = ["all", "low", "medium", "high", "critical"] as const;

function Archive() {
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>("all");
  useLiveTables(["incidents"], [["incidents", "archive"]]);

  const incidents = useQuery({
    queryKey: ["incidents", "archive"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incidents")
        .select(
          "id, title, status, severity, ticket_count, created_at, resolved_at, affected_area, closed_reason",
        )
        .in("status", ["resolved", "closed"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const rows = (incidents.data ?? []).filter((incident) => {
    const matchesText =
      search.trim() === "" ||
      `${incident.title} ${incident.affected_area}`.toLowerCase().includes(search.toLowerCase());
    const matchesSeverity = severity === "all" || incident.severity === severity;
    return matchesText && matchesSeverity;
  });

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-primary" aria-hidden />
        <h1 className="text-xl font-semibold">Incident history</h1>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        What happened, how big it got, and how long it took to put right.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search incidents…"
          className="max-w-xs"
          aria-label="Search incidents"
        />
        {SEVERITIES.map((level) => (
          <Button
            key={level}
            size="sm"
            variant={severity === level ? "default" : "secondary"}
            onClick={() => setSeverity(level)}
          >
            {level === "all" ? "All severities" : level}
          </Button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {rows.length === 0 && (
          <Card className="p-6 text-sm text-muted-foreground">No incidents match that filter.</Card>
        )}
        {rows.map((incident) => (
          <Card key={incident.id} className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold">{incident.title}</h2>
              <StatusBadge status={incident.status} />
              <SeverityBadge severity={incident.severity} />
              <Button asChild size="sm" variant="secondary" className="ml-auto">
                <Link to="/incident/$id" params={{ id: incident.id }}>
                  Open room <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">Tickets</dt>
                <dd className="font-medium">{incident.ticket_count}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Time to resolve</dt>
                <dd className="font-medium">
                  {incident.resolved_at ? duration(incident.created_at, incident.resolved_at) : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Affected area</dt>
                <dd className="font-medium">{incident.affected_area}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Started</dt>
                <dd className="font-medium">
                  {new Date(incident.created_at).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </dd>
              </div>
            </dl>
          </Card>
        ))}
      </div>
    </main>
  );
}
