import assert from 'node:assert/strict'
import test from 'node:test'
import { signDecision } from '../../backend/licensing/bridgeProtocol.mjs'
import { fetchClubRights } from '../../backend/licensing/bridgeClient.mjs'
const key='a-backend-only-test-secret-longer-than-32-bytes'
const identity={subjectId:'producerA',organizationId:'orgA'}
const now=new Date('2026-12-01T12:00:00.000Z')
const endpoint='https://club.example.test/internal/v1/rv/rights'
const denied={studio:false,clubProducer:false,standaloneStudio:false}
const response=(lookup,rights={studio:true,clubProducer:true,standaloneStudio:false})=>({
  status:200,headers:{get:()=> 'application/json; charset=utf-8'},
  json:async()=>signDecision({request:lookup.body,rights,key,now}),
})
test('signed authoritative response enables Studio from Club',async()=>{
  const result=await fetchClubRights({identity,key,clubEndpoint:endpoint,now,
    fetchImpl:async(_url,opts)=>{
      assert.equal(opts.redirect,'error')
      assert.equal(opts.method,'POST')
      const lookup=JSON.parse(opts.body)
      return response(lookup)
    }})
  assert.deepEqual(result,{studio:true,clubProducer:true,standaloneStudio:false})
})
test('Studio standalone grants only Studio',async()=>{
  const result=await fetchClubRights({identity,key,clubEndpoint:endpoint,now,
    fetchImpl:async(_url,opts)=>response(JSON.parse(opts.body),
      {studio:true,clubProducer:false,standaloneStudio:true})})
  assert.deepEqual(result,{studio:true,clubProducer:false,standaloneStudio:true})
})
test('provider unavailable or invalid signature denies',async()=>{
  assert.deepEqual(await fetchClubRights({identity,key,clubEndpoint:endpoint,now,
    fetchImpl:async()=>{throw Error('offline')}}),denied)
  assert.deepEqual(await fetchClubRights({identity,key,clubEndpoint:endpoint,now,
    fetchImpl:async(_url,opts)=>({...response(JSON.parse(opts.body)),json:async()=>({body:{},signature:'0'.repeat(64)})})}),denied)
})
test('insecure, noncanonical or supplied endpoint is never used',async()=>{
  let called=false
  const result=await fetchClubRights({identity,key,clubEndpoint:'http://localhost:8090/internal/v1/rv/rights',now,
    fetchImpl:async()=>{called=true}})
  assert.deepEqual(result,denied)
  assert.equal(called,false)
})
test('replayed response for a different nonce is rejected',async()=>{
  let firstResponse
  const first=await fetchClubRights({identity,key,clubEndpoint:endpoint,now,
    fetchImpl:async(_url,opts)=>{
      const lookup=JSON.parse(opts.body)
      firstResponse=response(lookup)
      return firstResponse
    }})
  assert.equal(first.studio,true)
  const result=await fetchClubRights({identity,key,clubEndpoint:endpoint,now,
    fetchImpl:async()=>firstResponse})
  assert.deepEqual(result,denied)
})
