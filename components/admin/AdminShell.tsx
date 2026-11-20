"use client";

import { useEventSettings } from "@/components/site/EventProvider";
import { coupleNames } from "@/lib/event-settings";
import { apiFetch, clearAdminSession, ApiError } from "@/lib/api";
import {
  ExternalLink,
  Gift,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Images,
  Settings2,
  Users,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

const navigation = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { href: "/admin/presentes", label: "Presentes", icon: Gift },
  { href: "/admin/convidados", label: "Convidados e RSVP", icon: Users },
  { href: "/admin/site", label: "Conteúdo do site", icon: Settings2 },
  { href: "/admin/mensagens", label: "Mensagens", icon: MessageSquareText },
  { href: "/admin/album", label: "Álbum do casamento", icon: Images },
  { href: "/admin/cerimonial", label: "Acesso da cerimonialista", icon: Users },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { settings } = useEventSettings();
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    apiFetch<void>("admin/auth/session")
      .then(() => setReady(true))
      .catch((error) => { if (error instanceof ApiError && error.status === 403) router.replace("/cerimonial"); else void clearAdminSession().finally(() => router.replace("/admin/login")); });
  }, [router]);

  function logout() {
    void clearAdminSession().finally(() => router.replace("/admin/login"));
  }

  if (!ready) {
    return (
      <main className="admin-loading" aria-label="Verificando acesso">
        <Heart className="spin" />
      </main>
    );
  }

  return (
    <div className="admin-app">
      <aside className={`admin-sidebar ${menuOpen ? "is-open" : ""}`}>
        <Link href="/admin" className="brand-mark" aria-label="Painel do casamento">
          <Image src="/images/casorio-logo.jpg" alt="Logo do casamento" width={52} height={52} priority />
        </Link>
        <nav className="admin-nav" aria-label="Navegação administrativa">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                href={href}
                key={href}
                className={active ? "is-active" : ""}
                onClick={() => setMenuOpen(false)}
              >
                <Icon /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link href="/" target="_blank">
            <ExternalLink size={15} /> Abrir site
          </Link>
          <button type="button" className="admin-logout" onClick={logout}>
            <LogOut /> Sair do painel
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-mobile-trigger"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            onClick={() => setMenuOpen((current) => !current)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <ThemeToggle />
          <span className="admin-avatar">AC</span>
          <div>
            <strong>{coupleNames(settings)}</strong>
            <small>Administradores</small>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
