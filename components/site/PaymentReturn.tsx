"use client";

import { apiFetch } from "@/lib/api";
import type { CheckoutStatus } from "@/lib/types";
import { CheckCircle2, Clock3, LoaderCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type PaymentReturnProps = {
  transactionId?: string;
  result?: string;
};

export function PaymentReturn({ transactionId, result }: PaymentReturnProps) {
  const [status, setStatus] = useState<CheckoutStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!transactionId || result !== "sucesso") return;

    let attempts = 0;
    const check = async () => {
      try {
        const response = await apiFetch<CheckoutStatus>(
          `checkout/${transactionId}/status`,
        );
        setStatus(response);
        if (response.status === "PAID") return;
      } catch {
        setError("Ah que pena ouve um problema ao fazer seu processamento do pagamento. \n "+
          "tente novamente mais tarde");
      }
      attempts += 1;
      if (attempts < 20) window.setTimeout(check, 3_000);
    };
    void check();
  }, [result, transactionId]);

  const cancelled = result === "cancelado" || result === "expirado";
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
              : "A confirmação segura chega pelo Asaas. Esta tela será atualizada automaticamente."}
        </p>
        {!cancelled && !paid && !error && (
          <div className="return-waiting">
            <LoaderCircle className="spin" /> Consultando pagamento
          </div>
        )}
        {error && <div className="form-error" role="alert">{error}</div>}
        <Link href="/presentes" className="button">
          {cancelled ? "Voltar aos presentes" : "Voltar para o site"}
        </Link>
      </section>
    </main>
  );
}
