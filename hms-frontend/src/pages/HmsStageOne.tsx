import { canSeeModule } from '../services/access'
import { useEffect, useState } from 'react'
import { apiConnectionMessage, loadDashboardSummary } from '../services/api'
import type { AuthUser, DashboardSummary } from '../services/api'

type Props = { user: AuthUser; onNavigate: (page: string) => void }

export function DashboardPage({ user, onNavigate }: Props) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  async function refresh() { setLoading(true); setError(''); try { setSummary(await loadDashboardSummary()) } catch (cause) { setError(apiConnectionMessage(cause)) } finally { setLoading(false) } }
  useEffect(() => { let active = true; loadDashboardSummary().then(data => { if (active) setSummary(data) }).catch(cause => { if (active) setError(apiConnectionMessage(cause)) }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [user.id])
  const metrics = [
    ['Registered patients', summary?.totalPatients, 'All active patient records'],
    ['Registered today', summary?.registrationsToday, 'New records today'],
    ['Appointments today', summary?.appointmentsToday, 'Scheduled visits'],
    ['Available beds', summary?.availableBeds, `${summary?.occupiedBeds ?? '—'} occupied`],
  ] as const
  const actions = [['Patients', 'Patient directory', 'Find and review registered patients'], ['Add patient', 'Register patient', 'Create a patient record and number'], ['Appointments', 'Appointments', 'View and manage scheduled visits'], ['Rooms & beds', 'Bed capacity', 'Review current bed availability'], ['OPD', 'Outpatient queue', 'Coordinate today’s outpatient visits'], ['Laboratory', 'Laboratory', 'Review diagnostic work']].filter(([target]) => canSeeModule(target, user.roles))
  return <div className="module-page"><section className="module-heading"><div><div className="eyebrow"><span className="live-dot"/> HOSPITAL WORKSPACE</div><h1>Hospital overview</h1><p>Hospital overview and access to every available module.</p></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh overview'}</button></section>{error && <div className="form-error" role="alert">{error}</div>}<section className="module-stats live-stat-grid">{metrics.map(([label, value, description]) => <article className="module-stat" key={label}><span>{label}</span><strong>{loading ? '—' : value ?? '?'}</strong><small>{description}</small></article>)}</section><section className="panel workflow-section stage-workflows"><div className="workflow-heading"><div><div className="section-kicker">YOUR WORKFLOWS</div><h2>Go to a department</h2><p>Open a department to manage its available workflows.</p></div></div><div className="workflow-grid">{actions.map(([target, title, description]) => <button className="workflow-card" key={target} onClick={() => onNavigate(target)}><span className="workflow-copy"><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true">→</span></button>)}</div></section><footer className="page-footer"><span>Patient counts are stored on this browser.</span><span>Hospital management</span></footer></div>
}


export { PatientRegistrationPage } from './patients/PatientRegistrationForm'
export { PatientProfilePage } from './patients/PatientProfile'
