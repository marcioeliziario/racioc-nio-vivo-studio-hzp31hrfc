import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { zipSync, unzipSync } from 'fflate'

const document = {
  schemaVersion: 1,
  id: 'rv-ic-modulo-1-demo',
  title: 'Módulo 1 — Avaliação clínica inicial',
  course: 'Insuficiência cardíaca: da admissão à alta hospitalar',
  module: 'Formação Clínica Cardiovascular · Núcleo V',
  reviewStatus: 'em_revisao',
  scenes: [
    { id: 'slide-1', title: 'Encontro com J.B.O.', teacherNotes: 'Caso fictício; revisão humana necessária.', objects: [{ id: 'obj-1', kind: 'quadro', title: 'Apresentação do caso', content: 'J.B.O. é um paciente fictício que procura atendimento por dispneia progressiva.', revealAt: 0, references: [], reviewStatus: 'em_revisao' }, { id: 'obj-2', kind: 'pergunta', title: 'Pergunta inicial', content: 'O que você precisa perguntar primeiro?', revealAt: 1, references: [], reviewStatus: 'em_revisao' }] },
    { id: 'slide-2', title: 'História da dispneia', teacherNotes: 'Separar história, caracterização e interpretação.', objects: [{ id: 'obj-3', kind: 'texto', title: 'Dados progressivos', content: 'Caracterizar início, evolução e impacto funcional.', revealAt: 0, references: [], reviewStatus: 'em_revisao' }] },
    { id: 'slide-3', title: 'Relação anatômica e fisiopatológica', teacherNotes: 'Diagrama conceitual.', objects: [{ id: 'obj-4', kind: 'diagrama', title: 'Fluxo conceitual', content: 'Retorno venoso → coração direito → circulação pulmonar → coração esquerdo', revealAt: 0, references: [], reviewStatus: 'em_revisao', visual: { type: 'flow', nodes: ['Retorno venoso', 'Coração direito', 'Circulação pulmonar', 'Coração esquerdo'] } }] },
    { id: 'slide-4', title: 'Curva conceitual', teacherNotes: 'Valores ilustrativos, sem validação clínica.', objects: [{ id: 'obj-5', kind: 'grafico', title: 'Enchimento e desempenho', content: 'Representação qualitativa.', revealAt: 0, references: [], reviewStatus: 'em_revisao', visual: { type: 'curve', xLabel: 'Enchimento ventricular', yLabel: 'Desempenho conceitual', series: [{ label: 'Série ilustrativa', values: [10, 35, 60, 78, 82] }] } }] },
    { id: 'slide-5', title: 'Integração do raciocínio', teacherNotes: 'Retomar hipóteses e perguntas abertas.', objects: [{ id: 'obj-6', kind: 'simulacao', title: 'Palpação representada', content: 'Modelo qualitativo de edema depressível.', revealAt: 0, references: [], reviewStatus: 'em_revisao', visual: { type: 'edema' } }] },
  ],
}

const json = value => JSON.stringify(value)
const withoutHash = { format: 'rvdeck', version: 2, exportedAt: '2026-12-16T00:00:00.000Z', documentId: document.id, assetCount: 0, totalBytes: Buffer.byteLength(json(document)), assets: [] }
const manifest = { ...withoutHash, manifestSha256: createHash('sha256').update(json(withoutHash)).digest('hex') }
const files = { 'document.json': new TextEncoder().encode(json(document)), 'manifest.json': new TextEncoder().encode(json(manifest)) }
const output = zipSync(files, { level: 6 })
const outDir = '/Users/marcioeliziario/Documents/rv-hostinger-homolog/artifacts'
mkdirSync(outDir, { recursive: true })
writeFileSync(`${outDir}/RV_IC_Modulo_1_demo.rvdeck`, output)
const reopened = unzipSync(output)
const reopenedManifest = JSON.parse(new TextDecoder().decode(reopened['manifest.json']))
const { manifestSha256, ...unsigned } = reopenedManifest
if (manifestSha256 !== createHash('sha256').update(json(unsigned)).digest('hex')) throw new Error('manifest hash failed')
if (JSON.parse(new TextDecoder().decode(reopened['document.json'])).scenes.length !== 5) throw new Error('scene count failed')
console.log(`${outDir}/RV_IC_Modulo_1_demo.rvdeck`)
console.log(`bytes=${output.length}; scenes=5; manifestSha256=${manifestSha256}`)
