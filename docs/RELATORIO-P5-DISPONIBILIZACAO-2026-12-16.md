# RV Studio P5 — disponibilização controlada

Data: 2026-12-16

## Branches isoladas publicadas

### Presenter Control

- URL: https://github.com/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc/tree/codex/rv-presenter-control-audit
- SHA final local: `b0ed246c6368bcced9a7a20d3b0bc8161389e2ac`
- Relatório/commit de código: `b79cf6593d0672fd70a10a8f5a3c8caf139bd615`
- Relatório final: `b0ed246c6368bcced9a7a20d3b0bc8161389e2ac`
- Estado: 55 testes, TypeScript, build e lint aprovados; teste físico de duas janelas e hardware real pendentes.

### RVDeck v2

- URL: https://github.com/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc/tree/codex/rvdeck-v2-isolation
- SHA publicado: `baae99b72f311f5e273e1798d4d3ba0665fda2c7`
- Estado: detached worktree preservado; baseline v2 em ZIP, compatibilidade v1, 53 testes, TypeScript, build, lint e audit aprovados.

## Ensaio de integração

- Worktree descartável: `/Users/marcioeliziario/Documents/rv-integration-dryrun`
- Branch local: `codex/integration-dryrun-20261216`
- Commits aplicados: Presenter report, RVDeck report e RVDeck v2.
- SHA do ensaio: `7d6782e`
- Suíte: 53 testes passaram.
- TypeScript: PASS.
- Build: PASS.
- Lint: PASS com avisos existentes.
- Audit: nenhuma vulnerabilidade conhecida.

O ensaio não foi mesclado na branch integrada. Não houve conflito textual entre os commits aplicados porque o Presenter Control de código não foi aplicado ao ensaio: seu commit de código (`b79cf659`) pertence ao worktree Presenter, mas o ensaio aplicou apenas o relatório (`b0ed246`). A integração real do Presenter ainda exige aplicar o commit de código em um novo ensaio.

## Homologação manual

Não realizada em duas janelas reais, sem hardware passador disponível e com o launcher/browser pane indisponível. Nenhum resultado manual foi alegado.

## Decisão

**GO para manter branches isoladas publicadas e continuar ensaios.**  
**NO-GO para merge na branch integrada, deploy, Hostinger ou publicação.**
