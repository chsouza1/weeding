import { formatCurrency } from "@/lib/format";
import type { GiftPricingQuote } from "@/lib/types";

export function GiftPaymentDetails({ pricing }: { pricing?: GiftPricingQuote | null }) {
  if (!pricing) return null;
  return <div className="gift-payment-details">
    <span>Até {pricing.interestFreeInstallments}x de {formatCurrency(Number(pricing.cardPrice) / pricing.interestFreeInstallments)} sem juros</span>
    <span>ou <strong>{formatCurrency(Number(pricing.pixPrice))} no Pix</strong></span>
  </div>;
}
