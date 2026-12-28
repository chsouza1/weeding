"use client";

import type { Gift } from "@/lib/types";
import { compareGifts, giftMatchesQuery } from "@/lib/gift-catalog";
import { useBackendQuery } from "@/lib/use-backend-query";
import { ArrowLeft, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BackendWait } from "./BackendWait";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useEventSettings } from "./EventProvider";

function giftCountLabel(count: number, searching: boolean) {
  if (searching && count === 0) return "Nenhum presente encontrado";
  const noun = count === 1 ? "presente" : "presentes";
  if (!searching) return `${count} ${noun}`;
  return `${count} ${noun} ${count === 1 ? "encontrado" : "encontrados"}`;
}

export function GiftCatalog() {
  const { settings } = useEventSettings();
  const delivery = settings?.giftDelivery;
  const { data, waiting } = useBackendQuery<Gift[]>("public/gifts");
  const [search, setSearch] = useState("");
  const query = search.trim();
  const searching = query.length > 0;
  const gifts = useMemo(
    () => (data ?? [])
      .filter((gift) => gift.receiptType !== "LOJA_EXTERNA" && gift.category !== "DIVERTIDO")
      .sort(compareGifts),
    [data],
  );
  const externalLists = useMemo(
    () => (data ?? [])
      .filter((gift) => gift.receiptType === "LOJA_EXTERNA" && gift.category !== "DIVERTIDO")
      .sort(compareGifts),
    [data],
  );
  const visibleGifts = useMemo(
    () => gifts.filter((gift) => giftMatchesQuery(gift.name, query)),
    [gifts, query],
  );
  const visibleExternal = useMemo(
    () => externalLists.filter((gift) => giftMatchesQuery(gift.name, query)),
    [externalLists, query],
  );
  const found = visibleGifts.length + visibleExternal.length;
  const catalogIsEmpty = gifts.length === 0 && externalLists.length === 0;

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

      <section className="catalog-section catalog-section--gifts">
        {waiting ? (
          <BackendWait compact />
        ) : (
        <>
        {!catalogIsEmpty && (
          <div className="gift-finder">
            <form role="search" onSubmit={(event) => event.preventDefault()}>
              <label className="gift-finder-label" htmlFor="gift-search">Pesquisar presentes pelo nome</label>
              <Search aria-hidden="true" size={18} />
              <input
                id="gift-search"
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Qual presente você está procurando?"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {searching && (
                <button type="button" onClick={() => setSearch("")} aria-label="Limpar pesquisa">
                  <X aria-hidden="true" size={16} />
                </button>
              )}
            </form>
            <p className="gift-finder-count" role="status">{giftCountLabel(found, searching)}</p>
          </div>
        )}
        {visibleGifts.length > 0 && (
          <div className="gifts-grid gifts-grid--catalog">
            {visibleGifts.map((gift) => (
              <GiftCard gift={gift} key={gift.id} layout="catalog" />
            ))}
          </div>
        )}
        {!catalogIsEmpty && found === 0 && (
          <div className="catalog-empty">
            <h2>Não encontramos esse presente.</h2>
            <p>Tente o nome de outro jeito ou limpe a pesquisa para ver a lista inteira.</p>
            <button type="button" className="button button--secondary" onClick={() => setSearch("")}>
              Limpar pesquisa
            </button>
          </div>
        )}
        {catalogIsEmpty && (
          <div className="catalog-empty">
            <h2>A lista ainda está vazia.</h2>
            <p>Quando os presentes forem publicados, eles aparecem aqui.</p>
          </div>
        )}
        {visibleExternal.length > 0 && (
          <div id="listas-externas" className="external-gift-lists" role="region" aria-labelledby="external-lists-title">
            <div className="section-heading-row">
              <div>
                <p className="eyebrow">outras formas de presentear</p>
                <h2 id="external-lists-title">Nossas listas em lojas.</h2>
              </div>
              <p>Se preferir, escolha um presente nas nossas listas externas. A compra e o acompanhamento ficam na própria loja e não são atualizados automaticamente neste site.</p>
            </div>
            <div className="gifts-grid gifts-grid--catalog">
              {visibleExternal.map((gift) => <GiftCard gift={gift} key={gift.id} layout="catalog" />)}
            </div>
          </div>
        )}
        </>
        )}
      </section>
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
