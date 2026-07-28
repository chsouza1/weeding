"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const links = [
  { href: "/#historia", label: "Nossa história" },
  { href: "/#detalhes", label: "O grande dia" },
  { href: "/presentes", label: "Lista de presentes" },
];

export function SiteHeader({ light = false }: { light?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <header className={`site-header ${light ? "site-header--light" : ""}`}>
      <Link href="/" className="brand-mark" aria-label="Annelise e Carlos">
        <span>A</span>
        <i>&</i>
        <span>C</span>
      </Link>

      <nav className="desktop-nav" aria-label="Navegação principal">
        {links.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>

      <Link className="header-date" href="/#detalhes">
        10 · 04 · 27
      </Link>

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
          <span>10 de abril de 2027</span>
        </nav>
      )}
    </header>
  );
}
