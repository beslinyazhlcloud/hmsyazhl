import axios from 'axios'
import { localAdapter } from './localStore'

export type AuthUser = { id: string; username: string; displayName: string; roles: string[] }
export type DashboardSummary = { totalPatients: number; registrationsToday: number; appointmentsToday: number; availableBeds: number; occupiedBeds: number; roles: string[]; userId: string; generatedAt: string }

// The interface is retained for existing screens, but no network adapter is installed.
// Operations fail locally so the UI never sends hospital data to an API.
export const api = axios.create({
  adapter: localAdapter,
})

let dashboardRequest: Promise<DashboardSummary> | undefined

export function loadDashboardSummary(): Promise<DashboardSummary> {
  // React StrictMode mounts effects twice in development; share the active GET.
  dashboardRequest ??= api.get<DashboardSummary>('/dashboard/summary')
    .then(response => response.data)
    .finally(() => { dashboardRequest = undefined })
  return dashboardRequest
}

export function apiConnectionMessage(_error: unknown): string {
  return 'Local data could not be loaded.'
}

export async function checkApiHealth(): Promise<{ status: string; service: string; time: string }> {
  const { data } = await api.get<{ status: string; service: string; time: string }>('/health')
  return data
}

