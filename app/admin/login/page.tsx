"use client";

import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { apiFetch } from "@/lib/api";
import type { LoginResponse } from "@/lib/types";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    const token = window.sessionStorage.getItem("wedding_admin_token");
    const expiresAt = window.sessionStorage.getItem("wedding_admin_expires");
    if (token && expiresAt && new Date(expiresAt).getTime() > Date.now()) {
      router.replace("/admin");
    }
  }, [router]);

  async function login(event: FormEvent) {
    event.preventDefault();
    if (!turnstileToken) {
      setError("Conclua a verificação anti-robô antes de entrar.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch<LoginResponse>("admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, turnstileToken }),
      });
      window.sessionStorage.setItem(
        "wedding_admin_token",
        response.accessToken,
      );
      window.sessionStorage.setItem(
        "wedding_admin_expires",
        response.expiresAt,
      );
      router.replace("/admin");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível entrar no painel.",
      );
      setTurnstileToken(null);
      setTurnstileResetKey((current) => current + 1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-brand">
        <span>Painel dos noivos</span>
        <h1>
          Tudo do nosso dia, <i>em um só lugar.</i>
        </h1>
      </section>
      <section className="admin-login-panel">
        <form className="admin-login-form" onSubmit={login}>
          <div className="brand-mark" aria-hidden="true">
            <span>A</span><i>&</i><span>C</span>
          </div>
          <h2>Bem-vindos.</h2>
          <p>area administrativa somente os noivos tem acesso.</p>
          <label className="admin-field">
            E-mail
            <input
              required
              type="email"
              autoComplete="username"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="seu@email.com"
            />
          </label>
          <label className="admin-field">
            Senha
            <input
              required
              type="password"
              autoComplete="current-password"
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••••••"
            />
          </label>
          <TurnstileWidget
            action="admin_login"
            onTokenChange={setTurnstileToken}
            resetKey={turnstileResetKey}
          />
          {error && <div className="form-error" role="alert">{error}</div>}
          <button
            className="button"
            type="submit"
            disabled={loading || !turnstileToken}
          >
            {loading && <LoaderCircle className="spin" />}
            {loading ? "Entrando..." : "Entrar no painel"}
          </button>
          <div className="admin-login-help">
            <LockKeyhole size={13} /> Protegido por Turnstile e autenticação JWT
          </div>
        </form>
      </section>
    </main>
  );
}
