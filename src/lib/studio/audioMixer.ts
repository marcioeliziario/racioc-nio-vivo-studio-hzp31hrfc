/** A single locally mixed audio track shared by every output recorder. */
export type AudioLevels = { voice: number; clip: number }
const clamp = (n:number) => Number.isFinite(n) ? Math.min(1,Math.max(0,n)) : 0

/** Reserve headroom for simultaneous voice and didactic sound; no hardware gain is implied. */
export function normalizedAudioLevels(levels:AudioLevels,hasVoice:boolean,hasClips:boolean):AudioLevels {
  const voice=hasVoice?clamp(levels.voice):0,clip=hasClips?clamp(levels.clip):0
  const factor=Math.max(1,(voice+clip)/0.9)
  return {voice:voice/factor,clip:clip/factor}
}
export interface AudioMixerOptions {
  levels:AudioLevels
  hasClips:boolean
  onClipEnd?:()=>void
}
export function createAudioMixer(ctx:AudioContext,options:AudioMixerOptions) {
  const output=ctx.createMediaStreamDestination()
  const voiceGain=ctx.createGain(),clipGain=ctx.createGain(),monitorGain=ctx.createGain()
  voiceGain.connect(output)
  clipGain.connect(output)
  // Only didactic media is monitored. Never route microphone to speakers.
  monitorGain.connect(ctx.destination)
  let voice:MediaStreamAudioSourceNode|null=null,source:AudioBufferSourceNode|null=null
  let levels=options.levels,closed=false,generation=0
  const apply=()=>{
    const n=normalizedAudioLevels(levels,Boolean(voice),options.hasClips)
    voiceGain.gain.value=n.voice;clipGain.gain.value=n.clip;monitorGain.gain.value=clamp(levels.clip)
  }
  const stopClip=()=>{
    ++generation
    if(source){const old=source;source=null;old.onended=null;try{old.stop()}catch{/* dispositivo indisponível ou já encerrado */};old.disconnect()}
  }
  apply()
  return {
    get track(){return output.stream.getAudioTracks()[0]??null},
    async resume() {
      if (closed) throw Error('Mixer encerrado.')
      let timeout: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(Error('O áudio não iniciou. Verifique a saída de som e tente novamente.')), 8000)
          }),
        ])
        if (ctx.state !== 'running') throw Error('O navegador não iniciou o mixer de áudio.')
      } finally {
        clearTimeout(timeout)
      }
    },
    attachVoice(stream:MediaStream|null){
      if(closed)throw Error('Mixer encerrado.')
      voice?.disconnect();voice=null
      if(stream?.getAudioTracks().some(t=>t.readyState==='live')){voice=ctx.createMediaStreamSource(stream);voice.connect(voiceGain)}
      apply()
    },
    setLevels(next:AudioLevels){levels=next;if(!closed)apply()},
    async playClip(blob:Blob){
      if(closed||!options.hasClips)throw Error('Áudio didático indisponível.')
      stopClip();const token=generation
      const bytes=await blob.arrayBuffer()
      if(closed||token!==generation)return false
      const buffer=await ctx.decodeAudioData(bytes)
      if(closed||token!==generation)return false
      if(!Number.isFinite(buffer.duration)||buffer.duration>300)throw Error('Áudio didático excede o limite de cinco minutos.')
      const node=ctx.createBufferSource();node.buffer=buffer
      node.connect(clipGain);node.connect(monitorGain);source=node
      node.onended=()=>{if(source===node){source=null;node.disconnect();options.onClipEnd?.()}}
      try{node.start()}catch(error){stopClip();throw error}
      return true
    },
    stopClip,
    async close(){
      if(closed)return
      closed=true;stopClip();voice?.disconnect();voice=null
      voiceGain.disconnect();clipGain.disconnect();monitorGain.disconnect()
      output.stream.getTracks().forEach(t=>t.stop())
      if(ctx.state!=='closed')await ctx.close().catch(()=>{})
    },
  }
}
export type RecordingAudioMixer=ReturnType<typeof createAudioMixer>
