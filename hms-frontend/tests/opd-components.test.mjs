import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>server.close())
const {OpdPublicQueue}=await server.ssrLoadModule('/src/pages/opd/OpdWorkspace.tsx')
const {OpdSlipContent,OpdPrescriptionContent}=await server.ssrLoadModule('/src/pages/opd/OpdPrint.tsx')
const {waitingMinutes,duplicateMedicines}=await server.ssrLoadModule('/src/services/opd.ts')
const visit={id:'test-id',patientName:'PRIVATE PATIENT',patientNumber:'PRIVATE UHID',reason:'PRIVATE COMPLAINT',notes:{primaryDiagnosis:'PRIVATE DIAGNOSIS',classification:'PROVISIONAL'},doctorName:'Assigned clinician',departmentName:'Medicine',tokenNumber:17,status:'WAITING',visitNumber:'OPD-TEST',startsAt:'2026-11-17T10:00:00Z',checkedInAt:'2026-11-17T09:50:00Z',visitType:'NEW',fee:500,discount:0,amountDue:500,amountPaid:200,paymentStatus:'PART_PAID',invoiceNumber:'INV-TEST',gender:'Female',hospital:{name:'Test hospital',address:'Hospital address',phone:'HOSPITAL PHONE',timezone:'Asia/Kolkata',instructions:'Bring this slip'}}
test('public waiting-room board displays tokens without patient identity or clinical information',()=>{
 const html=renderToStaticMarkup(React.createElement(OpdPublicQueue,{visits:[visit]}))
 assert.ok(html.includes('17'));assert.ok(html.includes('Assigned clinician'))
 for(const text of ['PRIVATE PATIENT','PRIVATE UHID','PRIVATE COMPLAINT','PRIVATE DIAGNOSIS'])assert.ok(!html.includes(text))
})
test('A4 and thermal OPD slips include identity and billing without clinical details',()=>{
 for(const format of ['A4','thermal']){const html=renderToStaticMarkup(React.createElement(OpdSlipContent,{visit,format}));for(const text of ['PRIVATE PATIENT','PRIVATE UHID','OPD-TEST','INV-TEST','Part Paid'])assert.ok(html.includes(text));assert.ok(!html.includes('PRIVATE COMPLAINT'));assert.ok(!html.includes('PRIVATE DIAGNOSIS'))}
})
test('prescription print requires finalization and uses clinician authorization details',()=>{
 const prescription={id:'RX-TEST',status:'DRAFT',items:[],clinician:'Test clinician',registration_number:'TEST-REG',author:'Shared workspace',authorized_at:'2026-11-17T10:00:00Z'}
 assert.equal(renderToStaticMarkup(React.createElement(OpdPrescriptionContent,{visit,prescription})), '')
 const html=renderToStaticMarkup(React.createElement(OpdPrescriptionContent,{visit,prescription:{...prescription,status:'FINALIZED',items:[{name:'TEST MEDICINE',strength:'TEST STRENGTH',dosage:'TEST DOSE',route:'TEST ROUTE',frequency:'TEST FREQUENCY',duration:'TEST DURATION',quantity:1,instructions:'TEST ONLY'}]}}))
 for(const text of ['TEST MEDICINE','TEST DOSE','Test clinician','TEST-REG','PRIVATE DIAGNOSIS','size:A4'])assert.ok(html.includes(text))
})
test('wait timing stops at consultation start and duplicate ingredient warnings normalize names',()=>{
 assert.equal(waitingMinutes('2026-11-17T09:00:00Z','2026-11-17T09:12:00Z',Date.parse('2026-11-17T10:00:00Z')),12)
 assert.equal(waitingMinutes(null,null),0)
 assert.deepEqual(duplicateMedicines([{name:'Brand A',generic:' Ingredient '},{name:'Brand B',generic:'ingredient'}]),['ingredient'])
})
