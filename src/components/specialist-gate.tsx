import { useIdentity } from "@/lib/identity";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Radio } from "lucide-react";

/** No login: pick which specialist you are so notes and votes have an author. */
export function SpecialistGate({ children }: { children: React.ReactNode }) {
  const { specialists, me, setMe, ready } = useIdentity();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Connecting to the monitoring room…
      </div>
    );
  }

  if (me) return <>{children}</>;

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center gap-2 text-primary">
          <Radio className="h-5 w-5" aria-hidden />
          <span className="text-sm font-semibold tracking-wide uppercase">Live Monitoring Room</span>
        </div>
        <h1 className="mt-3 text-xl font-semibold">Who's on shift?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick your name so the team can see you in the room.
        </p>
        <div className="mt-5 grid gap-2">
          {specialists.map((s) => (
            <Button
              key={s.id}
              variant="secondary"
              className="justify-start gap-3"
              onClick={() => setMe(s.id)}
            >
              <span
                className="h-6 w-6 shrink-0 rounded-full text-[11px] font-bold leading-6 text-background"
                style={{ backgroundColor: s.avatar_color }}
              >
                {s.name.charAt(0)}
              </span>
              <span>{s.name}</span>
              <span className="ml-auto text-xs text-muted-foreground">{s.current_shift_region}</span>
            </Button>
          ))}
        </div>
      </Card>
    </div>
  );
}
