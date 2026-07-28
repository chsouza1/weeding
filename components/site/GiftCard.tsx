import type { Gift } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import {
  BedDouble,
  Coffee,
  CookingPot,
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
          // Cloudinary owns runtime gift imagery; a plain img avoids hostname coupling.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={gift.imageUrl} alt="" />
        ) : (
          giftIcon(gift.name)
        )}
        <span>{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div className="gift-content">
        <p className="eyebrow">presente simbólico</p>
        <h3>{gift.name}</h3>
        <p>{gift.description}</p>
        <div className="gift-card-footer">
          <strong>{formatCurrency(Number(gift.price))}</strong>
          <Link href={`/checkout/${gift.id}`}>Presentear</Link>
        </div>
      </div>
    </article>
  );
}
