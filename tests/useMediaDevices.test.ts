import { act,renderHook } from '@testing-library/react'
import { afterEach,describe,expect,it,vi } from 'vitest'
import { cameraConstraints,microphoneConstraints,measureAudio,useMediaDevices } from '@/hooks/useMediaDevices'
const fake=(kind:'audio'|'video')=>{
  const track={kind,readyState:'live',label:kind,stop:vi.fn(),addEventListener:vi.fn()}
  const stream={getTracks:()=>[track],getAudioTracks:()=>kind==='audio'?[track]:[],getVideoTracks:()=>kind==='video'?[track]:[]}
  return {track,stream}
}
describe('independent media input',()=>{
  afterEach(()=>vi.unstubAllGlobals())
  it('requests only selected inputs, preserving unprocessed audio option',()=>{
    expect(cameraConstraints().audio).toBe(false)
    expect(microphoneConstraints('USB',false)).toEqual({video:false,audio:{deviceId:{exact:'USB'},echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
    expect(measureAudio(new Float32Array([1,0])).clipping).toBe(true)
    expect(measureAudio(new Float32Array([0,0])).audioLevel).toBe(0)
  })
  it('can acquire microphone without a camera and stop camera without losing microphone',async()=>{
    const mic=fake('audio'),camera=fake('video')
    const gum=vi.fn().mockResolvedValueOnce(mic.stream).mockResolvedValueOnce(camera.stream)
    vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:gum,enumerateDevices:vi.fn().mockResolvedValue([])}})
    const {result,unmount}=renderHook(()=>useMediaDevices())
    await act(async()=>{await result.current.requestMicrophone('usb',false)})
    expect(result.current.status.microphone).toBe('granted')
    expect(result.current.status.camera).toBe('idle')
    expect(gum.mock.calls[0][0].video).toBe(false)
    await act(async()=>{await result.current.requestCamera()})
    act(()=>result.current.stopCamera())
    expect(camera.track.stop).toHaveBeenCalledOnce();expect(mic.track.stop).not.toHaveBeenCalled()
    expect(result.current.status.microphone).toBe('granted')
    unmount();expect(mic.track.stop).toHaveBeenCalledOnce()
  })
  it('stops a late permission result after unmount',async()=>{
    const mic=fake('audio');let resolve:(s:unknown)=>void=()=>{}
    vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn(()=>new Promise(r=>resolve=r)),enumerateDevices:vi.fn().mockResolvedValue([])}})
    const {result,unmount}=renderHook(()=>useMediaDevices())
    let pending:Promise<unknown>
    act(()=>{pending=result.current.requestMicrophone()})
    unmount();resolve(mic.stream);await pending!
    expect(mic.track.stop).toHaveBeenCalledOnce()
  })
})
