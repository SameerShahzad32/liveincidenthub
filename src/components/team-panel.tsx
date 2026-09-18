import { Card } from "@/components/ui/card";
import { useIdentity } from "@/lib/identity";
import { Eye, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export function TeamPanel({
  presentIds,
  title = "Team on shift",
  viewingLabel = "in the room now",
}: {
  presentIds: string[];
  title?: string;
  viewingLabel?: string;
}) {
  const { specialists, me } = useIdentity();
  const present = new Set(presentIds);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="inline-flex items-center gap-1 text-xs text-live">
          <Eye className="h-3.5 w-3.5" aria-hidden />
          {presentIds.length} {viewingLabel}
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {specialists.map((s) => {
          const here = present.has(s.id);
          const online = here || s.is_online;
          return (
            <li key={s.id} className="flex items-center gap-2.5">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-background"
                style={{ backgroundColor: s.avatar_color }}
              >
                {s.name.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">
                  {s.name}
                  {s.id === me?.id && <span className="text-muted-foreground"> (you)</span>}
                </p>
                <p className="text-xs text-muted-foreground">{s.current_shift_region}</p>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[11px]",
                  here ? "text-live" : online ? "text-ok" : "text-muted-foreground",
                )}
              >
                <Circle
                  className={cn("h-2 w-2 fill-current", here && "pulse-dot")}
                  aria-hidden
                />
                {here ? "In room" : online ? "Online" : "Offline"}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
