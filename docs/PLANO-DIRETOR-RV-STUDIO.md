# Plano Diretor do Raciocínio Vivo Studio

**Produto:** Raciocínio Vivo Studio  
**Branch de trabalho:** `codex/studio-autoria-integrada-20261215`  
**SHA auditado:** `ab4292d7a79e71f8d34a54788d1d0f74c77585b0`  
**Data da auditoria:** 2026-12-15

## Missão

O Studio é uma ferramenta privada de autoria, apresentação e produção de cursos presenciais do Raciocínio Vivo, começando pelo Curso de Insuficiência Cardíaca. O desenho deve permitir evolução futura como produto independente, sem antecipar cobrança ou operação comercial.

## Governança

- GitHub é a fonte oficial do código.
- O desenvolvimento ocorre na branch isolada acima.
- `main` e `codex/studio-cloudflare-homolog-20261214` permanecem inalteradas.
- Hostinger é alvo de homologação privada, não de publicação automática neste ciclo.
- PocketBase, migrations, dados e autenticação existentes não serão alterados sem um gate específico.
- O gravador existente é preservado; não será criado um segundo gravador.
- Dados clínicos do piloto são fictícios e materiais científicos permanecem em revisão até aprovação humana.

## Modos funcionais

1. Autoria: criação e edição do documento canônico.
2. Apresentação: tela do professor, projeção e progressão.
3. Gravação: composição com o gravador existente.
4. Pós-produção: evolução posterior para revisão e aprovação de takes.
5. Publicação: contrato futuro com RV Cursos, sem integração real neste ciclo.

## RV Presenter Control — P4

O P4 inclui o módulo `RV Presenter Control`, sobre o mesmo estado canônico do apresentador. Ele não cria um segundo motor de apresentação nem altera o documento científico para efeitos temporários.

### Entrada e configuração

- Capturar comandos de teclado de passadores USB/Bluetooth no MacBook com Chrome/Safari.
- Mapeamento configurável para avançar, voltar, revelar e ocultar.
- Ignorar atalhos quando o foco estiver em input, textarea, select, contenteditable ou outro controle interativo.
- Tela de teste pré-aula para verificar comandos recebidos e restaurar controles manuais.
- Compatibilidade com teclas padrão; dispositivos Logitech Spotlight/Spotlight 2 ficam limitados ao que o navegador e o software do fabricante expõem.

### Camada temporária de apresentação

- Apontador digital, destaque, ampliação e marcações temporárias.
- Sincronização dessas camadas com a projeção pública.
- Ocultar temporariamente a projeção sem apagar ou alterar o documento.
- Ampliação de imagem diagnóstica por transformação visual não destrutiva.
- Notas privadas permanecem fora da árvore pública.

### RV Remote

A evolução posterior terá uma interface responsiva para celular. Conexão local, autenticação da sessão, reconexão e controle de acesso dependerão de um contrato de sessão autorizado; não serão improvisados com um canal externo ou serviço adicional.

### Critérios de aceite

- Passador/teclado avança, retorna e controla revelações.
- Foco em campos não muda o slide.
- Apontador aparece na segunda tela.
- Ampliação não altera o arquivo original.
- Notas nunca aparecem na projeção.
- Offline mantém controle local; perda do canal remoto retorna aos controles do computador.

O módulo fica programado após a estabilização do editor e RVDeck. A existência deste contrato não significa que a funcionalidade esteja implementada.

| Fase | Estado auditado | Evidência | Próximo gate |
|---|---|---|---|
| P0 Disponibilização | **Parcial / não validada** | Site Hostinger anterior e builds registrados; branch atual não publicada | Homologação privada autorizada e smoke real |
| P1 Editor | **Parcial** | Editor JSON, cenas, objetos, notas, undo/redo, biblioteca e preview local | Editor visual profissional, autosave robusto e histórico |
| P2 RVDeck | **Parcial / automatizado** | Export/import versionado, hashes, limites, controles UI, Actions | Kit externo, schema formal, exemplos e pacote compacto |
| P3 Motion | **Ausente/parcial** | Revelação progressiva e simulações qualitativas | Timeline, animações declarativas e componentes científicos |
| P4 Apresentação | **Parcial** | Projeção React e notas separadas no código | Duas telas homologadas em Chrome/Safari/HDMI e áudio coordenado |
| P5 Interatividade | **Ausente** | Nenhum servidor Live implementado | Infraestrutura e contrato autoritativo autorizados |
| P6 Gravação | **Parcial / automatizada** | `useStudioRecorder`, `recordingFlow`, bridge e 16:9/9:16 testados | Homologação manual com câmera, microfone e animações |
| P7 Pós-produção | **Ausente** | Takes locais existentes, sem editor integrado | Segmentos, cortes, revisão e aprovação |
| P8 RV Cursos | **Ausente/bloqueada** | Contratos ainda não implementados | API/adaptador do RV Cursos e autorização específica |
| P9 Confiabilidade | **Parcial** | IndexedDB local, RVDeck, testes de integridade e recuperação | Autosave versionado, backup/restauração e testes offline reais |

Percentual de execução é qualitativo: fases parciais não representam funcionalidades prontas para produção.

## Ordem operacional

1. P0: preparar homologação privada sem publicar automaticamente.
2. P1/P2: consolidar editor, biblioteca e RVDeck.
3. P3/P4: timeline, motion e apresentação profissional.
4. P6: gravação integrada sem regressão.
5. P7: pós-produção.
6. P5: Live somente após avaliação de infraestrutura e custos.
7. P8: adaptadores RV Cursos quando os contratos externos existirem.

Cada ciclo exige testes automatizados, evidência funcional, documentação, commit e decisão GO/NO-GO.
