# Pacote offline de revisão PocketBase para Raciocínio Vivo

**Não é deploy.** O comando gera arquivos apenas para revisão em diretórios que não são os caminhos executáveis do PocketBase.

## Gerar pacote

```bash
node scripts/rv-pocketbase-preflight.mjs
node scripts/rv-stage-pocketbase-review.mjs --disposable-review-only
```

O segundo comando recusa `--production`, `--deploy`, sobrescrita e ausência de arquivos. Ele cria `.rv-pocketbase-review/REVIEW_ONLY_hooks`, `REVIEW_ONLY_migrations` e `MANIFEST.json` com checksums SHA-256. A cópia dos hooks destinados ao loader recebe extensão `.pb.js`; o módulo CommonJS `rv_verified_ledger.js` do Club permanece `.js` e não é hook executável.

**Importante:** a presença de `rv_studio_gate.pb.js` no pacote de revisão NÃO autoriza ativá-lo no servidor. O gate pode negar acesso aos usuários existentes enquanto identidades e licenças não forem provisionadas.

## Homologação e proteção

1. Confirmar versão do PocketBase de cada ambiente e método real de deploy no GoSkip, inclusive diretórios de hooks e migrations.
2. Revisar o manifesto e o histórico de migrations; não aplicar migrações em banco com coleções conflitantes, nem executar rollbacks que apaguem dados.
3. Preparar uma instância PocketBase separada e descartável, com dados fictícios. Preservar separação integral entre Club e Studio.
4. **Revisar arquivos legados** antes de misturar o pacote com qualquer instalação. As pastas de origem têm outros hooks/migrations de negócio que esse empacotamento intencionalmente não copia.
5. Validar hooks com PocketBase real, taxas de erro, isolamento de usuário, revogação, backup e restauração.
6. O bridge `backend/licensing/bridgeProtocol.mjs` é **Node-only**; não migrar ao PocketBase Goja. Estabelecer ambiente separado para o serviço central, credenciais e armazenamento de nonce.
7. Executar `npm test`, lint e build no SHA candidato e CI remota antes de PR pronto para merge.
8. Somente após aprovação específica: desenhar procedimento de implantação na instância correta e testar recuperação/rollback em homologação.

## Estado

Scripts e testes adicionados, **não executados nesta rodada**. Não há evidência de carregamento pelo GoSkip nem de comunicação instalada; banco e app de produção não foram alterados. **NO-GO comercial e NO-GO para deploy.**
