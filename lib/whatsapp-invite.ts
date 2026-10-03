type InviteTarget = {
  name: string;
  inviteCode: string;
  phone: string | null;
};

export function whatsappInviteUrl(guest: InviteTarget, siteOrigin: string) {
  const digits = (guest.phone ?? "").replace(/\D/g, "");
  if (!digits) return null;

  const text = [
    `Olá, ${guest.name}!`,
    "",
    "Annelise e Carlos convidam vocês para o casamento, no dia 10 de abril de 2027.",
    "",
    `O código do convite é ${guest.inviteCode}. No site, confirmem a presença e vejam os detalhes do dia:`,
    `${siteOrigin.replace(/\/$/, "")}/rsvp`,
    "",
    "Com carinho,",
    "Anne e Carlos",
  ].join("\n");

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
