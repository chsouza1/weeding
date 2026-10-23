import type { SiteSettings } from "./types";
import { coupleNames } from "./event-settings";
import { formatDate } from "./format";

type InviteTarget = {
  name: string;
  inviteCode: string;
  phone: string | null;
};

export function whatsappInviteUrl(guest: InviteTarget, siteOrigin: string, settings: SiteSettings) {
  const digits = (guest.phone ?? "").replace(/\D/g, "");
  if (!digits) return null;

  const text = [
    `Olá, ${guest.name}!`,
    "",
    ` ${coupleNames(settings)} convidam vocês para o casamento, no dia ${formatDate(settings.eventDate)}.`.trim(),
    "",
    `O código do convite é ${guest.inviteCode}. No site, confirmem a presença e vejam os detalhes do dia:`,
    `${siteOrigin.replace(/\/$/, "")}/rsvp`,
    "",
    "Com carinho,",
    coupleNames(settings),
  ].join("\n");

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
