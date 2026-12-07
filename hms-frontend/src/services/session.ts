// The token is obtained from the server session for each mutation and is never persisted.
export type SessionUser = { id: string; username: string; displayName: string | null; status: string; roles: string[]; permissions: string[] }
export class SessionError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status } }

async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(`/api/v1/auth/${path}`, { ...options, credentials: 'same-origin', cache: 'no-store' })
  if (!response.ok) throw new SessionError(response.status, response.status === 429 ? 'Too many login attempts. Try again later.' : response.status === 401 ? 'Authentication failed or the session has expired.' : 'Authentication service unavailable.')
  return response
}
export async function csrf(): Promise<{ token: string; headerName: string }> {
  return (await request('csrf')).json()
}
export async function login(username: string, password: string): Promise<void> {
  const token = await csrf()
  await request('login', { method: 'POST', headers: { 'Content-Type': 'application/json', [token.headerName]: token.token }, body: JSON.stringify({ username, password }) })
}
export async function currentUser(): Promise<SessionUser> { return (await request('me')).json() }
export async function logout(): Promise<void> {
  const token = await csrf()
  await request('logout', { method: 'POST', headers: { [token.headerName]: token.token } })
}
