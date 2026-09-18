import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Specialist = {
  id: string;
  name: string;
  avatar_color: string;
  is_online: boolean;
  current_shift_region: string;
};

const STORAGE_KEY = "lmr_specialist_id";

type IdentityValue = {
  specialists: Specialist[];
  me: Specialist | null;
  setMe: (id: string) => void;
  ready: boolean;
};

const IdentityContext = createContext<IdentityValue>({
  specialists: [],
  me: null,
  setMe: () => {},
  ready: false,
});

export function useSpecialists() {
  return useQuery({
    queryKey: ["specialists"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("specialists")
        .select("id, name, avatar_color, is_online, current_shift_region")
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

  useEffect(() => {
    setId(window.localStorage.getItem(STORAGE_KEY));
    setReady(true);
  }, []);

  const value = useMemo<IdentityValue>(() => {
    const list = specialists ?? [];
    return {
      specialists: list,
      me: list.find((s) => s.id === id) ?? null,
      ready: ready && list.length > 0,
      setMe: (next: string) => {
        window.localStorage.setItem(STORAGE_KEY, next);
        setId(next);
        void supabase.from("specialists").update({ is_online: true }).eq("id", next);
      },
    };
  }, [specialists, id, ready]);

  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity() {
  return useContext(IdentityContext);
}
