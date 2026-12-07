import test from 'node:test'
import assert from 'node:assert/strict'
import { age, csvCell, dateInZone, label, timeInZone } from '../src/services/appointmentFormat.ts'

test('CSV export quotes embedded data and prevents spreadsheet formula execution',()=>{
  assert.equal(csvCell('a,"b"'), '"a,""b"""')
  for(const value of ['=SUM(A1:A2)','+123','@SUM(A1)',' -2']) assert.ok(csvCell(value).startsWith('"\''))
  assert.equal(csvCell(null),'""')
})
test('patient age is measured on the hospital appointment date',()=>{
  assert.equal(age('2000-12-01','2026-11-17'),'25')
  assert.equal(age('2000-11-17','2026-11-17'),'26')
  assert.equal(age(null,'2026-11-17'),String.fromCharCode(0x2014))
})
test('hospital dates use configured timezone across UTC midnight',()=>{
  const instant=new Date('2026-11-16T20:00:00Z')
  assert.equal(dateInZone(instant,'Asia/Kolkata'),'2026-11-17')
  assert.equal(dateInZone(instant,'America/New_York'),'2026-11-16')
  assert.match(timeInZone(instant.toISOString(),'Asia/Kolkata'),/01:30/)
  assert.equal(label('IN_CONSULTATION'),'In Consultation')
})
