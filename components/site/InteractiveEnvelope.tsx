"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";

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
  const invitationId = useId();

  function openEnvelope() {
    if (open) return;
    setOpen(true);
    onOpen?.();
  }

  return (
    <section className={`envelope-stage ${open ? "is-open" : ""}`}>
      <header className="envelope-heading">
        <p className="eyebrow">Com carinho, para {guestName}</p>
        <h2>Você está sendo convidado!</h2>
      </header>
      <div className="envelope-shell">
        <span className="envelope-back" aria-hidden="true" />
        <span className="envelope-flap" aria-hidden="true" />
        <div
          className="invitation-reveal"
          id={invitationId}
          aria-hidden={!open}
          inert={!open}
        >
          <div className="invitation-paper-wrap">
            <div className="invitation-paper">
              <Image
                className="invitation-logo"
                src="/images/anne-carlos-logo.svg"
                alt="Anne & Carlos"
                width={480}
                height={80}
                priority
              />
              <p className="invitation-dedication">
                Convidam você para celebrar o nosso casamento
              </p>
              {children}
            </div>
          </div>
        </div>
        <button
          className="envelope"
          type="button"
          onClick={openEnvelope}
          aria-expanded={open}
          aria-controls={invitationId}
          aria-disabled={open}
          tabIndex={open ? -1 : 0}
          aria-label={open ? "Convite aberto" : "Abrir convite"}
        >
          <span className="envelope-front" />
          <span className="envelope-seal" aria-hidden="true">
            <Image
              src="/images/anne-carlos-logo.svg"
              alt=""
              width={120}
              height={20}
            />
          </span>
          <span className="envelope-open-label" aria-hidden="true">
            Clique aqui<br />para abrir
          </span>
        </button>
        <Image
          className="envelope-flower envelope-flower--left"
          src="/images/invitation-flower.webp"
          alt=""
          width={230}
          height={340}
          priority
        />
        <Image
          className="envelope-flower envelope-flower--right"
          src="/images/invitation-flower.webp"
          alt=""
          width={230}
          height={340}
          priority
        />
      </div>
      <p className="envelope-hint">
        {open
          ? "Um dia especial fica ainda mais bonito com você."
          : "Toque no envelope para abrir seu convite"}
      </p>
    </section>
  );
}
