# RV Studio — Etapa 1: consolidação (17/12/2026)

Base comum: `2854f8d152ec4a78c9a2afdfe9660d302bb0cc97`, branch `codex/rv-recording-workspace`.

## Frentes independentes
- Codex: `codex/rv-stage1-stabilization` — testes e integração do fluxo apresentação, projeção, RVDeck e gravação.
- Claude: `claude/rv-stage1-scene-editor` — editor de composição de gravação. Escopo e aceites em `docs/HANDOFF-CLAUDE-ETAPA1.md` na própria branch. Márcio informou ter encaminhado a tarefa ao Claude. A branch ainda contém somente o handoff na última conferência.

## Evidência local
- TypeScript: PASS.
- Vite build: PASS (avisos não fatais de tamanho de chunk/imports).
- Vitest: 84/84 PASS em 14 arquivos, com árvore reconstruída da base e dependências já disponíveis.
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
## Incremento de consolidação
- Validação prévia de todo o diretório central ZIP antes de extrair, com limites de entradas, tamanho declarado e efetivo, caminhos duplicados e contadores do manifesto.
- Novas exportações incluem SHA-256 do documento; pacotes v2 anteriores sem o campo permanecem aceitos. Isso verifica integridade, não autenticidade criptográfica do autor.
- Snapshot público preserva IDs de recursos, composição, legenda, opacidade, escala, rotação, camadas, anotações e movimento; notas do professor e referências continuam excluídas. O snapshot ainda não alimenta diretamente o gravador audiovisual.
- Cinco novos testes: ida e volta RVDeck com composição e privacidade, alteração do documento, excesso de tamanho, entradas inesperadas e compatibilidade v2 anterior. TypeScript e build aprovados localmente. Sem teste físico de câmera, microfone ou projeção.
- Código validado: `76f49e1c3c9adce19172b7c0917de62ae494de79`. Nenhum deploy executado.

## Fonte de gravação de apresentações RV (incremento 17/12)
- No Estúdio, aba Slides, escolher uma apresentação do próprio usuário neste navegador e clicar em “Usar na gravação”. O leitor de armazenamento é compartilhado com a autoria.
- Cria imagens PNG temporárias em 1920 × 1080 para cada etapa de revelação; o layout considera a cena completa. Alimenta o compositor existente nos formatos horizontal e vertical. Notas privadas e referências não entram nos quadros. O projeto e seus slides remotos permanecem intactos; a capa da gravação não é enviada ao servidor quando a fonte RV está ativa. Metadados da tomada seguem o fluxo existente.
- Fonte temporária por projeto/usuário; URLs revogadas ao trocar fonte, sair ou falhar. Limite inicial de 40 quadros e 50 milhões de pixels nas imagens originais. Não permite trocar fontes durante gravação/finalização ou com anotações do estúdio ainda presentes.
- Renderizador estático próprio: texto, imagens, diagramas em sequência textual e curvas didáticas; não é reprodução pixel a pixel do palco React. Simulação interativa, áudio incorporado, recortes, anotações de autoria e animações de entrada não são omitidos silenciosamente: a preparação é recusada com mensagem. Nesses casos usar projeção/compartilhamento de tela enquanto a fonte dinâmica é desenvolvida. Conteúdo que não cabe também é recusado para ajuste.
- 92/92 testes, 15 arquivos; TypeScript e build aprovados. Os oito testes novos incluem mock de canvas/URLs e não equivalem a gravação real. Tentativa de smoke test Chromium bloqueada porque /usr/bin/chromium não possui executável subjacente instalado. Homologação real pendente.
- Candidato de código: `0bc887ff1d054a84b85fe5ec45c622c1ffd17a63`. Sem merge e sem deploy. A branch Claude não foi modificada; na última conferência continha apenas o handoff. Revisar coexistência de alterações em Estudio.tsx antes de integrar.
