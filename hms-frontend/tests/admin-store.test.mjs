import test from 'node:test'
import assert from 'node:assert/strict'
import { read, effective, lastSuper } from '../src/pages/admin/store.ts'
test('default administrator role does not automatically grant clinical permissions',()=>{const s=read(),admin=s.roles.find(r=>r.name==='Hospital Administrator');assert.ok(admin);assert.equal(admin.permissions.some(p=>p.startsWith('Clinical:')),false)})
test('last active super administrator is protected',()=>{const s=read(),u=s.users.find(u=>u.id==='USR-001');assert.ok(u);assert.equal(lastSuper(s,u,[],'Active'),true);assert.equal(lastSuper(s,u,u.roles,'Suspended'),true);assert.equal(lastSuper(s,u,u.roles,'Active'),false)})
test('unknown or inactive roles grant no effective permissions',()=>{const s=read(),u={...s.users[0],roles:['missing']};assert.deepEqual(effective(u,s),[])})
