import { csrf, currentUser, SessionError } from './session'

export type AppointmentOption = { id: string; name: string; departmentId: string | null }
export type AppointmentBooking = { patientId: string; departmentId: string; doctorId: string; startsAt: string; visitType: 'NEW'|'FOLLOW_UP'; visitMode: 'SCHEDULED'|'WALK_IN'; referralSource: string | null; priority: 'ROUTINE'|'URGENT'; reason: string; notes: string | null }
export type SavedAppointment = AppointmentBooking & { id: string; status: string }
async function checked(response: Response) {
  if(response.status===401||response.status===403){try{await currentUser()}catch(err){if(err instanceof SessionError&&err.status===401){window.dispatchEvent(new Event('hms:session-expired'));throw new Error('Your session has expired. Please sign in again.')}throw new Error('Unable to verify your session.')}throw new Error('You do not have permission for this action.')}
  if(response.status===400)throw new Error('Check the patient, staff, department and appointment details.')
  if(response.status===409)throw new Error('This staff member already has an appointment at that time.')
  if(!response.ok)throw new Error('The appointment service is unavailable.')
  return response
}
export async function departments():Promise<AppointmentOption[]>{return (await checked(await fetch('/api/v1/appointments/departments',{credentials:'same-origin',cache:'no-store'}))).json()}
export async function doctors(departmentId:string):Promise<AppointmentOption[]>{return (await checked(await fetch(`/api/v1/appointments/doctors?departmentId=${encodeURIComponent(departmentId)}`,{credentials:'same-origin',cache:'no-store'}))).json()}
export async function createAppointment(booking:AppointmentBooking):Promise<{id:string;patientId:string}>{const token=await csrf();return (await checked(await fetch('/api/v1/appointments',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',[token.headerName]:token.token},body:JSON.stringify(booking)}))).json()}
export async function getAppointment(id: string): Promise<SavedAppointment> {
  const response = await fetch(`/api/v1/appointments/${encodeURIComponent(id)}`, { credentials: 'same-origin', cache: 'no-store' })
  if (response.status === 404) throw new Error('Appointment not found.')
  if (response.status === 400) throw new Error('Enter a valid appointment reference.')
  return (await checked(response)).json()
}
