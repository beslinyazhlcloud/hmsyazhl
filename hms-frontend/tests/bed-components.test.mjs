import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>server.close())
const {BedCard}=await server.ssrLoadModule('/src/pages/beds/BedWorkspace.tsx')
const {RoomInvoiceContent}=await server.ssrLoadModule('/src/pages/beds/RoomBilling.tsx')
const {bedStatusNames}=await server.ssrLoadModule('/src/services/beds.ts')
const bed={id:'test-bed',bedNumber:'B-TEST',roomNumber:'R-TEST',wardName:'Test ward',dailyRate:1000,active:true,allocatable:false,buildingName:'Test building',floorName:'Test floor'}
test('every bed status includes a readable label alongside its color',()=>{
 for(const [status,name] of Object.entries(bedStatusNames)){const html=renderToStaticMarkup(React.createElement(BedCard,{bed:{...bed,status},onOpen:()=>{}}));assert.ok(html.includes(name));assert.ok(html.includes(`status-${status.toLowerCase()}`))}
})
test('an available bed with a location restriction is not described as allocatable',()=>{
 const html=renderToStaticMarkup(React.createElement(BedCard,{bed:{...bed,status:'AVAILABLE',allocatable:false},onOpen:()=>{}}))
 assert.ok(html.includes('Location restriction applies'));assert.ok(!html.includes('Eligible for allocation'))
})
test('A4 and thermal room statements omit clinical notes and confidential patient contacts',()=>{
 const bill={hospital:{name:'Test hospital',address:'Hospital address',phone:'HOSPITAL-PHONE',timezone:'Asia/Kolkata'},admission:{id:'test-admission',admission_number:'IP-TEST',status:'DISCHARGED',reason:'PRIVATE-CLINICAL',discharge_summary:'PRIVATE-SUMMARY',placement_notes:'PRIVATE-PLACEMENT'},patient:{fullName:'Statement patient',patientNumber:'PAT-TEST',mobile:'PRIVATE-MOBILE',identificationReference:'PRIVATE-GOVERNMENT-ID'},totals:{charges:2000,adjustments:-100,paid:1900,due:1900,balance:0},allocations:[{id:'allocation',wardName:'Test ward',roomNumber:'R-TEST',bedNumber:'B-TEST',started_at:'2026-11-17T05:00:00Z',ended_at:'2026-11-18T05:00:00Z',daily_rate:1000,units:2,amount:2000,billing_mode:'HOURS24'}],payments:[{id:'receipt',receipt_number:1,kind:'PAYMENT',amount:1900,method:'CASH',created_at:'2026-11-18T05:00:00Z'}]}
 for(const format of ['A4','thermal']){const html=renderToStaticMarkup(React.createElement(RoomInvoiceContent,{bill,format}));for(const value of ['Test hospital','IP-TEST','PAT-TEST','Statement patient','ROOM-1'])assert.ok(html.includes(value));for(const value of ['PRIVATE-CLINICAL','PRIVATE-SUMMARY','PRIVATE-PLACEMENT','PRIVATE-MOBILE','PRIVATE-GOVERNMENT-ID'])assert.ok(!html.includes(value))}
})
