"use client";

import { useEventSettings } from "./EventProvider";
import { coupleNames } from "@/lib/event-settings";
import { formatDate } from "@/lib/format";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const links = [
  { href: "/#detalhes", label: "O casamento" },
  { href: "/presentes", label: "Presentes" },
  { href: "/mural", label: "Mural de Recados" },
  { href: "/rsvp", label: "Confirme sua Presença" },
];

export function SiteHeader({ light = false }: { light?: boolean }) {
  const { settings } = useEventSettings();
  const names = coupleNames(settings);
  const shortDate = settings ? settings.eventDate.split("-").reverse().join(" · ") : "O casamento";
  const [open, setOpen] = useState(false);

  return (
    <header className={`site-header ${light ? "site-header--light" : ""}`}>
      <Link href="/" className="brand-mark" aria-label="Início">
        <span className="brand-monogram event-monogram" aria-label={names}>{settings ? `${settings.brideName[0]} E ${settings.groomName[0]}` : "♡"}</span>
      </Link>

      <nav className="desktop-nav" aria-label="Navegação principal">
        {links.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="header-actions"><Link className="header-date" href="/#detalhes">{shortDate}</Link></div>

      <button
        className="mobile-menu-button"
        type="button"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      {open && (
        <nav className="mobile-nav" aria-label="Navegação móvel">
          {links.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <span>{settings ? formatDate(settings.eventDate) : "Detalhes do casamento"}</span>
        </nav>
      )}
    </header>
  );
}
