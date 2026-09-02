import type { Gift } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import {
  BedDouble,
  Coffee,
  CookingPot,
  ExternalLink,
  House,
  Plane,
  Refrigerator,
  Sofa,
} from "lucide-react";
import Link from "next/link";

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
  return (
    <article className="gift-card">
      <div className={`gift-visual gift-visual--${(index % 4) + 1}`}>
        {gift.imageUrl ? (
          <img src={gift.imageUrl} alt="" />
        ) : (
          giftIcon(gift.name)
        )}
        <span>{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div className="gift-content">
        <p className="eyebrow">presentes</p>
        <h3>{gift.name}</h3>
        <p>{gift.description}</p>
        <div className="gift-card-footer">
          <strong>{formatCurrency(Number(gift.price))}</strong>
          {gift.receiptType === "LOJA_EXTERNA" && gift.externalUrl ? (
            <a href={gift.externalUrl} target="_blank" rel="noopener noreferrer">
              Ir para {gift.partnerStore === "MAGAZINE_LUIZA" ? "Magalu" : gift.partnerStore === "CAMICADO" ? "Camicado" : gift.partnerStore === "HAVAN" ? "Havan" : "a loja"} <ExternalLink size={13} />
            </a>
          ) : (
            <Link href={`/checkout/${gift.id}`}>Presentear via PIX</Link>
          )}
        </div>
      </div>
    </article>
  );
}
