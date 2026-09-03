"use client";

import { useState, type ReactNode } from "react";

type InteractiveEnvelopeProps = {
  children: ReactNode;
  guestName: string;
  onOpen?: () => void;
};

export function InteractiveEnvelope({
  children,
  guestName,
  onOpen,
}: InteractiveEnvelopeProps) {
  const [open, setOpen] = useState(false);

  function openEnvelope() {
    if (open) return;
    setOpen(true);
    onOpen?.();
  }

  return (
    <section className={`envelope-stage ${open ? "is-open" : ""}`}>
      <div className="envelope-shell">
        <button
          className="envelope"
          type="button"
          onClick={openEnvelope}
          aria-expanded={open}
          aria-label={open ? "Convite aberto" : "Abrir convite"}
        >
          <span className="envelope-back" />
          <span className="envelope-letter">
            <small>Especialmente para</small>
            <strong>{guestName}</strong>
          </span>
          <span className="envelope-front" />
          <span className="envelope-flap" />
          <span className="envelope-seal" aria-hidden="true">
            <b>A</b><i>C</i>
          </span>
          <span className="envelope-open-label" aria-hidden="true">
            Clique aqui<br />para abrir
          </span>
        </button>
        {!open && <p>Você pode clicar em qualquer parte do envelope</p>}
      </div>

      <div className="invitation-reveal" aria-hidden={!open}>
        {open ? children : null}
      </div>
    </section>
  );
}
