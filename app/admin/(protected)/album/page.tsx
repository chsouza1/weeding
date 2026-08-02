"use client";

import { adminApiFetch, adminHeaders } from "@/lib/api";
import type {
  AlbumAdminSummary,
  AlbumComment,
  AlbumPhoto,
  AlbumPhotoPage,
} from "@/lib/types";
import {
  Check,
  Download,
  ExternalLink,
  Heart,
  Images,
  LoaderCircle,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const slug = process.env.NEXT_PUBLIC_ALBUM_SLUG ?? "annelise-e-carlos-2027";

type Filter = "ALL" | "APPROVED";

function formatMoment(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function reason(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function AdminAlbumPage() {
  const [summary, setSummary] = useState<AlbumAdminSummary | null>(null);
  const [photos, setPhotos] = useState<AlbumPhoto[]>([]);
  const [comments, setComments] = useState<AlbumComment[]>([]);
  const [filter, setFilter] = useState<Filter>("APPROVED");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const siteUrl = useSyncExternalStore(
    () => () => undefined,
    () => `${window.location.origin}/casamento/${slug}`,
    () => `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/casamento/${slug}`,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryData, photoData, commentData] = await Promise.all([
        adminApiFetch<AlbumAdminSummary>(`admin/album/events/${slug}/summary`),
        adminApiFetch<AlbumPhotoPage>(
          `admin/album/events/${slug}/photos?status=${filter}&page=0&size=100`,
        ),
        adminApiFetch<AlbumComment[]>(`admin/album/events/${slug}/comments/pending`),
      ]);
      setSummary(summaryData);
      setPhotos(photoData.content);
      setComments(commentData);
    } catch (caught) {
      setError(reason(caught, "Não foi possível carregar o álbum."));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    window.queueMicrotask(() => void load());
  }, [load]);

  async function removePhoto(photo: AlbumPhoto) {
    const amount = photo.images?.length ?? 1;
    if (!window.confirm(
      amount > 1
        ? `Excluir esta publicação e suas ${amount} fotos definitivamente do álbum?`
        : "Excluir esta foto definitivamente do álbum?",
    )) return;
    setWorking(`${photo.id}-delete`);
    setError("");
    try {
      await adminApiFetch<void>(`admin/album/events/${slug}/photos/${photo.id}`, {
        method: "DELETE",
      });
      setSuccess("Foto excluída do álbum e do armazenamento.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível excluir a foto."));
    } finally {
      setWorking("");
    }
  }

  async function removeImage(photo: AlbumPhoto, imageId: string) {
    if (!window.confirm("Excluir somente esta foto da publicação?")) return;
    setWorking(`${imageId}-delete`);
    setError("");
    try {
      await adminApiFetch<void>(
        `admin/album/events/${slug}/photos/${photo.id}/images/${imageId}`,
        { method: "DELETE" },
      );
      setSuccess("Foto removida da publicação e do armazenamento.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível excluir a foto."));
    } finally {
      setWorking("");
    }
  }

  async function moderateComment(comment: AlbumComment, status: "APPROVED" | "REJECTED") {
    setWorking(`${comment.id}-${status}`);
    setError("");
    try {
      await adminApiFetch<void>(
        `admin/album/events/${slug}/comments/${comment.id}/moderation`,
        { method: "PATCH", body: JSON.stringify({ status, reason: null }) },
      );
      setSuccess(status === "APPROVED" ? "Comentário aprovado." : "Comentário rejeitado.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível revisar o comentário."));
    } finally {
      setWorking("");
    }
  }

  async function toggleUploads() {
    if (!summary) return;
    const enabled = !summary.event.uploadsEnabled;
    if (!enabled && !window.confirm("Encerrar novos envios de fotos agora? O álbum continuará visível.")) return;
    setWorking("event");
    setError("");
    try {
      await adminApiFetch(`admin/album/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({ uploadsEnabled: enabled }),
      });
      setSuccess(enabled ? "Novos envios foram reabertos." : "Novos envios foram encerrados.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível alterar os envios."));
    } finally {
      setWorking("");
    }
  }

  async function downloadAlbum() {
    setWorking("export");
    setError("");
    try {
      const response = await fetch(`/api/backend/admin/album/events/${slug}/export`, {
        headers: adminHeaders(),
      });
      if (!response.ok) {
        const problem = (await response.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(problem?.detail ?? "Não foi possível preparar o arquivo.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `album-${slug}.zip`;
      anchor.click();
      URL.revokeObjectURL(url);
      setSuccess("Download do álbum iniciado.");
    } catch (caught) {
      setError(reason(caught, "Não foi possível baixar o álbum."));
    } finally {
      setWorking("");
    }
  }

  if (loading && !summary) {
    return <div className="admin-loading"><LoaderCircle className="spin" /></div>;
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p>Memórias compartilhadas</p>
          <h1>Álbum do casamento</h1>
          <span>Acompanhe as fotos publicadas, remova o que desejar e imprima o QR Code.</span>
        </div>
        <div className="album-admin-heading-actions">
          <button type="button" className="button button--secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCcw className={loading ? "spin" : ""} /> Atualizar
          </button>
          <a className="button" href={`/casamento/${slug}`} target="_blank" rel="noreferrer">
            <ExternalLink /> Abrir álbum
          </a>
        </div>
      </div>

      {error && <div className="admin-alert" role="alert">{error}</div>}
      {success && <div className="admin-alert admin-alert--success" role="status">{success}</div>}

      <section className="album-admin-stats">
        <article><Images /><div><strong>{summary?.event.approvedPhotos ?? 0}</strong><span>fotos publicadas</span></div></article>
        <article><Users /><div><strong>{summary?.event.guests ?? 0}</strong><span>convidados participando</span></div></article>
        <article><Heart /><div><strong>{summary?.totalLikes ?? 0}</strong><span>curtidas</span></div></article>
        <article><MessageCircle /><div><strong>{summary?.totalComments ?? 0}</strong><span>comentários</span></div></article>
      </section>

      <section className="album-admin-tools">
        <article className="admin-panel album-admin-qr" id="album-qr-print">
          <div className="admin-panel-header"><h2><QrCode /> QR Code dos convidados</h2></div>
          <div className="album-qr-card">
            <div className="album-qr-paper">
              <span>A <i>&</i> C</span>
              <small>Nosso casamento</small>
              <h3>Compartilhe seus momentos</h3>
              <p>Aponte a câmera, abra o álbum e envie as fotos que você registrar hoje.</p>
              {siteUrl && <QRCodeSVG value={siteUrl} size={194} level="H" marginSize={2} fgColor="#1f4437" bgColor="#fbfaf5" />}
              <strong>Escaneie e participe</strong>
            </div>
            <div className="album-qr-actions">
              <button className="button button--secondary" type="button" onClick={() => window.print()}><Printer /> Imprimir cartão</button>
              <button className="button" type="button" onClick={() => void navigator.clipboard.writeText(siteUrl).then(() => setSuccess("Link do álbum copiado."))}>Copiar link</button>
            </div>
          </div>
        </article>

        <article className="admin-panel album-admin-control">
          <div className="admin-panel-header"><h2><ShieldCheck /> Controle do evento</h2></div>
          <div className="album-control-status">
            <span className={summary?.event.uploadsEnabled ? "is-open" : "is-closed"}>
              {summary?.event.uploadsEnabled ? <Unlock /> : <Lock />}
            </span>
            <div>
              <strong>{summary?.event.uploadsEnabled ? "Envios abertos" : "Envios encerrados"}</strong>
              <p>{summary?.event.uploadsEnabled ? "Convidados podem enviar novas fotos." : "O álbum está visível, mas não recebe novas fotos."}</p>
            </div>
          </div>
          <button type="button" className={`button ${summary?.event.uploadsEnabled ? "button--danger" : ""}`} disabled={working === "event"} onClick={() => void toggleUploads()}>
            {working === "event" ? <LoaderCircle className="spin" /> : summary?.event.uploadsEnabled ? <Lock /> : <Unlock />}
            {summary?.event.uploadsEnabled ? "Encerrar novos envios" : "Reabrir envios"}
          </button>
          <button type="button" className="button button--secondary" disabled={working === "export" || !summary?.event.approvedPhotos} onClick={() => void downloadAlbum()}>
            {working === "export" ? <LoaderCircle className="spin" /> : <Download />}
            Baixar fotos aprovadas (.zip)
          </button>
        </article>
      </section>

      <section className="admin-panel album-review-panel">
        <div className="admin-panel-header album-review-heading">
          <div><h2>Fotos publicadas</h2><span>As fotos aparecem automaticamente. Remova apenas o que não quiser manter.</span></div>
          <div className="album-review-filters">
            {(["APPROVED", "ALL"] as Filter[]).map((value) => (
              <button key={value} type="button" className={filter === value ? "is-active" : ""} onClick={() => setFilter(value)}>
                {{ APPROVED: "No álbum", ALL: "Todas" }[value]}
              </button>
            ))}
          </div>
        </div>

        {photos.length ? (
          <div className="album-admin-grid">
            {photos.map((photo) => (
              <article key={photo.id}>
                <div className="album-admin-images">
                  {(photo.images?.length
                    ? photo.images
                    : [{ id: photo.id, imageUrl: photo.imageUrl }]
                  ).map((image) => (
                    <span key={image.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.imageUrl} alt={`Foto enviada por ${photo.author.displayName}`} />
                      {(photo.images?.length ?? 1) > 1 && (
                        <button
                          type="button"
                          disabled={!!working}
                          onClick={() => void removeImage(photo, image.id)}
                          aria-label="Remover somente esta foto"
                        >
                          {working === `${image.id}-delete` ? (
                            <LoaderCircle className="spin" />
                          ) : (
                            <Trash2 />
                          )}
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                {(photo.images?.length ?? 1) > 1 && (
                  <span className="album-admin-carousel-badge">
                    <Images /> {photo.images?.length} fotos
                  </span>
                )}
                <div className="album-admin-photo-info">
                  <strong>{photo.author.displayName}</strong>
                  <span>{formatMoment(photo.createdAt)}</span>
                  <small className={`album-review-status album-review-status--${photo.status.toLowerCase()}`}>
                    {{ PENDING: "Aguardando", APPROVED: "Publicada", REJECTED: "Rejeitada" }[photo.status]}
                  </small>
                </div>
                <div className="album-admin-photo-actions">
                  <button type="button" className="is-delete" disabled={!!working} onClick={() => void removePhoto(photo)}>
                    {working === `${photo.id}-delete` ? <LoaderCircle className="spin" /> : <Trash2 />}
                    Remover do álbum
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state"><Images /><h3>O álbum ainda está vazio.</h3><p>As fotos enviadas pelos convidados aparecerão aqui automaticamente.</p></div>
        )}
      </section>

      <section className="admin-panel album-comment-review">
        <div className="admin-panel-header"><div><h2>Comentários para revisar</h2><span>Links e conteúdos suspeitos ficam retidos automaticamente.</span></div></div>
        {comments.length ? comments.map((item) => (
          <article key={item.id}>
            <div><strong>{item.author.displayName}</strong><small>{formatMoment(item.createdAt)}</small><p>{item.body}</p></div>
            <div>
              <button type="button" className="is-approve" disabled={!!working} onClick={() => void moderateComment(item, "APPROVED")}><Check /> Aprovar</button>
              <button type="button" className="is-reject" disabled={!!working} onClick={() => void moderateComment(item, "REJECTED")}><X /> Rejeitar</button>
            </div>
          </article>
        )) : <div className="empty-state"><MessageCircle /><h3>Nenhum comentário pendente.</h3></div>}
      </section>
    </>
  );
}
