# RV Studio — Marco 1, editor de apresentações (#14)

Baseline: `a040d02258ed0769d9413fd440348238f4d68ddb` (`claude/rv-labs-integration-homolog`). Branch isolada `codex/rv-studio-editor-marco1`. Preservados os motores e branches existentes.

## Implementado
- Salvar explícito e Cmd/Ctrl+S no fluxo localStorage existente, com feedback de alterações pendentes, salvo localmente e falha. A cópia IndexedDB continua pelo fluxo de biblioteca existente, com falha separada. Aviso ao fechar/recarregar com edição não salva. O retorno para lista tenta preservar os dados.
- Inserção após seleção, reordenação por arraste e botões, duplicação com IDs novos (inclusive recurso interativo), exclusão confirmada sem remover último slide ou arquivos compartilhados. Undo/redo existentes.
- Cabeçalho do editor fixo abaixo da navegação global; menu Arquivo, barra de ferramentas acima do canvas, lista com prévias esquemáticas estáticas, biblioteca e propriedades recolhíveis, notas e objetos em seção própria. Não são miniaturas clínicas renderizadas.
- Escopo local, sem alteração de formato, motores, backend ou infra. Componente separado por chave de usuário para evitar reutilização de estado entre contas.

## Evidência
Workspace temporário reconstruído com os arquivos fonte e testes do SHA via GitHub, sem .env nem segredos; dependências instaladas com npm a partir do package.json (não foi usado lockfile pnpm original).
- npm test: 139 testes / 26 arquivos, PASS, incluindo 5 novos testes (2 operações puras, 3 UI/integração).
- TypeScript, lint e build: PASS também após o ajuste final de data-slide-id; warnings de lint e chunks/import dinâmico preexistentes.
- npm audit --audit-level=high: 0 vulnerabilidades reportadas nesta instalação temporária.
- Testes novos cobrem ordem, seleção após arraste, inserção, duplicação/exclusão/undo/redo, reabertura, falha de persistência e recuperação via Ctrl+S. Testes DOM simulados não equivalem a teste em dispositivo físico.

## QA em Chromium headless
Código verificado: `2ec36bdff9de30d37e6878caafe2f81663ad3a80`. Build temporário servido em loopback, autenticação simulada exclusivamente com usuário de teste e interceptação local de auth-refresh. Nenhum backend real ou dado de paciente utilizado.
- Criar piloto, salvar, inserir, mover por botão e arrastar com mouse, recarregar, iniciar apresentação no slide reordenado: PASS.
- Exportação/importação de RVDeck via UI em outro contexto de navegador vazio: PASS para deck sem assets externos. Ordem, notas e conteúdo preservados.
- [Desktop 1440 × 900](evidence/rv-marco1-desktop.png) e [janela 1180 × 820](evidence/rv-marco1-ipad.png) inspecionadas. A segunda é emulação de resolução, não iPad/Safari físico.
- Capturas mostram caso fictício do piloto interno e conta sintética de teste.

## Pendências
- Teste físico de toque/arraste/passador ainda NOT_RUN; propriedades no mobile são em fluxo vertical, não painéis sobrepostos; miniaturas esquemáticas, não renders fiéis. Na janela de 1180 px a navegação global existente fica comprimida e o botão Sair pode sair da área visível; notas ficam abaixo do canvas. Barra de salvamento indica estado do localStorage, não sincronização de nuvem. Navegação interna do roteador com falha de armazenamento ainda requer proteção específica.
- Roundtrip RVDeck com assets externos, segunda janela de projeção e sessão real de gravação ainda pendentes. Teste manual de recuperação e isolamento, exclusão de apresentações inteiras/limpeza de cópias antigas da biblioteca, conflitos e sincronização remota pertencem à #12.
- Catálogo de dez modelos #15 continua pós-Marco 1, conforme congelamento.
- Sem merge, deploy, infra ou revisão clínica. Candidato para revisão técnica; NO-GO para publicação até completar gates P0 e homologação real.
