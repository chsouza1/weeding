"use client";

import { useEventSettings } from "@/components/site/EventProvider";
import { coupleNames } from "@/lib/event-settings";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { restoreAlbumSession } from "@/lib/album-session";
import { ApiError, apiFetch } from "@/lib/api";
import {
  type IssuedUpload,
  type PrepareResponse,
  compressPhoto,
  declaration,
  isAllowedPhoto,
  isAllowedVideo,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  sendToStorage,
} from "@/lib/direct-upload";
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
  Bell,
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
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { FeedVideo, mediaFrames, stillUrl } from "./AlbumMedia";
import { AlbumNotifications } from "./AlbumNotifications";
import {
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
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
  mediaType: "IMAGE" | "VIDEO";
  durationSeconds?: number;
  poster?: File | null;
  posterPreview?: string | null;
};

function looksLikeVideo(file: File) {
  return file.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(file.name);
}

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
  if (!isAllowedPhoto(file)) throw new Error("Este formato de arquivo não é permitido.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("A foto ultrapassa o limite de 20 MB.");
  const image = await compressPhoto(file, { maxEdge: 2000, quality: 0.82, maxSourceBytes: MAX_PHOTO_BYTES });
  return {
    id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
    file: image.file,
    preview: URL.createObjectURL(image.file),
    width: image.width,
    height: image.height,
    mediaType: "IMAGE",
  };
}

type CapturedPoster = {
  width: number;
  height: number;
  duration: number;
  poster: File | null;
};

function waitForMedia(target: EventTarget, success: string, ms: number) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => finish(new Error(success)), ms);
    const onSuccess = () => finish();
    const onError = () => finish(new Error("video"));
    function finish(error?: Error) {
      window.clearTimeout(timer);
      target.removeEventListener(success, onSuccess);
      target.removeEventListener("error", onError);
      if (error) reject(error);
      else resolve();
    }
    target.addEventListener(success, onSuccess, { once: true });
    target.addEventListener("error", onError, { once: true });
  });
}

function seekVideo(video: HTMLVideoElement, time: number) {
  if (Math.abs(video.currentTime - time) < 0.03 && video.readyState >= 2) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      reject(new Error("seek"));
    }, 1500);
    const onSeeked = () => {
      window.clearTimeout(timer);
      resolve();
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    try {
      video.currentTime = time;
    } catch (error) {
      window.clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      reject(error instanceof Error ? error : new Error("seek"));
    }
  });
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

// An undecoded video buffer is stored as empty YUV and paints as flat chroma green.
function frameLooksUndecoded(context: CanvasRenderingContext2D, width: number, height: number) {
  let data: Uint8ClampedArray;
  try {
    data = context.getImageData(0, 0, width, height).data;
  } catch {
    return false;
  }
  const pixels = width * height;
  const step = Math.max(1, Math.floor(pixels / 360));
  let count = 0;
  let chroma = 0;
  let black = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumR2 = 0;
  let sumG2 = 0;
  let sumB2 = 0;
  for (let pixel = 0; pixel < pixels; pixel += step) {
    const index = pixel * 4;
    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];
    sumR += red;
    sumG += green;
    sumB += blue;
    sumR2 += red * red;
    sumG2 += green * green;
    sumB2 += blue * blue;
    count += 1;
    if (green > 70 && red < 45 && blue < 45 && green > red * 2 && green > blue * 2) chroma += 1;
    if (red < 10 && green < 10 && blue < 10) black += 1;
  }
  if (!count) return true;
  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;
  const variance = sumR2 / count - meanR * meanR + (sumG2 / count - meanG * meanG) + (sumB2 / count - meanB * meanB);
  if (chroma / count > 0.82) return true;
  if (black / count > 0.96) return true;
  return variance < 90 && meanG > meanR + 24 && meanG > meanB + 24;
}

function canvasFile(canvas: HTMLCanvasElement) {
  return new Promise<File | null>((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob && blob.size > 0 ? new File([blob], "capa.jpg", { type: "image/jpeg" }) : null);
    }, "image/jpeg", 0.82);
  });
}

async function drawGoodFrame(video: HTMLVideoElement, width: number, height: number, duration: number) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 900 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const points = [0.12, 0.45, 1, 2].filter((time) => duration <= 0 || time < Math.max(0.05, duration - 0.04));
  if (!points.length) points.push(0);

  const paint = async () => {
    await nextFrame();
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (frameLooksUndecoded(context, canvas.width, canvas.height)) return null;
    return canvasFile(canvas);
  };

  for (const time of points) {
    try {
      await seekVideo(video, time);
      const poster = await paint();
      if (poster) return poster;
    } catch {
      // Try a later timestamp. The first decoded sample is often blank.
    }
  }

  try {
    await video.play();
    await new Promise((resolve) => window.setTimeout(resolve, 180));
    video.pause();
    return await paint();
  } catch {
    return null;
  }
}

async function captureFromVideo(preview: string): Promise<CapturedPoster> {
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("playsinline", "");
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:fixed;left:0;top:0;width:64px;height:64px;opacity:0.02;overflow:hidden;pointer-events:none;z-index:-1;";
  video.style.width = "64px";
  video.style.height = "64px";
  holder.appendChild(video);
  document.body.appendChild(holder);
  const empty = (width = 0, height = 0, duration = 0): CapturedPoster => ({ width, height, duration, poster: null });
  try {
    const ready = waitForMedia(video, "loadedmetadata", 2500);
    video.src = preview;
    await ready;
    const width = video.videoWidth || 0;
    const height = video.videoHeight || 0;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (!width || !height) return empty(width, height, duration);
    const poster = await drawGoodFrame(video, width, height, duration);
    return { width, height, duration, poster };
  } catch {
    return empty(
      video.videoWidth || 0,
      video.videoHeight || 0,
      Number.isFinite(video.duration) ? video.duration : 0,
    );
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    holder.remove();
  }
}

function jpegChunks(bytes: Uint8Array) {
  const found: ArrayBuffer[] = [];
  for (let start = 0; start < bytes.length - 3 && found.length < 6; start += 1) {
    if (bytes[start] !== 0xff || bytes[start + 1] !== 0xd8 || bytes[start + 2] !== 0xff) continue;
    let end = -1;
    const limit = Math.min(bytes.length - 1, start + 1_500_000);
    for (let marker = start + 10; marker < limit; marker += 1) {
      if (bytes[marker] === 0xff && bytes[marker + 1] === 0xd9) {
        end = marker + 2;
        break;
      }
    }
    if (end < 0 || end - start < 8_000) {
      start += 2;
      continue;
    }
    const copy = new ArrayBuffer(end - start);
    new Uint8Array(copy).set(bytes.subarray(start, end));
    found.push(copy);
    start = end - 1;
  }
  return found;
}

async function embeddedPoster(file: File) {
  const read = 12 * 1024 * 1024;
  const slices = [file.slice(0, Math.min(read, file.size))];
  if (file.size > read) slices.push(file.slice(file.size - read));
  let best: { file: File; width: number; height: number; area: number } | null = null;
  for (const slice of slices) {
    const bytes = new Uint8Array(await slice.arrayBuffer());
    for (const jpeg of jpegChunks(bytes)) {
      try {
        const bitmap = await createImageBitmap(new Blob([jpeg], { type: "image/jpeg" }));
        const width = bitmap.width;
        const height = bitmap.height;
        bitmap.close();
        const area = width * height;
        if (Math.min(width, height) < 80) continue;
        if (!best || area > best.area) {
          best = { file: new File([jpeg], "capa.jpg", { type: "image/jpeg" }), width, height, area };
        }
      } catch {
        // The byte range looked like a JPEG and was not one.
      }
    }
  }
  return best;
}

async function capturePoster(file: File, preview: string): Promise<CapturedPoster> {
  const captured = await captureFromVideo(preview);
  if (captured.poster) {
    return {
      width: captured.width || 720,
      height: captured.height || 1280,
      duration: captured.duration,
      poster: captured.poster,
    };
  }
  const embedded = await embeddedPoster(file);
  if (embedded) {
    return {
      width: captured.width || embedded.width || 720,
      height: captured.height || embedded.height || 1280,
      duration: captured.duration,
      poster: embedded.file,
    };
  }
  return {
    width: captured.width || 720,
    height: captured.height || 1280,
    duration: captured.duration,
    poster: null,
  };
}

function VideoStill({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const showFrame = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const time = duration > 0.2 ? Math.min(0.2, duration * 0.1) : 0;
      if (time > 0 && video.currentTime < 0.05) {
        try {
          video.currentTime = time;
        } catch {
          // The media fragment may already have selected the frame.
        }
      }
    };
    video.addEventListener("loadeddata", showFrame);
    return () => video.removeEventListener("loadeddata", showFrame);
  }, [src]);
  return (
    <video
      ref={ref}
      src={`${src}#t=0.1`}
      muted
      playsInline
      preload="auto"
      aria-label="Prévia do vídeo escolhido"
    />
  );
}

async function prepareVideo(file: File): Promise<PreparedPhoto> {
  if (!isAllowedVideo(file)) throw new Error("Este formato de arquivo não é permitido.");
  if (file.size > MAX_VIDEO_BYTES) throw new Error("O vídeo ultrapassa o limite de 300 MB.");
  const preview = URL.createObjectURL(file);
  try {
    const captured = await capturePoster(file, preview);
    return {
      id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      file,
      preview,
      width: captured.width,
      height: captured.height,
      mediaType: "VIDEO",
      durationSeconds: captured.duration,
      poster: captured.poster,
      posterPreview: captured.poster ? URL.createObjectURL(captured.poster) : null,
    };
  } catch (error) {
    URL.revokeObjectURL(preview);
    throw error;
  }
}

function releasePrepared(item: PreparedPhoto) {
  URL.revokeObjectURL(item.preview);
  if (item.posterPreview) URL.revokeObjectURL(item.posterPreview);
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

export function AlbumExperience({
  slug,
  surface = "home",
}: {
  slug: string;
  surface?: "home" | "notifications";
}) {
  const { settings } = useEventSettings();
  const [event, setEvent] = useState<AlbumEvent | null>(null);
  const [session, setSession] = useState<AlbumSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [inviteToken, setInviteToken] = useState("");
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
  const [fileProgress, setFileProgress] = useState<Record<string, number>>({});
  const [uploadToken, setUploadToken] = useState<string | null>(null);
  const [uploadReset, setUploadReset] = useState(0);
  const [activePhoto, setActivePhoto] = useState<AlbumPhoto | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxView, setLightboxView] = useState<"photo" | "comments">("photo");
  const [comments, setComments] = useState<AlbumComment[]>([]);
  const [comment, setComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [unread, setUnread] = useState(0);
  const [pendingComment, setPendingComment] = useState<string | null>(null);
  const [focusPost, setFocusPost] = useState<string | null>(null);
  const [focusComment, setFocusComment] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusHandled = useRef("");
  const sentinelRef = useRef<HTMLDivElement>(null);
  const uploadingPostRef = useRef<HTMLElement>(null);

  useEffect(() => {
    apiFetch<AlbumEvent>(`album/events/${encodeURIComponent(slug)}`)
      .then(setEvent)
      .catch((reason) => setError(messageFrom(reason, "Álbum não encontrado.")));
    let cancelled = false;
    void (async () => {
      const invitation = new URLSearchParams(window.location.hash.slice(1)).get("convite") ?? "";
      if (invitation) setInviteToken(invitation);
      try {
        const restored = await restoreAlbumSession(window.localStorage.getItem(storageKey(slug)),
          (saved) => apiFetch(`album/events/${encodeURIComponent(slug)}/notifications/unread`, { headers: headers(saved) }));
        if (cancelled) return;
        if (restored.session) {
          setSession(restored.session);
          setName(restored.session.profile.displayName);
          if (restored.unavailable) setError("A conexão com o álbum está indisponível. Sua sessão foi preservada; tente atualizar em instantes.");
        } else {
          window.localStorage.removeItem(storageKey(slug));
          setOnboarding(true);
        }
      } catch {
        if (cancelled) return;
        window.localStorage.removeItem(storageKey(slug));
        setSession(null);
        setOnboarding(true);
      } finally {
        if (!cancelled) setSessionLoaded(true);
      }
    })();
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
        if (reason instanceof ApiError && reason.status === 401) {
          window.localStorage.removeItem(storageKey(slug));
          setSession(null);
          setPhotos([]);
          setActivePhoto(null);
          setHasMore(false);
          setOnboarding(true);
        }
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
    if (!session) {
      window.queueMicrotask(() => { setLoadingFeed(false); setHasMore(false); });
      return;
    }
    window.queueMicrotask(() => void loadPage(0, true));
  }, [loadPage, sessionLoaded, session]);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (session && entry.isIntersecting && hasMore && !loadingMore && !loadingFeed) {
          void loadPage(page + 1);
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loadPage, loadingFeed, loadingMore, page, session]);

  useEffect(() => {
    if (!uploadingPhotos.length) return;
    uploadingPostRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [uploadingPhotos.length]);

  useEffect(() => {
    if (!activePhoto) return;
    apiFetch<AlbumComment[]>(
      `album/events/${encodeURIComponent(slug)}/photos/${activePhoto.id}/comments`,
      { headers: headers(session) },
    )
      .then(setComments)
      .catch((reason) => setError(messageFrom(reason, "Não foi possível abrir os comentários.")));
  }, [activePhoto, slug, session]);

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

  const syncUnread = useCallback((count: number) => setUnread(count), []);

  useEffect(() => {
    if (!session) return;
    let stop = false;
    async function refresh() {
      if (document.hidden) return;
      try {
        const data = await apiFetch<{ unread: number }>(
          `album/events/${encodeURIComponent(slug)}/notifications/unread`,
          { headers: headers(session) },
        );
        if (!stop) setUnread(data.unread);
      } catch {
        // The badge keeps the last count when the album is briefly unreachable.
      }
    }
    const timer = window.setTimeout(() => void refresh(), 0);
    const poll = window.setInterval(() => void refresh(), 20000);
    window.addEventListener("focus", refresh);
    return () => {
      stop = true;
      window.clearTimeout(timer);
      window.clearInterval(poll);
      window.removeEventListener("focus", refresh);
    };
  }, [session, slug]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFocusPost(params.get("post"));
    setFocusComment(params.get("comentario"));
  }, []);

  useEffect(() => {
    if (surface !== "home" || !focusPost || !sessionLoaded || loadingFeed) return;
    const key = `${focusPost}:${focusComment ?? ""}`;
    if (focusHandled.current === key) return;
    let cancelled = false;
    void (async () => {
      let photo = photos.find((item) => item.id === focusPost) ?? null;
      if (!photo) {
        try {
          photo = await apiFetch<AlbumPhoto>(
            `album/events/${encodeURIComponent(slug)}/photos/${focusPost}`,
            { headers: headers(session) },
          );
        } catch (reason) {
          if (!cancelled) setError(messageFrom(reason, "Esta publicação não está mais no álbum."));
          return;
        }
        if (cancelled || !photo) return;
        const found = photo;
        setPhotos((current) => (current.some((item) => item.id === found.id) ? current : [found, ...current]));
      }
      if (cancelled) return;
      focusHandled.current = key;
      const target = photo;
      window.setTimeout(() => {
        document.getElementById(`post-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
      if (focusComment) {
        setPendingComment(focusComment);
        setComments([]);
        setComment("");
        setActiveImageIndex(0);
        setLightboxView("comments");
        setActivePhoto(target);
      }
      const url = new URL(window.location.href);
      url.searchParams.delete("post");
      url.searchParams.delete("comentario");
      url.hash = `post-${target.id}`;
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    })();
    return () => {
      cancelled = true;
    };
  }, [focusComment, focusPost, loadingFeed, photos, session, sessionLoaded, slug, surface]);

  useEffect(() => {
    if (!pendingComment || !comments.some((item) => item.id === pendingComment)) return;
    document.getElementById(`comment-${pendingComment}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = window.setTimeout(() => setPendingComment(null), 0);
    return () => window.clearTimeout(timer);
  }, [comments, pendingComment]);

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
        { method: "POST", body: JSON.stringify({ displayName: name, inviteToken }) },
      );
      saveSession(created);
      setInviteToken("");
      if (window.location.hash.includes("convite=")) window.history.replaceState(null, "", window.location.pathname + window.location.search);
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
      const preparedUpload = await apiFetch<PrepareResponse>(
        `album/events/${encodeURIComponent(slug)}/profile/avatar/uploads`,
        {
          method: "POST",
          headers: headers(session, true),
          body: JSON.stringify({
            files: [declaration(avatar.file, avatar.width, avatar.height, "MEDIA")],
          }),
        },
      );
      await sendToStorage(preparedUpload.uploads, [avatar.file]);
      const profile = await apiFetch<AlbumProfile>(
        `album/events/${encodeURIComponent(slug)}/profile/avatar/complete`,
        {
          method: "POST",
          headers: headers(session, true),
          body: JSON.stringify({ uploadIds: preparedUpload.uploads.map((item) => item.id) }),
        },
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
    const selected = Array.from(change.target.files ?? []);
    change.target.value = "";
    if (!selected.length) return;
    const videos = selected.filter(looksLikeVideo);
    if (videos.length > 1 || (videos.length === 1 && selected.length > 1)) {
      setError("Envie um vídeo por vez, ou até 6 fotos. Não misture os dois.");
      return;
    }
    if (videos.length === 1 && !isAllowedVideo(videos[0])) {
      setError("Este formato de arquivo não é permitido.");
      return;
    }
    if (videos.length === 0 && selected.some((file) => !isAllowedPhoto(file))) {
      setError("Este formato de arquivo não é permitido.");
      return;
    }
    setPreparing(true);
    setError("");
    try {
      const next = videos.length === 1
        ? [await prepareVideo(videos[0])]
        : await Promise.all(selected.slice(0, 6).map((file) => prepareImage(file)));
      prepared.forEach(releasePrepared);
      setPrepared(next);
      setUploadToken(null);
      setUploadReset((current) => current + 1);
    } catch (reason) {
      setError(messageFrom(reason, "Não foi possível preparar o arquivo."));
    } finally {
      setPreparing(false);
    }
  }

  function clearPrepared() {
    prepared.forEach(releasePrepared);
    setPrepared([]);
    setProgress(0);
    setFileProgress({});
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
    setFileProgress({});
    setError("");
    const batch = prepared.flatMap((item) => {
      const files: { id: string; file: File; declared: ReturnType<typeof declaration> }[] = [{
        id: item.id,
        file: item.file,
        declared: declaration(item.file, item.width, item.height, "MEDIA", item.durationSeconds),
      }];
      if (item.poster) {
        files.push({
          id: `${item.id}-poster`,
          file: item.poster,
          declared: declaration(item.poster, item.width, item.height, "POSTER"),
        });
      }
      return files;
    });
    try {
      const preparedUpload = await apiFetch<PrepareResponse>(
        `album/events/${encodeURIComponent(slug)}/uploads`,
        {
          method: "POST",
          headers: headers(session, true),
          body: JSON.stringify({
            turnstileToken: uploadToken,
            files: batch.map((item) => item.declared),
          }),
        },
      );
      const parts = new Array<number>(batch.length).fill(0);
      await sendToStorage(preparedUpload.uploads, batch.map((item) => item.file), (index, percent) => {
        parts[index] = percent;
        const id = batch[index]?.id ?? "";
        if (!id.endsWith("-poster")) {
          setFileProgress((current) => ({ ...current, [id]: percent }));
        }
        setProgress(Math.round(parts.reduce((sum, value) => sum + value, 0) / parts.length));
      });
      const result = await apiFetch<AlbumUpload>(
        `album/events/${encodeURIComponent(slug)}/uploads/complete`,
        {
          method: "POST",
          headers: headers(session, true),
          body: JSON.stringify({ uploadIds: preparedUpload.uploads.map((item: IssuedUpload) => item.id) }),
        },
      );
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
      const video = prepared.some((item) => item.mediaType === "VIDEO");
      setNotice(
        result.pendingReview
          ? video
            ? "Vídeo recebido! Ele aparecerá após a aprovação dos noivos."
            : "Fotos recebidas! Elas aparecerão após a aprovação dos noivos."
          : video
            ? "Vídeo publicado no álbum!"
            : "Fotos publicadas no álbum!",
      );
    } catch (reason) {
      setUploadingPhotos([]);
      setError(messageFrom(
        reason,
        prepared.some((item) => item.mediaType === "VIDEO")
          ? "Não foi possível enviar o vídeo. Tente novamente."
          : "Não foi possível enviar a foto. Tente novamente.",
      ));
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

  function stayOnAlbumHome(event: MouseEvent<HTMLAnchorElement>) {
    if (surface !== "home") return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goFeed(event: MouseEvent<HTMLAnchorElement>) {
    if (surface !== "home") return;
    event.preventDefault();
    document.getElementById("memorias")?.scrollIntoView({ behavior: "smooth" });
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
  const heroMoments = photos.flatMap(imagesFor).filter((image) => image.imageUrl).slice(0, 3);
  const notifyLabel = unread > 0 ? `Notificações, ${unread} não lidas` : "Notificações";
  const unreadBadge = unread > 0 ? <small className="album-unread-badge">{unread > 9 ? "9+" : unread}</small> : null;
  const uploadChoices = prepared.length > 0 ? (
    <div className="album-upload-panel">
      <div className="album-previews">
        {prepared.map((item) => (
          <span key={item.id}>
            {item.mediaType === "VIDEO" ? (
              item.posterPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.posterPreview} alt="Prévia do vídeo escolhido" />
              ) : (
                <VideoStill src={item.preview} />
              )
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.preview} alt="Prévia da foto escolhida" />
            )}
            {item.mediaType === "VIDEO" && <small className="album-preview-kind">Vídeo</small>}
            {uploading && (
              <small className="album-preview-progress">{fileProgress[item.id] ?? 0}%</small>
            )}
          </span>
        ))}
        <button type="button" onClick={openUpload} aria-label="Escolher outros arquivos"><Pencil /></button>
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
            {uploading ? <LoaderCircle className="spin" /> : prepared.some((item) => item.mediaType === "VIDEO") ? <Video /> : <Upload />}
            {uploading
              ? "Enviando..."
              : prepared.some((item) => item.mediaType === "VIDEO")
                ? "Compartilhar vídeo"
                : `Compartilhar ${prepared.length} foto${prepared.length > 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <main className="album-page">
      <header className="album-header">
        <Link href="/" className="album-brand" aria-label="Voltar ao site do casamento">
          <img className="brand-monogram" src="/images/casorio-monogram.png" alt={coupleNames(settings)} />
        </Link>
        <div className="album-header-title">
          <small>Nosso casamento</small>
          <strong>Álbum compartilhado</strong>
        </div>
        <div className="album-header-actions">
          <Link href="/album" className="album-icon-button" aria-label="Início do álbum" onClick={stayOnAlbumHome}>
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

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
        hidden
        onChange={(change) => void selectFiles(change)}
      />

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

      {surface === "notifications" ? (
        <>
          <AlbumNotifications
            slug={slug}
            session={session}
            onUnread={syncUnread}
            onNeedSession={() => setOnboarding(true)}
          />
          {prepared.length > 0 && (
            <section className="album-composer">{uploadChoices}</section>
          )}
        </>
      ) : (
      <>
      <section className="album-intro" id="inicio">
        <div className="album-intro-copy">
          <span className="album-live-pill">
            <i /> {event?.uploadsEnabled ? "Álbum aberto" : "Álbum para recordar"}
          </span>
          <h1>Nosso álbum</h1>
          <span className="album-intro-description">
            Compartilhe os momentos que você está vivendo com a gente. Poste fotos e vídeos e faça parte das lembranças do nosso casamento.
          </span>
          <div className="album-intro-actions">
            <button
              type="button"
              className="album-upload-button album-hero-upload"
              onClick={openUpload}
              disabled={preparing || !event?.uploadsEnabled}
            >
              <ImagePlus /> Adicionar foto ou vídeo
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
            heroMoments.map((image, index) => (
              <figure key={image.id} className={`album-hero-photo album-hero-photo--${index + 1}`}>
                {image.mediaType === "VIDEO" ? (
                  <video
                    src={image.imageUrl.includes("#") ? image.imageUrl : `${image.imageUrl}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    aria-label="Vídeo compartilhado no álbum"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image.thumbnailUrl || image.imageUrl} alt="Foto compartilhada no álbum" />
                )}
              </figure>
            ))
          ) : (
            <figure className="album-hero-placeholder">
              <img src="/images/casorio-monogram.png" alt="" />
              <figcaption>As fotos e os vídeos de quem estava lá entram aqui.</figcaption>
            </figure>
          )}
          {heroMoments.length > 0 && (
            <span className="album-collage-note"><Camera /> memórias de quem viveu</span>
          )}
        </div>
      </section>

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
            <span>Até 6 fotos de até 20 MB, ou um vídeo de até 300 MB.</span>
          </div>
        </div>
        <button
          type="button"
          className="album-upload-button"
          onClick={openUpload}
          disabled={preparing || !event?.uploadsEnabled}
        >
          {preparing ? <LoaderCircle className="spin" /> : <ImagePlus />}
          {event?.uploadsEnabled ? (preparing ? "Preparando..." : "Adicionar fotos ou vídeo") : "Envios encerrados"}
        </button>

        {uploadChoices}
      </section>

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
                    imageUrl: photo.mediaType === "VIDEO" ? (photo.posterPreview || photo.preview) : photo.preview,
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
              <article className="album-post" id={`post-${photo.id}`} key={photo.id}>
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
            <p>Assim que alguém enviar uma foto ou um vídeo, aparece aqui para todos.</p>
            {event?.uploadsEnabled && (
              <button type="button" className="album-upload-button" onClick={openUpload}>
                <ImagePlus /> Publicar foto ou vídeo
              </button>
            )}
          </div>
        )}
        <div ref={sentinelRef} className="album-sentinel">
          {loadingMore && <LoaderCircle className="spin" />}
        </div>
      </section>
      </>
      )}

      <footer className="album-footer">
        <span>A <i>&</i> C</span><p>Feito de amor e das memórias de quem esteve conosco.</p>
      </footer>

      {event?.uploadsEnabled && (
        <button
          type="button"
          className="album-mobile-upload"
          onClick={openUpload}
          aria-label="Adicionar fotos ou vídeo ao álbum"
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
            <span className="album-profile-description">{onboarding ? (inviteToken ? "Seu convite autoriza o acesso. Escolha como aparecer no álbum." : "Abra o link ou QR individual enviado pelos noivos para acessar o álbum.") : "Sua identificação fica guardada neste aparelho por até sete dias."}</span>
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
              <button className="album-upload-button" type="submit" disabled={savingProfile || !name.trim() || (onboarding && !inviteToken)}>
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
                <article key={item.id} id={`comment-${item.id}`}><Avatar profile={item.author} /><div><strong>{item.author.displayName}</strong><p>{item.body}</p><small>{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(item.createdAt))}</small></div></article>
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

      <nav className="album-dock" aria-label="Navegação do álbum">
        <Link href="/album" aria-current={surface === "home" ? "page" : undefined} onClick={stayOnAlbumHome}>
          <Home /><span>Início</span>
        </Link>
        <Link href="/album#memorias" onClick={goFeed}>
          <Images /><span>Álbum</span>
        </Link>
        <button type="button" onClick={openUpload} disabled={!event?.uploadsEnabled}>
          <ImagePlus /><span>Publicar</span>
        </button>
        <Link
          href="/album/notificacoes"
          className="album-notify-link"
          aria-current={surface === "notifications" ? "page" : undefined}
          aria-label={notifyLabel}
        >
          <span className="album-dock-icon">
            <Bell />
            {unreadBadge}
          </span>
          <span>Notificações</span>
        </Link>
      </nav>
    </main>
  );
}
