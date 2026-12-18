# Auditoria técnica EV-00 — Enfermaria Virtual RV

**Data:** 17/12/2026  
**Escopo:** auditoria técnica somente leitura, sem alterações no repositório Enfermaria Virtual RV, sem merge, deploy ou intervenção em produção.  
**Repositório-alvo:** [`marcioeliziario/Enfermaria-Virtual-RV`](https://github.com/marcioeliziario/Enfermaria-Virtual-RV)  
**Ref auditada:** `main` — `d2c6e8f2db2162bb1024f56ab7f6449d18d69e9b` (commit de 15/12/2026).  
**Contrato consultado:** [`rv.interactive-resource` v1](https://github.com/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc/blob/claude/rv-interactive-contract/docs/CONTRATO-RECURSO-INTERATIVO-RV-V1.md), implementação no commit `5768e05ac8efaefddae36ac275b3e03957d538c2`.  
**Issues consultadas:** [RV Studio #10](https://github.com/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc/issues/10) e [RV Studio #11](https://github.com/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc/issues/11), ambas abertas no momento da consulta.

## Resultado executivo

A Enfermaria Virtual é uma aplicação React 19, Vite e TypeScript com PocketBase como backend e autorização concentrada em regras de coleção e hooks/rotas server-side. O domínio já tem entidades para casos clínicos progressivos, etapas, gabaritos separados, exames, mídia protegida, submissões, curadoria, publicação versionada, turmas, matrículas, atribuições e auditoria.

O ponto de integração mais seguro não é duplicar o ECG/CardioLab na Enfermaria nem transportar runtimes ou código executável. É referenciar um descritor validado `rv.interactive-resource` a partir do contexto clínico de um exame/etapa, deixando os motores e seu ciclo de vida sob responsabilidade do RV Studio. O backend da Enfermaria deve continuar decidindo identidade, atribuição, liberação do recurso e exposição do gabarito.

**Conclusão EV-00:** inventário e proposta de EV-01 concluídos dentro do escopo observável. A documentação `RV_Arquitetura_Integrada_e_Missoes_Claude.md` não foi localizada nos diretórios autorizados; portanto, a definição da missão EV-00 foi interpretada pelo conteúdo da solicitação fornecida, e não por instruções adicionais desse documento. Não houve alteração de código, banco, branch remota ou ambiente de produção.

## 1. Arquitetura existente

### Frontend e rotas

- React 19 + Vite 8 + TypeScript 6, React Router 7, componentes shadcn/Radix e validação Zod.
- Áreas públicas de entrada/convite/redefinição de senha; área autenticada do aluno; preceptoria; administração e auditoria.
- `RotaProtegida` usa o papel retornado pela sessão para controle de navegação. O próprio código documenta corretamente que isso é conveniência visual; a autorização efetiva deve ser imposta no backend.
- `Enfermaria.tsx` e `Preceptoria.tsx` ainda apresentam partes do fluxo como “em construção”/estado vazio, enquanto existem contratos, coleções e endpoints de casos e exames. Há uma lacuna entre backend/schema disponível e fluxo de produto integrado nas telas.

### Backend

- PocketBase SDK no cliente e hooks JavaScript em `pocketbase/hooks/` para operações privilegiadas.
- Rotas próprias `/backend/v1/ev/*` para sessão, administração, casos, curadoria/publicação e leitura/upload protegido de exames.
- Migrations de esquema `0001`, `0002`, `0003` e `0012`–`0015` definem papéis, convites/auditoria, casos/etapas/gabaritos/versões, mídia/exames, turmas/matrículas/atribuições e declarações de anonimização.
- O `package.json` declara `test` como mensagem “there are no tests for this project” seguida por `exit 0`; isso não constitui suíte de testes nem validação funcional.

## 2. Contratos clínicos e fluxo de casos

Fonte principal: [`src/lib/ev/tipos.ts`](https://github.com/marcioeliziario/Enfermaria-Virtual-RV/blob/main/src/lib/ev/tipos.ts) (blob consultado: `9c014db9be6f55a7eeaa82adfd484aa986802f8e`), [`src/lib/ev/casos.ts`](https://github.com/marcioeliziario/Enfermaria-Virtual-RV/blob/main/src/lib/ev/casos.ts) e migration [`0012_ev_casos_etapas_gabaritos.js`](https://github.com/marcioeliziario/Enfermaria-Virtual-RV/blob/main/pocketbase/migrations/0012_ev_casos_etapas_gabaritos.js) (blob: `0f262ab4f74ed196e8422750c3e5d506a8a773eb).

- **Caso:** título, origem (`pratica_clinica` ou `simulacao`), especialidade/síndrome/nível, resumo/objetivos, estado (`rascunho`, `em_curadoria`, `aprovado`, `publicado`, `arquivado`), longitudinalidade e versão publicada.
- **Etapa:** ordenação e dia clínico, narrativa, JSON de dados clínicos, tipo, documento exigido, hipóteses, política de liberação e estado publicado.
- **Gabarito:** diagnóstico esperado, diferenciais, achados, erros comuns e conduta; entidade/coleção separada das narrativas, evitando depender de filtragem de campo por cliente.
- **Exame:** pode estar ligado a caso e etapa; tipos incluem ECG e exames de imagem/laboratório. Inclui descrição, interpretação de referência, achados-chave, perguntas e liberação (`oculto`, `visivel`, `apos_entrega`, `apos_revisao`).
- **Publicação:** a rota de publicação verifica curadoria para casos clínicos, exige etapas e gabaritos, congela etapas/gabaritos e grava snapshot/versionamento. Casos de prática clínica requerem curador distinto do autor e declaração de anonimização/curadoria correspondente.
- **Submissões:** existe coleção `ev_exame_respostas` com uma resposta por exame/aluno, texto, achados, respostas, estado e hash. Neste snapshot não foi localizada uma interface de estudante para consumir o caso atribuído e completar o ciclo de entrega; isso exige verificar os endpoints/telas ainda não expostos no cliente.

## 3. Persistência e mídia

- A fonte canônica dos casos, etapas, gabaritos, exames, submissões e atribuições é o PocketBase; o estado não deve ser duplicado em `localStorage` do cliente para substituir autorização ou estado clínico do servidor.
- Casos publicados têm snapshots append-only em `ev_caso_versoes`, permitindo manter a versão didática publicada.
- Dados clínicos estruturados e conteúdo do caso usam campos JSON/texto com limites definidos na migration.
- Anexos de exames e vídeos são registros de coleções sem regras públicas; arquivos são protegidos. Upload passa por rota própria com validação de tamanho/MIME e metadados; leitura requer endpoint e token de arquivo de curta duração.
- A rota de leitura do exame monta uma projeção por papel/política e omite interpretação e respostas esperadas do aluno enquanto não autorizadas.
- O SDK PocketBase é instanciado com `VITE_POCKETBASE_URL`; nenhuma credencial administrativa deve ser incorporada no cliente.

## 4. Controles de acesso e privacidade

- Papéis do servidor: `admin`, `preceptor`, `aluno`; papel e estado ativo não são autoatribuíveis pelo usuário.
- Criação de conta é por convite/fluxo server-side; contas inativas são rejeitadas em rotas relevantes.
- Regras de coleção restringem leitura/escrita de caso por autor/estado e bloqueiam escrita direta de versões, submissões, atribuições e mídia protegida.
- Hooks de curadoria/publicação controlam transições que não devem ser realizadas por PATCH do cliente. O frontend não é a fronteira de segurança.
- Alunos recebem somente casos publicados e acesso a exame condicionado a atribuição ativa individual ou matrícula ativa em turma atribuída.
- Gabaritos e respostas de perguntas são separados/filtrados no servidor. Arquivos de exames não ficam diretamente acessíveis por enumeração de IDs; token é emitido após validar autorização.
- Há trilha de auditoria para operações administrativas e eventos de acesso relevantes a exames.
- Casos de prática clínica têm salvaguarda de anonimização e declaração; a integração futura precisa continuar proibindo dados pessoais em payloads compartilhados e exemplos de teste.

## 5. Contrato `rv.interactive-resource` v1 e adequação

O contrato fornece descriptor serializável com `contract`, `version`, `kind` (`ecg`/`cardio`), `resourceId`, `title`, `aspect`, `state`, `staticFallback`, `educationalOnly: true` e `provenance`. Define runtime com `mount/getState/pause/resume/serialize/dispose`, lifecycle terminal, coordenação de áudio exclusivo e fallback durante gravação ou incompatibilidade.

A validação TypeScript atual é inicial/superficial: checa contrato/versão/tipo, campos básicos e presença de fallback/proveniência, mas ainda não valida profundamente shape/limites de `state`, enum do fallback, proveniência/licença, nem payloads específicos dos motores. O contrato diz explicitamente que não é ainda integrado ao RVDeck, ao gravador, à projeção remota ou à autorização RV Club.

Adequação ao EV:

1. Transportar somente o descriptor e metadados permitidos, nunca DOM, closures, streams, WebAudio nodes, credenciais, código executável, dados identificáveis ou gabarito.
2. Tratar `resourceId` como referência, não como fonte de autorização: o EV precisa validar usuário, publicação/atribuição, etapa e janela de liberação no servidor.
3. Ao consumidor não compatível, exibir fallback estático acessível e preservar o conteúdo importado sem executar payloads.
4. O modo de exercício/aluno deve impedir exposição antecipada de resposta/estado de avaliação tanto no descriptor quanto em respostas de endpoint, snapshots, exportações e logs.
5. Proveniência, licença, origem sintética/licenciada e revisão clínica devem ser metadados auditáveis. O marcador educacional não substitui revisão clínica nem licença.

## 6. Conflitos e dependências

### Conflitos/limites identificados

- **Não duplicar motores:** ECG Lab e CardioLab já existem em branches Studio (`claude/rv-ecg-lab` `27c21db`, `claude/rv-cardiolab` `02d5f73`) e foram integrados junto do contrato no trabalho da issue #11. A homologação registrada declara que os motores seguem únicos e que a integração em apresentação/gravação ainda está incompleta.
- **Enfermaria ≠ Studio:** o EV usa papéis, atribuições, liberação, submissões e auditoria próprias; o Studio atual usa autenticação/owner próprios e persistência local/PocketBase de autoria. Não se deve presumir SSO, mapeamento de identidade, autorização RV Club ou acesso compartilhado entre bancos.
- **Modelo de exame clínico ≠ runtime científico:** `ev_exames` representa material, arquivo e interpretação de referência; um recurso interativo tem lifecycle/estado transitório. Reutilizar um campo de arquivo ou enviar estado vivo como gabarito mistura contratos e políticas de liberação.
- **Compatibilidade e versões:** apresentação atual usa RVDeck v2 em mudanças não publicadas e em progresso, enquanto a implementação do descriptor foi escrita em branch separada; a especificação v2 do working tree reconhece integração e metadados científicos como fronteira em evolução. A EV-01 deve tratar isso como dependência versionada e coordenar com as issues #10/#11.
- **Trabalho em andamento protegido:** o checkout do Studio contém alterações locais não commitadas em `package.json`, `pnpm-lock.yaml`, `src/lib/presentations/rvdeck.ts`, `tests/rvdeck.test.ts`, além de novos `docs/RVDECK-SPEC-v2.md` e `src/lib/presentations/audioCoordinator.ts`. O worktree `rv-labs-integration-homolog` também contém modificações não commitadas na integração, relatório e testes. Nada disso foi alterado.
- **Instrução ausente:** o documento de arquitetura/missões citado não foi encontrado nos caminhos autorizados; seus critérios adicionais podem alterar prioridade ou escopo de EV-01.

### Dependências para EV-01

- Revisão e aceite do contrato compartilhado e de sua validação rigorosa.
- Definição do vínculo canônico EV–Studio: ID estável, origem, versão, licença, estado editorial/revisão e política de liberação.
- Endpoint EV server-side para resolver/reduzir descriptor conforme papel, atribuição, etapa e estado da submissão; client-side route guards não bastam.
- Fronteira autorizada entre os sistemas (identidade/SSO ou tokens de curta duração/capacidade); não usar `resourceId` como segredo ou autorização.
- Política de conteúdo: apenas casos fictícios ou material autorizado; sem dados de pacientes; revisão clínica e de licença antes de uso/publicação.
- Coordenação com RV Studio #10 e #11, incluindo RVDeck v2, apresentação, gravação, acesso remoto e testes, sem cherry-pick/merge neste trabalho de auditoria.

## 7. Lacunas de testes e validação

### Enfermaria Virtual

- Não há arquivos `tests/` ou `__tests__/` no snapshot `main`.
- `npm test` é um stub que imprime que não há testes e sai com sucesso; CI verde via esse script não prova comportamento.
- Não foram encontrados testes automatizados para permissões por papel, isolamento entre alunos/turmas, publicação/curadoria por segundo usuário, snapshots de versão, políticas de liberação, não vazamento de gabaritos, autorização/token de mídia ou anonimização.
- Também faltam testes de contrato para shapes inválidos, versões desconhecidas, limites do payload, fallback, preservação de descritor desconhecido e compatibilidade com dados existentes.
- Não foram executados build/lint/testes nem testes contra PocketBase remoto nesta auditoria read-only; a conclusão é inventário estático do código e schema disponíveis.

### RV Studio e contrato

- A issue #11 descreve integração/homologação ainda em andamento, incluindo ligação final aos objetos de apresentação/RVDeck/gravador e testes E2E; o relatório de integração declara que captura audiovisual de laboratório e persistência PocketBase permanecem por fazer.
- A suíte e resultados referidos no relatório são evidência da branch integrada naquele estado, não prova de homologação EV–Studio nem substituem testes nos worktrees com modificações atuais.
- Faltam casos de teste cruzados EV–Studio para autorização, aluno sem atribuição, recurso oculto, resposta não revelada, import/export, fallback, áudio, gravação e reconexão.
- Revisão clínica, revisão de licença e testes físicos em desktop/tablet/celular continuam pendentes conforme o relatório da issue #11.

## 8. Proposta de implementação da missão EV-01

**Objetivo:** permitir que um exame/etapa clínica use recurso científico compartilhado do RV Studio sem copiar motores, sem enfraquecer isolamento de casos e sem revelar material didático antes da liberação.

### Fase 0 — desbloquear especificação e baseline

1. Obter o arquivo `RV_Arquitetura_Integrada_e_Missoes_Claude.md` e confirmar o mandato formal de EV-00/EV-01.
2. Revalidar o SHA de `main` e a versão atual das migrations/hooks do EV antes de abrir uma branch EV-01; não rebasear nem modificar as branches de laboratório.
3. Congelar um fixture sintético sem dados pessoais, com caso/etapa/exame, usuário aluno atribuído, não atribuído e papel preceptor.

### Fase 1 — contrato de referência EV

4. Definir um schema EV versionado para referência de recurso interativo associado a exame ou etapa. Preferência por uma entidade/relacionamento próprio ligado ao exame/etapa, em vez de reutilizar o binário ou a interpretação de referência. Armazenar descriptor não executável mínimo: contrato/versão/kind/resourceId, título, proporção, fallback e proveniência/licença/revisão; estado inicial validado e limites explícitos.
5. Não copiar motor nem armazenar bundle/runtime. O Studio resolve/renderiza o recurso; o EV mantém o contexto de caso, autorização e política pedagógica.
6. Definir política de liberação e projeção server-side: omitir a referência quando oculta; devolver descriptor público mínimo quando liberado; nunca incluir gabarito, resposta esperada, chaves privadas ou estado do professor em payload do aluno.

### Fase 2 — autorização e experiência

7. Criar endpoint EV que confere sessão ativa, papel, caso publicado, atribuição/matrícula, etapa liberada e estado de entrega/revisão; auditar acesso sem conteúdo clínico desnecessário.
8. Exibir no EV link/launcher ou view autorizada para o Studio com capacidade curta, escopada ao recurso/caso/etapa e ao modo de uso; não aceitar URL arbitrária do descriptor e não tratar UUID como credencial. Se não houver integração de identidade autorizada, iniciar por export/fixture controlado e deixar acesso cross-app fechado.
9. Implementar fallback estático acessível quando contrato/versão não for suportado ou o launcher estiver indisponível.
10. Manter respostas de aluno no domínio EV e não enviar campos de resposta ao Studio; transportar apenas estado de simulação sanitizado e necessário à atividade.

### Fase 3 — testes, revisão e gate

11. Adicionar testes de schema/roundtrip/fallback e testes de autorização negativos/positivos para aluno atribuído, não atribuído, preceptor, caso não publicado, etapa oculta, antes/depois de entrega e revisão.
12. Adicionar teste de não vazamento por API: gabarito, interpretação e respostas corretas ausentes antes da política; verificações de IDs, payload grande/malformado e versão futura.
13. Verificar fluxo de áudio/lifecycle/dispose e pausa em gravação na integração Studio em branch isolada; não executar duas implementações de ECG/CardioLab.
14. Executar suíte real adicionada, typecheck, lint, build e revisão de segurança; registrar comandos e resultados. Homologar primeiro em dados sintéticos/ambiente isolado. Revisão clínica e de licenças são gates antes de qualquer publicação.

### Critério de pronto sugerido

- Recursos vinculados a exame/etapa por contrato versionado, sem código ou motor duplicado.
- Recurso invisível para usuário sem autorização e fallback seguro em cliente incompatível.
- Resposta/gabarito não chega ao cliente antes da liberação apropriada.
- Logs não armazenam payload sensível desnecessário; nenhum caso real identificável no conjunto de testes.
- Testes automatizados do EV deixam de ser stub e cobrem autorização, contratos e exposição pedagógica.
- Sem merge, deploy, mudança de produção ou publicação até revisão explícita e aprovação clínica/licenças.

## Fontes técnicas consultadas

- Enfermaria Virtual RV `main` `d2c6e8f2db2162bb1024f56ab7f6449d18d69e9b`; inventário recursivo de frontend, hooks, migrations e schemas.
- EV: `src/lib/ev/tipos.ts`, `src/lib/ev/casos.ts`, `src/lib/ev/api.ts`, `src/lib/ev/auth.tsx`, `src/components/ev/RotaProtegida.tsx`, `src/pages/EditorCaso.tsx`, `src/pages/Enfermaria.tsx`, `src/pages/VisualizarExame.tsx`, `src/pages/Preceptoria.tsx`, `src/App.tsx`.
- EV: migrations `0012_ev_casos_etapas_gabaritos.js`, `0013_ev_midia_exames.js`, `0014_ev_turmas_matriculas.js`, `0015_ev_declaracoes.js`; hooks `ev_casos_listar.js`, `ev_casos_trava.js`, `ev_caso_publicar.js`, `ev_exame_ler.js`, `ev_exame_arquivo_token.js`.
- RV Studio: contrato `docs/CONTRATO-RECURSO-INTERATIVO-RV-V1.md`, implementação `src/lib/presentations/interactiveResource.ts`, issue #10 e issue #11.
- RV Studio em andamento: `docs/RVDECK-SPEC-v2.md`; relatório `docs/RELATORIO-RV-LABS-INTEGRATION-HOMOLOG.md` do worktree de integração.
