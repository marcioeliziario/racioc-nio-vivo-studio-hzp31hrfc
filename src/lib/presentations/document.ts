/**
 * Modelo portátil para apresentações. O conteúdo e a apresentação audiovisual
 * existente permanecem independentes até que exista uma migração explícita.
 */
export type ReviewStatus = 'em_revisao' | 'aprovado'
export type ObjectKind = 'titulo' | 'texto' | 'pergunta' | 'quadro' | 'diagrama' | 'grafico' | 'simulacao'

export type ScientificVisualData = { type: 'edema' } | { type: 'flow'; nodes: string[] } | { type: 'curve'; xLabel: string; yLabel: string; series: { label: string; values: number[] }[] }

export interface InteractiveResourceReference {
  contract: 'rv.interactive-resource'
  version: 1
  kind: 'ecg' | 'cardio'
  resourceId: string
  title: string
  aspect: '16:9' | '9:16'
  state: unknown
  staticFallback: { kind: 'message' | 'svg' | 'poster'; label: string; payload?: string }
  educationalOnly: true
  provenance: { source: 'synthetic' | 'licensed'; license?: string; reference?: string }
}

export interface EducationalObject {
  visual?: ScientificVisualData
  interactiveResource?: InteractiveResourceReference
  assetId?: string
  assetSha256?: string
  assetCaption?: string
  assetOpacity?: number
  assetRotation?: number
  assetScale?: number
  assetLayer?: number
  layout?: { x: number; y: number; width: number; height: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number }
  annotation?: { type: 'arrow' | 'circle' | 'marker' | 'text'; x: number; y: number; width?: number; height?: number; text?: string; color?: string }
  motion?: { enter?: 'none' | 'fade' | 'rise' | 'zoom'; durationMs?: number; delayMs?: number }
  id: string
  kind: ObjectKind
  title: string
  content: string
  revealAt: number
  references: string[]
  reviewStatus: ReviewStatus
}

export interface PresentationScene {
  id: string
  title: string
  teacherNotes: string
  objects: EducationalObject[]
}

export interface PresentationDocument {
  schemaVersion: 1
  id: string
  title: string
  course: string
  module: string
  reviewStatus: ReviewStatus
  scenes: PresentationScene[]
}

export function visibleObjects(scene: PresentationScene, revealStep: number): EducationalObject[] {
  return scene.objects.filter((object) => object.revealAt <= Math.max(0, revealStep))
}

/** Cria o piloto clínico fictício com recursos interativos sintéticos v1. */
export function createLabsPilotPresentation(): PresentationDocument {
  return {
    schemaVersion: 1,
    id: 'rv-labs-pilot-v1',
    title: 'RV Labs · Ritmos e ausculta',
    course: 'Raciocínio Vivo · Demonstração dos laboratórios',
    module: 'Piloto sintético · revisão clínica pendente',
    reviewStatus: 'em_revisao',
    scenes: [
      { id: 'ecg-sinusal', title: 'Ritmo sinusal · ECG sintético', teacherNotes: 'Sinal gerado matematicamente para ensino; não interpretar como exame real.', objects: [
        { id: 'ecg-sinusal-resource', kind: 'simulacao', title: 'Ritmo sinusal', content: 'Demonstração sintética educacional.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: { contract: 'rv.interactive-resource', version: 1, kind: 'ecg', resourceId: 'pilot-ecg-sinus', title: 'Ritmo sinusal', aspect: '16:9', state: { rhythm: 'sinusal', heartRate: 72, prMs: 160, qrsMs: 90, qtMs: 380, axisDegrees: 45, amplitudeMv: 1, noiseMv: 0, speedMmPerSecond: 25, gainMmPerMv: 10, seed: 2701 }, staticFallback: { kind: 'message', label: 'Traçado sinusal sintético indisponível' }, educationalOnly: true, provenance: { source: 'synthetic' } } },
        { id: 'ecg-exercise-sinus', kind: 'pergunta', title: 'Exercício', content: 'Identifique frequência, regularidade e relação entre ondas P e QRS. Resposta orientativa: ritmo sinusal didático, FC 72 bpm.', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
      ] },
      { id: 'ecg-af', title: 'Fibrilação atrial · ECG sintético', teacherNotes: 'Morfologia e irregularidade são simplificadas e não diagnósticas.', objects: [
        { id: 'ecg-af-resource', kind: 'simulacao', title: 'Fibrilação atrial', content: 'Sinal sintético educacional.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: { contract: 'rv.interactive-resource', version: 1, kind: 'ecg', resourceId: 'pilot-ecg-af', title: 'Fibrilação atrial', aspect: '16:9', state: { rhythm: 'fibrilacao-atrial', heartRate: 104, prMs: 160, qrsMs: 90, qtMs: 380, axisDegrees: 45, amplitudeMv: 1, noiseMv: 0.02, speedMmPerSecond: 25, gainMmPerMv: 10, seed: 2702 }, staticFallback: { kind: 'message', label: 'Traçado de fibrilação sintética indisponível' }, educationalOnly: true, provenance: { source: 'synthetic' } } },
      ] },
      { id: 'ecg-av-block', title: 'Bloqueio AV · ECG sintético', teacherNotes: 'O catálogo combina padrões simplificados; subtipos requerem revisão clínica.', objects: [
        { id: 'ecg-av-resource', kind: 'simulacao', title: 'Bloqueio AV de primeiro grau', content: 'Sinal sintético educacional; revisão clínica pendente.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: { contract: 'rv.interactive-resource', version: 1, kind: 'ecg', resourceId: 'pilot-ecg-av', title: 'Bloqueio AV de primeiro grau', aspect: '16:9', state: { rhythm: 'bloqueio-av-1', heartRate: 68, prMs: 240, qrsMs: 90, qtMs: 380, axisDegrees: 45, amplitudeMv: 1, noiseMv: 0, speedMmPerSecond: 25, gainMmPerMv: 10, seed: 2703 }, staticFallback: { kind: 'message', label: 'Traçado de bloqueio AV sintético indisponível' }, educationalOnly: true, provenance: { source: 'synthetic' } } },
      ] },
      { id: 'cardio-normal', title: 'Ausculta normal · modelo sintético', teacherNotes: 'Ausculta matemática, sem áudio gravado ou equivalência acústica validada.', objects: [
        { id: 'cardio-normal-resource', kind: 'simulacao', title: 'B1 e B2 sintéticos', content: 'Representação original matemática; não é gravação clínica.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: { contract: 'rv.interactive-resource', version: 1, kind: 'cardio', resourceId: 'pilot-cardio-normal', title: 'Ausculta normal', aspect: '16:9', state: { heartRate: 72, focus: 'mitral', intensity: 0.7, sound: 'B1', seed: 2801 }, staticFallback: { kind: 'message', label: 'Representação de B1/B2 sintéticos indisponível' }, educationalOnly: true, provenance: { source: 'synthetic' } } },
      ] },
      { id: 'cardio-aortic', title: 'Estenose aórtica · modelo sintético', teacherNotes: 'Sopro matemático ilustrativo, sem gravação real ou fidelidade clínica declarada.', objects: [
        { id: 'cardio-aortic-resource', kind: 'simulacao', title: 'Sopro sintético de EAo', content: 'Representação educacional; sem uso diagnóstico.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: { contract: 'rv.interactive-resource', version: 1, kind: 'cardio', resourceId: 'pilot-cardio-ea', title: 'Sopro sintético de EAo', aspect: '16:9', state: { heartRate: 72, focus: 'aortico', intensity: 0.65, sound: 'sopro-ea', seed: 2802 }, staticFallback: { kind: 'message', label: 'Representação de sopro sintético indisponível' }, educationalOnly: true, provenance: { source: 'synthetic' } } },
        { id: 'cardio-exercise', kind: 'pergunta', title: 'Exercício de ausculta', content: 'Descreva fase e foco apresentados. Revelar: representação matemática de sopro sistólico de estenose aórtica; não equivale a ausculta real.', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
      ] },
    ],
  }
}

/** Cria uma cópia independente para evitar que a edição altere o modelo piloto. */
export function createPilotPresentation(): PresentationDocument {
  return {
    schemaVersion: 1,
    id: 'piloto-congestao-perfusao',
    title: 'Congestão e perfusão',
    course: 'Insuficiência cardíaca: da admissão à alta hospitalar',
    module: 'Raciocínio Vivo | Formação Clínica Cardiovascular · Núcleo V',
    reviewStatus: 'em_revisao',
    scenes: [
      {
        id: 'abertura',
        title: 'O que o paciente nos mostra?',
        teacherNotes: 'Apresente o caso em etapas. Este é um paciente fictício e o material está em revisão.',
        objects: [
          { id: 'caso', kind: 'quadro', title: 'Admissão', content: 'Paciente fictício, 68 anos, procura atendimento por dispneia progressiva e edema de membros inferiores.', revealAt: 0, references: [], reviewStatus: 'em_revisao' },
          { id: 'pergunta-inicial', kind: 'pergunta', title: 'Discussão', content: 'Quais achados ajudariam a reconhecer congestão e avaliar perfusão?', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
          { id: 'exame', kind: 'quadro', title: 'Exame clínico', content: 'Estertores bibasais, turgência jugular e extremidades quentes. Cenário didático fictício.', revealAt: 2, references: [], reviewStatus: 'em_revisao' },
        ],
      },
      {
        id: 'palpacao',
        title: 'O que percebemos ao palpar?',
        teacherNotes: 'Compare a recuperação do tecido após retirar o dedo. Modelo qualitativo, sem graduação clínica.',
        objects: [
          { id: 'edema-interativo', kind: 'simulacao', visual: {type:'edema'}, title: 'Palpação do edema', content: 'Compare o comportamento do tecido com e sem edema depressível.', revealAt: 0, references: [], reviewStatus: 'em_revisao' },
          { id: 'edema-reflexao', kind: 'pergunta', title: 'Interpretação', content: 'Que outros achados ajudam a interpretar o edema neste paciente?', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
        ],
      },
      {
        id: 'circulacao',
        title: 'A circulação como sistema',
        teacherNotes: 'Explore como pressões de enchimento e débito se relacionam. O diagrama é conceitual.',
        objects: [
          { id: 'diagrama', kind: 'diagrama', title: 'Percurso do sangue', content: 'Retorno venoso → coração direito → circulação pulmonar → coração esquerdo → circulação sistêmica', revealAt: 0, references: [], reviewStatus: 'em_revisao' },
          { id: 'reflexao', kind: 'pergunta', title: 'Para discutir', content: 'Que manifestações podem sugerir aumento das pressões de enchimento?', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
        ],
      },
      {
        id: 'frank-starling',
        title: 'Frank-Starling: representação conceitual',
        teacherNotes: 'A curva é uma representação didática qualitativa, sem valores para uso clínico.',
        objects: [
          { id: 'curva', kind: 'grafico', visual: { type: 'curve', xLabel: 'Enchimento ventricular', yLabel: 'Volume sistólico', series: [{label:'Maior contratilidade',values:[8,42,66,80,87,90]},{label:'Menor contratilidade',values:[4,20,35,45,50,52]}] }, title: 'Enchimento e desempenho', content: 'Representação qualitativa da relação entre enchimento ventricular e desempenho cardíaco. Não é uma ferramenta clínica validada.', revealAt: 0, references: [], reviewStatus: 'em_revisao' },
          { id: 'curva-pergunta', kind: 'pergunta', title: 'Para discutir', content: 'Por que mais enchimento nem sempre corresponde a melhor desempenho?', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
        ],
      },
      {
        id: 'perfis',
        title: 'Congestão e perfusão à beira do leito',
        teacherNotes: 'Compare os achados clínicos e discuta as limitações da classificação. Não atribua números ou referências não verificados.',
        objects: [
          { id: 'eixos', kind: 'quadro', title: 'Dois eixos', content: 'Avaliar sinais de congestão e sinais de hipoperfusão de forma integrada.', revealAt: 0, references: [], reviewStatus: 'em_revisao' },
          { id: 'debate', kind: 'pergunta', title: 'Qual é o perfil deste paciente?', content: 'Que dados adicionais você procuraria antes de concluir?', revealAt: 1, references: [], reviewStatus: 'em_revisao' },
        ],
      },
    ],
  }
}
