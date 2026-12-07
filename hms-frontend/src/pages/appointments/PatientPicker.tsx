import { useEffect, useState } from 'react'
import { useAuth } from '../../AuthGate'
import { searchPatients } from '../../services/patientSession'
import type { Patient } from '../../services/patientSession'

export default function PatientPicker({ selected, onSelect, placeholderOnly = false }: { selected: Patient | null; onSelect: (patient: Patient | null) => void; placeholderOnly?: boolean }) {
  const { user } = useAuth()
  const canRead = user.permissions.includes('patients.read')
  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [patients, setPatients] = useState<Patient[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const term = query.trim()
    if (!canRead || selected || !term) {
      setPatients([]); setLoading(false); setSearched(false); setError('')
      return
    }
    let active = true
    setLoading(true); setPatients([]); setSearched(false); setError('')
    const timer = window.setTimeout(() => {
      searchPatients(term, offset)
        .then(result => { if (active) { setPatients(result); setSearched(true) } })
        .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Patient search failed.') })
        .finally(() => { if (active) setLoading(false) })
    }, 300)
    return () => { active = false; window.clearTimeout(timer) }
  }, [canRead, query, offset, selected])

  if (!canRead) return <p>You do not have permission to search patients.</p>
  return <section className="appointment-patient-picker">
    <label><span className={placeholderOnly?'visually-hidden':undefined}>Search patients by name</span>
      <input value={query} maxLength={200} autoComplete="off" placeholder={placeholderOnly?'Patient *':'Start typing a patient name'} onChange={event => {
        const value = event.target.value
        if (selected) onSelect(null)
        setQuery(value); setOffset(0); setPatients([]); setSearched(false); setError(''); setLoading(Boolean(value.trim()))
      }}/>
    </label>
    {selected && <p className="appointment-patient-picker__selected">Selected patient: <strong>{selected.fullName}</strong></p>}
    {!selected && loading && <p role="status">Searching patients…</p>}
    {!selected && error && <p role="alert">{error}</p>}
    {!selected && !loading && !error && searched && patients.length === 0 && <p>No patients found.</p>}
    {!selected && !loading && !error && patients.length > 0 && <ul className="appointment-patient-picker__results">
      {patients.map(patient => <li key={patient.id}><button type="button" onClick={() => { setQuery(patient.fullName); onSelect(patient) }}>{patient.fullName}</button></li>)}
    </ul>}
    {!selected && !loading && !error && searched && (offset > 0 || patients.length === 25) && <div className="appointment-patient-picker__pagination">
      <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))}>Previous</button>
      <button type="button" disabled={patients.length < 25} onClick={() => setOffset(offset + 25)}>Next</button>
    </div>}
  </section>
}
