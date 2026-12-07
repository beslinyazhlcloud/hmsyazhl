import test from 'node:test'
import assert from 'node:assert/strict'
import { claimAmount, patientPayable, outstanding, settled } from '../src/pages/insurance/store.ts'
const claim={id:'C1',patient:'Preview',patientId:'P1',admission:'A1',provider:'Insurer',status:'Approved',bill:1000,eligible:800,noncovered:200,copay:10,deductible:20,advance:100,approved:600,docs:[],activity:[]}
const state={policies:[],preauths:[],claims:[claim],queries:[],settlements:[{id:'S1',claim:'C1',date:'2026-01-01',amount:200,deduction:50,mode:'Bank',bank:'',reason:'Adjustment',remarks:''}],providers:[]}
test('claim calculation accounts for co-payment, deductible and advance',()=>{assert.equal(claimAmount(claim),700);assert.equal(patientPayable(claim),200)})
test('partial settlement and deductions reduce outstanding coverage',()=>{assert.equal(settled(state,'C1'),200);assert.equal(outstanding(state,claim),350)})
test('zero approved amount remains zero rather than falling back to claim amount',()=>{assert.equal(outstanding({...state,settlements:[]},{...claim,approved:0}),0)})
