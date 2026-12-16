# Handover — Raciocínio Vivo Studio

Data: 2026-12-16

## Estado entregue

### Homologação Hostinger

- URL: https://gracious-teal-wren-32.hostingersite.com
- Rota principal: `/apresentacoes`
- Branch efetivamente configurada: `codex/studio-hostinger-homolog-20261216`
- Commit efetivamente servido pela última build Hostinger: `d62cb125186797ad283c0c388b6ac06e530d1d37`
- Build Hostinger: `01a27fb5-f46b-7db2-a869-8fd950b396b5`
- Node: 22; Vite; saída `dist`; `npm run build`
- HTTPS: ativo; CDN: ativo
- Git auto-deploy: ativo para a branch de homologação

A fonte confiável do commit servido é a resposta `hosting_get-deployment`, em `build.options.source_options.commit.hash`. Não usar a versão exibida na UI para inferir o SHA; a UI só deve mostrar um identificador amigável. Para conferir:

```bash
gh api repos/marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc/branches/codex/studio-hostinger-homolog-20261216
```

No Hostinger, consultar o deployment do domínio e comparar `source_options.commit.hash` com o SHA remoto da branch:

```bash
git ls-remote --heads origin codex/studio-hostinger-homolog-20261216
```

### Rollback

Antes da homologação, o domínio estava em:

- branch `codex/studio-cloudflare-homolog-20261214`;
- commit `a90d0fc0bd53e24ce5d96d1253430a3f9fd83d3a`;
- build `01a276e8-5b33-7fae-ab73-1fa3945e684f`.

Para rollback, preservar a branch/commit anterior no GitHub e trocar a fonte Git do site no hPanel para a branch anterior, ou iniciar um deploy controlado daquela branch. Validar o hash retornado pelo Hostinger após o build. Não usar `reset --hard`, `clean`, force push ou excluir branches para rollback.

## Arquitetura atual

- React + Vite + TypeScript.
- Autenticação e dados remotos existentes continuam no PocketBase/Skip.
- `PresentationDocument` é a fonte canônica das apresentações.
- `Apresentacoes.tsx` oferece criação, edição, cenas, objetos, notas, revelação, RVDeck, projeção e RV Library.
- `recordingBridge.ts` deriva frames públicos para o gravador sem notas privadas/referências.
- `useStudioRecorder` e `recordingFlow` são o gravador existente; não há segundo gravador.
- RV Library usa IndexedDB para Blobs originais e metadados; localStorage ainda armazena cópias JSON de apresentações legadas.
- RVDeck v2 é ZIP com `manifest.json`, `document.json` e `assets/`; importação v1 JSON/Base64 é legada.
- Presenter Control integrado ao candidato inclui teclado, revelar, projeção, overlays e proteção de foco, mas a integração publicada foi validada principalmente por testes e não por hardware físico.

## Persistência e cuidados

### localStorage

A lista de documentos legada usa chave por usuário:

```text
rv-studio-presentations-v1:<userId>
```

Ela contém JSON de apresentações, não Blobs. Não limpar essa chave indiscriminadamente. Antes de recuperação, exportar JSON e preservar o valor bruto.

### IndexedDB

A RV Library usa banco local versionado `rv-studio-library` com stores de assets e presentations. Assets guardam o Blob original, SHA-256, MIME e metadados. Apresentações também são copiadas para verificar referências mesmo quando não estão abertas.

Cuidados:

- IndexedDB é específico ao perfil/origem do navegador.
- Limpar dados do site pode apagar recursos e cópias locais.
- O backup portátil é RVDeck; um JSON sem Blobs não é backup completo.
- Exclusão de asset referenciado deve ser bloqueada.
- Importações RVDeck são validadas antes de gravar; a integração P6 usa `addMany` transacional para os assets.
- Não abrir DevTools e executar limpeza de IndexedDB sem backup/exportação e autorização.

### Recuperação

1. Exportar a apresentação JSON ou RVDeck quando possível.
2. Preservar o perfil do navegador e o arquivo exportado.
3. Reabrir o Studio na mesma origem e usuário.
4. Importar RVDeck para recuperar documento e recursos.
5. Se a biblioteca estiver indisponível, não remover referências do documento automaticamente.

## Comandos locais

No checkout:

```bash
pnpm install --frozen-lockfile
pnpm test -- --run
pnpm exec tsc --noEmit -p tsconfig.app.json
pnpm run build
pnpm run lint
pnpm audit --prod
```

Servidor local:

```bash
pnpm run dev -- --host 127.0.0.1
```

Rotas principais:

- `/entrar`
- `/biblioteca`
- `/apresentacoes`
- `/estudio/:projectId`
- `/controle`
- `/configuracoes`

## Testes reproduzíveis

A suíte atual inclui:

- `tests/presentations.test.tsx`: criação, edição, persistência local, notas, revelação e visuais;
- `tests/library.test.ts`: IndexedDB, SHA-256, deduplicação, isolamento, áudio e exclusão referenciada;
- `tests/rvdeck.test.ts`: round-trip e falhas RVDeck;
- `tests/recordingBridge.test.ts`: frames públicos sem notas/referências e cópia de visuais;
- `tests/presenterControl.test.ts`: mapping, foco editável, reveal, overlay e ocultação;
- `tests/recordingFlow.test.ts` e `tests/useStudioRecorder.test.ts`: recuperação e gravador por aspecto.

Exemplo de teste isolado:

```bash
pnpm vitest run --run tests/library.test.ts tests/rvdeck.test.ts tests/presentations.test.tsx
```

## Fluxos disponíveis

Implementados e testados principalmente de forma automatizada:

- criar apresentação;
- editar título, cenas, objetos e notas;
- salvar e reabrir no mesmo perfil;
- importar JSON;
- importar RVDeck v1/v2;
- exportar JSON/RVDeck;
- biblioteca com imagens/áudios, hash, preview, metadados, favoritos e filtros;
- gráficos, diagramas e simulação de edema;
- apresentação com revelação progressiva;
- projeção externa React;
- Presenter Control por teclado;
- ponte para gravação existente.

## Defeitos e incompletudes conhecidas

- Exclusão de apresentações ainda não tem uma experiência completa de UI; excluir assets referenciados é protegido.
- Editor visual ainda não é um canvas profissional com drag-and-drop, agrupamento, alinhamento e recorte visual.
- Motion tem contrato inicial, não timeline completa.
- Áudio local existe, mas coordenação global professor/projeção não está conectada integralmente aos players.
- RV Remote por celular/iPad e reconexão real não estão concluídos.
- Homologação manual em duas janelas, Safari, HDMI e passador físico não foi concluída.
- Console publicado ainda registra falha de `https://api.goskip.dev/v1/projects/config/public`; auth-refresh e APIs internas responderam.
- O arquivo editorial `RV_IC_02_Avaliacao_Clinica_Inicial.html` não está no repositório; não há apresentação J.B.O. definitiva publicada.
- O artefato local `artifacts/RV_IC_Modulo_1_demo.rvdeck` permanece não rastreado no checkout e não foi incluído no Git/branch para evitar publicar binário sem decisão explícita.
- Build Hostinger registrou vulnerabilidades npm no ambiente remoto, enquanto `pnpm audit --prod` local não encontrou vulnerabilidades na candidata; investigar diferença de lockfile/instalação antes de tratar como resolvida.

## Dependências externas ao repositório

- Conta Hostinger e configuração Git auto-deploy.
- PocketBase/Skip remoto e credenciais fornecidas pelo ambiente.
- Navegador com IndexedDB, Web Crypto, Blob, BroadcastChannel e pop-ups.
- Câmera, microfone e MediaRecorder para gravação.
- Browser/OS para segunda janela e monitor externo.
- Hardware de passador USB/Bluetooth, se usado.

Não foram encontrados segredos rastreados no repositório. Arquivos `.env*` são ignorados; não copiar valores de ambiente para o Git.

## Estado dos worktrees

- Branch integrada: contém diff local concorrente do RVDeck v2 e não deve ser limpa sem preservar o trabalho.
- Branch Hostinger: `d62cb125186797ad283c0c388b6ac06e530d1d37` publicado anteriormente; sem novas alterações locais após o commit de versão, exceto o artefato não rastreado.
- Branches Presenter/RVDeck de desenvolvimento existem no GitHub e devem ser revisadas antes de qualquer merge.

## GitHub Actions e deploy

A branch de homologação deve passar pelo workflow `Studio - homologacao isolada`. Depois do push, confira o run no GitHub e o hash do build no Hostinger. O deploy sobrescreve o conteúdo do domínio; sempre registrar branch, commit, build UUID e rollback antes da operação.

## Decisão atual

A versão publicada é adequada para avaliação pessoal dos fluxos básicos e revisão técnica. Não está pronta para declarar todos os fluxos presenciais, áudio, passador, RV Remote, pós-produção ou publicação comercial como concluídos.
