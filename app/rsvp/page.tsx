"use client";

import { useEventSettings } from "@/components/site/EventProvider";
import { coupleNames } from "@/lib/event-settings";
import { apiFetch } from "@/lib/api";
import type { RsvpGuest } from "@/lib/types";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

export default function RsvpPage() {
  const { settings } = useEventSettings();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const normalized = code.trim().toUpperCase();
      await apiFetch<RsvpGuest>("rsvp/validar-codigo", {
        method: "POST",
        body: JSON.stringify({ code: normalized }),
      });
      window.sessionStorage.setItem("wedding_invite_code", normalized);
      router.push("/convite");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Código não encontrado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="rsvp-login">
      <div className="rsvp-login-card">
        <Link href="/" className="rsvp-monogram">
          <img src="/images/casorio-monogram.png" alt={coupleNames(settings)} />
        </Link>
        <p className="eyebrow">seu convite</p>
        <h1>Que alegria ter você aqui.</h1>
        <p>
          Digite o código recebido no convite para ver os detalhes e confirmar
          sua presença.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="invite-code">Código do convite</label>
          <input
            id="invite-code"
            required
            minLength={6}
            maxLength={16}
            pattern="[A-Za-z0-9]+"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="Ex.: A7K9P2QX"
          />
          {error && (
            <span className="field-error" role="alert">
              {error}
            </span>
          )}
          <button className="button" disabled={loading}>
            {loading && <LoaderCircle className="spin" />} Continuar
          </button>
        </form>
        <small>O código é pessoal. Em caso de dúvidas, fale com os noivos.</small>
      </div>
    </main>
  );
}
