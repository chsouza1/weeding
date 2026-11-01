import Papa from "papaparse";
import type { Guest, GuestMember } from "./types";

export function exportGuestsCsv(guests: Guest[]): string {
  return "\ufeff" + Papa.unparse(guests.map((guest) => ({
    "Identificação": guest.name,
    "Telefone": guest.phone ?? "",
    "E-mail": guest.email ?? "",
    "Integrantes JSON": JSON.stringify(guest.members?.length ? guest.members : [{ name: guest.name, category: "ADULTO" }]),
    "Mesa": guest.tableNumber ?? "",
    "Tipo de convite": guest.invitationType ?? "NAO_DEFINIDO",
    "RSVP": guest.rsvpStatus,
    "Acompanhantes confirmados": guest.confirmedCompanions,
  })), { quotes: true, newline: "\r\n" });
}

export function importGuestsCsv(text: string) {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.replace(/^\ufeff/, "").trim(),
  });
  if (parsed.errors.length) throw new Error(`CSV inválido: ${parsed.errors[0].message}`);
  if (!parsed.meta.fields?.includes("Identificação") && !parsed.meta.fields?.includes("Nome")) {
    throw new Error("O CSV precisa ter a coluna Identificação ou Nome.");
  }
  if (!parsed.data.length || parsed.data.length > 500) throw new Error("Importe entre 1 e 500 convites por arquivo.");
  return parsed.data.map((row, index) => {
    const name = (row["Identificação"] ?? row.Nome ?? "").trim();
    if (!name) throw new Error(`Identificação ausente na linha ${index + 2}.`);
    const members: GuestMember[] = row["Integrantes JSON"]?.trim()
      ? JSON.parse(row["Integrantes JSON"])
      : row.Pessoas?.trim()
        ? row.Pessoas.split("; ").map((person) => {
            const match = person.match(/^(.*) \((Adulto|Criança)\)$/);
            if (!match) throw new Error(`Integrante inválido na linha ${index + 2}.`);
            return { name: match[1], category: match[2] === "Criança" ? "CRIANCA" : "ADULTO" };
          })
        : [{ name, category: "ADULTO" }];
    if (!Array.isArray(members) || !members.length || members.length > 21 || members.some((member) =>
      !member || typeof member.name !== "string" || !member.name.trim() || !["ADULTO", "CRIANCA"].includes(member.category))) {
      throw new Error(`Integrantes inválidos na linha ${index + 2}.`);
    }
    const invitationType = row["Tipo de convite"]?.trim() || "NAO_DEFINIDO";
    if (!["NAO_DEFINIDO", "FISICO", "VIRTUAL"].includes(invitationType)) {
      throw new Error(`Tipo de convite inválido na linha ${index + 2}. Use FISICO, VIRTUAL ou NAO_DEFINIDO.`);
    }
    return {
      invitationType,
      name,
      phone: row.Telefone?.trim() || null,
      email: row["E-mail"]?.trim() || null,
      tableNumber: row.Mesa?.trim() || null,
      members,
      allowedCompanions: members.length - 1,
    };
  });
}
