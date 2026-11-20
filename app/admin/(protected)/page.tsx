"use client";

import { PageNavigation } from "@/components/admin/PageNavigation";

import { confirmedPeople } from "@/lib/guest-count";
import { adminApiFetch } from "@/lib/api";
import { formatCurrency, formatDateTime, statusLabel } from "@/lib/format";
import type {
  AlbumAdminSummary,
  AlbumPhoto,
  AlbumPhotoPage,
  DashboardSummary,
  GiftTransaction,
  Guest,
  PageResponse,
} from "@/lib/types";
import { Ban, Heart, LoaderCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const albumSlug = process.env.NEXT_PUBLIC_ALBUM_SLUG ?? "annelise-e-carlos-2027";
const rsvpLabel = {
  CONFIRMADO: "Confirmado",
  PENDENTE: "Pendente",
  RECUSADO: "Não irá",
} as const;

const emptySummary: DashboardSummary = {
  totalReceived: 0,
  paidTransactions: 0,
  pendingTransactions: 0,
  giftsAvailable: 0,
};

export default function AdminDashboardPage() {
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [summary, setSummary] = useState(emptySummary);
  const [transactions, setTransactions] = useState<GiftTransaction[]>([]);
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [recentPhotos, setRecentPhotos] = useState<AlbumPhoto[] | null>(null);
  const [albumSummary, setAlbumSummary] = useState<AlbumAdminSummary | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [workingId, setWorkingId] = useState<string | null>(null);

  async function loadDashboard() {
    const [summaryData, transactionData] = await Promise.all([
      adminApiFetch<DashboardSummary>("admin/dashboard/summary"),
      adminApiFetch<PageResponse<GiftTransaction>>(
        `admin/dashboard/transactions?page=${page}&size=25`,
      ),
    ]);
    setSummary(summaryData);
    setTransactions(transactionData.content);
    setTotalPages(transactionData.totalPages);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApiFetch<DashboardSummary>("admin/dashboard/summary"),
      adminApiFetch<PageResponse<GiftTransaction>>(
        `admin/dashboard/transactions?page=${page}&size=25`,
      ),
    ])
      .then(([summaryData, transactionData]) => {
        if (!active) return;
        setSummary(summaryData);
        setTransactions(transactionData.content);
    setTotalPages(transactionData.totalPages);
      })
      .catch((reason) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar o painel.",
        );
      });
    return () => { active = false; };
  }, [page]);

  useEffect(() => {
    adminApiFetch<Guest[]>("admin/convidados")
      .then(setGuests)
      .catch(() => setGuests(null));
    adminApiFetch<AlbumPhotoPage>(
      `admin/album/events/${albumSlug}/photos?status=APPROVED&page=0&size=6`,
    )
      .then((page) => setRecentPhotos(page.content))
      .catch(() => setRecentPhotos(null));
    adminApiFetch<AlbumAdminSummary>(`admin/album/events/${albumSlug}/summary`)
      .then(setAlbumSummary)
      .catch(() => setAlbumSummary(null));
  }, []);

  async function cancelTransaction(transaction: GiftTransaction) {
    if (!window.confirm(`Cancelar o pagamento de ${transaction.guestName}?`)) {
      return;
    }
    setWorkingId(transaction.id);
    setError("");
    setNotice("");
    try {
      const result = await adminApiFetch<GiftTransaction>(
        `admin/dashboard/transactions/${transaction.id}/cancel`,
        { method: "POST" },
      );
      await loadDashboard();
      setNotice(
        result.status === "CANCELLED"
          ? result.paymentProvider === "INFINITEPAY"
            ? "A reserva foi encerrada após a expiração do link InfinitePay. Agora o pedido pode ser removido da lista."
            : "Pagamento cancelado no Asaas. Agora ele pode ser removido da lista."
          : result.status === "EXPIRED"
            ? "Este pagamento já expirou. Agora ele pode ser removido da lista."
            : "O estado mudou durante o cancelamento. O painel foi atualizado.",
      );
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Não foi possível cancelar o pagamento.";
      setError(message);
      try {
        await loadDashboard();
      } catch {
        setError(`${message} Não foi possível atualizar os dados. Recarregue o painel.`);
      }
    } finally {
      setWorkingId(null);
    }
  }

  async function removeTransaction(transaction: GiftTransaction) {
    if (!window.confirm(`Remover o pedido de ${transaction.guestName} desta lista?`)) {
      return;
    }
    setWorkingId(transaction.id);
    setError("");
    setNotice("");
    try {
      await adminApiFetch<void>(
        `admin/dashboard/transactions/${transaction.id}`,
        { method: "DELETE" },
      );
      await loadDashboard();
      setNotice("Pedido removido da lista. O registro financeiro continua preservado.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível remover o pedido.",
      );
    } finally {
      setWorkingId(null);
    }
  }

  async function confirmInfinitePayRefund(transaction: GiftTransaction) {
    if (!window.confirm(`Você já realizou o estorno integral de ${formatCurrency(Number(transaction.amount))} de ${transaction.guestName} no app ou na Conta Web InfinitePay? Este botão apenas registra o estorno e devolve a unidade à lista; ele não devolve o dinheiro.`)) return;
    setWorkingId(transaction.id);
    setError("");
    setNotice("");
    try {
      await adminApiFetch<GiftTransaction>(`admin/dashboard/transactions/${transaction.id}/confirm-external-refund`, {
        method: "POST", body: JSON.stringify({ refundedAtProvider: true }),
      });
      await loadDashboard();
      setNotice("Estorno realizado na InfinitePay registrado. A unidade voltou à disponibilidade.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível registrar o estorno.");
    } finally { setWorkingId(null); }
  }

  const guestList = guests ?? [];
  const peopleOn = (guest: Guest) => (guest.members?.length ? guest.members.length : 1);
  const confirmedInvites = guestList.filter((guest) => guest.rsvpStatus === "CONFIRMADO");
  const pendingInvites = guestList.filter((guest) => guest.rsvpStatus === "PENDENTE");
  const declinedInvites = guestList.filter((guest) => guest.rsvpStatus === "RECUSADO");
  const answered = guestList.length - pendingInvites.length;
  const progress = guestList.length ? Math.round((answered / guestList.length) * 100) : 0;
  const companions = confirmedInvites.reduce((total, guest) => total + guest.confirmedCompanions, 0);
  const latestResponses = guestList
    .filter((guest) => guest.respondedAt)
    .sort((left, right) => (right.respondedAt ?? "").localeCompare(left.respondedAt ?? ""))
    .slice(0, 6);

  const stats = [
    {
      label: "Total arrecadado",
      value: formatCurrency(Number(summary.totalReceived)),
      helper: "Pagamentos confirmados",
    },
    {
      label: "Presentes recebidos",
      value: String(summary.paidTransactions),
      helper: "Transações pagas",
    },
    {
      label: "Aguardando pagamento",
      value: String(summary.pendingTransactions),
      helper: "Pix e cartão pendentes",
    },
    {
      label: "Presentes ativos",
      value: String(summary.giftsAvailable),
      helper: "Visíveis no site",
    },
  ];

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p>Visão geral</p>
          <h1>Olá, <i className="script">noivos.</i></h1>
          <span>Acompanhem por aqui todo o carinho que está chegando.</span>
        </div>
        <Link href="/admin/presentes" className="button">
          Gerenciar presentes
        </Link>
      </div>

      {error && <div className="admin-alert">{error}</div>}
      {notice && <div className="admin-alert admin-alert--success">{notice}</div>}

      {guests && (
        <section className="admin-stats" aria-label="Confirmações de presença">
          <article className="admin-stat">
            <span>Confirmados</span>
            <strong>{confirmedInvites.length}</strong>
            <small>{confirmedInvites.reduce((total, guest) => total + confirmedPeople(guest), 0)} pessoas</small>
          </article>
          <article className="admin-stat">
            <span>Pendentes</span>
            <strong>{pendingInvites.length}</strong>
            <small>ainda sem resposta</small>
          </article>
          <article className="admin-stat">
            <span>Não irão</span>
            <strong>{declinedInvites.length}</strong>
            <small>respostas negativas</small>
          </article>
          <article className="admin-stat">
            <span>Total de convidados</span>
            <strong>{guestList.reduce((total, guest) => total + peopleOn(guest), 0)}</strong>
            <small>{companions} acompanhantes confirmados</small>
          </article>
        </section>
      )}

      {guests && (
        <section className="admin-rsvp-progress" aria-label="Progresso das confirmações">
          <header>
            <strong>{progress}% respondido</strong>
            <span>{answered} de {guestList.length} convites</span>
          </header>
          <div className="admin-rsvp-bar" role="meter" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Convites respondidos">
            <span style={{ width: `${progress}%` }} />
          </div>
        </section>
      )}

      {(pendingInvites.length > 0 || (albumSummary?.pendingComments ?? 0) > 0) && (
        <div className="admin-notes">
          {pendingInvites.length > 0 && (
            <p className="admin-note">
              {pendingInvites.length} {pendingInvites.length === 1 ? "convite ainda espera" : "convites ainda esperam"} resposta.{" "}
              <Link href="/admin/convidados">Ver a lista</Link>
            </p>
          )}
          {(albumSummary?.pendingComments ?? 0) > 0 && (
            <p className="admin-note">
              {albumSummary?.pendingComments} {albumSummary?.pendingComments === 1 ? "comentário do álbum aguarda" : "comentários do álbum aguardam"} revisão.{" "}
              <Link href="/admin/album">Abrir o álbum</Link>
            </p>
          )}
        </div>
      )}

      <section className="admin-overview">
        <article className="admin-panel">
          <div className="admin-panel-header">
            <h2>Últimas confirmações</h2>
            <Link href="/admin/convidados">Ver convidados</Link>
          </div>
          {latestResponses.length ? (
            <ul className="admin-response-list">
              {latestResponses.map((guest) => (
                <li key={guest.id}>
                  <strong>{guest.name}</strong>
                  <span className={`status-pill status-pill--${guest.rsvpStatus === "CONFIRMADO" ? "paid" : guest.rsvpStatus === "RECUSADO" ? "failed" : "pending"}`}>
                    {rsvpLabel[guest.rsvpStatus]}
                  </span>
                  <small>{guest.respondedAt ? formatDateTime(guest.respondedAt) : ""}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-panel-empty">As respostas dos convidados aparecem aqui.</p>
          )}
        </article>

        <article className="admin-panel">
          <div className="admin-panel-header">
            <h2>Fotos recentes</h2>
            <Link href="/admin/album">Abrir álbum</Link>
          </div>
          {recentPhotos?.length ? (
            <div className="admin-photo-strip">
              {recentPhotos.map((photo) => (
                <Link href="/admin/album" key={photo.id}>
                  <img src={photo.imageUrl} alt={`Foto de ${photo.author.displayName}`} />
                </Link>
              ))}
            </div>
          ) : (
            <p className="admin-panel-empty">As fotos enviadas no dia aparecem aqui.</p>
          )}
        </article>
      </section>

      <section className="admin-stats" aria-label="Resumo">
        {stats.map((stat) => (
          <article className="admin-stat" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <small>{stat.helper}</small>
          </article>
        ))}
      </section>

      <section className="admin-panel">
        <div className="admin-panel-header">
          <h2>Pedidos de presentes</h2>
          <Link href="/admin/mensagens">Ver mensagens</Link>
        </div>
        {transactions.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Convidado</th>
                  <th>Presente</th>
                  <th>Valor</th>
                  <th>Pagamento</th>
                  <th>Status</th>
                  <th>Data</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>
                      <strong>{transaction.guestName}</strong>
                      <small>{transaction.guestEmail}</small>
                    </td>
                    <td>{transaction.giftName}</td>
                    <td>{formatCurrency(Number(transaction.amount))}</td>
                    <td>
                      {transaction.paymentMethod === "CREDIT_CARD"
                        ? "Cartão"
                        : transaction.paymentMethod === "HOSTED" ? "Pix ou cartão" : "Pix"}
                      <small>{transaction.paymentProvider === "INFINITEPAY" ? "InfinitePay" : "Asaas"}</small>
                    </td>
                    <td>
                      <span
                        className={`status-pill status-pill--${transaction.status.toLowerCase()}`}
                      >
                        {statusLabel[transaction.status] ?? transaction.status}
                      </span>
                    </td>
                    <td>{formatDateTime(transaction.createdAt)}</td>
                    <td>
                      <div className="transaction-actions">
                        {["CREATING", "PENDING"].includes(transaction.status) ? (
                          transaction.paymentProvider === "INFINITEPAY" ? (
                            <small>Link com expiração automática. Cancelamentos e estornos no app InfinitePay.</small>
                          ) : (
                          <button
                            type="button"
                            className="transaction-action transaction-action--cancel"
                            disabled={workingId === transaction.id}
                            onClick={() => void cancelTransaction(transaction)}
                          >
                            {workingId === transaction.id ? (
                              <LoaderCircle className="spin" />
                            ) : (
                              <Ban />
                            )}
                            Cancelar
                          </button>
                          )
                        ) : (
                          <button
                            type="button"
                            className="transaction-action"
                            disabled={workingId === transaction.id}
                            onClick={() => void removeTransaction(transaction)}
                          >
                            {workingId === transaction.id ? (
                              <LoaderCircle className="spin" />
                            ) : (
                              <Trash2 />
                            )}
                            Remover
                          </button>
                        )}
                        {transaction.paymentProvider === "INFINITEPAY" && transaction.status === "PAID" && (
                          <button type="button" className="transaction-action" disabled={workingId === transaction.id}
                            onClick={() => void confirmInfinitePayRefund(transaction)}>
                            Registrar estorno já realizado
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Heart />
            <h3>Os primeiros presentes aparecerão aqui.</h3>
            <p>Assim que um convidado iniciar um pagamento, a movimentação será registrada.</p>
          </div>
        )}
        <PageNavigation page={page} totalPages={totalPages} disabled={!!workingId} onChange={setPage} />
      </section>
    </>
  );
}
