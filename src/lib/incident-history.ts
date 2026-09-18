import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS, type Category } from "@/lib/ticket-pool";

export type CategoryStats = {
  pastCount: number;
  last30Days: number;
  medianTickets: number;
  medianMinutes: number;
};

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1]! + sorted[mid]!) / 2) : sorted[mid]!;
}

/** Past (resolved) incidents grouped by category, used for "is this typical?". */
export function useIncidentHistoryStats() {
  return useQuery({
    queryKey: ["incident-history-stats"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incidents")
        .select("category, ticket_count, created_at, resolved_at")
        .eq("status", "resolved");
      if (error) throw error;

      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const stats: Record<string, CategoryStats> = {};
      const buckets = new Map<string, { tickets: number[]; minutes: number[]; recent: number }>();

      for (const row of data ?? []) {
        const bucket = buckets.get(row.category) ?? { tickets: [], minutes: [], recent: 0 };
        bucket.tickets.push(row.ticket_count ?? 0);
        if (row.resolved_at) {
          bucket.minutes.push(
            Math.max(
              1,
              Math.round(
                (new Date(row.resolved_at).getTime() - new Date(row.created_at).getTime()) / 60000,
              ),
            ),
          );
        }
        if (new Date(row.created_at).getTime() >= cutoff) bucket.recent += 1;
        buckets.set(row.category, bucket);
      }

      for (const [category, bucket] of buckets) {
        stats[category] = {
          pastCount: bucket.tickets.length,
          last30Days: bucket.recent,
          medianTickets: median(bucket.tickets),
          medianMinutes: median(bucket.minutes),
        };
      }
      return stats;
    },
  });
}

function humanMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export type Comparison = { verdict: "typical" | "unusual" | "new"; text: string };

export function compareToHistory(
  category: string,
  ticketCount: number,
  stats: Record<string, CategoryStats> | undefined,
): Comparison {
  const label = (CATEGORY_LABELS[category as Category] ?? category).toLowerCase();
  const entry = stats?.[category];

  if (!entry || entry.pastCount === 0) {
    return { verdict: "new", text: `First ${label} incident on record — no past runs to compare against.` };
  }

  const ratio = entry.medianTickets > 0 ? ticketCount / entry.medianTickets : 0;
  const volume =
    ratio > 1.5 ? "well above" : ratio < 0.6 ? "below" : "around";
  const verdict: Comparison["verdict"] = ratio > 1.5 ? "unusual" : "typical";

  const parts = [
    `${entry.pastCount} past ${label} incident${entry.pastCount === 1 ? "" : "s"} (${entry.last30Days} in the last 30 days)`,
    `${ticketCount} tickets is ${volume} the usual ${entry.medianTickets}`,
  ];
  if (entry.medianMinutes) parts.push(`usually resolved in about ${humanMinutes(entry.medianMinutes)}`);

  return { verdict, text: parts.join(" · ") };
}
