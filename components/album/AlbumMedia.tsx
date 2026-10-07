"use client";

import type { AlbumPhoto, AlbumPhotoImage } from "@/lib/types";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function mediaFrames(photo: AlbumPhoto): AlbumPhotoImage[] {
  const base: AlbumPhotoImage = {
    id: photo.id,
    imageUrl: photo.imageUrl,
    width: photo.width,
    height: photo.height,
    mediaType: photo.mediaType ?? "IMAGE",
    thumbnailUrl: photo.thumbnailUrl ?? null,
    durationSeconds: photo.durationSeconds ?? null,
  };
  if (!photo.images?.length) return [base];
  return photo.images.map((image) => ({
    id: image.id,
    imageUrl: image.imageUrl,
    width: image.width,
    height: image.height,
    mediaType: image.mediaType ?? base.mediaType,
    thumbnailUrl: image.thumbnailUrl ?? base.thumbnailUrl ?? null,
    durationSeconds: image.durationSeconds ?? base.durationSeconds ?? null,
  }));
}

export function stillUrl(image: Pick<AlbumPhotoImage, "imageUrl" | "mediaType" | "thumbnailUrl">) {
  if (image.mediaType === "VIDEO") return image.thumbnailUrl || "";
  return image.thumbnailUrl || image.imageUrl;
}

function framedSrc(src: string) {
  if (!src || src.includes("#")) return src;
  return `${src}#t=0.1`;
}

export function FeedVideo({
  src,
  poster,
  active,
  label,
  layout = "frame",
  width,
  height,
}: {
  src: string;
  poster: string;
  active: boolean;
  label: string;
  layout?: "frame" | "natural";
  width?: number;
  height?: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wantPlay = useRef(false);
  const nudged = useRef(false);
  const [started, setStarted] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [posterBroken, setPosterBroken] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    nudged.current = false;
    setStarted(false);
    setFrameReady(false);
    setPosterBroken(false);
    setPlaying(false);
  }, [src]);

  useEffect(() => {
    if (active) return;
    videoRef.current?.pause();
    setPlaying(false);
  }, [active]);

  useEffect(() => {
    const onOther = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === src) return;
      videoRef.current?.pause();
      setPlaying(false);
    };
    window.addEventListener("album-video-play", onOther);
    return () => window.removeEventListener("album-video-play", onOther);
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!started || !video || !wantPlay.current) return;
    wantPlay.current = false;
    window.dispatchEvent(new CustomEvent("album-video-play", { detail: src }));
    video.play().catch(async () => {
      video.muted = true;
      setMuted(true);
      await video.play().catch(() => undefined);
    });
  }, [started, src]);

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (!started) {
      wantPlay.current = true;
      setStarted(true);
      return;
    }
    if (video.paused) {
      window.dispatchEvent(new CustomEvent("album-video-play", { detail: src }));
      try {
        await video.play();
      } catch {
        video.muted = true;
        setMuted(true);
        await video.play().catch(() => undefined);
      }
    } else {
      video.pause();
    }
  }

  function revealFrame(video: HTMLVideoElement) {
    if (started) return;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const target = duration > 0.3 ? Math.min(0.15, duration * 0.1) : 0;
    if (!nudged.current && target > 0.05 && video.currentTime < 0.05) {
      nudged.current = true;
      try {
        video.currentTime = target;
        return;
      } catch {
        // The media fragment may already have selected a frame.
      }
    }
    if (video.videoWidth > 0) setFrameReady(true);
  }

  function toggleSound() {
    const video = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (!video) return;
    video.muted = next;
    if (!next && video.paused && started) {
      video.play().catch(() => {
        video.muted = true;
        setMuted(true);
      });
    }
  }

  return (
    <div
      className={`album-feed-video ${layout === "natural" ? "album-feed-video--natural" : ""}`}
      style={layout === "natural" && width && height ? { aspectRatio: `${width} / ${height}` } : undefined}
      onClick={togglePlay}
    >
      <video
        ref={videoRef}
        src={started ? src : framedSrc(src)}
        preload="metadata"
        muted={muted}
        playsInline
        aria-label={label}
        onLoadedData={(event) => revealFrame(event.currentTarget)}
        onSeeked={(event) => revealFrame(event.currentTarget)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {!started && poster && !frameReady && !posterBroken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" decoding="async" onError={() => setPosterBroken(true)} />
      )}
      <div className="album-feed-video-controls" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={togglePlay} aria-label={playing ? "Pausar vídeo" : "Reproduzir vídeo"}>
          {playing ? <Pause /> : <Play />}
        </button>
        <button type="button" onClick={toggleSound} aria-label={muted ? "Ativar som" : "Desativar som"}>
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
      </div>
    </div>
  );
}
