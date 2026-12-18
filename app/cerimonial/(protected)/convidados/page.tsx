"use client";
import { useEffect, useState } from "react";
import { useCeremonial } from "@/components/cerimonial/CeremonialShell";
import { GuestEditor } from "@/components/cerimonial/GuestEditor";
import { RsvpEditor } from "@/components/cerimonial/RsvpEditor";
import { ErrorNotice, Heading, Pager } from "@/components/cerimonial/Controls";
import { ceremonialApi, confirmed, dateTime, filteredGuests, invitationLabels, rsvpLabels, rsvpReminder, whatsapp, type CeremonyGuest } from "@/lib/ceremonial";
import { useEventSettings } from "@/components/site/EventProvider";
import { coupleNames } from "@/lib/event-settings";
export default function Guests() {
  const { data, reload } = useCeremonial(), { settings } = useEventSettings();
  const [query, setQuery] = useState(""), [status, setStatus] = useState("TODOS"), [sort, setSort] = useState("name"), [page, setPage] = useState(0), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<CeremonyGuest | null | undefined>(), [rsvp, setRsvp] = useState<CeremonyGuest | null>(null);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("status");
    if (requested && requested in rsvpLabels) setStatus(requested);
  }, []);
  if (!data) return null;
  const visible = filteredGuests(data.guests, query, status, sort), current = Math.min(page, Math.max(0, Math.ceil(visible.length / 25) - 1));
  async function remove(guest: CeremonyGuest) { if (!window.confirm(`Excluir o convite de ${guest.name} e seus integrantes?`)) return; try { await ceremonialApi(`guests/${guest.id}?version=${guest.version}`, { method: "DELETE" }); await reload(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível excluir."); } }
  function reminder(g: CeremonyGuest) { return rsvpReminder(g, coupleNames(settings), window.location.origin); }
  async function copy(g: CeremonyGuest) { try { await navigator.clipboard.writeText(reminder(g)); setNotice(`Lembrete de ${g.name} copiado.`); } catch { setError("Não foi possível copiar. Verifique a permissão da área de transferência."); } }
  return <><Heading title="Convidados e RSVP" description="Convites, famílias, respostas e cuidados especiais."><button className="button" onClick={() => setEditing(null)}>Cadastrar convidado</button></Heading><ErrorNotice error={error} />{notice && <p role="status" className="admin-alert admin-alert--success">{notice}</p>}
    <section className="admin-panel cer-panel"><div className="cer-filters"><label>Buscar nome, família ou código<input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label><label>Status do RSVP<select value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="TODOS">Todos</option>{Object.entries(rsvpLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><label>Organizar por<select value={sort} onChange={e => { setSort(e.target.value); setPage(0); }}><option value="name">Ordem alfabética</option><option value="family">Grupo familiar</option></select></label></div>
    <div className="cer-table-wrap"><table className="cer-table"><caption>{visible.length} convites na seleção</caption><thead><tr><th>Convidado / família</th><th>Confirmação</th><th>Mesa e convite</th><th>Ações</th></tr></thead><tbody>{visible.slice(current * 25, current * 25 + 25).map(g => <tr key={g.id}><td><strong>{g.name}</strong><small>{g.familyName || "Sem grupo familiar"} · {g.inviteCode}</small><small>{g.members.map(p => `${p.name}${p.category === "CRIANCA" ? ` (criança${p.age != null ? `, ${p.age} anos` : ", idade não informada"})` : ""}`).join("; ")}</small><small>{g.phone || "Sem telefone"}</small>{(g.dietaryRestrictions || g.accessibilityNeeds) && <small>Cuidados especiais registrados</small>}</td><td><span className={`cer-status cer-status--${g.rsvpStatus}`}>{rsvpLabels[g.rsvpStatus]}</span><small>{confirmed(g)} pessoas confirmadas</small><small>{dateTime(g.respondedAt)}</small><small>{g.respondedBy}</small></td><td>{g.tableNumber || "Sem mesa"}<small>{invitationLabels[g.invitationStatus]}</small><small>{g.invitationType === "FISICO" ? "Convite físico" : g.invitationType === "VIRTUAL" ? "Convite virtual" : "Tipo não definido"}</small></td><td><div className="cer-actions"><button className="button button--secondary" onClick={() => setEditing(g)}>Editar {g.name}</button><button className="button button--secondary" onClick={() => setRsvp(g)}>Atualizar RSVP</button>{whatsapp(g.phone) && <a className="button button--secondary" href={`${whatsapp(g.phone)}?text=${encodeURIComponent(reminder(g))}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}<button className="button button--secondary" onClick={() => void copy(g)}>Copiar lembrete</button><button className="button button--secondary cer-danger" onClick={() => void remove(g)}>Excluir {g.name}</button></div></td></tr>)}</tbody></table></div>{!visible.length && <p>Nenhum convidado encontrado nesta seleção.</p>}<Pager page={current} total={visible.length} size={25} change={setPage} /></section>
    {editing !== undefined && <GuestEditor guest={editing} close={() => setEditing(undefined)} />}{rsvp && <RsvpEditor guest={rsvp} close={() => setRsvp(null)} />}
  </>;
}
