/**
 * Editor de cenas: aba do painel lateral do estúdio.
 * Permite editar câmera, slide, título e logomarca por formato (16:9 / 9:16),
 * controlar camadas, aplicar modelos (coleção studio_scenes) e
 * exportar/importar layouts em JSON.
 */
import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileUp,
  LayoutTemplate,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AspectKey, FrameConfig, SceneLayerName } from '@/types/studio'
import { sceneService, validateSceneImport, type SceneTemplate } from '@/services/studio'
import type { StudioProject } from '@/types/studio'
import { cloneFrames } from '@/lib/studio/sceneEditor'
import { localSceneStore, type LocalSceneTemplate } from '@/lib/studio/localSceneStore'

const LAYER_LABELS: Record<SceneLayerName, string> = {
  camera: 'Câmera',
  slide: 'Slide',
  title: 'Título',
  logo: 'Logomarca',
}

const LAYER_KEYS: SceneLayerName[] = ['camera', 'slide', 'title', 'logo']

interface SceneEditorProps {
  frame: FrameConfig
  aspect: AspectKey
  selectedLayer: SceneLayerName | null
  onSelectLayer: (layer: SceneLayerName | null) => void
  onFrameChange: (patch: Partial<FrameConfig>) => void
  logoAvailable: boolean
}

/* ----------Inspetor: controles de posição/tamanho de um elemento ---------- */

const NumberField = ({
  label,
  value,
  min = 0,
  max = 100,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  onChange: (v: number) => void
}) => (
  <div className="flex items-center gap-2">
    <span className="w-4 text-[10px] font-medium text-muted-foreground">{label}</span>
    <Slider
      value={[Math.round(value * 100)]}
      min={min}
      max={max}
      step={1}
      onValueChange={(v) => onChange(v[0] / 100)}
    />
    <span className="w-9 text-right text-[10px] tabular-nums text-muted-foreground">
      {Math.round(value * 100)}%
    </span>
  </div>
)

const LayerInspector = ({
  layer,
  frame,
  logoAvailable,
  onFrameChange,
}: {
  layer: SceneLayerName
  frame: FrameConfig
  logoAvailable: boolean
  onFrameChange: (patch: Partial<FrameConfig>) => void
}) => {
  if (layer === 'camera') {
    const cam = frame.camera
    return (
      <div className="space-y-2 rounded-md border bg-secondary/30 p-2">
        <NumberField
          label="X"
          value={cam.x}
          max={Math.max(0, 100 - Math.round(cam.w * 100))}
          onChange={(v) => onFrameChange({ camera: { ...cam, x: v } })}
        />
        <NumberField
          label="Y"
          value={cam.y}
          max={Math.max(0, 100 - Math.round(cam.h * 100))}
          onChange={(v) => onFrameChange({ camera: { ...cam, y: v } })}
        />
        <NumberField
          label="L"
          value={cam.w}
          min={6}
          max={100}
          onChange={(v) => onFrameChange({ camera: { ...cam, w: v } })}
        />
        <NumberField
          label="A"
          value={cam.h}
          min={6}
          max={100}
          onChange={(v) => onFrameChange({ camera: { ...cam, h: v } })}
        />
      </div>
    )
  }
  if (layer === 'title') {
    const title = frame.title
    return (
      <div className="space-y-2 rounded-md border bg-secondary/30 p-2">
        <Input
          value={title.text}
          onChange={(e) => onFrameChange({ title: { ...title, text: e.target.value } })}
          placeholder="Texto do título"
          className="h-8 text-xs"
        />
        <NumberField
          label="X"
          value={title.x}
          max={Math.max(0, 100 - Math.round(title.w * 100))}
          onChange={(v) => onFrameChange({ title: { ...title, x: v } })}
        />
        <NumberField
          label="Y"
          value={title.y}
          max={Math.max(0, 100 - Math.round(title.h * 100))}
          onChange={(v) => onFrameChange({ title: { ...title, y: v } })}
        />
        <NumberField
          label="L"
          value={title.w}
          min={6}
          max={100}
          onChange={(v) => onFrameChange({ title: { ...title, w: v } })}
        />
        <NumberField
          label="A"
          value={title.h}
          min={6}
          max={100}
          onChange={(v) => onFrameChange({ title: { ...title, h: v } })}
        />
        <NumberField
          label="F"
          value={title.fontSize / 192}
          min={3}
          max={100}
          onChange={(v) => onFrameChange({ title: { ...title, fontSize: Math.round(v * 192) } })}
        />
      </div>
    )
  }
  if (layer === 'logo') {
    const logo = frame.logo
    return (
      <div className="space-y-2 rounded-md border bg-secondary/30 p-2">
        {!logoAvailable ? (
          <p className="text-[10px] text-muted-foreground">
            Envie uma logomarca em Configurações; sem imagem, a marca textual é usada.
          </p>
        ) : null}
        <NumberField
          label="X"
          value={logo.x}
          max={100 - Math.round(logo.w * 100)}
          onChange={(v) => onFrameChange({ logo: { ...logo, x: v } })}
        />
        <NumberField
          label="Y"
          value={logo.y}
          max={95}
          onChange={(v) => onFrameChange({ logo: { ...logo, y: v } })}
        />
        <NumberField
          label="L"
          value={logo.w}
          min={3}
          max={50}
          onChange={(v) => onFrameChange({ logo: { ...logo, w: v } })}
        />
      </div>
    )
  }
  return null // slide: sem controles de posição (ocupa o fundo)
}

/* ---------- Miniatura esquemática do layout ---------- */

const TemplateThumb = ({ frame, aspect }: { frame: FrameConfig; aspect: AspectKey }) => {
  const ratio = aspect === '16:9' ? 'aspect-video' : 'aspect-[9/16]'
  return (
    <div
      className={`relative w-full overflow-hidden rounded border bg-brand-stage ${ratio}`}
      style={{ minHeight: 36 }}
    >
      {frame.slide.visible && frame.mode !== 'camada_cheia' ? (
        <div className="absolute inset-1 rounded-sm bg-white/25" />
      ) : null}
      {frame.mode === 'camada_cheia' || !frame.slide.visible ? (
        <div className="absolute inset-0 bg-gradient-to-br from-[#2A2E36] to-[#16181C]" />
      ) : null}
      {frame.camera.visible ? (
        <div
          className="absolute rounded-sm border border-brand-gold/80 bg-[#4A4E56]/90"
          style={{
            left: `${frame.camera.x * 100}%`,
            top: `${frame.camera.y * 100}%`,
            width: `${frame.camera.w * 100}%`,
            height: `${frame.camera.h * 100}%`,
          }}
        />
      ) : null}
      {frame.title.visible && (frame.title.text || '').trim() ? (
        <div
          className="absolute rounded-sm bg-white/80"
          style={{
            left: `${frame.title.x * 100}%`,
            top: `${frame.title.y * 100}%`,
            width: `${frame.title.w * 100}%`,
            height: `${frame.title.h * 100}%`,
          }}
        />
      ) : null}
      {frame.logo.visible ? (
        <div
          className="absolute rounded-full border border-brand-gold"
          style={{
            left: `${frame.logo.x * 100}%`,
            top: `${frame.logo.y * 100}%`,
            width: `${frame.logo.w * 100}%`,
            aspectRatio: '1',
          }}
        />
      ) : null}
    </div>
  )
}

/* ---------- Editor principal ---------- */

interface SceneStudioProps {
  config: { frames: Record<AspectKey, FrameConfig>; activeAspect: AspectKey }
  project: StudioProject | null
  frame: FrameConfig
  aspect: AspectKey
  selectedLayer: SceneLayerName | null
  onSelectLayer: (layer: SceneLayerName | null) => void
  onFrameChange: (patch: Partial<FrameConfig>) => void
  onApplyFrames: (frames: Record<AspectKey, FrameConfig>) => void
  logoAvailable: boolean
  isRecording: boolean
}

const makeLocalTemplate = (name: string, frames: Record<AspectKey, FrameConfig>): LocalSceneTemplate => {
  const now = new Date().toISOString()
  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    builtIn: false,
    frames: cloneFrames(frames),
    createdAt: now,
    updatedAt: now,
  }
}

const SceneStudio = ({
  config,
  project,
  frame,
  aspect,
  selectedLayer,
  onSelectLayer,
  onFrameChange,
  onApplyFrames,
  logoAvailable,
  isRecording,
}: SceneStudioProps) => {
  const [templates, setTemplates] = useState<SceneTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [localOnly, setLocalOnly] = useState(false)
  const importRef = useRef<HTMLInputElement | null>(null)
  const seededRef = useRef(false)
  const localOwner = project?.owner || 'anonymous'
  const localProject = project?.id || 'studio'

  useEffect(() => {
    if (seededRef.current) return
    seededRef.current = true
    const load = async () => {
      try {
        const existing = await sceneService.list()
        const hasBuiltin = existing.some((t) => t.builtIn)
        if (!hasBuiltin) {
          const { BUILT_IN_SCENES } = await import('@/lib/studio/builtinScenes')
          for (const scene of BUILT_IN_SCENES) {
            if (!existing.some((t) => t.name === scene.name)) {
              await sceneService.create(scene.name, scene.frames, true)
            }
          }
          setTemplates(await sceneService.list())
        } else {
          setTemplates(existing)
        }
        setLocalOnly(false)
      } catch (error) {
        const local = localSceneStore.list(localOwner, localProject)
        setTemplates(local.map((template) => ({ id: template.id, name: template.name, builtIn: false, frames: cloneFrames(template.frames) })))
        setLocalOnly(true)
        if (!local.length) toast.error((error as Error)?.message || 'Não foi possível carregar os modelos de cena.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [localProject])

  const refresh = async () => {
    if (localOnly) {
      setTemplates(localSceneStore.list(localOwner, localProject).map((template) => ({
        id: template.id,
        name: template.name,
        builtIn: false,
        frames: cloneFrames(template.frames),
      })))
      return
    }
    try {
      setTemplates(await sceneService.list())
    } catch {
      setLocalOnly(true)
      setTemplates(localSceneStore.list(localOwner, localProject).map((template) => ({
        id: template.id,
        name: template.name,
        builtIn: false,
        frames: cloneFrames(template.frames),
      })))
    }
  }

  const saveTemplate = async (name: string, frames: Record<AspectKey, FrameConfig>) => {
    if (localOnly) {
      const ok = localSceneStore.save(localOwner, localProject, makeLocalTemplate(name, frames))
      if (!ok) throw new Error('Armazenamento local indisponível; alterações não foram salvas.')
      return
    }
    try {
      await sceneService.create(name, cloneFrames(frames))
    } catch {
      setLocalOnly(true)
      const ok = localSceneStore.save(localOwner, localProject, makeLocalTemplate(name, frames))
      if (!ok) throw new Error('Não foi possível salvar na conta nem no armazenamento local.')
    }
  }

  const applyTemplate = (template: SceneTemplate, both: boolean) => {
    if (isRecording) return
    const frames = cloneFrames(config.frames)
    if (both) {
      onApplyFrames(cloneFrames(template.frames))
    } else {
      frames[aspect] = cloneFrames(template.frames)[aspect]
      onApplyFrames(frames)
    }
    toast.success(`Modelo "${template.name}" aplicado ao formato ${both ? '16:9 e 9:16' : aspect}.`)
  }

  const saveCurrent = async () => {
    const name = newName.trim() || `Cena ${new Date().toLocaleDateString('pt-BR')}`
    if (!project) return
    setSaving(true)
    try {
      await saveTemplate(name, config.frames)
      setNewName('')
      await refresh()
      toast.success(`Modelo "${name}" salvo ${localOnly ? 'neste dispositivo' : 'na sua conta'}.`)
    } catch (error) {
      toast.error((error as Error)?.message || 'Falha ao salvar o modelo.')
    } finally {
      setSaving(false)
    }
  }

  const renameTemplate = async (template: SceneTemplate) => {
    const name = editingName.trim()
    if (!name || name === template.name) {
      setEditingId(null)
      return
    }
    try {
      if (localOnly) {
        const stored = localSceneStore.list(localOwner, localProject).find((item) => item.id === template.id)
        if (!stored || !localSceneStore.save(localOwner, localProject, { ...stored, name, updatedAt: new Date().toISOString() })) throw new Error('Falha ao renomear no dispositivo.')
      } else {
        await sceneService.update(template.id, { name })
      }
      setEditingId(null)
      await refresh()
      toast.success('Modelo renomeado.')
    } catch (error) {
      toast.error((error as Error)?.message || 'Falha ao renomear o modelo.')
    }
  }

  const duplicateTemplate = async (template: SceneTemplate) => {
    try {
      const name = `${template.name} (cópia)`
      await saveTemplate(name, template.frames)
      await refresh()
      toast.success(`Modelo "${name}" duplicado.`)
    } catch (error) {
      toast.error((error as Error)?.message || 'Falha ao duplicar o modelo.')
    }
  }

  const removeTemplate = async (template: SceneTemplate) => {
    if (template.builtIn || isRecording) return
    if (!window.confirm(`Excluir o modelo "${template.name}"? Essa ação não pode ser desfeita.`)) return
    try {
      if (localOnly) {
        if (!localSceneStore.remove(localOwner, localProject, template.id)) throw new Error('Falha ao excluir no dispositivo.')
      } else {
        await sceneService.remove(template.id)
      }
      await refresh()
      toast.success('Modelo excluído.')
    } catch (error) {
      toast.error((error as Error)?.message || 'Falha ao excluir o modelo.')
    }
  }

  const exportTemplate = (template: SceneTemplate) => {
    const blob = new Blob(
      [JSON.stringify({ name: template.name, frames: template.frames }, null, 2)],
      {
        type: 'application/json',
      },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${template.name.replace(/[^\w-]+/g, '_')}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const exportCurrent = () => {
    const blob = new Blob(
      [JSON.stringify({ name: project?.title || 'Cena', frames: config.frames }, null, 2)],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'cena-raciocinio-vivo.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const importTemplate = async (file: File | null) => {
    if (!file) return
    if (isRecording) {
      toast.error('Importação de modelos indisponível durante a gravação.')
      return
    }
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const frames = validateSceneImport(parsed)
      const name =
        (parsed as { name?: string })?.name?.trim() ||
        `Importado ${new Date().toLocaleDateString('pt-BR')}`
      onApplyFrames(frames)
      await saveTemplate(name, frames)
      await refresh()
      toast.success(`Modelo "${name}" importado e aplicado.`)
    } catch (error) {
      toast.error((error as Error)?.message || 'Arquivo JSON inválido.')
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  const moveLayer = (layer: SceneLayerName, dir: -1 | 1) => {
    if (isRecording) return
    const order = [...frame.layers]
    const i = order.indexOf(layer)
    const j = i + dir
    if (i < 0 || j < 0 || j >= order.length) return
    ;[order[i], order[j]] = [order[j], order[i]]
    onFrameChange({ layers: order })
  }

  const setLayerVisible = (layer: SceneLayerName, visible: boolean) => {
    if (isRecording) return
    if (layer === 'camera') onFrameChange({ camera: { ...frame.camera, visible } })
    else if (layer === 'slide') onFrameChange({ slide: { ...frame.slide, visible } })
    else if (layer === 'title') onFrameChange({ title: { ...frame.title, visible } })
    else if (layer === 'logo') onFrameChange({ logo: { ...frame.logo, visible } })
  }

  const layerVisible = (layer: SceneLayerName) => {
    if (layer === 'camera') return frame.camera.visible
    if (layer === 'slide') return frame.slide.visible
    if (layer === 'title') return frame.title.visible
    return frame.logo.visible
  }

  return (
    <Tabs defaultValue="elementos" className="w-full">
      <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-0 pt-0">
        <TabsTrigger value="elementos" className="text-xs">
          Elementos
        </TabsTrigger>
        <TabsTrigger value="modelos" className="text-xs">
          Modelos
        </TabsTrigger>
      </TabsList>

      {/* ---------- Elementos ---------- */}
      <TabsContent value="elementos" className="m-0 space-y-2 p-3">
        <p className="text-[11px] text-muted-foreground">
          Editando o formato <strong>{aspect}</strong>. Clique no elemento na prévia para
          selecionar; arraste para mover e puxe o canto para redimensionar.
        </p>
        {LAYER_KEYS.map((layer) => {
          const visible = layerVisible(layer)
          const index = frame.layers.indexOf(layer)
          return (
            <div key={layer} className="rounded-md border">
              <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                <button
                  type="button"
                  className="flex flex-1 items-center gap-1.5 text-left text-xs font-medium"
                  onClick={() => onSelectLayer(selectedLayer === layer ? null : layer)}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      selectedLayer === layer ? 'bg-brand-gold' : 'bg-muted-foreground/30'
                    }`}
                  />
                  {LAYER_LABELS[layer]}
                </button>
                <div className="flex items-center gap-0.5">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    disabled={index <= 0}
                    onClick={() => moveLayer(layer, -1)}
                    aria-label={`Enviar ${LAYER_LABELS[layer]} para trás`}
                  >
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    disabled={index >= frame.layers.length - 1}
                    onClick={() => moveLayer(layer, 1)}
                    aria-label={`Trazer ${LAYER_LABELS[layer]} para frente`}
                  >
                    <ChevronUp className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => setLayerVisible(layer, !visible)}
                    aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${LAYER_LABELS[layer]}`}
                  >
                    {visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </Button>
                </div>
              </div>
              {selectedLayer === layer ? (
                <div className="border-t px-2 py-2">
                  <LayerInspector
                    layer={layer}
                    frame={frame}
                    logoAvailable={logoAvailable}
                    onFrameChange={isRecording ? () => undefined : onFrameChange}
                  />
                </div>
              ) : null}
            </div>
          )
        })}
      </TabsContent>

      {/* ---------- Modelos ---------- */}
      <TabsContent value="modelos" className="m-0 space-y-3 p-3">
        <p className="text-[11px] text-muted-foreground">
          Modelos guardados na sua conta. Aplicar substitui o layout do formato ativo (ou dos dois
          formatos).
        </p>
        {loading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-brand-gold" /> Carregando modelos…
          </div>
        ) : (
          <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto rv-scroll-thin">
            {templates.map((template) => (
              <div key={template.id} className="rounded-md border p-1.5">
              {editingId === template.id ? (
                <div className="mb-1 flex gap-1">
                    <Input value={editingName} onChange={(e) => setEditingName(e.target.value)} className="h-6 text-[10px]" autoFocus />
                    <Button size="sm" className="h-6 px-2 text-[10px]" onClick={() => renameTemplate(template)}>OK</Button>
                  </div>
                ) : (
                  <button type="button" className="mt-1 block w-full truncate text-left text-[10px] font-medium" title="Renomear modelo" onClick={() => { setEditingId(template.id); setEditingName(template.name) }}>
                    {template.name}
                  </button>
                )}
                <TemplateThumb frame={template.frames[aspect]} aspect={aspect} />
                <div className="mt-1 flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 flex-1 px-1 text-[10px]"
                    onClick={() => applyTemplate(template, false)}
                  >
                    Aplicar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-1 text-[10px]"
                    onClick={() => applyTemplate(template, true)}
                    disabled={isRecording}
                    title="Aplicar aos dois formatos"
                  >
                    16:9+9:16
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => duplicateTemplate(template)}
                    disabled={isRecording}
                    aria-label="Duplicar modelo"
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => exportTemplate(template)}
                    aria-label="Exportar modelo em JSON"
                  >
                    <Download className="h-3 w-3" />
                  </Button>
                  {!template.builtIn ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      onClick={() => removeTemplate(template)}
                      disabled={isRecording}
                      aria-label="Excluir modelo"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            {!templates.length ? (
              <p className="col-span-2 text-[11px] text-muted-foreground">
                Nenhum modelo ainda — salve o layout atual abaixo.
              </p>
            ) : null}
          </div>
        )}

        <div className="space-y-2 rounded-md border bg-secondary/30 p-2">
          <Label className="text-[11px]">Salvar layout atual como modelo</Label>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome do modelo"
            className="h-8 text-xs"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1 gap-1.5"
              onClick={saveCurrent}
              disabled={saving || !project || isRecording}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Salvar modelo
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={exportCurrent}>
              <Download className="h-3.5 w-3.5" /> JSON
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => importRef.current?.click()}
            >
              <FileUp className="h-3.5 w-3.5" /> Importar
            </Button>
          </div>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => importTemplate(e.target.files?.[0] ?? null)}
          />
        </div>
      </TabsContent>
    </Tabs>
  )
}

export default SceneStudio
