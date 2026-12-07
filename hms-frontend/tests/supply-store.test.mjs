import test from 'node:test'
import assert from 'node:assert/strict'
import { read, move, addReceipt, status, total } from '../src/pages/supply/store.ts'
test('stock movements preserve other batches and record the reference',()=>{const s=read(),b=s.batches[0],next=move(s,b,-3,'Stock issue','ISS-1','ward');assert.equal(next.batches[0].quantity,b.quantity-3);assert.equal(s.batches[0].quantity,b.quantity);assert.equal(next.movements.at(-1).reference,'ISS-1')})
test('receipt posts accepted quantity to a separate batch',()=>{const s=read(),b={...s.batches[0],id:'test-batch',quantity:4,reference:'GRN-1'};const next=addReceipt(s,b,'GRN-1');assert.equal(next.batches.at(-1).quantity,4);assert.equal(next.movements.at(-1).quantity,4)})
test('quarantined batches remain unavailable and tax is applied once',()=>{const s=read();assert.equal(status({...s.batches[0],quarantined:true},s.items[0]),'Quarantined');assert.equal(total([{item:'x',quantity:2,price:100,discount:20,gst:10}],5,0),203)})
