import { apiFetch, ApiError } from "./api";
export type CeremonyPerson = { id: string; name: string; category: "ADULTO" | "CRIANCA"; age: number | null; dietaryRestrictions: string; accessibilityNeeds: string; checkedInAt: string | null };
export type CeremonyGuest = { id: string; version: number; name: string; inviteCode: string; phone: string | null; email: string | null; allowedCompanions: number; confirmedCompanions: number; rsvpStatus: "PENDENTE" | "CONFIRMADO" | "RECUSADO"; rsvpSource: string; respondedBy: string | null; respondedAt: string | null; tableNumber: string | null; invitationType: "NAO_DEFINIDO" | "FISICO" | "VIRTUAL"; familyName: string; invitationResponsible: string; invitationStatus: "NAO_INFORMADO" | "NAO_ENVIADO" | "ENVIADO" | "ENTREGUE"; notes: string; dietaryRestrictions: string; accessibilityNeeds: string; members: CeremonyPerson[] };
export type CeremonyTable = { id: string; name: string; capacity: number | null; occupied: number | null; available: number | null; confirmedPeople: number; checkedIn: number; x: number; y: number; shape: "ROUND" | "RECTANGLE"; version: number; guestIds: string[] };
export type CeremonyItem = { id: string; kind: "FORNECEDOR" | "CRONOGRAMA" | "TAREFA" | "OCORRENCIA"; title: string; description: string; contactName: string; phone: string; responsible: string; startsAt: string | null; endsAt: string | null; status: "PENDENTE" | "EM_ANDAMENTO" | "CONCLUIDO"; priority: "BAIXA" | "MEDIA" | "ALTA"; version: number };
export type CeremonyAudit = { id: string; actor: string; action: string; entityId: string | null; entityLabel: string; createdAt: string };
export type CeremonySnapshot = { settings: { seatPolicy: "RESERVE_ALLOWED" | "CONFIRMED_ONLY" | null; version: number; revision: number }; stats: Record<string, number | null>; guests: CeremonyGuest[]; tables: CeremonyTable[]; items: CeremonyItem[]; audit: CeremonyAudit[]; updatedAt: string };
export { rsvpLabels, invitationLabels, confirmed, arrived, dateTime, whatsapp, searchText, filteredGuests } from "./ceremonial-utils";
export async function ceremonialApi<T>(path: string, init?: RequestInit) {
  try { return await apiFetch<T>(`cerimonial/${path}`, { ...init, cache: "no-store" }); }
  catch (e) { if (e instanceof ApiError && e.status === 401 && typeof window !== "undefined") window.location.assign("/cerimonial/login"); throw e; }
}
