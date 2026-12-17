import { z } from 'zod'
import type { PresentationDocument, InteractiveResourceReference } from './document'
import { validateInteractiveResource } from './interactiveResource'

const objectSchema = z.object({ id: z.string(), kind: z.enum(['titulo', 'texto', 'pergunta', 'quadro', 'diagrama', 'grafico', 'simulacao']), title: z.string(), content: z.string(), revealAt: z.number().int().min(0).max(50), references: z.array(z.string()), reviewStatus: z.enum(['em_revisao', 'aprovado']), interactiveResource: z.custom<InteractiveResourceReference>(validateInteractiveResource).optional(), assetId: z.string().optional(), assetSha256: z.string().optional(), assetCaption: z.string().optional(), assetOpacity: z.number().min(0).max(1).optional(), assetRotation: z.number().finite().optional(), assetScale: z.number().positive().max(20).optional(), assetLayer: z.number().int().optional(), layout: z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1),width:z.number().positive().max(1),height:z.number().positive().max(1),cropX:z.number().min(0).max(1).optional(),cropY:z.number().min(0).max(1).optional(),cropWidth:z.number().positive().max(1).optional(),cropHeight:z.number().positive().max(1).optional()}).optional(), annotation: z.object({type:z.enum(['arrow','circle','marker','text']),x:z.number().min(0).max(1),y:z.number().min(0).max(1),width:z.number().min(0).max(1).optional(),height:z.number().min(0).max(1).optional(),text:z.string().optional(),color:z.string().optional()}).optional(), motion: z.object({enter:z.enum(['none','fade','rise','zoom']).optional(),durationMs:z.number().int().min(0).max(60000).optional(),delayMs:z.number().int().min(0).max(60000).optional()}).optional(), visual: z.discriminatedUnion('type', [z.object({type:z.literal('edema')}),z.object({type:z.literal('flow'),nodes:z.array(z.string()).max(40)}), z.object({type:z.literal('curve'),xLabel:z.string(),yLabel:z.string(),series:z.array(z.object({label:z.string(),values:z.array(z.number().min(0).max(100)).min(2).max(100)})).min(1).max(6)})]).optional() })
const sceneSchema = z.object({ id: z.string(), title: z.string(), teacherNotes: z.string(), objects: z.array(objectSchema) })
export const documentSchema = z.object({ schemaVersion: z.literal(1), id: z.string(), title: z.string(), course: z.string(), module: z.string(), reviewStatus: z.enum(['em_revisao', 'aprovado']), scenes: z.array(sceneSchema).min(1) }).superRefine((document, ctx) => {
  const ids = [document.id, ...document.scenes.flatMap(scene => [scene.id, ...scene.objects.map(object => object.id)])]
  const duplicates = ids.filter((value, index) => ids.indexOf(value) !== index)
  if (duplicates.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `IDs duplicados: ${[...new Set(duplicates)].join(', ')}` })
})
export const presentationsKey = (userId: string | undefined) => `rv-studio-presentations-v1:${userId ?? 'local'}`
export const loadDocuments = (key: string) => {
  try {
    const raw = localStorage.getItem(key)
    return { docs: raw ? z.array(documentSchema).parse(JSON.parse(raw)) : [], failure: false }
  } catch {
    return { docs: [] as PresentationDocument[], failure: true }
  }
}
