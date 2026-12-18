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

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");
const note = (value?: string | null) => value?.trim() ?? "";

export function rsvpReminder(guest: Pick<CeremonyGuest, "name" | "inviteCode">, couple: string, origin: string) {
  return `Olá, ${guest.name}! Estamos organizando o casamento de ${couple}. Você pode confirmar sua presença em ${origin}/rsvp com o código ${guest.inviteCode}? Agradecemos seu retorno!`;
}

export const pendingGuests = (guests: CeremonyGuest[]) => guests.filter(g => g.rsvpStatus === "PENDENTE").sort(byName);

export const confirmedWithoutTable = (guests: CeremonyGuest[]) => guests.filter(g => g.rsvpStatus === "CONFIRMADO" && !g.tableNumber?.trim()).sort(byName);

export type CareNote = { id: string; name: string; family: string; detail: string };

export function careNotes(guests: CeremonyGuest[]): CareNote[] {
  const rows: CareNote[] = [];
  for (const guest of guests) {
    if (guest.rsvpStatus === "RECUSADO") continue;
    const family = [note(guest.dietaryRestrictions), note(guest.accessibilityNeeds)].filter(Boolean).join(" · ");
    if (family) rows.push({ id: `${guest.id}-convite`, name: guest.name, family: guest.familyName || "Sem grupo familiar", detail: family });
    for (const person of guest.members) {
      const detail = [note(person.dietaryRestrictions), note(person.accessibilityNeeds)].filter(Boolean).join(" · ");
      if (detail) rows.push({ id: person.id, name: person.name, family: guest.familyName || guest.name, detail });
    }
  }
  return rows.sort(byName);
}

export type TableIssue = { id: string; title: string; detail: string };

export function tableIssues(seatPolicy: string | null, tables: { id: string; name: string; capacity: number | null; occupied: number | null }[]): TableIssue[] {
  const issues: TableIssue[] = [];
  if (!seatPolicy) issues.push({ id: "regra", title: "Regra de lugares", detail: "Escolha se a mesa reserva todos os lugares permitidos ou somente as pessoas confirmadas." });
  for (const table of [...tables].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))) {
    if (table.capacity == null) issues.push({ id: table.id, title: `Mesa ${table.name}`, detail: "Capacidade ainda não definida." });
    else if (table.occupied != null && table.occupied > table.capacity) issues.push({ id: table.id, title: `Mesa ${table.name}`, detail: `${table.occupied} lugares ocupados para a capacidade de ${table.capacity}.` });
  }
  return issues;
}

export function eventClock(value?: string | null) {
  if (!value || value.length < 16) return "Horário não informado";
  return `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)} às ${value.slice(11, 16)}`;
}

export function eventRange(start?: string | null, end?: string | null) {
  if (!start) return "Horário não informado";
  if (!end) return eventClock(start);
  if (start.slice(0, 10) === end.slice(0, 10) && end.length >= 16) return `${eventClock(start)} até ${end.slice(11, 16)}`;
  return `${eventClock(start)} até ${eventClock(end)}`;
}

export function nextScheduleItem<T extends { id: string; kind: string; startsAt: string | null; endsAt: string | null; status: string }>(items: T[], now = new Date()) {
  const rows = items
    .filter(item => item.kind === "CRONOGRAMA" && item.startsAt && item.status !== "CONCLUIDO")
    .sort((a, b) => a.startsAt!.localeCompare(b.startsAt!));
  const stamp = (value: string) => new Date(value).getTime();
  const nowMs = now.getTime();
  const current = rows.find(item => stamp(item.startsAt!) <= nowMs && stamp(item.endsAt || item.startsAt!) >= nowMs);
  if (current) return { item: current, phase: "agora" as const };
  const upcoming = rows.find(item => stamp(item.startsAt!) > nowMs);
  if (upcoming) return { item: upcoming, phase: "proximo" as const };
  const past = [...rows].reverse().find(item => stamp(item.startsAt!) <= nowMs);
  return past ? { item: past, phase: "passado" as const } : null;
}
