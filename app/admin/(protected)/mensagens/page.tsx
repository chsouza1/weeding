"use client";

import { PageNavigation } from "@/components/admin/PageNavigation";

import { adminApiFetch } from "@/lib/api";
import { formatCurrency, formatDateTime, statusLabel } from "@/lib/format";
import type { GiftTransaction, PageResponse } from "@/lib/types";
import { LoaderCircle, MessageSquareText, Quote } from "lucide-react";
import { useEffect, useState } from "react";

export default function AdminMessagesPage() {
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [transactions, setTransactions] = useState<GiftTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminApiFetch<PageResponse<GiftTransaction>>(
      `admin/dashboard/messages?page=${page}&size=24`,
    )
      .then((data) => { if (active) { setTransactions(data.content); setTotalPages(data.totalPages); } })
      .catch((reason) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar as mensagens.",
        );
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  const messages = transactions.filter((transaction) =>
    transaction.guestMessage?.trim(),
  );

  if (loading) {
    return <div className="admin-loading"><LoaderCircle className="spin" /></div>;
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p>Recados</p>
          <h1>Mensagens dos convidados</h1>
          <span>Um cantinho para guardar todos os votos e carinhos.</span>
        </div>
      </div>

      {error && <div className="admin-alert" role="alert">{error}</div>}

      {messages.length ? (
        <section className="messages-grid" aria-label="Mensagens recebidas">
          {messages.map((transaction) => (
            <article className="message-card" key={transaction.id}>
              <Quote />
              <blockquote>“{transaction.guestMessage}”</blockquote>
              <footer>
                <strong>{transaction.guestName}</strong>
                <small>
                  {transaction.giftName} · {formatCurrency(Number(transaction.amount))}
                </small>
                <small>
                  {transaction.paymentMethod === "CREDIT_CARD" ? "Cartão" : transaction.paymentMethod === "HOSTED" ? "Pix ou cartão" : "Pix"} ·{" "}
                  {statusLabel[transaction.status] ?? transaction.status} ·{" "}
                  {formatDateTime(transaction.createdAt)}
                </small>
              </footer>
            </article>
          ))}
        </section>
      ) : (
        <section className="admin-panel">
          <div className="empty-state">
            <MessageSquareText />
            <h3>As mensagens chegarão por aqui.</h3>
            <p>Quando um convidado deixar um recado no checkout, ele aparecerá nesta página.</p>
          </div>
        </section>
      )}
      <PageNavigation page={page} totalPages={totalPages} disabled={loading} onChange={setPage} />
    </>
  );
}
