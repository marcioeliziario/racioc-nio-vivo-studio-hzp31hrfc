/** Independent camera, microphone and screen acquisition. */
import { useCallback, useEffect, useRef, useState } from 'react'
export type PermissionState = 'idle'|'requesting'|'granted'|'denied'|'unsupported'
export interface MediaStatus {
  camera:PermissionState;microphone:PermissionState;screen:PermissionState
  cameraLabel:string;microphoneLabel:string;screenLabel:string;error:string|null;audioLevel:number;clipping:boolean
}
const initialStatus:MediaStatus={camera:'idle',microphone:'idle',screen:'idle',cameraLabel:'',microphoneLabel:'',screenLabel:'',error:null,audioLevel:0,clipping:false}
export const isMediaSupported=()=>typeof navigator!=='undefined'&&typeof navigator.mediaDevices?.getUserMedia==='function'
export const isScreenShareSupported=()=>typeof navigator!=='undefined'&&typeof navigator.mediaDevices?.getDisplayMedia==='function'
export const describeMediaError=(error:unknown):string=>{
  const err=error as DOMException
  switch(err?.name){
    case 'NotAllowedError':case 'SecurityError':return 'Permissão negada pelo navegador. Libere o dispositivo nas configurações do site.'
    case 'NotFoundError':case 'OverconstrainedError':return 'Dispositivo indisponível. Verifique a conexão e selecione outro dispositivo.'
    case 'NotReadableError':return 'O dispositivo pode estar em uso por outro aplicativo.'
    case 'AbortError':return 'A captura foi interrompida pelo sistema. Tente novamente.'
    default:return err?.message||'Não foi possível acessar a mídia.'
  }
}
export const microphoneConstraints=(deviceId:string,processing:boolean):MediaStreamConstraints=>({
  video:false,audio:{deviceId:deviceId?{exact:deviceId}:undefined,echoCancellation:processing,noiseSuppression:processing,autoGainControl:processing}
})
export const cameraConstraints=(deviceId=''):MediaStreamConstraints=>({
  audio:false,video:{deviceId:deviceId?{exact:deviceId}:undefined,width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30},facingMode:'user'}
})
export function measureAudio(samples:Float32Array){
  let sum=0,peak=0
  for(const value of samples){sum+=value*value;peak=Math.max(peak,Math.abs(value))}
  const rms=Math.sqrt(sum/Math.max(1,samples.length))
  return {audioLevel:Math.round(Math.max(0,Math.min(1,(20*Math.log10(Math.max(rms,1e-6))+60)/60))*100),clipping:peak>=0.98}
}
const stop=(stream:MediaStream|null)=>stream?.getTracks().forEach(t=>t.stop())
const live=(stream:MediaStream|null)=>stream?.getTracks().some(t=>t.readyState==='live')??false

export const useMediaDevices=()=>{
  const [status,setStatus]=useState<MediaStatus>(initialStatus)
  const [cameras,setCameras]=useState<MediaDeviceInfo[]>([]),[microphones,setMicrophones]=useState<MediaDeviceInfo[]>([])
  const cameraStreamRef=useRef<MediaStream|null>(null),microphoneStreamRef=useRef<MediaStream|null>(null),screenStreamRef=useRef<MediaStream|null>(null)
  const cameraVideoRef=useRef<HTMLVideoElement|null>(null),screenVideoRef=useRef<HTMLVideoElement|null>(null)
  const lifecycle=useRef({camera:0,microphone:0,screen:0}),mounted=useRef(true)
  const meter=useRef<{ctx:AudioContext;raf:number}|null>(null)
  const refreshDevices=useCallback(async()=>{
    try{const devices=await navigator.mediaDevices?.enumerateDevices();if(!mounted.current||!devices)return;setCameras(devices.filter(d=>d.kind==='videoinput'));setMicrophones(devices.filter(d=>d.kind==='audioinput'))}catch{/* dispositivo indisponível ou já encerrado */}
  },[])
  const stopMeter=useCallback(()=>{
    if(meter.current){cancelAnimationFrame(meter.current.raf);void meter.current.ctx.close().catch(()=>{});meter.current=null}
    if(mounted.current)setStatus(p=>({...p,audioLevel:0,clipping:false}))
  },[])
  const startMeter=useCallback((stream:MediaStream)=>{
    stopMeter()
    try{
      const ctx=new AudioContext(),analyser=ctx.createAnalyser();analyser.fftSize=1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      const data=new Float32Array(analyser.fftSize)
      const slot={ctx,raf:0};meter.current=slot
      void ctx.resume().catch(()=>{})
      const tick=()=>{if(meter.current!==slot)return;analyser.getFloatTimeDomainData(data);const value=measureAudio(data);if(mounted.current)setStatus(p=>Math.abs(p.audioLevel-value.audioLevel)>2||p.clipping!==value.clipping?{...p,...value}:p);slot.raf=requestAnimationFrame(tick)}
      slot.raf=requestAnimationFrame(tick)
    }catch{/* dispositivo indisponível ou já encerrado */}
  },[stopMeter])
  const acquire=useCallback(async(kind:'camera'|'microphone'|'screen',constraints:MediaStreamConstraints)=>{
    const ref=kind==='camera'?cameraStreamRef:kind==='microphone'?microphoneStreamRef:screenStreamRef
    const label=kind==='camera'?'cameraLabel':kind==='microphone'?'microphoneLabel':'screenLabel'
    const token=++lifecycle.current[kind]
    const valid=()=>mounted.current&&lifecycle.current[kind]===token
    const supported=kind==='screen'?isScreenShareSupported():isMediaSupported()
    if(!supported){setStatus(p=>({...p,[kind]:'unsupported',error:'Captura indisponível neste navegador.'}));return null}
    setStatus(p=>({...p,[kind]:'requesting',error:null}))
    try{
      const stream=kind==='screen'?await navigator.mediaDevices.getDisplayMedia(constraints):await navigator.mediaDevices.getUserMedia(constraints)
      if(!valid()){stop(stream);return null}
      const track=kind==='microphone'?stream.getAudioTracks()[0]:stream.getVideoTracks()[0]
      if(!track||track.readyState!=='live'){stop(stream);throw Error('O dispositivo não forneceu uma faixa ativa.')}
      stop(ref.current);ref.current=stream
      track.addEventListener('ended',()=>{
        if(ref.current!==stream)return
        ref.current=null
        if(kind==='microphone')stopMeter()
        else {const video=kind==='camera'?cameraVideoRef.current:screenVideoRef.current;if(video)video.srcObject=null}
        stop(stream)
        if(mounted.current)setStatus(p=>({...p,[kind]:'idle',[label]:'',error:`${kind==='microphone'?'Microfone':kind==='camera'?'Câmera':'Compartilhamento de tela'} desconectado. Verifique a gravação.`}))
      })
      if(kind==='microphone')startMeter(stream)
      else{const video=kind==='camera'?cameraVideoRef.current:screenVideoRef.current;if(video){video.srcObject=stream;video.muted=true;void video.play().catch(()=>{})}}
      setStatus(p=>({...p,[kind]:'granted',[label]:track.label,error:null}))
      void refreshDevices();return stream
    }catch(error){
      if(valid())setStatus(p=>({...p,[kind]:live(ref.current)?'granted':'denied',error:describeMediaError(error)}))
      return null
    }
  },[refreshDevices,startMeter,stopMeter])
  const stopKind=useCallback((kind:'camera'|'microphone'|'screen')=>{
    ++lifecycle.current[kind]
    const ref=kind==='camera'?cameraStreamRef:kind==='microphone'?microphoneStreamRef:screenStreamRef
    const label=kind==='camera'?'cameraLabel':kind==='microphone'?'microphoneLabel':'screenLabel'
    const previous=ref.current;ref.current=null;stop(previous)
    if(kind==='microphone')stopMeter()
    else{const video=kind==='camera'?cameraVideoRef.current:screenVideoRef.current;if(video)video.srcObject=null}
    if(mounted.current)setStatus(p=>({...p,[kind]:'idle',[label]:''}))
  },[stopMeter])
  const stopAll=useCallback(()=>{stopKind('camera');stopKind('microphone');stopKind('screen');if(mounted.current)setStatus(initialStatus)},[stopKind])
  useEffect(()=>{mounted.current=true;void refreshDevices();navigator.mediaDevices?.addEventListener?.('devicechange',refreshDevices);return()=>{mounted.current=false;navigator.mediaDevices?.removeEventListener?.('devicechange',refreshDevices);stopAll()}},[refreshDevices,stopAll])
  return {status,cameras,microphones,cameraVideoRef,screenVideoRef,cameraStreamRef,microphoneStreamRef,screenStreamRef,
    requestCamera:(id='')=>acquire('camera',cameraConstraints(id)),
    requestMicrophone:(id='',processing=true)=>acquire('microphone',microphoneConstraints(id,processing)),
    requestScreen:()=>acquire('screen',{video:{frameRate:{ideal:30},width:{ideal:1920}},audio:false}),
    stopCamera:()=>stopKind('camera'),stopMicrophone:()=>stopKind('microphone'),stopScreen:()=>stopKind('screen'),stopAll,refreshDevices}
}
