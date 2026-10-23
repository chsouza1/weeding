"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";
import type { SiteSettings } from "@/lib/types";

const EventContext = createContext<{ settings: SiteSettings | null; updateSettings: (settings: SiteSettings) => void }>({
  settings: null, updateSettings: () => undefined,
});

export function EventProvider({ initialSettings, children }: { initialSettings: SiteSettings | null; children: ReactNode }) {
  const [settings, updateSettings] = useState(initialSettings);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try { const result = await apiFetch<SiteSettings>("public/site"); if (!cancelled) updateSettings(result); }
      catch { if (!cancelled) timer = setTimeout(load, 4000); }
    };
    void load();
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);
  return <EventContext.Provider value={{ settings, updateSettings }}>{children}</EventContext.Provider>;
}

export const useEventSettings = () => useContext(EventContext);
