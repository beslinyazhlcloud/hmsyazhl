import test from 'node:test'
import assert from 'node:assert/strict'
import { parseMoney, validEntry, line, balance, fy, read } from '../src/pages/finance/store.ts'
test('money parsing uses integer paise and rejects excessive precision',()=>{assert.equal(parseMoney('0.10'),10);assert.equal(parseMoney('102.05'),10205);assert.equal(parseMoney('1.001'),null);assert.equal(parseMoney('-1'),null)})
test('journal requires balanced nonnegative single-sided lines and active accounts',()=>{const accounts=read().accounts;const lines=[line('1100',10005),line('4100',0,10005)];assert.equal(balance(lines),0);assert.equal(validEntry(lines,accounts),true);assert.equal(validEntry([line('1100',100),line('4100',0,99)],accounts),false);assert.equal(validEntry([line('1100',100,100),line('4100')],accounts),false);assert.equal(validEntry([line('bad',100),line('4100',0,100)],accounts),false)})
test('Indian financial year changes in April',()=>{assert.equal(fy('2026-03-31'),2025);assert.equal(fy('2026-04-01'),2026)})
