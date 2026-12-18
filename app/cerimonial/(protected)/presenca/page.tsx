"use client";

import { useState } from "react";
import { useCeremonial } from "@/components/cerimonial/CeremonialShell";
import { ErrorNotice, Heading, Pager } from "@/components/cerimonial/Controls";
import { GuestEditor } from "@/components/cerimonial/GuestEditor";
import { RsvpEditor } from "@/components/cerimonial/RsvpEditor";
import { ceremonialApi, arrived, confirmed, dateTime, filteredGuests, rsvpLabels, type CeremonyGuest, type CeremonyPerson } from "@/lib/ceremonial";

const emptyCopy = {
  AGUARDANDO: "Nenhum confirmado aguardando chegada.",
  PRESENTES: "Nenhuma chegada registrada ainda.",
  TODOS: "Nenhum convidado encontrado nesta seleção.",
};

export default function Attendance() {
  const { data, reload } = useCeremonial();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("AGUARDANDO");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<CeremonyGuest | undefined>();
  const [rsvp, setRsvp] = useState<CeremonyGuest | null>(null);
  if (!data) return null;

  const visible = filteredGuests(data.guests, query, "TODOS").filter(guest =>
    filter === "TODOS" || (filter === "PRESENTES" ? arrived(guest) > 0 : guest.rsvpStatus === "CONFIRMADO" && arrived(guest) < confirmed(guest)),
  );
  const current = Math.min(page, Math.max(0, Math.ceil(visible.length / 20) - 1));

  async function mark(guest: CeremonyGuest, ids: string[], present: boolean) {
    if (!ids.length) return;
    if (!present && !window.confirm("Desfazer este registro de chegada?")) return;
    setBusy(true);
    setError("");
    try {
      await ceremonialApi(`guests/${guest.id}/check-in`, { method: "PUT", body: JSON.stringify({ version: guest.version, memberIds: ids, present }) });
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível registrar a presença.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Heading title="Presença no evento" description="A lista começa por quem ainda não chegou. A busca já está pronta." />
      <ErrorNotice error={error} />
      <section className="cer-metrics">
        <article><span>Pessoas confirmadas</span><strong>{data.stats.confirmedPeople}</strong></article>
        <article><span>Pessoas presentes</span><strong>{data.stats.checkedIn}</strong></article>
        <article><span>Confirmados a chegar</span><strong>{Math.max(0, (data.stats.confirmedPeople || 0) - (data.stats.checkedIn || 0))}</strong></article>
      </section>
      <section className="admin-panel cer-panel">
        <div className="cer-filters">
          <label>Buscar na lista de presença
            <input autoFocus value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} />
          </label>
          <label>Filtrar chegadas
            <select aria-label="Filtrar chegadas" value={filter} onChange={event => { setFilter(event.target.value); setPage(0); }}>
              <option value="AGUARDANDO">Confirmados que ainda não chegaram</option>
              <option value="PRESENTES">Com presença registrada</option>
              <option value="TODOS">Todos</option>
            </select>
          </label>
        </div>
        <div className="cer-attendance">
          {visible.slice(current * 20, current * 20 + 20).map(guest => {
            const people = filter === "AGUARDANDO" ? guest.members.filter(person => !person.checkedInAt) : guest.members;
            const pending = guest.members.filter(person => !person.checkedInAt).map(person => person.id);
            return (
              <article className="cer-attendance-card" key={guest.id}>
                <header>
                  <div>
                    <h2>{guest.name}</h2>
                    <p>{guest.familyName} · {rsvpLabels[guest.rsvpStatus]}</p>
                  </div>
                  <strong className="cer-table-label">{guest.tableNumber ? `Mesa ${guest.tableNumber}` : "Sem mesa"}</strong>
                </header>
                <p>{arrived(guest)} de {confirmed(guest)} pessoas confirmadas já chegaram.</p>
                {people.map(person => <PersonRow key={person.id} person={person} guest={guest} busy={busy} mark={mark} />)}
                {guest.notes && <p>Observações: {guest.notes}</p>}
                {guest.dietaryRestrictions && <p>Alimentação / alergias: {guest.dietaryRestrictions}</p>}
                {guest.accessibilityNeeds && <p>Acessibilidade: {guest.accessibilityNeeds}</p>}
                <div className="cer-actions">
                  {guest.rsvpStatus === "CONFIRMADO" && guest.members.length === confirmed(guest) && pending.length > 0 && (
                    <button className="button cer-arrive" disabled={busy} onClick={() => void mark(guest, pending, true)}>Registrar chegada da família</button>
                  )}
                  <button className="button button--secondary" onClick={() => setEditing(guest)}>Editar integrantes</button>
                  {guest.rsvpStatus !== "CONFIRMADO" && <button className="button button--secondary" onClick={() => setRsvp(guest)}>Atualizar confirmação</button>}
                </div>
                {guest.members.length < confirmed(guest) && <p className="cer-note">Existem acompanhantes confirmados sem nome cadastrado. Complete os integrantes antes de registrar suas chegadas.</p>}
              </article>
            );
          })}
        </div>
        {!visible.length && <p>{query ? "Nenhum convidado encontrado nesta seleção." : emptyCopy[filter as keyof typeof emptyCopy]}</p>}
        <Pager page={current} total={visible.length} size={20} change={setPage} />
      </section>
      {editing && <GuestEditor guest={editing} close={() => setEditing(undefined)} />}
      {rsvp && <RsvpEditor guest={rsvp} close={() => setRsvp(null)} />}
    </>
  );
}

function PersonRow({ person, guest, busy, mark }: {
  person: CeremonyPerson;
  guest: CeremonyGuest;
  busy: boolean;
  mark: (guest: CeremonyGuest, ids: string[], present: boolean) => Promise<void>;
}) {
  const present = Boolean(person.checkedInAt);
  return (
    <div className="cer-person-check">
      <div>
        <strong>{person.name}</strong>
        <small>
          {person.category === "CRIANCA" ? `Criança · ${person.age == null ? "idade não informada" : `${person.age} anos`}` : "Adulto"}
          {present && ` · Chegada ${dateTime(person.checkedInAt)}`}
        </small>
        {(person.dietaryRestrictions || person.accessibilityNeeds) && <small>{[person.dietaryRestrictions, person.accessibilityNeeds].filter(Boolean).join(" · ")}</small>}
      </div>
      <button
        className={`button cer-arrive ${present ? "button--secondary" : ""}`}
        aria-label={present ? `Desfazer chegada de ${person.name}` : `Registrar chegada de ${person.name}`}
        disabled={busy || (!present && guest.rsvpStatus !== "CONFIRMADO")}
        onClick={() => void mark(guest, [person.id], !present)}
      >
        {present ? "Desfazer" : "Chegou"}
      </button>
    </div>
  );
}
