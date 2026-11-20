"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, CheckCheck, ClipboardList, FileDown, History, LayoutDashboard, LoaderCircle, LogOut, Menu, RefreshCw, Table2, Users, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ceremonialApi, dateTime, type CeremonySnapshot } from "@/lib/ceremonial";
import { apiFetch } from "@/lib/api";

const Data = createContext<{ data: CeremonySnapshot | null; reload: () => Promise<void>; email: string; role: string }>({ data: null, reload: async () => {}, email: "", role: "" });
export const useCeremonial = () => useContext(Data);
const links = [ ["/cerimonial", "Visão geral", LayoutDashboard], ["/cerimonial/convidados", "Convidados e RSVP", Users], ["/cerimonial/mesas", "Organização das mesas", Table2], ["/cerimonial/presenca", "Presença no evento", CheckCheck], ["/cerimonial/organizacao", "Organização e contatos", ClipboardList], ["/cerimonial/relatorios", "Relatórios", FileDown], ["/cerimonial/historico", "Histórico", History] ] as const;

export function CeremonialShell({ children }: { children: ReactNode }) {
  const router = useRouter(), pathname = usePathname();
  const [session, setSession] = useState<{ email: string; role: string } | null>(null);
  const [data, setData] = useState<CeremonySnapshot | null>(null), [error, setError] = useState(""), [menu, setMenu] = useState(false);
  const revision = useRef(-1), active = useRef<AbortController | null>(null), mounted = useRef(true);
  const load = useCallback(async (force = true) => {
    if (!force && active.current) return;
    active.current?.abort(); const controller = new AbortController(); active.current = controller;
    try {
      const value = await ceremonialApi<{ revision: number }>("revision", { signal: controller.signal });
      if (force || value.revision !== revision.current) {
        const snapshot = await ceremonialApi<CeremonySnapshot>("snapshot", { signal: controller.signal });
        if (mounted.current && !controller.signal.aborted) { revision.current = snapshot.settings.revision; setData(snapshot); }
      }
      if (mounted.current && !controller.signal.aborted) setError("");
    } catch (e) { if (mounted.current && !controller.signal.aborted) setError(e instanceof Error ? e.message : "Não foi possível atualizar o painel."); }
    finally { if (active.current === controller) active.current = null; }
  }, []);
  useEffect(() => {
    mounted.current = true; let cancelled = false;
    ceremonialApi<{ email: string; role: string }>("auth/session").then(value => { if (!cancelled) { setSession(value); void load(); } }).catch(() => { if (!cancelled) router.replace("/cerimonial/login"); });
    const refresh = () => { if (!document.hidden) void load(false); };
    const interval = window.setInterval(refresh, 10000);
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh);
    return () => { cancelled = true; mounted.current = false; active.current?.abort(); window.clearInterval(interval); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [load, router]);
  async function logout() { try { await apiFetch("cerimonial/auth/logout", { method: "POST" }); router.replace("/cerimonial/login"); } catch { setError("Não foi possível encerrar a sessão. Tente novamente."); } }
  if (!session) return <main className="admin-loading"><LoaderCircle className="spin" aria-label="Verificando acesso" /></main>;
  return <Data.Provider value={{ data, reload: load, ...session }}><div className="admin-app cerimonial-app">
    <aside className={`admin-sidebar ${menu ? "is-open" : ""}`}>
      <Link className="brand-mark" href="/cerimonial" aria-label="Área da cerimonialista"><Image src="/images/casorio-logo.jpg" alt="Logo do casamento" width={52} height={52} /></Link>
      <nav className="admin-nav" aria-label="Navegação da cerimonialista">{links.map(([href, label, Icon]) => <Link key={href} href={href} className={(href === "/cerimonial" ? pathname === href : pathname.startsWith(href)) ? "is-active" : ""} onClick={() => setMenu(false)}><Icon />{label}</Link>)}</nav>
      <div className="admin-sidebar-bottom">{session.role === "ADMIN" && <Link href="/admin">Voltar ao painel dos noivos</Link>}<button className="admin-logout" onClick={() => void logout()}><LogOut /> Sair</button></div>
    </aside>
    <div className="admin-main"><header className="admin-topbar"><button className="admin-mobile-trigger" aria-label={menu ? "Fechar menu" : "Abrir menu"} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button><ThemeToggle /><CalendarDays size={20} /><div><strong>Área da cerimonialista</strong><small>{session.email}</small></div></header>
      <div className="admin-content"><div className="cer-sync"><span role="status">{data ? `Dados sincronizados · ${dateTime(data.updatedAt)}` : "Carregando dados do evento…"}</span><button className="button button--secondary" onClick={() => void load()}><RefreshCw size={14} /> Atualizar</button></div>
        {error && <div role="alert" className="admin-alert">{error} {data && "Exibindo a última versão recebida."}</div>}
        {data ? children : <div className="admin-loading"><LoaderCircle className="spin" aria-label="Carregando organização" /></div>}
      </div>
    </div>
  </div></Data.Provider>;
}
