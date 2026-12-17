import { describe, expect, it, vi } from 'vitest'
import { changeTissue, createNativePlayback, restingTissue, sampleMotion, tissueDepth } from '@/lib/presentations/nativePlayback'
import type { RecordingFrame } from '@/lib/presentations/recordingBridge'
const obj=(id:string,kind:'texto'|'simulacao'='texto')=>({id,kind,title:id,content:'',motion:{enter:'fade' as const,durationMs:400}})
const frames:RecordingFrame[]=[
 {sceneId:'s1',title:'A',revealStep:0,objects:[obj('a')]},
 {sceneId:'s1',title:'A',revealStep:1,objects:[obj('a'),obj('b','simulacao')]},
 {sceneId:'s2',title:'B',revealStep:0,objects:[obj('c')]},
]
describe('deterministic native playback',()=>{
 it('supports fade, rise, zoom, delay and instantaneous entrances',()=>{
   expect(sampleMotion({enter:'fade',delayMs:100,durationMs:200},0,90)).toEqual({opacity:0,offsetY:0,scale:1,active:true})
   const rise=sampleMotion({enter:'rise',durationMs:200},0,100)
   expect(rise.opacity).toBeGreaterThan(0);expect(rise.offsetY).toBeGreaterThan(0)
   expect(sampleMotion({enter:'zoom',durationMs:200},0,0).scale).toBe(.88)
   expect(sampleMotion({enter:'zoom',durationMs:200},0,200)).toEqual({opacity:1,offsetY:0,scale:1,active:false})
   expect(sampleMotion({enter:'fade',durationMs:0,delayMs:100},0,100).active).toBe(false)
 })
 it('uses a qualitative recovery curve with immediate normal tissue recovery',()=>{
   const state=changeTissue(restingTissue(),'press',0)
   expect(tissueDepth(state,200)).toBe(32)
   const released=changeTissue(state,'release',200)
   expect(tissueDepth(released,700)).toBe(22)
   expect(tissueDepth(released,1800)).toBe(0)
   const normal=changeTissue(changeTissue(state,'normal',300),'press',400)
   expect(tissueDepth(normal,400)).toBe(8)
   expect(tissueDepth(changeTissue(normal,'release',500),500)).toBe(0)
 })
 it('animates only newly revealed objects, settles exactly, and stays idle afterwards',()=>{
   const draw=vi.fn()
   const p=createNativePlayback(frames,draw)
   p.render(0,true);p.select(1,100)
   let paint=draw.mock.calls.at(-1)![1]
   expect(paint.motion(frames[1].objects[0]).opacity).toBe(1)
   expect(paint.motion(frames[1].objects[1]).opacity).toBe(0)
   p.render(300);paint=draw.mock.calls.at(-1)![1]
   expect(paint.motion(frames[1].objects[1]).opacity).toBeGreaterThan(0)
   p.render(600);paint=draw.mock.calls.at(-1)![1]
   expect(paint.motion(frames[1].objects[1]).opacity).toBe(1)
   expect(p.render(700)).toBe(false)
   p.select(0,800);expect(draw.mock.calls.at(-1)![1].motion(frames[0].objects[0]).opacity).toBe(1)
   p.replay(900);expect(draw.mock.calls.at(-1)![1].motion(frames[0].objects[0]).opacity).toBe(0)
 })
 it('releases a compressed simulation when leaving the scene and ignores hidden commands',()=>{
   const p=createNativePlayback(frames,vi.fn())
   expect(p.controlTissue('b','press',0)).toBe(false)
   p.select(1,100);p.controlTissue('b','press',150)
   expect(p.controls()[0].pressed).toBe(true)
   p.select(2,300);expect(p.controls()).toEqual([])
   expect(p.controlTissue('b','press',400)).toBe(false)
   p.select(1,500);expect(p.controls()[0].pressed).toBe(false)
   expect(p.controls()[0].releasedAt).toBe(300)
   p.dispose();expect(p.render(900,true)).toBe(false);expect(p.controlTissue('b','press',900)).toBe(false)
 })
})
