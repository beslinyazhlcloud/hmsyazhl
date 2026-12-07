import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>server.close())
const {DoctorSelector,TimeSlotPicker}=await server.ssrLoadModule('/src/pages/appointments/BookingWizard.tsx')
const {AppointmentSlipContent}=await server.ssrLoadModule('/src/pages/appointments/AppointmentDetails.tsx')

test('doctor selector shows only clinicians assigned to the selected department',()=>{
  const config={doctors:[{id:'one',departmentId:'medicine',name:'Assigned clinician',qualification:'MD',specialization:'Medicine',departmentName:'Medicine',fee:100},{id:'two',departmentId:'surgery',name:'Unrelated clinician',fee:200}],schedules:[]}
  const html=renderToStaticMarkup(React.createElement(DoctorSelector,{config,departmentId:'medicine',value:'',onChange:()=>{}}))
  assert.ok(html.includes('Assigned clinician'))
  assert.ok(!html.includes('Unrelated clinician'))
})
test('booked and blocked slots cannot be selected',()=>{
  const slots=['AVAILABLE','CONFIRMED','BLOCKED'].map((status,index)=>({startsAt:`2026-11-18T0${index+1}:00:00Z`,status}))
  const html=renderToStaticMarkup(React.createElement(TimeSlotPicker,{slots,value:'',onChange:()=>{},timezone:'Asia/Kolkata'}))
  assert.equal((html.match(/disabled=""/g)||[]).length,2)
  assert.equal((html.match(/<button/g)||[]).length,3)
})
test('appointment slips include operational and billing details without clinical complaints',()=>{
  const appointment={appointmentNumber:'APT-TEST',patientNumber:'PAT-TEST',patientName:'Print test patient',departmentName:'Medicine',doctorName:'Assigned clinician',startsAt:'2026-11-18T09:00:00Z',tokenNumber:7,visitType:'NEW',fee:500,discount:0,amountDue:500,amountPaid:0,paymentStatus:'UNPAID',invoiceNumber:'INV-TEST',reason:'PRIVATE COMPLAINT',symptoms:'PRIVATE SYMPTOMS',notes:'PRIVATE CLINICAL NOTES',payments:[],hospital:{name:'Test hospital',address:'Test address',phone:'12345',timezone:'Asia/Kolkata',instructions:'Arrive early'}}
  for(const format of ['A4','thermal']) {
    const html=renderToStaticMarkup(React.createElement(AppointmentSlipContent,{appointment,format}))
    for(const expected of ['APT-TEST','PAT-TEST','Print test patient','INV-TEST','Unpaid','Test hospital']) assert.ok(html.includes(expected))
    for(const sensitive of ['PRIVATE COMPLAINT','PRIVATE SYMPTOMS','PRIVATE CLINICAL NOTES']) assert.ok(!html.includes(sensitive))
  }
})
