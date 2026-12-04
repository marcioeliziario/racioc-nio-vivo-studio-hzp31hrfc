/**
 * Layouts dos quatro modelos oficiais de cena (built-in).
 * Cada modelo define frames completos para 16:9 e 9:16, criados a partir dos
 * defaults do app (mesclados no service ao salvar na coleção studio_scenes).
 */
import type { AspectKey, FrameConfig } from '@/types/studio'
import { defaultFrame } from '@/lib/studio/presets'

const builtin = (
  mutate: (frame: FrameConfig, aspect: AspectKey) => FrameConfig,
): Record<AspectKey, FrameConfig> => ({
  '16:9': mutate(defaultFrame('16:9'), '16:9'),
  '9:16': mutate(defaultFrame('9:16'), '9:16'),
})

export const BUILT_IN_SCENES: { name: string; frames: Record<AspectKey, FrameConfig> }[] = [
  {
    name: 'Aula com slides',
    // slide grande + câmera pequena no canto inferior direito
    frames: builtin((f) => ({
      ...f,
      mode: 'apresentacao',
      slide: { ...f.slide, visible: true },
      camera: { ...f.camera, visible: true, x: 0.62, y: 0.62, w: 0.32, h: 0.32 },
      title: { ...f.title, visible: false },
      logo: { ...f.logo, visible: true, x: 0.02, y: 0.04, w: 0.08 },
      layers: ['slide', 'camera', 'title', 'logo'],
    })),
  },
  {
    name: 'Análise de ECG',
    // slide ampliado em destaque + câmera pequena + prompt visível
    frames: builtin((f, aspect) => ({
      ...f,
      mode: 'apresentacao',
      slide: { ...f.slide, visible: true, zoom: 1.25 },
      camera: {
        ...f.camera,
        visible: true,
        x: 0.72,
        y: 0.04,
        w: aspect === '16:9' ? 0.24 : 0.26,
        h: aspect === '16:9' ? 0.28 : 0.2,
      },
      title: { ...f.title, visible: false },
      logo: { ...f.logo, visible: true, x: 0.02, y: 0.04, w: 0.07 },
      prompt: { ...f.prompt, visible: true },
      layers: ['slide', 'camera', 'title', 'logo'],
    })),
  },
  {
    name: 'Discussão de caso clínico',
    // slide + câmera lateral média + título visível no topo
    frames: builtin((f, aspect) => ({
      ...f,
      mode: 'apresentacao',
      slide: { ...f.slide, visible: true, fit: 'cover', offsetX: aspect === '16:9' ? -0.14 : 0 },
      camera: {
        ...f.camera,
        visible: true,
        x: aspect === '16:9' ? 0.68 : 0.32,
        y: 0.2,
        w: 0.3,
        h: 0.44,
      },
      title: {
        ...f.title,
        visible: true,
        text: 'Discussão de caso clínico',
        x: 0.04,
        y: 0.03,
        w: 0.6,
        h: 0.14,
        fontSize: 64,
      },
      logo: { ...f.logo, visible: true, x: 0.9, y: 0.04, w: 0.07 },
      layers: ['slide', 'camera', 'title', 'logo'],
    })),
  },
  {
    name: 'Câmera em destaque',
    // câmera em tela cheia + título
    frames: builtin((f) => ({
      ...f,
      mode: 'camada_cheia',
      slide: { ...f.slide, visible: false },
      camera: { ...f.camera, visible: true, x: 0, y: 0, w: 1, h: 1 },
      title: {
        ...f.title,
        visible: true,
        text: 'Aula ao vivo',
        x: 0.06,
        y: 0.08,
        w: 0.5,
        h: 0.12,
        fontSize: 72,
      },
      logo: { ...f.logo, visible: true, x: 0.88, y: 0.05, w: 0.09 },
      layers: ['camera', 'slide', 'title', 'logo'],
    })),
  },
  {
    name: 'ECG em tela cheia',
    // Traçado sem sobreposição de câmera; preserva leitura de ondas e intervalos.
    frames: builtin((f) => ({
      ...f,
      mode: 'apresentacao',
      slide: { ...f.slide, visible: true, fit: 'contain', zoom: 1, offsetX: 0, offsetY: 0 },
      camera: { ...f.camera, visible: false },
      title: { ...f.title, visible: false },
      logo: { ...f.logo, visible: false },
      prompt: { ...f.prompt, visible: false },
      layers: ['slide', 'camera', 'title', 'logo'],
    })),
  },
  {
    name: 'Professor e ECG vertical',
    // Enquadramento independente em cada formato, sem recortar automaticamente o ECG.
    frames: builtin((f, aspect) => ({
      ...f,
      mode: 'apresentacao',
      slide: { ...f.slide, visible: true, fit: 'contain', zoom: 1, offsetX: 0, offsetY: 0 },
      camera: {
        ...f.camera,
        visible: true,
        x: aspect === '16:9' ? 0.73 : 0.24,
        y: aspect === '16:9' ? 0.67 : 0.68,
        w: aspect === '16:9' ? 0.24 : 0.52,
        h: aspect === '16:9' ? 0.28 : 0.26,
      },
      title: { ...f.title, visible: false },
      logo: { ...f.logo, visible: true, x: 0.03, y: 0.03, w: 0.08 },
      layers: ['slide', 'camera', 'title', 'logo'],
    })),
  },
]
