"use client";

import { mapUrl, coupleNames } from "@/lib/event-settings";
import { useEventSettings } from "./EventProvider";
import { formatDate, normalizeTime } from "@/lib/format";
import type { Gift } from "@/lib/types";
import { useBackendQuery } from "@/lib/use-backend-query";
import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BackendWait } from "./BackendWait";
import { Countdown } from "./Countdown";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { Reveal } from "@/components/motion/Reveal";

const STORY_PLACEHOLDER = "Nossa história será contada aqui.";

export function WeddingHome() {
  const { settings } = useEventSettings();
  const { data: gifts, waiting: giftsWaiting } = useBackendQuery<Gift[]>("public/gifts");

  const heroImage = settings?.heroImageUrl?.trim() || "";
  const welcomeImage = settings?.welcomeImageUrl?.trim() || "";
  const closingImage = settings?.closingImageUrl?.trim() || "";
  const [heroSize, setHeroSize] = useState<{ src: string; portrait: boolean } | null>(null);
  const portraitHero = heroSize?.src === heroImage && heroSize.portrait;
  const story = settings?.coupleStory?.trim() ?? "";
  const showStory = story.length > 0 && story !== STORY_PLACEHOLDER;
  const traditionalGifts = (gifts ?? []).filter(
    (gift) => (gift.category ?? "TRADICIONAL") === "TRADICIONAL",
  );
  const initials = settings
    ? `${settings.brideName.charAt(0)} E ${settings.groomName.charAt(0)}`
    : "";
  const detailsWaiting = !settings;

  return (
    <main>
      <SiteHeader />
      <section
        className={`home-hero ${heroImage ? (portraitHero ? "home-hero--portrait" : "") : "home-hero--paper"}`}
      >
        {heroImage && (
          // A imagem mantém a proporção original; o enquadramento depende da orientação.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="hero-photo"
            src={heroImage}
            alt={coupleNames(settings)}
            fetchPriority="high"
            onLoad={(event) => {
              const image = event.currentTarget;
              setHeroSize({ src: heroImage, portrait: image.naturalHeight > image.naturalWidth });
            }}
          />
        )}
        {heroImage && <div className="hero-wash" aria-hidden="true" />}
        <div className="hero-copy">
          {!heroImage && (
            <img
              className="hero-monogram"
              src="/images/casorio-monogram.png"
              alt=""
            />
          )}
          <p className="hero-kicker">Nós vamos nos casar</p>
          {detailsWaiting ? (
            <BackendWait compact />
          ) : (
            <h1>
              <span>{settings.brideName}</span>
              <i>E</i>
              <span>{settings.groomName}</span>
            </h1>
          )}
          <div className="hero-rule" />
          <p className="hero-date">{settings ? settings.eventDate.split("-").reverse().join(" · ") : ""}</p>
        </div>
        <a href="#detalhes" className="scroll-cue" aria-label="Ver o dia do casamento">
          <span>o grande dia</span>
          <ArrowDown size={17} />
        </a>
      </section>

      <section className={`host-letter${welcomeImage ? " host-letter--photo" : ""}`} aria-label="Recado dos noivos">
        {welcomeImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="host-letter-photo" src={welcomeImage} alt={coupleNames(settings)} loading="lazy" />
        )}
        <div className="host-letter-copy">
          <p>
            Criamos esse site para compartilhar com vocês os detalhes da
            organização do nosso casamento. Estamos muito felizes e contamos com
            a presença de todos no nosso grande dia!
          </p>
          <p>
            Ah, é importante também confirmar sua presença. Para isto contamos
            com sua ajuda clicando no menu{" "}
            <Link href="/rsvp">“Confirme sua Presença”</Link>.
          </p>
          <p>
            Para nos presentear, escolha qualquer item da{" "}
            <Link href="/presentes">Lista de Casamento</Link>, seja um item de
            algum dos sites disponíveis aqui. Fiquem à vontade!
          </p>
          <p>Aguardamos vocês no nosso grande dia!</p>
          <p className="signature">{coupleNames(settings)}</p>
        </div>
      </section>

      <section className="welcome-section">
        <div className="welcome-heading">
          <p className="eyebrow">para você</p>
          <h2>O nosso casamento.</h2>
        </div>
        {!detailsWaiting && (
          <div className="welcome-copy">
            <p>{settings.welcomeMessage}</p>
            <span className="signature">{initials}</span>
          </div>
        )}
      </section>

      {showStory && (
        <section className="story-section">
          <p className="eyebrow">a nossa história</p>
          <p>{story}</p>
        </section>
      )}

      <section className="event-section" id="detalhes">
        <div className="event-intro">
          <p className="eyebrow">o grande dia</p>
          {!detailsWaiting && (
            <>
              <h2>{formatDate(settings.eventDate)}</h2>
              <p>
                Cerimônia às {normalizeTime(settings.eventTime)}, na{" "}
                {settings.ceremonyLocation}. A festa segue em{" "}
                {settings.receptionLocation}.
              </p>
            </>
          )}
        </div>

        <div className="event-showcase">
          <div
            className="event-photo"
            role="img"
            aria-label={settings?.ceremonyLocation ?? "Local da cerimônia"}
          >
            {!detailsWaiting && <span>{settings.ceremonyLocation}</span>}
          </div>

          <div className="event-details">
            {settings && <div className="event-date-seal" aria-label={formatDate(settings.eventDate)}>
              <span>{new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(`${settings.eventDate}T12:00:00`)).toUpperCase()}</span>
              <strong>{settings.eventDate.slice(8, 10)}</strong>
              <small>{settings.eventDate.slice(0, 4)}</small>
            </div>}

            {!detailsWaiting && (
              <div className="event-grid">
                <article className="event-card">
                  <p className="eyebrow">Cerimônia</p>
                  <h3>{normalizeTime(settings.eventTime)}</h3>
                  <p>{settings.ceremonyLocation}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.ceremonyLocation)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver no mapa
                  </a>
                </article>
                <article className="event-card">
                  <p className="eyebrow">Recepção</p>
                  <h3>Após a cerimônia</h3>
                  <p>{settings.receptionLocation}</p>
                  <a href={mapUrl(settings.receptionLocation)} target="_blank" rel="noreferrer">
                    Ver no mapa
                  </a>
                </article>
              </div>
            )}
          </div>
        </div>

        {!detailsWaiting && (
          <Countdown
            eventDate={settings.eventDate}
            eventTime={normalizeTime(settings.eventTime)}
          />
        )}
        {!detailsWaiting && settings.notices && <p className="event-note">{settings.notices}</p>}
      </section>

      <section className="gifts-preview">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">se quiser</p>
            <h2>Um presente para a nossa casa.</h2>
          </div>
          <p>
            A lista é simbólica. O que mais importa é ter você lá.
          </p>
        </div>

        {giftsWaiting || !gifts ? (
          <BackendWait compact />
        ) : (
          <div className="gifts-grid">
            {traditionalGifts.slice(0, 3).map((gift, index) => (
              <Reveal delay={index * 90} key={gift.id}><GiftCard gift={gift} /></Reveal>
            ))}
          </div>
        )}

        <Link href="/presentes" className="text-link">
          Ver a lista completa <ArrowRight size={17} />
        </Link>
      </section>

      <section className={`closing-section${closingImage ? " closing-section--photo" : ""}`}>
        {closingImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="closing-photo" src={closingImage} alt={coupleNames(settings)} loading="lazy" />
        )}
        <p className="eyebrow">{settings ? formatDate(settings.eventDate) : ""}</p>
        <h2>
          Esperamos <i>você.</i>
        </h2>
        {!detailsWaiting && (
          <p>
            A cerimônia começa às {normalizeTime(settings.eventTime)}, na{" "}
            {settings.ceremonyLocation}. Confirme sua presença para a gente
            guardar o seu lugar.
          </p>
        )}
        <Link href="/rsvp" className="button">
          Confirmar presença
        </Link>
      </section>

      <SiteFooter />
    </main>
  );
}
