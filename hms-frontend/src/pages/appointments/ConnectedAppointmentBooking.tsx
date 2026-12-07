import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../AuthGate'
import PatientPicker from './PatientPicker'
import { createAppointment, departments, doctors } from '../../services/appointmentSession'
import type { AppointmentOption, AppointmentBooking } from '../../services/appointmentSession'
import type { Patient } from '../../services/patientSession'
import './appointmentBooking.css'

export default function ConnectedAppointmentBooking({ onClose, onRegister, bookingEnabled = false }: { onClose: () => void; onRegister: () => void; bookingEnabled?: boolean }) {
  const { user } = useAuth()
  const canRead = user.permissions.includes('patients.read')
  const allowed = canRead && user.permissions.includes('appointments.create')
  const [patient, setPatient] = useState<Patient | null>(null)
  const [department, setDepartment] = useState('')
  const [doctor, setDoctor] = useState('')
  const [deptOptions, setDeptOptions] = useState<AppointmentOption[]>([])
  const [doctorOptions, setDoctorOptions] = useState<AppointmentOption[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!allowed) return
    let active = true
    setLoading(true)
    departments().then(value => { if (active) setDeptOptions(value) })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load departments.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [allowed])
  useEffect(() => {
    setDoctor(''); setDoctorOptions([])
    if (!allowed || !department) return
    let active = true
    setLoading(true)
    doctors(department).then(value => { if (active) setDoctorOptions(value) })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load staff.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [allowed, department])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!bookingEnabled) return
    if (!patient) return
    const form = event.currentTarget, data = new FormData(form)
    setBusy(true); setError(''); setSuccess('')
    try {
      const date = new Date(String(data.get('startsAt')))
      if (Number.isNaN(date.getTime())) throw new Error('Select a valid date and time.')
      const booking: AppointmentBooking = {
        patientId: patient.id, departmentId: department, doctorId: doctor, startsAt: date.toISOString(),
        visitType: data.get('visitType') as AppointmentBooking['visitType'], visitMode: data.get('visitMode') as AppointmentBooking['visitMode'],
        referralSource: String(data.get('referralSource') || '').trim() || null, priority: data.get('priority') as AppointmentBooking['priority'],
        reason: String(data.get('reason') || '').trim(), notes: String(data.get('notes') || '').trim() || null,
      }
      const saved = await createAppointment(booking)
      if (saved.patientId !== patient.id) throw new Error('The saved appointment could not be verified.')
      form.reset(); setPatient(null); setDepartment(''); setSuccess(`Appointment saved. Reference: ${saved.id}`)
    } catch (err) { setError(err instanceof Error ? err.message : 'Appointment could not be saved.') }
    finally { setBusy(false) }
  }

  return <section className="appointment-booking">
    <header className="appointment-booking__header"><div><h2 id="appointment-booking-title">New appointment</h2><p>Development only: use synthetic information.</p></div><button type="button" className="appointment-booking__close" aria-label="Close" onClick={onClose}>×</button></header>
    {!bookingEnabled && <p role="status">This form is for viewing only. Saving will be enabled after scheduling and availability checks are implemented and tested.</p>}
    {!canRead ? <p>You need patient-read permission to search patients.</p> : <>
      <PatientPicker selected={patient} onSelect={setPatient}/>
      {allowed ? <>
        <button type="button" className="appointment-booking__register" onClick={onRegister}>Register patient</button>
        {loading && <p role="status">Loading departments or staff…</p>}
        {error && <p role="alert">{error}</p>}
        {success && <p role="status">{success}</p>}
        <form onSubmit={event => void submit(event)}>
          <div className="appointment-booking__grid">
            <label>Department<select value={department} required onChange={event => setDepartment(event.target.value)}><option value="">Select a department</option>{deptOptions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select>{!loading && deptOptions.length === 0 && <small>No active departments are available.</small>}</label>
            <label>Clinically authorized staff<select value={doctor} required disabled={!department || loading} onChange={event => setDoctor(event.target.value)}><option value="">Select a staff member</option>{doctorOptions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select>{department && !loading && doctorOptions.length === 0 && <small>No eligible staff are assigned to this department.</small>}</label>
            <label>Date and time<input name="startsAt" type="datetime-local" required/></label>
            <label>Visit type<select name="visitType"><option value="NEW">New</option><option value="FOLLOW_UP">Follow-up</option></select></label>
            <label>Booking type<select name="visitMode"><option value="SCHEDULED">Scheduled</option><option value="WALK_IN">Walk-in</option></select></label>
            <label>Referral source<input name="referralSource" maxLength={80}/></label>
            <label>Priority<select name="priority"><option value="ROUTINE">Routine</option><option value="URGENT">Urgent</option></select></label>
            <label className="appointment-booking__wide">Reason<textarea name="reason" required maxLength={1000}/></label>
            <label className="appointment-booking__wide">Notes<textarea name="notes" maxLength={2000}/></label>
          </div>
          <div className="appointment-booking__actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit" disabled={!bookingEnabled || busy || loading || !patient || !department || !doctor}>{busy ? 'Saving…' : 'Create appointment'}</button></div>
        </form>
      </> : <p>You need appointment-create permission to book an appointment.</p>}
    </>}
  </section>
}
