"use client";

import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { ApiError, apiFetch } from "@/lib/api";
import { partnerStoreDetails } from "@/lib/partner-stores";
import { formatCurrency } from "@/lib/format";
import type {
  CardCheckout,
  CheckoutStatus,
  Gift,
  PixCheckout,
} from "@/lib/types";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleX,
  Clipboard,
  Clock3,
  CreditCard,
  Gift as GiftIcon,
  LoaderCircle,
  LockKeyhole,
  QrCode,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { GiftDescription } from "./GiftDescription";
import { useEventSettings } from "./EventProvider";
import { GiftPaymentDetails } from "./GiftPaymentDetails";
import { giftAvailability } from "@/lib/gift-availability";

type FormData = {
  guestName: string;
  guestEmail: string;
  guestCpfCnpj: string;
  guestMessage: string;
};

type PaymentMethod = "pix" | "card";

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

const formatCountdown = (totalSeconds: number) => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0",
  )}`;
};

export function CheckoutExperience({ giftId }: { giftId: string }) {
  const { settings } = useEventSettings();
  const infinitePay = (settings?.paymentProvider ?? "INFINITEPAY") === "INFINITEPAY";
  const providerName = infinitePay ? "InfinitePay" : "Asaas";
  const [gift, setGift] = useState<Gift | null>(null);
  const [giftLoading, setGiftLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [checkout, setCheckout] = useState<PixCheckout | null>(null);
  const [paid, setPaid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [error, setError] = useState("");
  const idempotencyKey = useRef<string>("");

  useEffect(() => {
    idempotencyKey.current = window.crypto.randomUUID();
    let cancelled = false;
    let timer = 0;
    const loadGift = () => {
      apiFetch<Gift>(`public/gifts/${giftId}`)
        .then((value) => {
          if (cancelled) return;
          setGift(value);
          setGiftLoading(false);
        })
        .catch((reason) => {
          if (cancelled) return;
          if (reason instanceof ApiError && reason.status === 404) {
            setGift(null);
            setGiftLoading(false);
            return;
          }
          setGift(null);
          setGiftLoading(true);
          timer = window.setTimeout(loadGift, 4000);
        });
    };
    loadGift();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [giftId]);

  const transactionId = checkout?.transactionId;
  const transactionStatus = checkout?.status;

  useEffect(() => {
    if (
      !transactionId ||
      !transactionStatus ||
      !["CREATING", "PENDING"].includes(transactionStatus)
    ) return;
    const interval = window.setInterval(() => {
      apiFetch<CheckoutStatus>(`checkout/${transactionId}/status`)
        .then((status) => {
          setCheckout((current) =>
            current
              ? { ...current, status: status.status, expiresAt: status.expiresAt }
              : current,
          );
          if (status.status === "PAID") {
            setPaid(true);
            window.clearInterval(interval);
          } else if (!["CREATING", "PENDING"].includes(status.status)) {
            window.clearInterval(interval);
          }
        })
        .catch(() => {
          // A temporary polling error should not interrupt the Pix screen.
        });
    }, 3_000);
    return () => window.clearInterval(interval);
  }, [transactionId, transactionStatus]);

  useEffect(() => {
    if (!checkout?.expiresAt) return;
    const expirationTime = new Date(checkout.expiresAt).getTime();
    const updateCountdown = () => {
      setRemainingSeconds(
        Math.max(0, Math.ceil((expirationTime - Date.now()) / 1_000)),
      );
    };
    const interval = window.setInterval(updateCountdown, 1_000);
    return () => window.clearInterval(interval);
  }, [checkout?.expiresAt]);

  function choosePaymentMethod(method: PaymentMethod) {
    if (method === paymentMethod || loading) return;
    setPaymentMethod(method);
    setError("");
    setTurnstileToken(null);
    setTurnstileResetKey((current) => current + 1);
    idempotencyKey.current = window.crypto.randomUUID();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!gift) return;
    if (!turnstileToken) {
      setError("Conclua a verificação anti-robô antes de continuar.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        giftId: gift.id,
        guestName: form.guestName,
        guestEmail: form.guestEmail,
        guestCpfCnpj: form.guestCpfCnpj.replace(/\D/g, ""),
        guestMessage: form.guestMessage || null,
        turnstileToken,
      };
      const path = infinitePay ? "checkout/infinitepay" : paymentMethod === "pix" ? "checkout/pix" : "checkout/card";

      if (!infinitePay && paymentMethod === "pix") {
        const result = await apiFetch<PixCheckout>(path, {
          method: "POST",
          headers: { "Idempotency-Key": idempotencyKey.current },
          body: JSON.stringify(payload),
        });
        setCheckout(result);
        setRemainingSeconds(
          result.expiresAt
            ? Math.max(
                0,
                Math.ceil(
                  (new Date(result.expiresAt).getTime() - Date.now()) / 1_000,
                ),
              )
            : null,
        );
        if (result.status === "PAID") setPaid(true);
      } else {
        const result = await apiFetch<CardCheckout>(path, {
          method: "POST",
          headers: { "Idempotency-Key": idempotencyKey.current },
          body: JSON.stringify(infinitePay ? { ...payload, guestCpfCnpj: undefined } : payload),
        });
        window.location.assign(result.checkoutUrl);
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível iniciar o pagamento.",
      );
      setTurnstileToken(null);
      setTurnstileResetKey((current) => current + 1);
    } finally {
      setLoading(false);
    }
  }

  async function copyPix() {
    if (!checkout?.pixCopyPaste || remainingSeconds === 0) return;
    try {
      await navigator.clipboard.writeText(checkout.pixCopyPaste);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = checkout.pixCopyPaste;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2_000);
  }

  function generateAnotherPix() {
    setCheckout(null);
    setRemainingSeconds(null);
    setCopied(false);
    setError("");
    setTurnstileToken(null);
    setTurnstileResetKey((current) => current + 1);
    idempotencyKey.current = window.crypto.randomUUID();
  }

  if (paid) {
    return (
      <main className="checkout-page checkout-success">
        <div className="success-card">
          <span className="success-icon"><CheckCircle2 /></span>
          <p className="eyebrow">pagamento confirmado</p>
          <h1>Recebemos seu presente.</h1>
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

  if (gift && giftAvailability(gift) !== "AVAILABLE") {
    const reserved = giftAvailability(gift) === "RESERVED";
    return (
      <main className="checkout-page checkout-success">
        <div className={`success-card${reserved ? " success-card--reserved" : ""}`}>
          <span className="success-icon">{reserved ? <Clock3 /> : <CheckCircle2 />}</span>
          <p className="eyebrow">{reserved ? "pagamento em andamento" : "presente já escolhido"}</p>
          <h1>{reserved ? "Este presente está reservado temporariamente." : "Este presente já foi presenteado."}</h1>
          {reserved ? <p>
            Há um pagamento em andamento para este presente. Ele só será marcado como presenteado
            depois da confirmação. Se o pagamento não for concluído, a reserva será liberada
            automaticamente quando o prazo terminar.
          </p> : <p>
            Alguém especial já escolheu este item. Veja a lista para encontrar
            outra opção para os noivos.
          </p>}
          <Link href="/presentes" className="button">
            Escolher outro presente
          </Link>
        </div>
      </main>
    );
  }

  if (!gift) {
    return (
      <main className="checkout-page checkout-success">
        <div className="success-card">
          <span className="success-icon" role={giftLoading ? "status" : undefined} aria-label={giftLoading ? "Carregando" : undefined}>
            {giftLoading ? <LoaderCircle className="spin" aria-hidden="true" /> : <CircleX />}
          </span>
          {!giftLoading && <p className="eyebrow">presente indisponível</p>}
          {!giftLoading && <h1>Não encontramos este presente.</h1>}
          {!giftLoading && (
            <Link href="/presentes" className="button">
              Voltar para os presentes
            </Link>
          )}
        </div>
      </main>
    );
  }

  if (gift.receiptType === "LOJA_EXTERNA") {
    const store = partnerStoreDetails(gift.partnerStore);
    return <main className="checkout-page checkout-success">
      <div className="success-card">
        <p className="eyebrow">{store.label}</p>
        <h1>{gift.name}</h1>
        <GiftDescription description={gift.description} />
        <p>Consultar preço na loja</p>
        {gift.externalUrl && <a className="button" href={gift.externalUrl} target="_blank" rel="noopener noreferrer">{store.action} <ArrowRight size={16} /></a>}
        <Link href="/presentes" className="back-link">Voltar para a lista</Link>
      </div>
    </main>;
  }

  if (!showPayment) {
    const remainingQuantity = gift.remainingQuantity ?? gift.quantity ?? 1;

    return (
      <main className="checkout-page gift-detail-page">
        <section className="gift-detail-shell">
          <Link href="/presentes" className="back-link">
            <ArrowLeft size={15} /> Voltar para a lista
          </Link>
          <article className="gift-detail-card">
            <div className="gift-detail-visual">
              {gift.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={gift.imageUrl} alt={gift.name} />
              ) : (
                <GiftIcon aria-hidden="true" />
              )}
            </div>
            <div className="gift-detail-content">
              <p className="eyebrow">lista de presentes</p>
              <h1>{gift.name}</h1>
              <GiftDescription description={gift.description} />
              <p>Este presente é simbólico. Sua contribuição nos ajudará a montar nosso lar.</p>
              <div className="gift-detail-purchase">
                <div className="gift-detail-price">
                  {gift.pricing ? (
                    <GiftPaymentDetails pricing={gift.pricing} />
                  ) : (
                    <>
                      <span>Valor da contribuição</span>
                      <strong>{formatCurrency(Number(gift.price))}</strong>
                    </>
                  )}
                  {(gift.quantity ?? 1) > 1 && (
                    <small>
                      {remainingQuantity} {remainingQuantity === 1 ? "contribuição disponível" : "contribuições disponíveis"}
                    </small>
                  )}
                </div>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setShowPayment(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Presentear este item <ArrowRight size={16} />
                </button>
              </div>
              <p className="gift-detail-security">
                <LockKeyhole size={15} /> Pagamento seguro por Pix ou cartão,
                processado pelo {providerName}.
              </p>
            </div>
          </article>
        </section>
      </main>
    );
  }

  if (checkout) {
    const pixExpired =
      checkout.status === "EXPIRED" ||
      checkout.status === "CANCELLED" ||
      remainingSeconds === 0;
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
              <div
                className={`payment-waiting ${pixExpired ? "is-expired" : ""}`}
              >
                <span>{pixExpired ? <CircleX /> : <LoaderCircle />}</span>
                <div>
                  <strong>
                    {pixExpired ? "Pix expirado" : "Aguardando pagamento"}
                  </strong>
                  <small>
                    {pixExpired
                      ? "A cobrança foi cancelada por segurança"
                      : remainingSeconds === null
                        ? "Preparando contagem regressiva"
                        : `Expira em ${formatCountdown(remainingSeconds)}`}
                  </small>
                </div>
              </div>
              <div className="checkout-summary">
                <span>{gift?.name}</span>
                <strong>{formatCurrency(Number(checkout.amount))}</strong>
              </div>
            </div>
            <div className="qr-panel">
              <div className="qr-panel-inner">
                {pixExpired ? (
                  <div className="pix-expired-card" role="status">
                    <span><Clock3 /></span>
                    <h2>Este Pix venceu.</h2>
                    <p>
                      O código tinha validade de 15 minutos e não pode mais ser
                      utilizado. Gere outro para continuar.
                    </p>
                    <button
                      type="button"
                      className="button"
                      onClick={generateAnotherPix}
                    >
                      Gerar novo Pix
                    </button>
                  </div>
                ) : (
                  <>
                    {checkout.qrCodeBase64 && (
                      <div className="qr-code-frame">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageSource}
                          alt="QR Code para pagamento por Pix"
                        />
                      </div>
                    )}
                    <label htmlFor="pix-copy-paste">Pix Copia e Cola</label>
                    <div className="copy-field">
                      <input
                        id="pix-copy-paste"
                        readOnly
                        value={checkout.pixCopyPaste ?? ""}
                        aria-label="Código Pix Copia e Cola"
                        onFocus={(event) => event.currentTarget.select()}
                      />
                      <button type="button" onClick={copyPix}>
                        {copied ? <Check /> : <Clipboard />}
                        {copied ? "Copiado" : "Copiar código"}
                      </button>
                    </div>
                    <span className="copy-feedback" aria-live="polite">
                      {copied
                        ? "Código Pix copiado para a área de transferência."
                        : ""}
                    </span>
                    <small>
                      <LockKeyhole size={13} /> Pagamento processado pelo Asaas
                    </small>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <section className="checkout-shell">
        <button
          type="button"
          className="back-link checkout-back-button"
          onClick={() => setShowPayment(false)}
        >
          <ArrowLeft size={15} /> Voltar ao presente
        </button>
        <div className="checkout-grid">
          <aside className="checkout-gift">
            {gift.imageUrl ? (
              <div className="checkout-gift-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gift.imageUrl} alt={gift.name} />
              </div>
            ) : (
              <span className="checkout-gift-icon"><GiftIcon /></span>
            )}
            <p className="eyebrow">você escolheu</p>
            <h1>{gift?.name ?? "Presente"}</h1>
            <GiftDescription description={gift?.description ?? null} />
            <p>Presente simbólico: receberemos o valor da sua contribuição por Pix ou cartão.</p>
            {gift?.pricing ? (
              <GiftPaymentDetails pricing={gift.pricing} />
            ) : (
              <strong>{gift ? formatCurrency(Number(gift.price)) : "—"}</strong>
            )}
            <div>
              <LockKeyhole size={15} />
              Pagamento seguro por Pix ou cartão, processado pelo {providerName}.
            </div>
          </aside>

          <form className="checkout-form" onSubmit={submit}>
            <div>
              <p className="eyebrow">seu presente</p>
              <h2>Conte para nós quem está presenteando.</h2>
            </div>
            {infinitePay ? <p>Escolha Pix ou cartão de crédito na página segura da InfinitePay. Você voltará ao site após concluir o pagamento.</p> : <fieldset className="payment-methods">
              <legend>Forma de pagamento</legend>
              <button
                type="button"
                className={paymentMethod === "pix" ? "is-selected" : ""}
                disabled={loading}
                aria-pressed={paymentMethod === "pix"}
                onClick={() => choosePaymentMethod("pix")}
              >
                <QrCode />
                <span><strong>Pix</strong><small>Confirmação automática</small></span>
                <i>{paymentMethod === "pix" && <Check />}</i>
              </button>
              <button
                type="button"
                className={paymentMethod === "card" ? "is-selected" : ""}
                disabled={loading}
                aria-pressed={paymentMethod === "card"}
                onClick={() => choosePaymentMethod("card")}
              >
                <CreditCard />
                <span><strong>Cartão de crédito</strong><small>Cartão e endereço no ambiente seguro Asaas</small></span>
                <i>{paymentMethod === "card" && <Check />}</i>
              </button>
            </fieldset>}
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
            {!infinitePay && <label>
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
            </label>}
            <label>
              Uma mensagem para os noivos
              <textarea
                maxLength={2000}
                rows={4}
                value={form.guestMessage}
                onChange={(event) =>
                  setForm({ ...form, guestMessage: event.target.value })
                }
                placeholder="Deixe aqui sua mensagem de carinho para nós. (opcional)"
              />
            </label>
            <TurnstileWidget
              action="gift_checkout"
              onTokenChange={setTurnstileToken}
              resetKey={turnstileResetKey}
            />
            {error && <div className="form-error" role="alert">{error}</div>}
            <button
              className="button"
              type="submit"
              disabled={loading || !gift || !settings || !turnstileToken}
            >
              {loading ? <LoaderCircle className="spin" /> : null}
              {loading
                ? "Preparando pagamento..."
                : infinitePay ? "Continuar para a InfinitePay"
                : paymentMethod === "pix"
                  ? "Gerar QR Code Pix"
                  : "Ir para o pagamento seguro"}
            </button>
            <p className="form-security">
              <LockKeyhole size={14} /> Valor e confirmação conferidos pelo
              servidor
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
