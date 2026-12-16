# RV Studio — Contrato de autoria externa RVDeck v2

**Versão publicada auditada:** branch `codex/studio-hostinger-homolog-20261216`, commit `785ea1b5ac66ffbb29a3dcc0203d0ea9fac832bd`  
**URL de homologação:** https://gracious-teal-wren-32.hostingersite.com

Este documento descreve o contrato observado no código da candidata publicada. Recursos marcados como planejados não devem ser gerados por uma IA como se fossem suportados.

## 1. Formato do pacote

RVDeck v2 é um ZIP sem conteúdo executável:

```text
presentation.rvdeck
├── manifest.json
├── document.json
└── assets/
    ├── images/
    ├── audio/
    └── other/
```

`document.json` contém a apresentação editável. Cada arquivo binário referenciado pelo documento aparece em `assets/` e é descrito no manifesto.

O importador também aceita RVDeck v1 legado como JSON/Base64. A exportação v2 usa ZIP com arquivos separados.

## 2. Schema JSON do documento

O schema lógico do documento é:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["schemaVersion", "id", "title", "course", "module", "reviewStatus", "scenes"],
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {"const": 1},
    "id": {"type": "string", "minLength": 1},
    "title": {"type": "string"},
    "course": {"type": "string"},
    "module": {"type": "string"},
    "reviewStatus": {"enum": ["em_revisao", "aprovado"]},
    "scenes": {"type": "array", "minItems": 1, "items": {"$ref": "#/$defs/scene"}}
  },
  "$defs": {
    "scene": {
      "type": "object",
      "required": ["id", "title", "teacherNotes", "objects"],
      "additionalProperties": false,
      "properties": {
        "id": {"type": "string"},
        "title": {"type": "string"},
        "teacherNotes": {"type": "string"},
        "objects": {"type": "array", "items": {"$ref": "#/$defs/object"}}
      }
    },
    "object": {
      "type": "object",
      "required": ["id", "kind", "title", "content", "revealAt", "references", "reviewStatus"],
      "additionalProperties": false,
      "properties": {
        "id": {"type": "string"},
        "kind": {"enum": ["titulo", "texto", "pergunta", "quadro", "diagrama", "grafico", "simulacao"]},
        "title": {"type": "string"},
        "content": {"type": "string"},
        "revealAt": {"type": "integer", "minimum": 0, "maximum": 50},
        "references": {"type": "array", "items": {"type": "string"}},
        "reviewStatus": {"enum": ["em_revisao", "aprovado"]},
        "assetId": {"type": "string"},
        "assetSha256": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
        "assetCaption": {"type": "string"},
        "assetOpacity": {"type": "number", "minimum": 0, "maximum": 1},
        "assetRotation": {"type": "number"},
        "assetScale": {"type": "number", "exclusiveMinimum": 0, "maximum": 20},
        "assetLayer": {"type": "integer"},
        "layout": {"$ref": "#/$defs/layout"},
        "annotation": {"$ref": "#/$defs/annotation"},
        "motion": {"$ref": "#/$defs/motion"},
        "visual": {"oneOf": [{"$ref": "#/$defs/edema"}, {"$ref": "#/$defs/flow"}, {"$ref": "#/$defs/curve"}]}
      }
    },
    "layout": {
      "type": "object",
      "required": ["x", "y", "width", "height"],
      "properties": {
        "x": {"type": "number", "minimum": 0, "maximum": 1},
        "y": {"type": "number", "minimum": 0, "maximum": 1},
        "width": {"type": "number", "exclusiveMinimum": 0, "maximum": 1},
        "height": {"type": "number", "exclusiveMinimum": 0, "maximum": 1},
        "cropX": {"type": "number", "minimum": 0, "maximum": 1},
        "cropY": {"type": "number", "minimum": 0, "maximum": 1},
        "cropWidth": {"type": "number", "exclusiveMinimum": 0, "maximum": 1},
        "cropHeight": {"type": "number", "exclusiveMinimum": 0, "maximum": 1}
      }
    },
    "annotation": {
      "type": "object",
      "required": ["type", "x", "y"],
      "properties": {
        "type": {"enum": ["arrow", "circle", "marker", "text"]},
        "x": {"type": "number", "minimum": 0, "maximum": 1},
        "y": {"type": "number", "minimum": 0, "maximum": 1},
        "width": {"type": "number", "minimum": 0, "maximum": 1},
        "height": {"type": "number", "minimum": 0, "maximum": 1},
        "text": {"type": "string"},
        "color": {"type": "string"}
      }
    },
    "motion": {
      "type": "object",
      "properties": {
        "enter": {"enum": ["none", "fade", "rise", "zoom"]},
        "durationMs": {"type": "integer", "minimum": 0, "maximum": 60000},
        "delayMs": {"type": "integer", "minimum": 0, "maximum": 60000}
      }
    },
    "edema": {"type": "object", "required": ["type"], "properties": {"type": {"const": "edema"}}},
    "flow": {"type": "object", "required": ["type", "nodes"], "properties": {"type": {"const": "flow"}, "nodes": {"type": "array", "maxItems": 40, "items": {"type": "string"}}}},
    "curve": {"type": "object", "required": ["type", "xLabel", "yLabel", "series"], "properties": {"type": {"const": "curve"}, "xLabel": {"type": "string"}, "yLabel": {"type": "string"}, "series": {"type": "array", "minItems": 1, "maxItems": 6, "items": {"type": "object", "required": ["label", "values"], "properties": {"label": {"type": "string"}, "values": {"type": "array", "minItems": 2, "maxItems": 100, "items": {"type": "number", "minimum": 0, "maximum": 100}}}}}}}
  }
}
```

O importador real também rejeita IDs duplicados entre apresentação, cenas e objetos.

## 3. Schema do manifesto v2

```json
{
  "format": "rvdeck",
  "version": 2,
  "exportedAt": "2026-12-16T00:00:00.000Z",
  "documentId": "presentation-id",
  "assetCount": 1,
  "totalBytes": 12345,
  "assets": [
    {
      "id": "asset-image-1",
      "sha256": "64-hex-lowercase-characters...",
      "kind": "image",
      "mimeType": "image/png",
      "filename": "figura.png",
      "path": "assets/images/asset-image-1.png",
      "sizeBytes": 12000,
      "metadata": {}
    }
  ],
  "manifestSha256": "sha256-do-manifest-sem-este-campo"
}
```

`manifestSha256` é o SHA-256 da serialização UTF-8 de `manifest.json` sem o próprio campo `manifestSha256`, usando a ordem de propriedades gerada pelo exportador.

## 4. Limites e segurança

- Pacote máximo: 50 MB.
- Documento máximo: 5 MB.
- Até 100 recursos.
- Cada entrada máxima: 25 MB.
- Até 205 entradas ZIP.
- Razão de expansão máxima: 100x.
- Paths absolutos, `\`, `..` e componentes vazios são rejeitados.
- Recursos não referenciados são rejeitados.
- IDs duplicados e hashes duplicados entre recursos são rejeitados.
- JSON/Base64 v1 continua importável.
- Nenhum JavaScript, HTML ou SVG importado é executado pelo contrato.

## 5. Tipos de objeto suportados

| Tipo | Uso efetivamente suportado |
|---|---|
| `titulo` | Texto de título no documento; renderização especializada é limitada. |
| `texto` | Texto livre em `content`. |
| `pergunta` | Texto de pergunta; não há RV Live embutido nesta versão. |
| `quadro` | Bloco textual ou vínculo visual a recurso. |
| `diagrama` | Fluxo linear usando `visual.type = "flow"` e `nodes`. |
| `grafico` | Curvas estruturadas com escala ilustrativa de 0 a 100 e tabela acessível. |
| `simulacao` | Simulação qualitativa de edema com `visual.type = "edema"`. |

### Propriedades editoriais

- `revealAt`: etapa de revelação progressiva.
- `references`: strings de referências; não são automaticamente validadas como bibliografia.
- `reviewStatus`: `em_revisao` ou `aprovado`.
- `assetId`/`assetSha256`: vínculo com recurso da RV Library.
- `assetCaption`, opacidade, rotação, escala e camada.
- `layout`: coordenadas proporcionais 0–1 e campos de crop não destrutivo.
- `annotation`: seta, círculo, marcador ou texto como camada futura/independente.
- `motion`: entrada declarativa limitada a `none`, `fade`, `rise`, `zoom`, duração e atraso.

## 6. Multimídia

### Imagens

Use PNG, JPEG, WebP ou GIF com MIME correto e bytes compatíveis. Incorpore cada arquivo em `assets/images/` e referencie pelo `assetId`. O original é preservado na biblioteca; layout, crop, anotações e transformação não devem substituir o arquivo.

### Áudio

O contrato RVDeck aceita recursos `audio` com MIME compatível com o navegador, incorporados em `assets/audio/`. A versão publicada possui prévia local de áudio, mas a coordenação global professor/projeção ainda não está concluída.

### Vídeo

**Não suportado pelo importador atual.** Não gere `kind: "video"` esperando funcionamento.

### SVG

**Não suportado como recurso executável/importado.** Não inclua SVG arbitrário. Gráficos e diagramas devem usar os objetos estruturados `curve` e `flow`.

### Gráficos

Use `visual.type = "curve"`, `xLabel`, `yLabel` e séries com valores normalizados de 0 a 100. Esses números são ilustrativos e não devem ser apresentados como medições clínicas.

### Simulações

Use `visual.type = "edema"` em objeto `kind: "simulacao"`. É uma representação qualitativa e não reproduz palpação física nem constitui simulação clínica validada.

## 7. O que é implementado vs planejado

### Implementado/validado automaticamente

- Documento JSON v1 compatível.
- ZIP RVDeck v2.
- Importação legada v1.
- Manifesto e hashes.
- Imagens e áudios na biblioteca local.
- Gráficos de curva, diagramas lineares e simulação de edema.
- Notas privadas no documento e projeção derivada sem notas.
- Revelação progressiva por etapas.
- Layout proporcional e propriedades editoriais no contrato.
- Presenter Control em branch de desenvolvimento: teclado, reveal, overlays, ocultação e configuração básica.

### Parcialmente implementado

- Anotações e motion têm contrato e controles iniciais, mas não formam ainda uma timeline completa.
- Projeção independente funciona como janela React, mas homologação manual em duas telas ainda está pendente.
- Áudio local existe; coordenação única entre professor e projeção ainda precisa de integração nos players.
- Biblioteca local usa IndexedDB; não há sincronização remota nem backup automático.

### Não suportado na versão publicada

- Vídeos incorporados.
- SVG arbitrário ou HTML/CSS/JavaScript executável importado.
- Timeline completa, transições avançadas e animações sincronizadas.
- RV Live, perguntas em tempo real e Analytics.
- Pós-produção de vídeo.
- Publicação em RV Cursos.
- RV Remote de celular na versão publicada.

## 8. Exemplo completo válido

O exemplo abaixo usa apenas os tipos estruturais suportados e dados fictícios:

```json
{
  "schemaVersion": 1,
  "id": "rv-ic-modulo-1-demo",
  "title": "Módulo 1 — Avaliação clínica inicial",
  "course": "Insuficiência cardíaca: da admissão à alta hospitalar",
  "module": "Formação Clínica Cardiovascular · Núcleo V",
  "reviewStatus": "em_revisao",
  "scenes": [
    {
      "id": "slide-1",
      "title": "Encontro com J.B.O.",
      "teacherNotes": "Caso inteiramente fictício. Confirmar conteúdo científico antes do uso.",
      "objects": [
        {
          "id": "obj-1",
          "kind": "quadro",
          "title": "Apresentação do caso",
          "content": "J.B.O. é um paciente fictício que procura atendimento por dispneia progressiva.",
          "revealAt": 0,
          "references": [],
          "reviewStatus": "em_revisao",
          "layout": {"x": 0.08, "y": 0.12, "width": 0.84, "height": 0.24},
          "motion": {"enter": "fade", "durationMs": 500, "delayMs": 0}
        },
        {
          "id": "obj-2",
          "kind": "pergunta",
          "title": "Pergunta inicial",
          "content": "O que você precisa perguntar primeiro para organizar o raciocínio clínico?",
          "revealAt": 1,
          "references": [],
          "reviewStatus": "em_revisao",
          "annotation": {"type": "marker", "x": 0.12, "y": 0.48, "color": "#B47B65"}
        }
      ]
    },
    {
      "id": "slide-2",
      "title": "História da dispneia",
      "teacherNotes": "Use a revelação para separar história, caracterização e interpretação.",
      "objects": [
        {
          "id": "obj-3",
          "kind": "texto",
          "title": "Dados progressivos",
          "content": "A dispneia deve ser caracterizada por início, evolução, fatores associados e impacto funcional.",
          "revealAt": 0,
          "references": [],
          "reviewStatus": "em_revisao"
        },
        {
          "id": "obj-4",
          "kind": "pergunta",
          "title": "Raciocínio",
          "content": "Quais respostas mudariam sua próxima pergunta?",
          "revealAt": 1,
          "references": [],
          "reviewStatus": "em_revisao"
        }
      ]
    },
    {
      "id": "slide-3",
      "title": "Relação anatômica e fisiopatológica",
      "teacherNotes": "Diagrama conceitual, sem pretensão de representar medidas fisiológicas.",
      "objects": [
        {
          "id": "obj-5",
          "kind": "diagrama",
          "title": "Fluxo conceitual",
          "content": "Retorno venoso → coração direito → circulação pulmonar → coração esquerdo",
          "revealAt": 0,
          "references": [],
          "reviewStatus": "em_revisao",
          "visual": {"type": "flow", "nodes": ["Retorno venoso", "Coração direito", "Circulação pulmonar", "Coração esquerdo"]}
        }
      ]
    },
    {
      "id": "slide-4",
      "title": "Curva conceitual",
      "teacherNotes": "Os valores são normalizados e ilustrativos; não representam dados clínicos.",
      "objects": [
        {
          "id": "obj-6",
          "kind": "grafico",
          "title": "Enchimento e desempenho",
          "content": "Representação qualitativa sem validação clínica.",
          "revealAt": 0,
          "references": [],
          "reviewStatus": "em_revisao",
          "visual": {
            "type": "curve",
            "xLabel": "Enchimento ventricular",
            "yLabel": "Desempenho conceitual",
            "series": [{"label": "Série ilustrativa", "values": [10, 35, 60, 78, 82]}]
          }
        }
      ]
    },
    {
      "id": "slide-5",
      "title": "Integração do raciocínio",
      "teacherNotes": "Encerrar retomando dados, hipóteses e perguntas ainda abertas.",
      "objects": [
        {
          "id": "obj-7",
          "kind": "simulacao",
          "title": "Palpação representada",
          "content": "Modelo qualitativo de edema depressível. Não reproduz palpação física.",
          "revealAt": 0,
          "references": [],
          "reviewStatus": "em_revisao",
          "visual": {"type": "edema"}
        }
      ]
    }
  ]
}
```

## 9. Instruções para uma IA externa

1. Gere um objeto `PresentationDocument` conforme o schema acima.
2. Use IDs únicos globalmente dentro do documento; não reutilize o `id` da apresentação como cena ou objeto.
3. Use apenas os valores enumerados de `kind`, `reviewStatus`, `visual.type` e `motion.enter`.
4. Mantenha `revealAt` como inteiro de 0 a 50.
5. Não inclua JavaScript, HTML, CSS executável, handlers, scripts, URLs para execução ou SVG arbitrário.
6. Para imagens e áudios, gere entradas no manifesto e arquivos separados no ZIP. O `assetId` do objeto deve corresponder exatamente ao `id` do manifesto.
7. Calcule SHA-256 dos bytes originais, em hexadecimal minúsculo.
8. Use paths relativos e seguros, por exemplo `assets/images/asset-id.png`.
9. Não inclua recursos que não sejam referenciados pelo documento.
10. Não invente referências, autores, DOI, PMID, licença ou permissão de reprodução. Omitir é melhor que preencher com informação falsa.
11. Marque material clínico como `em_revisao` até aprovação humana.
12. Ao exportar v2, escreva `document.json`, `manifest.json` e os binários em um ZIP. O hash do manifesto deve ser calculado antes de adicionar `manifestSha256`.
13. Ao importar, trate falhas como transacionais: não altere a biblioteca ou o documento até validar todo o pacote.
14. Não gere vídeos ou SVG esperando suporte: esses recursos precisam ser convertidos para formatos e objetos suportados ou explicitamente marcados como não suportados.

## 10. Arquivo demonstrativo

O arquivo `.rvdeck` binário é entregue separadamente nesta resposta. Ele contém a apresentação de cinco cenas acima, sem dados reais, e deve ser validado pelo importador atual antes de uso.
