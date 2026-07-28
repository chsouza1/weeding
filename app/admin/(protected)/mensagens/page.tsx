"use client";

import { adminApiFetch } from "@/lib/api";
import { formatCurrency, formatDateTime, statusLabel } from "@/lib/format";
import type { GiftTransaction, PageResponse } from "@/lib/types";
import { LoaderCircle, MessageSquareText, Quote } from "lucide-react";
import { useEffect, useState } from "react";

export default function AdminMessagesPage() {
  const [transactions, setTransactions] = useState<GiftTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApiFetch<PageResponse<GiftTransaction>>(
      "admin/dashboard/transactions?page=0&size=100",
    )
      .then((data) => setTransactions(data.content))
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar as mensagens.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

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
                  {transaction.paymentMethod === "CREDIT_CARD" ? "Cartão" : "Pix"} ·{" "}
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
    </>
  );
}
