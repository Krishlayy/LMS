const SESSION_KEY = 'mtm_session';

export interface Session { token: string; id: string; name: string }

export function getSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return s && s.token && s.id && s.name ? s : null;
  } catch {
    return null;
  }
}
export function setSession(s: Session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}
export function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** JSON call to /api/*. Sends the session token; an expired session signs the user out. */
export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; headers?: Record<string, string>; auth?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...opts.headers };
  const s = opts.auth === false ? null : getSession();
  if (s) headers.Authorization = `Bearer ${s.token}`;
  const res = await fetch(path, {
    method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    keepalive: true
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && s) window.dispatchEvent(new Event('mtm:signout'));
    throw new ApiError(res.status, (data as { error?: string }).error || 'Request failed');
  }
  return data as T;
}
