import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Shared presence: who is currently looking at this room. */
export function usePresence(room: string, specialistId: string | null, name?: string) {
  const [present, setPresent] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!specialistId) return;
    const channel = supabase.channel(room, {
      config: { presence: { key: specialistId } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ id: string; name: string }>();
        const people = Object.values(state).flatMap((entries) => {
          const entry = entries[0];
          return entry ? [{ id: entry.id, name: entry.name }] : [];
        });
        setPresent(people);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.track({ id: specialistId, name: name ?? "Specialist" });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [room, specialistId, name]);

  return present;
}
