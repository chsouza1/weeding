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
  `💍✨ Olá, ${guest.name}!`,
  "",
  `❤️ É com muita alegria que ${coupleNames(settings)} convidam vocês para celebrar um dos momentos mais especiais de suas vidas: o nosso casamento!`,
  "",
  `📅 Data: ${formatDate(settings.eventDate)}`,
  "",
  "Preparamos tudo com muito carinho e será uma felicidade enorme ter vocês ao nosso lado nesse dia tão especial! 🥂🤍",
  "",
  `🎟️ Código do convite: ${guest.inviteCode}`,
  "",
  "📲 Acesse nosso site para confirmar sua presença e conferir todos os detalhes do grande dia:",
  "",
  `🔗 ${siteOrigin.replace(/\/$/, "")}/rsvp`,
  "",
  "Com carinho, ❤️",
  coupleNames(settings),
].join("\n");

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
