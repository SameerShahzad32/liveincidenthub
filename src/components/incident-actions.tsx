import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setIncidentStatus } from "@/lib/monitoring.functions";
import { cn } from "@/lib/utils";

type Status = "confirmed" | "resolved" | "closed";

const ACTIONS: { status: Status; label: string; done: string; icon: typeof CheckCircle2 }[] = [
  { status: "confirmed", label: "Confirm", done: "Confirmed", icon: ShieldCheck },
  { status: "resolved", label: "Resolve", done: "Resolved", icon: CheckCircle2 },
  { status: "closed", label: "Close", done: "Closed", icon: XCircle },
];

/** The three actions available on every incident, anywhere it appears. */
export function IncidentActions({
  incidentId,
  currentStatus,
  specialistId,
  onDone,
  size = "sm",
  className,
}: {
  incidentId: string;
  currentStatus: string;
  specialistId?: string | null;
  onDone?: () => void;
  size?: "sm" | "default";
  className?: string;
}) {
  const run = useServerFn(setIncidentStatus);
  const [busy, setBusy] = useState<Status | null>(null);

  const apply = async (status: Status) => {
    setBusy(status);
    try {
      await run({ data: { incidentId, status, specialistId: specialistId ?? null } });
      toast.success(
        status === "confirmed"
          ? "Incident confirmed"
          : status === "resolved"
            ? "Incident resolved and archived"
            : "Incident closed",
      );
      onDone?.();
    } catch {
      toast.error("Could not update the incident. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        const isCurrent = currentStatus === action.status;
        return (
          <Button
            key={action.status}
            size={size}
            variant={action.status === "confirmed" ? "default" : "secondary"}
            disabled={isCurrent || busy !== null}
            onClick={() => void apply(action.status)}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {isCurrent ? action.done : action.label}
          </Button>
        );
      })}
    </div>
  );
}
