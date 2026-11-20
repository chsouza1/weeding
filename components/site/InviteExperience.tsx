"use client";

import { useEventSettings } from "./EventProvider";
import { guideCopy, invitationGuide } from "@/lib/invitation-guide";
import { apiFetch } from "@/lib/api";
import type { RsvpGuest } from "@/lib/types";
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
  const { settings } = useEventSettings();
  const [attending, setAttending] = useState(true);
  const [companions, setCompanions] = useState(0);
  const [respondedBy, setRespondedBy] = useState("");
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
          version: guest?.version,
          respondedBy: respondedBy.trim() || undefined,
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

  const guide = invitationGuide(settings);
  const copy = guideCopy(guide.copy, { convidado: guest.name, casal: settings ? `${settings.brideName} e ${settings.groomName}` : "", horario: settings?.eventTime.slice(0, 5) ?? "", acompanhantes: "" });
  const notesVisible = guide.sections.some((block) => block.id === "NOTES" && block.visible);
  const directionsVisible = guide.sections.some((block) => block.id === "DIRECTIONS" && block.visible);
  const responded = guest.status !== "PENDENTE";
  const showForm = envelopeOpen && (!responded || editingResponse);

  return (
    <main className="invite-page">
      <nav className="invite-nav" aria-label="Seções do convite">
        {copy.homeMenuLabel && <Link href="/">
          <ArrowLeft /> {copy.homeMenuLabel}
        </Link>}
        {envelopeOpen && notesVisible && copy.attireMenuLabel && guide.attireTitle.trim() && <a href="#traje">{copy.attireMenuLabel}</a>}
        {envelopeOpen && notesVisible && copy.rulesMenuLabel && guide.rules.some((rule) => rule.visible !== false) && <a href="#manual">{copy.rulesMenuLabel}</a>}
        {envelopeOpen && directionsVisible && copy.directionsMenuLabel && <a href="#como-chegar">{copy.directionsMenuLabel}</a>}
      </nav>

      <InteractiveEnvelope
        guestName={guest.name}
        detailsHref={showForm ? "#rsvp" : "#detalhes-convite"}
        onOpen={() => setEnvelopeOpen(true)}
      />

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

            <label className="companion-field">
              Nome de quem está respondendo (opcional)
              <input type="text" maxLength={160} value={respondedBy} onChange={(event) => setRespondedBy(event.target.value)} autoComplete="name" />
              <small>Informe o nome se estiver respondendo por outra pessoa ou pela família.</small>
            </label>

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
    </main>
  );
}
