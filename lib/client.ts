export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; data?: unknown };

export async function api<T>(path: string, opts: RequestInit = {}): Promise<ApiResult<T>> {
  const token = getToken();
  const headers: Record<string, string> = { ...(opts.headers as any) };

  if (!headers["Content-Type"] && opts.body) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(path, { ...opts, headers });

  // aman untuk response yang bukan JSON
  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text || null;
  }

  if (!res.ok) {
    const msg =
      (parsed && typeof parsed === "object" && ((parsed as any).error || (parsed as any).message)) ||
      (typeof parsed === "string" ? parsed : null) ||
      `HTTP ${res.status}`;

    return { ok: false, status: res.status, error: String(msg), data: parsed };
  }

  return { ok: true, data: parsed as T };
}

// Helper biar pemakaian lama tetap mudah (return data langsung / throw error)
export async function apiOrThrow<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const r = await api<T>(path, opts);
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
