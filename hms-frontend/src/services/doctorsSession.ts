import { csrf, currentUser, SessionError } from './session'
export type Doctor = { id: string; displayName: string; profession: string; departmentId: string; active: boolean; version: string }
export type DoctorInput = { displayName: string; profession: string; departmentId: string; userId?: string; active?: boolean; version?: string }
async function checked(response: Response) {
 if(response.status===401||response.status===403){try{await currentUser()}catch(err){if(err instanceof SessionError&&err.status===401){window.dispatchEvent(new Event('hms:session-expired'));throw new Error('Your session has expired.')}throw new Error('Unable to verify your session.')}throw new Error('You do not have permission for this action.')}
 if(response.status===400)throw new Error('Check the staff account, department and doctor details.')
 if(response.status===409)throw new Error('The staff record changed, the account is already assigned, or future appointments prevent this change.')
 if(!response.ok)throw new Error('The doctor service is unavailable.')
 return response
}
export async function listDoctors(query:string,offset:number):Promise<Doctor[]>{const params=new URLSearchParams({query,offset:String(offset),limit:'25'});return (await checked(await fetch(`/api/v1/doctors?${params}`,{credentials:'same-origin',cache:'no-store'}))).json()}
export async function saveDoctor(input:DoctorInput,id?:string):Promise<Doctor>{const token=await csrf();return (await checked(await fetch(`/api/v1/doctors${id?`/${encodeURIComponent(id)}`:''}`,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',[token.headerName]:token.token},body:JSON.stringify(input)}))).json()}
