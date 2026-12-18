"use client";

import { useState } from "react";
import Link from "next/link";
import { useCeremonial } from "@/components/cerimonial/CeremonialShell";
import { ErrorNotice, Heading } from "@/components/cerimonial/Controls";
import { useEventSettings } from "@/components/site/EventProvider";
import { coupleNames } from "@/lib/event-settings";
import {
  careNotes,
  confirmed,
  confirmedWithoutTable,
  dateTime,
  eventRange,
  nextScheduleItem,
  pendingGuests,
  rsvpReminder,
  tableIssues,
  whatsapp,
  type CeremonyGuest,
} from "@/lib/ceremonial";

const PREVIEW = 6;
const schedulePhase = {
  agora: "Em andamento",
  proximo: "Próximo horário",
  passado: "Horário já passou e ainda não foi concluído",
};

export default function Dashboard() {
  const { data } = useCeremonial();
  const { settings } = useEventSettings();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  if (!data) return null;

  const stats = data.stats;
  const pending = pendingGuests(data.guests);
  const unseated = confirmedWithoutTable(data.guests);
  const issues = tableIssues(data.settings.seatPolicy, data.tables);
  const cares = careNotes(data.guests);
  const schedule = nextScheduleItem(data.items);
  const arrivals = stats.checkedIn ?? 0;
  const confirmedPeople = stats.confirmedPeople ?? 0;

  async function copyReminder(guest: CeremonyGuest) {
    try {
      await navigator.clipboard.writeText(rsvpReminder(guest, coupleNames(settings), window.location.origin));
      setError("");
      setNotice(`Lembrete de ${guest.name} copiado.`);
    } catch {
      setNotice("");
      setError("Não foi possível copiar. Verifique a permissão da área de transferência.");
    }
  }

  return (
    <>
      <Heading title="Visão geral" description="O que ainda precisa de uma decisão antes e durante a festa.">
        <Link href="/cerimonial/presenca" className="button">Abrir check-in</Link>
      </Heading>
      <ErrorNotice error={error} />
      {notice && <p role="status" className="admin-alert admin-alert--success">{notice}</p>}

      <section className="cer-metrics cer-metrics--summary" aria-label="Indicadores do evento">
        <article>
          <span>Convites</span>
          <strong>{stats.invitations ?? 0}</strong>
        </article>
        <article>
          <span>Pessoas confirmadas</span>
          <strong>{confirmedPeople}</strong>
        </article>
        <article>
          <span>Chegadas</span>
          <strong>{arrivals}</strong>
          <span>de {confirmedPeople} pessoas confirmadas</span>
        </article>
      </section>

      <section className="admin-panel cer-panel" aria-labelledby="fila-respostas">
        <header className="cer-queue-head">
          <div>
            <h2 id="fila-respostas">Convites sem resposta</h2>
            <p>Envie um lembrete para quem ainda não confirmou.</p>
          </div>
          <strong className="cer-queue-count">{pending.length}</strong>
        </header>
        {pending.length === 0 ? <p className="cer-queue-empty">Todos os convites já têm resposta.</p> : (
          <ul className="cer-queue-list">
            {pending.slice(0, PREVIEW).map(guest => {
              const link = whatsapp(guest.phone);
              return (
                <li key={guest.id}>
                  <div>
                    <strong>{guest.name}</strong>
                    <small>{guest.familyName || "Sem grupo familiar"} · {guest.phone || "Sem telefone"}</small>
                  </div>
                  <div className="cer-actions">
                    {link && <a className="button button--secondary" href={`${link}?text=${encodeURIComponent(rsvpReminder(guest, coupleNames(settings), window.location.origin))}`} target="_blank" rel="noopener noreferrer">WhatsApp de {guest.name}</a>}
                    <button type="button" className="button button--secondary" onClick={() => void copyReminder(guest)}>Copiar lembrete de {guest.name}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {pending.length > PREVIEW && <Link href="/cerimonial/convidados?status=PENDENTE">Ver os {pending.length} convites sem resposta</Link>}
        {pending.length > 0 && pending.length <= PREVIEW && <Link href="/cerimonial/convidados?status=PENDENTE">Abrir a lista de convidados</Link>}
      </section>

      <section className="admin-panel cer-panel" aria-labelledby="fila-mesas-familias">
        <header className="cer-queue-head">
          <div>
            <h2 id="fila-mesas-familias">Confirmados sem mesa</h2>
            <p>Famílias que já confirmaram e ainda não têm lugar no salão.</p>
          </div>
          <strong className="cer-queue-count">{unseated.length}</strong>
        </header>
        {unseated.length === 0 ? <p className="cer-queue-empty">Toda família confirmada já está em uma mesa.</p> : (
          <ul className="cer-queue-list">
            {unseated.slice(0, PREVIEW).map(guest => (
              <li key={guest.id}>
                <div>
                  <strong>{guest.name}</strong>
                  <small>{guest.familyName || "Sem grupo familiar"} · {confirmed(guest)} {confirmed(guest) === 1 ? "pessoa confirmada" : "pessoas confirmadas"}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Link href="/cerimonial/mesas">Organizar mesas</Link>
      </section>

      <section className="admin-panel cer-panel" aria-labelledby="fila-capacidade">
        <header className="cer-queue-head">
          <div>
            <h2 id="fila-capacidade">Mesas para revisar</h2>
            <p>Regra de lugares, capacidade faltando ou ocupação acima do limite.</p>
          </div>
          <strong className="cer-queue-count">{issues.length}</strong>
        </header>
        {issues.length === 0 ? <p className="cer-queue-empty">A regra está definida e nenhuma mesa está sem capacidade ou acima dela.</p> : (
          <ul className="cer-queue-list">
            {issues.slice(0, PREVIEW).map(issue => (
              <li key={issue.id}>
                <div>
                  <strong>{issue.title}</strong>
                  <small>{issue.detail}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Link href="/cerimonial/mesas">Abrir a planta do salão</Link>
      </section>

      <section className="admin-panel cer-panel" aria-labelledby="fila-cuidados">
        <header className="cer-queue-head">
          <div>
            <h2 id="fila-cuidados">Cuidados especiais</h2>
            <p>Alergias, restrições alimentares e acessibilidade de quem pode comparecer.</p>
          </div>
          <strong className="cer-queue-count">{cares.length}</strong>
        </header>
        {cares.length === 0 ? <p className="cer-queue-empty">Nenhum cuidado especial registrado.</p> : (
          <ul className="cer-queue-list">
            {cares.slice(0, PREVIEW).map(care => (
              <li key={care.id}>
                <div>
                  <strong>{care.name}</strong>
                  <small>{care.family}</small>
                  <small>{care.detail}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
        {cares.length > PREVIEW && <Link href="/cerimonial/convidados">Ver os {cares.length} cuidados na lista de convidados</Link>}
      </section>

      <section className="admin-panel cer-panel" aria-labelledby="fila-cronograma">
        <header className="cer-queue-head">
          <div>
            <h2 id="fila-cronograma">Próximo horário</h2>
            <p>A próxima atividade em aberto do cronograma.</p>
          </div>
        </header>
        {schedule && (
          <ul className="cer-queue-list">
            <li>
              <div>
                <strong>{schedule.item.title}</strong>
                <small>{schedulePhase[schedule.phase]}</small>
                <small>{eventRange(schedule.item.startsAt, schedule.item.endsAt)}</small>
                {schedule.item.responsible && <small>Responsável: {schedule.item.responsible}</small>}
              </div>
              <span className="cer-status">{schedule.item.status === "EM_ANDAMENTO" ? "Em andamento" : "Pendente"}</span>
            </li>
          </ul>
        )}
        <Link href="/cerimonial/organizacao?aba=CRONOGRAMA">Abrir o cronograma</Link>
      </section>

      <section className="admin-panel cer-panel">
        <h2>Últimas alterações</h2>
        {data.audit.length ? (
          <ul className="cer-history">
            {data.audit.slice(0, 5).map(entry => (
              <li key={entry.id}>
                <strong>{entry.action}</strong>
                <span>{entry.entityLabel} · {entry.actor}</span>
                <small>{dateTime(entry.createdAt)}</small>
              </li>
            ))}
          </ul>
        ) : <p>Nenhuma alteração registrada ainda.</p>}
        <Link href="/cerimonial/historico">Ver histórico completo</Link>
      </section>
    </>
  );
}
