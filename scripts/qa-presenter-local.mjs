/** Run against a fresh disposable PocketBase on loopback only. No production endpoint. */
import PocketBase from 'pocketbase'
import assert from 'node:assert/strict'
const url=process.env.RV_QA_PB_URL??'http://127.0.0.1:8099'
const parsed=new URL(url)
assert.equal(parsed.hostname,'127.0.0.1','Use only a disposable local database')
const sessions='rv_presenter_sessions',commands='rv_presenter_commands'
const a=new PocketBase(url),mobile=new PocketBase(url),b=new PocketBase(url),anonymous=new PocketBase(url)
const id=()=>crypto.randomUUID()
const password=id()
const emailA=`presenter-${id()}@example.test`,emailB=`other-${id()}@example.test`
for(const [pb,email] of [[a,emailA],[b,emailB]]){
  await pb.collection('users').create({email,password,passwordConfirm:password})
  await pb.collection('users').authWithPassword(email,password)
}
await mobile.collection('users').authWithPassword(emailA,password)
const owner=a.authStore.record.id,other=b.authStore.record.id
const code=String(Math.floor(100000+Math.random()*900000)),key=id(),device=id()
const date=(offset=0)=>new Date(Date.now()+offset).toISOString()
let session=await a.collection(sessions).create({owner,pairing_code:code,session_key:key,status:'waiting',expires_at:date(300000),heartbeat_at:date()})
const denied=async(label,action)=>{
  try{await action();assert.fail(`Should deny: ${label}`)}catch(error){if(error.code==='ERR_ASSERTION')throw error;assert.ok([400,401,403,404].includes(error.status),`${label}: ${error.status} ${error.message}`);console.log('PASS denied:',label)}
}
assert.equal((await b.collection(sessions).getList(1,20)).totalItems,0)
await denied('anonymous session read',()=>anonymous.collection(sessions).getOne(session.id))
await denied('other account session read',()=>b.collection(sessions).getOne(session.id))
await denied('other account session update',()=>b.collection(sessions).update(session.id,{status:'requested',device_id:id()}))
await denied('owner reassignment',()=>a.collection(sessions).update(session.id,{owner:other}))
const cmd=(type='advance',overrides={})=>({owner,session:session.id,device_id:device,nonce:id(),type,issued_at:date(),executed:false,...overrides})
await denied('command before request',()=>mobile.collection(commands).create(cmd()))
const found=await mobile.collection(sessions).getList(1,1,{filter:mobile.filter("owner = {:owner} && status = 'waiting' && pairing_code = {:value} && expires_at > @now",{owner,value:code})})
assert.equal(found.items[0]?.id,session.id)
session=await mobile.collection(sessions).update(session.id,{status:'requested',device_id:device,device_label:'QA mobile'})
await denied('command before approval',()=>mobile.collection(commands).create(cmd()))
session=await a.collection(sessions).update(session.id,{status:'approved',expires_at:date(7200000),heartbeat_at:date(),presenter_state:{slideIndex:0,slideCount:5,revealStep:0,maxReveal:2,hidden:false}})
await denied('wrong device',()=>mobile.collection(commands).create(cmd('advance',{device_id:id()})))
await denied('other account forged owner',()=>b.collection(commands).create(cmd('advance',{owner:other})))
await denied('anonymous command',()=>anonymous.collection(commands).create(cmd()))
const first=await mobile.collection(commands).create(cmd())
assert.equal((await b.collection(commands).getList(1,20)).totalItems,0)
await denied('other account read command',()=>b.collection(commands).getOne(first.id))
await denied('duplicate nonce',()=>mobile.collection(commands).create(cmd('advance',{nonce:first.nonce})))
await denied('alter command type',()=>mobile.collection(commands).update(first.id,{executed:true,type:'hide'}))
const pending=await a.collection(commands).getFullList({filter:a.filter('owner = {:owner} && session = {:session} && executed = false',{owner,session:session.id}),sort:'created,id'})
assert.equal(pending.length,1)
await a.collection(commands).update(first.id,{executed:true})
assert.equal((await mobile.collection(commands).getOne(first.id)).executed,true)
await denied('late pairing takeover',()=>mobile.collection(sessions).update(session.id,{status:'requested',device_id:id(),device_label:'another'}))
await denied('device reassignment',()=>a.collection(sessions).update(session.id,{device_id:id()}))
await denied('extend approved session',()=>a.collection(sessions).update(session.id,{expires_at:date(99999999)}))
await a.collection(sessions).update(session.id,{status:'revoked'})
await denied('revoked session command',()=>mobile.collection(commands).create(cmd()))
const expired=await a.collection(sessions).create({owner,pairing_code:'678901',session_key:id(),status:'waiting',expires_at:date(300000),heartbeat_at:date()})
await mobile.collection(sessions).update(expired.id,{status:'requested',device_id:device,device_label:'QA expiry'})
await a.collection(sessions).update(expired.id,{status:'approved',expires_at:date(-1000),heartbeat_at:date()})
await denied('expired session command',()=>mobile.collection(commands).create(cmd('advance',{session:expired.id})))
console.log('PASS: authenticated same-account pairing, command channel, acknowledgement, tenant isolation, expiration and revoke.')
