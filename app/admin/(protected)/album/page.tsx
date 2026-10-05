"use client";

import { adminApiFetch, adminHeaders } from "@/lib/api";
import type {
  AlbumAdminSummary,
  AlbumComment,
  AlbumPhoto,
  AlbumPhotoImage,
  AlbumPhotoPage,
  AlbumPlacement,
} from "@/lib/types";
import {
  Check,
  Download,
  ExternalLink,
  Heart,
  ImagePlus,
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
  Video,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { type ChangeEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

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

const placementOptions: { value: AlbumPlacement; label: string }[] = [
  { value: "STORY", label: "Stories" },
  { value: "FEED", label: "Feed" },
  { value: "STORY_AND_FEED", label: "Stories + Feed" },
];

function placementLabel(value?: AlbumPlacement) {
  return placementOptions.find((item) => item.value === value)?.label ?? "Feed";
}

function frameStill(image: Pick<AlbumPhotoImage, "imageUrl" | "mediaType" | "thumbnailUrl">) {
  if (image.mediaType === "VIDEO") return image.thumbnailUrl || "";
  return image.thumbnailUrl || image.imageUrl;
}

async function compressAdminPhoto(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma foto.");
  if (file.size > 40 * 1024 * 1024) throw new Error("A foto pode ter no máximo 40 MB antes da compressão.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Não foi possível abrir a foto. Use JPG ou PNG.");
  });
  const maximum = 2400;
  const scale = Math.min(1, maximum / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Seu navegador não conseguiu preparar a foto.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("Falha ao comprimir a foto."))),
      "image/jpeg",
      0.86,
    ),
  );
  if (blob.size > 20 * 1024 * 1024) throw new Error("A foto continua acima de 20 MB depois da compressão.");
  const base = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "foto";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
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
  const [mediaType, setMediaType] = useState<"IMAGE" | "VIDEO">("IMAGE");
  const [placement, setPlacement] = useState<AlbumPlacement>("FEED");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [videoMeta, setVideoMeta] = useState({ width: 0, height: 0, duration: 0 });
  const previewRef = useRef<HTMLVideoElement>(null);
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

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => () => {
    if (coverPreview) URL.revokeObjectURL(coverPreview);
  }, [coverPreview]);

  function resetComposer() {
    setMediaFile(null);
    setPreview("");
    setCoverFile(null);
    setCoverPreview("");
    setVideoMeta({ width: 0, height: 0, duration: 0 });
  }

  function chooseType(next: "IMAGE" | "VIDEO") {
    setMediaType(next);
    resetComposer();
  }

  async function chooseMedia(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0];
    event.target.value = "";
    if (!next) return;
    setError("");
    try {
      if (mediaType === "VIDEO") {
        const name = next.name.toLowerCase();
        const allowed = next.type === "video/mp4"
          || next.type === "video/quicktime"
          || next.type === "video/webm"
          || name.endsWith(".mp4")
          || name.endsWith(".mov")
          || name.endsWith(".webm");
        if (!allowed) throw new Error("Use um vídeo MP4, MOV ou WebM.");
        if (next.size > 80 * 1024 * 1024) throw new Error("O vídeo pode ter no máximo 80 MB.");
        setMediaFile(next);
        setPreview(URL.createObjectURL(next));
        setVideoMeta({ width: 0, height: 0, duration: 0 });
      } else {
        const prepared = await compressAdminPhoto(next);
        setMediaFile(prepared);
        setPreview(URL.createObjectURL(prepared));
      }
    } catch (caught) {
      setError(reason(caught, "Não foi possível abrir o arquivo."));
    }
  }

  async function chooseCover(event: ChangeEvent<HTMLInputElement>, photoId?: string) {
    const next = event.target.files?.[0];
    event.target.value = "";
    if (!next) return;
    if (photoId) {
      await replaceCover(photoId, next);
      return;
    }
    try {
      const prepared = await compressAdminPhoto(next);
      setCoverFile(prepared);
      setCoverPreview(URL.createObjectURL(prepared));
    } catch (caught) {
      setError(reason(caught, "Não foi possível usar esta capa."));
    }
  }

  function captureCover() {
    const video = previewRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const next = new File([blob], "capa.jpg", { type: "image/jpeg" });
      setCoverFile(next);
      setCoverPreview(URL.createObjectURL(next));
    }, "image/jpeg", 0.86);
  }

  async function publishMedia() {
    if (!mediaFile) return;
    setWorking("publish");
    setError("");
    try {
      const body = new FormData();
      body.append("file", mediaFile);
      body.append("mediaType", mediaType);
      body.append("placement", placement);
      if (videoMeta.width) body.append("width", String(videoMeta.width));
      if (videoMeta.height) body.append("height", String(videoMeta.height));
      if (videoMeta.duration) body.append("durationSeconds", String(videoMeta.duration));
      if (mediaType === "VIDEO" && coverFile) body.append("thumbnail", coverFile);
      await adminApiFetch(`admin/album/events/${slug}/media`, { method: "POST", body });
      resetComposer();
      setSuccess(mediaType === "VIDEO" ? "Vídeo publicado." : "Foto publicada.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível publicar."));
    } finally {
      setWorking("");
    }
  }

  async function changePlacement(photo: AlbumPhoto, next: AlbumPlacement) {
    if (photo.placement === next) return;
    setWorking(`${photo.id}-placement`);
    setError("");
    try {
      await adminApiFetch<void>(`admin/album/events/${slug}/photos/${photo.id}/placement`, {
        method: "PATCH",
        body: JSON.stringify({ placement: next }),
      });
      setSuccess(`Publicação em ${placementLabel(next)}.`);
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível alterar onde o conteúdo aparece."));
    } finally {
      setWorking("");
    }
  }

  async function movePhoto(photo: AlbumPhoto, direction: "EARLIER" | "LATER") {
    setWorking(`${photo.id}-order`);
    setError("");
    try {
      await adminApiFetch<void>(`admin/album/events/${slug}/photos/${photo.id}/order`, {
        method: "PATCH",
        body: JSON.stringify({ direction }),
      });
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível alterar a ordem."));
    } finally {
      setWorking("");
    }
  }

  async function setPublished(photo: AlbumPhoto, published: boolean) {
    if (!published && !window.confirm("Despublicar este conteúdo? Ele sai dos Stories e do Feed, e o arquivo continua guardado.")) return;
    setWorking(`${photo.id}-status`);
    setError("");
    try {
      await adminApiFetch<void>(`admin/album/events/${slug}/photos/${photo.id}/moderation`, {
        method: "PATCH",
        body: JSON.stringify({ status: published ? "APPROVED" : "REJECTED", reason: null }),
      });
      setSuccess(published ? "Conteúdo publicado de novo." : "Conteúdo despublicado.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível alterar a publicação."));
    } finally {
      setWorking("");
    }
  }

  async function replaceCover(photoId: string, file: File) {
    setWorking(`${photoId}-cover`);
    setError("");
    try {
      const prepared = await compressAdminPhoto(file);
      const body = new FormData();
      body.append("file", prepared);
      await adminApiFetch(`admin/album/events/${slug}/photos/${photoId}/cover`, { method: "POST", body });
      setSuccess("Capa atualizada.");
      await load();
    } catch (caught) {
      setError(reason(caught, "Não foi possível trocar a capa."));
    } finally {
      setWorking("");
    }
  }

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
          <span>Publique fotos e vídeos nos Stories, no Feed ou nos dois, e acompanhe o que os convidados enviarem.</span>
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
        <article><Images /><div><strong>{summary?.event.approvedPhotos ?? 0}</strong><span>publicações</span></div></article>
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

      <section className="admin-panel album-publish-panel">
        <div className="admin-panel-header">
          <div>
            <h2>Publicar no álbum</h2>
            <span>O mesmo arquivo serve para Stories e Feed. Nada é duplicado.</span>
          </div>
        </div>
        <div className="album-admin-compose">
          <div className="album-admin-compose-row">
            <span>Tipo</span>
            <div className="album-review-filters" role="group" aria-label="Tipo de conteúdo">
              <button type="button" className={mediaType === "IMAGE" ? "is-active" : ""} onClick={() => chooseType("IMAGE")}>Foto</button>
              <button type="button" className={mediaType === "VIDEO" ? "is-active" : ""} onClick={() => chooseType("VIDEO")}>Vídeo</button>
            </div>
          </div>
          <div className="album-admin-compose-row">
            <span>Publicar em</span>
            <div className="album-review-filters" role="group" aria-label="Onde publicar">
              {placementOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={placement === option.value ? "is-active" : ""}
                  onClick={() => setPlacement(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <label className="button button--secondary album-admin-file">
            {mediaType === "VIDEO" ? <Video /> : <ImagePlus />}
            {mediaFile ? mediaFile.name : mediaType === "VIDEO" ? "Escolher vídeo" : "Escolher foto"}
            <input
              type="file"
              hidden
              accept={mediaType === "VIDEO" ? "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" : "image/jpeg,image/png,image/webp"}
              onChange={(event) => void chooseMedia(event)}
            />
          </label>
          {preview && (
            <div className="album-admin-preview">
              {mediaType === "VIDEO" ? (
                <video
                  ref={previewRef}
                  src={preview}
                  poster={coverPreview || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(event) => {
                    const video = event.currentTarget;
                    setVideoMeta({
                      width: video.videoWidth,
                      height: video.videoHeight,
                      duration: Number.isFinite(video.duration) ? video.duration : 0,
                    });
                  }}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Prévia da foto" />
              )}
              {mediaType === "VIDEO" && (
                <div className="album-admin-cover-tools">
                  <button type="button" className="button button--secondary" onClick={captureCover}>Usar este quadro como capa</button>
                  <label className="button button--secondary">
                    Escolher capa
                    <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => void chooseCover(event)} />
                  </label>
                  {coverPreview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={coverPreview} alt="Capa escolhida" />
                  )}
                </div>
              )}
            </div>
          )}
          <button type="button" className="button" disabled={!mediaFile || working === "publish"} onClick={() => void publishMedia()}>
            {working === "publish" ? <LoaderCircle className="spin" /> : mediaType === "VIDEO" ? <Video /> : <ImagePlus />}
            {working === "publish" ? "Publicando..." : `Publicar em ${placementLabel(placement)}`}
          </button>
        </div>
      </section>

      <section className="admin-panel album-review-panel">
        <div className="admin-panel-header album-review-heading">
          <div><h2>Conteúdo do álbum</h2><span>A ordem segue os Stories, do primeiro ao último. No Feed, o mais recente desta ordem aparece primeiro.</span></div>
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
            {photos.map((photo, photoIndex) => {
              const frames = photo.images?.length
                ? photo.images
                : [{ id: photo.id, imageUrl: photo.imageUrl, width: photo.width, height: photo.height, mediaType: photo.mediaType, thumbnailUrl: photo.thumbnailUrl }];
              const video = frames.some((image) => image.mediaType === "VIDEO") || photo.mediaType === "VIDEO";
              return (
              <article key={photo.id}>
                <div className="album-admin-images">
                  {frames.map((image) => {
                    const src = frameStill(image);
                    return (
                    <span key={image.id}>
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className={image.mediaType === "VIDEO" ? "is-video" : ""} src={src} alt="" loading="lazy" />
                      ) : (
                        <span className="album-admin-video-fallback"><Video /></span>
                      )}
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
                    );
                  })}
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
                    {{ PENDING: "Aguardando", APPROVED: "Publicada", REJECTED: "Despublicada" }[photo.status]}
                  </small>
                  <small className="album-admin-meta">{video ? "Vídeo" : "Foto"} · {placementLabel(photo.placement)}</small>
                </div>
                <div className="album-admin-photo-actions">
                  <div className="album-review-filters" role="group" aria-label="Onde este conteúdo aparece">
                    {placementOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={(photo.placement ?? "FEED") === option.value ? "is-active" : ""}
                        disabled={!!working}
                        onClick={() => void changePlacement(photo, option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <div className="album-admin-order">
                    <button type="button" disabled={!!working || photoIndex === 0} onClick={() => void movePhoto(photo, "EARLIER")}>Antes</button>
                    <button type="button" disabled={!!working || photoIndex === photos.length - 1} onClick={() => void movePhoto(photo, "LATER")}>Depois</button>
                  </div>
                  {video && (
                    <label>
                      {working === `${photo.id}-cover` ? "Atualizando capa..." : "Trocar capa"}
                      <input type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={!!working} onChange={(event) => void chooseCover(event, photo.id)} />
                    </label>
                  )}
                  <button type="button" disabled={!!working} onClick={() => void setPublished(photo, photo.status !== "APPROVED")}>
                    {working === `${photo.id}-status` ? <LoaderCircle className="spin" /> : photo.status === "APPROVED" ? <Lock /> : <Unlock />}
                    {photo.status === "APPROVED" ? "Despublicar" : "Publicar"}
                  </button>
                  <button type="button" className="is-delete" disabled={!!working} onClick={() => void removePhoto(photo)}>
                    {working === `${photo.id}-delete` ? <LoaderCircle className="spin" /> : <Trash2 />}
                    Remover do álbum
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state"><Images /><h3>O álbum ainda está vazio.</h3><p>As fotos dos convidados e o que vocês publicarem aparecem aqui.</p></div>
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
