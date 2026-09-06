"use client";

import { apiFetch } from "@/lib/api";
import { fallbackGifts, fallbackSettings } from "@/lib/fallback-data";
import { formatDate, normalizeTime } from "@/lib/format";
import type { Gift, GuestMessage, SiteSettings } from "@/lib/types";
import {
  ArrowDown,
  ArrowRight,
  Church,
  MapPin,
  PartyPopper,
  Quote,
} from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useState } from "react";
import { Countdown } from "./Countdown";
import { GiftCard } from "./GiftCard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { Reveal } from "@/components/motion/Reveal";

export function WeddingHome() {
  const [settings, setSettings] = useState<SiteSettings>(fallbackSettings);
  const [gifts, setGifts] = useState<Gift[]>(fallbackGifts);
  const [messages, setMessages] = useState<GuestMessage[]>([]);

  useEffect(() => {
    Promise.allSettled([
      apiFetch<SiteSettings>("public/site"),
      apiFetch<Gift[]>("public/gifts"),
      apiFetch<GuestMessage[]>("public/messages"),
    ])
      .then(([siteResult, giftResult, messageResult]) => {
        if (siteResult.status === "fulfilled") {
          setSettings(siteResult.value);
        }
        if (
          giftResult.status === "fulfilled" &&
          giftResult.value.length
        ) {
          setGifts(giftResult.value);
        }
        if (messageResult.status === "fulfilled") {
          setMessages(messageResult.value);
        }
      });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -12%", threshold: 0.08 },
    );

    root.classList.add("motion-ready");
    elements.forEach((element) => observer.observe(element));

    return () => {
      root.classList.remove("motion-ready");
      observer.disconnect();
    };
  }, []);

  const heroImage =
    settings.heroImageUrl?.trim() || "/images/country-sunset-hero.png";
  const traditionalGifts = gifts.filter(
    (gift) => (gift.category ?? "TRADICIONAL") === "TRADICIONAL",
  );

  return (
    <main className="home-page">
      <section
        className="home-hero"
        style={{ "--hero-image": `url("${heroImage}")` } as CSSProperties}
      >
        <SiteHeader light />
        <div className="hero-wash" aria-hidden="true" />
        <span className="hero-location" aria-hidden="true">Curitiba · Paraná</span>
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
        <a href="#mural" className="scroll-cue" aria-label="Conheça o nosso mural de recados">
          <span>descubra</span>
          <ArrowDown size={17} />
        </a>
      </section>

      <section className="welcome-section" data-reveal>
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

      <section className="guestbook-section" id="mural" data-reveal>
        <div
          className="guestbook-photo"
          role="img"
          aria-label="Fachada da Paróquia São Pedro do Umbará"
        />

        <div className="guestbook-content">
          <div className="guestbook-heading">
            <p className="eyebrow">mural de recados</p>
            <h2>Palavras que ficam com a gente.</h2>
            <p>
              Os carinhos deixados pelos nossos convidados ganham um lugar
              especial por aqui.
            </p>
          </div>

          {messages.length ? (
            <div className="guestbook-grid" aria-label="Recados dos convidados">
              {messages.slice(0, 3).map((message) => (
                <article
                  className="guestbook-card"
                  key={`${message.guestName}-${message.createdAt}`}
                >
                  <Quote aria-hidden="true" />
                  <blockquote>“{message.message}”</blockquote>
                  <footer>
                    <strong>{message.guestName}</strong>
                    <span>
                      {new Intl.DateTimeFormat("pt-BR", {
                        day: "2-digit",
                        month: "long",
                      }).format(new Date(message.createdAt))}
                    </span>
                  </footer>
                </article>
              ))}
            </div>
          ) : (
            <div className="guestbook-empty">
              <Quote aria-hidden="true" />
              <div>
                <h3>O primeiro recado pode ser o seu.</h3>
                <p>
                  Ao escolher um presente, você também pode deixar algumas
                  palavras para nós. Elas aparecerão aqui depois da confirmação.
                </p>
              </div>
            </div>
          )}

          <Link href="/presentes" className="guestbook-link">
            Deixar um recado <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="event-section" id="detalhes" data-reveal>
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

      <section className="gifts-preview" data-reveal>
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">com carinho</p>
            <h2>Presentes que viram memórias.</h2>
          </div>
          <p>
            Escolha um presente simbólico.
          </p>
        </div>

        <div className="gifts-grid">
          {traditionalGifts.slice(0, 3).map((gift, index) => (
            <Reveal delay={index * 90} key={gift.id}><GiftCard gift={gift} index={index} /></Reveal>
          ))}
        </div>

        <Link href="/presentes" className="text-link">
          Ver a lista completa <ArrowRight size={17} />
        </Link>
      </section>

      <section className="closing-section" data-reveal>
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
