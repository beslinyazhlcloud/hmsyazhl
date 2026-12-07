import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { PatientCardData } from '../../services/patients'
import { displayDate } from '../../services/appointments'
import { patientAgeLabel } from '../../services/patientFormat'

export function PatientCardContent({data,format,logo}:{data:PatientCardData;format:'A4'|'thermal';logo?:string}){
  const {patient:p,hospital:h}=data
  return <section className={`patient-card-print ${format}`}><style>{`@media print { @page { size: ${format==='thermal'?'80mm 150mm':'A4'}; margin: ${format==='thermal'?'4mm':'15mm'}; } }`}</style><header>{logo?.startsWith('data:image/')&&<img src={logo} alt="Hospital logo"/>}<h1>{h.name}</h1><p>{h.address}</p><p>{h.phone}</p></header><div className="patient-card-label">PATIENT REGISTRATION CARD</div><div className="patient-card-uhid">{p.patientNumber}</div><h2>{p.fullName}</h2><dl><div><dt>Age / Gender</dt><dd>{patientAgeLabel(p)} / {p.gender||'Not recorded'}</dd></div><div><dt>Registered</dt><dd>{displayDate(p.createdAt,h.timezone)}</dd></div></dl><footer>Please bring this card for every hospital visit.</footer></section>
}
export function PatientCardPrint({data,format,onFinished}:{data:PatientCardData;format:'A4'|'thermal';onFinished:()=>void}){
  let logo='';try{const saved=JSON.parse(localStorage.getItem('careflow-hospital-details')||'null');logo=typeof saved?.logo==='string'?saved.logo:''}catch{/* no saved logo */}
  useEffect(()=>{const finish=()=>onFinished();window.addEventListener('afterprint',finish);const frame=requestAnimationFrame(()=>window.print());return()=>{cancelAnimationFrame(frame);window.removeEventListener('afterprint',finish)}},[onFinished])
  return createPortal(<PatientCardContent data={data} format={format} logo={logo}/>,document.body)
}
