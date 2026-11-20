"use client";
import { useState, type FormEvent } from "react";
import { ceremonialApi, type CeremonyGuest, type CeremonyPerson } from "@/lib/ceremonial";
import { useCeremonial } from "./CeremonialShell";
import { Dialog, ErrorNotice, Field } from "./Controls";
const emptyPerson = () => ({ name: "", category: "ADULTO" as "ADULTO" | "CRIANCA", age: null as number | null, dietaryRestrictions: "", accessibilityNeeds: "", id: undefined as string | undefined });
export function GuestEditor({ guest, close }: { guest: CeremonyGuest | null; close: () => void }) {
  const { data, reload } = useCeremonial();
  const [form, setForm] = useState(() => guest ? { ...guest, phone: guest.phone || "", email: guest.email || "", members: guest.members.map(p => ({ ...p, id: p.id as string | undefined })) } : { name: "", phone: "", email: "", allowedCompanions: 0, members: [emptyPerson()], tableNumber: null as string | null, invitationType: "NAO_DEFINIDO" as CeremonyGuest["invitationType"], familyName: "", invitationResponsible: "", invitationStatus: "NAO_ENVIADO" as CeremonyGuest["invitationStatus"], notes: "", dietaryRestrictions: "", accessibilityNeeds: "", version: undefined as number | undefined });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  function member(index: number, key: string, value: unknown) { setForm(f => ({ ...f, members: f.members.map((p, i) => i === index ? { ...p, [key]: value } : p) })); }
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await ceremonialApi(`guests${guest ? `/${guest.id}` : ""}`, { method: guest ? "PUT" : "POST", body: JSON.stringify({ ...form, phone: form.phone.replace(/[^+\d]/g, "") || null, email: form.email || null, members: form.members.map(p => ({ id: p.id, name: p.name, category: p.category, age: p.age, dietaryRestrictions: p.dietaryRestrictions, accessibilityNeeds: p.accessibilityNeeds })) }) });
      await reload(); close();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  return <Dialog title={guest ? "Editar convidado e família" : "Cadastrar convidado ou família"} close={close}><form onSubmit={save} className="cer-form"><ErrorNotice error={error} />
    <Field label="Nome completo do responsável"><input required maxLength={160} value={form.name} onChange={e => { const name = e.target.value; setForm(f => ({ ...f, name, members: f.members.map((p, i) => i === 0 && (!p.name || p.name === f.name) ? { ...p, name } : p) })); }} /></Field>
    <Field label="Grupo familiar"><input maxLength={160} value={form.familyName} onChange={e => setForm({ ...form, familyName: e.target.value })} /></Field>
    <Field label="WhatsApp"><input type="tel" maxLength={20} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
    <Field label="E-mail"><input type="email" maxLength={254} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
    <Field label="Responsável pelo convite"><input maxLength={160} value={form.invitationResponsible} onChange={e => setForm({ ...form, invitationResponsible: e.target.value })} /></Field>
    <Field label="Acompanhantes permitidos"><input required type="number" min={0} max={20} value={form.allowedCompanions} onChange={e => setForm({ ...form, allowedCompanions: Number(e.target.value) })} /></Field>
    <Field label="Tipo do convite"><select value={form.invitationType} onChange={e => setForm({ ...form, invitationType: e.target.value as CeremonyGuest["invitationType"] })}><option value="NAO_DEFINIDO">Não definido</option><option value="FISICO">Físico</option><option value="VIRTUAL">Virtual</option></select></Field>
    <Field label="Situação do convite"><select value={form.invitationStatus} onChange={e => setForm({ ...form, invitationStatus: e.target.value as CeremonyGuest["invitationStatus"] })}><option value="NAO_INFORMADO">Não informado</option><option value="NAO_ENVIADO">Não enviado</option><option value="ENVIADO">Enviado</option><option value="ENTREGUE">Entregue</option></select></Field>
    <Field label="Mesa"><select value={form.tableNumber || ""} onChange={e => setForm({ ...form, tableNumber: e.target.value || null })}><option value="">Sem mesa</option>{data?.tables.map(t => <option key={t.id} value={t.name} disabled={(!data.settings.seatPolicy || t.capacity == null) && form.tableNumber !== t.name}>{t.name} · {t.available ?? "capacidade a definir"} lugares livres</option>)}</select></Field>
    <div className="cer-field--wide"><h3>Integrantes do convite</h3><p>Cadastre os nomes reais. Um acompanhante ainda sem nome pode ser incluído depois, dentro do limite permitido.</p>{form.members.map((p, i) => <fieldset className="cer-member-editor" key={p.id || i}><legend>Integrante {i + 1}</legend><div className="cer-form">
      <Field label={`Nome do integrante ${i + 1}`}><input required maxLength={160} value={p.name} onChange={e => member(i, "name", e.target.value)} /></Field>
      <Field label={`Categoria do integrante ${i + 1}`}><select value={p.category} onChange={e => member(i, "category", e.target.value)}><option value="ADULTO">Adulto</option><option value="CRIANCA">Criança</option></select></Field>
      <Field label={`Idade do integrante ${i + 1}`}><input type="number" min={0} max={120} value={p.age ?? ""} onChange={e => member(i, "age", e.target.value === "" ? null : Number(e.target.value))} /></Field>
      <Field label={`Restrições alimentares e alergias do integrante ${i + 1}`}><input maxLength={1000} value={p.dietaryRestrictions} onChange={e => member(i, "dietaryRestrictions", e.target.value)} /></Field>
      <Field label={`Acessibilidade do integrante ${i + 1}`}><input maxLength={1000} value={p.accessibilityNeeds} onChange={e => member(i, "accessibilityNeeds", e.target.value)} /></Field>
      <button className="button button--secondary" type="button" disabled={form.members.length <= 1 || !!(p as CeremonyPerson).checkedInAt} onClick={() => setForm(f => ({ ...f, members: f.members.filter((_, j) => i !== j) }))}>Remover integrante {i + 1}</button>
    </div></fieldset>)}<button className="button button--secondary" type="button" disabled={form.members.length >= 21} onClick={() => setForm(f => ({ ...f, allowedCompanions: Math.max(f.allowedCompanions, f.members.length), members: [...f.members, emptyPerson()] }))}>Adicionar integrante</button></div>
    <Field label="Observações gerais" wide><textarea maxLength={4000} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field>
    <Field label="Restrições alimentares e alergias da família"><textarea maxLength={1000} value={form.dietaryRestrictions} onChange={e => setForm({ ...form, dietaryRestrictions: e.target.value })} /></Field>
    <Field label="Acessibilidade e mobilidade da família"><textarea maxLength={1000} value={form.accessibilityNeeds} onChange={e => setForm({ ...form, accessibilityNeeds: e.target.value })} /></Field>
    <footer className="cer-field--wide cer-actions"><button className="button" disabled={busy}>{busy ? "Salvando…" : "Salvar convidado"}</button><button type="button" className="button button--secondary" disabled={busy} onClick={close}>Cancelar</button></footer>
  </form></Dialog>;
}
