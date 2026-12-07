import { OpdWorkspace } from './pages/opd/OpdWorkspace'
import PatientsWorkspace from './pages/patients/PatientsWorkspace'
import type { PatientRecord } from './services/patients'
import { appointmentApi, errorMessage } from './services/appointments'
import { lazy, Suspense, useEffect, useState } from 'react'
import AppointmentsWorkspace from './pages/appointments/AppointmentsWorkspace'
import { DashboardPage, PatientProfilePage, PatientRegistrationPage } from './pages/HmsStageOne'
import type { AuthUser } from './services/api'
import './App.css'

const OpdWorklists=lazy(()=>import('./pages/opd/OpdWorklists').then(module=>({default:module.OpdWorklists})))
const BedWorkspace=lazy(()=>import('./pages/beds/BedWorkspace').then(module=>({default:module.BedWorkspace})))

type IconName = 'grid' | 'people' | 'calendar' | 'bed' | 'stethoscope' | 'flask' | 'receipt' | 'settings' | 'search' | 'bell' | 'plus' | 'arrow' | 'clock' | 'more' | 'pharmacy' | 'medicine'
type HospitalDetails = { name: string; location: string; logo: string }

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></>,
    people: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></>,
    bed: <><path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 14h18M7 9V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3"/><path d="M3 18v2M21 18v2"/></>,
    stethoscope: <><path d="M6 3v5a4 4 0 0 0 8 0V3M4 3h4M12 3h4"/><path d="M10 12v2a5 5 0 0 0 10 0v-1"/><circle cx="20" cy="11" r="2"/></>,
    flask: <><path d="M9 3h6M10 3v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8"/></>,
    receipt: <><path d="M4 3h16v18l-4-2-4 2-4-2-4 2zM8 8h8M8 12h8M8 16h3"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1L15.8 21h-2.8l-.3-1.9a8 8 0 0 1-1.9-1l-1.7.6-1.4-2.4L9.1 15a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1L12.8 7h2.8l.3 1.9a8 8 0 0 1 1.9 1l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 2.2Z"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    pharmacy: <><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 10h.01M15 10h.01"/><path d="M12 7v4M10 9h4"/></>,
    medicine: <><path d="m10.5 20.5 10-10a5.66 5.66 0 0 0-8-8l-10 10a5.66 5.66 0 0 0 8 8Z"/><path d="m8.5 8.5 7 7"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

const navGroups = [
  { label: 'WORKSPACE', items: [{ icon: 'grid' as const, label: 'Dashboard' }, { icon: 'calendar' as const, label: 'Appointments' }, { icon: 'people' as const, label: 'Patients' }, { icon: 'bed' as const, label: 'Rooms & beds' }] },
  { label: 'CLINICAL', items: [{ icon: 'stethoscope' as const, label: 'Doctors' }, { icon: 'people' as const, label: 'OPD' }, { icon: 'flask' as const, label: 'Laboratory' }, { icon: 'pharmacy' as const, label: 'Pharmacy' }, { icon: 'receipt' as const, label: 'Billing' }] },
  { label: 'HOSPITAL OPERATIONS', items: [{ icon: 'bed' as const, label: 'IP Management' }, { icon: 'people' as const, label: 'Nursing' }, { icon: 'medicine' as const, label: 'Inventory' }, { icon: 'people' as const, label: 'Staff' }, { icon: 'grid' as const, label: 'Reports' }] },
]

const workspaceUser: AuthUser = { id: 'hospital-workspace', username: 'workspace', displayName: 'Hospital', roles: ['ROLE_HOSPITAL_ADMIN'] }
const appearanceModels = [
  { id: 'careflow', name: 'Careflow' }, { id: 'classic', name: 'Classic' },
  { id: 'calm', name: 'Calm' }, { id: 'midnight', name: 'Midnight' }, { id: 'minimal', name: 'Minimal' },
]

function App() {
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [uiModel, setUiModel] = useState(() => localStorage.getItem('careflow-ui-model') || 'careflow')
  const [hospitalDetails, setHospitalDetails] = useState<HospitalDetails>(() => {
    const defaults = { name: 'Hospital', location: 'Configure your hospital in Settings', logo: '' }
    try {
      const saved = JSON.parse(localStorage.getItem('careflow-hospital-details') || 'null')
      if (!saved || typeof saved !== 'object') return defaults
      return {
        name: typeof saved.name === 'string' ? saved.name : defaults.name,
        location: typeof saved.location === 'string' ? saved.location : defaults.location,
        logo: typeof saved.logo === 'string' ? saved.logo : '',
      }
    } catch { return defaults }
  })
  const [active, setActive] = useState('Dashboard')
  const [billingMode,setBillingMode]=useState('OPD')
  const [bookingPatient,setBookingPatient]=useState<PatientRecord|null>(null)
  const [walkIn,setWalkIn]=useState(false)
  const [notice, setNotice] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [now] = useState(() => new Date())
  const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(now)
  useEffect(()=>{const listener=(e:Event)=>{const target=(e as CustomEvent<string>).detail;if(target==='Rooms & beds'){setActive(target);setBookingPatient(null)}};window.addEventListener('careflow:navigate',listener);return()=>window.removeEventListener('careflow:navigate',listener)},[])
  const navigate = (page: string) => { setBookingPatient(null); setActive(page); setMobileNav(false) }
  const bookPatient=(patient:PatientRecord,opd=false)=>{setBookingPatient(patient);setWalkIn(opd);setActive(opd?'OPD':'Appointments');setMobileNav(false)}
  const openPatient = (id: string) => { setSelectedPatientId(id); navigate('Patient profile') }
  let content: React.ReactNode
  if (active === 'Dashboard') content = <DashboardPage user={workspaceUser} onNavigate={navigate}/>
  else if(active==='Rooms & beds'||active==='IP Management') content=<Suspense fallback={<p role="status">Loading bed workspace...</p>}><BedWorkspace key={active} initialView={active==='IP Management'?'Allocations & admissions':'Dashboard'} onPatient={openPatient}/></Suspense>
  else if(active==='OPD'||active==='Nursing') content=<OpdWorkspace key={`${active}-${bookingPatient?.id||''}`} initialPatient={bookingPatient} initialView={active==='Nursing'?'Queue board':'Overview'} onPatient={openPatient}/>
  else if(active==='Laboratory'||active==='Pharmacy') content=<Suspense fallback={<p role="status">Loading order worklist...</p>}><OpdWorklists kind={active==='Laboratory'?'lab':'pharmacy'}/></Suspense>
  else if(active==='Billing') content=<div className="module-page"><nav className="patient-navigation" aria-label="Billing ledgers"><button className={billingMode==='OPD'?'active':''} onClick={()=>setBillingMode('OPD')}>OPD consultation ledger</button><button className={billingMode==='Rooms'?'active':''} onClick={()=>setBillingMode('Rooms')}>IPD room ledger</button></nav>{billingMode==='Rooms'?<Suspense fallback={<p role="status">Loading room ledger...</p>}><BedWorkspace initialView="Room billing" onPatient={openPatient}/></Suspense>:<AppointmentsWorkspace initialView="Appointments"/>}</div>
  else if (['Appointments','Doctors'].includes(active)) content = <AppointmentsWorkspace key={`${active}-${bookingPatient?.id||''}-${walkIn}`} initialPatient={active==='Appointments'?bookingPatient:undefined} walkIn={walkIn} initialView={active==='OPD'||active==='Nursing'?'Patient queue':active==='Doctors'?'Scheduling setup':active==='Billing'?'Appointments':'Overview'}/>
  else if (active === 'Patients') content = <PatientsWorkspace onBook={bookPatient} initialView="Directory"/>
  else if (active === 'Add patient') content = <PatientRegistrationPage onBook={bookPatient} onCancel={() => navigate('Patients')} onSaved={patient => { openPatient(patient.id); setNotice(`${patient.fullName} was registered successfully.`) }} onExisting={patient => openPatient(patient.id)}/>
  else if (active === 'Patient profile' && selectedPatientId) content = <PatientProfilePage onBook={bookPatient} key={selectedPatientId} patientId={selectedPatientId} onBack={() => navigate('Patients')}/>
  else if (active === 'Settings') content = <div className="module-page"><section className="module-heading"><div><div className="eyebrow">HOSPITAL SETTINGS</div><h1>Settings</h1><p>Manage your hospital profile and workspace appearance.</p></div></section><HospitalDetailsPanel key={`${hospitalDetails.name}-${hospitalDetails.location}`} details={hospitalDetails} onSave={async details => { try { const config=await appointmentApi.config(); await appointmentApi.hospital({...config.hospital,name:details.name,address:details.location}); localStorage.setItem('careflow-hospital-details', JSON.stringify(details)); setHospitalDetails(details); setNotice('Hospital details saved.') } catch(cause) { setNotice(errorMessage(cause)) } }}/><section className="panel form-section"><h2>Appearance</h2><p>Your choice is saved on this device.</p><div className="module-tabs" role="radiogroup" aria-label="Workspace appearance">{appearanceModels.map(model => <button key={model.id} type="button" role="radio" aria-checked={uiModel === model.id} className={uiModel === model.id ? 'active' : ''} onClick={() => { try { localStorage.setItem('careflow-ui-model', model.id); setUiModel(model.id) } catch { setNotice('Appearance could not be saved. Check browser storage.') } }}>{model.name}</button>)}</div></section></div>
  else content = <div className="module-page"><section className="module-heading"><div><div className="eyebrow">HOSPITAL OPERATIONS</div><h1>{active}</h1><p>Hospital {active.toLowerCase()}.</p></div></section></div>

  return <div className="app-shell" data-ui-model={uiModel}>
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><span/><span/><span/><span/></div><div><strong>care<span>flow</span></strong><small>HOSPITAL SYSTEM</small></div><button className="close-nav" onClick={() => setMobileNav(false)} aria-label="Close menu">Close</button></div>
      <div className="facility"><div className="facility-icon">{hospitalDetails.logo ? <img src={hospitalDetails.logo} alt=""/> : 'H'}</div><div><strong>{hospitalDetails.name}</strong><small>{hospitalDetails.location}</small></div></div>
      <nav aria-label="Main navigation">{navGroups.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(item => <button key={item.label} className={`nav-item ${active === item.label ? 'selected' : ''}`} onClick={() => navigate(item.label)}><Icon name={item.icon}/><span>{item.label}</span></button>)}</div>)}</nav>
      <div className="sidebar-spacer"/><button className={`nav-item settings-link ${active === 'Settings' ? 'selected' : ''}`} onClick={() => navigate('Settings')}><Icon name="settings"/><span>Settings</span></button>
      <div className="profile"><div className="avatar avatar-profile">H</div><div className="profile-name"><strong>{hospitalDetails.name}</strong><small>HOSPITAL MANAGEMENT</small></div></div>
    </aside>
    {mobileNav && <button aria-label="Close navigation overlay" className="nav-scrim" onClick={() => setMobileNav(false)}/>}
    <main className="main-area"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation">Menu</button><div className="breadcrumbs"><span className="topbar-eyebrow">HOSPITAL WORKSPACE</span><strong>{active}</strong></div><div className="top-actions"><span className="top-date">{date}</span><button className="top-register" type="button" onClick={()=>navigate('Add patient')}><Icon name="plus" size={16}/> New patient</button></div></header><div className="content">{content}</div></main>
    {notice && <div className="toast" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss">Close</button></div>}
  </div>
}

function HospitalDetailsPanel({ details, onSave }: { details: HospitalDetails; onSave: (details: HospitalDetails) => void }) {
  const [name, setName] = useState(details.name)
  const [location, setLocation] = useState(details.location)
  const [logo, setLogo] = useState(details.logo)
  const [error, setError] = useState('')
  const chooseLogo = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Choose an image file for the logo.'); return }
    if (file.size > 1024 * 1024) { setError('Choose a logo smaller than 1 MB.'); return }
    const reader = new FileReader()
    reader.onload = () => { setLogo(String(reader.result)); setError('') }
    reader.onerror = () => setError('Could not read this image. Try another file.')
    reader.readAsDataURL(file)
  }
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim() || !location.trim()) { setError('Enter the hospital name and location.'); return }
    onSave({ name: name.trim(), location: location.trim(), logo })
    setError('')
  }
  return <section className="panel hospital-details-panel"><div className="hospital-details-heading"><div><div className="section-kicker">HOSPITAL PROFILE</div><h2>Hospital details & logo</h2><p>These details appear in the upper left of the sidebar.</p></div></div><form onSubmit={submit}><div className="hospital-details-form"><label className="field">Hospital name <em>*</em><input value={name} onChange={event => setName(event.target.value)} placeholder="Enter hospital name" required/></label><label className="field">Location <em>*</em><input value={location} onChange={event => setLocation(event.target.value)} placeholder="City · Campus" required/></label><div className="hospital-logo-field"><span className="field-label">Hospital logo</span><div className="hospital-logo-controls"><div className="hospital-logo-preview">{logo ? <img src={logo} alt="Hospital logo preview"/> : <span>Logo</span>}</div><div><label className="secondary-button logo-upload">Choose image<input type="file" accept="image/*" onChange={chooseLogo}/></label><small>PNG, JPG, or SVG · up to 1 MB</small>{logo && <button type="button" className="clear-logo" onClick={() => setLogo('')}>Remove logo</button>}</div></div></div></div>{error && <div className="form-error" role="alert">{error}</div>}<div className="form-actions"><span>Changes update the sidebar after saving.</span><div><button type="submit" className="primary-button">Save hospital details</button></div></div></form></section>
}


export default App
