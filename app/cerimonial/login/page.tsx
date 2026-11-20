"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null), [reset, setReset] = useState(0);
  useEffect(() => { let cancelled = false; apiFetch("cerimonial/auth/session").then(() => { if (!cancelled) router.replace("/cerimonial"); }).catch(() => {}); return () => { cancelled = true; }; }, [router]);
  async function login(e: FormEvent) {
    e.preventDefault(); if (!token) return; setBusy(true); setError("");
    try { await apiFetch("cerimonial/auth/login", { method: "POST", body: JSON.stringify({ email, password, turnstileToken: token }) }); router.replace("/cerimonial"); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível entrar."); setToken(null); setReset(x => x + 1); }
    finally { setBusy(false); }
  }
  return <main className="admin-login-page cer-login"><section className="admin-login-panel"><p className="eyebrow">Organização do nosso dia</p><h1>Área da cerimonialista</h1><p>Entre com o acesso pessoal criado pelos noivos.</p><form onSubmit={login}>
    <label className="admin-field">E-mail<input required type="email" maxLength={254} autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label className="admin-field">Senha<input required type="password" minLength={12} maxLength={72} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
    <TurnstileWidget action="admin_login" resetKey={reset} onTokenChange={setToken} />{error && <div className="form-error" role="alert">{error}</div>}
    <button className="button" disabled={busy || !token}>{busy && <LoaderCircle className="spin" />}Entrar na organização</button>
    <Link href="/">Voltar ao site</Link></form></section></main>;
}
