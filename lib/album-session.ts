import type { AlbumSession } from "./types";

export async function restoreAlbumSession(stored: string | null, validate: (session: AlbumSession) => Promise<unknown>) {
  if (!stored) return { session: null, unavailable: false };
  let session: AlbumSession;
  try {
    session = JSON.parse(stored) as AlbumSession;
    if (!session || typeof session.token !== "string" || typeof session.csrfToken !== "string" || typeof session.profile?.displayName !== "string") {
      return { session: null, unavailable: false };
    }
  } catch { return { session: null, unavailable: false }; }
  try {
    await validate(session);
    return { session, unavailable: false };
  } catch (reason) {
    const status = reason && typeof reason === "object" && "status" in reason ? reason.status : null;
    if (status === 401 || status === 403) return { session: null, unavailable: false };
    return { session, unavailable: true };
  }
}
