# Arquitetura definitiva: Raciocínio Vivo Club e Raciocínio Vivo Studio

## Produtos e direitos comerciais

**Club** é a plataforma principal para produtores venderem e entregarem cursos, e-books, mentorias, assinaturas, arquivos digitais e outros produtos. **Studio** é o editor/gravação para produtores, disponibilizado como ferramenta dentro do Club e também como produto independente.

- Plano Club ativo para produtor habilitado **inclui** Studio, sem cobrança adicional de Studio.
- Contratação Studio avulso autoriza criação, edição, gravação local e exportação, mas **não** autoriza catálogo, checkout, vendas ou área de membros do Club.
- Aluno ou comprador de produto no Club **não** ganha Studio apenas por estar matriculado ou por possuir conta.
- Usuário pode ter ambas as concessões; não perde projetos ao migrar de Studio avulso para Club.
- Se o Club expirar, acesso ao Studio somente continua quando também existir licença Studio avulsa válida ou concessão administrativa específica.
- Períodos de avaliação, isenções, suspensões, vencimentos e revogações são estados explícitos, revalidados pelo servidor.
- Preços, limites e regras de teste/trial dependem de política comercial futura; não pressupor contratação real nem liberar auto-cadastro do Studio sem verificar licença.

## Organização técnica

1. **Identidade canônica:** um serviço de contas central emite identidade autenticada, com vínculo verificado aos usuários legados. A base de Club e a de Studio podem permanecer separadas. Nenhum app deve aceitar JWT/ID da outra base sem validação.
2. **Licenciamento central:** a API de entitlement retorna direitos com escopo `subject_id`, `organization_id`, produto, origem, status, expiração e versão de revogação. Apenas backend confiável, após verificar assinatura/isenção, é capaz de conceder direitos.
3. **Controle no backend:** Club valida permissão para criar/editar produtos e aulas; Studio valida Studio entitlement + propriedade do projeto em toda rota de projeto, biblioteca, importação e publicação. Checagem de UI é só informativa.
4. **Módulo embutido no Club:** interface Studio montada sob o shell do produtor, usando componentes reutilizáveis do motor de gravação. Proteger contra duplicação do gravador. Manter o Studio standalone como outro shell com a mesma implementação, em build separado.
5. **Studio independente:** usa identidade unificada, ou federação OIDC quando comprovada; venda e ativação de licença Studio isolada, sem criar permissões de produtor no Club.
6. **Conexão com cursos:** `club_product_id`, `club_course_id`, `module_id`, `lesson_id` mapeados a `studio_project_id`; permissões validadas por organização e dono de cada registro. Um projeto pode ser reutilizado com vinculações explícitas e regras de consentimento.
7. **Mídia:** gravações existentes são IndexedDB local por navegador. Transferência para Club exige upload opt-in, arquivo privado, validação de tamanho/formato e hash, retomada e idempotência, storage isolado, processamento seguro, associação com aula em rascunho, publicação revisada e URLs assinadas de reprodução. Sem reutilização de blob por URL pública.
8. **Ambientes:** GoSkip preview e Cloudflare alvo separados de produção. Dev e produção usam credenciais/segredos separados. Configurações públicas podem conter somente URLs HTTPS, nunca tokens.

## Fluxos esperados

**Produtor Club:** login Club → plano ativo → painel > Studio integrado → criar projeto → gravar dois formatos → salvar localmente → selecionar arquivo → upload → associar à aula em rascunho → revisar → publicar.

**Produtor Studio avulso:** login Studio → licença válida → criar projeto → gravar → salvar → exportar. Recursos de Club ficam indisponíveis. Se contratar Club depois, vincular a mesma identidade e preservar projetos.

**Aluno do Club:** login → produtos comprados → conteúdos liberados; nunca recebe permissão de Studio por matrícula.

## Fases de desenvolvimento

- Fase 0, **executada nesta branch:** contrato tipado `src/lib/integration/accessPolicy.ts` em ambos os projetos e esta especificação. A função é pura e NÃO confere autorização real.
- Fase 1: serviço de identidades e licenças, migrações idempotentes, regras de isolamento multi-organização, scripts de migração de conta legado após confirmação, testes de permissões negativos e revogação.
- Fase 2: modularizar UI/engine do Studio para uso no painel Club e no produto avulso; homologar Safari/Chrome, microfone, câmera, MediaRecorder, persistência IndexedDB e gravação parcial.
- Fase 3: integração de aula, upload e armazenamento privado, retry seguro, transcodificação e publicação.
- Fase 4: assinatura Club, Studio avulso, checkout e webhooks idempotentes, reconciliação, cancelamento, suporte; ativação somente após autorização e homologação do gateway.
- Fase 5: liberar produção progressivamente com auditoria, telemetria e plano de rollback.

## Testes obrigatórios antes de liberar

| Cenário | Resultado esperado |
|---|---|
| Produtor Club ativo, sem Studio avulso | Studio autorizado |
| Produtor Studio avulso, sem Club | Studio autorizado; Club negado |
| Aluno com curso comprado, sem licença | Studio negado |
| Ambas as licenças ativas | Studio autorizado uma vez |
| Club vencido, Studio avulso ativo | Studio permitido; Club negado |
| Ambos vencidos/revogados | Studio negado |
| Identidade ou organização diferente | Acesso cruzado negado |
| Token fabricado, URL alterada e sessão revogada | API nega |
| Studio desconectado e arquivos locais existentes | Sem perda silenciosa; exportação e reconexão conforme política |
| Upload interrompido ou duplicado | Retry idempotente, sem publicar arquivo parcial |

## Migração e mudanças antigas

PRs anteriores de simples navegação entre sites NÃO representam a experiência final e não devem ser mesclados. Eles podem servir de referência, mas a integração definitiva exige Studio no painel, identidade e licença central, e produto Studio standalone. Nenhum dado atual deve ser excluído, migrado ou reatribuído sem auditoria e backup.

**Status:** nesta rodada há contrato e arquitetura, não há autenticação integrada, upload, checkout, implantação ou testes de execução do produto. Não declarar recursos de fase 1+ como prontos.
