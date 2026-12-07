import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const server = await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>server.close())
const session = await server.ssrLoadModule('/src/services/session.ts')
const patient = await server.ssrLoadModule('/src/services/patientSession.ts')
const appointment = await server.ssrLoadModule('/src/services/appointmentSession.ts')
const department = await server.ssrLoadModule('/src/services/departmentsSession.ts')
const doctors = await server.ssrLoadModule('/src/services/doctorsSession.ts')
const assignments = await server.ssrLoadModule('/src/services/staffAssignmentsSession.ts')
const {default:AuthGate} = await server.ssrLoadModule('/src/AuthGate.tsx')
test('authentication gate starts with session loading state',()=>{
 const html=renderToStaticMarkup(React.createElement(AuthGate,null,React.createElement('p',null,'private')))
 assert.match(html,/Checking your session/); assert.doesNotMatch(html,/private/)
})
test('login, patient creation and logout obtain and send CSRF tokens without browser storage',async()=>{
 const calls=[]; const original=globalThis.fetch
 globalThis.fetch=async (url,options)=>{calls.push({url,options});return new Response(url.endsWith('/csrf')?JSON.stringify({token:'test-token',headerName:'X-CSRF-TOKEN'}):url.endsWith('/patients')?JSON.stringify({id:'test'}):null,{status:url.endsWith('/patients')?201:url.endsWith('/csrf')?200:204,headers:{'Content-Type':'application/json'}})}
 try {
  await session.login('test','password'); await patient.createPatient({fullName:'Example',dateOfBirth:null,mobile:null}); await session.logout()
  assert.deepEqual(calls.map(c=>c.url),['/api/v1/auth/csrf','/api/v1/auth/login','/api/v1/auth/csrf','/api/v1/patients','/api/v1/auth/csrf','/api/v1/auth/logout'])
  for(const call of calls){assert.equal(call.options.credentials,'same-origin'); if(call.options.method==='POST')assert.equal(call.options.headers['X-CSRF-TOKEN'],'test-token')}
 } finally {globalThis.fetch=original}
})
test('search sends bounded pagination and query to the backend',async()=>{
 const original=globalThis.fetch; let url
 globalThis.fetch=async (u)=>{url=u;return new Response('[]',{status:200})}
 try {assert.deepEqual(await patient.searchPatients('A & B',25),[]);assert.match(url,/query=A\+%26\+B/);assert.match(url,/offset=25/);assert.match(url,/limit=25/)} finally {globalThis.fetch=original}
})
test('patient details use the session and report a missing record',async()=>{
 const original=globalThis.fetch; const calls=[]
 globalThis.fetch=async (url,options)=>{calls.push({url,options}); return new Response(null,{status:404})}
 try {await assert.rejects(patient.getPatient('example-id'),/Patient not found/); assert.equal(calls[0].url,'/api/v1/patients/example-id'); assert.equal(calls[0].options.credentials,'same-origin'); assert.equal(calls[0].options.cache,'no-store')} finally {globalThis.fetch=original}
})
test('full registration sends a CSRF protected session request',async()=>{
 const original=globalThis.fetch; const calls=[]
 globalThis.fetch=async (url,options)=>{calls.push({url,options});return url.endsWith('/csrf')?new Response(JSON.stringify({token:'test-token',headerName:'X-CSRF-TOKEN'}),{status:200}):new Response(JSON.stringify('synthetic-id'),{status:201})}
 try {assert.equal(await patient.createFullPatient({firstName:'Synthetic'}),'synthetic-id');assert.equal(calls[1].url,'/api/v1/patients/full');assert.equal(calls[1].options.credentials,'same-origin');assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'test-token');assert.deepEqual(JSON.parse(calls[1].options.body),{firstName:'Synthetic'})} finally {globalThis.fetch=original}
})
test('appointment booking uses the selected patient ID and session CSRF token',async()=>{
 const original=globalThis.fetch;const calls=[]
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return url.endsWith('/csrf')?new Response(JSON.stringify({token:'csrf-test',headerName:'X-CSRF-TOKEN'}),{status:200}):new Response(JSON.stringify({id:'appointment-test',patientId:'patient-test'}),{status:201})}
 const input={patientId:'patient-test',departmentId:'department-test',doctorId:'staff-test',startsAt:'2035-01-01T10:00:00Z',visitType:'NEW',visitMode:'SCHEDULED',referralSource:null,priority:'ROUTINE',reason:'Synthetic',notes:null}
 try{const saved=await appointment.createAppointment(input);assert.equal(saved.patientId,input.patientId);assert.equal(calls[1].url,'/api/v1/appointments');assert.equal(calls[1].options.credentials,'same-origin');assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'csrf-test');assert.deepEqual(JSON.parse(calls[1].options.body),input)}finally{globalThis.fetch=original}
})
test('appointment lookup uses the session and reports a missing reference',async()=>{
 const original=globalThis.fetch;const calls=[]
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return new Response(null,{status:404})}
 try{await assert.rejects(appointment.getAppointment('missing-reference'),/Appointment not found/);assert.equal(calls[0].url,'/api/v1/appointments/missing-reference');assert.equal(calls[0].options.credentials,'same-origin');assert.equal(calls[0].options.cache,'no-store')}finally{globalThis.fetch=original}
})
test('department updates send the version and CSRF token with the session',async()=>{
 const original=globalThis.fetch;const calls=[]
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return url.endsWith('/csrf')?new Response(JSON.stringify({token:'test-token',headerName:'X-CSRF-TOKEN'}),{status:200}):new Response(JSON.stringify({id:'department-test',name:'Synthetic',active:true,version:4}),{status:200})}
 const input={name:'Synthetic',code:null,description:null,active:true,version:3}
 try{const saved=await department.saveDepartment(input,'department-test');assert.equal(saved.version,4);assert.equal(calls[1].url,'/api/v1/departments/department-test');assert.equal(calls[1].options.credentials,'same-origin');assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'test-token');assert.deepEqual(JSON.parse(calls[1].options.body),input)}finally{globalThis.fetch=original}
})
test('doctor creation uses the session and CSRF token without account credentials',async()=>{
 const original=globalThis.fetch;const calls=[]
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return url.endsWith('/csrf')?new Response(JSON.stringify({token:'test-token',headerName:'X-CSRF-TOKEN'}),{status:200}):new Response(JSON.stringify({id:'staff-id'}),{status:201})}
 const input={userId:'account-id',departmentId:'department-id',displayName:'Synthetic staff',profession:'Doctor'}
 try{await doctors.saveDoctor(input);assert.equal(calls[1].url,'/api/v1/doctors');assert.equal(calls[1].options.credentials,'same-origin');assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'test-token');assert.deepEqual(JSON.parse(calls[1].options.body),input)}finally{globalThis.fetch=original}
})
test('secondary assignment creation sends CSRF and the selected IDs',async()=>{
 const original=globalThis.fetch;const calls=[]
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return url.endsWith('/csrf')?new Response(JSON.stringify({token:'test-token',headerName:'X-CSRF-TOKEN'}),{status:200}):new Response(JSON.stringify({id:'assignment-id'}),{status:201})}
 try{await assignments.createAssignment('staff-id','department-id');assert.equal(calls[1].url,'/api/v1/staff-assignments');assert.equal(calls[1].options.credentials,'same-origin');assert.equal(calls[1].options.headers['X-CSRF-TOKEN'],'test-token');assert.deepEqual(JSON.parse(calls[1].options.body),{staffId:'staff-id',departmentId:'department-id'})}finally{globalThis.fetch=original}
})
