import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../AuthGate'
import { createPatient } from '../../services/patientSession'

export default function ConnectedPatients({ mode }: { mode: 'search' | 'create' }) {
 const { user } = useAuth(), canCreate = user.permissions.includes('patients.create')
 const [query,setQuery]=useState(''), [loading,setLoading]=useState(false), [error,setError]=useState(''), [success,setSuccess]=useState('')
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget, data=new FormData(form);setLoading(true);setError('');setSuccess('');try{await createPatient({fullName:String(data.get('fullName')||'').trim(),dateOfBirth:String(data.get('dateOfBirth')||'')||null,mobile:String(data.get('mobile')||'').trim()||null});form.reset();setSuccess('Patient registered successfully.')}catch(err){setError(err instanceof Error?err.message:'Registration failed.')}finally{setLoading(false)}}
 return <section className="connected-patients workspace-record-page"><header><h1>{mode==='search'?'Patient directory':'Register patient'}</h1><p>Development only — do not enter real patient information. Only name, date of birth and mobile are saved.</p></header>{error&&<p role="alert">{error}</p>}{success&&<p role="status">{success}</p>}
 {mode==='create' ? canCreate ? <form onSubmit={save}><label>Full name<input name="fullName" required maxLength={200}/></label><label>Date of birth<input name="dateOfBirth" type="date"/></label><label>Mobile<input name="mobile" type="tel" maxLength={30}/></label><button disabled={loading}>{loading?'Saving…':'Register patient'}</button></form> : <p>You do not have permission to create patients.</p> : <><p role="status">Preview only ? patient records are not connected.</p><form onSubmit={e=>e.preventDefault()}><label>Search by name<input value={query} maxLength={200} onChange={e=>setQuery(e.target.value)}/></label><button type="submit" disabled>Search</button></form><div><button type="button" disabled>Previous</button> <button type="button" disabled>Next</button></div></>}
 </section>
}
