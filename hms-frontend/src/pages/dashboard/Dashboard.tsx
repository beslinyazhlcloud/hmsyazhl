import { Activity, Ambulance, BedDouble, CalendarDays, ChevronRight, ClipboardList, Package, ReceiptIndianRupee, Stethoscope, UserRoundPlus, UsersRound } from 'lucide-react'
import './dashboard.css'

type Props = { name:string; navigate:(page:string)=>void; permissions:string[] }
const metrics = [
  {label:'Patients',Icon:UsersRound,page:'Patients'},
  {label:'OPD visits',Icon:ClipboardList,page:'OPD'},
  {label:'Emergency',Icon:Ambulance,page:'Emergency'},
  {label:'Admissions',Icon:BedDouble,page:'IP Management'},
  {label:'Appointments',Icon:CalendarDays,page:'Appointments'},
]
const quickLinks = [
  {label:'Patient directory',description:'Find a registered patient',page:'Patients',Icon:UsersRound},
  {label:'Appointments',description:'Review saved appointments',page:'Appointments',Icon:CalendarDays},
  {label:'Doctor workspace',description:'Open the consultation workspace',page:'Doctor Workspace',Icon:Stethoscope},
]

export default function Dashboard({name,navigate,permissions}:Props) {
  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const date = new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long'}).format(now)
  return <div className="dashboard-page">
    <section className="dashboard-welcome" aria-label="Daily overview">
      <div className="dashboard-welcome__content"><h1>{greeting}, {name}</h1><p>Hospital overview · {date}</p><div className="dashboard-welcome__metric"><span>Money taken today</span><strong>—</strong><small>Billing totals are not connected yet</small></div></div>
      <div className="dashboard-welcome__date"><CalendarDays size={17} aria-hidden="true"/> Today</div>
      <div className="dashboard-welcome__decoration" aria-hidden="true"/>
    </section>

    <section className="dashboard-metrics" aria-label="Hospital activity">
      {metrics.map(({label,Icon,page},index)=><button type="button" className="dashboard-metric" key={label} onClick={()=>navigate(page)}><span className="dashboard-metric__heading"><span className={`dashboard-metric__icon dashboard-color-${index}`}><Icon size={21} aria-hidden="true"/></span><span>{label}</span></span><strong>—</strong><small>Data unavailable</small></button>)}
    </section>

    <div className="dashboard-panels">
      <section className="dashboard-panel dashboard-chart"><header><h2>Money, last 14 days</h2><span>Billing overview</span></header><div className="dashboard-chart__empty"><Activity size={28} aria-hidden="true"/><strong>No billing data available</strong><p>The revenue chart will appear when billing is connected.</p></div></section>
      <section className="dashboard-panel dashboard-attention"><header><h2>Needs attention</h2></header><div className="dashboard-attention__item"><span className="dashboard-attention__icon dashboard-color-2"><ReceiptIndianRupee size={20} aria-hidden="true"/></span><div><strong>Outstanding payments</strong><small>Billing data unavailable</small></div></div><div className="dashboard-attention__item"><span className="dashboard-attention__icon dashboard-color-4"><Package size={20} aria-hidden="true"/></span><div><strong>Low stock items</strong><small>Inventory data unavailable</small></div></div></section>
    </div>

    <section className="dashboard-panel dashboard-quick"><header><div><h2>Quick access</h2><p>Open a workspace to continue.</p></div>{permissions.includes('patients.create')&&<button type="button" onClick={()=>navigate('Add patient')}><UserRoundPlus size={16} aria-hidden="true"/> Register patient</button>}</header><div className="dashboard-quick__grid">{quickLinks.map(({label,description,page,Icon},index)=><button type="button" key={page} onClick={()=>navigate(page)}><span className={`dashboard-metric__icon dashboard-color-${index}`}><Icon size={20} aria-hidden="true"/></span><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={18} aria-hidden="true"/></button>)}</div></section>
    <p className="dashboard-footnote">Dashboard totals are not connected. Some workspaces are read-only previews. Development only: do not enter real patient information.</p>
  </div>
}
