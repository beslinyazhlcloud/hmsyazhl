import { api } from './api'
import type { Appointment, AppointmentConfig, Hospital, Booking } from './appointments'
export type OpdConfig=AppointmentConfig & {duplicateRule:string;permissions:Record<'register'|'clinical'|'vitals'|'queue'|'billing'|'admin'|'lab'|'pharmacy',boolean>;credentials:{id:string;registrationNumber:string|null}[]}
export type Medicine={name:string;generic:string;strength:string;dosage:string;route:string;frequency:string;duration:string;quantity:number;instructions:string}
export type Prescription={id:string;visit_id:string;version:number;items:Medicine[];instructions:string;status:string;authorized_at:string;author:string;clinician:string;registration_number:string;allergy_review:string;dispense_status:string;created_at:string}
export type Investigation={id:string;visit_id:string;test_name:string;category:string;priority:string;indication:string;doctor:string;status:string;result_text:string|null;version:number;created_at:string}
export type Vital={id:string;systolic:number|null;diastolic:number|null;pulse:number|null;temperature:number|null;respiratory_rate:number|null;oxygen:number|null;height:number|null;weight:number|null;bmi:number|null;recorder:string;recorded_at:string}
export type OpdVisit=Appointment & {ageYears:number|null;bloodGroup?:string;estimatedAgeYears?:number;visitNumber:string;clinicalVersion:number;opdStatus:string;hospital:Hospital;notes?:Record<string,string>;medicalAlerts?:{patientNumber:string;allergies:string;medicalConditions:string;alerts:string;assistance:string}[];vitals?:Vital[];prescriptions:Prescription[];labOrders:Investigation[];referrals?:{id:string;kind:string;destination:string;reason:string;clinical_notes:string;created_at:string}[];amendments?:{id:string;reason:string;correction:string;recorder:string;created_at:string}[];charges:{id:string;serviceKey:string;description:string;category:string;amount:number}[];history:{action:string;occurredAt:string;actor:string}[];followUpDate:string|null;followUpDepartmentId:string|null;followUpDoctorId:string|null;followUpInstructions?:string;previousVisitId:string|null;finalizedAt:string|null}
export type OpdFilters={date:string;department:string;doctor:string;status:string;type:string;query:string;sort:string}
export type OpdPage={content:OpdVisit[];totalElements:number;totalPages:number;number:number}
export type OpdStatistics={counts:Record<string,number>;doctors:{name:string;count:number}[];departments:{name:string;count:number}[]}
const clean=(o:object)=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==''))
export const opdApi={
 config:async()=>(await api.get<OpdConfig>('/opd/config')).data,
 list:async(filters:Partial<OpdFilters>&{activeOnly?:boolean},page=0,size=25)=>(await api.get<OpdPage>('/opd/visits',{params:{...clean(filters),page,size}})).data,
 statistics:async(date:string)=>(await api.get<OpdStatistics>('/opd/statistics',{params:{date}})).data,
 detail:async(id:string)=>(await api.get<OpdVisit>(`/opd/visits/${id}`)).data,
 register:async(body:{appointmentId?:string;booking?:Booking;requestKey:string;previousVisitId?:string})=>(await api.post<OpdVisit>('/opd/visits',body)).data,
 notes:async(id:string,body:unknown)=>(await api.patch<OpdVisit>(`/opd/visits/${id}`,body)).data,
 save:async(id:string,resource:string,body:unknown)=>(await api.post<OpdVisit>(`/opd/visits/${id}/${resource}`,body)).data,
 discard:async(id:string,rx:string)=>{await api.delete(`/opd/visits/${id}/prescriptions/${rx}`)},
 next:async(doctor:string)=>(await api.post<OpdVisit>(`/opd/queue/${doctor}/next`)).data,
 policy:async(duplicateRule:string)=>{await api.put('/opd/policy',{duplicateRule})},
 credential:async(id:string,registrationNumber:string)=>{await api.put(`/opd/doctors/${id}/credential`,{registrationNumber})},
 laboratory:async()=>(await api.get<(Investigation&{patient_number:string;full_name:string;visit_number:string})[]>('/opd/laboratory')).data,
 result:async(id:string,body:unknown)=>{await api.patch(`/opd/laboratory/${id}`,body)},
 pharmacy:async()=>(await api.get<(Prescription&{patient_number:string;full_name:string;visit_number:string})[]>('/opd/pharmacy')).data,
 dispense:async(id:string)=>{await api.post(`/opd/pharmacy/${id}/dispense`)},
}
export const clinicalFields=[['complaint','Chief complaint'],['duration','Duration'],['symptoms','Associated symptoms'],['hpi','History of present illness'],['conditions','Existing conditions'],['surgeries','Past surgeries'],['allergies','Allergies reviewed'],['medications','Current medications'],['familyHistory','Family history'],['generalExam','General examination'],['systemicExam','Systemic examination'],['findings','Clinical findings'],['provisionalDiagnosis','Provisional diagnosis'],['primaryDiagnosis','Primary diagnosis'],['secondaryDiagnoses','Secondary diagnoses'],['icd10','ICD-10 (optional)'],['treatment','Treatment instructions'],['procedures','Procedures'],['advice','Clinical advice'],['referralAdvice','Referral recommendations']] as const
export function waitingMinutes(checkedInAt:string|null,startedAt:string|null,now=Date.now()){return checkedInAt?Math.max(0,Math.floor(((startedAt?Date.parse(startedAt):now)-Date.parse(checkedInAt))/60000)):0}
export function duplicateMedicines(items:Medicine[]){const keys=items.map(m=>(m.generic||m.name).trim().toLowerCase());return [...new Set(keys.filter((key,index)=>key&&keys.indexOf(key)!==index))]}
