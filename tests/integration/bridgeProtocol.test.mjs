import assert from 'node:assert/strict'
import test from 'node:test'
import { makeLookup, verifyLookup, signDecision, verifyDecision } from '../../backend/licensing/bridgeProtocol.mjs'
const secret='integration-test-key-with-at-least-32-random-like-characters'
const now=new Date('2026-12-01T12:00:00.000Z')
const request=()=>makeLookup({subjectId:'producerA',organizationId:'orgA',key:secret,now})
const signed=()=>{const q=request();return {q,response:signDecision({
  request:q.body,key:secret,now,
  rights:{studio:true,clubProducer:true,standaloneStudio:false},
})}}
test('authenticated lookup + signed reply bind to identity and nonce',()=>{
  const {q,response}=signed()
  assert.equal(verifyLookup({body:q.body,signature:q.signature,key:secret,now}),true)
  assert.equal(verifyDecision({response,lookup:q,key:secret,now}),true)
})
test('tampered subject, organization, action and nonce are rejected',()=>{
  const q=request()
  for (const change of [
    {subjectId:'other'}, {organizationId:'other'}, {action:'license.write'},
    {nonce:'0'.repeat(32)}, {audience:'other'}
  ]) {
    assert.equal(verifyLookup({body:{...q.body,...change},signature:q.signature,key:secret,now}),false)
  }
})
test('expired or future requests cannot be replayed',()=>{
  const q=request()
  for (const offset of [-61_000,61_000]) {
    assert.equal(verifyLookup({body:q.body,signature:q.signature,key:secret,
      now:new Date(now.getTime()+offset)}),false)
  }
})
test('invalid secret and signature fail',()=>{
  const q=request()
  assert.equal(verifyLookup({body:q.body,signature:'0'.repeat(64),key:secret,now}),false)
  assert.throws(()=>makeLookup({subjectId:'p',organizationId:null,key:'weak',now}),/Chave/)
})
test('forged decision and mismatched nonce fail',()=>{
  const {q,response}=signed()
  assert.equal(verifyDecision({response:{...response,body:{...response.body,studio:false}},lookup:q,key:secret,now}),false)
  const newRequest=request()
  assert.equal(verifyDecision({response,lookup:newRequest,key:secret,now}),false)
})
test('signed contradictory rights are rejected',()=>{
  const q=request()
  const contradiction=signDecision({request:q.body,key:secret,now,
    rights:{studio:false,clubProducer:true,standaloneStudio:false}})
  assert.equal(verifyDecision({response:contradiction,lookup:q,key:secret,now}),false)
})
