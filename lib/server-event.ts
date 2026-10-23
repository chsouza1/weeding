import { cache } from "react";
import type { SiteSettings } from "./types";

export const getEventSettings = cache(async (): Promise<SiteSettings | null> => {
  try {
    const origin = (process.env.BACKEND_API_URL ?? "http://localhost:8080").replace(/\/$/, "");
    const response = await fetch(`${origin}/api/v1/public/site`, {
      cache: "no-store", signal: AbortSignal.timeout(3000),
    });
    return response.ok ? await response.json() as SiteSettings : null;
  } catch { return null; }
});
