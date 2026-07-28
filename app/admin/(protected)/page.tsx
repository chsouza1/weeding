"use client";

import { adminApiFetch } from "@/lib/api";
import { formatCurrency, formatDateTime, statusLabel } from "@/lib/format";
import type {
  DashboardSummary,
  GiftTransaction,
  PageResponse,
} from "@/lib/types";
import { Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const emptySummary: DashboardSummary = {
  totalReceived: 0,
  paidTransactions: 0,
  pendingTransactions: 0,
  giftsAvailable: 0,
};

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(emptySummary);
  const [transactions, setTransactions] = useState<GiftTransaction[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      adminApiFetch<DashboardSummary>("admin/dashboard/summary"),
      adminApiFetch<PageResponse<GiftTransaction>>(
        "admin/dashboard/transactions?page=0&size=8",
      ),
    ])
      .then(([summaryData, transactionData]) => {
        setSummary(summaryData);
        setTransactions(transactionData.content);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar o painel.",
        ),
      );
  }, []);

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
          <h1>Olá, noivos.</h1>
          <span>Acompanhem por aqui todo o carinho que está chegando.</span>
        </div>
        <Link href="/admin/presentes" className="button">
          Gerenciar presentes
        </Link>
      </div>

      {error && <div className="admin-alert">{error}</div>}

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
          <h2>Movimentações recentes</h2>
          <Link href="/admin/mensagens">Ver todas</Link>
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
                        : "Pix"}
                    </td>
                    <td>
                      <span
                        className={`status-pill status-pill--${transaction.status.toLowerCase()}`}
                      >
                        {statusLabel[transaction.status] ?? transaction.status}
                      </span>
                    </td>
                    <td>{formatDateTime(transaction.createdAt)}</td>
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
      </section>
    </>
  );
}
