# Especificação RVDeck v2

A extensão `.rvdeck` é um ZIP sem conteúdo executável. O pacote contém:

- `manifest.json`: versão, identificador da apresentação, lista de recursos, tamanhos e SHA-256.
- `document.json`: apresentação editável, incluindo cenas, objetos, notas, referências, visuais e estados editoriais.
- `assets/images/`, `assets/audio/` e `assets/other/`: arquivos binários incorporados.

## Integridade

O hash do manifesto é SHA-256 da serialização UTF-8 de `manifest.json` sem o campo `manifestSha256`, usando `JSON.stringify` com a ordem de propriedades produzida pelo exportador. SHA-256 verifica integridade; não prova autenticidade do autor. Assinatura de autoria fica para uma camada futura de distribuição/licenciamento.

## Importação segura

O importador rejeita JSON inválido, ZIP inválido, versões incompatíveis, caminhos absolutos, `..`, entradas excessivas, entradas acima de 25 MB, expansão acima de 50 MB, razão de compressão acima de 100, hashes inválidos, arquivos ausentes, tamanhos divergentes, IDs duplicados e recursos não referenciados. Nenhum script é executado. A biblioteca só deve ser alterada depois que todas as validações terminarem.

JSON RVDeck v1 permanece importável como formato legado. A exportação padrão é ZIP v2.

## Compatibilidade e áudio

O documento mantém IDs, referências, metadados científicos, licenças, permissões, notas, animações, visuais e dados educacionais. Estados transitórios de players não entram no pacote. A coordenação de áudio usa canais professor/projeção e `BroadcastChannel`; apenas um canal pode reproduzir por vez.

O formato é agnóstico a sistema operacional e funciona em navegadores compatíveis com Blob, Web Crypto, IndexedDB e APIs de arquivos. DRM, licenciamento comercial e assinatura não fazem parte da v2.
