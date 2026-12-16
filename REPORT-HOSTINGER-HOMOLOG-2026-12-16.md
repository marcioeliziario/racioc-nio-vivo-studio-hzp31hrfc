# Homologação Hostinger — RV Studio

Data: 2026-12-16

## Publicação

- URL: https://gracious-teal-wren-32.hostingersite.com
- Branch publicada: `codex/studio-hostinger-homolog-20261216`
- Commit publicado: `a3e2b61e1cbe3d7300d7360c582796a94ebcad62`
- Build Hostinger: `01a27f8b-4695-7e08-8854-155357762785`
- Estado: completed
- Node.js: 22
- Build: Vite / `npm run build` / `dist`

## Rollback

Antes da publicação, o domínio apontava para:

- Branch: `codex/studio-cloudflare-homolog-20261214`
- Commit: `a90d0fc0bd53e24ce5d96d1253430a3f9fd83d3a`
- Build anterior: `01a276e8-5b33-7fae-ab73-1fa3945e684f`

O rollback deve ser feito no hPanel/integração Git da própria hospedagem restaurando essa branch/commit anterior, sem alterar DNS ou outros domínios. A branch e o commit antigos continuam preservados no GitHub. Não foi necessário executar rollback.

## Evidências pós-deploy

- `/entrar`: HTTP 200 e redirecionamento autenticado para `/biblioteca`.
- `/apresentacoes`: navegação respondeu e carregou a aplicação.
- HTTPS ativo e CDN preservado.
- PocketBase/Skip auth-refresh respondeu 200.
- Dados remotos existentes foram consultados; nenhuma migration ou coleção foi alterada.
- Assets remotos existentes responderam 200.

## Validação local da candidata

- 55 testes passaram em 9 arquivos.
- TypeScript: PASS.
- Build: PASS.
- Lint: PASS com avisos existentes.
- Auditoria de produção: nenhuma vulnerabilidade conhecida.

## Limitações

- O deploy Hostinger reportou 4 vulnerabilidades no build anterior do site; a auditoria local da candidata não encontrou vulnerabilidades de produção. Isso deve ser acompanhado na próxima execução do painel.
- O Browser pane mostrou a aplicação e as rotas, mas não permitiu concluir o fluxo autenticado completo de criação, importação RVDeck, projeção em duas janelas ou hardware iPad/passador.
- A mensagem pública do Skip `api.goskip.dev/v1/projects/config/public` falhou durante a navegação, embora auth-refresh, dados PocketBase e assets tenham respondido.
- A apresentação clínica demonstrativa J.B.O. não foi criada porque o arquivo editorial não estava disponível no checkout e não foram inventados dados clínicos.
- RV Remote pelo iPad, áudio coordenado entre professor/projeção e homologação manual de duas telas permanecem pendentes.

## Escopo de segurança

Não foram alterados DNS, PocketBase, Portal, outros domínios, main ou contratos de hospedagem. A implantação substituiu apenas o conteúdo do domínio autorizado, conforme autorização expressa.
