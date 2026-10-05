"use client";

import { apiFetch } from "@/lib/api";
import type { RsvpGuest, SiteSettings } from "@/lib/types";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { BackendWait } from "./BackendWait";
import { InteractiveEnvelope } from "./InteractiveEnvelope";
import { InvitationDetails } from "./InvitationDetails";

export function InviteExperience() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [guest, setGuest] = useState<RsvpGuest | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [attending, setAttending] = useState(true);
  const [companions, setCompanions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [editingResponse, setEditingResponse] = useState(false);

  useEffect(() => {
    const storedCode =
      window.sessionStorage.getItem("wedding_invite_code") ?? "";

    if (!storedCode) {
      router.replace("/rsvp");
      return;
    }

    window.queueMicrotask(() => setCode(storedCode));

    let cancelled = false;
    let timer = 0;
    const loadSettings = () => {
      apiFetch<SiteSettings>("public/site")
        .then((siteData) => {
          if (!cancelled) setSettings(siteData);
        })
        .catch(() => {
          if (!cancelled) timer = window.setTimeout(loadSettings, 4000);
        });
    };
    loadSettings();

    apiFetch<RsvpGuest>("rsvp/validar-codigo", {
      method: "POST",
      body: JSON.stringify({ code: storedCode }),
    })
      .then((guestData) => {
        if (cancelled) return;
        setGuest(guestData);
        setCompanions(guestData.confirmedCompanions);
        setAttending(guestData.status !== "RECUSADO");
      })
      .catch(() => {
        window.sessionStorage.removeItem("wedding_invite_code");
        router.replace("/rsvp");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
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
      setEditingResponse(false);
      window.setTimeout(() => {
        document.getElementById("detalhes-convite")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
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
    setEditingResponse(true);
    window.setTimeout(() => {
      document.getElementById("rsvp")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }

  if (loading || !guest) {
    return (
      <main className="invite-loading">
        <LoaderCircle className="spin" />
        <p>Preparando seu convite...</p>
      </main>
    );
  }

  const responded = guest.status !== "PENDENTE";
  const showForm = envelopeOpen && (!responded || editingResponse);

  return (
    <main className="invite-page">
      <nav className="invite-nav" aria-label="Seções do convite">
        <Link href="/">
          <ArrowLeft /> Site dos noivos
        </Link>
        {envelopeOpen && <a href="#traje">Traje</a>}
        {envelopeOpen && <a href="#manual">Orientações</a>}
        {envelopeOpen && <a href="#como-chegar">Como chegar</a>}
      </nav>

      <InteractiveEnvelope
        guestName={guest.name}
        onOpen={() => setEnvelopeOpen(true)}
      />

      {envelopeOpen && (
        settings ? (
          <InvitationDetails
            settings={settings}
            guestName={guest.name}
            attending={attending}
            companions={companions}
            responded={responded}
            onChangeResponse={changeResponse}
          />
        ) : (
          <BackendWait compact />
        )
      )}

      {showForm && (
        <section className="invite-module rsvp-module" id="rsvp">
          <h2>{responded ? "Quer mudar a sua resposta?" : "Você celebra com a gente?"}</h2>
          <p className="rsvp-guest-name">
            Este convite é de <strong>{guest.name}</strong>.
          </p>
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
              {responded ? "Atualizar resposta" : "Confirmar presença"}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
