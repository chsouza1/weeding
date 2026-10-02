import type { Gift } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import Link from "next/link";
import { GiftDescription } from "./GiftDescription";

export function GiftCard({ gift }: { gift: Gift }) {
  const quantity = gift.quantity ?? 1;
  const remainingQuantity = gift.remainingQuantity ?? quantity;
  const isSoldOut =
    Boolean(gift.soldOut ?? gift.gifted) || remainingQuantity <= 0;
  const remainingLabel = `${remainingQuantity} ${
    remainingQuantity === 1 ? "restante" : "restantes"
  }`;
  const isExternalGift =
    gift.receiptType === "LOJA_EXTERNA" && Boolean(gift.externalUrl);
  const href = isExternalGift ? gift.externalUrl! : `/checkout/${gift.id}`;
  const storeName =
    gift.partnerStore === "MAGAZINE_LUIZA"
      ? "Magalu"
      : gift.partnerStore === "CAMICADO"
        ? "Camicado"
        : gift.partnerStore === "HAVAN"
          ? "Havan"
          : "a loja";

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
        ) : quantity > 1 ? (
          <div className="gift-stock-badge">{remainingLabel}</div>
        ) : null}
      </div>
      <div className="gift-content">
        <h3>{gift.name}</h3>
        <GiftDescription description={gift.description} />
        <div className="gift-card-footer">
          <strong>{formatCurrency(Number(gift.price))}</strong>
          <span className={`gift-card-action ${isSoldOut ? "is-sold-out" : ""}`}>
            {isSoldOut
              ? "Já presenteado"
              : isExternalGift
                ? `Ver na ${storeName}`
                : "Presentear"}
          </span>
        </div>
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
          aria-label={`Ver ${gift.name} em ${storeName}`}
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
