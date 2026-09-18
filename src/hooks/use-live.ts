import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Subscribes to Postgres changes on the given tables and invalidates the
 * matching query keys so every open screen updates without a refresh.
 */
export function useLiveTables(tables: string[], keys: string[][]) {
  const queryClient = useQueryClient();
  const tableKey = tables.join(",");
  const keyKey = JSON.stringify(keys);

  useEffect(() => {
    const channel = supabase.channel(`live:${tableKey}:${Math.random().toString(36).slice(2)}`);
    for (const table of tableKey.split(",")) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        for (const key of JSON.parse(keyKey) as string[][]) {
          void queryClient.invalidateQueries({ queryKey: key });
        }
      });
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [tableKey, keyKey, queryClient]);
}

/** Tracks which ids are newly arrived so rows can be highlighted briefly. */
export function useFreshIds(ids: string[], ms = 3000) {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const added = ids.filter((id) => !seen.current!.has(id));
    if (added.length === 0) return;
    for (const id of added) seen.current.add(id);
    setFresh((prev) => new Set([...prev, ...added]));
    const timer = setTimeout(() => {
      setFresh((prev) => {
        const next = new Set(prev);
        for (const id of added) next.delete(id);
        return next;
      });
    }, ms);
    return () => clearTimeout(timer);
  }, [ids.join(","), ms]);

  return fresh;
}
