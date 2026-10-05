"use client";

import { apiFetch } from "@/lib/api";
import type { AlbumNotification, AlbumNotificationList, AlbumProfile, AlbumSession } from "@/lib/types";
import { Heart, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

function headers(session: AlbumSession, write = false) {
  return {
    "X-Album-Token": session.token,
    ...(write ? { "X-Album-CSRF": session.csrfToken } : {}),
  };
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Actor({ profile }: { profile: AlbumProfile }) {
  return (
    <span className="album-avatar">
      {profile.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatarUrl} alt="" />
      ) : (
        initials(profile.displayName)
      )}
    </span>
  );
}

function dayKey(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date >= today) return "Hoje";
  if (date >= yesterday) return "Ontem";
  return "Anteriores";
}

function whenLabel(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date >= today) {
    const minutes = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60000));
    if (minutes < 1) return "agora";
    if (minutes < 60) return `há ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
    const hours = Math.max(1, Math.round(minutes / 60));
    return `há ${hours} ${hours === 1 ? "hora" : "horas"}`;
  }
  const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date);
  if (date >= yesterday) return `ontem às ${time}`;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function sentence(item: AlbumNotification) {
  if (item.type === "LIKE") return "curtiu sua publicação";
  if (item.type === "REPLY") return "respondeu ao seu comentário";
  return "comentou na sua publicação";
}

export function AlbumNotifications({
  slug,
  session,
  onUnread,
  onNeedSession,
}: {
  slug: string;
  session: AlbumSession | null;
  onUnread: (count: number) => void;
  onNeedSession: () => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<AlbumNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session) {
      setItems([]);
      setLoading(false);
      onUnread(0);
      return;
    }
    try {
      const data = await apiFetch<AlbumNotificationList>(
        `album/events/${encodeURIComponent(slug)}/notifications`,
        { headers: headers(session) },
      );
      setItems(data.notifications);
      onUnread(data.unread);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível abrir as notificações.");
    } finally {
      setLoading(false);
    }
  }, [onUnread, session, slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 20000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, [load]);

  async function markRead(item: AlbumNotification) {
    if (!session) {
      onNeedSession();
      return;
    }
    if (!item.read) {
      const result = await apiFetch<{ unread: number }>(
        `album/events/${encodeURIComponent(slug)}/notifications/${item.id}/read`,
        { method: "POST", headers: headers(session, true), body: JSON.stringify({}) },
      );
      setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)));
      onUnread(result.unread);
    }
    const params = new URLSearchParams({ post: item.postId });
    if (item.commentId && item.type !== "LIKE") params.set("comentario", item.commentId);
    router.push(`/album?${params.toString()}#post-${item.postId}`);
  }

  async function markAll() {
    if (!session) {
      onNeedSession();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch<{ unread: number }>(
        `album/events/${encodeURIComponent(slug)}/notifications/read-all`,
        { method: "POST", headers: headers(session, true), body: JSON.stringify({}) },
      );
      setItems((current) => current.map((entry) => ({ ...entry, read: true })));
      onUnread(result.unread);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar as notificações. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const unread = items.some((item) => !item.read);
  const groups = ["Hoje", "Ontem", "Anteriores"].flatMap((label) => {
    const group = items.filter((item) => dayKey(item.createdAt) === label);
    return group.length ? [{ label, group }] : [];
  });

  return (
    <section className="album-notes" aria-labelledby="album-notes-title">
      <header className="album-notes-heading">
        <div>
          <p>Álbum</p>
          <h1 id="album-notes-title">Notificações</h1>
        </div>
        {session && unread && (
          <button type="button" className="album-notes-read" onClick={() => void markAll()} disabled={busy}>
            Marcar todas como lidas
          </button>
        )}
      </header>
      {error && <p className="album-notes-error" role="alert">{error}</p>}
      {!session ? (
        <div className="album-notes-empty">
          <p>Entre no álbum para ver quem curtiu e comentou as suas publicações.</p>
          <button type="button" className="album-upload-button" onClick={onNeedSession}>Entrar no álbum</button>
        </div>
      ) : loading ? (
        <p className="album-notes-empty">Abrindo as notificações...</p>
      ) : error ? null : items.length === 0 ? (
        <div className="album-notes-empty">
          <p>Nenhuma novidade por aqui.</p>
          <span>Quando alguém curtir ou comentar a sua publicação, o aviso aparece nesta lista.</span>
        </div>
      ) : (
        groups.map(({ label, group }) => (
          <div key={label}>
            <h2 className="album-notes-group">{label}</h2>
            <div>
              {group.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`album-note ${item.read ? "" : "is-unread"}`}
                  onClick={() => void markRead(item).catch(() => setError("Não foi possível abrir esta notificação. Tente novamente."))}
                >
                  <i className="album-note-dot" aria-hidden={item.read} />
                  <Actor profile={item.actor} />
                  <span>
                    <strong>
                      {item.type === "LIKE" ? <Heart aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
                      {item.actor.displayName}
                    </strong>
                    <em>{sentence(item)}</em>
                    <small>{whenLabel(item.createdAt)}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
