# RVDeck P1.2 — conclusão

Data: 2026-12-15
Branch: `codex/studio-autoria-integrada-20261215`
SHA: `13cf767384e0ee1e02fad34049ab8dc69d48de24`

## Implementado

- Exportação RVDeck falha explicitamente quando qualquer `assetId` referenciado não está disponível.
- Documento, cenas, objetos, metadados científicos, licenças, permissões e propriedades editoriais são preservados no documento do pacote.
- Validação de formato, versão, estrutura do documento, IDs, hashes, tipos de recurso e recursos referenciados na importação.
- Limites: documento de 5 MB, até 100 recursos e pacote de 50 MB.
- Falhas de JSON, Base64, integridade, duplicidade e recursos ausentes não alteram a apresentação existente.
- Importação resolve conflitos de documento com novo ID e IDs novos para cenas/objetos; recursos deduplicam pelo hash na biblioteca.
- Botões `Exportar RVDeck` e `Importar RVDeck` integrados à tela do editor.
- Round-trip preserva os bytes originais dos recursos.
- Biblioteca vazia e referência ausente têm erro explícito.

## Testes

- **53 testes passaram em 8 arquivos**.
- RVDeck: round-trip e falhas de recurso ausente/IDs duplicados.
- TypeScript: PASS.
- Build: PASS.
- Lint: PASS com avisos existentes.
- Auditoria de dependências: nenhuma vulnerabilidade conhecida.
- GitHub Actions após este push: pendente de confirmação na próxima execução.

## Limitações

- O formato atual usa JSON com Base64; a avaliação de um formato compacto com arquivos separados fica registrada para uma revisão posterior antes de pacotes grandes.
- A interface recupera recursos na biblioteca local e pode deduplicá-los; o fluxo visual de escolha de conflito de metadados ainda é automático.
- Homologação manual em Chrome/Safari e recuperação entre perfis não foi executada devido ao launcher Skip indisponível no Browser pane.
- Coordenação global de áudio entre professor e projeção foi registrada como preparação P1.4 e ainda não está concluída.

## Decisão

**GO para homologação automatizada isolada do P1.2.**

**NO-GO para publicação, merge, uso com dados reais ou homologação presencial completa.**
