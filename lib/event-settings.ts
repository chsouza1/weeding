import type { SiteSettings } from "./types";

export function coupleNames(settings: Pick<SiteSettings, "brideName" | "groomName"> | null): string {
  return settings ? `${settings.brideName} e ${settings.groomName}` : "Nosso casamento";
}

export function eventTitle(settings: SiteSettings | null): string {
  if (!settings) return "Nosso casamento";
  const [year, month, day] = settings.eventDate.split("-");
  return `${coupleNames(settings)} — ${day}.${month}.${year.slice(-2)}`;
}

export function mapUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}
