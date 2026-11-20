"use client";

import Image from "next/image";
import { InvitationCard } from "./InvitationCard";
import { useId, useState } from "react";

type InteractiveEnvelopeProps = {
  guestName: string;
  detailsHref?: string;
  onOpen?: () => void;
};

export function InteractiveEnvelope({
  guestName,
  detailsHref = "#detalhes-convite",
  onOpen,
}: InteractiveEnvelopeProps) {
  const [open, setOpen] = useState(false);
  const invitationId = useId();

  function openEnvelope() {
    if (open) return;
    setOpen(true);
    onOpen?.();
  }

  return (
    <section className={`envelope-stage ${open ? "is-open" : ""}`}>
      <header className="envelope-heading">
        <p>Para {guestName}</p>
        <h2>{open ? "O seu convite." : "Abra quando quiser."}</h2>
      </header>

      <div className="envelope-shell">
        <span className="envelope-back" aria-hidden="true" />
        <div
          className="invitation-reveal"
          id={invitationId}
          aria-hidden={!open}
          inert={!open}
        >
          <div className="invitation-paper-wrap">
            <div className="invitation-paper">
              <InvitationCard />
            </div>
          </div>
        </div>
        <span className="envelope-flap" aria-hidden="true" />
        <button
          className="envelope"
          type="button"
          onClick={openEnvelope}
          aria-expanded={open}
          aria-controls={invitationId}
          aria-disabled={open}
          tabIndex={open ? -1 : 0}
          aria-label={open ? "Convite aberto" : "Abrir o convite"}
        >
          <span className="envelope-front" />
          <span className="envelope-seal" aria-hidden="true">
            <Image src="/images/selo-sagrada-familia.webp" alt="" width={120} height={120} priority />
          </span>
        </button>
      </div>

      <p className="envelope-hint">
        {open ? (
          <a href={detailsHref}>O dia, o lugar e a sua resposta estão logo abaixo.</a>
        ) : (
          "Toque no lacre para abrir o convite"
        )}
      </p>
    </section>
  );
}
