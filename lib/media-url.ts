export function allowedMediaUrl(value: string, origin: string): boolean {
  if (!value.trim()) return true;
  if (/^(photos|videos)\/[a-f0-9-]{36}\.(jpg|png|webp|mp4|mov|webm)$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return !url.username && !url.password && (url.origin === origin ||
      (url.protocol === "https:" && (url.hostname.endsWith(".r2.cloudflarestorage.com") || url.hostname === "res.cloudinary.com") && !url.port));
  } catch { return false; }
}
