# Decisão de arquitetura da ponte Club → Studio (01/12/2026)

## Evidência observada

Ambos os arquivos `.skip.config.json` declaram `frontend-react-vite-ts-shadcn` e apontam para `src/main.tsx`. Isso **não prova** a disponibilidade de processos Node persistentes, infraestrutura para nonce store, segredo por serviço nem egress seguro na hospedagem GoSkip. A documentação oficial do PocketBase estabelece que o runtime de hooks JS é Goja, não Node.js, e o carregamento padrão usa `pb_hooks/*.pb.js`, enquanto estes repos têm `pocketbase/hooks/*.js`.

## Decisão técnica para homologação

- O GoSkip continua como frontend React/Vite. Não importar `backend/licensing/*` em `src` ou em arquivos servidos pelo Vite.
- Licenciamento deve operar em **serviço backend privado separado** com criptografia do servidor, armazenamento autoritativo, nonce replay-proof e identidade conferida por sessão verificada. Possível arquitetura: Worker de entrada + serviço backend, **somente após** validação de custo, domínio HTTPS, autenticação, egress e acesso ao PocketBase. Não declarar Cloudflare Workers/Node como implantado.
- O Club é a origem única das assinaturas. O Studio consome direitos validados; **não** dar autorização com cache de grants locais potencialmente desatualizado.
- `bridgeProtocol.mjs` é contrato Node, não implementação executável no Goja. `bridgeServer.mjs` não está montado em HTTP e `bridgeClient.mjs` não está integrado aos hooks em produção.
- Novo teste `tests/integration/serverOnlyBoundary.test.mjs` reprova dependência Node crypto / bridge secrets / módulos internos importados em `src` do frontend.
- Qualquer novo domínio/secret/instância implica autorização financeira/operacional antes da criação e homologação separada de produção.

## Gate de homologação que falta

1. Comprovar por operação no GoSkip/PocketBase qual é o deployment de `pocketbase/hooks` e a versão exata do backend real; sem pressupor suporte.
2. Escolher e comprovar runtime privado HTTPS para bridge, com secret manager e proteção contra replay distribuído; permitir **somente** o hostname esperado (não aceitar origem de URL de requisição de usuário).
3. Vincular identidade local Studio à identidade central Club com prova de posse da conta, sem sincronizar senhas nem atribuir permissões por e-mail.
4. Montar a rota Node Club, consultar ledger central e utilizar o cliente Studio em autorização real, inclusive arquivo/realtime/CRUD; o cliente nunca deve ser importado pelo Vite.
5. Testar assinatura Club→Studio, assinatura Studio avulsa, 2 assinaturas simultâneas, revogação, adulteração de HMAC, replays, expiração, timeout, queda do Club e usuários de organizações diferentes.
6. Testar PocketBase descartável com backups, restore/rollback, smoke remoto em HTTPS e CI no commit candidato.
7. Autorizar separadamente preview privado, publicação e dinheiro real.

**Estado:** contrato implementado, backend não implantado, integração ao Goja não concluída; **NO-GO comercial**.
