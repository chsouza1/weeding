"use client";

import { watchPayment } from "@/lib/payment-polling";
import { useEventSettings } from "./EventProvider";
import { apiFetch } from "@/lib/api";
import type { CheckoutStatus } from "@/lib/types";
import { CheckCircle2, Clock3, LoaderCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type PaymentReturnProps = {
  transactionId?: string;
  result?: string;
  infinitePaySlug?: string;
  infinitePayNsu?: string;
};

export function PaymentReturn({ transactionId, result, infinitePaySlug, infinitePayNsu }: PaymentReturnProps) {
  const { settings } = useEventSettings();
  const [stopped, setStopped] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<CheckoutStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!transactionId || result !== "sucesso") return;

    return watchPayment(
      (signal) => infinitePaySlug && infinitePayNsu
        ? apiFetch<CheckoutStatus>(`checkout/${transactionId}/infinitepay/confirm`, {
          method: "POST", signal, body: JSON.stringify({ slug: infinitePaySlug, transactionNsu: infinitePayNsu }),
        })
        : apiFetch<CheckoutStatus>(`checkout/${transactionId}/status`, { signal }),
      (response) => { setStatus(response); setError(""); },
      () => setError("Não foi possível consultar o pagamento agora. Estamos tentando novamente."),
      () => { setStopped(true); setError(""); },
    );
  }, [result, transactionId, retry, infinitePaySlug, infinitePayNsu]);

  const cancelled = result === "cancelado" || result === "expirado" || ["CANCELLED", "EXPIRED", "REFUNDED"].includes(status?.status ?? "");
  const waiting = !!transactionId && result === "sucesso" && !stopped;
  const paid = status?.status === "PAID";

  return (
    <main className="checkout-page checkout-return-page">
      <section className="payment-return-card">
        {cancelled ? (
          <span className="return-icon return-icon--warning"><XCircle /></span>
        ) : paid ? (
          <span className="return-icon return-icon--success"><CheckCircle2 /></span>
        ) : (
          <span className="return-icon"><Clock3 /></span>
        )}
        <p className="eyebrow">
          {cancelled ? "pagamento não concluído" : paid ? "pagamento confirmado" : "estamos confirmando"}
        </p>
        <h1>
          {cancelled
            ? "O pagamento foi cancelado."
            : paid
              ? "Recebemos seu presente."
              : "Seu pagamento está sendo processado."}
        </h1>
        <p>
          {cancelled
            ? "Você pode voltar à lista e tentar novamente quando quiser."
            : paid
              ? "Obrigado por fazer parte deste momento tão especial."
              : waiting ? "Estamos consultando a confirmação segura do pagamento. Esta tela será atualizada automaticamente." : "A consulta automática terminou sem confirmação. Verifique novamente antes de iniciar outro pagamento."}
        </p>
        {!cancelled && !paid && waiting && !error && (
          <div className="return-waiting">
            <LoaderCircle className="spin" /> Consultando pagamento
          </div>
        )}
        {error && <div className="form-error" role="alert">{error}</div>}
        {!cancelled && !paid && !waiting && transactionId && <button type="button" className="button" onClick={() => { setStopped(false); setError(""); setRetry((value) => value + 1); }}>Verificar novamente</button>}
        {!paid && <p>{settings?.contactEmail ? <a href={`mailto:${settings.contactEmail}`}>Falar com os noivos</a> : "Se a dúvida continuar, fale com os noivos pelo contato do seu convite."}</p>}
        <Link href="/presentes" className="button">
          {cancelled ? "Voltar aos presentes" : "Voltar para o site"}
        </Link>
      </section>
    </main>
  );
}
