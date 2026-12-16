# Frente 2 — RVDeck v2

- Worktree: `/Users/marcioeliziario/Documents/rvdeck-v2-isolation`
- Branch de análise: detached no baseline `a770231`; commit local: `b520ebb0efc78e259fb28884a58cd0c9abb2ffbd`
- Estado: baseline isolado aprovado localmente; ainda não integrado/pushado.

## Implementado/preservado

- ZIP v2 com `manifest.json`, `document.json` e arquivos separados em `assets/`.
- SHA-256 de cada recurso e hash do manifesto.
- Metadados científicos preservados.
- Limites de tamanho, entradas, expansão e razão de compressão.
- Path traversal e entradas inválidas rejeitados.
- Recursos ausentes, IDs duplicados, hashes inválidos e tamanhos divergentes rejeitados.
- Compatibilidade de leitura com JSON/Base64 v1.
- Testes atualizados para v2 ZIP sem remover o cenário legado.
- `fflate` atualizado para `0.8.3` por vulnerabilidade moderada do `0.8.2`.
- `audioCoordinator.ts` preservado como preparação para exclusão de reprodução simultânea.

## Validação

- 53 testes passaram em 8 arquivos.
- TypeScript passou.
- Build passou.
- Lint passou com avisos existentes.
- `pnpm audit --prod`: nenhuma vulnerabilidade conhecida.

## Risco residual

Ainda é necessário revisar a política de integração do v2 na branch integrada, executar Actions nessa branch candidata e validar migração/compatibilidade com pacotes v1 reais antes de qualquer merge.
