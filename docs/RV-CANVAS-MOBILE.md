# RV Canvas e visualização móvel (candidata)

O documento RVDeck permanece na versão atual, sem alteração do formato nem migração de dados.

- Canvas lógico de 1920 × 1080 (16:9), renderizado com uma superfície CSS de 960 × 540 e escala uniforme. A proporção, área de conteúdo e posições dos objetos são compartilhadas entre editor, apresentação e janela de projeção.
- A projeção ocupa a janela disponível com barras de margem quando a proporção da tela é diferente. Não estica nem recorta o slide.
- A prévia no editor exibe todas as etapas para edição. A apresentação só exibe objetos revelados e mantém os espaços reservados para objetos futuros.
- As coordenadas proporcionais do layout referem-se à região de conteúdo abaixo do título. Objetos legados sem layout recebem uma grade automática; a prévia não modifica o documento. Os quatro campos de posição e tamanho podem ser editados e há uma opção de voltar ao layout automático. Coordenadas que ultrapassam a área são limitadas visualmente.
- No telefone em retrato (até 767 px), o modo automático usa leitura vertical. Há seleção manual entre os modos. A leitura não modifica o canvas da projeção ou o documento. No modo horizontal, a altura da prévia se limita à janela. A opção Tela limpa remove os painéis e oferece apenas os controles de navegação e saída dentro da área útil do navegador.
- Imagens da biblioteca local são exibidas; áudio tem controles locais, sem reprodução coordenada entre janelas. A importação atualiza a lista de recursos importados. Campos de crop e anotações ainda não são aplicados.

## Critérios de homologação manual
1. Abrir uma apresentação existente sem alterar o arquivo, redimensionar o editor e comparar a geometria.
2. Apresentar um slide com revelação incremental e conferir que as posições não mudam.
3. Abrir uma segunda janela, redimensionar para 4:3, 16:9 e retrato; verificar margens uniformes, apontador e ocultação.
4. Em celular real e iPad (Safari e Chrome), testar rotação, seleção explícita de modo, leitura e avanço. Projetar de uma janela separada, quando suportado.
5. Importar RVDeck com imagem e áudio autorizados, confirmar aparência no editor e na projeção, reabrir e exportar.
6. Verificar slides densos. Conteúdo que excede uma caixa tem rolagem e aviso local; ajustar o layout ou dividir o slide antes de projetar.

## Fora desta etapa
Controle remoto entre dispositivos/redes, sincronização global do áudio, motion avançado, vídeo, edição como arrastar/soltar, eliminação de apresentações com reconciliação da cópia IndexedDB e homologação física de displays/passadores. Nenhuma alteração na infraestrutura, banco remoto ou ramo Hostinger é necessária nesta candidata.

## Evidências da candidata (16/12/2026)
- Node 24.24, dependências do lockfile original: instalação congelada bem-sucedida.
- 66 testes Vitest em 11 arquivos; TypeScript da aplicação; build Vite; lint sem erros (avisos preexistentes).
- Chromium headless, ambiente local e autenticador sem servidor remoto: editor, modo professor, revelação sem deslocamento, popup de projeção em 16:9 e 4:3 com margens, alternância independente para leitura, upload de PNG sintético, exportação e reimportação RVDeck com imagem, retrato 390 × 844, paisagem 844 × 390 e tela limpa.
- Sem erros JavaScript não tratados no fluxo de teste. Nenhum arquivo clínico real, conta Hostinger ou PocketBase remoto foi acessado.
- Não equivale a homologação em iOS/Safari ou equipamento físico.
