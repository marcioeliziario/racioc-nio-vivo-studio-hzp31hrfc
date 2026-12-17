import { describe, expect, it, vi } from 'vitest'
import { createAudioMixer, normalizedAudioLevels } from '@/lib/studio/audioMixer'
const node=()=>({connect:vi.fn(),disconnect:vi.fn()})
const setup=()=>{
  const track={stop:vi.fn(),readyState:'live'},micTrack={stop:vi.fn(),readyState:'live'}
  const dest={...node(),stream:{getAudioTracks:()=>[track],getTracks:()=>[track]}}
  const monitor={},gains=Array.from({length:3},()=>({...node(),gain:{value:0}}))
  const voice=node()
  const clip={...node(),buffer:null,onended:null,start:vi.fn(),stop:vi.fn()}
  const ctx={state:'running',destination:monitor,createMediaStreamDestination:()=>dest,createGain:vi.fn().mockImplementationOnce(()=>gains[0]).mockImplementationOnce(()=>gains[1]).mockImplementationOnce(()=>gains[2]),createMediaStreamSource:()=>voice,createBufferSource:()=>clip,decodeAudioData:vi.fn().mockResolvedValue({duration:2}),resume:vi.fn().mockResolvedValue(undefined),close:vi.fn().mockResolvedValue(undefined)}
  const stream={getAudioTracks:()=>[micTrack]} as unknown as MediaStream
  return {ctx,track,micTrack,voice,clip,gains,dest,monitor,stream}
}
describe('studio audio mixer',()=>{
  it('sets safe summing headroom and limits faders',()=>{
    const mixed=normalizedAudioLevels({voice:1,clip:1},true,true);expect(mixed.voice).toBeCloseTo(0.45);expect(mixed.clip).toBeCloseTo(0.45)
    const solo=normalizedAudioLevels({voice:2,clip:-1},true,false);expect(solo.voice).toBeCloseTo(0.9);expect(solo.clip).toBe(0)
    expect(normalizedAudioLevels({voice:1,clip:0.5},false,true)).toEqual({voice:0,clip:0.5})
  })
  it('mixes a stable track for both recorders without monitoring microphone',async()=>{
    const {ctx,track,micTrack,voice,clip,gains,dest,monitor,stream}=setup()
    const mixer=createAudioMixer(ctx as never,{levels:{voice:1,clip:1},hasClips:true})
    await mixer.resume();mixer.attachVoice(stream)
    expect(voice.connect.mock.calls).toEqual([[gains[0]]])
    expect(gains[0].connect.mock.calls).toEqual([[dest]])
    expect(gains[1].connect.mock.calls).toEqual([[dest]])
    expect(gains[2].connect.mock.calls).toEqual([[monitor]])
    expect(mixer.track).toBe(track)
    await mixer.playClip(new Blob(['wav']))
    expect(clip.connect.mock.calls).toEqual([[gains[1]],[gains[2]]])
    expect(clip.start).toHaveBeenCalledOnce()
    mixer.setLevels({voice:0,clip:0.4});expect(gains[0].gain.value).toBe(0)
    expect(gains[1].gain.value).toBe(0.4);expect(mixer.track).toBe(track)
    await mixer.close();await mixer.close()
    expect(clip.stop).toHaveBeenCalledOnce();expect(track.stop).toHaveBeenCalledOnce()
    expect(micTrack.stop).not.toHaveBeenCalled();expect(ctx.close).toHaveBeenCalledOnce()
  })
  it('cancels a pending decode so a hidden sound cannot start after leaving a slide',async()=>{
    const {ctx,clip}=setup()
    let resolve:(buffer:unknown)=>void=()=>{}
    ctx.decodeAudioData.mockImplementation(()=>new Promise(r=>resolve=r))
    const mixer=createAudioMixer(ctx as never,{levels:{voice:0,clip:1},hasClips:true})
    const pending=mixer.playClip(new Blob(['audio']))
    await vi.waitFor(()=>expect(ctx.decodeAudioData).toHaveBeenCalled())
    mixer.stopClip();resolve({duration:2})
    expect(await pending).toBe(false);expect(clip.start).not.toHaveBeenCalled()
    await mixer.close()
  })
  it('rejects unavailable and oversized audio without silently starting a clip',async()=>{
    const {ctx,clip}=setup()
    const mixer=createAudioMixer(ctx as never,{levels:{voice:0,clip:1},hasClips:true})
    ctx.decodeAudioData.mockResolvedValue({duration:301})
    await expect(mixer.playClip(new Blob(['long']))).rejects.toThrow('cinco minutos')
    expect(clip.start).not.toHaveBeenCalled()
    ctx.state='suspended';await expect(mixer.resume()).rejects.toThrow('não iniciou')
    await mixer.close()
  })
})

it('libera o preparo quando o navegador não responde ao pedido de áudio', async () => {
  vi.useFakeTimers()
  try {
    const {ctx} = setup()
    ctx.resume.mockImplementation(() => new Promise(() => {}))
    const mixer = createAudioMixer(ctx as unknown as AudioContext, {levels:{voice:1,clip:1},hasClips:true})
    const pending = expect(mixer.resume()).rejects.toThrow('saída de som')
    await vi.advanceTimersByTimeAsync(8000)
    await pending
    await mixer.close()
    expect(ctx.close).toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})
