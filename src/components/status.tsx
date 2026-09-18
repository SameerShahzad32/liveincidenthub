import { AlertTriangle, CheckCircle2, CircleDot, Flame, ShieldAlert, Signal, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS, type Category } from "@/lib/ticket-pool";

const statusMap = {
  forming: { label: "Assessing", icon: CircleDot, className: "border-sev-medium/50 text-sev-medium bg-sev-medium/10" },
  confirmed: { label: "Confirmed", icon: ShieldAlert, className: "border-sev-high/50 text-sev-high bg-sev-high/10" },
  resolved: { label: "Resolved", icon: CheckCircle2, className: "border-ok/50 text-ok bg-ok/10" },
  closed: { label: "Closed", icon: XCircle, className: "border-border text-muted-foreground bg-muted" },
} as const;

const severityMap = {
  low: { label: "Low severity", icon: Signal, className: "border-sev-low/50 text-sev-low bg-sev-low/10" },
  medium: { label: "Medium severity", icon: AlertTriangle, className: "border-sev-medium/50 text-sev-medium bg-sev-medium/10" },
  high: { label: "High severity", icon: AlertTriangle, className: "border-sev-high/50 text-sev-high bg-sev-high/10" },
  critical: { label: "Critical severity", icon: Flame, className: "border-sev-critical/60 text-sev-critical bg-sev-critical/10" },
} as const;

const pill =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const entry = statusMap[status as keyof typeof statusMap] ?? statusMap.forming;
  const Icon = entry.icon;
  return (
    <span className={cn(pill, entry.className, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {entry.label}
    </span>
  );
}

export function SeverityBadge({ severity, className }: { severity: string; className?: string }) {
  const entry = severityMap[severity as keyof typeof severityMap] ?? severityMap.medium;
  const Icon = entry.icon;
  return (
    <span className={cn(pill, entry.className, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {entry.label}
    </span>
  );
}

export function CategoryTag({ category }: { category: string }) {
  const label = CATEGORY_LABELS[category as Category] ?? category;
  return (
    <span className="inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] tracking-tight text-muted-foreground">
      {label}
    </span>
  );
}

export function timeAgo(iso: string) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function duration(fromIso: string, toIso: string) {
  const minutes = Math.max(1, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}
