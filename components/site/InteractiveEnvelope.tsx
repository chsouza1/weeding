"use client";

import { Heart } from "lucide-react";
import { useState, type ReactNode } from "react";

export function InteractiveEnvelope({ children, guestName }: { children: ReactNode; guestName: string }) {
  const [open, setOpen] = useState(false);
  return <div className={`envelope-stage ${open ? "is-open" : ""}`}>
    <button className="envelope" type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-label={open ? "Convite aberto" : "Abrir convite"}>
      <span className="envelope-back" />
      <span className="envelope-letter"><small>Especialmente para</small><strong>{guestName}</strong></span>
      <span className="envelope-front" />
      <span className="envelope-flap" />
      <span className="envelope-seal"><Heart /></span>
    </button>
    {!open && <p>Clique no selo para abrir</p>}
    <div className="invitation-reveal" aria-hidden={!open}>{children}</div>
  </div>;
}
