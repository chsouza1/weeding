"use client";

import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { ApiError, apiFetch } from "@/lib/api";
import type {
  AlbumComment,
  AlbumEvent,
  AlbumPhoto,
  AlbumPhotoImage,
  AlbumPhotoPage,
  AlbumProfile,
  AlbumSession,
  AlbumUpload,
} from "@/lib/types";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Home,
  ImagePlus,
  Images,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Send,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { AlbumStories } from "./AlbumStories";
import { FeedVideo, mediaFrames, stillUrl } from "./AlbumMedia";
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type PreparedPhoto = {
  id: string;
  file: File;
  preview: string;
  width: number;
  height: number;
};

type UploadingPhoto = PreparedPhoto & {
  author: AlbumProfile;
};

const storageKey = (slug: string) => `wedding_album_session_${slug}`;

function headers(session: AlbumSession | null, write = false) {
  if (!session) return {};
  return {
    "X-Album-Token": session.token,
    ...(write ? { "X-Album-CSRF": session.csrfToken } : {}),
  };
}

function messageFrom(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function albumUploadUrl(slug: string) {
  const path = `album/events/${encodeURIComponent(slug)}/photos`;
  if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
    return `/api/backend/${path}`;
  }
  return `https://api.anneliseecarlos.site/api/v1/${path}`;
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

function Avatar({ profile, large = false }: { profile: AlbumProfile; large?: boolean }) {
  return (
    <span className={`album-avatar ${large ? "album-avatar--large" : ""}`}>
      {profile.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatarUrl} alt="" />
      ) : (
        initials(profile.displayName)
      )}
    </span>
  );
}

async function prepareImage(file: File): Promise<PreparedPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name} não é uma imagem.`);
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error(`${file.name} ultrapassa 20 MB.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`Não foi possível abrir ${file.name}. Use JPG, PNG, WebP ou uma foto compatível.`);
  }
  const maximum = 2000;
  const scale = Math.min(1, maximum / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Seu navegador não conseguiu preparar a imagem.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("Falha ao comprimir a imagem."))),
      "image/jpeg",
      0.82,
    ),
  );
  const base = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "foto";
  const compressed = new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  return {
    id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
    file: compressed,
    preview: URL.createObjectURL(compressed),
    width,
    height,
  };
}

type CarouselImage = AlbumPhotoImage;

function imagesFor(photo: AlbumPhoto): CarouselImage[] {
  return mediaFrames(photo);
}

function postKind(photo: AlbumPhoto) {
  const frames = imagesFor(photo);
  const video = frames.some((image) => image.mediaType === "VIDEO");
  if (frames.length > 1) return `${frames.length} ${video ? "mídias" : "fotos"}`;
  return video ? "vídeo" : "1 momento";
}

function AlbumCarousel({
  images,
  alt,
  onOpen,
  uploading = false,
  progress = 0,
}: {
  images: CarouselImage[];
  alt: string;
  onOpen?: (index: number) => void;
  uploading?: boolean;
  progress?: number;
}) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const didSwipe = useRef(false);
  const current = images[index] ?? images[0];
  const natural = current?.mediaType === "VIDEO";
  const ratio = current && current.width > 0 && current.height > 0
    ? natural
      ? current.width / current.height
      : Math.min(1.91, Math.max(0.8, current.width / current.height))
    : 1;

  function move(direction: -1 | 1) {
    setIndex((value) => Math.min(images.length - 1, Math.max(0, value + direction)));
  }

  return (
    <div
      className={`album-post-image album-carousel${natural ? " album-carousel--natural" : ""}`}
      style={{ aspectRatio: String(ratio) }}
      onTouchStart={(event) => {
        didSwipe.current = false;
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return;
        const distance = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
        if (Math.abs(distance) > 45) {
          didSwipe.current = true;
          move(distance > 0 ? -1 : 1);
        }
        touchStart.current = null;
      }}
    >
      <div
        className="album-carousel-track"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {images.map((image, imageIndex) =>
          image.mediaType === "VIDEO" ? (
            <div className="album-carousel-slide album-carousel-slide--video" key={image.id}>
              <FeedVideo
                src={image.imageUrl}
                poster={stillUrl(image)}
                active={imageIndex === index}
                label={`${alt}, vídeo ${imageIndex + 1} de ${images.length}`}
              />
            </div>
          ) : onOpen ? (
            <button
              type="button"
              className="album-carousel-slide"
              key={image.id}
              onClick={() => {
                if (didSwipe.current) {
                  didSwipe.current = false;
                  return;
                }
                onOpen(imageIndex);
              }}
              aria-label={`${alt}, imagem ${imageIndex + 1} de ${images.length}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.imageUrl} alt="" loading="lazy" />
            </button>
          ) : (
            <span className="album-carousel-slide" key={image.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.imageUrl} alt="" />
            </span>
          ),
        )}
      </div>
      {images.length > 1 && (
        <>
          <span className="album-carousel-count">{index + 1}/{images.length}</span>
          {index > 0 && (
            <button
              type="button"
              className="album-carousel-arrow album-carousel-arrow--left"
              onClick={() => move(-1)}
              aria-label="Foto anterior"
            >
              <ChevronLeft />
            </button>
          )}
          {index < images.length - 1 && (
            <button
              type="button"
              className="album-carousel-arrow album-carousel-arrow--right"
              onClick={() => move(1)}
              aria-label="Próxima foto"
            >
              <ChevronRight />
            </button>
          )}
          <div className="album-carousel-dots" aria-hidden="true">
            {images.map((image, dotIndex) => (
              <span className={dotIndex === index ? "is-active" : ""} key={image.id} />
            ))}
          </div>
        </>
      )}
      {uploading && (
        <span className="album-uploading-badge">
          <LoaderCircle className="spin" />
          {progress < 100 ? `Enviando ${progress}%` : "Processando..."}
        </span>
      )}
    </div>
  );
}

export function AlbumExperience({ slug }: { slug: string }) {
  const [event, setEvent] = useState<AlbumEvent | null>(null);
  const [session, setSession] = useState<AlbumSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [photos, setPhotos] = useState<AlbumPhoto[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sort, setSort] = useState<"recent" | "popular">("recent");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [onboarding, setOnboarding] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [name, setName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [prepared, setPrepared] = useState<PreparedPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState<UploadingPhoto[]>([]);
  const [progress, setProgress] = useState(0);
  const [uploadToken, setUploadToken] = useState<string | null>(null);
  const [uploadReset, setUploadReset] = useState(0);
  const [activePhoto, setActivePhoto] = useState<AlbumPhoto | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxView, setLightboxView] = useState<"photo" | "comments">("photo");
  const [comments, setComments] = useState<AlbumComment[]>([]);
  const [comment, setComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const uploadingPostRef = useRef<HTMLElement>(null);

  useEffect(() => {
    apiFetch<AlbumEvent>(`album/events/${encodeURIComponent(slug)}`)
      .then(setEvent)
      .catch((reason) => setError(messageFrom(reason, "Álbum não encontrado.")));
    let cancelled = false;
    window.queueMicrotask(() => {
      if (cancelled) return;
      try {
        const stored = window.localStorage.getItem(storageKey(slug));
        if (stored) {
          const restored = JSON.parse(stored) as AlbumSession;
          setSession(restored);
          setName(restored.profile.displayName);
        } else {
          setOnboarding(true);
        }
      } catch {
        window.localStorage.removeItem(storageKey(slug));
        setOnboarding(true);
      } finally {
        setSessionLoaded(true);
      }
    });
    return () => { cancelled = true; };
  }, [slug]);

  const loadPage = useCallback(
    async (targetPage: number, replace = false) => {
      if (targetPage === 0) setLoadingFeed(true);
      else setLoadingMore(true);
      try {
        const data = await apiFetch<AlbumPhotoPage>(
          `album/events/${encodeURIComponent(slug)}/photos?page=${targetPage}&size=18&sort=${sort}`,
          { headers: headers(session) },
        );
        setPhotos((current) => (replace ? data.content : [...current, ...data.content]));
        setPage(targetPage);
        setHasMore(targetPage + 1 < data.totalPages);
      } catch (reason) {
        setError(messageFrom(reason, "Não foi possível carregar as fotos."));
      } finally {
        setLoadingFeed(false);
        setLoadingMore(false);
      }
    },
    [session, slug, sort],
  );

  useEffect(() => {
    if (!sessionLoaded) return;
    window.queueMicrotask(() => void loadPage(0, true));
  }, [loadPage, sessionLoaded]);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loadingMore && !loadingFeed) {
          void loadPage(page + 1);
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loadPage, loadingFeed, loadingMore, page]);

  useEffect(() => {
    if (!uploadingPhotos.length) return;
    uploadingPostRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [uploadingPhotos.length]);

  useEffect(() => {
    if (!activePhoto) return;
    apiFetch<AlbumComment[]>(
      `album/events/${encodeURIComponent(slug)}/photos/${activePhoto.id}/comments`,
    )
      .then(setComments)
      .catch((reason) => setError(messageFrom(reason, "Não foi possível abrir os comentários.")));
  }, [activePhoto, slug]);

  useEffect(() => {
    if (!onboarding && !profileOpen && !activePhoto) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [activePhoto, onboarding, profileOpen]);

  useEffect(() => {
    if (!activePhoto && !profileOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (activePhoto) setActivePhoto(null);
      else setProfileOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [activePhoto, profileOpen]);

  function saveSession(value: AlbumSession) {
    setSession(value);
    setEvent(value.event);
    setName(value.profile.displayName);
    window.localStorage.setItem(storageKey(slug), JSON.stringify(value));
  }

  async function start(eventForm: FormEvent) {
    eventForm.preventDefault();
    setSavingProfile(true);
    setError("");
    try {
      const created = await apiFetch<AlbumSession>(
        `album/events/${encodeURIComponent(slug)}/session`,
        { method: "POST", body: JSON.stringify({ displayName: name }) },
      );
      saveSession(created);
      setOnboarding(false);
      setNotice("Pronto! Este aparelho já pode participar do álbum.");
    } catch (reason) {
      setError(messageFrom(reason, "Não foi possível criar sua participação."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function updateProfile(eventForm: FormEvent) {
    eventForm.preventDefault();
    if (!session) return;
    setSavingProfile(true);
    setError("");
    try {
      const profile = await apiFetch<AlbumProfile>(
        `album/events/${encodeURIComponent(slug)}/profile`,
        {
          method: "PUT",
          headers: headers(session, true),
          body: JSON.stringify({ displayName: name }),
        },
      );
      const updated = { ...session, profile };
      saveSession(updated);
      setProfileOpen(false);
      setNotice("Seu perfil foi atualizado.");
    } catch (reason) {
      setError(messageFrom(reason, "Não foi possível atualizar seu perfil."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function updateAvatar(file: File) {
    if (!session) return;
    setSavingProfile(true);
    setError("");
    let avatar: PreparedPhoto | null = null;
    try {
      avatar = await prepareImage(file);
      const data = new FormData();
      data.append("file", avatar.file);
      const profile = await apiFetch<AlbumProfile>(
        `album/events/${encodeURIComponent(slug)}/profile/avatar`,
        { method: "PUT", headers: headers(session, true), body: data },
      );
      saveSession({ ...session, profile });
      setNotice("Foto de perfil atualizada.");
    } catch (reason) {
      setError(messageFrom(reason, "Não foi possível atualizar a foto de perfil."));
    } finally {
      if (avatar) URL.revokeObjectURL(avatar.preview);
      setSavingProfile(false);
    }
  }

  async function selectFiles(change: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(change.target.files ?? []).slice(0, 6);
    change.target.value = "";
    if (!selected.length) return;
    setPreparing(true);
    setError("");
    prepared.forEach((item) => URL.revokeObjectURL(item.preview));
    try {
      const next: PreparedPhoto[] = [];
      for (const file of selected) next.push(await prepareImage(file));
      setPrepared(next);
      setUploadToken(null);
      setUploadReset((current) => current + 1);
    } catch (reason) {
      setError(messageFrom(reason, "Não foi possível preparar as fotos."));
    } finally {
      setPreparing(false);
    }
  }

  function clearPrepared() {
    prepared.forEach((item) => URL.revokeObjectURL(item.preview));
    setPrepared([]);
    setProgress(0);
  }

  async function uploadPhotos() {
    if (!session) {
      setOnboarding(true);
      return;
    }
    if (!prepared.length || !uploadToken) return;
    setUploading(true);
    setUploadingPhotos(prepared.map((item) => ({ ...item, author: session.profile })));
    setProgress(0);
    setError("");
    try {
      const data = new FormData();
      prepared.forEach((item) => data.append("files", item.file));
      data.append("turnstileToken", uploadToken);
      const result = await new Promise<AlbumUpload>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", albumUploadUrl(slug));
        request.setRequestHeader("X-Album-Token", session.token);
        request.setRequestHeader("X-Album-CSRF", session.csrfToken);
        request.upload.onprogress = (progressEvent) => {
          if (progressEvent.lengthComputable) {
            setProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        };
        request.onload = () => {
          let body: AlbumUpload | { detail?: string } | null = null;
          try {
            body = JSON.parse(request.responseText) as AlbumUpload | { detail?: string };
          } catch {
          }
          if (request.status >= 200 && request.status < 300 && body && "photos" in body) {
            resolve(body);
          } else {
            reject(new ApiError(request.status, body && "detail" in body && body.detail
              ? body.detail
              : "Não foi possível enviar as fotos."));
          }
        };
        request.onerror = () => reject(new Error("A conexão foi interrompida durante o envio."));
        request.send(data);
      });
      const published = result.photos.filter((photo) => photo.status === "APPROVED");
      if (published.length) {
        setPhotos((current) => [
          ...published,
          ...current.filter((photo) => !published.some((item) => item.id === photo.id)),
        ]);
        setEvent((current) => current
          ? { ...current, approvedPhotos: current.approvedPhotos + published.length }
          : current);
      }
      setUploadingPhotos([]);
      clearPrepared();
      setUploadReset((current) => current + 1);
      setNotice(
        result.pendingReview
          ? "Fotos recebidas! Elas aparecerão após a aprovação dos noivos."
          : "Fotos publicadas no álbum!",
      );
    } catch (reason) {
      setUploadingPhotos([]);
      setError(messageFrom(reason, "Não foi possível enviar as fotos."));
      setUploadReset((current) => current + 1);
    } finally {
      setUploading(false);
    }
  }

  async function toggleLike(photo: AlbumPhoto) {
    if (!session) {
      setOnboarding(true);
      return;
    }
    const optimistic = {
      ...photo,
      likedByMe: !photo.likedByMe,
      likes: Math.max(0, photo.likes + (photo.likedByMe ? -1 : 1)),
    };
    setPhotos((current) => current.map((item) => (item.id === photo.id ? optimistic : item)));
    if (activePhoto?.id === photo.id) setActivePhoto(optimistic);
    try {
      const result = await apiFetch<{ liked: boolean; likes: number }>(
        `album/events/${encodeURIComponent(slug)}/photos/${photo.id}/likes`,
        { method: "POST", headers: headers(session, true), body: JSON.stringify({}) },
      );
      const confirmed = { ...photo, likedByMe: result.liked, likes: result.likes };
      setPhotos((current) => current.map((item) => (item.id === photo.id ? confirmed : item)));
      if (activePhoto?.id === photo.id) setActivePhoto(confirmed);
    } catch (reason) {
      setPhotos((current) => current.map((item) => (item.id === photo.id ? photo : item)));
      if (activePhoto?.id === photo.id) setActivePhoto(photo);
      setError(messageFrom(reason, "Não foi possível curtir esta foto."));
    }
  }

  async function sendComment(eventForm: FormEvent) {
    eventForm.preventDefault();
    if (!session) {
      setOnboarding(true);
      return;
    }
    if (!activePhoto || !comment.trim()) return;
    setSendingComment(true);
    setError("");
    try {
      const created = await apiFetch<AlbumComment>(
        `album/events/${encodeURIComponent(slug)}/photos/${activePhoto.id}/comments`,
        {
          method: "POST",
          headers: headers(session, true),
          body: JSON.stringify({ body: comment.trim() }),
        },
      );
      if (created.status === "APPROVED") {
        setComments((current) => [...current, created]);
        const updated = { ...activePhoto, comments: activePhoto.comments + 1 };
        setActivePhoto(updated);
        setPhotos((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        setNotice("Comentário publicado.");
      } else {
        setNotice("Comentário recebido e enviado para revisão.");
      }
      setComment("");
    } catch (reason) {
      setError(messageFrom(reason, "Eita parece que houve um problema :(, por favor tente novamente mais tarde."));
    } finally {
      setSendingComment(false);
    }
  }

  function openUpload() {
    if (!session) setOnboarding(true);
    else inputRef.current?.click();
  }

  function openPhoto(
    photo: AlbumPhoto,
    imageIndex = 0,
    view: "photo" | "comments" = "photo",
  ) {
    setComments([]);
    setComment("");
    setActiveImageIndex(imageIndex);
    setLightboxView(view);
    setActivePhoto(photo);
  }

  function closePhoto() {
    setActivePhoto(null);
    setComments([]);
    setComment("");
  }

  function movePhoto(direction: -1 | 1) {
    if (!activePhoto) return;
    const lastIndex = imagesFor(activePhoto).length - 1;
    setActiveImageIndex((index) => Math.min(lastIndex, Math.max(0, index + direction)));
  }

  const activeImages = activePhoto ? imagesFor(activePhoto) : [];
  const activeImage = activeImages[activeImageIndex] ?? activeImages[0];
  const heroMoments = photos
    .flatMap(imagesFor)
    .map((image) => ({ image, src: image.mediaType === "VIDEO" ? stillUrl(image) : image.imageUrl }))
    .filter((item) => item.src)
    .slice(0, 3);

  return (
    <main className="album-page">
      <header className="album-header">
        <Link href="/" className="album-brand" aria-label="Voltar ao site do casamento">
          <img className="brand-monogram" src="/images/casorio-monogram.png" alt="Annelise e Carlos" />
        </Link>
        <div className="album-header-title">
          <small>Nosso casamento</small>
          <strong>Álbum compartilhado</strong>
        </div>
        <div className="album-header-actions">
          <Link href="/" className="album-icon-button" aria-label="Ir para a página inicial">
            <Home />
          </Link>
          {session && (
            <button
              type="button"
              className="album-profile-button"
              onClick={() => {
                setName(session.profile.displayName);
                setProfileOpen(true);
              }}
            >
              <Avatar profile={session.profile} />
              <span>{session.profile.displayName}</span>
            </button>
          )}
        </div>
      </header>

      <section className="album-intro">
        <div className="album-intro-copy">
          <span className="album-live-pill">
            <i /> {event?.uploadsEnabled ? "Álbum aberto" : "Álbum para recordar"}
          </span>
          <h1>Nosso álbum</h1>
          <span className="album-intro-description">
            Compartilhe os momentos que você está vivendo com a gente. Poste suas fotos e faça parte das lembranças do nosso casamento.
          </span>
          <div className="album-intro-actions">
            <button
              type="button"
              className="album-upload-button album-hero-upload"
              onClick={openUpload}
              disabled={preparing || !event?.uploadsEnabled}
            >
              <ImagePlus /> Adicionar foto
            </button>
            <a href="#memorias">Explorar as memórias</a>
          </div>
          <div className="album-hero-stats" aria-label="Resumo do álbum">
            <span><strong>{event?.approvedPhotos ?? 0}</strong> memórias</span>
            <span><strong>{event?.guests ?? 0}</strong> convidados</span>
          </div>
        </div>

        <div className={`album-hero-collage ${heroMoments.length ? "" : "is-empty"}`} aria-label="Destaques do álbum">
          {heroMoments.length ? (
            heroMoments.map((item, index) => (
              <figure key={item.image.id} className={`album-hero-photo album-hero-photo--${index + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.src} alt="Foto compartilhada no álbum" />
              </figure>
            ))
          ) : (
            <figure className="album-hero-placeholder">
              <img src="/images/casorio-monogram.png" alt="" />
              <figcaption>As fotos de quem estava lá entram aqui.</figcaption>
            </figure>
          )}
          {heroMoments.length > 0 && (
            <span className="album-collage-note"><Camera /> memórias de quem viveu</span>
          )}
        </div>
      </section>

      {error && (
        <div className="album-toast album-toast--error" role="alert">
          <span>{error}</span><button type="button" onClick={() => setError("")}><X /></button>
        </div>
      )}
      {notice && (
        <div className="album-toast album-toast--success" role="status">
          <Check /><span>{notice}</span><button type="button" onClick={() => setNotice("")}><X /></button>
        </div>
      )}

      <section className="album-composer">
        <div className="album-composer-copy">
          {session ? (
            <Avatar profile={session.profile} />
          ) : (
            <span className="album-composer-icon"><Camera /></span>
          )}
          <div>
            <span className="album-composer-eyebrow">Compartilhe no álbum</span>
            <strong>Qual momento você quer guardar?</strong>
            <span>Publique até 6 fotos de uma vez.</span>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          hidden
          onChange={(change) => void selectFiles(change)}
        />
        <button
          type="button"
          className="album-upload-button"
          onClick={openUpload}
          disabled={preparing || !event?.uploadsEnabled}
        >
          {preparing ? <LoaderCircle className="spin" /> : <ImagePlus />}
          {event?.uploadsEnabled ? (preparing ? "Preparando..." : "Adicionar fotos") : "Envios encerrados"}
        </button>

        {prepared.length > 0 && (
          <div className="album-upload-panel">
            <div className="album-previews">
              {prepared.map((item) => (
                <span key={item.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.preview} alt="Prévia da foto escolhida" />
                </span>
              ))}
              <button type="button" onClick={openUpload} aria-label="Escolher outras fotos"><Pencil /></button>
            </div>
            <div className="album-upload-confirm">
              <TurnstileWidget action="album_upload" onTokenChange={setUploadToken} resetKey={uploadReset} />
              {uploading && (
                <div className="album-progress" aria-label={`Envio ${progress}%`}>
                  <span style={{ width: `${progress}%` }} />
                  <small>{progress < 100 ? `Enviando ${progress}%` : "Processando com segurança..."}</small>
                </div>
              )}
              <div>
                <button type="button" className="album-text-button" onClick={clearPrepared} disabled={uploading}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="album-upload-button"
                  onClick={() => void uploadPhotos()}
                  disabled={uploading || !uploadToken}
                >
                  {uploading ? <LoaderCircle className="spin" /> : <Upload />}
                  {uploading ? "Enviando..." : `Compartilhar ${prepared.length} foto${prepared.length > 1 ? "s" : ""}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <AlbumStories slug={slug} />

      <section className="album-feed-section" id="memorias">
        <div className="album-feed-heading">
          <div>
            <p>Memórias do dia</p>
            <h2>Momentos compartilhados</h2>
            <span>{event?.approvedPhotos ?? 0} registros feitos pelos convidados</span>
          </div>
          <div className="album-sort" aria-label="Ordenação do álbum">
            <button type="button" className={sort === "recent" ? "is-active" : ""} onClick={() => setSort("recent")}>Recentes</button>
            <button type="button" className={sort === "popular" ? "is-active" : ""} onClick={() => setSort("popular")}>Mais amadas</button>
          </div>
        </div>

        {loadingFeed && !uploadingPhotos.length ? (
          <div className="album-feed-loading"><LoaderCircle className="spin" /><span>Revelando as memórias...</span></div>
        ) : photos.length || uploadingPhotos.length ? (
          <div className="album-feed">
            {uploadingPhotos.length > 0 && (
              <article
                className="album-post album-post--uploading"
                key={uploadingPhotos[0].id}
                ref={uploadingPostRef}
                aria-busy="true"
              >
                <header>
                  <Avatar profile={uploadingPhotos[0].author} />
                  <div><strong>{uploadingPhotos[0].author.displayName}</strong><small>enviando agora</small></div>
                </header>
                <AlbumCarousel
                  images={uploadingPhotos.map((photo) => ({
                    id: photo.id,
                    imageUrl: photo.preview,
                    width: photo.width,
                    height: photo.height,
                  }))}
                  alt="Prévia das fotos sendo enviadas"
                  uploading
                  progress={progress}
                />
                <footer className="album-post-upload-footer">
                  <div className="album-post-upload-track">
                    <span style={{ width: `${Math.max(progress, progress === 100 ? 100 : 4)}%` }} />
                  </div>
                  <strong>{progress < 100 ? "Sua publicação já está no feed" : "Só mais um instante..."}</strong>
                </footer>
              </article>
            )}
            {photos.map((photo) => (
              <article className="album-post" key={photo.id}>
                <header>
                  <Avatar profile={photo.author} />
                  <div><strong>{photo.author.displayName}</strong><small>{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(photo.createdAt))}</small></div>
                  <span className="album-post-kind">
                    {postKind(photo)}
                  </span>
                </header>
                <AlbumCarousel
                  images={imagesFor(photo)}
                  alt={`Momento compartilhado por ${photo.author.displayName}`}
                  onOpen={(imageIndex) => openPhoto(photo, imageIndex)}
                />
                <footer>
                  <div className="album-post-actions">
                    <button type="button" className={photo.likedByMe ? "is-liked" : ""} onClick={() => void toggleLike(photo)} aria-label={photo.likedByMe ? "Descurtir foto" : "Curtir foto"}>
                      <Heart fill={photo.likedByMe ? "currentColor" : "none"} />
                      <span>{photo.likedByMe ? "Curtido" : "Curtir"}</span>
                    </button>
                    <button type="button" onClick={() => openPhoto(photo, 0, "comments")} aria-label="Abrir comentários">
                      <MessageCircle />
                      <span>Comentar</span>
                    </button>
                    <button type="button" className="album-post-open" onClick={() => openPhoto(photo)}>
                      <Images /><span>{imagesFor(photo).some((image) => image.mediaType === "VIDEO") ? "Ver vídeo" : "Ver foto"}</span>
                    </button>
                  </div>
                  <div className="album-post-engagement">
                    <strong className="album-post-likes">{photo.likes} {photo.likes === 1 ? "curtida" : "curtidas"}</strong>
                    <button type="button" className="album-post-comments-link" onClick={() => openPhoto(photo, 0, "comments")}>
                      {photo.comments ? `${photo.comments} ${photo.comments === 1 ? "comentário" : "comentários"}` : "Seja o primeiro a comentar"}
                    </button>
                  </div>
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <div className="album-empty">
            <Camera />
            <h3>A primeira memória pode ser sua.</h3>
            <p>Assim que alguém enviar uma foto, ela aparecerá aqui para todos.</p>
            {event?.uploadsEnabled && (
              <button type="button" className="album-upload-button" onClick={openUpload}>
                <ImagePlus /> Publicar a primeira foto
              </button>
            )}
          </div>
        )}
        <div ref={sentinelRef} className="album-sentinel">
          {loadingMore && <LoaderCircle className="spin" />}
        </div>
      </section>

      <footer className="album-footer">
        <span>A <i>&</i> C</span><p>Feito de amor e das memórias de quem esteve conosco.</p>
      </footer>

      {event?.uploadsEnabled && (
        <button
          type="button"
          className="album-mobile-upload"
          onClick={openUpload}
          aria-label="Adicionar fotos ao álbum"
        >
          <ImagePlus /> <span>Publicar</span>
        </button>
      )}

      {(onboarding || profileOpen) && typeof document !== "undefined" && createPortal(
        <div className="album-modal-backdrop" role="presentation">
          <section className="album-profile-modal" role="dialog" aria-modal="true" aria-label={onboarding ? "Participar do álbum" : "Editar perfil"}>
            {!onboarding && <button type="button" className="album-modal-close" onClick={() => setProfileOpen(false)}><X /></button>}
            <span className="album-profile-art"><UserRound /></span>
            <p>{onboarding ? "Bem-vindo ao nosso álbum" : "Seu perfil"}</p>
            <h2>{onboarding ? "Como podemos chamar você?" : "Deixe sua marca nas memórias"}</h2>
            <span className="album-profile-description">Sem cadastro e sem senha. Sua identificação fica guardada somente neste aparelho.</span>
            {!onboarding && session && (
              <label className="album-avatar-picker">
                <Avatar profile={session.profile} large />
                <span><Camera /> Trocar foto</span>
                <input type="file" accept="image/*" hidden disabled={savingProfile} onChange={(change) => {
                  const file = change.target.files?.[0];
                  if (file) void updateAvatar(file);
                }} />
              </label>
            )}
            <form onSubmit={onboarding ? start : updateProfile}>
              <label>Seu nome ou apelido
                <input autoFocus required autoComplete="name" enterKeyHint="go" maxLength={60} value={name} onChange={(change) => setName(change.target.value)} placeholder="Ex.: Tia Ana" />
              </label>
              <button className="album-upload-button" type="submit" disabled={savingProfile || !name.trim()}>
                {savingProfile ? <LoaderCircle className="spin" /> : !onboarding ? <Check /> : null}
                {savingProfile ? "Salvando..." : onboarding ? "Entrar no álbum" : "Salvar perfil"}
              </button>
            </form>
            {onboarding && <Link href="/"><ArrowLeft /> Voltar ao site do casamento</Link>}
          </section>
        </div>,
        document.body,
      )}

      {activePhoto && typeof document !== "undefined" && createPortal(
        <div className={`album-lightbox album-lightbox--${lightboxView}`} role="dialog" aria-modal="true" aria-label="Foto e comentários">
          <button type="button" className="album-lightbox-close" onClick={closePhoto} aria-label="Fechar foto e comentários"><X /></button>
          {activeImageIndex > 0 && (
            <button type="button" className="album-lightbox-arrow album-lightbox-arrow--left" onClick={() => movePhoto(-1)} aria-label="Foto anterior"><ChevronLeft /></button>
          )}
          <div className="album-lightbox-image">
            {activeImage && (
              <>
                {activeImage.mediaType === "VIDEO" ? (
                  <FeedVideo
                    src={activeImage.imageUrl}
                    poster={stillUrl(activeImage)}
                    active
                    layout="natural"
                    width={activeImage.width}
                    height={activeImage.height}
                    label={`Vídeo de ${activePhoto.author.displayName}`}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={activeImage.imageUrl} alt={`Foto de ${activePhoto.author.displayName}`} />
                )}
                {activeImages.length > 1 && (
                  <span className="album-lightbox-count">{activeImageIndex + 1}/{activeImages.length}</span>
                )}
              </>
            )}
          </div>
          <aside className="album-comments-panel">
            <header><Avatar profile={activePhoto.author} /><div><strong>{activePhoto.author.displayName}</strong><small>Compartilhou este momento</small></div><button type="button" className="album-comments-close" onClick={closePhoto} aria-label="Fechar comentários"><X /></button></header>
            <div className="album-comments-list">
              {comments.length ? comments.map((item) => (
                <article key={item.id}><Avatar profile={item.author} /><div><strong>{item.author.displayName}</strong><p>{item.body}</p><small>{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(item.createdAt))}</small></div></article>
              )) : <div className="album-comments-empty"><MessageCircle /><span>Seja o primeiro a comentar.</span></div>}
            </div>
            <div className="album-comments-actions">
              <button type="button" className={activePhoto.likedByMe ? "is-liked" : ""} onClick={() => void toggleLike(activePhoto)}><Heart fill={activePhoto.likedByMe ? "currentColor" : "none"} /> {activePhoto.likes} curtidas</button>
              <span>{activePhoto.comments} comentários</span>
            </div>
            <form className="album-comment-form" onSubmit={sendComment}>
              <div className="album-comment-compose">
                <input enterKeyHint="send" maxLength={300} value={comment} onChange={(change) => setComment(change.target.value)} placeholder="Escreva um carinho..." />
                <button type="submit" disabled={!comment.trim() || sendingComment} aria-label="Enviar comentário">
                  {sendingComment ? <LoaderCircle className="spin" /> : <Send />}
                  <span>{sendingComment ? "Enviando" : "Enviar"}</span>
                </button>
              </div>
            </form>
          </aside>
          {activeImageIndex < activeImages.length - 1 && (
            <button type="button" className="album-lightbox-arrow album-lightbox-arrow--right" onClick={() => movePhoto(1)} aria-label="Próxima foto"><ChevronRight /></button>
          )}
        </div>,
        document.body,
      )}

      <nav className="album-dock" aria-label="Durante a festa">
        <Link href="/"><Home /><span>Início</span></Link>
        <a href="#memorias"><Images /><span>Álbum</span></a>
        <button type="button" onClick={openUpload} disabled={!event?.uploadsEnabled}><ImagePlus /><span>Publicar</span></button>
        <Link href="/rsvp"><Heart /><span>RSVP</span></Link>
        <Link href="/#detalhes"><Camera /><span>Casamento</span></Link>
      </nav>
    </main>
  );
}
