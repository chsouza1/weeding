"use client";

import { adminApiFetch } from "@/lib/api";
import type { Guest } from "@/lib/types";
import {
  Check,
  Copy,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";

const statusLabels = {
  PENDENTE: "Pendente",
  CONFIRMADO: "Confirmado",
  RECUSADO: "Recusado",
};
const whatsappLabels = {
  PENDENTE: "Pendente",
  ENVIANDO: "Enviando",
  ENVIADO: "Enviado",
  ERRO: "Erro",
};

export default function AdminGuestsPage() {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [companions, setCompanions] = useState("0");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showDispatch, setShowDispatch] = useState(false);

  async function load() {
    const data = await adminApiFetch<Guest[]>("admin/convidados");
    setGuests(data);
    return data;
  }

  useEffect(() => {
    let active = true;
    void adminApiFetch<Guest[]>("admin/convidados")
      .then((data) => {
        if (active) setGuests(data);
      })
      .catch((reason) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Não foi possível carregar os convidados.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setName("");
    setPhone("");
    setCompanions("0");
    setEditingId(null);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  function openCreateForm() {
    if (formOpen && editingId === null) {
      closeForm();
      return;
    }
    resetForm();
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEditForm(guest: Guest) {
    setEditingId(guest.id);
    setName(guest.name);
    setPhone(guest.phone ?? "");
    setCompanions(String(guest.allowedCompanions));
    setError("");
    setNotice("");
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    setError("");
    setNotice("");
    const payload = {
      name,
      phone: phone || null,
      allowedCompanions: Number(companions),
    };

    try {
      if (editingId) {
        const updated = await adminApiFetch<Guest>(
          `admin/convidados/${editingId}`,
          { method: "PUT", body: JSON.stringify(payload) },
        );
        setGuests((current) =>
          current.map((guest) => (guest.id === updated.id ? updated : guest)),
        );
        setNotice(`${updated.name} foi atualizado com sucesso.`);
      } else {
        const created = await adminApiFetch<Guest[]>("admin/convidados", {
          method: "POST",
          body: JSON.stringify({ guests: [payload] }),
        });
        setGuests((current) => [...created, ...current]);
        setNotice(`Convite criado com o código ${created[0].inviteCode}.`);
      }
      closeForm();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : `Não foi possível ${editingId ? "atualizar" : "cadastrar"} o convidado.`,
      );
    } finally {
      setWorking(false);
    }
  }

  async function removeGuest(guest: Guest) {
    const confirmed = window.confirm(
      `Remover ${guest.name}? O código ${guest.inviteCode} deixará de funcionar e esta ação não pode ser desfeita.`,
    );
    if (!confirmed) return;

    setWorking(true);
    setError("");
    setNotice("");
    try {
      await adminApiFetch<void>(`admin/convidados/${guest.id}`, {
        method: "DELETE",
      });
      setGuests((current) => current.filter((item) => item.id !== guest.id));
      setSelected((current) => current.filter((id) => id !== guest.id));
      if (editingId === guest.id) closeForm();
      setNotice(`${guest.name} foi removido da lista.`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível remover o convidado.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function dispatch() {
    if (!selected.length) return;
    setWorking(true);
    setError("");
    setShowDispatch(true);
    try {
      await adminApiFetch<{ queued: number }>(
        "admin/convidados/enviar-whatsapp",
        {
          method: "POST",
          body: JSON.stringify({ guestIds: selected }),
        },
      );
      setGuests((current) =>
        current.map((guest) =>
          selected.includes(guest.id)
            ? { ...guest, whatsappStatus: "ENVIANDO" }
            : guest,
        ),
      );
      for (let attempt = 0; attempt < 8; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        const current = await load();
        if (
          current
            .filter((guest) => selected.includes(guest.id))
            .every(
              (guest) =>
                !["PENDENTE", "ENVIANDO"].includes(guest.whatsappStatus),
            )
        ) {
          break;
        }
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Falha ao iniciar os envios.",
      );
    } finally {
      setWorking(false);
    }
  }

  const dispatchGuests = useMemo(
    () => guests.filter((guest) => selected.includes(guest.id)),
    [guests, selected],
  );
  const allSelected = guests.length > 0 && selected.length === guests.length;

  if (loading) {
    return (
      <div className="admin-loading">
        <LoaderCircle className="spin" />
      </div>
    );
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p>Lista de convidados</p>
          <h1>Convidados e RSVP</h1>
          <span>
            Cadastre convites, acompanhe respostas e envie pelo WhatsApp.
          </span>
        </div>
        <button className="button" type="button" onClick={openCreateForm}>
          <Plus /> Novo convidado
        </button>
      </div>

      {error && (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="admin-alert admin-alert--success">{notice}</div>
      )}

      {formOpen && (
        <form className="admin-form-panel guest-form-panel" onSubmit={save}>
          <div className="admin-panel-header admin-form-panel-header">
            <h2>{editingId ? "Editar convidado" : "Novo convidado"}</h2>
          </div>
          <div className="admin-form-grid">
            <label className="admin-field admin-field--wide">
              Nome
              <input
                required
                maxLength={160}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nome do convidado ou família"
              />
            </label>
            <label className="admin-field">
              WhatsApp com DDI
              <input
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value.replace(/[^+\d]/g, ""))
                }
                placeholder="+5541999999999"
                pattern="\+?[1-9]\d{9,14}"
              />
            </label>
            <label className="admin-field">
              Acompanhantes permitidos
              <input
                type="number"
                min="0"
                max="20"
                value={companions}
                onChange={(event) => setCompanions(event.target.value)}
              />
            </label>
          </div>
          <div className="admin-form-actions">
            <button className="button" disabled={working}>
              {working && <LoaderCircle className="spin" />}
              {editingId ? "Salvar alterações" : "Gerar convite"}
            </button>
            <button
              className="button button--secondary"
              type="button"
              disabled={working}
              onClick={closeForm}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <section className="admin-panel">
        <div className="admin-panel-header">
          <h2>{guests.length} convidados cadastrados</h2>
          <button
            className="button"
            type="button"
            disabled={!selected.length || working}
            onClick={() => void dispatch()}
          >
            <Send /> Enviar por WhatsApp ({selected.length})
          </button>
        </div>
        {guests.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos"
                      checked={allSelected}
                      onChange={() =>
                        setSelected(
                          allSelected ? [] : guests.map((guest) => guest.id),
                        )
                      }
                    />
                  </th>
                  <th>Convidado</th>
                  <th>Código</th>
                  <th>RSVP</th>
                  <th>Acompanhantes</th>
                  <th>WhatsApp</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {guests.map((guest) => (
                  <tr key={guest.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.includes(guest.id)}
                        onChange={() =>
                          setSelected((current) =>
                            current.includes(guest.id)
                              ? current.filter((id) => id !== guest.id)
                              : [...current, guest.id],
                          )
                        }
                        aria-label={`Selecionar ${guest.name}`}
                      />
                    </td>
                    <td>
                      <strong>{guest.name}</strong>
                      <small>{guest.phone || "Sem telefone"}</small>
                    </td>
                    <td>
                      <button
                        className="code-copy"
                        type="button"
                        onClick={() =>
                          void navigator.clipboard.writeText(guest.inviteCode)
                        }
                      >
                        {guest.inviteCode}
                        <Copy />
                      </button>
                    </td>
                    <td>
                      <span
                        className={`status-pill status-pill--${
                          guest.rsvpStatus === "CONFIRMADO"
                            ? "paid"
                            : guest.rsvpStatus === "RECUSADO"
                              ? "failed"
                              : "pending"
                        }`}
                      >
                        {statusLabels[guest.rsvpStatus]}
                      </span>
                    </td>
                    <td>
                      {guest.confirmedCompanions} / {guest.allowedCompanions}
                    </td>
                    <td>
                      <span
                        className={`status-pill status-pill--${
                          guest.whatsappStatus === "ENVIADO"
                            ? "paid"
                            : guest.whatsappStatus === "ERRO"
                              ? "failed"
                              : "pending"
                        }`}
                      >
                        {whatsappLabels[guest.whatsappStatus]}
                      </span>
                      {guest.whatsappError && (
                        <small title={guest.whatsappError}>
                          {guest.whatsappError}
                        </small>
                      )}
                    </td>
                    <td>
                      <div className="admin-actions guest-actions">
                        <button
                          className="icon-button"
                          type="button"
                          disabled={working}
                          onClick={() => openEditForm(guest)}
                          aria-label={`Editar ${guest.name}`}
                          title="Editar convidado"
                        >
                          <Pencil />
                        </button>
                        <button
                          className="icon-button icon-button--danger"
                          type="button"
                          disabled={working}
                          onClick={() => void removeGuest(guest)}
                          aria-label={`Remover ${guest.name}`}
                          title="Remover convidado"
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Users />
            <h3>Cadastre o primeiro convidado.</h3>
            <p>O código de acesso é gerado automaticamente.</p>
          </div>
        )}
      </section>

      {showDispatch && (
        <div className="status-modal-backdrop" role="presentation">
          <section
            className="status-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dispatch-title"
          >
            <button
              type="button"
              className="status-modal-close"
              onClick={() => setShowDispatch(false)}
              aria-label="Fechar"
            >
              ×
            </button>
            <MessageCircle />
            <h2 id="dispatch-title">Status dos convites</h2>
            <div className="dispatch-progress">
              <span
                style={{
                  width: `${
                    dispatchGuests.length
                      ? (dispatchGuests.filter((item) =>
                          ["ENVIADO", "ERRO"].includes(item.whatsappStatus),
                        ).length /
                          dispatchGuests.length) *
                        100
                      : 0
                  }%`,
                }}
              />
            </div>
            <ul>
              {dispatchGuests.map((guest) => (
                <li key={guest.id}>
                  <span>{guest.name}</span>
                  <strong>
                    {guest.whatsappStatus === "ENVIADO" ? (
                      <Check />
                    ) : guest.whatsappStatus === "ENVIANDO" ? (
                      <LoaderCircle className="spin" />
                    ) : (
                      whatsappLabels[guest.whatsappStatus]
                    )}
                  </strong>
                </li>
              ))}
            </ul>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setShowDispatch(false)}
            >
              Fechar
            </button>
          </section>
        </div>
      )}
    </>
  );
}
