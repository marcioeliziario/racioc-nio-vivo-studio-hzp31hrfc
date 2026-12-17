# Missão 2 — integração e homologação dos laboratórios
Continuação da issue #10. Responsável técnico: Claude. Direção clínica: Márcio. GPT Chat: especificações e revisão científica.
Branch de trabalho já criada: claude/rv-labs-integration-homolog, baseada em Studio 1C 49cfbb258644c470475cbb533b17696374fe74c6.
Fontes preservadas:
- claude/rv-ecg-lab: 27c21db07a5d234682b61b6467f085c90f294cb4
- claude/rv-cardiolab: 02d5f73593a8f76bdb378234bcd5729b1f0803ff
- claude/rv-interactive-contract: 5768e05ac8efaefddae36ac275b3e03957d538c2

## A. Reconciliação
- [ ] Confirmar refs e ancestralidade; inspecionar diffs e dependências antes de integrar. O contrato pode já conter os motores: evitar duplicação. Preservar branches originais e worktrees; sem force push.
- [ ] Inventariar funcionalidades RVDeck v2, Presenter Control, biblioteca e gravação nas demais branches; integrar apenas mudanças necessárias e compatíveis, sem regressões. Documentar escolhas e conflitos.
- [ ] Abrir PRs draft de revisão quando permitido; se bloqueado, registrar links de comparação e comandos pendentes, sem contornar permissões.
## B. Integração funcional
- [ ] Registro de recursos ECG/Cardio com contrato v1, estado validado, migração, lifecycle e fallback. Inserir, selecionar, editar, duplicar, mover, redimensionar e excluir na cena. Manter 16:9 e 9:16 independentes.
- [ ] RVDeck v2: roundtrip de recursos, parâmetros, seed, assets e metadados; importação transacional, validação de versões, hashes, limites e compatibilidade com decks antigos.
- [ ] Apresentação: controles do professor, projeção limpa, sincronização com controle remoto, teclado e toque; sem vazamento de respostas de exercícios.
- [ ] Gravação: capturar visual e áudio efetivamente no pipeline, relógio comum, pausa/retomada/finalização, evitar áudio duplicado; não confundir renderização em DOM com captura de vídeo.
- [ ] Persistência por usuário/projeto, PocketBase e fallback local, reconexão, conflitos, autorização e isolamento. RV Club: preparar contrato de acesso, sem alterar produção.
## C. Qualidade científica e materiais originais
- [ ] ECG: manter FC sinusal normal didática 50–100 bpm; validar escalas, intervalos, relações de derivações, ritmos e limites. Catálogo versionado com referências e casos de teste; revisão clínica pendente.
- [ ] Cardio: sincronizar ECG, fonocardiograma, fases mecânicas e áudio; preparar extensões para curvas de pressão, movimento valvar e focos. Não afirmar fidelidade acústica sem validação.
- [ ] Márcio possui Heart_Sounds.rar e Heart_Sounds(1).zip, ainda não disponibilizados ao workspace Claude. Solicitar caminho local autorizado; também localizar Simulador de ECG.exe e relatório HTML. Preservar originais, hashes, análise estática, inventário DXR/CXT/Lingo, mídia, autoria/licenças; não executar binários fora de isolamento nem publicar arquivos proprietários no GitHub. Separar referência funcional de reutilização licenciada. Não bloquear integração pela ausência dos arquivos.
## D. Demonstração e homologação
- [ ] Criar deck piloto com ECG sinusal, FA, bloqueio AV, ausculta normal e sopro de EAo; incluir modo exercício e aviso de simulação. Sem dados de pacientes.
- [ ] Testes unitários, integração e E2E: roundtrip, edição, projeção, gravação audiovisual, controle remoto, falhas e reconexão. Rodar suíte completa, TypeScript, lint, build, audit; registrar comandos, resultados e warnings.
- [ ] Matriz desktop/iPad/iPhone/Android, teclado e controle Bluetooth/USB; distinguir testes reais, emulação e pendentes.
- [ ] Preparar plano de homologação Hostinger isolada, configuração sem segredos, rollback e checklist clínico. Não fazer deploy, merge na principal, alterações DNS ou banco de produção sem autorização específica.
## Entrega
Atualizar issue com SHAs, PRs ou comparações, evidências, screenshots, limitações e checklist. Commits pequenos na branch autorizada. Avançar em tarefas independentes; não declarar validação clínica ou testes não executados como concluídos.