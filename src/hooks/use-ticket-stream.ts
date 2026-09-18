import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { streamTick } from "@/lib/monitoring.functions";

function holderId() {
  const key = "lmr_stream_holder";
  let value = window.sessionStorage.getItem(key);
  if (!value) {
    value = Math.random().toString(36).slice(2);
    window.sessionStorage.setItem(key, value);
  }
  return value;
}

/**
 * Drives the simulated ticket traffic: one new ticket every 8-15 seconds while
 * the app is open. A database lock keeps a single tab in charge.
 */
export function useTicketStream(enabled: boolean) {
  const tick = useServerFn(streamTick);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const holder = holderId();

    const schedule = (ms: number) => {
      timer.current = setTimeout(run, ms);
    };

    const run = async () => {
      if (cancelled) return;
      try {
        await tick({ data: { holder } });
      } catch {
        // Transient failures just mean we retry on the next tick.
      }
      if (!cancelled) schedule(8000 + Math.random() * 7000);
    };

    schedule(3000);
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [enabled, tick]);
}
