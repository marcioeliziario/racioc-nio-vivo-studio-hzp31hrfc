# Gate privado de licenças: implementação preparatória

## Código criado

- `pocketbase/migrations/0021_rv_identity_and_entitlements.js` no Club ou `0009_rv_identity_and_entitlements.js` no Studio cria `rv_subject_links` e `rv_entitlements`, ambas com regras PocketBase `null` para negar acesso por API de coleção a usuários comuns.
- `pocketbase/hooks/rv_access.js` registra `GET /backend/v1/rv/access`, autenticada pelo JWT do **mesmo** PocketBase. A rota **não** aceita `user_id`, `subject_id`, `organization_id` ou grants fornecidos na requisição.
- Sem vínculo canônico verificado, não existe licença presumida. Nenhuma migração cria usuários, concede direitos ou dispara cobranças.
- O hook seleciona por identidade/organização verificada; o estado mais recente de cada `product:source` prevalece, inclusive para cancelamento, suspensão e vencimento; apenas `active` e `trialing` não vencidos autorizam acesso.
- Resposta não expõe registros, CPF, e-mail, IDs ou detalhes de cobrança. Para sessão válida, pode retornar `{studio, clubProducer, includedWithClub, standaloneStudio}`. Sessão ausente = 401; indisponibilidade = 503.

## Limites desta entrega, NÃO ativar ainda

1. A rota é somente de **consulta**. Ela não protege automaticamente as rotas já existentes de projetos, uploads, cursos ou biblioteca. Exigir gate no backend em cada ação protegida antes de utilizar como segurança comercial.
2. Cada PocketBase valida apenas a sua **própria sessão local**. Isso **não** é SSO, federação nem identidade central unificada.
3. `rv_subject_links` e `rv_entitlements` ainda dependem de um **provisionador servidor-servidor confiável**. Não permitir criação direta por usuário ou por payload do cliente.
4. Não existe sincronização de revogação entre os dois backends. Enquanto não existir um serviço autoritativo, um registro desatualizado pode manter acesso indevido. Priorizar sincronização com revisão de versão, falha fechada e revogação imediata.
5. A consulta recupera até 500 registros por escopo. Evitar proliferação de versões; criar índice/uniqueness por licença autoritativa, com transações e política de lifecycle, antes de comercializar.
6. Não vincular usuários por igualdade de e-mail; exigir verificação de controle da conta nos dois serviços.
7. Os PRs atuais não tiveram validação real em PocketBase descartável. Não aplicar migrations em instância viva nem publicar preview até backup, testes de sintaxe, migração e rollback descartáveis.

## Checklist de homologação em PocketBase descartável

- Migrations sobem sem duplicar dados; rollback testado **somente** na instância descartável.
- Coleções `rv_*` negam leitura/escrita por JWT de aluno, produtor e visitante, inclusive API REST direta.
- GET sem auth responde 401; JWT inválido não autentica; usuário sem vínculo responde **todas as flags false**.
- Vínculo ausente, duplicado, com `verified_at` vazio, de outro usuário ou organização não gera acesso.
- Club ativo e verificado retorna `studio=true`, `includedWithClub=true`; Studio avulso retorna `studio=true`, `clubProducer=false`.
- Expiração, suspensão e revogação recentes prevalecem sobre grants antigos; expiração exata nega.
- Mesmo e-mail em dois backends não dá vínculo nem SSO.
- Tokens, IDs e organização enviados pelo cliente não mudam direitos.
- Simular indisponibilidade e confirmar 503 sem informações internas.
- Preservar projetos, sessões, usuários e gravações existentes; verificar compatibilidade com hooks atuais.
- Só então integrar UI e operações protegidas, com testes de autorização por endpoint.

## Estado

**Código versionado em branches; não implantado nem homologado.** Este gate é a fundação do licenciamento e não um sistema comercial pronto.
