# Contrato RVDeck

## Versão atual

`format: "rvdeck"`, `version: 1`.

O pacote JSON contém:

- `document`: PresentationDocument completo, incluindo cenas, objetos, notas, referências e propriedades editoriais;
- `assets`: recursos referenciados, cada um com `id`, `sha256`, `kind`, `mimeType`, `filename` e `dataBase64`;
- `exportedAt`.

## Regras

- Referência a recurso ausente interrompe a exportação.
- Documento máximo: 5 MB.
- Até 100 recursos.
- Pacote máximo: 50 MB.
- SHA-256 é recalculado na exportação e importação.
- IDs duplicados, recursos não referenciados, Base64 inválido, versão desconhecida e estrutura inválida são rejeitados.
- Importação cria novos IDs para apresentação, cenas e objetos; não sobrescreve documentos existentes.
- A biblioteca local deduplica binários pelo hash dentro do owner.
- Não são executados JavaScript, HTML ou SVG arbitrários do pacote.

## Limitação

A versão 1 usa Base64 em JSON. Um formato compacto com manifesto e arquivos separados deverá ser avaliado para pacotes maiores, mantendo migração explícita e compatibilidade de leitura.
