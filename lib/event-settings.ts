import type { SiteSettings } from "./types";

export function coupleNames(settings: Pick<SiteSettings, "brideName" | "groomName"> | null): string {
  return settings ? `${settings.brideName} e ${settings.groomName}` : "Nosso casamento";
}

export function eventTitle(settings: SiteSettings | null): string {
  if (!settings) return "Nosso casamento";
  const [year, month, day] = settings.eventDate.split("-");
  return `${coupleNames(settings)} — ${day}.${month}.${year.slice(-2)}`;
}

export function allowedReceptionMapUrl(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port
      && ((url.hostname === "www.google.com" && url.pathname.startsWith("/maps/"))
        || (url.hostname === "maps.app.goo.gl" && url.pathname.length > 1));
  } catch { return false; }
}

export function mapUrl(location: string, exactUrl?: string | null): string {
  if (exactUrl && allowedReceptionMapUrl(exactUrl)) return exactUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}

// Place coordinates in Google Maps links describe the destination, unlike the @ camera position.
export function receptionMapQuery(settings: Pick<SiteSettings, "receptionLocation" | "receptionMapUrl">): string {
  const coordinates = settings.receptionMapUrl?.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (coordinates && Math.abs(Number(coordinates[1])) <= 90 && Math.abs(Number(coordinates[2])) <= 180) {
    return `${coordinates[1]},${coordinates[2]}`;
  }
  return settings.receptionLocation;
}
