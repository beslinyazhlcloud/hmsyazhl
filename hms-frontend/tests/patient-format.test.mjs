import test from 'node:test'
import assert from 'node:assert/strict'
import { patientAgeLabel, patientInitials, maskedIdentification, validatePatientFile } from '../src/services/patientFormat.ts'

test('unknown birth dates stay unknown and estimated ages are labelled',()=>{
  assert.equal(patientAgeLabel({ageYears:7,dateOfBirth:null}),'Approx. 7 years')
  assert.equal(patientAgeLabel({ageYears:1,dateOfBirth:'2025-01-01'}),'1 year')
  assert.equal(patientAgeLabel({ageYears:null,dateOfBirth:null}),'Age not recorded')
  assert.equal(patientInitials('  Asha  Kumar '),'AK')
})
test('identity references are masked and government identity is optional',()=>{
  assert.equal(maskedIdentification(null),'Not recorded')
  assert.equal(maskedIdentification('PRIVATE-123456789'),'****6789')
})
test('document size, photo limits and safe types are validated before upload',()=>{
  assert.equal(validatePatientFile({name:'record.pdf',size:1000,type:'application/pdf'}),null)
  assert.equal(validatePatientFile({name:'photo.png',size:1000,type:'image/png'},true),null)
  assert.ok(validatePatientFile({name:'photo.png',size:2*1024*1024+1,type:'image/png'},true))
  assert.ok(validatePatientFile({name:'record.pdf',size:5*1024*1024+1,type:'application/pdf'}))
  assert.ok(validatePatientFile({name:'active.svg',size:1000,type:'image/svg+xml'}))
  assert.ok(validatePatientFile({name:'wrong.pdf',size:1000,type:'image/png'}))
  assert.ok(validatePatientFile({name:'empty.pdf',size:0,type:'application/pdf'}))
})
