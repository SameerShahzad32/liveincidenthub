import { History, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { compareToHistory, type CategoryStats } from "@/lib/incident-history";

const verdictStyles = {
  typical: "border-ok/50 text-ok bg-ok/10",
  unusual: "border-sev-high/50 text-sev-high bg-sev-high/10",
  new: "border-border text-muted-foreground bg-muted",
} as const;

const verdictLabels = { typical: "Typical", unusual: "Unusual", new: "No history" } as const;

export function IncidentComparison({
  category,
  ticketCount,
  stats,
  className,
}: {
  category: string;
  ticketCount: number;
  stats: Record<string, CategoryStats> | undefined;
  className?: string;
}) {
  const comparison = compareToHistory(category, ticketCount, stats);
  const Icon = comparison.verdict === "unusual" ? TrendingUp : History;

  return (
    <div className={cn("flex flex-wrap items-center gap-2 text-xs text-muted-foreground", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium",
          verdictStyles[comparison.verdict],
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {verdictLabels[comparison.verdict]} vs. history
      </span>
      <span>{comparison.text}</span>
    </div>
  );
}
