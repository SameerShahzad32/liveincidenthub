import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePresence } from "@/hooks/use-presence";

export type Specialist = {
  id: string;
  name: string;
  avatar_color: string;
  current_shift_region: string;
};

const STORAGE_KEY = "lmr_specialist_id";

type IdentityValue = {
  specialists: Specialist[];
  me: Specialist | null;
  onlineIds: string[];
  setMe: (id: string) => void;
  signOut: () => void;
  ready: boolean;
};

const IdentityContext = createContext<IdentityValue>({
  specialists: [],
  me: null,
  onlineIds: [],
  setMe: () => {},
  signOut: () => {},
  ready: false,
});

export function useSpecialists() {
  return useQuery({
    queryKey: ["specialists"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("specialists")
        .select("id, name, avatar_color, current_shift_region")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Specialist[];
    },
  });
}

export function IdentityProvider({ children }: { children: ReactNode }) {
  const { data: specialists } = useSpecialists();
  const [id, setId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const selected = (specialists ?? []).find((specialist) => specialist.id === id) ?? null;
  const globallyPresent = usePresence("room:global", selected?.id ?? null, selected?.name);

  useEffect(() => {
    setId(window.localStorage.getItem(STORAGE_KEY));
    setReady(true);
  }, []);

  const value = useMemo<IdentityValue>(() => {
    const list = specialists ?? [];
    return {
      specialists: list,
      me: list.find((s) => s.id === id) ?? null,
      onlineIds: globallyPresent.map((person) => person.id),
      ready: ready && list.length > 0,
      setMe: (next: string) => {
        window.localStorage.setItem(STORAGE_KEY, next);
        setId(next);
      },
      signOut: () => {
        window.localStorage.removeItem(STORAGE_KEY);
        setId(null);
      },
    };
  }, [specialists, id, ready, globallyPresent]);

  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity() {
  return useContext(IdentityContext);
}
