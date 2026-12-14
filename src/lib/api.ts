export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

let activeRequestCount = 0

function publishRequestState() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('skillbridge:request-state', {
      detail: { activeCount: activeRequestCount },
    }))
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  activeRequestCount += 1
  publishRequestState()

  try {
    let response: Response
    try {
      response = await fetch(path, {
        ...options,
        headers,
        credentials: 'include',
        cache: 'no-store',
      })
    } catch {
      throw new Error('Cannot reach the SkillBridge API. Check that PostgreSQL and the backend server are running.')
    }

    if (response.status === 204) return undefined as T
    const payload = await response.json().catch(() => ({}))

    if (!response.ok) {
      if (response.status === 401 && !['/api/auth/login', '/api/auth/me', '/api/auth/logout'].includes(path)) {
        window.dispatchEvent(new Event('skillbridge:session-expired'))
      }
      throw new ApiError(payload.error || `Request failed (${response.status}).`, response.status, payload.details)
    }
    return payload as T
  } finally {
    activeRequestCount = Math.max(0, activeRequestCount - 1)
    publishRequestState()
  }
}
