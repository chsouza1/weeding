import { partnerStoreDetails } from "@/lib/partner-stores";
import type { Gift } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import Link from "next/link";
import { GiftDescription } from "./GiftDescription";
import { GiftPaymentDetails } from "./GiftPaymentDetails";
import { giftAvailability } from "@/lib/gift-availability";

export function GiftCard({ gift, layout = "preview" }: { gift: Gift; layout?: "preview" | "catalog" }) {
  const isExternalGift = gift.receiptType === "LOJA_EXTERNA";
  const quantity = gift.quantity ?? 1;
  const remainingQuantity = gift.remainingQuantity ?? quantity;
  const availability = giftAvailability(gift);
  const isSoldOut = availability !== "AVAILABLE";
  const unavailableLabel = availability === "RESERVED" ? "Reservado temporariamente" : "Já presenteado";
  const remainingLabel = `${remainingQuantity} ${
    remainingQuantity === 1 ? "restante" : "restantes"
  }`;
  const href = isExternalGift ? gift.externalUrl! : `/checkout/${gift.id}`;
  const store = partnerStoreDetails(gift.partnerStore);

  const content = (
    <>
      <div className={`gift-visual ${gift.imageUrl ? "" : "gift-visual--paper"}`}>
        {gift.imageUrl ? (
          <img src={gift.imageUrl} alt="" loading={layout === "catalog" ? "lazy" : undefined} decoding="async" />
        ) : (
          <span className="gift-visual-title">{gift.name}</span>
        )}
        {isSoldOut ? (
          <div className="gift-stock-badge is-sold-out">{unavailableLabel}</div>
        ) : !isExternalGift && quantity > 1 ? (
          <div className="gift-stock-badge">{remainingLabel}</div>
        ) : null}
      </div>
      <div className="gift-content">
        <h3>{gift.name}</h3>
        <GiftDescription description={gift.description} />
        {isExternalGift ? (
          <strong className="gift-store-price">Consultar preço na loja</strong>
        ) : gift.pricing ? (
          <GiftPaymentDetails pricing={gift.pricing} />
        ) : (
          <strong className="gift-store-price">{formatCurrency(Number(gift.price))}</strong>
        )}
        <div className="gift-card-footer">
          <span className={`gift-card-action ${isSoldOut ? "is-sold-out" : ""}`}>
            {isSoldOut
              ? unavailableLabel
              : isExternalGift
                ? store.action
                : "Presentear"}
          </span>
        </div>
      </div>
    </>
  );

  return (
    <article
      className={`gift-card ${layout === "catalog" ? "gift-card--catalog" : ""} ${isSoldOut ? "gift-card--sold-out" : ""}`}
      aria-label={isSoldOut ? `${gift.name}, ${unavailableLabel.toLocaleLowerCase("pt-BR")}` : undefined}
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
