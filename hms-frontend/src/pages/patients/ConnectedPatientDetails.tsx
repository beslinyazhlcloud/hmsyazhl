import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../AuthGate'
import { getPatient, getFullPatient } from '../../services/patientSession'
import type { Patient } from '../../services/patientSession'

export default function ConnectedPatientDetails({ id }: { id: string }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const canRead = user.permissions.includes('patients.read')
  const [patient, setPatient] = useState<Patient | null>(null)
  const [full, setFull] = useState<Record<string, unknown> | null>(null)
  const [fullError, setFullError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!canRead) return
    let active = true
    setPatient(null); setFull(null); setError(''); setFullError(''); setLoading(true)
    getPatient(id).then(async value => { if (active) setPatient(value); try { const details = await getFullPatient(id); if(active) setFull(details.registration) } catch(err) { if(active) setFullError(err instanceof Error && err.message === 'Patient not found.' ? 'Full details were not recorded for this patient.' : 'Unable to load full registration details.') } })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load patient.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, canRead])

  return <section className="connected-patients workspace-record-page">
    <button type="button" onClick={() => navigate('/patients')}>Back to patient directory</button>
    <h1>Patient details</h1>
    <p>Development only — do not enter real patient information.</p>
    {!canRead && <p>You do not have permission to view patient details.</p>}
    {canRead && loading && <p role="status">Loading patient details…</p>}
    {canRead && error && <p role="alert">{error}</p>}
    {canRead && fullError && <p role="alert">{fullError}</p>}
    {canRead && !loading && !error && patient && <dl>
      <dt>Full name</dt><dd>{patient.fullName}</dd>
      <dt>Date of birth</dt><dd>{patient.dateOfBirth || 'Not recorded'}</dd>
      <dt>Mobile</dt><dd>{patient.mobile || 'Not recorded'}</dd>
      <dt>Patient ID</dt><dd>{patient.id}</dd>
      <dt>Registered</dt><dd>{new Date(patient.createdAt).toLocaleString()}</dd>
    </dl>}
    {canRead && full && <section><h2>Full registration details</h2><dl>{Object.entries(full).filter(([key])=>key!=='reportedHistory'&&key!=='emergencyContacts').map(([key,value])=><div key={key}><dt>{key.replace(/([A-Z])/g,' $1')}</dt><dd>{value == null || value === '' ? 'Not recorded' : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}</dd></div>)}</dl><h3>Emergency contacts</h3>{Array.isArray(full.emergencyContacts) && full.emergencyContacts.map((contact,index)=><dl key={index}>{Object.entries(contact as Record<string,unknown>).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{String(value ?? 'Not recorded')}</dd></div>)}</dl>)}<h3>Patient-reported medical history</h3>{!!full.reportedHistory && <dl>{Object.entries(full.reportedHistory as Record<string,unknown>).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{Array.isArray(value)?value.join(', ')||'Not recorded':String(value??'Not recorded')}</dd></div>)}</dl>}</section>}
  </section>
}
