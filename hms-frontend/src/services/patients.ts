import { api } from './api'
import type { Appointment, AppointmentDetail, Booking, Department, Doctor, Hospital } from './appointments'

type PatientBase = {
  id: string
  patientNumber: string
  fullName: string
  dateOfBirth: string | null
  gender: string | null
  mobile: string | null
  alternateMobile: string | null
  email: string | null
  address: string | null
  city: string | null
  state: string | null
  postalCode: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  bloodGroup: string | null
  insuranceProvider: string | null
  insurancePolicyNumber: string | null
  status: 'ACTIVE' | 'INACTIVE' | 'DECEASED'
  createdAt: string
}

export type PatientRecord = PatientBase & {
  ageYears:number|null; estimatedAgeYears:number|null; ageRecordedOn:string|null; district:string|null;
  emergencyRelationship:string|null; maritalStatus:string|null; preferredLanguage:string|null;
  identificationType:string|null; identificationReference:string|null; identityStatus:'UNVERIFIED'|'VERIFIED'|'NEEDS_REVIEW';
  version:number; updatedAt:string; lastVisitAt:string|null; activeOpd:boolean; currentlyAdmitted:boolean;
  photoDocumentId:string|null; mergedIntoId:string|null; mergedIntoNumber:string|null;
}
export type PatientRegistration = Omit<PatientBase, 'id' | 'patientNumber' | 'status' | 'createdAt'> & {
  ageYears?:number|null; maritalStatus?:string|null; preferredLanguage?:string|null; district?:string|null;
  emergencyRelationship?:string|null; identificationType?:string|null; identificationReference?:string|null;
  allergies?:string|null; medicalHistory?:string|null; medicalAlerts?:string|null; assistance?:string|null;
  duplicateOverrideReason?:string|null; idempotencyKey?:string;
}
export type PatientPage = { content: PatientRecord[]; number: number; size: number; totalElements: number; totalPages: number }

export async function searchPatients(query = '', page = 0, size = 20): Promise<PatientPage> {
  const { data } = await api.get<PatientPage>('/patients', { params: { query, page, size, status:'ACTIVE' } })
  return data
}

export async function registerPatient(patient: PatientRegistration): Promise<PatientRecord> {
  const { data } = await api.post<PatientRecord>('/patients', patient)
  return data
}

export async function getPatient(id: string): Promise<PatientRecord> {
  const { data } = await api.get<PatientRecord>(`/patients/${id}`)
  return data
}

export type PatientFilters = {query:string;gender:string;minAge:string;maxAge:string;registeredFrom:string;registeredTo:string;visitedFrom:string;visitedTo:string;status:string;includeMerged:boolean;sort:string;direction:string}
export type PatientPermissions = {edit:boolean;clinical:boolean;admin:boolean;discharge:boolean;bedReady:boolean;documents:boolean;export:boolean;admit:boolean}
export type PatientConfig = {hospital:Hospital;documentCategories:string[];duplicatePolicy:{nameMobile:boolean;nameDob:boolean;mobileWarning:boolean};permissions:PatientPermissions}
export type PatientStats = {counts:{totalPatients:number;newToday:number;activeOpd:number;admitted:number;returningPatients:number;registeredThisMonth:number};ages:{name:string;count:number}[];genders:{name:string;count:number}[];trend:{date:string;count:number}[];recent:PatientRecord[];timezone:string;date:string}
export type DuplicatePatient = Pick<PatientRecord,'id'|'patientNumber'|'fullName'|'dateOfBirth'|'mobile'|'status'> & {matchStrength:'REVIEW_REQUIRED'|'SHARED_CONTACT'}
export type MedicalAlerts = {patientId:string;patientNumber:string;allergies:string|null;medicalConditions:string|null;alerts:string|null;assistance:string|null;version:number;updatedAt:string}
export type PatientVisit = {opdVisit?:boolean;id:string;visitNumber:string;type:'OPD'|'IPD';visitAt:string;departmentName:string;doctorName:string;reason?:string;status:string;prescriptionAvailable:boolean;billingStatus:string}
export type PatientInvoice = {id:string;invoiceNumber:string;appointmentId:string;appointmentNumber:string;visitAt:string;fee:number;discount:number;amountDue:number;amountPaid:number;paymentStatus:string}
export type PatientDocument = {id:string;patientId:string;patientNumber:string;category:string;fileName:string;contentType:string;byteSize:number;uploadedAt:string;uploadedBy:string;appointmentId:string|null;admissionId:string|null}
export type PatientAudit = {id:string;action:string;reason:string|null;changes:Record<string,unknown>;occurredAt:string;actor:string;patientNumber:string}
export type PatientAccess = Pick<PatientAudit,'action'|'occurredAt'|'actor'|'patientNumber'>
export type Admission = {id:string;admissionNumber:string;patientId:string;status:'ADMITTED'|'DISCHARGED';reason?:string;admittedAt:string;dischargedAt:string|null;dischargeSummary?:string;version:number;departmentName:string;doctorName:string;bedNumber:string;roomNumber:string;wardName:string}
export type AdmissionBed = {id:string;bedNumber:string;status:string;roomNumber:string;dailyRate:number;wardName:string}
export type AdmissionOptions = {beds:AdmissionBed[];departments:Department[];doctors:Doctor[]}
export type PatientCardData = {patient:PatientRecord;hospital:Hospital}
const params=(filters:Partial<PatientFilters>)=>Object.fromEntries(Object.entries(filters).filter(([,value])=>value!==''))
export const patientApi={
  config:async()=>(await api.get<PatientConfig>('/patients/config')).data,
  statistics:async()=>(await api.get<PatientStats>('/patients/statistics')).data,
  list:async(filters:Partial<PatientFilters>,page=0,size=20)=>(await api.get<PatientPage>('/patients',{params:{...params(filters),page,size}})).data,
  duplicates:async(patient:Pick<PatientRegistration,'fullName'|'mobile'|'dateOfBirth'>,excludeId?:string)=>(await api.get<DuplicatePatient[]>('/patients/duplicates',{params:{fullName:patient.fullName,mobile:patient.mobile||undefined,dateOfBirth:patient.dateOfBirth||undefined,excludeId}})).data,
  update:async(id:string,patient:PatientRegistration,version:number,reason:string)=>(await api.patch<PatientRecord>(`/patients/${id}`,{patient,version,reason})).data,
  status:async(id:string,body:unknown)=>(await api.post<PatientRecord>(`/patients/${id}/status`,body)).data,
  medical:async(id:string)=>(await api.get<MedicalAlerts[]>(`/patients/${id}/medical-alerts`)).data,
  saveMedical:async(id:string,body:unknown)=>(await api.put<MedicalAlerts[]>(`/patients/${id}/medical-alerts`,body)).data,
  verify:async(id:string,body:unknown)=>(await api.post<PatientRecord>(`/patients/${id}/verify`,body)).data,
  review:async(id:string,body:unknown)=>{await api.post(`/patients/${id}/duplicate-reviews`,body)},
  merge:async(id:string,body:unknown)=>(await api.post<PatientRecord>(`/patients/${id}/merge`,body)).data,
  policy:async(body:PatientConfig['duplicatePolicy'])=>{await api.put('/patients/duplicate-policy',body)},
  audit:async(id:string)=>(await api.get<PatientAudit[]>(`/patients/${id}/audit`)).data,
  access:async(id:string)=>(await api.get<PatientAccess[]>(`/patients/${id}/access-history`)).data,
  appointments:async(id:string)=>(await api.get<Appointment[]>(`/patients/${id}/appointments`)).data,
  visits:async(id:string)=>(await api.get<PatientVisit[]>(`/patients/${id}/visits`)).data,
  billing:async(id:string)=>(await api.get<PatientInvoice[]>(`/patients/${id}/billing`)).data,
  startOpd:async(patientId:string,booking:Booking)=>(await api.post<AppointmentDetail>(`/patients/${patientId}/opd`,booking)).data,
  documents:async(id:string,category?:string)=>(await api.get<PatientDocument[]>(`/patients/${id}/documents`,{params:{category:category||undefined}})).data,
  upload:async(id:string,file:File,category:string,uploadKey:string,encounter?:{appointmentId?:string;admissionId?:string})=>{const form=new FormData();form.set('file',file);form.set('category',category);form.set('uploadKey',uploadKey);if(encounter?.appointmentId)form.set('appointmentId',encounter.appointmentId);if(encounter?.admissionId)form.set('admissionId',encounter.admissionId);return(await api.post<{id:string}>(`/patients/${id}/documents`,form,{headers:{'Content-Type':'multipart/form-data'}})).data},
  download:async(id:string,documentId:string)=>(await api.get<Blob>(`/patients/${id}/documents/${documentId}`,{responseType:'blob'})).data,
  card:async(id:string)=>(await api.post<PatientCardData>(`/patients/${id}/card`)).data,
  admissionOptions:async()=>(await api.get<AdmissionOptions>('/patients/admission-options')).data,
  admissions:async(id:string)=>(await api.get<Admission[]>(`/patients/${id}/admissions`)).data,
  admit:async(id:string,body:unknown)=>(await api.post<Admission[]>(`/patients/${id}/admissions`,body)).data,
  discharge:async(id:string,admissionId:string,body:unknown)=>(await api.post<Admission[]>(`/patients/${id}/admissions/${admissionId}/discharge`,body)).data,
  addBed:async(body:unknown)=>{await api.post('/patients/beds',body)},
  readyBed:async(id:string)=>{await api.post(`/patients/beds/${id}/ready`)},
  export:async(filters:PatientFilters)=>{const result=await api.get<Blob>('/patients/export',{params:params(filters),responseType:'blob'});const url=URL.createObjectURL(result.data),link=document.createElement('a');link.href=url;link.download='patients.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},
}
