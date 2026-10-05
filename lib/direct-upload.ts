export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 300 * 1024 * 1024;

export type MediaRole = "MEDIA" | "POSTER";

export type FileDeclaration = {
  fileName: string;
  contentType: string;
  size: number;
  width: number;
  height: number;
  durationSeconds: number | null;
  role: MediaRole;
};

export type IssuedUpload = {
  id: string;
  storageKey: string;
  url: string;
  contentType: string;
  role: MediaRole;
  expiresAt: string;
};

export type PrepareResponse = {
  uploads: IssuedUpload[];
};

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm"]);

export function contentTypeFor(file: File) {
  const type = (file.type || "").split(";")[0].trim().toLowerCase();
  if (type === "image/jpg") return "image/jpeg";
  if (PHOTO_TYPES.has(type) || VIDEO_TYPES.has(type)) return type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".mp4")) return "video/mp4";
  if (name.endsWith(".mov")) return "video/quicktime";
  if (name.endsWith(".webm")) return "video/webm";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return type;
}

export function isAllowedPhoto(file: File) {
  return PHOTO_TYPES.has(contentTypeFor(file));
}

export function isAllowedVideo(file: File) {
  return VIDEO_TYPES.has(contentTypeFor(file));
}

export function declaration(
  file: File,
  width: number,
  height: number,
  role: MediaRole,
  durationSeconds?: number | null,
): FileDeclaration {
  const duration = durationSeconds && durationSeconds > 0 && durationSeconds <= 21600
    ? Math.round(durationSeconds * 100) / 100
    : null;
  return {
    fileName: (file.name || "arquivo").replace(/[\r\n\t]/g, " ").trim().slice(0, 180) || "arquivo",
    contentType: contentTypeFor(file),
    size: file.size,
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
    durationSeconds: duration,
    role,
  };
}

export function putPresigned(
  url: string,
  file: Blob,
  contentType: string,
  onProgress?: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", contentType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error("Não foi possível enviar o arquivo. Tente novamente."));
    };
    request.onerror = () => reject(new Error("A conexão foi interrompida durante o envio."));
    request.ontimeout = () => reject(new Error("O envio demorou demais. Tente novamente."));
    request.send(file);
  });
}

export async function sendToStorage(
  uploads: IssuedUpload[],
  files: Blob[],
  onProgress?: (index: number, percent: number) => void,
) {
  if (uploads.length !== files.length || uploads.length === 0) {
    throw new Error("Não foi possível enviar. Tente novamente.");
  }
  await Promise.all(uploads.map((upload, index) =>
    putPresigned(upload.url, files[index], upload.contentType, (percent) => onProgress?.(index, percent)),
  ));
}

export async function compressPhoto(
  file: File,
  options: { maxEdge: number; quality: number; maxSourceBytes: number },
) {
  if (!isAllowedPhoto(file)) {
    throw new Error("Este formato de arquivo não é permitido.");
  }
  if (file.size > options.maxSourceBytes) {
    throw new Error(options.maxSourceBytes > MAX_PHOTO_BYTES
      ? "A foto pode ter no máximo 40 MB antes da compressão."
      : "A foto ultrapassa o limite de 20 MB.");
  }
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Não foi possível abrir a foto. Use JPG, PNG ou WebP.");
  });
  const scale = Math.min(1, options.maxEdge / Math.max(bitmap.width, bitmap.height));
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
      options.quality,
    ),
  );
  if (blob.size > MAX_PHOTO_BYTES) {
    throw new Error("A foto ultrapassa o limite de 20 MB.");
  }
  const base = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "foto";
  return {
    file: new File([blob], `${base}.jpg`, { type: "image/jpeg" }),
    width,
    height,
  };
}
