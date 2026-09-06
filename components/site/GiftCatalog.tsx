"use client";

import { apiFetch } from "@/lib/api";
import { fallbackGifts } from "@/lib/fallback-data";
import type { Gift } from "@/lib/types";
import { ArrowLeft, Gift as GiftIcon, Heart, PartyPopper } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { Reveal } from "@/components/motion/Reveal";

export function GiftCatalog() {
  const [gifts, setGifts] = useState<Gift[]>(fallbackGifts);
  const [usingPreview, setUsingPreview] = useState(true);
  const [activeCategory, setActiveCategory] = useState<Gift["category"]>(
    "TRADICIONAL",
  );

  useEffect(() => {
    apiFetch<Gift[]>("public/gifts")
      .then((data) => {
        if (data.length) {
          setGifts(data);
          setUsingPreview(false);
        }
      })
      .catch(() => setUsingPreview(true));
  }, []);

  const traditionalGifts = gifts.filter(
    (gift) => (gift.category ?? "TRADICIONAL") === "TRADICIONAL",
  );
  const funGifts = gifts.filter((gift) => gift.category === "DIVERTIDO");
  const visibleGifts =
    activeCategory === "DIVERTIDO" ? funGifts : traditionalGifts;

  return (
    <main className="inner-page">
      <SiteHeader />
      <section className="page-hero page-hero--gifts">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} /> Voltar para o início
        </Link>
        <div>
          <p className="eyebrow">lista de presentes</p>
          <h1>O melhor presente é ter você por perto.</h1>
          <p>
            Mas, se quiser contribuir com o nosso começo, escolha uma das
            lembrancinhas abaixo.
          </p>
        </div>
        <Heart className="page-hero-icon" strokeWidth={1} />
      </section>

      <section className="catalog-section">
        {usingPreview && (
          <div className="preview-note">
            Prévia do catálogo
          </div>
        )}
        <div className="catalog-tabs" aria-label="Categorias de presentes">
          <button
            type="button"
            className={activeCategory === "TRADICIONAL" ? "is-active" : ""}
            aria-pressed={activeCategory === "TRADICIONAL"}
            onClick={() => setActiveCategory("TRADICIONAL")}
          >
            <GiftIcon aria-hidden="true" />
            <span>
              <strong>Lista de presentes</strong>
              <small>Opções clássicas para o nosso lar</small>
            </span>
            <b>{traditionalGifts.length}</b>
          </button>
          <button
            type="button"
            className={activeCategory === "DIVERTIDO" ? "is-active" : ""}
            aria-pressed={activeCategory === "DIVERTIDO"}
            onClick={() => setActiveCategory("DIVERTIDO")}
          >
            <PartyPopper aria-hidden="true" />
            <span>
              <strong>Presentes divertidos</strong>
              <small>Brincadeiras para entrar no clima</small>
            </span>
            <b>{funGifts.length}</b>
          </button>
        </div>
        {visibleGifts.length ? (
          <div className="gifts-grid gifts-grid--catalog">
            {visibleGifts.map((gift, index) => (
              <Reveal delay={Math.min(index, 5) * 70} key={gift.id}>
                <GiftCard gift={gift} index={index} />
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="catalog-empty">
            <PartyPopper aria-hidden="true" />
            <h2>Os presentes divertidos estão chegando.</h2>
            <p>Em breve teremos algumas ideias bem-humoradas por aqui.</p>
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  );
}
