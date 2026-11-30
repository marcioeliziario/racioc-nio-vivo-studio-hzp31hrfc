# Raciocínio Vivo Club ↔ Raciocínio Vivo Studio

## Fase 1: navegação segura, sem SSO nem cópia de arquivos

Dois aplicativos e dois backends permanecem isolados. A página `/painel/studio` no Club só é acessível pelo perfil administrativo existente. Ela oferece entrada para o Studio por uma URL HTTPS configurada em `VITE_RV_STUDIO_URL`, sem enviar identificadores de usuário, sessão, tokens, e-mails ou credenciais pela URL. O Studio continua exigindo seu próprio login. Vendas e matrículas continuam desativadas.

A URL é uma configuração **pública de frontend**, não um segredo. Deve ser a origem validada do Studio (ex.: `https://studio.exemplo.com`). Não usar endereços fornecidos pelo usuário na query string para redirecionar.

## Fase 2: contrato de vínculo (NÃO implementado)

- Club mantém `producer_id`, `course_id`, `module_id`, `lesson_id` e uma relação `studio_project_id` por organização autorizada.
- Studio mantém `studio_project_id`, `owner_id`, `take_id`, `aspect`, `duration_ms`, `bytes`, `mime_type` e status.
- Entitlement de Studio emitido exclusivamente por backend confiável do Club; nunca por papéis, IDs ou parâmetros informados diretamente pelo navegador.
- SSO por OIDC Authorization Code + PKCE, ou handoff de uso único com expiração curta validado de servidor para servidor. Não copiar JWT PocketBase entre apps, não compartilhar senha, não tratar e-mail igual como prova de identidade.
- Pareamento de `club_user_id` e `studio_user_id` só após login autenticado nos dois lados e confirmação explícita. Respeitar organizações/tenants.
- Permissões revalidadas em cada API do lado do servidor (produtor do curso, dono do projeto, licença e destinatário de vídeo).
- Revogação de vínculo e licença deve bloquear novos acessos sem apagar arquivos locais.

## Fase 3: publicação de vídeo (NÃO implementada)

A gravação atual reside em IndexedDB no navegador do Studio. **Ela não aparece automaticamente no Club nem em outros computadores.** Publicação exige seleção explícita, upload multipart/chunked com URL de upload assinada e curta, bucket privado, limite de tamanho, validação de MIME real, varredura e processamentos assíncronos. O Club só recebe `asset_id` após confirmação de armazenamento; IDs de tomadas e curso não são autorizações.

Pipeline: selecionar tomada → autorizar produtor e curso no Club → gerar upload no backend → enviar vídeo privado → confirmar checksum → transcodificar/proteger entrega → associar aula como rascunho → publicar após revisão. Nunca armazenar blob em campo público PocketBase. Tratamento de erros, retry idempotente e auditoria por operação.

## Proteções de implantação

- Sem migrações nesta fase; sem mudança de auth, emails, webhooks, pedidos, matrícula, bibliotecas ou gravador.
- Sem deploy automático nem mudança da branch `main`.
- Verificar lint, typecheck, build e teste manual com perfil admin e aluno; não confundir compilação com teste funcional.
- Não ativar SSO ou upload antes de testes de isolamento entre dois produtores, autorização, replays, exclusão/revogação e erros parciais.
