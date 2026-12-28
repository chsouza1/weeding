import { formatCurrency } from "@/lib/format";
import { cardInstallmentPlan } from "@/lib/gift-pricing";
import type { GiftPricingQuote } from "@/lib/types";

export function GiftPaymentDetails({ pricing }: { pricing?: GiftPricingQuote | null }) {
  if (!pricing) return null;
  const cardPrice = Number(pricing.cardPrice);
  const plan = cardInstallmentPlan(cardPrice, pricing.interestFreeInstallments);
  return (
    <div className="gift-payment-details">
      <p className="gift-price-pix">
        <span>Pix</span>
        <strong>{formatCurrency(Number(pricing.pixPrice))}</strong>
      </p>
      <p className="gift-price-card">
        <span>Cartão de crédito</span>
        <strong>{formatCurrency(cardPrice)}</strong>
        <small>
          {plan.interestFree}x de {formatCurrency(plan.interestFreeAmount)} sem juros
          {plan.interestFromInstallment
            ? `. Ou até ${plan.maxInstallments}x com juros, confirmados antes do pagamento.`
            : ""}
        </small>
      </p>
    </div>
  );
}
