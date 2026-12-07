import { label } from './appointmentFormat'
export { label, money, dateInZone, timeInZone, displayDate, age, csvCell } from './appointmentFormat'
import axios from 'axios'
import { api } from './api'

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; fields?: { field: string; message: string }[] } | undefined
    if (data?.fields?.length) return data.fields.map(f => `${label(f.field)}: ${f.message}`).join('. ')
    if (data?.message) return data.message
    if (!error.response || error.response.status >= 502) return 'Cannot reach the hospital service. Check the connection and retry.'
  }
  return error instanceof Error ? error.message : 'The request could not be completed. Please retry.'
}
export type AppointmentStatus = 'SCHEDULED' | 'CONFIRMED' | 'CHECKED_IN' | 'WAITING' | 'IN_CONSULTATION' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' | 'ABSENT'
export const statuses: AppointmentStatus[] = ['SCHEDULED','CONFIRMED','CHECKED_IN','WAITING','IN_CONSULTATION','COMPLETED','CANCELLED','NO_SHOW','ABSENT']
export type Hospital = { id: string; name: string; address: string; phone: string; timezone: string; allowWalkIn: boolean; instructions: string }
export type Department = { id: string; code: string; name: string }
export type Doctor = { id: string; name: string; departmentId: string; departmentName: string; qualification: string; specialization: string; fee: number; followUpFee: number; followUpDays: number; availableSlots: number }
export type Schedule = { id: string; doctorId: string; dayOfWeek: number; startsAt: string; endsAt: string; slotMinutes: number }
export type ScheduleException = { id: string; doctorId: string; date: string; startsAt: string | null; endsAt: string | null; kind: string; reason: string }
export type AppointmentConfig = { hospital: Hospital; departments: Department[]; doctors: Doctor[]; schedules: Schedule[]; exceptions: ScheduleException[] }
export type Appointment = {
  id: string; appointmentNumber: string; patientId: string; patientNumber: string; patientName: string; dateOfBirth: string | null; gender: string | null; mobile: string | null;
  departmentId: string; departmentName: string; doctorId: string; doctorName: string; startsAt: string; endsAt: string;
  visitType: 'NEW' | 'FOLLOW_UP'; visitMode: 'SCHEDULED' | 'WALK_IN'; source: string; priority: 'ROUTINE' | 'URGENT'; reason: string; status: AppointmentStatus; version: number;
  tokenNumber: number; queueDate: string; checkedInAt: string | null; waitingAt: string | null; consultationStartedAt: string | null; completedAt: string | null;
  fee: number; discount: number; amountDue: number; amountPaid: number; paymentStatus: string; invoiceNumber: string;
}
export type AppointmentDetail = Appointment & {
  opdVisitNumber?: string; symptoms?: string; notes?: string; referralSource?: string; hospital: Hospital;
  history: { fromStatus: string | null; toStatus: string; action: string; reason: string | null; actor: string; occurredAt: string }[];
  payments: { id: string; receiptNumber: string; amount: number; method: string; reference: string; kind: string; createdAt: string }[];
}
export type Booking = { patientId: string; departmentId: string; doctorId: string; startsAt: string; visitType: 'NEW' | 'FOLLOW_UP'; visitMode: 'SCHEDULED' | 'WALK_IN'; source: string; priority: 'ROUTINE' | 'URGENT'; reason: string; symptoms: string; referralSource: string; notes: string; idempotencyKey: string }
export type Slot = { startsAt: string; endsAt: string; status: string }
export type AppointmentPage = { content: Appointment[]; number: number; size: number; totalElements: number; totalPages: number }
export type Filters = { query: string; from: string; to: string; departmentId: string; doctorId: string; status: string; visitType: string; source: string; sort: string; direction: string }
export type Summary = { counts: { status: AppointmentStatus; count: number }[]; departments: { name: string; count: number }[]; doctors: { name: string; count: number }[]; availableDoctors: number; date: string; timezone: string }
const params = (filters: Partial<Filters>) => Object.fromEntries(Object.entries(filters).filter(([,v]) => v !== ''))
export const appointmentApi = {
  config: async () => (await api.get<AppointmentConfig>('/appointments/config')).data,
  list: async (filters: Partial<Filters>, page=0, size=20) => (await api.get<AppointmentPage>('/appointments',{params:{...params(filters),page,size}})).data,
  dashboard: async (date: string) => (await api.get<Summary>('/appointments/dashboard',{params:{date}})).data,
  queue: async (date: string, departmentId='', doctorId='') => (await api.get<Appointment[]>('/appointments/queue',{params:{date,...params({departmentId,doctorId})}})).data,
  slots: async (doctorId: string,date: string,signal?: AbortSignal) => (await api.get<Slot[]>(`/doctors/${doctorId}/slots`,{params:{date},signal})).data,
  detail: async (id: string) => (await api.get<AppointmentDetail>(`/appointments/${id}`)).data,
  auditPrint: async (id: string) => { await api.post(`/appointments/${id}/print`) },
  book: async (booking: Booking) => (await api.post<AppointmentDetail>('/appointments',booking)).data,
  action: async (id: string,action: string,body: unknown) => (await api.post<AppointmentDetail>(`/appointments/${id}/${action}`,body)).data,
  edit: async (id: string,body: unknown) => (await api.patch<AppointmentDetail>(`/appointments/${id}`,body)).data,
  setup: async (resource: string,body: unknown) => (await api.post(`/appointments/${resource}`,body)).data,
  remove: async (resource: string,id: string) => { await api.delete(`/appointments/${resource}/${id}`) },
  hospital: async (body: Hospital) => { await api.put('/appointments/hospital',body); window.dispatchEvent(new Event('careflow:hospital-updated')) },
  callNext: async (doctorId: string) => (await api.post<AppointmentDetail>('/appointments/queue/call-next',null,{params:{doctorId}})).data,
}
export async function exportAppointments(filters: Filters) {
  const response=await api.get<Blob>('/appointments/export',{params:params(filters),responseType:'blob'})
  const url=URL.createObjectURL(response.data),link=document.createElement('a')
  link.href=url;link.download='appointments.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
