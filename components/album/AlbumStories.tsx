"use client";

import { apiFetch } from "@/lib/api";
import type { AlbumPhoto } from "@/lib/types";
import { Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { mediaFrames, stillUrl } from "./AlbumMedia";

const IMAGE_STORY_MS = 5500;

export function AlbumStories({ slug }: { slug: string }) {
  const [posts, setPosts] = useState<AlbumPhoto[]>([]);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState({ post: 0, segment: 0 });
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const elapsedRef = useRef(0);
  const pausedRef = useRef(false);
  const mutedRef = useRef(true);
  const holdRef = useRef(false);
  const goRef = useRef<(direction: -1 | 1) => void>(() => undefined);
  pausedRef.current = paused;
  mutedRef.current = muted;

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<AlbumPhoto[]>(`album/events/${encodeURIComponent(slug)}/stories`);
      setPosts(Array.isArray(data) ? data : []);
    } catch {
      setPosts([]);
    }
  }, [slug]);

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  const post = posts[cursor.post];
  const segments = post ? mediaFrames(post) : [];
  const segment = segments[cursor.segment];
  const isVideo = segment?.mediaType === "VIDEO";
  const nextSegment = segments[cursor.segment + 1]
    ?? (posts[cursor.post + 1] ? mediaFrames(posts[cursor.post + 1])[0] : undefined);
  const nextVideo = nextSegment?.mediaType === "VIDEO" ? nextSegment : undefined;

  const go = useCallback((direction: -1 | 1) => {
    setPaused(false);
    setPlaying(false);
    setProgress(0);
    elapsedRef.current = 0;
    const currentPost = posts[cursor.post];
    if (!currentPost) {
      setOpen(false);
      return;
    }
    const frames = mediaFrames(currentPost);
    const nextIndex = cursor.segment + direction;
    if (nextIndex >= 0 && nextIndex < frames.length) {
      setCursor({ post: cursor.post, segment: nextIndex });
      return;
    }
    const nextPost = cursor.post + direction;
    if (nextPost >= 0 && nextPost < posts.length) {
      const count = mediaFrames(posts[nextPost]).length;
      setCursor({ post: nextPost, segment: direction < 0 ? Math.max(0, count - 1) : 0 });
      return;
    }
    if (direction > 0) setOpen(false);
  }, [cursor, posts]);

  useEffect(() => {
    goRef.current = go;
  }, [go]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.dispatchEvent(new CustomEvent("album-video-play", { detail: "story" }));
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    elapsedRef.current = 0;
    setProgress(0);
  }, [open, cursor]);

  useEffect(() => {
    if (!open || !isVideo) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = mutedRef.current;
    if (pausedRef.current) {
      video.pause();
      return;
    }
    video.play().catch(async () => {
      video.muted = true;
      setMuted(true);
      await video.play().catch(() => setPlaying(false));
    });
    return () => {
      video.pause();
    };
  }, [open, isVideo, cursor, segment?.id]);

  useEffect(() => {
    const video = videoRef.current;
    if (!open || !isVideo || !video) return;
    if (paused) {
      video.pause();
      return;
    }
    video.muted = mutedRef.current;
    video.play().catch(() => undefined);
  }, [paused, open, isVideo, cursor, segment?.id]);

  useEffect(() => {
    if (!open || !segment) return;
    let frame = 0;
    let last = performance.now();
    let shown = -1;
    const tick = (now: number) => {
      let ratio = 0;
      if (isVideo) {
        const video = videoRef.current;
        if (video && Number.isFinite(video.duration) && video.duration > 0) {
          ratio = Math.min(1, video.currentTime / video.duration);
        }
      } else if (!pausedRef.current) {
        elapsedRef.current += now - last;
        ratio = Math.min(1, elapsedRef.current / IMAGE_STORY_MS);
        if (elapsedRef.current >= IMAGE_STORY_MS) {
          setProgress(1);
          goRef.current(1);
          return;
        }
      } else {
        ratio = Math.min(1, elapsedRef.current / IMAGE_STORY_MS);
      }
      const percent = Math.round(ratio * 100);
      if (percent !== shown) {
        shown = percent;
        setProgress(ratio);
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [open, segment, isVideo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === " ") {
        event.preventDefault();
        setPaused((value) => !value);
      }
      if (event.key === "m" || event.key === "M") setMuted((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  function openStory(index: number) {
    setCursor({ post: index, segment: 0 });
    setPaused(false);
    setMuted(true);
    setProgress(0);
    elapsedRef.current = 0;
    setOpen(true);
  }

  if (!posts.length) return null;

  const viewer = open && segment && post ? (
    <div className="album-story-backdrop" role="dialog" aria-modal="true" aria-label="Stories do álbum">
      <div
        className="album-story-stage"
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest("button")) return;
          holdRef.current = true;
          setPaused(true);
        }}
        onPointerUp={() => {
          if (!holdRef.current) return;
          holdRef.current = false;
          setPaused(false);
        }}
        onPointerCancel={() => {
          holdRef.current = false;
          setPaused(false);
        }}
      >
        <div className="album-story-progress" aria-hidden="true">
          {segments.map((item, index) => {
            const value = index < cursor.segment ? 1 : index === cursor.segment ? progress : 0;
            return (
              <span key={item.id}>
                <i style={{ width: `${value * 100}%` }} />
              </span>
            );
          })}
        </div>
        <header className="album-story-top">
          <div>
            <strong>{post.author.displayName}</strong>
            <small>
              {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(post.createdAt))}
            </small>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Fechar stories">
            <X />
          </button>
        </header>
        <div className="album-story-media">
          {isVideo ? (
            <video
              key={segment.id}
              ref={videoRef}
              src={segment.imageUrl}
              poster={stillUrl(segment) || undefined}
              muted={muted}
              playsInline
              preload="auto"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => goRef.current(1)}
              onError={() => window.setTimeout(() => goRef.current(1), 500)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={segment.imageUrl} alt="" />
          )}
        </div>
        <button type="button" className="album-story-zone album-story-zone--prev" onClick={() => go(-1)} aria-label="Story anterior" />
        <button type="button" className="album-story-zone album-story-zone--next" onClick={() => go(1)} aria-label="Próximo story" />
        <div className="album-story-controls">
          <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused || !playing ? "Reproduzir" : "Pausar"} aria-pressed={paused}>
            {paused || (isVideo && !playing) ? <Play /> : <Pause />}
          </button>
          {isVideo && (
            <button
              type="button"
              onClick={() => {
                const next = !mutedRef.current;
                const video = videoRef.current;
                setMuted(next);
                if (!video) return;
                video.muted = next;
                if (!next) {
                  video.play().catch(() => {
                    video.muted = true;
                    setMuted(true);
                  });
                }
              }}
              aria-label={muted ? "Ativar som" : "Desativar som"}
              aria-pressed={!muted}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          )}
        </div>
        {nextVideo && (
          <video
            className="album-story-preload"
            src={nextVideo.imageUrl}
            preload="auto"
            muted
            playsInline
            aria-hidden="true"
            tabIndex={-1}
          />
        )}
      </div>
    </div>
  ) : null;

  return (
    <section className="album-stories" aria-label="Stories do álbum">
      <p>Stories</p>
      <div className="album-stories-row">
        {posts.map((item, index) => {
          const cover = mediaFrames(item)[0];
          const src = cover ? stillUrl(cover) : "";
          const label = item.author.displayName.split(" ")[0] || item.author.displayName;
          return (
            <button type="button" className="album-story-card" key={item.id} onClick={() => openStory(index)}>
              <span>
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" loading="lazy" decoding="async" />
                ) : null}
              </span>
              <small>{label}</small>
            </button>
          );
        })}
      </div>
      {viewer && typeof document !== "undefined" ? createPortal(viewer, document.body) : null}
    </section>
  );
}
