# Ponte de licenças Club ↔ Studio: contrato de backend v1

## Objetivo
O Club é o único emissor de direitos comerciais. O Studio consome uma resposta autenticada, atual, originada do ledger do Club. **Não há replicação automática de `rv_entitlements`** e não se deve considerar a UI como autorização.

## Código implementado
- Ambos os repositórios: `backend/licensing/bridgeProtocol.mjs` assina e verifica mensagens HMAC SHA-256 com chave de no mínimo 32 bytes. Request contém `subjectId`, `organizationId`, `nonce`, `issuedAt`, `audience` e `action`. Resposta contém nonce e sujeito vinculados, direitos booleanos e `checkedAt`. Há proteção contra alterações e janela máxima de 60 segundos.
- Club: `backend/licensing/bridgeServer.mjs`: handler sem registro HTTP, recebe somente requisições assinadas, exige `consumeNonce` atômico e consulta `getRights` com snapshot consistente do ledger. Retorna 401/409/503 em violação ou indisponibilidade.
- Studio: `backend/licensing/bridgeClient.mjs`: consulta backend por HTTPS, sem redirects, com timeout e resposta assinada; em qualquer falha retorna **todas as permissões false**. Identidade recebida deve ser derivada exclusivamente da sessão local autenticada e vínculo canônico verificado, não de parâmetros do navegador.
- Testes de contrato: `tests/integration/bridgeProtocol.test.mjs` nos dois projetos, `bridgeServer.test.mjs` no Club e `bridgeClient.test.mjs` no Studio.

## Limites e riscos P0
1. Os módulos são **Node backend**, não PocketBase JSVM. Importação direta no frontend Vite exporia a chave; importação em hooks Goja não funciona por depender de `node:crypto`. Nenhum endpoint foi montado, nenhum segredo foi configurado e nenhum ambiente remoto foi contatado.
2. `consumeNonce` precisa usar armazenamento compartilhado e atômico (índice único + TTL) para negar replay entre múltiplas instâncias. Um Set em memória ou teste mock NÃO atende produção.
3. A chave de HMAC tem de ser provisionada por Secret Manager no servidor, com rotação planejada; nunca `VITE_*`, `.env` publicado ou logs.
4. O Club precisa fornecer `getRights` a partir de consulta de ledger em transação de leitura consistente, usando o adaptador do PocketBase ou serviço dedicado. Nenhum direito pode ser calculado a partir de payload do usuário ou tabela antiga de Studio.
5. O Studio precisa validar sessão/autenticação local, identidade canônica, papéis de produtor e isolamento por organização **antes** de chamar o bridge.
6. O bridge não substitui as regras de owner, proteção de arquivos, rotas customizadas, realtime e políticas de exportação quando a licença vencer.
7. Política de conexão sempre-online fail-closed para operações protegidas. O acesso a gravações locais anteriores precisa de política de exportação e recuperação sem vazar vídeos de outros usuários.
8. `rv_studio_gate.js` e `rv_studio_files.js` atualmente consultam `rv_entitlements` locais e **ainda não chamam esse bridge**. A autorização comercial permanece inconsistente até essa integração ser efetivada em runtime compatível.

## Plano de homologação
- Verificar se GoSkip permite Node backend separado/Worker com crypto e store transacional, e comparar com hooks PocketBase Goja. Escolher ambiente suportado e comprovado, sem credenciais de produção.
- Implantar endpoints **somente em preview privado** com URL HTTPS autorizada, Access ou autenticação equivalente e chave via secret. Nunca oferecer rota pública que grava licença.
- Testar 2 produtores e 1 aluno sintéticos: Club ativo → Studio; Studio avulso → Studio apenas; cancelamento → negado; duas assinaturas → direito mantido até última expirar; troca de organização → negado; replay e nonce → negado; serviço fora → negado.
- Testar múltiplas instâncias, timeout, rota HTTPS, HMAC alterado, clock skew, revogação após nova requisição, dados locais e recuperação de acesso.
- Rodar suíte real `npm test`, lint, TypeScript, build e CI do SHA exato; PocketBase descartável com migrações reversíveis e backup/restore.
- Somente então conectar a consulta central às operações REST/file/realtime e submeter para GO do preview e, separadamente, GO comercial.

**Estado nesta etapa: protocolo + cliente/handler + testes versionados em PRs draft; não implantados, testes automatizados Node e CI NOT_RUN; NO-GO comercial.**
