"use client";

import { exportGuestsCsv, importGuestsCsv } from "@/lib/guest-csv";
import { confirmedPeople } from "@/lib/guest-count";
import { adminApiFetch } from "@/lib/api";
import type { Guest, GuestMember } from "@/lib/types";
import { whatsappInviteUrl } from "@/lib/whatsapp-invite";
import { useEventSettings } from "@/components/site/EventProvider";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Download, FileDown, LoaderCircle, Pencil, Plus, Table2, Trash2, Upload, Users, X } from "lucide-react";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";

const invitationLabels = { NAO_DEFINIDO: "Não definido", FISICO: "Convite Físico", VIRTUAL: "Convite Virtual" };
type InvitationType = keyof typeof invitationLabels;
const labels = { PENDENTE: "Pendente", CONFIRMADO: "Confirmado", RECUSADO: "Recusado" };
const blank = (): GuestMember => ({ name: "", category: "ADULTO" });
const countries = [
  ["55", "Brasil", "🇧🇷"], ["1", "Estados Unidos e Canadá", "🇺🇸"], ["54", "Argentina", "🇦🇷"], ["591", "Bolívia", "🇧🇴"], ["56", "Chile", "🇨🇱"], ["57", "Colômbia", "🇨🇴"], ["593", "Equador", "🇪🇨"], ["595", "Paraguai", "🇵🇾"], ["51", "Peru", "🇵🇪"], ["598", "Uruguai", "🇺🇾"], ["58", "Venezuela", "🇻🇪"],
  ["351", "Portugal", "🇵🇹"], ["34", "Espanha", "🇪🇸"], ["33", "França", "🇫🇷"], ["44", "Reino Unido", "🇬🇧"], ["49", "Alemanha", "🇩🇪"], ["39", "Itália", "🇮🇹"], ["31", "Países Baixos", "🇳🇱"], ["32", "Bélgica", "🇧🇪"], ["41", "Suíça", "🇨🇭"], ["43", "Áustria", "🇦🇹"], ["353", "Irlanda", "🇮🇪"], ["46", "Suécia", "🇸🇪"], ["47", "Noruega", "🇳🇴"], ["45", "Dinamarca", "🇩🇰"], ["358", "Finlândia", "🇫🇮"], ["30", "Grécia", "🇬🇷"], ["48", "Polônia", "🇵🇱"],
  ["52", "México", "🇲🇽"], ["506", "Costa Rica", "🇨🇷"], ["507", "Panamá", "🇵🇦"], ["81", "Japão", "🇯🇵"], ["86", "China", "🇨🇳"], ["82", "Coreia do Sul", "🇰🇷"], ["91", "Índia", "🇮🇳"], ["62", "Indonésia", "🇮🇩"], ["60", "Malásia", "🇲🇾"], ["66", "Tailândia", "🇹🇭"], ["65", "Singapura", "🇸🇬"], ["971", "Emirados Árabes Unidos", "🇦🇪"], ["972", "Israel", "🇮🇱"], ["27", "África do Sul", "🇿🇦"], ["20", "Egito", "🇪🇬"], ["234", "Nigéria", "🇳🇬"], ["254", "Quênia", "🇰🇪"], ["61", "Austrália", "🇦🇺"], ["64", "Nova Zelândia", "🇳🇿"],
] as const;
function splitPhone(phone: string | null | undefined) {
  const digits = (phone ?? "").replace(/\D/g, "");
  const match = [...countries].sort((a, b) => b[0].length - a[0].length).find(([code]) => digits.startsWith(code));
  return match ? { countryCode: match[0], number: digits.slice(match[0].length) } : { countryCode: "55", number: digits.replace(/^55/, "") };
}
function formatPhone(countryCode: string, number: string) {
  if (countryCode !== "55") return number;
  const digits = number.slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export default function AdminGuestsPage() {
  const { settings } = useEventSettings();
  const [invitationType, setInvitationType] = useState<InvitationType>("NAO_DEFINIDO");
  const [typeFilter, setTypeFilter] = useState<"TODOS" | InvitationType>("TODOS");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [albumInvite, setAlbumInvite] = useState<{ url: string; name: string; id: string; active: boolean } | null>(null);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState(""); const [countryCode, setCountryCode] = useState("55"); const [phoneNumber, setPhoneNumber] = useState(""); const [email, setEmail] = useState(""); const [tableNumber, setTableNumber] = useState(""); const [members, setMembers] = useState<GuestMember[]>([blank()]);
  const [loading, setLoading] = useState(true); const [working, setWorking] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [query, setQuery] = useState(""); const [rsvpFilter, setRsvpFilter] = useState<"TODOS" | Guest["rsvpStatus"]>("TODOS"); const input = useRef<HTMLInputElement>(null); const formTitle = useRef<HTMLHeadingElement>(null);
  const load = async () => { const data = await adminApiFetch<Guest[]>("admin/convidados"); setGuests(data); return data; };
  useEffect(() => { let active = true; void load().catch((e) => { if (active) setError(e instanceof Error ? e.message : "Não foi possível carregar os convidados."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  useEffect(() => { if (open) window.setTimeout(() => formTitle.current?.focus(), 0); }, [open]);
  const people = (guest: Guest) => guest.members?.length ? guest.members : [{ name: guest.name, category: "ADULTO" as const }];
  const reset = () => { setInvitationType("NAO_DEFINIDO"); setName(""); setCountryCode("55"); setPhoneNumber(""); setEmail(""); setTableNumber(""); setMembers([blank()]); setEditing(null); };
  const close = () => { setOpen(false); reset(); };
  const create = () => { reset(); setError(""); setOpen(true); };
  const edit = (guest: Guest) => { const phone = splitPhone(guest.phone); setEditing(guest.id); setInvitationType(guest.invitationType ?? "NAO_DEFINIDO"); setName(guest.name); setCountryCode(phone.countryCode); setPhoneNumber(phone.number); setEmail(guest.email ?? ""); setTableNumber(guest.tableNumber ?? ""); setMembers(people(guest)); setError(""); setOpen(true); };
  async function save(event: FormEvent) {
    event.preventDefault(); const valid = members.filter((item) => item.name.trim()); const phone = phoneNumber ? `+${countryCode}${phoneNumber}` : null;
    if (!valid.length) return setError("Adicione pelo menos uma pessoa ao convite.");
    if (phone && !/^\+[1-9]\d{9,14}$/.test(phone)) return setError("Informe um telefone válido, com DDD e número.");
    setWorking(true); setError(""); const payload = { invitationType, version: editing ? guests.find((guest) => guest.id === editing)?.version : undefined, name: name.trim() || valid[0].name.trim(), phone, email: email || null, tableNumber: tableNumber || null, members: valid, allowedCompanions: Math.max(0, valid.length - 1) };
    try { if (editing) { const update = await adminApiFetch<Guest>(`admin/convidados/${editing}`, { method: "PUT", body: JSON.stringify(payload) }); setGuests((items) => items.map((item) => item.id === update.id ? update : item)); setNotice("Convite atualizado."); } else { const created = await adminApiFetch<Guest[]>("admin/convidados", { method: "POST", body: JSON.stringify({ guests: [payload] }) }); setGuests((items) => [...created, ...items]); setNotice(`Convite ${created[0].inviteCode} criado.`); } close(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar o convite."); } finally { setWorking(false); }
  }
  async function remove(guest: Guest) { if (!window.confirm(`Remover o convite ${guest.inviteCode}?`)) return; setWorking(true); try { await adminApiFetch<void>(`admin/convidados/${guest.id}`, { method: "DELETE" }); setGuests((items) => items.filter((item) => item.id !== guest.id)); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível remover."); } finally { setWorking(false); } }
  function openWhatsapp(guest: Guest) {
    if (!settings) { setError("Aguarde a configuração do evento antes de gerar a mensagem."); return; }
    const url = whatsappInviteUrl(guest, window.location.origin, settings);
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  }
  function exportCsv() {
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([exportGuestsCsv(visible)], { type: "text/csv;charset=utf-8" }));
    link.href = url; link.download = "convidados.csv"; link.click(); URL.revokeObjectURL(url);
  }
  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    setWorking(true); setError("");
    try {
      const imported = importGuestsCsv(await file.text());
      const created = await adminApiFetch<Guest[]>("admin/convidados", { method: "POST", body: JSON.stringify({ guests: imported }) });
      setGuests((items) => [...created, ...items]);
      setNotice(`${created.length} novos convites importados. Novos códigos foram gerados; o RSVP começa pendente.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível importar o CSV."); }
    finally { setWorking(false); }
  }
  const totalPeople = guests.reduce((total, guest) => total + people(guest).length, 0); const confirmed = guests.reduce((total, guest) => total + confirmedPeople(guest), 0); const tables = new Set(guests.map((g) => g.tableNumber).filter(Boolean)).size; const needle = query.trim().toLowerCase(); const visible = guests.filter((guest) => (typeFilter === "TODOS" || (guest.invitationType ?? "NAO_DEFINIDO") === typeFilter) && (rsvpFilter === "TODOS" || guest.rsvpStatus === rsvpFilter) && (!needle || [guest.name, guest.inviteCode, guest.email, guest.phone, people(guest).map((person) => person.name).join(" ")].join(" ").toLowerCase().includes(needle)));
  if (loading) return <div className="admin-loading"><LoaderCircle className="spin" /></div>;
  async function showAlbumInvite(guest: Guest, rotate = false) {
    try {
      const slug = process.env.NEXT_PUBLIC_ALBUM_SLUG ?? "annelise-e-carlos-2027";
      const invite = await adminApiFetch<{ url: string; active: boolean }>(`admin/album/events/${slug}/invitations/${guest.id}?rotate=${rotate}`, { method: "POST" });
      setAlbumInvite({ ...invite, name: guest.name, id: guest.id });
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível gerar o convite do álbum."); }
  }
  async function revokeAlbumInvite() {
    if (!albumInvite) return;
    try {
      const slug = process.env.NEXT_PUBLIC_ALBUM_SLUG ?? "annelise-e-carlos-2027";
      await adminApiFetch(`admin/album/events/${slug}/invitations/${albumInvite.id}`, { method: "DELETE" });
      setAlbumInvite({ ...albumInvite, active: false });
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível revogar o convite."); }
  }
  return <><div className="admin-page-heading"><div><p>Gestão da celebração</p><h1>Convidados e RSVP</h1><span>Organize convites, confirmações, mesas e a comunicação com cada família.</span></div><button className="button" onClick={create}><Plus /> Novo convite</button></div>{error && <div className="admin-alert">{error}</div>}{notice && <div className="admin-alert admin-alert--success">{notice}</div>}
    <section className="admin-stats"><article className="admin-stat"><span>Total de convites</span><strong>{guests.length}</strong><small>identificações criadas</small></article><article className="admin-stat"><span>Total de convidados</span><strong>{totalPeople}</strong><small>{confirmed} pessoas confirmadas</small></article><article className="admin-stat"><span>Confirmações</span><strong>{guests.length ? Math.round(guests.filter((g) => g.rsvpStatus !== "PENDENTE").length / guests.length * 100) : 0}%</strong><small>{guests.filter((g) => g.rsvpStatus === "PENDENTE").length} aguardando resposta</small></article><article className="admin-stat"><span>Mesas</span><strong>{tables}</strong><small>organização dos lugares</small></article></section>
    <section className="guest-dashboard"><div className="guest-tools"><h2>Importar e exportar</h2><p>O CSV preserva integrantes, contatos, mesa e tipo de convite. A exportação e o PDF seguem os filtros selecionados. A importação cria novos convites e códigos com RSVP pendente; a resposta exportada serve para consulta.</p><div className="guest-tool-actions"><button className="button button--secondary" onClick={() => input.current?.click()}><Upload /> Importar CSV</button><button className="button button--secondary" onClick={exportCsv}><Download /> Exportar CSV</button><button className="button button--secondary" onClick={() => window.print()}><FileDown /> Salvar em PDF</button><input ref={input} hidden type="file" accept=".csv" onChange={importCsv} /></div></div><div className="guest-tools"><h2>Convite no WhatsApp</h2><p>O envio é um por um, na conversa de cada convidado. A mensagem já leva o código e o link do site. Sem telefone, o WhatsApp fica indisponível.</p></div></section>
    <section className="admin-panel"><div className="admin-panel-header"><h2>{visible.length} convites</h2><div className="guest-filters"><select aria-label="Filtrar por tipo de convite" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)}><option value="TODOS">Todos os tipos</option>{Object.entries(invitationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nome ou código" aria-label="Buscar convidados" /><select value={rsvpFilter} onChange={(event) => setRsvpFilter(event.target.value as typeof rsvpFilter)} aria-label="Filtrar por resposta"><option value="TODOS">Todas as respostas</option><option value="CONFIRMADO">Confirmados</option><option value="PENDENTE">Pendentes</option><option value="RECUSADO">Não irão</option></select></div></div>{guests.length ? <div className="admin-table-wrap">{visible.length ? <table className="admin-table"><thead><tr><th>Identificação e convidados</th><th>Código</th><th>Tipo</th><th>RSVP</th><th>Mesa</th><th>Ações</th></tr></thead><tbody>{visible.map((guest) => <tr key={guest.id}><td><div className="guest-people"><strong>{guest.name}</strong><span>{people(guest).map((p) => `${p.name} · ${p.category === "ADULTO" ? "Adulto" : "Criança"}`).join(" | ")}</span><small>{guest.phone || "Sem telefone"}{guest.email && ` · ${guest.email}`}</small></div></td><td><button className="code-copy" type="button" onClick={() => void navigator.clipboard.writeText(guest.inviteCode)}>{guest.inviteCode}<Copy /></button></td><td>{invitationLabels[guest.invitationType ?? "NAO_DEFINIDO"]}</td><td><span className={`status-pill status-pill--${guest.rsvpStatus === "CONFIRMADO" ? "paid" : guest.rsvpStatus === "RECUSADO" ? "failed" : "pending"}`}>{labels[guest.rsvpStatus]}</span></td><td>{guest.tableNumber ? <span className="guest-table-chip"><Table2 /> {guest.tableNumber}</span> : <span className="guest-empty-note">Sem mesa</span>}</td><td><div className="admin-actions guest-actions"><button className="button button--secondary" type="button" onClick={() => void showAlbumInvite(guest)}>QR do álbum</button><button className="guest-whatsapp" type="button" disabled={!guest.phone} onClick={() => openWhatsapp(guest)}>{guest.phone ? "WhatsApp" : "Sem telefone"}</button><button className="icon-button" type="button" aria-label={`Editar ${guest.name}`} onClick={() => edit(guest)}><Pencil /></button><button className="icon-button icon-button--danger" type="button" aria-label={`Remover ${guest.name}`} onClick={() => void remove(guest)}><Trash2 /></button></div></td></tr>)}</tbody></table> : <p className="guest-filter-empty">Nenhum convite corresponde a esta busca.</p>}</div> : <div className="empty-state"><Users /><h3>Cadastre o primeiro convite.</h3><p>A identificação e o código de acesso serão criados para a sua lista.</p></div>}</section>
    {albumInvite && <div className="guest-dialog-backdrop" role="presentation"><section id="album-qr-print" className="admin-form-panel guest-dialog" role="dialog" aria-modal="true" aria-label="Convite individual do álbum">
      <h2>Álbum · {albumInvite.name}</h2><button className="button button--secondary" type="button" onClick={() => window.print()}>Imprimir QR individual</button>
      {albumInvite.active ? <><QRCodeSVG value={albumInvite.url} size={224} /><p>Este link autoriza o acesso ao álbum. Compartilhe com este convite.</p><button className="button" type="button" onClick={() => void navigator.clipboard.writeText(albumInvite.url)}>Copiar link</button><button className="button button--secondary" type="button" onClick={() => void revokeAlbumInvite()}>Revogar acesso</button></> : <p>Acesso revogado. As sessões deste convite também foram bloqueadas.</p>}
      <button className="button button--secondary" type="button" onClick={() => { const guest = guests.find((item) => item.id === albumInvite.id); if (guest) void showAlbumInvite(guest, true); }}>Gerar novo link e invalidar o anterior</button>
      <button className="button button--secondary" type="button" onClick={() => setAlbumInvite(null)}>Fechar</button>
    </section></div>}
    {open && <div className="guest-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !working) close(); }}><form className="admin-form-panel guest-form-panel guest-dialog" onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="guest-dialog-title"><div className="guest-dialog-heading"><div><p>Lista de convidados</p><h2 id="guest-dialog-title" ref={formTitle} tabIndex={-1}>{editing ? "Editar convite" : "Criar convite"}</h2></div><button className="icon-button" type="button" aria-label="Fechar formulário" disabled={working} onClick={close}><X /></button></div><p className="guest-form-intro">Use uma identificação para o convite e inclua todas as pessoas, indicando adulto ou criança.</p><div className="admin-form-grid"><label className="admin-field"><span>Tipo de convite</span><select value={invitationType} onChange={(event) => setInvitationType(event.target.value as InvitationType)}>{Object.entries(invitationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><small>Organiza a entrega; o código e a confirmação de presença continuam válidos para ambos os tipos.</small></label><label className="admin-field"><span>Identificação do convite</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Família Oliveira" /></label><div className="admin-field"><span>Número de contato</span><div className="guest-phone-input"><select aria-label="País do telefone" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>{countries.map(([code, country, flag], index) => <option key={`${code}-${index}`} value={code}>{flag} {country} (+{code})</option>)}</select><input inputMode="tel" value={formatPhone(countryCode, phoneNumber)} onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, countryCode === "55" ? 11 : 14))} placeholder={countryCode === "55" ? "(41) 00000-0000" : "DDD e número"} aria-label="DDD e número de telefone" /></div><small>Selecione o país; informe apenas o DDD e o número.</small></div><label className="admin-field"><span>E-mail</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="familia@email.com" /></label><label className="admin-field"><span>Mesa</span><input value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} placeholder="Ex.: Mesa 08" /></label><div className="guest-member-list"><label>Pessoas neste convite</label>{members.map((member, index) => <div className="guest-member" key={index}><input aria-label={`Nome da pessoa ${index + 1}`} required value={member.name} onChange={(e) => setMembers((items) => items.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} placeholder="Nome completo" /><select aria-label={`Categoria da pessoa ${index + 1}`} value={member.category} onChange={(e) => setMembers((items) => items.map((item, i) => i === index ? { ...item, category: e.target.value as GuestMember["category"] } : item))}><option value="ADULTO">Adulto</option><option value="CRIANCA">Criança</option></select><button className="icon-button icon-button--danger" type="button" aria-label="Remover pessoa" disabled={members.length === 1} onClick={() => setMembers((items) => items.filter((_, i) => i !== index))}><Trash2 /></button></div>)}<button className="guest-member-add" type="button" onClick={() => setMembers((items) => [...items, blank()])}><Plus /> Adicionar outra pessoa</button></div></div><div className="admin-form-actions"><button className="button" disabled={working}>{working && <LoaderCircle className="spin" />}{editing ? "Salvar alterações" : "Criar convite"}</button><button className="button button--secondary" type="button" disabled={working} onClick={close}>Cancelar</button></div></form></div>}
  </>;
}
