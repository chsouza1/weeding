"use client";

import { Reveal } from "@/components/motion/Reveal";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { apiFetch } from "@/lib/api";
import type { GuestMessage } from "@/lib/types";
import { ArrowLeft, ArrowRight, Heart, Quote } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

const formatMessageDate = (date: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(date));

export function GuestbookExperience() {
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<GuestMessage[]>("public/messages")
      .then(setMessages)
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="inner-page guestbook-page">
      <SiteHeader />

      <section className="page-hero page-hero--guestbook">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} /> Voltar para o início
        </Link>
        <div>
          <p className="eyebrow">mural de recados</p>
          <h1>Palavras que ficam com a gente.</h1>
          <p>
            Um cantinho só para guardar o carinho de quem faz parte da nossa
            história.
          </p>
        </div>
        <Quote className="page-hero-icon" strokeWidth={1} />
      </section>

      <section className="guestbook-page-content">
        <div className="guestbook-page-heading">
          <div>
            <p className="eyebrow">com amor, para sempre</p>
            <h2>Recados dos nossos convidados</h2>
          </div>
          {!loading && messages.length > 0 && (
            <span>
              {messages.length} {messages.length === 1 ? "recado" : "recados"}
            </span>
          )}
        </div>

        {loading ? (
          <div className="guestbook-page-loading" aria-live="polite">
            Carregando os recados…
          </div>
        ) : messages.length ? (
          <div className="guestbook-page-grid" aria-label="Recados dos convidados">
            {messages.map((message, index) => (
              <Reveal
                delay={Math.min(index, 5) * 70}
                key={`${message.guestName}-${message.createdAt}`}
              >
                <SpotlightCard
                  className="guestbook-card guestbook-page-card"
                  spotlightColor="rgba(173, 141, 93, 0.2)"
                >
                  <Quote aria-hidden="true" />
                  <blockquote>“{message.message}”</blockquote>
                  <footer>
                    <strong>{message.guestName}</strong>
                    <span>{formatMessageDate(message.createdAt)}</span>
                  </footer>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="guestbook-page-empty">
            <Quote aria-hidden="true" />
            <h2>O primeiro recado pode ser o seu.</h2>
            <p>
              Ao escolher um presente, você também pode deixar algumas
              palavras para nós. Elas aparecerão aqui depois da confirmação.
            </p>
          </div>
        )}

        <div className="guestbook-page-cta">
          <Heart aria-hidden="true" />
          <div>
            <p className="eyebrow">deixe seu carinho</p>
            <h2>Quer escrever para a gente?</h2>
            <p>
              Escolha um presente simbólico e deixe seu recado durante o
              pagamento.
            </p>
          </div>
          <Link href="/presentes" className="button">
            Ver presentes <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
