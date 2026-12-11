// Keep local refresh cookies same-site whether the web app uses localhost or 127.0.0.1.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? (
  typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? `${window.location.protocol}//${window.location.hostname}:4000`
    : 'http://localhost:4000'
)

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, accessToken?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    })
  } catch {
    throw new ApiClientError(0, 'api_unavailable', 'The WatchGrid API is unavailable')
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      payload?.error ?? 'request_failed',
      payload?.message ?? 'The request could not be completed',
      payload?.details,
    )
  }
  return payload as T
}
