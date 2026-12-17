/** Deterministic playback of public presentation objects, independent of React and MediaRecorder. */
import type { RecordingFrame } from './recordingBridge'

type ObjectFrame = RecordingFrame['objects'][number]
export type EdemaAction = 'edema' | 'normal' | 'press' | 'release'
export interface TissueState { edema: boolean; pressed: boolean; releasedAt: number | null }
export const restingTissue = (): TissueState => ({ edema:true, pressed:false, releasedAt:null })
export function tissueDepth(state:TissueState, now:number):number {
  if (state.pressed) return state.edema ? 32 : 8
  if (!state.edema || state.releasedAt===null) return 0
  // Didactic model only: same 2 units per 100 ms as the authoring simulation.
  return Math.max(0, 32 - Math.max(0, now-state.releasedAt)*0.02)
}
export function changeTissue(state:TissueState, action:EdemaAction, now:number):TissueState {
  if(action==='edema'||action==='normal') return {edema:action==='edema',pressed:false,releasedAt:null}
  if(action==='press') return state.pressed?state:{...state,pressed:true,releasedAt:null}
  return state.pressed?{...state,pressed:false,releasedAt:state.edema?now:null}:state
}
export interface MotionSample { opacity:number; offsetY:number; scale:number; active:boolean }
export function sampleMotion(motion:ObjectFrame['motion'], startedAt:number|undefined, now:number):MotionSample {
  const enter=motion?.enter
  if(startedAt===undefined||!enter||enter==='none')return {opacity:1,offsetY:0,scale:1,active:false}
  const delay=motion?.delayMs??0
  const duration=motion?.durationMs??300
  const elapsed=now-startedAt-delay
  const t=elapsed<0?0:duration===0?1:Math.min(1,elapsed/duration)
  const eased=1-(1-t)**3
  return {opacity:eased,offsetY:enter==='rise'?24*(1-eased):0,scale:enter==='zoom'?0.88+0.12*eased:1,active:t<1}
}
export interface PlaybackPaint {
  motion:(object:ObjectFrame)=>MotionSample
  tissue:(id:string)=>{state:TissueState; depth:number}
}
export const isTissueObject=(object:ObjectFrame)=>object.kind==='simulacao' || object.visual?.type==='edema'

export function createNativePlayback<T extends RecordingFrame>(frames:readonly T[], draw:(frame:T,paint:PlaybackPaint)=>void) {
  if(!frames.length)throw Error('Apresentação sem quadros.')
  let index=0,dirty=true,disposed=false,lastDraw=-Infinity
  const starts=new Map<string,number>(), tissues=new Map<string,TissueState>()
  const current=()=>frames[index]
  const getTissue=(id:string)=>tissues.get(id)??restingTissue()
  const paint=(now:number):PlaybackPaint=>({
    motion:object=>sampleMotion(object.motion,starts.get(object.id),now),
    tissue:id=>({state:getTissue(id),depth:tissueDepth(getTissue(id),now)}),
  })
  const render=(now:number,force=false)=>{
    if(disposed)return false
    const p=paint(now)
    const running=current().objects.some(o=>p.motion(o).active || (isTissueObject(o)&&!p.tissue(o.id).state.pressed&&p.tissue(o.id).depth>0))
    if(!force&&!dirty&&!running&&starts.size===0&& !current().objects.some(o=>isTissueObject(o) && getTissue(o.id).releasedAt!==null))return false
    if(!force&&!dirty&&now-lastDraw<1000/30)return false
    draw(current(),p);dirty=false;lastDraw=now
    // Draw the exact settled frame once, then avoid unnecessary paints.
    for(const o of current().objects){
      if(!p.motion(o).active)starts.delete(o.id)
      const state=getTissue(o.id)
      if(isTissueObject(o)&&!state.pressed&&state.releasedAt!==null&&p.tissue(o.id).depth===0)tissues.set(o.id,{...state,releasedAt:null})
    }
    return true
  }
  return {
    get index(){return index},
    render,
    select(next:number,now:number){
      if(disposed||!Number.isInteger(next)||next<0||next>=frames.length||next===index)return
      const previous=current(),forward=next>index
      const nextFrame=frames[next],sameScene=previous.sceneId===nextFrame.sceneId
      const previousIds=new Set(previous.objects.map(o=>o.id))
      const visible=new Set(nextFrame.objects.map(o=>o.id))
      for(const o of previous.objects)if(isTissueObject(o)&&(!sameScene||!visible.has(o.id)))tissues.set(o.id,changeTissue(getTissue(o.id),'release',now))
      for(const id of starts.keys())if(!forward||!sameScene||!visible.has(id))starts.delete(id)
      index=next
      if(forward)for(const o of current().objects)if((!sameScene||!previousIds.has(o.id))&&o.motion?.enter&&o.motion.enter!=='none')starts.set(o.id,now)
      dirty=true;render(now,true)
    },
    replay(now:number){
      if(disposed)return
      starts.clear()
      for(const o of current().objects)if(o.motion?.enter&&o.motion.enter!=='none')starts.set(o.id,now)
      dirty=true;render(now,true)
    },
    controlTissue(id:string,action:EdemaAction,now:number){
      if(disposed||!current().objects.some(o=>o.id===id&&isTissueObject(o)))return false
      tissues.set(id,changeTissue(getTissue(id),action,now));dirty=true;render(now,true);return true
    },
    controls(){return current().objects.filter(isTissueObject).map(o=>({id:o.id,title:o.title||'Simulação do edema',...getTissue(o.id)}))},
    hasMotion(){return current().objects.some(o=>o.motion?.enter&&o.motion.enter!=='none')},
    dispose(){disposed=true;starts.clear();tissues.clear()},
  }
}
