import type { PatientRecord } from './patients'
export function patientAgeLabel(patient:Pick<PatientRecord,'ageYears'|'dateOfBirth'>):string {
  if(patient.ageYears===null||patient.ageYears===undefined)return 'Age not recorded'
  return `${patient.dateOfBirth?'':'Approx. '}${patient.ageYears} ${patient.ageYears===1?'year':'years'}`
}
export function patientInitials(name:string){return name.trim().split(/\s+/).slice(0,2).map(part=>part[0]||'').join('').toUpperCase()||'P'}
export function maskedIdentification(reference:string|null){if(!reference)return 'Not recorded';const text=reference.replace(/[^a-z0-9]/gi,'');return text?'****'+text.slice(-4):'Not recorded'}
export function validatePatientFile(file:{size:number;type:string;name:string},photo=false):string|null {
  if(file.size<1)return 'Choose a non-empty file.'
  if(file.size>(photo?2:5)*1024*1024)return photo?'Photos must be 2 MB or smaller.':'Documents must be 5 MB or smaller.'
  if(!['image/jpeg','image/png',...(photo?[]:['application/pdf'])].includes(file.type))return photo?'Choose a JPEG or PNG photo.':'Choose a PDF, JPEG or PNG document.'
  const extension=file.name.split('.').pop()?.toLowerCase()
  if(file.type==='image/jpeg'&&!['jpg','jpeg'].includes(extension||'')||file.type==='image/png'&&extension!=='png'||file.type==='application/pdf'&&extension!=='pdf')return 'The file extension must match the document type.'
  return null
}
