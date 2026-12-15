# RV Library P1.1 — conclusão integral e RVDeck P1.2 inicial

Data: 2026-12-15
Branch: `codex/studio-autoria-integrada-20261215`
SHA final: `2ab7167d38e169b7b0c25ff82822dcbfe7f7522b`

## RV Library concluída

- Miniaturas e pré-visualização de imagens e áudios pela biblioteca integrada.
- Importação de imagens e áudios pelo editor.
- Área de colagem com entrada de imagem no fluxo da biblioteca.
- Pesquisa, favoritos, filtro por categoria, curso, tema e etiquetas.
- Edição de título, descrição, categoria e etiquetas.
- Hash SHA-256, deduplicação por usuário e preservação do Blob original.
- Referência Vancouver conservadora: só inclui metadados disponíveis e não inventa autores, revista ou ano.
- Inserção do mesmo recurso em várias apresentações por `assetId`.
- Persistência das apresentações no IndexedDB para verificar referências fechadas.
- Exclusão pela interface com bloqueio quando houver referência.
- Recuperação de prévia pelo armazenamento original; recurso indisponível não altera o documento.
- Object URLs revogados no cleanup da biblioteca e quando um recurso é removido.
- Propriedades não destrutivas no objeto editorial: legenda, escala, rotação, opacidade, camada e revelação.
- Identidade bibliográfica mantém licença, permissão de reprodução e estado de revisão separados.

## RVDeck P1.2 inicial

- Módulo `src/lib/presentations/rvdeck.ts`.
- Pacote versionado com documento, recursos referenciados, MIME, IDs, hashes e dados Base64.
- Exportação verifica SHA-256 antes de incluir cada recurso.
- Importação verifica formato, versão e hash dos binários recuperados.
- Teste de round-trip preserva documento e bytes originais.

## Evidências

- Suíte local: **52 testes passaram em 8 arquivos**.
- Testes de biblioteca/editor/RVDeck: todos passaram.
- TypeScript: **PASS**.
- Build: **PASS**.
- Lint: **PASS**, com avisos preexistentes e um aviso de dependência de `assetUrls` no cleanup.
- Auditoria de produção: **nenhuma vulnerabilidade conhecida**.
- GitHub Actions: execução após o push ainda deve ser confirmada.

## Critério de aceite e limitações

O fluxo técnico de importar, visualizar, editar metadados, reutilizar, persistir, referenciar e excluir com bloqueio está coberto por código e testes. A projeção usa o documento atualizado e não recebe notas privadas.

Ainda não foi possível homologar manualmente Chrome/Safari, colagem real do clipboard, monitor externo ou recuperação através de dois perfis de navegador. O Browser pane continua recusando o launcher Skip. O áudio tem prévia individual na biblioteca; não há ainda um coordenador global de reprodução entre painel do professor e projeção, portanto essa parte fica pendente para o P1.4.

O RVDeck implementa a primeira versão técnica do pacote, ainda sem botão de exportação/importação na interface. O conteúdo Base64 aumenta o tamanho do pacote; compressão, manifesto com arquivos separados e limites contra pacotes excessivos devem ser tratados antes do uso amplo.

IndexedDB permanece local ao navegador e sujeito a limites e perda do perfil. Não há backup remoto ou deploy.

## Decisão

**GO para homologação automatizada isolada da RV Library e do núcleo RVDeck.**

**NO-GO para declarar homologação presencial completa, publicação, merge, comercialização ou uso com dados reais.**
