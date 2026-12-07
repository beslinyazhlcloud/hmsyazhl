import { api } from './api'
import type { Department, Doctor, Hospital } from './appointments'
export type Entity={id:string;version:number;[key:string]:unknown}
export const text=(row:Entity|undefined,key:string)=>String(row?.[key]??'')
export type BedConfig={hospital:Hospital;buildings:Entity[];floors:Entity[];wards:Entity[];rooms:Entity[];beds:Entity[];categories:Entity[];wardTypes:{code:string;name:string}[];departments:Department[];doctors:Doctor[];staff:{id:string;name:string}[];policy:{mode:string;graceMinutes:number;autoExpire:boolean};permissions:Record<'admin'|'allocate'|'clinical'|'request'|'clean'|'verifyCleaning'|'maintain'|'billing',boolean>}
export type BedRecord={id:string;bedNumber:string;roomId:string;roomNumber:string;roomName:string|null;roomStatus:string;wardId:string;wardName:string;floorId:string|null;floorName:string|null;buildingId:string|null;buildingName:string|null;departmentId:string|null;departmentName:string|null;categoryId:string|null;categoryName:string|null;category:string|null;status:string;allocatable:boolean;active:boolean;blocked:boolean;infectionControl:boolean;blockReason:string|null;version:number;dailyRate:number;lastCleanedAt:string|null;patientId:string|null;patientName:string|null;patientNumber:string|null;admissionId:string|null;admissionNumber:string|null;admissionVersion:number|null;allocatedAt:string|null;expectedDischargeAt:string|null;isolation:boolean;genderRestriction:string;minAge:number|null;maxAge:number|null;placementNotes:string|null;amenities:string}
export type BedDetail=BedRecord&{history:Entity[];allocations:Entity[];rates:Entity[]}
export type BedPage={content:BedRecord[];number:number;totalElements:number;totalPages:number}
export type BedFilters={building:string;floor:string;ward:string;department:string;category:string;status:string;minRate:string;maxRate:string;query:string}
export type BedSummary={counts:Record<string,number>;groups:Record<string,{name:string;total:number;occupied:number;available:number}[]>;timeline:{action:string;occurredAt:string;bedNumber:string|null;roomNumber:string|null}[]}
export type RoomInvoice={admission:Entity;patient:{fullName:string;patientNumber:string};hospital:Hospital;totals:Record<string,number>;allocations:Entity[];adjustments:Entity[];payments:Entity[]}
const clean=(o:object)=>Object.fromEntries(Object.entries(o).filter(([,value])=>value!==''))
export const bedApi={
 roomHistory:async(id:string)=>(await api.get<{room:Entity;beds:BedRecord[];history:Entity[]}>(`/bed-management/rooms/${id}/history`)).data,
 config:async()=>(await api.get<BedConfig>('/bed-management/config')).data,
 dashboard:async()=>(await api.get<BedSummary>('/bed-management/dashboard')).data,
 board:async(filters:Partial<BedFilters>={},page=0,size=48)=>(await api.get<BedPage>('/bed-management/beds',{params:{...clean(filters),page,size}})).data,
 detail:async(id:string)=>(await api.get<BedDetail>(`/bed-management/beds/${id}`)).data,
 infrastructure:async(resource:string,id:string|null,body:unknown)=>(id?await api.patch<Entity>(`/bed-management/infrastructure/${resource}/${id}`,body):await api.post<Entity>(`/bed-management/infrastructure/${resource}`,body)).data,
 policy:async(body:unknown)=>{await api.put('/bed-management/policy',body)},
 wardType:async(body:unknown)=>{await api.post('/bed-management/ward-types',body)},
 admissions:async(query='')=>(await api.get<Entity[]>('/bed-management/admissions',{params:{query}})).data,
 list:async(resource:string)=>(await api.get<Entity[]>(`/bed-management/${resource}`)).data,
 save:async(resource:string,body:unknown)=>(await api.post<Entity>(`/bed-management/${resource}`,body)).data,
 invoice:async(id:string)=>(await api.get<RoomInvoice>(`/bed-management/admissions/${id}/invoice`)).data,
 print:async(id:string)=>(await api.post<RoomInvoice>(`/bed-management/admissions/${id}/print`)).data,
 reports:async(from:string,to:string)=>(await api.get<{summary:Record<string,number>;daily:{date:string;allocations:number;bedsUsed:number;occupiedHours:number;capacityBeds:number;occupancyPercent:number}[];occupancy:BedSummary['groups']}>('/bed-management/reports',{params:{from,to}})).data,
 export:async(from:string,to:string)=>{const r=await api.get<Blob>('/bed-management/reports/export',{params:{from,to},responseType:'blob'});const url=URL.createObjectURL(r.data),link=document.createElement('a');link.href=url;link.download=`bed-report-${from}-${to}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},
}
export const bedStatusNames:Record<string,string>={AVAILABLE:'Available',OCCUPIED:'Occupied',RESERVED:'Reserved',CLEANING:'Cleaning required',CLEANING_IN_PROGRESS:'Cleaning in progress',MAINTENANCE:'Maintenance',BLOCKED:'Blocked'}
