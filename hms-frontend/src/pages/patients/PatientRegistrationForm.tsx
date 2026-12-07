import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPatient, patientApi, registerPatient } from '../../services/patients'
import type { DuplicatePatient, PatientConfig, PatientRecord, PatientRegistration } from '../../services/patients'
import { dateInZone, errorMessage } from '../../services/appointments'
import { validatePatientFile } from '../../services/patientFormat'
import { PatientProvider } from './context'
import './patients.css'

export type PatientNext='profile'|'appointment'|'opd'
export type BookPatient=(patient:PatientRecord,walkIn?:boolean)=>void
type Props={initial?:PatientRecord;config:PatientConfig;onCancel:()=>void;onComplete:(patient:PatientRecord,next:PatientNext)=>void;onExisting:(patient:PatientRecord)=>void;allowBooking?:boolean}
const demographics=[['fullName','Full name',200],['gender','Gender',30],['mobile','Mobile',30],['alternateMobile','Alternate mobile',30],['email','Email',254],['address','Address',2000],['city','Village / city',120],['district','District',120],['state','State',120],['postalCode','PIN code',20],['emergencyContactName','Emergency contact',160],['emergencyContactPhone','Emergency mobile',30],['emergencyRelationship','Relationship',80],['bloodGroup','Blood group',5],['maritalStatus','Marital status',30],['preferredLanguage','Preferred language',60],['identificationType','Identification type',60],['identificationReference','Identification reference',100],['insuranceProvider','Insurance provider',160],['insurancePolicyNumber','Insurance policy number',100]] as const
export function PatientRegistrationForm({initial,config,onCancel,onComplete,onExisting,allowBooking=false}:Props){
  const [dob,setDob]=useState(initial?.dateOfBirth||''),[estimate,setEstimate]=useState(initial&&!initial.dateOfBirth?String(initial.ageYears??''):'')
  const [key,setKey]=useState(()=>crypto.randomUUID()),[photoKey]=useState(()=>crypto.randomUUID()),[photo,setPhoto]=useState<File|null>(null)
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[matches,setMatches]=useState<DuplicatePatient[]>([]),[saved,setSaved]=useState<PatientRecord|null>(null),[nextAfterSave,setNextAfterSave]=useState<PatientNext>('profile')
  const [today]=useState(()=>dateInZone(new Date(),config.hospital.timezone))
  const value=(name:string)=>String((initial as unknown as Record<string,unknown>|undefined)?.[name]??'')
  const finishPhoto=async(patient:PatientRecord,next:PatientNext)=>{if(photo){await patientApi.upload(patient.id,photo,'PHOTO',photoKey)}onComplete(patient,next)}
  const submit=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError('');const form=new FormData(event.currentTarget),submitter=(event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null
    const next=(submitter?.value||'profile') as PatientNext;setNextAfterSave(next)
    if(photo){const validation=validatePatientFile(photo,true);if(validation){setError(validation);return}}
    const payload=Object.fromEntries(demographics.map(([name])=>[name,String(form.get(name)||'').trim()||null])) as unknown as PatientRegistration
    payload.fullName=[form.get('firstName'),form.get('middleName'),form.get('lastName')].map(part=>String(part||'').trim()).filter(Boolean).join(' ');payload.dateOfBirth=dob||null;payload.ageYears=!dob&&estimate!==''?Number(estimate):null;payload.idempotencyKey=key;payload.duplicateOverrideReason=String(form.get('duplicateOverrideReason')||'').trim()||null
    if(!initial&&config.permissions.clinical){payload.allergies=String(form.get('allergies')||'').trim()||null;payload.medicalHistory=String(form.get('medicalHistory')||'').trim()||null;payload.medicalAlerts=String(form.get('medicalAlerts')||'').trim()||null;payload.assistance=String(form.get('assistance')||'').trim()||null}
    setBusy(true)
    try{
      const duplicates=await patientApi.duplicates(payload,initial?.id);setMatches(duplicates)
      if(duplicates.some(p=>p.matchStrength==='REVIEW_REQUIRED')&&(payload.duplicateOverrideReason?.length||0)<10){setError('Review the possible duplicate identities below before saving.');return}
      const patient=initial?await patientApi.update(initial.id,payload,initial.version,String(form.get('changeReason')||'')):await registerPatient(payload)
      setSaved(patient);await finishPhoto(patient,next)
    }catch(cause){setError(errorMessage(cause))}finally{setBusy(false)}
  }
  if(saved)return <section className="panel patient-form-section"><h2>Patient record saved</h2><p>{saved.fullName} · {saved.patientNumber}</p>{error&&<p role="alert" className="form-error">The patient record is saved. The optional photo could not be uploaded: {error}</p>}<div className="apt-action-row">{photo&&<button className="primary-button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await finishPhoto(saved,nextAfterSave)}catch(e){setError(errorMessage(e))}finally{setBusy(false)}}}>Retry photo upload</button>}<button className="secondary-button" disabled={busy} onClick={()=>onComplete(saved,nextAfterSave)}>Continue without photo</button></div></section>
  const names=(initial?.fullName||'').trim().split(/\s+/)
  const field=(name:typeof demographics[number][0],placeholder:string,extra='')=>{const row=demographics.find(item=>item[0]===name)!;return <label className={`registration-field ${extra}`}><span className="sr-only">{placeholder}</span><input name={name} placeholder={placeholder} defaultValue={value(name)} maxLength={row[2]} type={name==='email'?'email':name.toLowerCase().includes('mobile')||name==='emergencyContactPhone'?'tel':'text'}/></label>}
  const options=(name:typeof demographics[number][0],placeholder:string,items:string[])=> <label className="registration-field"><span className="sr-only">{placeholder}</span><select name={name} defaultValue={value(name)}><option value="">{placeholder}</option>{items.map(item=><option key={item}>{item}</option>)}</select></label>
  return <div className="patient-module registration-page"><form onSubmit={e=>void submit(e)} onChange={()=>setKey(crypto.randomUUID())} onKeyDown={e=>{if(e.key==='Escape')onCancel();if(e.key==='Enter'&&e.ctrlKey){e.preventDefault();e.currentTarget.requestSubmit()}}}>
    <header className="registration-header"><h1>{initial?'Edit patient details':'Register patient'}</h1><div><span>Ctrl+Enter to save ? Esc to close</span><button type="button" aria-label="Close" onClick={onCancel} disabled={busy}>?</button></div></header>
    <div className="registration-content"><div className="registration-columns"><div>
      <section className="registration-card"><h2>Who they are</h2><div className="registration-grid three">
        <label className="registration-field"><span className="sr-only">First name</span><input name="firstName" placeholder="First name *" required maxLength={200} defaultValue={names[0]||''} autoFocus /></label>
        <label className="registration-field"><span className="sr-only">Middle name</span><input name="middleName" placeholder="Middle name" maxLength={200} defaultValue={names.length>2?names.slice(1,-1).join(' '):''}/></label>
        <label className="registration-field"><span className="sr-only">Last name</span><input name="lastName" placeholder="Last name" maxLength={200} defaultValue={names.length>1?names[names.length-1]:''}/></label>
        <fieldset className="registration-segments"><legend>Gender</legend>{['Male','Female','Other','Prefer not to say'].map(item=><label key={item}><input type="radio" name="gender" value={item} defaultChecked={value('gender')===item}/><span>{item}</span></label>)}</fieldset>
        <label className="registration-field"><span>Date of birth</span><input name="dateOfBirth" type="date" max={today} value={dob} onChange={e=>{setDob(e.target.value);if(e.target.value)setEstimate('')}}/><small>Leave blank if unknown</small></label>
        <label className="registration-field"><span className="sr-only">Age (approx.)</span><input name="ageYears" placeholder="Age (approx.)" type="number" min="0" max="130" value={estimate} disabled={!!dob} onChange={e=>setEstimate(e.target.value)}/><small>years, if no date</small></label>
      </div></section>
      <section className="registration-card"><h2>How to reach them</h2><div className="registration-grid six">{field('mobile','Phone','span-three')}{field('alternateMobile','Alternate phone','span-three')}<small className="registration-hint">Leave blank if they have none</small>{field('email','Email','span-six')}{field('address','Address','span-six')}{field('city','Village / city','span-two')}{field('state','State','span-two')}{field('postalCode','PIN code','span-two')}{field('district','District','span-three')}</div></section>
      <details className="registration-card registration-details"><summary>Identity & more</summary><p>Government identification is optional. Only the last four characters of a reference are retained.</p><div className="registration-grid two">{options('identificationType','Identification type',['Passport','Driving licence','National identification','Other'])}{field('identificationReference','Identification reference')}{field('insuranceProvider','Insurance provider')}{field('insurancePolicyNumber','Insurance policy number')}{options('maritalStatus','Marital status',['Single','Married','Divorced','Widowed','Other'])}{field('preferredLanguage','Preferred language')}<label className="registration-field registration-file">Patient photo (optional)<input name="photo" type="file" accept="image/jpeg,image/png" onChange={e=>{const file=e.target.files?.[0]||null;setPhoto(file);setError(file?validatePatientFile(file,true)||'':'')}}/><small>JPEG or PNG, up to 2 MB.</small></label></div></details>
    </div><div>
      <section className="registration-card"><h2>Clinical</h2><fieldset className="registration-segments blood"><legend>Blood group</legend>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(item=><label key={item}><input type="radio" name="bloodGroup" value={item} defaultChecked={value('bloodGroup')===item}/><span>{item}</span></label>)}</fieldset></section>
      <section className="registration-card"><h2>Who to call</h2><div className="registration-grid three">{field('emergencyContactName','Emergency contact')}{field('emergencyRelationship','Relation')}{field('emergencyContactPhone','Their phone')}<small className="registration-hint">Emergency contact details</small></div></section>
      {!initial&&config.permissions.clinical&&<details className="registration-card registration-details"><summary>Medical alerts</summary><p>Available to authorized clinical staff.</p><div className="registration-grid two">{[['allergies','Known allergies',2000],['medicalHistory','Existing medical conditions',5000],['medicalAlerts','Relevant medical alerts',2000],['assistance','Special assistance requirements',2000]].map(([name,title,max])=><label className="registration-field" key={name}><span className="sr-only">{title}</span><textarea name={String(name)} placeholder={String(title)} maxLength={Number(max)}/></label>)}</div></details>}
    </div></div>
    {!!matches.length&&<section className="registration-card patient-duplicate-warning"><h2>Possible matching identities</h2><p>A shared phone number does not prove two records belong to the same person. No records will be merged automatically.</p>{matches.map(p=><div className="patient-duplicate-row" key={p.id}><div><strong>{p.fullName}</strong><small>{p.patientNumber} ? {p.dateOfBirth||'Birth date not recorded'} ? {p.mobile||'No mobile'} ? {p.matchStrength==='SHARED_CONTACT'?'Shared contact':'Identity review required'}</small></div><button type="button" className="secondary-button" onClick={async()=>{try{onExisting(await getPatient(p.id))}catch(e){setError(errorMessage(e))}}}>Open existing record</button></div>)}<label className="registration-field">Reason this is a distinct patient (at least 10 characters)<textarea name="duplicateOverrideReason" minLength={10} maxLength={1000}/></label></section>}
    {initial&&<section className="registration-card"><label className="registration-field">Reason for changing patient information *<textarea name="changeReason" required maxLength={1000}/></label></section>}{error&&<p className="form-error" role="alert">{error}</p>}</div>
    <footer className="registration-footer"><span>Only first name is required.</span><div><button type="button" className="registration-cancel" disabled={busy} onClick={onCancel}>Cancel</button>{allowBooking&&!initial&&<><button name="next" value="appointment" className="secondary-button" disabled={busy}>Save & book appointment</button><button name="next" value="opd" className="secondary-button" disabled={busy}>Save & start OPD</button></>}<button name="next" value="profile" className="primary-button" disabled={busy}>{busy?'Saving?':initial?'Save changes':'Register'}</button></div></footer>
  </form></div>
}
export function PatientRegistrationPage({onCancel,onSaved,onExisting,onBook}:{onCancel:()=>void;onSaved:(p:PatientRecord)=>void;onExisting:(p:PatientRecord)=>void;onBook?:BookPatient}){
  return <PatientProvider><RegistrationLoader onCancel={onCancel} onSaved={onSaved} onExisting={onExisting} onBook={onBook}/></PatientProvider>
}
function RegistrationLoader({onCancel,onSaved,onExisting,onBook}:{onCancel:()=>void;onSaved:(p:PatientRecord)=>void;onExisting:(p:PatientRecord)=>void;onBook?:BookPatient}){
  const config=useQuery({queryKey:['patients','config'],queryFn:patientApi.config})
  if(config.isPending)return <p role="status">Loading patient registration…</p>
  if(config.error)return <p role="alert" className="form-error">{errorMessage(config.error)}<button onClick={()=>void config.refetch()}>Retry</button></p>
  return <PatientRegistrationForm config={config.data} onCancel={onCancel} onExisting={onExisting} allowBooking={!!onBook} onComplete={(p,next)=>{if(next!=='profile'&&onBook)onBook(p,next==='opd');else onSaved(p)}}/>
}
