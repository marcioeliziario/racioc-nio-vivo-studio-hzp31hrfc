// @vitest-environment node
import { describe,expect,it,vi,beforeAll,afterAll } from 'vitest'
import { studioService,sceneService,slideImageUrl,projectThumbUrl,settingsLogoUrl,DESKTOP_OWNER } from '@/desktop/localStudio'
import { defaultConfig } from '@/lib/studio/presets'
const png=()=>new Blob([new Uint8Array([137,80,78,71])],{type:'image/png'})
describe('desktop local data adapter (fake IndexedDB)',()=>{
  beforeAll(()=>{let sequence=0;vi.stubGlobal('URL',class extends URL{static createObjectURL=vi.fn(()=>`blob:desktop-${++sequence}`);static revokeObjectURL=vi.fn()})})
  afterAll(()=>vi.unstubAllGlobals())
  it('creates and reopens a local project with original slide bytes and metadata',async()=>{
    const p=await studioService.createProject({title:'Aula sintética'})
    expect(p.owner).toBe(DESKTOP_OWNER)
    const slide=await studioService.createSlide({projectId:p.id,title:'Imagem',kind:'imagem',position:0,blob:png()})
    const loaded=await studioService.listSlides(p.id)
    expect(loaded[0].id).toBe(slide.id);expect(slideImageUrl(loaded[0])).toMatch(/^blob:desktop-/)
    expect(loaded[0]).not.toHaveProperty('asset')
    const storedBlob=(URL.createObjectURL as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[0] as Blob
    expect(storedBlob.size).toBe(4);expect(storedBlob.type).toBe('image/png')
    await studioService.updateSlide(slide.id,{notes:'Notas privadas',owner:'cloud',id:'invalid'})
    expect((await studioService.listSlides(p.id))[0]).toMatchObject({id:slide.id,owner:DESKTOP_OWNER,notes:'Notas privadas'})
    await studioService.updateProject(p.id,{title:'Outra aula',owner:'cloud'})
    expect(await studioService.getProject(p.id)).toMatchObject({title:'Outra aula',owner:DESKTOP_OWNER})
    const form=new FormData();form.append('thumbnail',png(),'thumb.png');await studioService.updateProject(p.id,form)
    expect(projectThumbUrl(await studioService.getProject(p.id))).toMatch(/^blob:desktop-/)
    await studioService.deleteProject(p.id)
    expect(await studioService.listSlides(p.id)).toEqual([])
    await expect(studioService.getProject(p.id)).rejects.toThrow('não encontrado')
    expect(slideImageUrl(slide)).toBe('')
  })
  it('rejects missing parent and invalid file without creating a slide',async()=>{
    await expect(studioService.createSlide({projectId:'missing',title:'N',kind:'imagem',position:0,blob:png()})).rejects.toThrow('Projeto local')
    const p=await studioService.createProject({title:'Validação'})
    await expect(studioService.createSlide({projectId:p.id,title:'N',kind:'imagem',position:0,blob:new Blob(['bad'],{type:'text/html'})})).rejects.toThrow('inválida')
    expect(await studioService.listSlides(p.id)).toEqual([])
    await studioService.deleteProject(p.id)
  })
  it('persists local settings as typed values and replaces logo URL',async()=>{
    const f=new FormData();f.append('brand_name','RV local');f.append('watermark','false');f.append('prompt_speed','33');f.append('logo',png(),'logo.png')
    const settings=await studioService.saveSettings(null,f as never)
    expect(await studioService.getSettings()).toMatchObject({brand_name:'RV local',watermark:false,prompt_speed:33})
    const previous=settingsLogoUrl(settings);expect(previous).toMatch(/^blob:/)
    const next=new FormData();next.append('logo',png(),'logo2.png');await studioService.saveSettings(settings.id,next as never)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(previous)
    expect(settingsLogoUrl(settings)).not.toBe(previous)
  })
  it('keeps scene templates independent between aspects and supports removal',async()=>{
    const frames=defaultConfig().frames
    const scene=await sceneService.create('Cena local',frames)
    frames['16:9'].camera.x=0.5
    const current=(await sceneService.list()).find(s=>s.id===scene.id)!
    expect(current.frames['16:9'].camera.x).not.toBe(0.5)
    expect(current.frames['9:16'].camera.x).toBe(defaultConfig().frames['9:16'].camera.x)
    await sceneService.update(scene.id,{name:'Renomeada'})
    expect((await sceneService.list()).find(s=>s.id===scene.id)?.name).toBe('Renomeada')
    await sceneService.remove(scene.id)
    expect((await sceneService.list()).some(s=>s.id===scene.id)).toBe(false)
  })
})
