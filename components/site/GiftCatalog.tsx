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
import { Reveal } from "@/components/motion/Reveal";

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
        <div className="gifts-grid gifts-grid--catalog">
          {gifts.map((gift, index) => (
            <Reveal delay={Math.min(index, 5) * 70} key={gift.id}><GiftCard gift={gift} index={index} /></Reveal>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
