# Frente 1 — RV Presenter Control

- Worktree: `/Users/marcioeliziario/Documents/rv-presenter-control-worktree`
- Branch: `codex/rv-presenter-control-audit`
- SHA: `b79cf6593d0672fd70a10a8f5a3c8caf139bd615`
- Estado: commit local, ainda não integrado/pushado.

## Implementado

- Reducer de comandos `next`, `previous`, `reveal`, `hide`, `clear-overlay`.
- Mapeamento padrão e configurável de teclas.
- Listener somente durante modo apresentação.
- Bloqueio de comandos em input, textarea, select, button, contenteditable e textbox.
- Avanço, retorno e revelação progressiva pelo mesmo estado canônico.
- Apontador por movimento na tela do professor.
- Overlay temporário sincronizado por portal na projeção.
- Ocultação temporária da projeção.
- Limpeza de overlays.
- Tela simples de teste/configuração de teclas.
- Notas continuam fora da árvore pública.
- Controles manuais continuam disponíveis.

## Validação

- 55 testes passaram em 9 arquivos no worktree isolado.
- TypeScript passou.
- Build passou.
- Lint passou com avisos existentes.
- Teste manual real em duas janelas ficou pendente: o Browser pane/launcher não foi usado com sucesso.
- RV Remote não foi incluído.
