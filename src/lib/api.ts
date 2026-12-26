export interface ApiRequestOptions extends Omit<RequestInit, 'headers'> {
  workspaceToken?: string | null;
  sessionToken?: string | null;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { workspaceToken, sessionToken, headers: extraHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (workspaceToken) {
    headers['X-Workspace-Token'] = workspaceToken;
  }
  if (sessionToken) {
    headers['Authorization'] = `Bearer ${sessionToken}`;
  }

  const res = await fetch(url, { ...rest, headers });
  let payload: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await res.json();
  } else {
    const text = await res.text();
    payload = { error: text };
  }

  if (!res.ok) {
    const msg =
      (payload as { error?: string } | null)?.error ||
      `Permintaan gagal (${res.status}).`;
    throw new ApiError(msg, res.status);
  }
  return payload as T;
}

export function extractDriveIdFromFoto(fotoVal: string): string | null {
  const s = String(fotoVal || '').trim();
  if (!s) return null;
  if (s.startsWith('drive:')) {
    const id = s.slice(6).trim();
    return /^[a-zA-Z0-9_-]{10,120}$/.test(id) ? id : null;
  }
  const m1 = s.match(/\/d\/([a-zA-Z0-9_-]{10,120})/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{10,120})/);
  if (m2) return m2[1];
  return null;
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
