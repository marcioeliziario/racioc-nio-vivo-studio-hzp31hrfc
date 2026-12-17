# Handover — Raciocínio Vivo Studio

Data: 2026-12-16

## Estado atualmente servido

- URL: https://gracious-teal-wren-32.hostingersite.com
- Branch configurada: `codex/studio-hostinger-homolog-20261216`
- Último commit confirmado pelo deployment Hostinger antes desta documentação: `d62cb125186797ad283c0c388b6ac06e530d1d37`
- Build UUID: `01a27fb5-f46b-7db2-a869-8fd950b396b5`
- Node.js 22, Vite, `npm run build`, saída `dist`.
- HTTPS e CDN ativos.

### Como conferir o SHA servido

Não confie em um identificador fixo dentro da aplicação. Consulte o deployment Hostinger:

```bash
# GitHub: SHA atual da branch
 git ls-remote --heads origin codex/studio-hostinger-homolog-20261216
```

Depois, consulte `hosting_get-deployment` no domínio. O valor autoritativo é:

```text
build.options.source_options.commit.hash
```

Compare esse hash com o SHA retornado pelo GitHub. O build UUID, branch e commit devem ser registrados no relatório de cada implantação.

## Arquitetura

- React + Vite + TypeScript.
- Auth e dados remotos existentes: PocketBase/Skip.
- Fonte canônica de autoria: `PresentationDocument`.
- Editor/presentação: `src/pages/Apresentacoes.tsx`.
- Biblioteca local: `src/lib/presentations/library.ts`, IndexedDB `rv-studio-library`.
- RVDeck: `src/lib/presentations/rvdeck.ts`, ZIP v2 e leitura legada v1 JSON/Base64.
- Gravação: `useStudioRecorder`, `recordingFlow` e `recordingBridge`.
- Presenter: `presenterControl.ts`, integrado na branch candidata de homologação; remoto por iPad ainda incompleto.

## Persistência

### localStorage

Apresentações legadas são mantidas em:

```text
rv-studio-presentations-v1:<userId>
```

O valor é JSON; não contém Blobs. Não apagar essa chave sem exportar uma cópia.

### IndexedDB

O banco `rv-studio-library` tem stores `assets` e `presentations`.

- `assets`: original Blob, MIME, tamanho, SHA-256, metadados científicos, licença e permissões.
- `presentations`: cópia dos documentos do usuário para verificar referências mesmo quando não estão abertos.
- `ownerId`: isolamento lógico por usuário.
- `DB_VERSION = 1`: futuras migrações precisam incrementar a versão e preservar stores existentes.

IndexedDB pertence ao perfil/origem do navegador e pode ser removido pelo usuário, pelo navegador ou por política de armazenamento. O backup completo é RVDeck; JSON sem Blobs não é backup completo.

## Cuidados de exclusão e recuperação

1. Exportar JSON/RVDeck antes de qualquer recuperação.
2. Não limpar localStorage ou IndexedDB indiscriminadamente.
3. Recursos referenciados por qualquer apresentação não devem ser excluídos.
4. Importação RVDeck valida o pacote antes de persistir; a integração usa lote transacional para recursos.
5. Falha parcial não deve adicionar apresentação incompleta.
6. IDs de documento, cenas, objetos e recursos importados devem ser remapeados quando necessário.

## Comandos locais

```bash
pnpm install --frozen-lockfile
pnpm test -- --run
pnpm exec tsc --noEmit -p tsconfig.app.json
pnpm run build
pnpm run lint
pnpm audit --prod
```

Desenvolvimento local:

```bash
pnpm run dev -- --host 127.0.0.1
```

Rotas:

- `/entrar`
- `/biblioteca`
- `/apresentacoes`
- `/estudio/:projectId`
- `/controle`
- `/configuracoes`

## Testes reproduzíveis

- `tests/presentations.test.tsx`: criar, editar, salvar, reabrir, notas e revelação.
- `tests/library.test.ts`: IndexedDB, hash, deduplicação, isolamento, áudio e exclusão referenciada.
- `tests/rvdeck.test.ts`: round-trip, integridade, v1/v2 e falhas de pacote.
- `tests/presenterControl.test.ts`: comandos, foco editável, overlays e hide.
- `tests/recordingBridge.test.ts`: frames públicos sem notas/referências.
- `tests/recordingFlow.test.ts` e `tests/useStudioRecorder.test.ts`: gravação, falhas parciais e recuperação.

Teste focal:

```bash
pnpm vitest run --run tests/presentations.test.tsx tests/library.test.ts tests/rvdeck.test.ts
```

## Funcionalidades conhecidas

Implementadas/parcialmente validadas:

- criação e edição de apresentações;
- persistência local;
- importação/exportação JSON;
- importação/exportação RVDeck v1/v2;
- RV Library com imagens e áudio;
- gráficos, diagramas e simulação de edema;
- revelação progressiva;
- projeção externa e notas privadas;
- Presenter Control por teclado;
- gravação 16:9/9:16 e bridge público.

## Defeitos e incompletudes

- Exclusão de apresentações pela interface não está concluída.
- Importação RVDeck foi corrigida em branch posterior à versão originalmente servida; verificar o SHA do build antes de diagnosticar o site.
- Editor visual ainda não oferece canvas completo com arrastar, agrupamento e alinhamento.
- Motion não possui timeline completa.
- Coordenação global de áudio professor/projeção ainda não está conectada a todos os players.
- RV Remote/iPad, passador físico, Safari, HDMI e teste em duas telas não foram homologados nesta sessão.
- O arquivo clínico `RV_IC_02_Avaliacao_Clinica_Inicial.html` não está no checkout.
- A chamada pública do Skip pode falhar, embora auth-refresh e endpoints internos tenham respondido na homologação.
- A instalação npm do Hostinger reportou vulnerabilidades no ambiente remoto mesmo quando `pnpm audit --prod` local passou; investigar discrepância de instalação/lockfile.

## Branches e worktrees externos

Há branches de desenvolvimento e ensaio fora da branch integrada, incluindo Presenter, RVDeck v2, Studio 1C, recording workspace, Labs e rollback. Antes de integrar qualquer uma, comparar ancestralidade, testes, alterações em `Apresentacoes.tsx` e dependências. Não aplicar commits antigos cegamente.

## Deploy e rollback

O deploy Hostinger de uma branch existente substitui o conteúdo do domínio. Antes de publicar:

1. Registrar branch, SHA e build atual.
2. Confirmar que o destino é o domínio autorizado.
3. Rodar testes/build local e Actions.
4. Fazer deploy explícito pelo Git/Hostinger.
5. Consultar o build UUID até `completed` ou `failed`.
6. Revalidar URL, rota `/entrar`, auth-refresh e `/apresentacoes`.
7. Em rollback, restaurar a branch/commit anterior pela configuração Git da hospedagem; não usar force push ou apagar dados.

## Arquivos sensíveis e externos

- Não foram encontrados segredos rastreados no repositório.
- `.env*` é ignorado; nunca copiar valores para o Git.
- Dependências externas: Hostinger, GitHub, PocketBase/Skip, navegador com IndexedDB/Web Crypto/Blob/MediaRecorder/BroadcastChannel, câmera/microfone e eventual hardware HID.
- O artefato local `artifacts/RV_IC_Modulo_1_demo.rvdeck` não deve ser adicionado automaticamente sem revisão de tamanho e conteúdo.

## Estado de transferência

O Studio pode ser executado, testado e publicado por branch controlada, mas não deve ser tratado como produto comercial ou como ferramenta presencial totalmente homologada. O próximo agente deve verificar o SHA servido, executar a suíte, revisar o estado da branch e corrigir exclusão/importação antes de novas funcionalidades.
