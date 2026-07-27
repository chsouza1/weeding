"use client";

import { apiFetch } from "@/lib/api";
import { fallbackGifts } from "@/lib/fallback-data";
import { formatCurrency } from "@/lib/format";
import type { CheckoutStatus, Gift, PixCheckout } from "@/lib/types";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clipboard,
  Gift as GiftIcon,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";

type FormData = {
  guestName: string;
  guestEmail: string;
  guestCpfCnpj: string;
  guestMessage: string;
};

const emptyForm: FormData = {
  guestName: "",
  guestEmail: "",
  guestCpfCnpj: "",
  guestMessage: "",
};

const maskDocument = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
};

export function CheckoutExperience({ giftId }: { giftId: string }) {
  const [gift, setGift] = useState<Gift | null>(
    fallbackGifts.find((item) => item.id === giftId) ?? null,
  );
  const [form, setForm] = useState<FormData>(emptyForm);
  const [checkout, setCheckout] = useState<PixCheckout | null>(null);
  const [paid, setPaid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const idempotencyKey = useRef<string>("");

  useEffect(() => {
    idempotencyKey.current = window.crypto.randomUUID();
    apiFetch<Gift>(`public/gifts/${giftId}`)
      .then(setGift)
      .catch(() => {
        // Demo gifts remain visible while the API is offline.
      });
  }, [giftId]);

  useEffect(() => {
    if (!checkout || checkout.status === "PAID") return;
    const interval = window.setInterval(() => {
      apiFetch<CheckoutStatus>(`checkout/${checkout.transactionId}/status`)
        .then((status) => {
          if (status.status === "PAID") {
            setPaid(true);
            setCheckout((current) =>
              current ? { ...current, status: "PAID" } : current,
            );
            window.clearInterval(interval);
          }
        })
        .catch(() => {
          // A temporary polling error should not interrupt the Pix screen.
        });
    }, 3_000);
    return () => window.clearInterval(interval);
  }, [checkout]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!gift) return;
    if (gift.id.startsWith("demo-")) {
      setError(
        "Este é um presente de demonstração. Cadastre os presentes no painel e mantenha o backend ativo para testar o Pix.",
      );
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<PixCheckout>("checkout/pix", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey.current },
        body: JSON.stringify({
          giftId: gift.id,
          guestName: form.guestName,
          guestEmail: form.guestEmail,
          guestCpfCnpj: form.guestCpfCnpj.replace(/\D/g, ""),
          guestMessage: form.guestMessage || null,
        }),
      });
      setCheckout(result);
      if (result.status === "PAID") setPaid(true);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível gerar o Pix.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function copyPix() {
    if (!checkout?.pixCopyPaste) return;
    await navigator.clipboard.writeText(checkout.pixCopyPaste);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2_000);
  }

  if (paid) {
    return (
      <main className="checkout-page checkout-success">
        <div className="success-card">
          <span className="success-icon"><CheckCircle2 /></span>
          <p className="eyebrow">pagamento confirmado</p>
          <h1>Recebemos seu carinho.</h1>
          <p>
            Obrigado por fazer parte deste momento. Uma confirmação também foi
            enviada para o seu e-mail.
          </p>
          <Link href="/" className="button">
            Voltar para o site
          </Link>
        </div>
      </main>
    );
  }

  if (checkout) {
    const imageSource = checkout.qrCodeBase64?.startsWith("data:")
      ? checkout.qrCodeBase64
      : `data:image/png;base64,${checkout.qrCodeBase64}`;
    return (
      <main className="checkout-page">
        <section className="pix-shell">
          <Link href="/presentes" className="back-link">
            <ArrowLeft size={15} /> Voltar para a lista
          </Link>
          <div className="pix-grid">
            <div className="pix-copy">
              <p className="eyebrow">quase lá</p>
              <h1>Agora é só abrir o seu banco.</h1>
              <p>
                Escaneie o QR Code ou use o Pix Copia e Cola. A confirmação
                acontece automaticamente nesta tela.
              </p>
              <div className="payment-waiting">
                <span><LoaderCircle /></span>
                <div>
                  <strong>Aguardando pagamento</strong>
                  <small>Não feche esta página</small>
                </div>
              </div>
              <div className="checkout-summary">
                <span>{gift?.name}</span>
                <strong>{formatCurrency(Number(checkout.amount))}</strong>
              </div>
            </div>
            <div className="qr-panel">
              {checkout.qrCodeBase64 && (
                // The QR image is produced by Asaas and has no meaningful alt text.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageSource} alt="QR Code do Pix" />
              )}
              <label>Pix Copia e Cola</label>
              <div className="copy-field">
                <span>{checkout.pixCopyPaste}</span>
                <button type="button" onClick={copyPix}>
                  {copied ? <Check /> : <Clipboard />}
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
              <small><LockKeyhole size={13} /> Pagamento processado pelo Asaas</small>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <section className="checkout-shell">
        <Link href="/presentes" className="back-link">
          <ArrowLeft size={15} /> Voltar para a lista
        </Link>
        <div className="checkout-grid">
          <aside className="checkout-gift">
            <span className="checkout-gift-icon"><GiftIcon /></span>
            <p className="eyebrow">você escolheu</p>
            <h1>{gift?.name ?? "Presente"}</h1>
            <p>{gift?.description}</p>
            <strong>{gift ? formatCurrency(Number(gift.price)) : "—"}</strong>
            <div>
              <LockKeyhole size={15} />
              O valor será enviado diretamente aos noivos por Pix.
            </div>
          </aside>

          <form className="checkout-form" onSubmit={submit}>
            <div>
              <p className="eyebrow">seu carinho</p>
              <h2>Conte para nós quem está presenteando.</h2>
            </div>
            <label>
              Seu nome
              <input
                required
                maxLength={160}
                value={form.guestName}
                onChange={(event) =>
                  setForm({ ...form, guestName: event.target.value })
                }
                placeholder="Como devemos chamar você?"
              />
            </label>
            <label>
              Seu e-mail
              <input
                required
                type="email"
                maxLength={254}
                value={form.guestEmail}
                onChange={(event) =>
                  setForm({ ...form, guestEmail: event.target.value })
                }
                placeholder="Para enviarmos a confirmação"
              />
            </label>
            <label>
              CPF ou CNPJ
              <input
                required
                inputMode="numeric"
                value={form.guestCpfCnpj}
                onChange={(event) =>
                  setForm({
                    ...form,
                    guestCpfCnpj: maskDocument(event.target.value),
                  })
                }
                placeholder="Somente para gerar a cobrança"
              />
              <small>O documento é enviado ao Asaas e não fica salvo no site.</small>
            </label>
            <label>
              Uma mensagem para os noivos
              <textarea
                maxLength={2000}
                rows={4}
                value={form.guestMessage}
                onChange={(event) =>
                  setForm({ ...form, guestMessage: event.target.value })
                }
                placeholder="Deixe aqui seus votos e seu carinho (opcional)"
              />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button" type="submit" disabled={loading || !gift}>
              {loading ? <LoaderCircle className="spin" /> : null}
              {loading ? "Gerando Pix..." : "Continuar para o Pix"}
            </button>
            <p className="form-security">
              <LockKeyhole size={14} /> Ambiente seguro e valor conferido pelo
              servidor
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
