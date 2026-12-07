export type PatientValues=Record<string,string>
export type PatientDraft={id:string;values:PatientValues;contacts:number[];allergies:string[];noAllergies:boolean;createdAt:string;updatedAt:string}
export type Vital={id:string;date:string;time:string;visit:string;recorder:string;values:PatientValues}
export type PatientDemo={id:string;values:PatientValues;contacts:number[];allergies:string[];noAllergies:boolean;createdAt:string;vitals:Vital[];caseSheet:PatientValues}
const draftsKey='careflow.patient-demo.drafts.v1',patientsKey='careflow.patient-demo.records.v1'
function read<T>(key:string):T[]{try{const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data:[]}catch{return []}}
export const getDrafts=()=>read<PatientDraft>(draftsKey)
export const getPatients=()=>read<PatientDemo>(patientsKey)
export function saveDraft(draft:PatientDraft){localStorage.setItem(draftsKey,JSON.stringify([...getDrafts().filter(d=>d.id!==draft.id),draft]))}
export function deleteDraft(id:string){localStorage.setItem(draftsKey,JSON.stringify(getDrafts().filter(d=>d.id!==id)))}
export function savePatient(patient:PatientDemo){localStorage.setItem(patientsKey,JSON.stringify([...getPatients().filter(p=>p.id!==patient.id),patient]))}
export const patientName=(p:PatientValues)=>[p.firstName,p.middleName,p.lastName].filter(Boolean).join(' ')||'Unnamed patient'
