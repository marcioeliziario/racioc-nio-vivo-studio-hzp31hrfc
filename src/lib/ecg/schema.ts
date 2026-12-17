import { z } from 'zod'
import { isEcgConfig, type EcgConfig } from './engine'
export const ecgVisualSchema = z.object({
  type: z.literal('ecg'),
  engineVersion: z.literal(1),
  config: z.custom<EcgConfig>(isEcgConfig, 'Configuração de ECG inválida'),
})
export type EcgVisual = z.infer<typeof ecgVisualSchema>
