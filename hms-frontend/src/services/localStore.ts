import type { AxiosAdapter, AxiosResponse } from 'axios'

type Row = Record<string, any>
const key='careflow.local.patients.v1'
const read=():Row[]=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}}
const write=(rows:Row[])=>localStorage.setItem(key,JSON.stringify(rows))
const hospital=()=>({id:'local',name:'Hospital',address:'',phone:'',timezone:'Asia/Kolkata',allowWalkIn:true,instructions:''})
const permissions={edit:true,clinical:false,admin:false,discharge:false,bedReady:false,documents:false,export:false,admit:false}
const config=()=>({hospital:hospital(),permissions,documentCategories:[],duplicatePolicy:{nameMobile:true,nameDob:true,mobileWarning:true}})
const result=(data:unknown,request:Parameters<AxiosAdapter>[0]):AxiosResponse=>({data,status:200,statusText:'OK',headers:{},config:request})
export const localAdapter:AxiosAdapter=async request=>{
 const path=request.url||'', method=request.method?.toLowerCase()||'get', params=request.params||{}, data:Row=typeof request.data==='string'?JSON.parse(request.data):request.data||{}, rows=read(), now=new Date().toISOString(), today=now.slice(0,10)
 const respond=(value:unknown)=>result(value,request)
 if(path==='/dashboard/summary')return respond({totalPatients:rows.length,registrationsToday:rows.filter(p=>p.createdAt.slice(0,10)===today).length,appointmentsToday:null,availableBeds:null,occupiedBeds:null,roles:[],userId:'local',generatedAt:now})
 if(path==='/patients/config')return respond(config())
 if(path==='/patients/statistics')return respond({counts:{totalPatients:rows.length,newToday:rows.filter(p=>p.createdAt.slice(0,10)===today).length,activeOpd:0,admitted:0,returningPatients:0,registeredThisMonth:rows.filter(p=>p.createdAt.slice(0,7)===today.slice(0,7)).length},ages:[],genders:[],trend:[],recent:rows.slice(-6).reverse(),timezone:'Asia/Kolkata',date:today})
 if(path==='/patients/duplicates'){const matches=rows.filter(p=>p.id!==params.excludeId&&((params.mobile&&p.mobile===params.mobile)||(params.fullName&&p.fullName.toLowerCase()===String(params.fullName).toLowerCase()&&params.dateOfBirth&&p.dateOfBirth===params.dateOfBirth)));return respond(matches.map(p=>({...p,matchStrength:p.fullName.toLowerCase()===String(params.fullName).toLowerCase()?'REVIEW_REQUIRED':'SHARED_CONTACT'})))}
 if(path==='/patients'&&method==='get'){let found=rows.filter(p=>!params.query||[p.fullName,p.patientNumber,p.mobile,p.alternateMobile].some(v=>String(v||'').toLowerCase().includes(String(params.query).toLowerCase())));if(params.status)found=found.filter(p=>p.status===params.status);if(params.gender)found=found.filter(p=>p.gender===params.gender);const page=Number(params.page||0),size=Number(params.size||20);return respond({content:found.slice().reverse().slice(page*size,(page+1)*size),number:page,size,totalElements:found.length,totalPages:Math.ceil(found.length/size)})}
 if(path==='/patients'&&method==='post'){if(!String(data.fullName||'').trim())throw new Error('Patient name is required.');const patient={...data,id:crypto.randomUUID(),patientNumber:`LOCAL-${Date.now()}`,status:'ACTIVE',createdAt:now,updatedAt:now,version:0,identityStatus:'UNVERIFIED',estimatedAgeYears:data.ageYears??null,ageRecordedOn:today,lastVisitAt:null,activeOpd:false,currentlyAdmitted:false,photoDocumentId:null,mergedIntoId:null,mergedIntoNumber:null};rows.push(patient);write(rows);return respond(patient)}
 const match=path.match(/^\/patients\/([^/]+)(?:\/(.*))?$/)
 if(match){const patient=rows.find(p=>p.id===match[1]),sub=match[2]||'';if(!patient)throw new Error('Patient not found.');if(!sub&&method==='get')return respond(patient);if(!sub&&method==='patch'){if(data.version!==patient.version)throw new Error('This record has changed. Reload and try again.');Object.assign(patient,data.patient,{version:patient.version+1,updatedAt:now});write(rows);return respond(patient)}if(sub==='status'&&method==='post'){if(data.version!==patient.version)throw new Error('This record has changed. Reload and try again.');Object.assign(patient,{status:data.status,version:patient.version+1,updatedAt:now});write(rows);return respond(patient)}if(sub==='card'&&method==='post')return respond({patient,hospital:hospital()});if(['appointments','visits','billing','admissions','audit','access-history'].includes(sub)&&method==='get')return respond([])}
 throw new Error('This feature is not available in local mode.')
}
