import { csrf, currentUser, SessionError } from './session'

export type Department = { id: string; name: string; code: string | null; description: string | null; active: boolean; version: number }
export type DepartmentInput = Omit<Department, 'id' | 'version'> & { version?: number }
async function checked(response: Response) {
  if (response.status === 401 || response.status === 403) {
    try { await currentUser() } catch (err) { if (err instanceof SessionError && err.status === 401) { window.dispatchEvent(new Event('hms:session-expired')); throw new Error('Your session has expired.') } throw new Error('Unable to verify your session.') }
    throw new Error('You do not have permission for this action.')
  }
  if (response.status === 409) throw new Error('The department was changed, already exists, or has future appointments. Refresh and try again.')
  if (response.status === 400) throw new Error('Check the department details.')
  if (!response.ok) throw new Error('The department service is unavailable.')
  return response
}
export async function listDepartments(query: string, offset: number): Promise<Department[]> {
  const params = new URLSearchParams({ query, offset: String(offset), limit: '25' })
  return (await checked(await fetch(`/api/v1/departments?${params}`, { credentials: 'same-origin', cache: 'no-store' }))).json()
}
export async function saveDepartment(input: DepartmentInput, id?: string): Promise<Department> {
  const token = await csrf()
  return (await checked(await fetch(`/api/v1/departments${id ? `/${encodeURIComponent(id)}` : ''}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', [token.headerName]: token.token }, body: JSON.stringify(input) }))).json()
}
