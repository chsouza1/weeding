import type { Gift } from "./types";

export type GiftAvailability = "AVAILABLE" | "RESERVED" | "GIFTED";

export function giftAvailability(gift: Gift): GiftAvailability {
  if (gift.manuallyGifted) return "GIFTED";
  // External lists have their own stock; only an explicit admin mark blocks them here.
  if (gift.receiptType === "LOJA_EXTERNA") return "AVAILABLE";
  const quantity = gift.quantity ?? 1;
  const paid = gift.giftedQuantity;
  if (paid != null ? paid >= quantity : Boolean(gift.gifted)) return "GIFTED";
  const remaining = gift.remainingQuantity ?? Math.max(0, quantity - (paid ?? 0));
  // soldOut means no unreserved units, not that a payment was confirmed.
  if (gift.soldOut || remaining <= 0) return "RESERVED";
  return "AVAILABLE";
}
