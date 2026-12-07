import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../AuthGate'
import { listDoctors } from '../../services/doctorsSession'
import type { Doctor } from '../../services/doctorsSession'
import type { Patient } from '../../services/patientSession'
import PatientPicker from './PatientPicker'
import './appointmentBooking.css'

type Mode='walk-in'|'appointment'
export default function VisitDialog({mode,onClose,onRegister}:{mode:Mode;onClose:()=>void;onRegister:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const {user}=useAuth()
  const [patient,setPatient]=useState<Patient|null>(null)
  const [doctor,setDoctor]=useState<Doctor|null>(null)
  const [query,setQuery]=useState('')
  const [offset,setOffset]=useState(0)
  const [rows,setRows]=useState<Doctor[]>([])
  const [hasNext,setHasNext]=useState(false)
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const [date,setDate]=useState('')
  const canDoctors=user.permissions.includes('doctors.read')
  const title=mode==='walk-in'?'Register a walk-in':'Book appointment'
  const today=new Date();const minDate=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
  useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal()},[])
  useEffect(()=>{
    if(!canDoctors||doctor){setRows([]);setHasNext(false);return}
    let live=true;setLoading(true);setError('')
    const timer=window.setTimeout(()=>{listDoctors(query.trim(),offset).then(result=>{if(live){setRows(result.filter(row=>row.active));setHasNext(result.length===25)}}).catch(err=>{if(live)setError(err instanceof Error?err.message:'Unable to load doctors.')}).finally(()=>{if(live)setLoading(false)})},300)
    return ()=>{live=false;window.clearTimeout(timer)}
  },[canDoctors,query,offset,doctor])
  return <dialog ref={dialog} className="appointment-page__booking visit-dialog" aria-labelledby="visit-dialog-title" onClose={onClose}>
    <section className="appointment-booking"><header className="appointment-booking__header visit-dialog__header"><h2 id="visit-dialog-title">{title}</h2><button type="button" className="appointment-booking__close" aria-label="Close" onClick={onClose}>×</button></header>
      <div className="visit-dialog__body"><p className="visit-dialog__intro">{mode==='walk-in'?'Select a saved patient and an active doctor for a walk-in visit.':'Select a saved patient, doctor and available appointment slot.'} Development only: use synthetic information.</p>
      <div className="visit-dialog__patient"><PatientPicker selected={patient} onSelect={setPatient} placeholderOnly/><button type="button" className="appointment-booking__register" onClick={onRegister}>+ New patient</button></div>
      <form onSubmit={event=>event.preventDefault()}><div className="appointment-booking__grid">
        <div className="appointment-booking__wide"><label><span className="visually-hidden">Search active doctors</span><input value={query} disabled={!canDoctors} maxLength={200} autoComplete="off" placeholder="Doctor *" onChange={event=>{setQuery(event.target.value);setDoctor(null);setOffset(0)}}/></label>
          {!canDoctors&&<p>You need doctors.read permission to view doctors.</p>}
          {doctor&&<p>Selected doctor: <strong>{doctor.displayName}</strong></p>}
          {!doctor&&loading&&<p role="status">Loading doctors…</p>}
          {!doctor&&error&&<p role="alert">{error}</p>}
          {!doctor&&!loading&&!error&&canDoctors&&rows.length===0&&<p>No active doctors found on this page.</p>}
          {!doctor&&!loading&&!error&&rows.length>0&&<ul className="appointment-patient-picker__results">{rows.map(row=><li key={row.id}><button type="button" onClick={()=>{setDoctor(row);setQuery(row.displayName)}}>{row.displayName}</button></li>)}</ul>}
          {!doctor&&canDoctors&&!loading&&(offset>0||hasNext)&&<div className="appointment-patient-picker__pagination"><button type="button" disabled={offset===0} onClick={()=>setOffset(Math.max(0,offset-25))}>Previous</button><button type="button" disabled={!hasNext} onClick={()=>setOffset(offset+25)}>Next</button></div>}
        </div>
        {mode==='appointment'&&<><label><span className="visually-hidden">Appointment date</span><input type="date" value={date} min={minDate} required onChange={event=>setDate(event.target.value)}/></label><label><span className="visually-hidden">Available time slot</span><select disabled required><option>Availability service unavailable</option></select><small>Backend schedule and availability checks are not yet implemented.</small></label></>}
        <label className="appointment-booking__wide"><span className="visually-hidden">Notes (optional)</span><textarea maxLength={2000} placeholder="Notes (optional)"/></label>
      </div><p role="status">{mode==='walk-in'?'Walk-in submission is unavailable until the OPD queue API is implemented and tested.':'Booking is unavailable until scheduling and overlap checks are implemented and tested.'}</p>
      </form></div><div className="appointment-booking__actions visit-dialog__footer"><button type="button" onClick={onClose}>Cancel</button><button type="button" disabled>{mode==='walk-in'?'Register walk-in':'Book appointment'}</button></div>
    </section>
  </dialog>
}
