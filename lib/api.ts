export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api/backend/${path.replace(/^\/+/, "")}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = "Não foi possível concluir esta operação.";
    try {
      const problem = (await response.json()) as {
        detail?: string;
        errors?: Record<string, string>;
      };
      message =
        problem.detail ??
        (problem.errors ? Object.values(problem.errors)[0] : message);
    } catch {
      // The fallback message is intentionally user-friendly.
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const adminHeaders = (): Record<string, string> => {
  const token =
    typeof window === "undefined"
      ? null
      : window.sessionStorage.getItem("wedding_admin_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const clearAdminSession = () => {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem("wedding_admin_token");
    window.sessionStorage.removeItem("wedding_admin_expires");
  }
};

export async function adminApiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  try {
    return await apiFetch<T>(path, {
      ...init,
      headers: {
        ...adminHeaders(),
        ...init?.headers,
      },
    });
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      typeof window !== "undefined"
    ) {
      clearAdminSession();
      window.location.assign("/admin/login");
    }
    throw error;
  }
}
