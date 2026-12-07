import { csrf, currentUser, SessionError } from './session'

export type Patient = { id: string; fullName: string; dateOfBirth: string | null; mobile: string | null; createdAt: string }
export type Registration = { fullName: string; dateOfBirth: string | null; mobile: string | null }
async function checked(response: Response): Promise<Response> {
  if (response.status === 401 || response.status === 403) {
    try { await currentUser() } catch (err) { if (err instanceof SessionError && err.status === 401) { window.dispatchEvent(new Event('hms:session-expired')); throw new Error('Your session has expired. Please sign in again.') } throw new Error('Unable to verify your session. Please try again.') }
    throw new Error('You do not have permission for this action, or the security token expired.')
  }
  if (response.status === 400) throw new Error('Please check the patient details or search parameters.')
  if (response.status === 404) throw new Error('Patient not found.')
  if (!response.ok) throw new Error('The patient service is unavailable. Please try again.')
  return response
}
export async function getPatient(id: string): Promise<Patient> {
  return (await checked(await fetch(`/api/v1/patients/${encodeURIComponent(id)}`, { credentials: 'same-origin', cache: 'no-store' }))).json()
}
export async function searchPatients(query: string, offset: number): Promise<Patient[]> {
  const params = new URLSearchParams({ query, offset: String(offset), limit: '25' })
  return (await checked(await fetch(`/api/v1/patients?${params}`, { credentials: 'same-origin', cache: 'no-store' }))).json()
}
export async function createPatient(patient: Registration): Promise<Patient> {
  const token = await csrf()
  return (await checked(await fetch('/api/v1/patients', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', [token.headerName]: token.token }, body: JSON.stringify(patient) }))).json()
}
export async function createFullPatient(patient: Record<string, unknown>): Promise<string> {
  const token = await csrf()
  return (await checked(await fetch('/api/v1/patients/full', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', [token.headerName]: token.token }, body: JSON.stringify(patient) }))).json()
}
export async function getFullPatient(id: string): Promise<{ id: string; registration: Record<string, unknown> }> {
  return (await checked(await fetch(`/api/v1/patients/${encodeURIComponent(id)}/full`, { credentials: 'same-origin', cache: 'no-store' }))).json()
}
