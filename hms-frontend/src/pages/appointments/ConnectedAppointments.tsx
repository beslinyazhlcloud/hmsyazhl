import { useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CalendarDays, ClipboardList, Download, Search, UserRoundPlus } from 'lucide-react'
import { useAuth } from '../../AuthGate'
import { getAppointment } from '../../services/appointmentSession'
import type { SavedAppointment } from '../../services/appointmentSession'
import VisitDialog from './VisitDialog'
import './connectedAppointments.css'

export default function ConnectedAppointments({onRegister}: { onRegister: () => void }) {
  const {user}=useAuth()
  const canRead=user.permissions.includes('patients.read')&&user.permissions.includes('appointments.read')
  const [reference,setReference]=useState('')
  const [appointment,setAppointment]=useState<SavedAppointment|null>(null)
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const [dialogMode,setDialogMode]=useState<'walk-in'|'appointment'|null>(null)
  async function lookup(event:FormEvent){
    event.preventDefault();setLoading(true);setAppointment(null);setError('')
    try{setAppointment(await getAppointment(reference.trim()))}catch(err){setError(err instanceof Error?err.message:'Unable to load appointment.')}finally{setLoading(false)}
  }
  return <section className="appointment-page appointment-list-page">
    <div className="appointment-list-toolbar"><div className="appointment-list-toolbar__views"><span className="appointment-list-toolbar__selected"><CalendarDays size={16} aria-hidden="true"/> Appointment lookup</span><span>Search saved appointments by reference</span></div><div className="appointment-list-toolbar__actions"><button type="button" disabled title="Appointment export is not available"><Download size={16} aria-hidden="true"/> Export</button><button type="button" onClick={()=>setDialogMode('walk-in')}><UserRoundPlus size={16} aria-hidden="true"/> Register walk-in</button><button type="button" className="appointment-list-toolbar__primary" onClick={()=>setDialogMode('appointment')}><CalendarDays size={17} aria-hidden="true"/> Book appointment</button></div></div>
    <p className="appointment-list-note">Walk-in and booking submissions are unavailable until their backend workflows are complete.</p>
    {dialogMode&&<VisitDialog mode={dialogMode} onClose={()=>setDialogMode(null)} onRegister={()=>{setDialogMode(null);onRegister()}}/>}
    <section className="appointment-list-card" aria-label="Appointment search">
      {canRead?<><form className="appointment-list-search" onSubmit={event=>void lookup(event)}><label className="appointment-list-search__input"><Search size={19} aria-hidden="true"/><span className="visually-hidden">Appointment reference</span><input value={reference} required placeholder="Search by appointment reference" autoComplete="off" onChange={event=>setReference(event.target.value)}/></label><button type="submit" disabled={loading}>{loading?'Searching…':'Find appointment'}</button></form>
        {error&&<div className="appointment-list-error" role="alert"><AlertCircle size={17} aria-hidden="true"/>{error}</div>}
        <div className="appointment-list-table-wrap"><table className="appointment-list-table"><thead><tr><th>REFERENCE</th><th>DATE & TIME</th><th>PATIENT ID</th><th>DOCTOR ID</th><th>TYPE</th><th>STATUS</th></tr></thead>{appointment&&<tbody><tr><td>{appointment.id}</td><td>{new Date(appointment.startsAt).toLocaleString()}</td><td>{appointment.patientId}</td><td>{appointment.doctorId}</td><td>{appointment.visitType.replaceAll('_',' ')}</td><td>{appointment.status.replaceAll('_',' ')}</td></tr></tbody>}</table></div>
        {!appointment&&!error&&<div className="appointment-list-empty" role="status"><ClipboardList size={31} aria-hidden="true"/><strong>{loading?'Searching for appointment…':'Search for a saved appointment'}</strong><p>Enter its reference above. An appointment list and date filters are not available yet.</p></div>}
      </>:<div className="appointment-list-empty"><ClipboardList size={31} aria-hidden="true"/><strong>Permission required</strong><p>You need patients.read and appointments.read permissions to view an appointment.</p></div>}
    </section>
  </section>
}
