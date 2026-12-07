import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>server.close())
const {PatientCardContent}=await server.ssrLoadModule('/src/pages/patients/PatientCardPrint.tsx')
const {PatientRegistrationForm}=await server.ssrLoadModule('/src/pages/patients/PatientRegistrationForm.tsx')
const hospital={name:'Patient test hospital',address:'Hospital address',phone:'HOSPITAL-PHONE',timezone:'Asia/Kolkata',allowWalkIn:true,instructions:'Hospital instructions'}
const permissions={edit:true,clinical:false,admin:true,documents:true,export:true,admit:true,discharge:true,bedReady:true}
const config={hospital,permissions,duplicatePolicy:{nameMobile:true,nameDob:true,mobileWarning:true},documentCategories:['PHOTO','CONSENT']}

test('patient registration cards include operational identity but exclude sensitive details',()=>{
  const patient={id:'test-patient',patientNumber:'PAT-TEST-001',fullName:'Card test patient',ageYears:7,dateOfBirth:null,gender:'Female',createdAt:'2026-11-17T07:00:00Z',mobile:'PRIVATE-MOBILE',address:'PRIVATE-ADDRESS',identificationReference:'PRIVATE-ID',allergies:'PRIVATE-ALLERGY',medicalHistory:'PRIVATE-HISTORY',insurancePolicyNumber:'PRIVATE-POLICY'}
  for(const format of ['A4','thermal']){
    const html=renderToStaticMarkup(React.createElement(PatientCardContent,{data:{patient,hospital},format}))
    for(const value of ['PAT-TEST-001','Card test patient','Patient test hospital','HOSPITAL-PHONE','Approx. 7 years'])assert.ok(html.includes(value))
    for(const value of ['PRIVATE-MOBILE','PRIVATE-ADDRESS','PRIVATE-ID','PRIVATE-ALLERGY','PRIVATE-HISTORY','PRIVATE-POLICY'])assert.ok(!html.includes(value))
  }
})
test('ordinary registration requires a name without requiring a phone or government identity',()=>{
  const html=renderToStaticMarkup(React.createElement(PatientRegistrationForm,{config,onCancel:()=>{},onComplete:()=>{},onExisting:()=>{}}))
  const input=name=>html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0]||''
  assert.ok(input('firstName').includes('required'))
  assert.ok(input('mobile')&&!input('mobile').includes('required'))
  assert.ok(input('identificationReference')&&!input('identificationReference').includes('required'))
  assert.ok(!html.includes('name="medicalHistory"'))
  assert.ok(!html.includes('name="allergies"'))
})

