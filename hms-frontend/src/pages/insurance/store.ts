export type Doc={name:string;category:string;url:string}
export type RecordData={id:string;[key:string]:string|number|Doc[]|string[]}
export type Claim=RecordData & {id:string;patient:string;patientId:string;admission:string;provider:string;status:string;bill:number;eligible:number;noncovered:number;copay:number;deductible:number;advance:number;approved:number;docs:Doc[];activity:string[]}
export type Settlement={id:string;claim:string;date:string;amount:number;deduction:number;mode:string;bank:string;reason:string;remarks:string}
export type State={policies:RecordData[];preauths:RecordData[];claims:Claim[];queries:RecordData[];settlements:Settlement[];providers:RecordData[]}
export const uid=(prefix:string)=>`${prefix}-${crypto.randomUUID().slice(0,8).toUpperCase()}`
export const today=()=>new Date().toLocaleDateString('en-CA')
let state:State={policies:[],preauths:[],claims:[],queries:[],settlements:[],providers:[{id:'INS-001',name:'Preview Health Insurance',type:'Insurance Company',tpa:'Preview TPA',status:'Active',network:'Network',start:'',expiry:'',terms:''},{id:'INS-002',name:'PM-JAY',type:'Government Scheme',tpa:'',status:'Active',network:'Not verified',start:'',expiry:'',terms:''},{id:'INS-003',name:'CMCHIS',type:'Government Scheme',tpa:'',status:'Active',network:'Not verified',start:'',expiry:'',terms:''}]}
const listeners=new Set<()=>void>();export const read=()=>state;export const update=(fn:(s:State)=>State)=>{state=fn(state);listeners.forEach(f=>f())};export const subscribe=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f)}}
export const settled=(s:State,id:string)=>s.settlements.filter(x=>x.claim===id).reduce((n,x)=>n+x.amount,0)
export const deductions=(s:State,id:string)=>s.settlements.filter(x=>x.claim===id).reduce((n,x)=>n+x.deduction,0)
export const claimAmount=(c:Claim)=>Math.max(0,Math.round((c.eligible*(1-c.copay/100)-c.deductible)*100)/100)
export const patientPayable=(c:Claim)=>Math.max(0,Math.round((c.bill-claimAmount(c)-c.advance)*100)/100)
export const outstanding=(s:State,c:Claim)=>Math.max(0,Math.round(((["Approved","Partially Approved"].includes(c.status)?c.approved:claimAmount(c))-settled(s,c.id)-deductions(s,c.id))*100)/100)
export const currency=(n:number)=>`₹${n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}`

