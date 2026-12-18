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
- TypeScript, lint e build: PASS na validação anterior à adição do data-slide-id (revalidar no checkout integral); warnings de lint e chunks/import dinâmico preexistentes.
- npm audit --audit-level=high: 0 vulnerabilidades reportadas nesta instalação temporária.
- Testes novos cobrem ordem, seleção após arraste, inserção, duplicação/exclusão/undo/redo, reabertura, falha de persistência e recuperação via Ctrl+S. Testes DOM simulados não equivalem a teste em dispositivo físico.

## Pendências
- Revisão visual em desktop/iPad e teste físico de toque/arraste/passador; propriedades no mobile são em fluxo vertical, não painéis sobrepostos; miniaturas esquemáticas, não renders fiéis. Barra de salvamento indica estado do localStorage, não sincronização de nuvem. Navegação interna do roteador com falha de armazenamento ainda requer proteção específica.
- Roundtrip RVDeck ordenado em perfis independentes e sessão real de projeção/gravação. Teste manual de recuperação e isolamento, exclusão de apresentações inteiras/limpeza de cópias antigas da biblioteca, conflitos e sincronização remota pertencem à #12.
- Catálogo de dez modelos #15 continua pós-Marco 1, conforme congelamento.
- Sem merge, deploy, infra ou revisão clínica. Candidato para revisão técnica; NO-GO para publicação até completar gates P0 e homologação real.
