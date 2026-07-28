"use client";

import { apiFetch } from "@/lib/api";
import { fallbackGifts } from "@/lib/fallback-data";
import type { Gift } from "@/lib/types";
import { ArrowLeft, Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function GiftCatalog() {
  const [gifts, setGifts] = useState<Gift[]>(fallbackGifts);
  const [usingPreview, setUsingPreview] = useState(true);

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
            lembranças abaixo. Cada item é simbólico e o pagamento é feito por
            Pix.
          </p>
        </div>
        <Heart className="page-hero-icon" strokeWidth={1} />
      </section>

      <section className="catalog-section">
        {usingPreview && (
          <div className="preview-note">
            Prévia do catálogo — conecte o backend para carregar os presentes
            cadastrados no painel.
          </div>
        )}
        <div className="gifts-grid gifts-grid--catalog">
          {gifts.map((gift, index) => (
            <GiftCard gift={gift} index={index} key={gift.id} />
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
