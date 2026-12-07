import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { appointmentApi, age, dateInZone, displayDate, errorMessage, label, money, timeInZone } from '../../services/appointments'
import type { AppointmentDetail, AppointmentStatus } from '../../services/appointments'
import { TimeSlotPicker } from './BookingWizard'

const actions:Record<AppointmentStatus,[string,string][]>={SCHEDULED:[['confirm','Confirm'],['check-in','Mark arrived'],['no-show','No show'],['cancel','Cancel']],CONFIRMED:[['check-in','Mark arrived'],['no-show','No show'],['cancel','Cancel']],CHECKED_IN:[['waiting','Send to waiting'],['cancel','Cancel']],WAITING:[['start','Start consultation'],['absent','Mark absent'],['cancel','Cancel']],IN_CONSULTATION:[['complete','Complete consultation']],ABSENT:[['return','Return to queue'],['no-show','No show'],['cancel','Cancel']],COMPLETED:[],CANCELLED:[],NO_SHOW:[]}
export function AppointmentStatusTimeline({appointment}:{appointment:AppointmentDetail}) {
  return <ol className="apt-history">{appointment.history.map((h,i)=><li key={`${h.occurredAt}-${i}`}><span className="apt-history-dot"/><div><strong>{label(h.action)} · {label(h.toStatus)}</strong><small>{displayDate(h.occurredAt,appointment.hospital.timezone)} {timeInZone(h.occurredAt,appointment.hospital.timezone)} · {h.actor}</small>{h.reason&&<p>{h.reason}</p>}</div></li>)}</ol>
}
export function AppointmentSlipContent({appointment,format}:{appointment:AppointmentDetail;format:'A4'|'thermal'}) {
  const a=appointment,h=a.hospital
  return <div className={`appointment-print-slip ${format}`}><style>{`@media print { @page { size: ${format==='thermal'?'80mm 200mm':'A4'}; margin: ${format==='thermal'?'4mm':'15mm'}; } }`}</style><header><h1>{h.name}</h1><p>{h.address}</p><p>{h.phone}</p><h2>Appointment slip</h2></header><dl>{[['Appointment',a.appointmentNumber],['Patient ID',a.patientNumber],['Patient',a.patientName],['Department',a.departmentName],['Doctor',a.doctorName],['Date',displayDate(a.startsAt,h.timezone)],['Time',timeInZone(a.startsAt,h.timezone)],['Token',String(a.tokenNumber)],['Visit',label(a.visitType)],['Consultation fee',money(a.fee)],['Discount',money(a.discount)],['Amount due',money(a.amountDue)],['Amount paid',money(a.amountPaid)],['Payment status',label(a.paymentStatus)],['Invoice',a.invoiceNumber]].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>{a.payments.map(p=><p key={p.id}>{p.receiptNumber} · {label(p.kind)} · {money(p.amount)} · {label(p.method)}</p>)}<footer><p>{h.instructions}</p><small>All appointment times: {h.timezone}</small></footer></div>
}
export function AppointmentPrintSlip({appointment,format}:{appointment:AppointmentDetail;format:'A4'|'thermal'}) {
  return createPortal(<AppointmentSlipContent appointment={appointment} format={format}/>,document.body)
}
type Mode='none'|'cancel'|'reschedule'|'edit'|'payments'|'refunds'|'discount'|'status'
export function AppointmentDetails({id,onClose,onChanged,autoPrint=false}:{id:string;onClose:()=>void;onChanged:()=>void;autoPrint?:boolean}) {
  const result=useQuery({queryKey:['appointment',id],queryFn:()=>appointmentApi.detail(id)})
  const [mode,setMode]=useState<Mode>('none'),[pendingAction,setPendingAction]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [format,setFormat]=useState<'A4'|'thermal'>('A4'),[printRequested,setPrintRequested]=useState(autoPrint)
  const [date,setDate]=useState(''),[startsAt,setStartsAt]=useState(''),[paymentKey,setPaymentKey]=useState(()=>crypto.randomUUID())
  const [now]=useState(()=>new Date())
  const closeButton=useRef<HTMLButtonElement>(null)
  const drawer=useRef<HTMLElement>(null)
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;closeButton.current?.focus()
    const keyboard=(e:KeyboardEvent)=>{
      if(e.key==='Escape')onClose()
      if(e.key==='Tab'){
        const focusable=drawer.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')
        if(!focusable?.length)return
        const first=focusable[0],last=focusable[focusable.length-1]
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      }
    }
    document.addEventListener('keydown',keyboard);return()=>{document.removeEventListener('keydown',keyboard);previous?.focus()}
  },[onClose])
  const printAudit=useRef<Promise<void>|null>(null)
  useEffect(()=>{if(printRequested&&result.data){let active=true;printAudit.current??=appointmentApi.auditPrint(id);void printAudit.current.then(()=>{if(active){window.print();setPrintRequested(false);printAudit.current=null}}).catch(cause=>{if(active){setError(errorMessage(cause));setPrintRequested(false);printAudit.current=null}});return()=>{active=false}}},[printRequested,result.data,id])
  const slots=useQuery({queryKey:['reschedule-slots',result.data?.doctorId,date],queryFn:({signal})=>appointmentApi.slots(result.data!.doctorId,date,signal),enabled:mode==='reschedule'&&!!date&&!!result.data,refetchInterval:10000})
  const submit=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(!result.data)return
    setBusy(true);setError('');const a=result.data,data=new FormData(e.currentTarget);const value=(name:string)=>String(data.get(name)||'').trim()
    try {
      if(mode==='cancel'||mode==='status') await appointmentApi.action(id,mode==='cancel'?'cancel':pendingAction,{version:a.version,reason:value('reason')})
      else if(mode==='reschedule') await appointmentApi.action(id,'reschedule',{version:a.version,startsAt,reason:value('reason')})
      else if(mode==='edit') await appointmentApi.edit(id,{version:a.version,reason:value('reason'),symptoms:value('symptoms'),notes:value('notes'),priority:value('priority')})
      else if(mode==='discount') await appointmentApi.action(id,'discount',{version:a.version,amount:Number(value('amount')),reason:value('reason')})
      else await appointmentApi.action(id,mode,{amount:Number(value('amount')),method:value('method'),reference:value('reference'),idempotencyKey:paymentKey})
      setMode('none');setPaymentKey(crypto.randomUUID());await result.refetch();onChanged()
    } catch(cause){setError(errorMessage(cause));await result.refetch()}finally{setBusy(false)}
  }
  const a=result.data,h=a?.hospital
  return <div className="apt-drawer-backdrop"><section ref={drawer} className="apt-drawer" role="dialog" aria-modal="true" aria-labelledby="appointment-detail-title"><div className="apt-panel-heading"><div><div className="eyebrow">APPOINTMENT RECORD</div><h2 id="appointment-detail-title">{a?.appointmentNumber||'Appointment details'}</h2></div><button ref={closeButton} type="button" className="secondary-button" onClick={onClose}>Close</button></div>{result.isPending?<p role="status">Loading appointment…</p>:result.error?<div role="alert" className="form-error">{errorMessage(result.error)}<button onClick={()=>void result.refetch()}>Retry</button></div>:a&&h&&<><div className="apt-detail-title"><div><h3>{a.patientName}</h3><p>{a.patientNumber} · {a.gender||'Gender not recorded'} · {a.mobile||'No mobile recorded'}</p></div><span className={`apt-status ${a.status.toLowerCase()}`}>{label(a.status)}</span></div>{a.priority==='URGENT'&&<p className="apt-warning">Urgent: staff review required. Follow your clinical triage process.</p>}<dl className="apt-details-grid">{[['Age / gender',`${age(a.dateOfBirth,a.queueDate)} / ${a.gender||'?'}`],['Doctor',a.doctorName],['Department',a.departmentName],['Date',displayDate(a.startsAt,h.timezone)],['Time',timeInZone(a.startsAt,h.timezone)],['Token',String(a.tokenNumber)],['Visit',`${label(a.visitType)} / ${label(a.visitMode)}`],['Source',label(a.source)],['Payment',label(a.paymentStatus)],...([['Checked in',a.checkedInAt],['Waiting since',a.waitingAt],['Consultation started',a.consultationStartedAt],['Completed',a.completedAt]] as [string,string|null][]).filter(([,value])=>!!value).map(([key,value])=>[key,`${displayDate(value!,h.timezone)} ${timeInZone(value!,h.timezone)}`])].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><p><strong>Reason:</strong> {a.reason}</p>{a.symptoms&&<p><strong>Symptoms:</strong> {a.symptoms}</p>}{a.notes&&<p><strong>Notes:</strong> {a.notes}</p>}
      <>{a.opdVisitNumber&&a.status==='IN_CONSULTATION'&&<p className="apt-warning">Finalize {a.opdVisitNumber} in OPD ? Patient list after clinical review.</p>}</><div className="apt-action-row">{actions[a.status].filter(([action])=>action!=='complete'||!a.opdVisitNumber).map(([action,title])=><button type="button" className={action==='cancel'?'apt-danger':'secondary-button'} key={action} onClick={()=>{setError('');setPendingAction(action);setMode(action==='cancel'?'cancel':'status')}}>{title}</button>)}{['SCHEDULED','CONFIRMED'].includes(a.status)&&<button className="secondary-button" onClick={()=>{setDate(dateInZone(new Date(a.startsAt),h.timezone));setStartsAt('');setMode('reschedule');setError('')}}>Reschedule</button>}{!['COMPLETED','CANCELLED','NO_SHOW'].includes(a.status)&&<button className="secondary-button" onClick={()=>{setMode('edit');setError('')}}>Edit visit details</button>}</div>
      {error&&mode==='none'&&<p className="form-error" role="alert">{error}</p>}{mode!=='none'&&<form className="apt-action-form" onSubmit={e=>void submit(e)} onChange={()=>{if(mode==='payments'||mode==='refunds')setPaymentKey(crypto.randomUUID())}}><h3>{mode==='status'?label(pendingAction):label(mode)}</h3>
        {(mode==='status'||mode==='cancel')&&<p>{mode==='cancel'?'Cancel this appointment? The appointment record and history will be retained.':`Change this appointment to ${label(pendingAction)}?`}</p>}
        {mode==='reschedule'&&<><label className="field">New date<input type="date" required min={dateInZone(now,h.timezone)} value={date} onChange={e=>{setDate(e.target.value);setStartsAt('')}}/></label>{slots.error?<p role="alert">{errorMessage(slots.error)}</p>:slots.isFetching?<p>Loading slots…</p>:<TimeSlotPicker slots={slots.data||[]} value={startsAt} onChange={setStartsAt} timezone={h.timezone}/>}</>}
        {mode==='edit'?<div className="form-grid"><label className="field field-wide">Reason for visit<input name="reason" required maxLength={2000} defaultValue={a.reason}/></label><label className="field">Symptoms<textarea name="symptoms" maxLength={2000} defaultValue={a.symptoms}/></label><label className="field">Notes<textarea name="notes" maxLength={2000} defaultValue={a.notes}/></label><label className="field">Priority<select name="priority" defaultValue={a.priority}><option value="ROUTINE">Routine</option><option value="URGENT">Urgent</option></select></label></div>:<>
          {['cancel','reschedule','discount','status'].includes(mode)&&<label className="field">{mode==='status'?'Staff note (optional)':'Reason *'}<textarea name="reason" maxLength={500} required={mode!=='status'}/></label>}
          {['payments','refunds','discount'].includes(mode)&&<label className="field">Amount (INR)<input name="amount" type="number" step="0.01" min={mode==='discount'?0:0.01} max={mode==='refunds'?a.amountPaid:mode==='discount'?a.fee-a.amountPaid:a.amountDue-a.amountPaid} required/></label>}
          {['payments','refunds'].includes(mode)&&<><label className="field">Payment method<select name="method"><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="CARD">Card</option></select></label><label className="field">Confirmed transaction / refund reference<input name="reference" maxLength={200}/></label><p className="apt-warning">Only record money actually received or refunded. This action records a confirmed transaction; it does not charge a card or send money.</p></>}
        </>}{error&&<p role="alert" className="form-error">{error}</p>}<div className="apt-action-row"><button className="primary-button" disabled={busy||(mode==='reschedule'&&!startsAt)}>{busy?'Saving…':'Confirm change'}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>setMode('none')}>Cancel</button></div></form>}
      <section className="apt-billing"><h3>Consultation billing</h3><p>{a.invoiceNumber}</p><dl className="apt-details-grid">{[['Fee',money(a.fee)],['Discount',money(a.discount)],['Amount due',money(a.amountDue)],['Net paid',money(a.amountPaid)]].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><div className="apt-action-row">{a.status!=='CANCELLED'&&a.amountPaid<a.amountDue&&<button className="secondary-button" onClick={()=>{setMode('payments');setError('')}}>Record confirmed payment</button>}{a.status==='CANCELLED'&&a.amountPaid>0&&<button className="secondary-button" onClick={()=>{setMode('refunds');setError('')}}>Record refund</button>}{a.status!=='CANCELLED'&&<button className="secondary-button" onClick={()=>{setMode('discount');setError('')}}>Authorize discount</button>}<button className="secondary-button" onClick={()=>{setFormat('A4');setPrintRequested(true)}}>Print A4</button><button className="secondary-button" onClick={()=>{setFormat('thermal');setPrintRequested(true)}}>Print thermal</button></div>{a.payments.map(p=><p className="apt-ledger-row" key={p.id}>{p.receiptNumber} · {label(p.kind)} · {money(p.amount)} · {label(p.method)} · {p.reference||'Cash transaction'}</p>)}</section><section><h3>Status and audit history</h3><AppointmentStatusTimeline appointment={a}/></section><AppointmentPrintSlip appointment={a} format={format}/></>}
    </section></div>
}
