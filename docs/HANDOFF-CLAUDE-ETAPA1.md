# Tarefa para Claude Code — RV Studio, etapa 1B

Repositório: https://github.com/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc
Branch de trabalho: `claude/rv-stage1-scene-editor`
Base comum: `2854f8d152ec4a78c9a2afdfe9660d302bb0cc97` (codex/rv-recording-workspace). Esta branch contém apenas este handoff além da base.
Frente Codex: `codex/rv-stage1-stabilization`; não alterá-la.

Objetivo: evoluir o editor de cenas de gravação do RV Studio, inspirado nas capacidades funcionais documentadas publicamente no KStudio (https://kstudiomembros.omarco.digital/ajuda/), com design próprio do Raciocínio Vivo. Não copiar código, assets ou interface visual proprietária.

## Implementação delimitada
1. Inspecionar `src/components/studio/SceneStudio.tsx`, `src/components/studio/StageFrame.tsx`, `src/lib/studio/scene.ts`, `src/lib/studio/builtinScenes.ts` e `src/types/studio.ts`. Registrar capacidades existentes e lacunas.
2. Implementar organização de cenas/modelos reutilizáveis: criar, nomear, duplicar, selecionar, editar e excluir com confirmação e proteção de dados, reutilizando a persistência que já existe quando apropriado; não inventar esquema remoto ou alterar regras/banco. Se persistência por projeto não for suportada, começar local com chave isolada por usuário/projeto e contratos/testes explícitos.
3. Evoluir edição de fontes existentes (slide/tela, câmera, texto, logo): seleção, ordenação, visibilidade, posição e dimensionamento, enquadramento, limites de palco e propriedades por aspecto. Manter as composições 16:9 e 9:16 independentes; permitir aplicação explícita a um ou aos dois formatos.
4. Criar testes de estado e interação, incluindo uso móvel básico, duplicação sem alias de objetos, alteração de um aspecto sem modificar o outro, falha de armazenamento, recuperação e operação durante gravação. Não duplicar o motor audiovisual; manter MediaRecorder e finalização existentes.

## Limites de concorrência
- Trabalhar preferencialmente em SceneStudio, StageFrame e módulos próprios de composição; preserve os contratos atuais de FrameConfig e SceneSources.
- Não editar Apresentacoes.tsx, presenterControl, RVDeck/RV Library, recordingFlow, useStudioRecorder ou suas suítes. Caso uma integração em Estudio.tsx seja indispensável, faça um patch mínimo e descreva o conflito potencial.
- Não fazer merge, push em main/homologação, deploy Hostinger, migrações, mudanças em produção ou incluir credenciais/arquivos de pacientes.
- Não declarar RTMP, câmera virtual ou reprodução real sem homologação.

## Aceite
Executar `pnpm vitest run`, `pnpm exec tsc --noEmit -p tsconfig.app.json`, `pnpm run build`; reportar resultados e SHA. Na base comum há uma falha histórica de teste de leitura vertical (seletor global); Codex já corrigiu-a em sua branch. Não alterar este teste na frente Claude. Descrever quais arquivos mudaram, como usar, riscos, caso de teste manual e pendências. Commit e push somente na branch Claude; entregar link da branch ou PR em rascunho para revisão, sem merge.

Prioridade: uma primeira entrega funcional pequena de cenas, não executar todas as novidades de uma vez.
