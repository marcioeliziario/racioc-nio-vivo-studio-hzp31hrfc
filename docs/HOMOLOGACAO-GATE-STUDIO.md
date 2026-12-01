# Homologação da licença Studio no PocketBase (bloqueio P0)

## Código candidato

- `pocketbase/hooks/rv_studio_gate.js`: bloqueia sem licença REST list/view/create/update/delete em projetos, slides, takes, scenes, settings e controle remoto.
- `pocketbase/hooks/rv_access.js`: consulta direitos do usuário do mesmo PocketBase.
- `pocketbase/migrations/0009_rv_identity_and_entitlements.js`: cria duas coleções privadas.
- `tests/integration/rvStudioGate.test.mjs`: mocks de eventos REST; **não provam o runtime real**.
- `npm test` em Node 22+ executa a suíte local via `test:integration`.

## Sequência em instância descartável

1. Congelar SHA do PR #3. Fazer snapshot de banco fictício, não usar banco vivo.
2. Verificar se GoSkip realmente carrega `pocketbase/hooks/*.js` como hooks no runtime, conforme o empacotamento; PocketBase padrão espera `pb_hooks/*.pb.js`. Não afirmar que o hook está ativo só por existir no repositório.
3. Aplicar a migration e confirmar acesso negado às coleções `rv_subject_links` e `rv_entitlements` por usuários comuns, incluindo acesso REST direto.
4. Criar **somente no backend administrativo descartável** contas sintéticas A, B e C; conferir todos os vínculos verificados e concessões. Não expor API de criação de entitlement ao cliente.
5. Com A (Club válido) e B (Studio avulso válido), testar LIST/VIEW/CREATE/UPDATE/DELETE de cada coleção. Confirmar que o gate não altera as regras de owner; tentar ler/editar projeto de outro usuário deve continuar a falhar.
6. C sem vínculo/sem licença, verificar 403 em todas as ações protegidas; incluir dados de sessão expirada, tentativas com `owner` modificado, token forjado e troca de organização.
7. Testar que revogação mais recente sobrepõe concessão antiga. Invalidar licença com sessão ainda autenticada e repetir REST e conexões realtime; não confiar em cache de navegador.
8. Controle remoto: testar pareamento, comandos, expiração e revogação do controlador, verificando a necessidade de direitos próprios e evitando impedir casos legítimos de dispositivo sem assinatura separada.
9. **Não coberto ainda:** downloads diretos de arquivos, URLs de thumb, realtime subscribe e endpoints customizados. Criar gates específicos e testes negativos antes de ativar licenças.
10. Validar `npm test`, `pnpm exec tsc --noEmit -p tsconfig.app.json`, `pnpm run lint` e `pnpm run build` com lockfile e CI no SHA exato.

## Gate de implantação

**NO-GO:** não mesclar `rv_studio_gate.js` na produção enquanto não houver usuários/vínculos/licenças corretamente provisionados e revogação centralizada em operação. O hook é fail-closed e bloquearia inclusive usuários legados sem grant.

A aprovação técnica exige relatório PASS/FAIL/NOT_RUN por endpoint, logs sanitizados, rollback ensaiado, smoke de Chrome/Safari e validação independente.

## Complemento de segurança desta rodada

- `pocketbase/hooks/rv_studio_files.js`: adiciona verificação de entitlement no evento `onFileDownloadRequest` para arquivos de projetos, slides e configurações. Não é um substituto para checar propriedade do registro ou para proteção de urls públicas.
- `tests/integration/rvStudioFiles.test.mjs`: testes de comportamento simulados, não homologação de arquivos em PocketBase real.
- `rv_access.js` passou a retornar 503 quando a consulta de direitos chega ao limite de 500 registros: não conceder acesso usando histórico parcial.
- **Limitações ainda bloqueantes:** `onRealtimeSubscribeRequest`, endpoints customizados e downloads com tokens de arquivo precisam de validação específica, assim como o mecanismo de provisionamento autoritativo e o estado revogado sincronizado entre Club e Studio.
- Caso especial de controle remoto: decidir e testar se controlador iPad deve herdar autorização do dono da sessão aprovada sem adquirir licença própria. O gate atual exige entitlement do usuário autenticado em todas as operações, podendo bloquear controladores legítimos.
- O diretório `pocketbase/hooks/` ainda precisa ter seu mapeamento para `pb_hooks/*.pb.js` comprovado na execução real do GoSkip ou PocketBase standalone. Arquivo versionado não comprova hook carregado.
