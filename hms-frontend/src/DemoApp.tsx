const Dashboard=lazy(()=>import('./pages/dashboard/Dashboard'))
const FullPatientForm=lazy(()=>import('./pages/demo/AddPatientPage'))
const ConnectedAppointments=lazy(()=>import('./pages/appointments/ConnectedAppointments'))
const ConnectedDepartments=lazy(()=>import('./pages/departments/ConnectedDepartments'))
const ConnectedAssignments=lazy(()=>import('./pages/staff/ConnectedAssignments'))
const ConnectedDoctors=lazy(()=>import('./pages/doctor/ConnectedDoctors'))
const AppearanceSettings=lazy(()=>import('./pages/settings/AppearanceSettings'))
const Emergency=lazy(()=>import('./pages/emergency/Emergency'))
const HospitalSettings=lazy(()=>import('./pages/settings/HospitalSettings'))
const Audit=lazy(()=>import('./pages/admin/Audit'))
const Reports=lazy(()=>import('./pages/admin/Reports'))
const UsersPermissions=lazy(()=>import('./pages/admin/UsersPermissions'))
const Finance=lazy(()=>import('./pages/finance/Finance'))
const Insurance=lazy(()=>import('./pages/insurance/Insurance'))
const Inventory=lazy(()=>import('./pages/supply/Inventory'))
const Purchase=lazy(()=>import('./pages/supply/Purchase'))
const StaffManagement=lazy(()=>import('./pages/staff/StaffManagement'))
const DischargeManagement=lazy(()=>import('./pages/discharge/DischargeManagement'))
const MedicalRecords=lazy(()=>import('./pages/medical-records/MedicalRecords'))
const NursingStation=lazy(()=>import('./pages/nursing/NursingStation'))
const DoctorWorkspace=lazy(()=>import('./pages/doctor/DoctorWorkspace'))
const IpManagement=lazy(()=>import('./pages/ipd/IpManagement'))
const DemoBilling=lazy(()=>import('./pages/demo/DemoBilling'))
const DemoPharmacy=lazy(()=>import('./pages/demo/DemoPharmacy'))
const DemoLab=lazy(()=>import('./pages/demo/DemoLab'))
const DemoOpd=lazy(()=>import('./pages/demo/DemoOpd'))
const DemoAppointments=lazy(()=>import('./pages/demo/DemoAppointments'))
import ConnectedPatients from './pages/patients/ConnectedPatients'
import ConnectedPatientDetails from './pages/patients/ConnectedPatientDetails'
import { useAuth } from './AuthGate'
import { lazy, Suspense, useEffect, useState } from 'react'
import { LayoutDashboard, UsersRound, CalendarDays, HeartPulse, BedDouble, Ambulance, Stethoscope, Activity, FlaskConical, Pill, FileHeart, FileCheck2, Building2, UserRound, UserRoundCheck, UserRoundCog, Boxes, ShoppingCart, Receipt, ShieldCheck, Wallet, ChartNoAxesColumn, ClipboardList, Settings, Palette, ChevronDown, ChevronLeft, ChevronRight, X, Menu, Search, PanelLeft, Plus } from 'lucide-react'
import { useTheme } from './theme/ThemeProvider'
import { useLocation, useNavigate } from 'react-router-dom'
import './demo.css'
import './styles/icon-colors.css'

type NavItem={label:string;page:string;icon:string;children?:{label:string;page:string}[]}
const navIcons:Record<string,React.ElementType>={'grid-1x2':LayoutDashboard,people:UsersRound,calendar3:CalendarDays,'heart-pulse':HeartPulse,hospital:BedDouble,truck:Ambulance,'person-badge':Stethoscope,doctor:UserRoundCheck,activity:Activity,droplet:FlaskConical,capsule:Pill,'file-medical':FileHeart,'file-earmark-text':FileCheck2,building:Building2,'people-fill':UsersRound,assignment:UserRoundCog,'box-seam':Boxes,cart:ShoppingCart,'credit-card':Receipt,'shield-check':ShieldCheck,wallet2:Wallet,'bar-chart':ChartNoAxesColumn,'person-gear':UserRoundCog,'clipboard-data':ClipboardList,appearance:Palette,gear:Settings}
function NavIcon({name}:{name:string}){const Icon=navIcons[name]||UserRound;return <Icon className="nav-colored-icon" data-icon={name} size={19} strokeWidth={1.8} aria-hidden="true"/>}
const groups:{title:string;items:NavItem[]}[]=[
 {title:'MAIN',items:[{label:'Dashboard',page:'Dashboard',icon:'grid-1x2'},{label:'Patients',page:'Patients',icon:'people'},{label:'Appointments',page:'Appointments',icon:'calendar3',children:[{label:'Patient queue',page:'Queue'}]},{label:'OP Management',page:'OPD',icon:'heart-pulse'},{label:'IP Management',page:'IP Management',icon:'hospital'},{label:'Emergency',page:'Emergency',icon:'truck'}]},
 {title:'CLINICAL SERVICES',items:[{label:'Doctor Workspace',page:'Doctor Workspace',icon:'person-badge'},{label:'Nursing Station',page:'Nursing Station',icon:'activity'},{label:'Laboratory',page:'Laboratory',icon:'droplet'},{label:'Pharmacy',page:'Pharmacy',icon:'capsule'},{label:'Medical Records',page:'Medical Records',icon:'file-medical'},{label:'Discharge',page:'Discharge',icon:'file-earmark-text'}]},
 {title:'HOSPITAL OPERATIONS',items:[{label:'Departments',page:'Departments',icon:'building'},{label:'Doctors',page:'Doctors',icon:'doctor'},{label:'Staff Assignments',page:'Staff Assignments',icon:'assignment'},{label:'Staff Management',page:'Staff Management',icon:'people-fill'},{label:'Inventory',page:'Inventory',icon:'box-seam'},{label:'Purchases',page:'Purchases',icon:'cart'}]},
 {title:'FINANCE',items:[{label:'Billing & Payments',page:'Billing',icon:'credit-card'},{label:'Insurance & Claims',page:'Insurance & Claims',icon:'shield-check'},{label:'Accounts',page:'Accounts',icon:'wallet2'}]},
 {title:'ADMINISTRATION',items:[{label:'Reports & Analytics',page:'Reports',icon:'bar-chart'},{label:'Users & Permissions',page:'Users & Permissions',icon:'person-gear'},{label:'Audit Logs',page:'Audit Logs',icon:'clipboard-data'},{label:'Appearance',page:'Appearance',icon:'appearance'},{label:'Hospital Settings',page:'Settings',icon:'gear'}]},
]
const slug=(page:string)=>page.toLowerCase().replaceAll(' & ','-and-').replaceAll(' ','-')
const pages=[...groups.flatMap(g=>g.items.flatMap(i=>[i.page,...(i.children||[]).map(c=>c.page)])),'Add patient','Full patient form']
const pageFromPath=(path:string)=>path.startsWith('/patients/')?'Patient details':(path==='/ipd'||path.startsWith('/ipd/'))?'IP Management':(path==='/doctor-workspace'||path.startsWith('/doctor-workspace/'))?'Doctor Workspace':(path==='/nursing-station'||path.startsWith('/nursing-station/'))?'Nursing Station':(path==='/medical-records'||path.startsWith('/medical-records/'))?'Medical Records':(path==='/discharge'||path.startsWith('/discharge/'))?'Discharge':pages.find(p=>`/${slug(p)}`===path)||'Dashboard'
function PreviewPage({page,navigate}:{page:string;navigate:(page:string)=>void}) {
 const content=page==='Emergency'?<Emergency openLab={()=>navigate('Laboratory')} openPharmacy={()=>navigate('Pharmacy')} openBilling={()=>navigate('Billing')} openIpd={()=>navigate('IP Management')}/>:page==='Audit Logs'?<Audit/>:page==='Reports'?<Reports/>:page==='Users & Permissions'?<UsersPermissions/>:page==='Accounts'?<Finance/>:page==='Insurance & Claims'?<Insurance/>:page==='Inventory'?<Inventory/>:page==='Purchases'?<Purchase/>:page==='Staff Management'?<StaffManagement openDoctors={()=>navigate('Doctors')}/>:page==='Discharge'?<DischargeManagement/>:page==='Medical Records'?<MedicalRecords/>:page==='Nursing Station'?<NursingStation/>:page==='Doctor Workspace'?<DoctorWorkspace/>:page==='IP Management'?<IpManagement/>:page==='Billing'?<DemoBilling/>:page==='Pharmacy'?<DemoPharmacy/>:page==='Laboratory'?<DemoLab/>:page==='OPD'?<DemoOpd onNewPatient={()=>navigate('Add patient')}/>:page==='Queue'?<DemoAppointments queueOnly onNewPatient={()=>navigate('Add patient')}/>:<p>Frontend page not available.</p>
 return <section className="workspace-preview"><div className="workspace-preview__notice" role="status"><strong>Frontend preview</strong><p>This page is not connected to the backend. Changes here are for demonstration only.</p></div><div>{content}</div></section>
}
export default function DemoApp(){
 const location=useLocation(),routerNavigate=useNavigate(),page=pageFromPath(location.pathname)
 const {user}=useAuth()
 const [connection,setConnection]=useState('Check backend'),[now]=useState(()=>new Date()),[collapsed,setCollapsed]=useState(()=>localStorage.getItem('careflow-sidebar-collapsed')==='true'),[expanded,setExpanded]=useState<Record<string,boolean>>({MAIN:true,'CLINICAL SERVICES':true,'HOSPITAL OPERATIONS':true,FINANCE:true,ADMINISTRATION:true}),[submenu,setSubmenu]=useState(false),[menu,setMenu]=useState(false)
 const {preferences:appearance,setMode}=useTheme(),[globalSearch,setGlobalSearch]=useState('')
 useEffect(()=>{localStorage.setItem('careflow-sidebar-collapsed',String(collapsed))},[collapsed])
 const navigate=(next:string)=>{routerNavigate(next==='IP Management'?'/ipd':`/${slug(next)}`);setMenu(false)}

 return <div className="demo-shell"><aside className={`demo-sidebar ${menu?'is-open':''} ${collapsed||appearance.sidebarLayout==='icon'?'is-collapsed':''}`}><div className="demo-brand"><span className="demo-brand-icon"><Building2 size={21} aria-hidden="true"/></span><span className="sidebar-brand-text"><strong>HMS</strong><small>HOSPITAL WORKSPACE</small></span><button className="demo-close-menu" onClick={()=>setMenu(false)} aria-label="Close menu"><X size={18} aria-hidden="true"/></button></div><button className="sidebar-collapse" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'}>{collapsed?<ChevronRight size={16} aria-hidden="true"/>:<><ChevronLeft size={16} aria-hidden="true"/> Collapse</>}</button><nav aria-label="Main navigation">{groups.map(group=><div className="demo-nav-group" key={group.title}><button className="sidebar-group-toggle" aria-expanded={expanded[group.title]} title={group.title} onClick={()=>{if(collapsed){setCollapsed(false);setExpanded(v=>({...v,[group.title]:true}))}else setExpanded(v=>({...v,[group.title]:!v[group.title]}))}}><span>{collapsed?'?':group.title}</span>{!collapsed&&<ChevronDown size={15} className={expanded[group.title]?'':'rotated'} aria-hidden="true"/>}</button>{(expanded[group.title]||collapsed)&&group.items.map(item=>{const active=page===item.page||(item.page==='Patients'&&(page==='Add patient'||page==='Full patient form'||page==='Patient details'))||!!item.children?.some(c=>c.page===page);return <div key={item.label}><div className="sidebar-item-row"><button title={item.label} aria-current={active?'page':undefined} className={active?'active':''} onClick={()=>navigate(item.page)}><NavIcon name={item.icon}/>{!collapsed&&appearance.sidebarLayout!=='icon'&&<span>{item.label}</span>}</button>{item.children&&!collapsed&&appearance.sidebarLayout!=='icon'&&<button className="sidebar-sub-toggle" aria-label={`${submenu?'Collapse':'Expand'} ${item.label} submenu`} aria-expanded={submenu} onClick={()=>setSubmenu(!submenu)}><ChevronDown size={15} aria-hidden="true"/></button>}</div>{item.children&&submenu&&!collapsed&&<div className="sidebar-submenu">{item.children.map(child=><button key={child.page} className={page===child.page?'active':''} onClick={()=>navigate(child.page)}>{child.label}</button>)}</div>}</div>})}</div>)}</nav><div className="demo-side-bottom"><div className="demo-account"><span className="demo-account-avatar">AD</span>{!collapsed&&appearance.sidebarLayout!=='icon'&&<span><strong>{user.displayName||user.username}</strong><small>{user.username === 'workspace.local' ? 'Workspace' : user.id ? 'Signed in' : 'Guest'}</small></span>}</div></div></aside>{menu&&<button className="demo-scrim" onClick={()=>setMenu(false)} aria-label="Close navigation"/>}
 <main className="demo-main"><header className="demo-topbar"><button className="desktop-sidebar-toggle" onClick={()=>setCollapsed(v=>!v)} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"}><PanelLeft size={19}/></button><button className="demo-menu" onClick={()=>{setCollapsed(false);setMenu(true)}} aria-label="Open navigation"><Menu size={20}/></button><div className="demo-breadcrumb">Workspace <span> / </span><strong>{page==='Add patient'?'Patients / Add New Patient':page}</strong></div><form className="top-global-search" onSubmit={e=>{e.preventDefault();const found=groups.flatMap(g=>g.items).find(item=>item.label.toLowerCase().includes(globalSearch.trim().toLowerCase()));if(globalSearch.trim()&&found){navigate(found.page);setGlobalSearch("")}}}><Search size={16}/><input aria-label="Search navigation" placeholder="Search navigation" value={globalSearch} onChange={e=>setGlobalSearch(e.target.value)}/></form><div className="demo-top-right"><label className="top-theme-label"><span className="visually-hidden">Theme</span><select className="top-theme-select" aria-label="Theme" value={appearance.mode} onChange={e=>setMode(e.target.value as "light"|"dark"|"system")}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label><button type="button" className="demo-outline top-health" onClick={async()=>{setConnection('Checking?');try{const response=await fetch('/api/v1/health');if(!response.ok)throw new Error();const health=await response.json() as {status?:string;database?:string};setConnection(health.status==='UP'&&health.database==='UP'?'Backend connected':'Backend unavailable')}catch{setConnection('Backend unavailable')}}}>{connection}</button><span className="demo-date">{new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(now)}</span><button className="demo-new" onClick={()=>navigate('Add patient')}><Plus size={16}/> New patient</button><details className="top-dropdown"><summary aria-label="User menu"><span className="demo-account-avatar">AD</span></summary><div className="top-dropdown-panel"><strong>{user.displayName||user.username}</strong><p>{user.username === 'workspace.local' ? 'Workspace' : user.id ? 'Signed in' : 'Guest'}</p></div></details></div></header><div className="demo-content">
 <Suspense fallback={<p role="status">Loading workspace?</p>}>
 {page==='Settings'?<HospitalSettings onDirtyChange={()=>{}}/>:page==='Appearance'?<AppearanceSettings/>:page==='Staff Assignments'?<ConnectedAssignments/>:page==='Doctors'?<ConnectedDoctors/>:page==='Departments'?<ConnectedDepartments/>:page==='Patients'?<ConnectedPatients mode="search"/>:page==='Patient details'?<ConnectedPatientDetails id={location.pathname.slice('/patients/'.length)}/>:page==='Appointments'?<ConnectedAppointments onRegister={()=>navigate('Add patient')}/>:page==='Add patient'||page==='Full patient form'?<FullPatientForm onBack={()=>navigate('Patients')}/>:page==='Dashboard'?<Dashboard name={user.displayName||user.username} navigate={navigate} permissions={user.permissions}/>:<PreviewPage page={page} navigate={navigate}/>}
 </Suspense><footer className="demo-footer"><span>Careflow Hospital Management</span><span>Preview data · For presentation only</span></footer></div></main>

 </div>
}







