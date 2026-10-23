import type { Guest } from "./types";

export function confirmedPeople(guest: Pick<Guest, "rsvpStatus" | "confirmedCompanions">): number {
  return guest.rsvpStatus === "CONFIRMADO" ? 1 + guest.confirmedCompanions : 0;
}
