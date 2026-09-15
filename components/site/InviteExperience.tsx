"use client";

import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { apiFetch } from "@/lib/api";
import { fallbackSettings } from "@/lib/fallback-data";
import { formatDate, normalizeTime } from "@/lib/format";
import type { RsvpGuest, SiteSettings } from "@/lib/types";
import {
  ArrowLeft,
  Church,
  LoaderCircle,
  MapPin,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { InteractiveEnvelope } from "./InteractiveEnvelope";
import { InvitationDetails } from "./InvitationDetails";

export function InviteExperience() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [guest, setGuest] = useState<RsvpGuest | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(fallbackSettings);
  const [attending, setAttending] = useState(true);
  const [companions, setCompanions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [invitationUnlocked, setInvitationUnlocked] = useState(false);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);

  useEffect(() => {
    const storedCode =
      window.sessionStorage.getItem("wedding_invite_code") ?? "";

    if (!storedCode) {
      router.replace("/rsvp");
      return;
    }

    window.queueMicrotask(() => setCode(storedCode));

    Promise.all([
      apiFetch<RsvpGuest>("rsvp/validar-codigo", {
        method: "POST",
        body: JSON.stringify({ code: storedCode }),
      }),
      apiFetch<SiteSettings>("public/site").catch(() => fallbackSettings),
    ])
      .then(([guestData, siteData]) => {
        setGuest(guestData);
        setSettings(siteData);
        setCompanions(guestData.confirmedCompanions);
        setAttending(guestData.status !== "RECUSADO");
        setInvitationUnlocked(guestData.status !== "PENDENTE");
      })
      .catch(() => {
        window.sessionStorage.removeItem("wedding_invite_code");
        router.replace("/rsvp");
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const data = await apiFetch<RsvpGuest>("rsvp/confirmar", {
        method: "PUT",
        body: JSON.stringify({
          code,
          attending,
          companions: attending ? companions : 0,
        }),
      });
      setGuest(data);
      setAttending(data.status !== "RECUSADO");
      setCompanions(data.confirmedCompanions);
      setEnvelopeOpen(false);
      setInvitationUnlocked(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível confirmar.",
      );
    } finally {
      setSaving(false);
    }
  }

  function changeResponse() {
    setEnvelopeOpen(false);
    setInvitationUnlocked(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (loading || !guest) {
    return (
      <main className="invite-loading">
        <LoaderCircle className="spin" />
        <p>Preparando seu convite...</p>
      </main>
    );
  }

  if (!invitationUnlocked) {
    return (
      <main className="invite-page invite-confirmation-page">
        <nav className="invite-nav invite-nav--confirmation" aria-label="Navegação">
          <Link href="/">
            <ArrowLeft /> Site dos noivos
          </Link>
          <ThemeToggle />
        </nav>

        <section className="invite-module rsvp-module rsvp-module--gate" id="rsvp">
          <p className="eyebrow">confirmação de presença</p>
          <h1>Você celebra com a gente?</h1>
          <p className="rsvp-guest-name">Este convite é especial para <strong>{guest.name}</strong>.</p>

          <form onSubmit={confirm}>
            <div className="attendance-options">
              <label>
                <input
                  type="radio"
                  name="attending"
                  checked={attending}
                  onChange={() => setAttending(true)}
                />
                Sim, estarei presente
              </label>
              <label>
                <input
                  type="radio"
                  name="attending"
                  checked={!attending}
                  onChange={() => setAttending(false)}
                />
                Não poderei comparecer
              </label>
            </div>

            {attending && guest.allowedCompanions > 0 && (
              <label className="companion-field">
                Acompanhantes
                <select
                  value={companions}
                  onChange={(event) => setCompanions(Number(event.target.value))}
                >
                  {Array.from(
                    { length: guest.allowedCompanions + 1 },
                    (_, value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ),
                  )}
                </select>
                <small>
                  Este convite permite até {guest.allowedCompanions}{" "}
                  acompanhante(s).
                </small>
              </label>
            )}

            {error && (
              <span className="field-error" role="alert">
                {error}
              </span>
            )}

            <button className="button" disabled={saving}>
              {saving && <LoaderCircle className="spin" />}
              Confirmar e abrir meu convite
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="invite-page">
      <nav className="invite-nav" aria-label="Seções do convite">
        <Link href="/">
          <ArrowLeft /> Site dos noivos
        </Link>
        {envelopeOpen && <a href="#traje">Traje</a>}
        {envelopeOpen && <a href="#manual">Orientações</a>}
        {envelopeOpen && <a href="#como-chegar">Como chegar</a>}
        <ThemeToggle />
      </nav>

      <InteractiveEnvelope
        guestName={guest.name}
        onOpen={() => setEnvelopeOpen(true)}
      >
        <div className="save-date">
          <h1>{formatDate(settings.eventDate)}</h1>
          <div>
            <span>
              <Church /> {normalizeTime(settings.eventTime)}
            </span>
            <span>
              <MapPin /> {settings.ceremonyLocation}
            </span>
          </div>
          <p>Será uma alegria compartilhar esse dia com você.</p>
          <a className="button" href="#detalhes-convite">
            Ver todos os detalhes
          </a>
        </div>
      </InteractiveEnvelope>

      {envelopeOpen && (
        <InvitationDetails
          settings={settings}
          guestName={guest.name}
          attending={attending}
          companions={companions}
          onChangeResponse={changeResponse}
        />
      )}
    </main>
  );
}
