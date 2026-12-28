import type { GiftPricing, GiftPricingQuote } from "./types";

export const defaultGiftPricing: GiftPricing = {
  pixAtBase: true,
  cardFeePercent: 9.67,
  pixDiscountPercent: 10,
  interestFreeInstallments: 6,
  calculation: "MARKUP",
};

/** InfinitePay Checkout accepts at most 12 card installments. */
export const CARD_INSTALLMENT_CEILING = 12;

/**
 * Gifts whose card charge reaches this amount may use every installment the
 * checkout already accepts. Cheaper gifts keep the interest-free count.
 */
export const EXTENDED_INSTALLMENT_CARD_PRICE = 1000;

export function cardInstallmentPlan(cardPrice: number, interestFreeInstallments: number) {
  const interestFree = Math.min(
    CARD_INSTALLMENT_CEILING,
    Math.max(1, Math.trunc(Number(interestFreeInstallments)) || 1),
  );
  const qualifies = Number.isFinite(cardPrice) && cardPrice >= EXTENDED_INSTALLMENT_CARD_PRICE;
  const maxInstallments = qualifies ? CARD_INSTALLMENT_CEILING : interestFree;
  return {
    interestFree,
    interestFreeAmount: cardPrice / interestFree,
    maxInstallments,
    interestFromInstallment: qualifies && maxInstallments > interestFree ? interestFree + 1 : null,
  };
}

// Admin preview only. Public prices and checkout amounts are calculated by the backend.
export function quoteGiftPrice(base: number, pricing: GiftPricing): GiftPricingQuote {
  const cents = BigInt(Math.round(base * 100));
  const fee = BigInt(Math.round(pricing.cardFeePercent * 100));
  const discount = BigInt(Math.round(pricing.pixDiscountPercent * 100));
  const percent = BigInt(10000);
  const round = (numerator: bigint, denominator: bigint) => (numerator + denominator / BigInt(2)) / denominator;
  const card = pricing.calculation === "COVER_FEE"
    ? round(cents * percent, percent - fee)
    : round(cents * (percent + fee), percent);
  const pix = pricing.pixAtBase === false ? round(card * (percent - discount), percent) : cents;
  return { cardPrice: Number(card) / 100, pixPrice: Number(pix) / 100,
    interestFreeInstallments: pricing.interestFreeInstallments, pixDiscountPercent: Number(card - pix) / Number(card) * 100 };
}
