"use client";

import { apiFetch } from "@/lib/api";
import { fallbackGifts, fallbackSettings } from "@/lib/fallback-data";
import { formatDate, normalizeTime } from "@/lib/format";
import type { Gift, SiteSettings } from "@/lib/types";
import { ArrowDown, ArrowRight, Church, MapPin, PartyPopper } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useState } from "react";
import { Countdown } from "./Countdown";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function WeddingHome() {
  const [settings, setSettings] = useState<SiteSettings>(fallbackSettings);
  const [gifts, setGifts] = useState<Gift[]>(fallbackGifts);

  useEffect(() => {
    Promise.all([
      apiFetch<SiteSettings>("public/site"),
      apiFetch<Gift[]>("public/gifts"),
    ])
      .then(([site, giftList]) => {
        setSettings(site);
        if (giftList.length) setGifts(giftList);
      })
      .catch(() => {
        // The editorial preview stays available while the API is offline.
      });
  }, []);

  const heroImage =
    settings.heroImageUrl?.trim() || "/images/wedding-table.jpg";

  return (
    <main>
      <section
        className="home-hero"
        style={{ "--hero-image": `url("${heroImage}")` } as CSSProperties}
      >
        <SiteHeader light />
        <div className="hero-grain" aria-hidden="true" />
        <div className="hero-copy">
          <p className="hero-kicker">Nós vamos nos casar</p>
          <h1>
            <span>{settings.brideName}</span>
            <i>&</i>
            <span>{settings.groomName}</span>
          </h1>
          <div className="hero-rule" />
          <p className="hero-date">10 · 04 · 2027</p>
        </div>
        <a href="#historia" className="scroll-cue" aria-label="Conheça nossa história">
          <span>descubra</span>
          <ArrowDown size={17} />
        </a>
      </section>

      <section className="welcome-section" id="historia">
        <div className="section-index">01</div>
        <div className="welcome-heading">
          <p className="eyebrow">o nosso sim</p>
          <h2>Um dia para guardar para sempre.</h2>
        </div>
        <div className="welcome-copy">
          <p>{settings.welcomeMessage}</p>
          <span className="signature">A & C</span>
        </div>
      </section>

      <section className="story-section">
        <div className="story-image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/wedding-detail.jpg"
            alt="Mesa de casamento com velas e folhagens"
          />
          <div className="story-image-caption">amor nos detalhes</div>
        </div>
        <div className="story-copy">
          <p className="eyebrow">a nossa história</p>
          <h2>Foi sem pressa.<br />Foi para sempre.</h2>
          <p>{settings.coupleStory}</p>
          <div className="ornament" aria-hidden="true">
            <span />
            <i>✦</i>
            <span />
          </div>
        </div>
      </section>

      <section className="event-section" id="detalhes">
        <div className="event-intro">
          <p className="eyebrow">reserve esta data</p>
          <h2>{formatDate(settings.eventDate)}</h2>
          <p>
            Esperamos você para viver cada instante deste dia tão esperado.
          </p>
        </div>

        <div className="event-grid">
          <article>
            <span className="event-icon"><Church /></span>
            <p className="eyebrow">cerimônia</p>
            <h3>{normalizeTime(settings.eventTime)}</h3>
            <p>{settings.ceremonyLocation}</p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.ceremonyLocation)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={15} /> Ver no mapa
            </a>
          </article>
          <div className="event-date-seal" aria-label="10 de abril de 2027">
            <span>ABR</span>
            <strong>10</strong>
            <small>2027</small>
          </div>
          <article>
            <span className="event-icon"><PartyPopper /></span>
            <p className="eyebrow">recepção</p>
            <h3>Após a cerimônia</h3>
            <p>{settings.receptionLocation}</p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.receptionLocation)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={15} /> Ver no mapa
            </a>
          </article>
        </div>

        <Countdown
          eventDate={settings.eventDate}
          eventTime={normalizeTime(settings.eventTime)}
        />
        {settings.notices && <p className="event-note">{settings.notices}</p>}
      </section>

      <section className="gifts-preview">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">com carinho</p>
            <h2>Presentes que viram memórias.</h2>
          </div>
          <p>
            Escolha um presente simbólico. O valor é enviado com segurança por
            Pix e ajuda a construir o nosso começo.
          </p>
        </div>

        <div className="gifts-grid">
          {gifts.slice(0, 3).map((gift, index) => (
            <GiftCard gift={gift} index={index} key={gift.id} />
          ))}
        </div>

        <Link href="/presentes" className="text-link">
          Ver a lista completa <ArrowRight size={17} />
        </Link>
      </section>

      <section className="closing-section">
        <p className="eyebrow">10 de abril de 2027</p>
        <h2>
          Celebre <i>com a gente.</i>
        </h2>
        <p>
          A melhor parte da nossa história é poder dividir este momento com
          pessoas especiais como você.
        </p>
        <Link href="/presentes" className="button button--light">
          Escolher um presente <ArrowRight size={17} />
        </Link>
      </section>

      <SiteFooter />
    </main>
  );
}
