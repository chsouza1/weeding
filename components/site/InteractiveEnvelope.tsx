"use client";

import { useId, useState } from "react";

type InteractiveEnvelopeProps = {
  guestName: string;
  onOpen?: () => void;
};

export function InteractiveEnvelope({
  guestName,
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
              <img
                className="invitation-art"
                src="/images/convite-casamento.svg"
                alt="Convite de Annelise Hoffmann e Carlos Henrique, 10 de abril de 2027, na Paróquia São Pedro"
              />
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
            <img src="/images/casorio-monogram.png" alt="" />
          </span>
        </button>
      </div>

      <p className="envelope-hint">
        {open ? (
          <a href="#detalhes-convite">O dia, o lugar e a sua resposta estão logo abaixo.</a>
        ) : (
          "Toque no lacre para abrir o convite"
        )}
      </p>
    </section>
  );
}
