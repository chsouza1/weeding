"use client";

import { clearAdminSession } from "@/lib/api";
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
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

const navigation = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { href: "/admin/presentes", label: "Presentes", icon: Gift },
  { href: "/admin/site", label: "Conteúdo do site", icon: Settings2 },
  { href: "/admin/mensagens", label: "Mensagens", icon: MessageSquareText },
  { href: "/admin/album", label: "Álbum do casamento", icon: Images },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const token = window.sessionStorage.getItem("wedding_admin_token");
    const expiresAt = window.sessionStorage.getItem("wedding_admin_expires");
    const expired = !expiresAt || new Date(expiresAt).getTime() <= Date.now();
    if (!token || expired) {
      clearAdminSession();
      router.replace("/admin/login");
      return;
    }
    window.queueMicrotask(() => setReady(true));
  }, [router]);

  function logout() {
    clearAdminSession();
    router.replace("/admin/login");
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
          <span>A</span><i>&</i><span>C</span>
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
          <span className="admin-avatar">AC</span>
          <div>
            <strong>Annelise & Carlos</strong>
            <small>Administradores</small>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
