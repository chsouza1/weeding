"use client";
import { useState } from "react";
import { useCeremonial } from "@/components/cerimonial/CeremonialShell";
import { ErrorNotice, Heading, Pager } from "@/components/cerimonial/Controls";
import { GuestEditor } from "@/components/cerimonial/GuestEditor";
import { RsvpEditor } from "@/components/cerimonial/RsvpEditor";
import { ceremonialApi, arrived, confirmed, dateTime, filteredGuests, rsvpLabels, type CeremonyGuest } from "@/lib/ceremonial";
export default function Attendance() {
  const { data, reload } = useCeremonial();
  const [query, setQuery] = useState(""), [filter, setFilter] = useState("TODOS"), [page, setPage] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [editing, setEditing] = useState<CeremonyGuest | undefined>(), [rsvp, setRsvp] = useState<CeremonyGuest | null>(null);
  if (!data) return null;
  const visible = filteredGuests(data.guests, query, "TODOS").filter(g => filter === "TODOS" || (filter === "PRESENTES" ? arrived(g) > 0 : g.rsvpStatus === "CONFIRMADO" && arrived(g) < confirmed(g)));
  const current = Math.min(page, Math.max(0, Math.ceil(visible.length / 20) - 1));
  async function mark(g: CeremonyGuest, ids: string[], present: boolean) {
    if (!present && !window.confirm("Desfazer este registro de chegada?")) return;
    setBusy(true); setError("");
    try { await ceremonialApi(`guests/${g.id}/check-in`, { method: "PUT", body: JSON.stringify({ version: g.version, memberIds: ids, present }) }); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível registrar a presença."); } finally { setBusy(false); }
  }
  return <><Heading title="Presença no evento" description="Pesquise pelo responsável, pela família ou por um acompanhante." /><ErrorNotice error={error} /><section className="cer-metrics"><article><span>Pessoas confirmadas</span><strong>{data.stats.confirmedPeople}</strong></article><article><span>Pessoas presentes</span><strong>{data.stats.checkedIn}</strong></article><article><span>Confirmados a chegar</span><strong>{Math.max(0, (data.stats.confirmedPeople || 0) - (data.stats.checkedIn || 0))}</strong></article></section>
    <section className="admin-panel cer-panel"><div className="cer-filters"><label>Buscar na lista de presença<input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label><label>Filtrar chegadas<select value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}><option value="TODOS">Todos</option><option value="AGUARDANDO">Confirmados que ainda não chegaram</option><option value="PRESENTES">Com presença registrada</option></select></label></div>
      <div className="cer-attendance">{visible.slice(current * 20, current * 20 + 20).map(g => <article className="cer-attendance-card" key={g.id}><header><div><h2>{g.name}</h2><p>{g.familyName} · {rsvpLabels[g.rsvpStatus]}</p></div><strong className="cer-table-label">{g.tableNumber ? `Mesa ${g.tableNumber}` : "Sem mesa"}</strong></header><p>{arrived(g)} de {confirmed(g)} pessoas confirmadas já chegaram.</p>{g.members.map(p => <div className="cer-person-check" key={p.id}><div><strong>{p.name}</strong><small>{p.category === "CRIANCA" ? `Criança · ${p.age == null ? "idade não informada" : `${p.age} anos`}` : "Adulto"}{p.checkedInAt && ` · Chegada ${dateTime(p.checkedInAt)}`}</small>{(p.dietaryRestrictions || p.accessibilityNeeds) && <small>{[p.dietaryRestrictions, p.accessibilityNeeds].filter(Boolean).join(" · ")}</small>}</div><button className={`button ${p.checkedInAt ? "button--secondary" : ""}`} disabled={busy || (!p.checkedInAt && g.rsvpStatus !== "CONFIRMADO")} onClick={() => void mark(g, [p.id], !p.checkedInAt)}>{p.checkedInAt ? `Desfazer chegada de ${p.name}` : `Registrar chegada de ${p.name}`}</button></div>)}{g.notes && <p>Observações: {g.notes}</p>}{g.dietaryRestrictions && <p>Alimentação / alergias: {g.dietaryRestrictions}</p>}{g.accessibilityNeeds && <p>Acessibilidade: {g.accessibilityNeeds}</p>}
      <div className="cer-actions">{g.rsvpStatus === "CONFIRMADO" && g.members.length === confirmed(g) && arrived(g) < confirmed(g) && <button className="button" disabled={busy} onClick={() => void mark(g, g.members.map(p => p.id), true)}>Registrar chegada da família</button>}<button className="button button--secondary" onClick={() => setEditing(g)}>Editar integrantes</button>{g.rsvpStatus !== "CONFIRMADO" && <button className="button button--secondary" onClick={() => setRsvp(g)}>Atualizar confirmação</button>}</div>{g.members.length < confirmed(g) && <p className="cer-note">Existem acompanhantes confirmados sem nome cadastrado. Complete os integrantes antes de registrar suas chegadas.</p>}</article>)}</div>{!visible.length && <p>Nenhum convidado encontrado nesta seleção.</p>}<Pager page={current} total={visible.length} size={20} change={setPage} /></section>{editing && <GuestEditor guest={editing} close={() => setEditing(undefined)} />}{rsvp && <RsvpEditor guest={rsvp} close={() => setRsvp(null)} />}
  </>;
}
