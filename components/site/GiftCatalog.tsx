"use client";

import type { Gift } from "@/lib/types";
import { useBackendQuery } from "@/lib/use-backend-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { BackendWait } from "./BackendWait";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useEventSettings } from "./EventProvider";
import { Reveal } from "@/components/motion/Reveal";

export function GiftCatalog() {
  const { settings } = useEventSettings();
  const delivery = settings?.giftDelivery;
  const { data, waiting } = useBackendQuery<Gift[]>("public/gifts");
  const gifts = (data ?? []).filter(
    (gift) => gift.receiptType !== "LOJA_EXTERNA" && gift.category !== "DIVERTIDO",
  );
  const externalLists = (data ?? []).filter(
    (gift) => gift.receiptType === "LOJA_EXTERNA" && gift.category !== "DIVERTIDO",
  );

  return (
    <main className="inner-page">
      <SiteHeader />
      <section className="page-hero page-hero--gifts">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} /> Voltar para o início
        </Link>
        <div>
          <p className="script gifts-script">com carinho</p>
          <h1>Presentes</h1>
          <p>
            A presença de vocês já é o nosso maior presente. Se quiserem
            contribuir com a nossa casa, escolham um presente simbólico abaixo.
            Receberemos sua contribuição por Pix ou cartão para montar nosso lar com carinho.
            Você também pode escolher uma das nossas listas em lojas, mais abaixo.
          </p>
        </div>
      </section>

      <section className="catalog-section">
        {waiting ? (
          <BackendWait compact />
        ) : (
        <>
        {gifts.length ? (
          <div className="gifts-grid gifts-grid--catalog">
            {gifts.map((gift, index) => (
              <Reveal delay={Math.min(index, 5) * 70} key={gift.id}>
                <GiftCard gift={gift} />
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="catalog-empty">
            <h2>A lista ainda está vazia.</h2>
            <p>Quando os presentes forem publicados, eles aparecem aqui.</p>
          </div>
        )}
        </>
        )}
      </section>
      {externalLists.length > 0 && (
        <section id="listas-externas" className="catalog-section" aria-labelledby="external-lists-title">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">outras formas de presentear</p>
              <h2 id="external-lists-title">Nossas listas em lojas.</h2>
            </div>
            <p>Se preferir, escolha um presente nas nossas listas externas. A compra e o acompanhamento ficam na própria loja e não são atualizados automaticamente neste site.</p>
          </div>
          <div className="gifts-grid gifts-grid--catalog">
            {externalLists.map((gift) => <GiftCard gift={gift} key={gift.id} />)}
          </div>
        </section>
      )}
      {delivery?.enabled && (
        <section className="gift-delivery" aria-labelledby="gift-delivery-title">
          <h2 id="gift-delivery-title">{delivery.title}</h2>
          <p>{delivery.message}</p>
          <address>
            <strong>{delivery.recipient}</strong>
            <span>{delivery.address}</span>
          </address>
        </section>
      )}
      <SiteFooter />
    </main>
  );
}
