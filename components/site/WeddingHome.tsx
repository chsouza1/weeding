"use client";

import { Reveal } from "@/components/motion/Reveal";
import { apiFetch } from "@/lib/api";
import { fallbackGifts, fallbackSettings } from "@/lib/fallback-data";
import { formatDate, normalizeTime } from "@/lib/format";
import type { Gift, GuestMessage, SiteSettings } from "@/lib/types";
import {
  ArrowDown,
  CalendarDays,
  Check,
  Gift as GiftIcon,
  MapPin,
  MessageCircleHeart,
  Quote,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Countdown } from "./Countdown";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";

function BotanicalBranch({ side }: { side: "left" | "right" }) {
  return (
    <svg
      className={`golden-botanical golden-botanical--${side}`}
      viewBox="0 0 250 240"
      aria-hidden="true"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M12 232C57 192 67 142 105 102C132 73 169 52 236 30" />
        <path d="M54 190C35 164 36 138 55 112C72 138 71 164 54 190Z" />
        <path d="M79 153C64 124 70 98 92 75C104 105 98 131 79 153Z" />
        <path d="M110 114C101 85 111 61 136 43C141 73 132 97 110 114Z" />
        <path d="M131 91C151 64 174 57 203 64C184 89 159 98 131 91Z" />
        <path d="M91 137C118 121 144 123 169 140C141 154 115 153 91 137Z" />
        <path d="M55 181C79 168 101 172 121 190C95 201 73 198 55 181Z" />
        <path d="M164 58C178 34 198 24 224 27C211 49 190 60 164 58Z" />
        <path d="M17 225C42 218 63 223 80 242" />
      </g>
    </svg>
  );
}

export function WeddingHome() {
  const [settings, setSettings] = useState<SiteSettings>(fallbackSettings);
  const [gifts, setGifts] = useState<Gift[]>(fallbackGifts);
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [coverVisible, setCoverVisible] = useState(true);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      apiFetch<SiteSettings>("public/site"),
      apiFetch<Gift[]>("public/gifts"),
      apiFetch<GuestMessage[]>("public/messages"),
    ]).then(([siteResult, giftResult, messageResult]) => {
      if (siteResult.status === "fulfilled") setSettings(siteResult.value);
      if (giftResult.status === "fulfilled" && giftResult.value.length) {
        setGifts(giftResult.value);
      }
      if (messageResult.status === "fulfilled") setMessages(messageResult.value);
    });
  }, []);

  useEffect(() => {
    if (!coverVisible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [coverVisible]);

  function openInvitation() {
    if (opening) return;
    setOpening(true);
    const transitionDelay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 30
      : 1050;
    window.setTimeout(() => {
      setCoverVisible(false);
      window.scrollTo({ top: 0, behavior: "auto" });
    }, transitionDelay);
  }

  const portraitImage =
    settings.heroImageUrl?.trim() || "/images/country-sunset-hero.png";
  const eventTime = normalizeTime(settings.eventTime);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.ceremonyLocation)}`;

  return (
    <main className="classic-wedding-home">
      {coverVisible && (
        <section
          className={`wedding-envelope-cover ${opening ? "is-opening" : ""}`}
          aria-label="Abertura do convite de casamento"
        >
          <div className="embossed-leaf embossed-leaf--one" aria-hidden="true" />
          <div className="embossed-leaf embossed-leaf--two" aria-hidden="true" />
          <div className="cover-envelope" aria-hidden="true">
            <span className="cover-envelope-shadow" />
            <span className="cover-envelope-flap" />
          </div>
          <button
            className="wax-seal-button"
            type="button"
            onClick={openInvitation}
            aria-label="Clique para abrir o convite"
          >
            <span className="wax-seal">
              <span>A</span>
              <i>C</i>
            </span>
            <span className="seal-ribbon">Clique aqui<br />para abrir</span>
          </button>
        </section>
      )}

      <div className="invitation-background">
        <article className="invitation-card" id="convite">
          <section
            className="invitation-photo"
            style={{ backgroundImage: `url("${portraitImage}")` }}
            role="img"
            aria-label={`${settings.brideName} e ${settings.groomName}`}
          >
            <span className="photo-fade" />
          </section>

          <section className="invitation-main-copy">
            <p className="invitation-kicker">Nós vamos nos casar</p>
            <div className="classic-monogram" aria-hidden="true">
              <span>A</span><i>C</i>
            </div>
            <blockquote>“Para dividir e amar, de hoje até o fim.”</blockquote>
            <div className="tiny-ornament" aria-hidden="true"><span>✦</span></div>
            <p className="blessing">Com a bênção de Deus e de nossas famílias</p>
            <h1>
              <span>{settings.brideName}</span>
              <i>e</i>
              <span>{settings.groomName}</span>
            </h1>
            <p className="invitation-line">Convidam para a cerimônia do seu casamento</p>
            <p className="invitation-date">{formatDate(settings.eventDate)}</p>
            <p className="invitation-time">às {eventTime}</p>
            <div className="location-copy">
              <strong>Local</strong>
              <span>{settings.ceremonyLocation}</span>
              <small>Recepção em {settings.receptionLocation}</small>
            </div>

            <p className="action-instruction">Toque nos ícones para abrir</p>
            <nav className="invitation-actions" aria-label="Atalhos do convite">
              <a href={mapsUrl} target="_blank" rel="noreferrer">
                <span><MapPin /></span>
                <small>Localização</small>
              </a>
              <Link href="/rsvp">
                <span><Check /></span>
                <small>Confirmar presença</small>
              </Link>
              <Link href="/presentes">
                <span><GiftIcon /></span>
                <small>Lista de presentes</small>
              </Link>
            </nav>

            <BotanicalBranch side="left" />
            <BotanicalBranch side="right" />
            <a className="continue-cue" href="#detalhes">
              <span>Continue para ver os detalhes</span>
              <ArrowDown />
            </a>
          </section>
        </article>

        <section
          className="classic-details"
          id="detalhes"
          aria-label="Detalhes do casamento na Paróquia São Pedro do Umbará"
        >
          <p className="classic-overline">O nosso grande dia</p>
          <h2>Um encontro para guardar <i>para sempre.</i></h2>
          <p>{settings.welcomeMessage}</p>

          <div className="classic-detail-grid">
            <article>
              <CalendarDays />
              <span>Quando</span>
              <strong>{formatDate(settings.eventDate)}</strong>
              <small>{eventTime}</small>
            </article>
            <article>
              <MapPin />
              <span>Onde</span>
              <strong>{settings.ceremonyLocation}</strong>
              <small>{settings.receptionLocation}</small>
            </article>
          </div>

          <Countdown eventDate={settings.eventDate} eventTime={eventTime} />
          {settings.notices && <p className="classic-note">{settings.notices}</p>}
        </section>

        <section className="classic-mural" id="mural">
          <div className="classic-section-heading">
            <MessageCircleHeart />
            <p className="classic-overline">Mural de recados</p>
            <h2>Palavras que ficam com a gente.</h2>
          </div>

          {messages.length ? (
            <div className="classic-message-grid">
              {messages.slice(0, 3).map((message) => (
                <article key={`${message.guestName}-${message.createdAt}`}>
                  <Quote />
                  <blockquote>“{message.message}”</blockquote>
                  <strong>{message.guestName}</strong>
                </article>
              ))}
            </div>
          ) : (
            <div className="classic-empty-message">
              <Quote />
              <p>O primeiro recado pode ser o seu.</p>
              <span>Ao escolher um presente, você também pode deixar algumas palavras para nós.</span>
            </div>
          )}

          <Link href="/presentes" className="classic-outline-button">
            Deixar um recado
          </Link>
        </section>

        <section className="classic-gifts">
          <div className="classic-section-heading">
            <GiftIcon />
            <p className="classic-overline">Com carinho</p>
            <h2>Presentes que viram memórias.</h2>
            <p>Escolha um presente simbólico para fazer parte da nossa história.</p>
          </div>
          <div className="gifts-grid classic-gifts-grid">
            {gifts.slice(0, 3).map((gift, index) => (
              <Reveal delay={index * 90} key={gift.id}>
                <GiftCard gift={gift} index={index} />
              </Reveal>
            ))}
          </div>
          <Link href="/presentes" className="classic-gold-button">
            Ver a lista completa
          </Link>
        </section>

        <section className="classic-closing">
          <div className="classic-monogram classic-monogram--small" aria-hidden="true">
            <span>A</span><i>C</i>
          </div>
          <p>Esperamos você para celebrar conosco.</p>
          <strong>{settings.brideName} e {settings.groomName}</strong>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}
