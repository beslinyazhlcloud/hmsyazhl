import { csrf, currentUser, SessionError } from './session'
export type StaffAssignment = { id:string;staffId:string;departmentId:string;assignedAt:string;endedAt:string|null }
async function checked(response:Response){
 if(response.status===401||response.status===403){try{await currentUser()}catch(error){if(error instanceof SessionError&&error.status===401){window.dispatchEvent(new Event('hms:session-expired'));throw new Error('Your session has expired.')}throw new Error('Unable to verify your session.')}throw new Error('You do not have permission for this action.')}
 if(response.status===400)throw new Error('Check the staff and department IDs and their active status.')
 if(response.status===409)throw new Error('This assignment already exists, has ended, or has future appointments.')
 if(!response.ok)throw new Error('The assignment service is unavailable.')
 return response
}
export async function listAssignments(staffId:string,offset:number):Promise<StaffAssignment[]>{const params=new URLSearchParams({staffId,offset:String(offset),limit:'25'});return (await checked(await fetch(`/api/v1/staff-assignments?${params}`,{credentials:'same-origin',cache:'no-store'}))).json()}
async function write(path:string,body?:unknown):Promise<StaffAssignment>{const token=await csrf();return (await checked(await fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',[token.headerName]:token.token},...(body?{body:JSON.stringify(body)}:{})}))).json()}
export function createAssignment(staffId:string,departmentId:string){return write('/api/v1/staff-assignments',{staffId,departmentId})}
export function endAssignment(id:string){return write(`/api/v1/staff-assignments/${encodeURIComponent(id)}/end`)}
