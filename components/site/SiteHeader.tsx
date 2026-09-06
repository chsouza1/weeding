"use client";

import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import Link from "next/link";
import { useEffect, useState } from "react";

const links = [
  { href: "/#mural", label: "Mural de recados" },
  { href: "/#detalhes", label: "O grande dia" },
  { href: "/presentes", label: "Lista de presentes" },
  { href: "/rsvp", label: "Confirmar presença" },
];

export function SiteHeader({ light = false }: { light?: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", closeOnEscape);
    document.body.classList.toggle("nav-is-open", open);

    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.classList.remove("nav-is-open");
    };
  }, [open]);

  return (
    <header className={`site-header ${light ? "site-header--light" : ""}`}>
      <Link href="/" className="brand-mark" aria-label="Anne e Carlos">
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

      <div className="header-actions"><Link className="header-date" href="/#detalhes">10 · 04 · 27</Link><ThemeToggle /></div>
      <button
        className="nav-trigger"
        type="button"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span>menu</span>
        <Menu size={19} />
      </button>

      {open && (
        <div className="navigation-overlay">
          <button
            className="nav-close"
            type="button"
            aria-label="Fechar menu"
            onClick={() => setOpen(false)}
          >
            <span>fechar</span>
            <X size={19} />
          </button>
          <nav className="hidden-nav" aria-label="Navegação principal">
            {links.map((link, index) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
                <small>0{index + 1}</small>
                <span>{link.label}</span>
              </Link>
            ))}
          </nav>
          <p className="navigation-date">Curitiba · 10 de abril de 2027</p>
        </div>
      )}
    </header>
  );
}
