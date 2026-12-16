import {describe,it,expect} from 'vitest'
import {canControl,classifyRemoteCommand,sanitizeSnapshot,generatePairingCode,type PresenterSession,type RemotePresenterRecord} from '@/lib/presentations/remotePresenter'
const now=Date.now()
const session:PresenterSession={id:'session',owner:'owner',pairing_code:'123456',session_key:'key',status:'approved',device_id:'controller',device_label:'iPad',expires_at:new Date(now+60_000).toISOString(),heartbeat_at:new Date(now).toISOString(),presenter_state:null}
const command:RemotePresenterRecord={id:'command',owner:'owner',session:'session',device_id:'controller',nonce:'nonce',type:'advance',executed:false,issued_at:new Date(now).toISOString(),created:new Date(now).toISOString()}
describe('RV Presenter remote protocol',()=>{
  it('requires approval, correct device, expiry and fresh heartbeat',()=>{
    expect(canControl(session,'controller',now)).toBe(true)
    expect(canControl(session,'other',now)).toBe(false)
    expect(canControl({...session,status:'requested'},'controller',now)).toBe(false)
    expect(canControl({...session,status:'revoked'},'controller',now)).toBe(false)
    expect(canControl(session,'controller',now+30_000)).toBe(false)
    expect(canControl(session,'controller',now+60_000)).toBe(false)
  })
  it('rejects wrong owner/session/device and stale/invalid commands',()=>{
    expect(classifyRemoteCommand(command,session,now)).toBe('apply')
    for(const patch of [{owner:'other'},{session:'other'},{device_id:'other'},{executed:true}])expect(classifyRemoteCommand({...command,...patch},session,now)).toBe('ignore')
    expect(classifyRemoteCommand(command,{...session,status:'revoked'},now)).toBe('ignore')
    expect(classifyRemoteCommand(command,session,now+13_000)).toBe('discard')
    expect(classifyRemoteCommand({...command,created:'invalid'},session,now)).toBe('discard')
  })
  it('allows only bounded position metadata in the mobile state',()=>{
    const snapshot={slideIndex:1,slideCount:3,revealStep:0,maxReveal:2,hidden:false}
    expect(sanitizeSnapshot({...snapshot,teacherNotes:'private',content:'private'})).toEqual(snapshot)
    expect(sanitizeSnapshot({...snapshot,slideIndex:3})).toBeNull()
    expect(sanitizeSnapshot({...snapshot,revealStep:3})).toBeNull()
    expect(sanitizeSnapshot({...snapshot,slideCount:0})).toBeNull()
  })
  it('produces six digit pairing codes',()=>{
    for(let i=0;i<50;i++)expect(generatePairingCode()).toMatch(/^[1-9][0-9]{5}$/)
  })
})
