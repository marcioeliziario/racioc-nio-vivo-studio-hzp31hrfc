# Pré-implantação: GoSkip, PocketBase e migrações

## Evidências disponíveis em 01/12/2026

- O GitHub contém os PRs isolados de Club e Studio com scripts de migração e hooks em `pocketbase/migrations/*.js` e `pocketbase/hooks/*.js`.
- A documentação oficial do PocketBase indica `pb_hooks/*.pb.js` como diretório/padrão para hooks e `pb_migrations/*.js` para migrações (ou caminho customizado configurado na execução).
- A documentação pública do GoSkip descreve integração nativa com Supabase e exportação de código ao GitHub. **Não foi comprovado por essas fontes** que o GoSkip faça importação de volta do GitHub nem que implante `pocketbase/hooks` ou `pocketbase/migrations` num PocketBase hospedado para esses dois projetos.
- `.skip.config.json` indica projeto Vite/React, mas não informa a versão e o processo servidor do PocketBase, o destino das migrations ou o mapeamento de hooks.

## Verificação operacional mínima (somente leitura)

1. Abrir **cada projeto separadamente** no GoSkip, observar projeto/ambiente ligado (preview/produção), versão e hostname do backend, sem revelar URL que contenha token ou segredos.
2. Confirmar por logs do servidor e comando de inicialização onde estão `pb_hooks` e `pb_migrations`, a versão do PocketBase, e se há mecanismo de importação/sincronização do GitHub. Um arquivo presente no GitHub **não comprova execução**.
3. Verificar que as migrations do backend destino não foram aplicadas com nomes diferentes. Analisar esquema da instância e realizar backup testado antes de qualquer `migrate up`.
4. Rodar em checkout limpo `node scripts/rv-pocketbase-preflight.mjs --strict`: deve falhar enquanto não existir evidência de empacotamento para os caminhos padrão; a correção não é mover todos os hooks cegamente.
5. Criar instância PocketBase **descartável**, confirmar que os hooks foram efetivamente carregados e executar testes negativos com contas A e B; registrar logs sem credenciais.
6. Resolver SSO e a comunicação central Club→Studio. O Studio ainda consulta entitlements locais e não o ledger autoritativo; não habilitar comercialização.
7. Após homologação independente, propor plano de rollout e rollback com aprovação de operação separada de produção.

## Execução nesta rodada
- Script de preflight read-only criado nos PRs. **Não executou importação, deploy, migrations, acesso administrativo ao banco nem CI remota.**
- Nenhuma alteração feita no PocketBase dos aplicativos hospedados.

**Decisão: NO-GO para sincronizar com banco de produção.**
