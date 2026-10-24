"use client";

import { useEventSettings } from "./EventProvider";
import { coupleNames } from "@/lib/event-settings";
import Link from "next/link";
import Image from "next/image";

export function SiteFooter() {
  const { settings } = useEventSettings();
  return (
    <footer className="site-footer">
      <Image className="footer-logo" src="/images/anne-carlos-logo.svg"
        alt={`Logo de ${coupleNames(settings)}`} width={240} height={40} />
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
