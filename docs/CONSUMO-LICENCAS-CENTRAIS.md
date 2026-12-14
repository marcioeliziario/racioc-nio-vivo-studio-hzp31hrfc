# Integração de licenças Studio com a fonte autoritativa do Club

## Decisão técnica

O redutor de eventos e o ledger de assinaturas são implementados **somente no backend do Club** nesta fase, em `backend/licensing/subscriptionTransition.mjs` e migração `0022_rv_subscription_ledger.js` (PR #2 do Club). Isso **não** significa que o frontend Club seja confiável: um backend hospedado e autenticado deve ser responsável pela verificação e gravação dos eventos.

O Studio é um consumidor de direitos. Ele nunca deve aceitar um `studio=true`, `clubProducer=true` ou lista de grants enviados pelo navegador. A licença de Studio avulso permite somente Studio. A licença de produtor Club válido inclui Studio. Identificação de produtor vem do serviço de identidade, não da matrícula como aluno.

## Contrato futuro entre servidores

Consulta de entitlement com canal autenticado e proteção de replay, sem token administrativo no frontend; resposta de autorização por `subjectId` e organização vinculados, com `version` e validade curta. O serviço autoritativo usa todas as assinaturas vigentes de cada produto, com referência individual e histórico consistente. Uma assinatura cancelada não deve apagar direito de outra assinatura ativa.

Se o serviço central estiver indisponível, negar operações novas protegidas. A política de acesso offline e exportação de arquivos já gravados deve ser definida sem expor os dados de terceiros e sem apagar vídeos locais.

## Bloqueios atuais

1. Os hooks locais `rv_access.js`, `rv_studio_gate.js` e `rv_studio_files.js` ainda usam `rv_entitlements` como **cópia local**. Não utilizam o ledger central nem possuem sincronização autoritativa; portanto não estão preparados para cobrança real nem para revogação imediata.
2. A lógica por `product:source` dos hooks locais precisa ser substituída por validação por `provider + subscription_ref` e projeção agregada, para suportar múltiplas assinaturas sem permitir replay ou perda de direito.
3. Não ativar os hooks em produção enquanto o serviço central não estiver funcional e as contas atuais não estiverem vinculadas explicitamente.
4. Testes de PocketBase JSVM, permissão de arquivos, realtime, controle remoto por iPad, backup/restauração, SSO e homologação de pagamento sandbox seguem pendentes.

## Teste obrigatório de integração

Criar duas contas produtoras independentes e uma conta aluno, além de duas assinaturas sintéticas para um produtor. Verificar inclusão Club→Studio, Studio avulso, migração Studio→Club com projetos preservados, cancelamento de uma das duas assinaturas, falha parcial da sincronização, expiração, retomada, reembolso, webhook duplicado e tentativa de usar identidade de outro produtor.

Nenhum checkout, webhook real ou autorização de produção foi ativado nesta etapa.
