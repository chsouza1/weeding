import { partnerStoreDetails } from "@/lib/partner-stores";
import type { Gift } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import Link from "next/link";
import { GiftDescription } from "./GiftDescription";
import { GiftPaymentDetails } from "./GiftPaymentDetails";

export function GiftCard({ gift }: { gift: Gift }) {
  const isExternalGift = gift.receiptType === "LOJA_EXTERNA";
  const quantity = gift.quantity ?? 1;
  const remainingQuantity = gift.remainingQuantity ?? quantity;
  const isSoldOut = Boolean(gift.manuallyGifted) || (!isExternalGift && (
    Boolean(gift.soldOut ?? gift.gifted) || remainingQuantity <= 0
  ));
  const remainingLabel = `${remainingQuantity} ${
    remainingQuantity === 1 ? "restante" : "restantes"
  }`;
  const href = isExternalGift ? gift.externalUrl! : `/checkout/${gift.id}`;
  const store = partnerStoreDetails(gift.partnerStore);

  const content = (
    <>
      <div className={`gift-visual ${gift.imageUrl ? "" : "gift-visual--paper"}`}>
        {gift.imageUrl ? (
          <img src={gift.imageUrl} alt="" />
        ) : (
          <span className="gift-visual-title">{gift.name}</span>
        )}
        {isSoldOut ? (
          <div className="gift-stock-badge is-sold-out">Já presenteado</div>
        ) : !isExternalGift && quantity > 1 ? (
          <div className="gift-stock-badge">{remainingLabel}</div>
        ) : null}
      </div>
      <div className="gift-content">
        <h3>{gift.name}</h3>
        <GiftDescription description={gift.description} />
        <div className="gift-card-footer">
          <strong>{gift.receiptType === "LOJA_EXTERNA" ? "Consultar preço na loja" : formatCurrency(Number(gift.price))}</strong>
          <span className={`gift-card-action ${isSoldOut ? "is-sold-out" : ""}`}>
            {isSoldOut
              ? "Já presenteado"
              : isExternalGift
                ? store.action
                : "Presentear"}
          </span>
        </div>
        {!isExternalGift && <GiftPaymentDetails pricing={gift.pricing} />}
      </div>
    </>
  );

  return (
    <article
      className={`gift-card ${isSoldOut ? "gift-card--sold-out" : ""}`}
      aria-label={isSoldOut ? `${gift.name}, já presenteado` : undefined}
    >
      {isSoldOut ? (
        <div className="gift-card-link">{content}</div>
      ) : isExternalGift ? (
        <a
          className="gift-card-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${store.action}: ${gift.name}`}
        >
          {content}
        </a>
      ) : (
        <Link
          className="gift-card-link"
          href={href}
          aria-label={`Ver ${gift.name}`}
        >
          {content}
        </Link>
      )}
    </article>
  );
}
