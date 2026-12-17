# RV Studio — Etapa 1: consolidação (17/12/2026)

Base comum: `2854f8d152ec4a78c9a2afdfe9660d302bb0cc97`, branch `codex/rv-recording-workspace`.

## Frentes independentes
- Codex: `codex/rv-stage1-stabilization` — testes e integração do fluxo apresentação, projeção, RVDeck e gravação.
- Claude: `claude/rv-stage1-scene-editor` — editor de composição de gravação. Escopo e aceites em `docs/HANDOFF-CLAUDE-ETAPA1.md` na própria branch. A tarefa está preparada, mas a sessão Claude ainda não foi acionada.

## Evidência local
- TypeScript: PASS.
- Vite build: PASS (avisos não fatais de tamanho de chunk/imports).
- Vitest: 79/79 PASS em 14 arquivos, com árvore reconstruída da base e dependências já disponíveis.
- Ajuste: o teste da leitura vertical usava seletor global e encontrava a miniatura do próximo slide, que permanece intencionalmente em 16:9. Agora verifica a área principal e confirma a miniatura separadamente. Não houve alteração no comportamento de execução.

## Homologação física a executar
Usar dados sintéticos e apresentação de teste no MacBook Air M4, 16 GB, macOS Tahoe.
1. Criar e reabrir apresentação; inserir imagens e notas; exportar e importar RVDeck.
2. Apresentar em 16:9 / leitura vertical; revelar objetos; comprovar que notas privadas não aparecem no projetor.
3. Testar segunda janela, HDMI/TV, passador Bluetooth/USB e fechamento/reabertura.
4. Gravar teste com mic/câmera por 2–5 min em cada formato, pausar/retomar e confirmar duração, áudio e arquivos.
5. Ensaiar 30 minutos em saída dupla e medir fluidez, temperatura/pressão de memória pelo sistema; não alegar benchmark até execução.
6. Simular erro de armazenamento e conferir recuperação sem perda da outra saída.
7. Avaliar Chrome e Safari; marcar funcionalidades que dependam de capacidades específicas do navegador.

Não alterar produção, DNS, autenticação, banco ou publicar sem autorização. Integrar as duas branches somente após revisão dos diffs, testes, e aceite da candidata.