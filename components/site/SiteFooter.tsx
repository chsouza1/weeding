"use client";

import { useEventSettings } from "./EventProvider";
import { coupleNames } from "@/lib/event-settings";
import Link from "next/link";

export function SiteFooter() {
  const { settings } = useEventSettings();
  return (
    <footer className="site-footer">
      <div className="footer-monogram" aria-hidden="true">
        {settings?.brideName[0]} <i>&</i> {settings?.groomName[0]}
      </div>
      <p>Com carinho, {coupleNames(settings)}</p>
      <div className="footer-links">
        <Link href="/mural">Mural de recados</Link>
        <Link href="/presentes">Lista de presentes</Link>
        <Link href="/admin/login">Área dos noivos</Link>
      </div>
      <small>
        Desenvolvido pelo Noivo{" "}
        <a
          href="https://github.com/chsouza1/"
          target="_blank"
          rel="noreferrer"
        >
          Carlos Henrique
        </a>
      </small>
    </footer>
  );
}
