# Conflito RVDeck e P4 Presenter Control — relatório

## Baseline original

- Branch integrada antes dos worktrees: `codex/studio-autoria-integrada-20261215`
- SHA: `a770231e18eca89a48278309723981c0bb7cbe50`
- Alterações não commitadas encontradas no checkout compartilhado: `package.json`, `pnpm-lock.yaml`, `src/lib/presentations/rvdeck.ts`, `tests/rvdeck.test.ts`, `docs/RVDECK-SPEC-v2.md` e `src/lib/presentations/audioCoordinator.ts`.
- O código local muda o exportador para RVDeck v2 ZIP com `fflate`; os testes locais também foram parcialmente adaptados para ZIP. Portanto, era um trabalho de v2 em progresso, não um diff descartável.

## Isolamento

O diff foi preservado em `/Users/marcioeliziario/Documents/rvdeck-v2-isolation`, sem sobrescrever o worktree do outro agente. O Presenter foi analisado em `/Users/marcioeliziario/Documents/rv-presenter-control-worktree`, derivado do SHA integrado limpo.

## RVDeck

- O v2 ZIP contém `manifest.json`, `document.json` e arquivos em `assets/`.
- O v2 preserva hashes, metadados, tamanhos, paths seguros, limites, ratio de compressão e leitura legada v1.
- O baseline v2 isolado ainda falha: os testes foram parcialmente atualizados, mas esperam JSON/Base64 em um cenário; outro caminho não encontra as entradas ZIP esperadas. É necessário concluir o alinhamento dos testes e da implementação antes de integrar.
- Não houve merge nem alteração do worktree original.

## Presenter Control

Foi criado no worktree separado um primeiro controlador puro com:

- comandos next/previous/reveal/hide/clear-overlay;
- mapeamento padrão de teclas e mapeamento customizado;
- bloqueio por foco em input/textarea/select/button/contenteditable/role textbox;
- reducer para cenas, revelações, ocultação e overlays temporários;
- overlays não fazem parte do documento canônico;
- 2 testes do controlador passaram junto da suíte existente: 55 testes em 9 arquivos.

Esse código ainda não foi enviado à branch integrada. A implementação de UI, projeção, passador real, teste pré-aula e RV Remote ainda não foi feita.

## Decisão

**RVDeck v2: NO-GO para integração até a suíte isolada ficar verde.**  
**Presenter Control: GO para continuar desenvolvimento no worktree isolado; NO-GO para merge ou homologação presencial.**

Não houve deploy, merge, alteração de infraestrutura, main ou branch Hostinger.
