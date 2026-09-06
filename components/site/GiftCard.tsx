import type { Gift } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import {
  BedDouble,
  Coffee,
  CheckCircle2,
  CookingPot,
  ExternalLink,
  House,
  Plane,
  Refrigerator,
  Sofa,
} from "lucide-react";
import Link from "next/link";
import { GiftDescription } from "./GiftDescription";

const giftIcon = (name: string) => {
  const normalized = name.toLowerCase();
  const props = { "aria-hidden": true as const };
  if (normalized.includes("geladeira")) return <Refrigerator {...props} />;
  if (normalized.includes("mel") || normalized.includes("viagem"))
    return <Plane {...props} />;
  if (normalized.includes("café")) return <Coffee {...props} />;
  if (normalized.includes("sofá") || normalized.includes("filme"))
    return <Sofa {...props} />;
  if (normalized.includes("jantar")) return <CookingPot {...props} />;
  if (normalized.includes("quarto")) return <BedDouble {...props} />;
  return <House {...props} />;
};

export function GiftCard({ gift, index = 0 }: { gift: Gift; index?: number }) {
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
      <div className={`gift-visual gift-visual--${(index % 4) + 1}`}>
        {gift.imageUrl ? <img src={gift.imageUrl} alt="" /> : giftIcon(gift.name)}
        <span className="gift-number">{String(index + 1).padStart(2, "0")}</span>
        {isSoldOut ? (
          <div className="gift-stock-badge is-sold-out">
            <CheckCircle2 aria-hidden="true" /> Já presenteado
          </div>
        ) : quantity > 1 ? (
          <div className="gift-stock-badge">{remainingLabel}</div>
        ) : null}
      </div>
      <div className="gift-content">
        <p className="eyebrow">presentes</p>
        <h3>{gift.name}</h3>
        <GiftDescription description={gift.description} />
        <div className="gift-card-footer">
          <strong>{formatCurrency(Number(gift.price))}</strong>
          <span className={`gift-card-action ${isSoldOut ? "is-sold-out" : ""}`}>
            {isSoldOut ? (
              <>
                <CheckCircle2 size={13} aria-hidden="true" /> Já presenteado
              </>
            ) : isExternalGift ? (
              <>
                Ir para {storeName} <ExternalLink size={13} />
              </>
            ) : (
              "Ver presente e pagar"
            )}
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
          aria-label={`Ver detalhes e formas de pagamento de ${gift.name}`}
        >
          {content}
        </Link>
      )}
    </article>
  );
}
