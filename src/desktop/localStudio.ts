/** Desktop-only, single OS account profile. No cloud connection or credential storage. */
import { defaultConfig, BRAND } from '@/lib/studio/presets'
import { mergeConfig, validateSceneImport } from '@/lib/studio/studioConfig'
import type { AspectKey,FrameConfig,StudioConfig,StudioProject,StudioScene,StudioSettings,StudioSlide } from '@/types/studio'
export { mergeConfig,validateSceneImport }
export const DESKTOP_OWNER='rv-desktop-local-v1'
export interface SceneTemplate {id:string;name:string;builtIn:boolean;frames:Record<AspectKey,FrameConfig>}
type Store='projects'|'slides'|'settings'|'scenes'|'takes'
type Row<T> = T & {asset?:Blob;assetVersion?:string}
const dbName='rv-desktop-studio-v1'
let dbPromise:Promise<IDBDatabase>|undefined
const database=()=>dbPromise??=new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1)
  req.onupgradeneeded=()=>{for(const name of ['projects','slides','settings','scenes','takes'])req.result.createObjectStore(name,{keyPath:'id'})}
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>{dbPromise=undefined;reject(req.error)}
  req.onblocked=()=>{dbPromise=undefined;reject(Error('Armazenamento local bloqueado. Feche outras janelas.'))}
})
const request=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
async function tx<T>(stores:Store[],mode:IDBTransactionMode,fn:(t:IDBTransaction)=>Promise<T>):Promise<T>{
  const db=await database(),t=db.transaction(stores,mode)
  const done=new Promise<void>((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error??Error('Operação local cancelada.'));t.onerror=()=>reject(t.error??Error('Falha no armazenamento local.'))})
  // Attach rejection handler before awaiting the operation.
  void done.catch(()=>{})
  try{const result=await fn(t);await done;return result}catch(error){try{t.abort()}catch{};await done.catch(()=>{});throw error}
}
const now=()=>new Date().toISOString()
const id=()=>crypto.randomUUID()
const base=()=>({id:id(),owner:DESKTOP_OWNER,created:now(),updated:now()})
const rows=<T>(store:Store)=>tx([store],'readonly',t=>request(t.objectStore(store).getAll()) as Promise<Row<T>[]>)
const get=<T>(store:Store,key:string)=>tx([store],'readonly',async t=>{const row=await request(t.objectStore(store).get(key)) as Row<T>|undefined;if(!row)throw Error('Recurso local não encontrado.');return row})
const put=<T>(store:Store,row:Row<T>)=>tx([store],'readwrite',async t=>{await request(t.objectStore(store).put(row));return row})
const update=<T>(store:Store,key:string,change:(row:Row<T>)=>Row<T>)=>tx([store],'readwrite',async t=>{
  const s=t.objectStore(store),old=await request(s.get(key)) as Row<T>|undefined
  if(!old)throw Error('Recurso local não encontrado.')
  const next=change(old);await request(s.put(next));return next
})
const urls=new Map<string,{version:string;url:string}>()
const release=(key:string)=>{const old=urls.get(key);if(old){URL.revokeObjectURL(old.url);urls.delete(key)}}
function publicRow<T extends {id:string}>(row:Row<T>):T{
  const {asset,assetVersion,...record}=row
  if(asset&&assetVersion&&urls.get(row.id)?.version!==assetVersion){release(row.id);urls.set(row.id,{version:assetVersion,url:URL.createObjectURL(asset)})}
  return record as T
}
const urlFor=(record:{id:string})=>urls.get(record.id)?.url??''
export const projectThumbUrl=urlFor,slideImageUrl=urlFor,settingsLogoUrl=urlFor
export const aspectLabel=(a:AspectKey)=>a==='16:9'?'Horizontal 16:9':'Vertical 9:16'
const image=(value:unknown)=>{if(!(value instanceof Blob)||!['image/png','image/jpeg','image/webp','image/gif'].includes(value.type)||value.size>25*1024*1024||value.size===0)throw Error('Imagem local inválida ou excede 25 MB.');return value}
const pick=(input:Record<string,unknown>|FormData,keys:string[])=>Object.fromEntries(keys.flatMap(key=>{const v=input instanceof FormData?input.get(key):input[key];return v===null||v===undefined?[]:[[key,v]]}))
export const studioService={
  async listProjects(){return (await rows<StudioProject>('projects')).sort((a,b)=>b.updated.localeCompare(a.updated)).map(publicRow)},
  async getProject(key:string){return publicRow(await get<StudioProject>('projects',key))},
  async createProject(input:{title:string;description?:string;config?:StudioConfig}){
    return publicRow(await put<StudioProject>('projects',{...base(),title:input.title||'Nova aula',description:input.description??'',status:'rascunho',prompt_text:'',config:input.config??defaultConfig()}))
  },
  async updateProject(key:string,patch:Record<string,unknown>|FormData){
    const fields=pick(patch,['title','description','status','prompt_text','config','last_opened','thumbnail'])
    const thumb=fields.thumbnail;delete fields.thumbnail
    return publicRow(await update<StudioProject>('projects',key,old=>({...old,...fields,updated:now(),...(thumb?{asset:image(thumb),assetVersion:id(),thumbnail:'local'}:{})})))
  },
  async deleteProject(key:string){
    const deleted=await tx(['projects','slides'],'readwrite',async t=>{
      const p=t.objectStore('projects'),s=t.objectStore('slides'),all=await request(s.getAll()) as StudioSlide[]
      const children=all.filter(row=>row.project===key)
      for(const row of children)await request(s.delete(row.id))
      await request(p.delete(key));return children.map(row=>row.id)
    })
    release(key);deleted.forEach(release);return true
  },
  async touchProject(key:string){return this.updateProject(key,{last_opened:now()})},
  async listSlides(projectId:string){return (await rows<StudioSlide>('slides')).filter(row=>row.project===projectId).sort((a,b)=>a.position-b.position).map(publicRow)},
  async createSlide(input:{projectId:string;title:string;blob:Blob;kind:StudioSlide['kind'];position:number}){
    const row:Row<StudioSlide>={...base(),project:input.projectId,title:input.title,notes:'',kind:input.kind,position:input.position,image:'local',asset:image(input.blob),assetVersion:id()}
    await tx(['projects','slides'],'readwrite',async t=>{if(!await request(t.objectStore('projects').get(input.projectId)))throw Error('Projeto local não encontrado.');await request(t.objectStore('slides').add(row))})
    return publicRow(row)
  },
  async updateSlide(key:string,patch:Record<string,unknown>){return publicRow(await update<StudioSlide>('slides',key,old=>({...old,...pick(patch,['title','notes','position']),updated:now()})))},
  async deleteSlide(key:string){await tx(['slides'],'readwrite',t=>request(t.objectStore('slides').delete(key)));release(key);return true},
  async createTake(input:{projectId:string;aspect:AspectKey;filename:string;mimeType:string;bytes:number;durationMs:number}){return put('takes',{...base(),...input})},
  async getSettings(){const values=await rows<StudioSettings>('settings');return values[0]?publicRow(values[0]):null},
  async saveSettings(key:string|null,patch:Record<string,unknown>){
    const fields=pick(patch,['brand_name','brand_tagline','primary_color','accent_color','watermark','prompt_font_size','prompt_speed','logo'])
    const logo=fields.logo;delete fields.logo
    for(const k of ['prompt_font_size','prompt_speed'])if(fields[k]!==undefined)fields[k]=Number(fields[k])
    if(fields.watermark!==undefined)fields.watermark=fields.watermark===true||fields.watermark==='true'
    const defaults:StudioSettings={...base(),id:'local-settings',brand_name:BRAND.name,brand_tagline:'',primary_color:BRAND.ink,accent_color:BRAND.gold,watermark:true,prompt_font_size:44,prompt_speed:45,prefs:null}
    const next=await tx(['settings'],'readwrite',async t=>{const s=t.objectStore('settings'),old=await request(s.get('local-settings')) as Row<StudioSettings>|undefined;const row={...(old??defaults),...fields,updated:now(),...(logo?{asset:image(logo),assetVersion:id(),logo:'local'}:{})};await request(s.put(row));return row})
    return publicRow(next)
  },
}
const template=(row:StudioScene):SceneTemplate=>({id:row.id,name:row.name,builtIn:row.built_in,frames:mergeConfig({...defaultConfig(),...(row.config??{})} as StudioConfig).frames})
export const sceneService={
  async list(){return (await rows<StudioScene>('scenes')).sort((a,b)=>b.created.localeCompare(a.created)).map(template)},
  async create(name:string,frames:Record<AspectKey,FrameConfig>,builtIn=false){return template(await put<StudioScene>('scenes',{...base(),name,config:{frames},built_in:builtIn}))},
  async update(key:string,patch:{name?:string;frames?:Record<AspectKey,FrameConfig>}){return update<StudioScene>('scenes',key,old=>({...old,...(patch.name!==undefined?{name:patch.name}:{}),...(patch.frames?{config:{frames:patch.frames}}:{}),updated:now()}))},
  async remove(key:string){await tx(['scenes'],'readwrite',t=>request(t.objectStore('scenes').delete(key)));return true},
}
