import type { CeremonyGuest } from "./ceremonial";
export const rsvpLabels = { PENDENTE: "Pendente", CONFIRMADO: "Confirmado", RECUSADO: "Não comparecerá" };
export const invitationLabels = { NAO_INFORMADO: "Não informado", NAO_ENVIADO: "Não enviado", ENVIADO: "Enviado", ENTREGUE: "Entregue" };
export const confirmed = (guest: CeremonyGuest) => guest.rsvpStatus === "CONFIRMADO" ? 1 + guest.confirmedCompanions : 0;
export const arrived = (guest: CeremonyGuest) => guest.members.filter(p => p.checkedInAt).length;
export const dateTime = (value?: string | null) => value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value)) : "—";
export function whatsapp(phone?: string | null) { let digits = phone?.replace(/\D/g, "") ?? ""; if (digits.length === 10 || digits.length === 11) digits = `55${digits}`; return /^\d{10,15}$/.test(digits) ? `https://wa.me/${digits}` : null; }
export const searchText = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
export function filteredGuests(guests: CeremonyGuest[], query: string, status: string, sort = "name") {
  const needle = searchText(query.trim());
  return guests.filter(g => (status === "TODOS" || g.rsvpStatus === status) && (!needle || searchText([g.name, g.familyName, g.invitationResponsible, g.inviteCode, g.phone, ...g.members.map(p => p.name)].join(" ")).includes(needle)))
    .sort((a, b) => (sort === "family" ? (a.familyName || a.name).localeCompare(b.familyName || b.name, "pt-BR") : 0) || a.name.localeCompare(b.name, "pt-BR"));
}
