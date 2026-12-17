# RV Studio · Desktop Pilot (macOS Apple Silicon)

Branch: `codex/rv-desktop-pilot`. Base: `695ad1a2eb46830208cb30e4e60b15881089fe7d`. Perfil exclusivamente local, experimental, sem publicação e independente da versão web e da branch do Claude.

## Arquitetura

- Renderer React/Vite compartilhado (Biblioteca, Apresentações, Estúdio, Identidade visual), entrada e build desktop separados.
- Electron 45.8.1 fixado para o piloto: Chromium para reaproveitar Canvas, Web Audio e MediaRecorder. Versão deve ser reavaliada antes da distribuição.
- Protocolo interno seguro `rvstudio://app/`, apenas rotas e assets do build; isolamento de contexto, sandbox, sem Node no renderer, sem IPC/preload de arquivos, sem navegação externa, CSP e bloqueio de rede. Pop-up local de projeção permitido para teste; permissões de câmera/microfone somente na janela principal, outros tipos negados. Sem serviço HTTP local, sem PocketBase, sem credenciais, sem atualização automática.
- Adaptadores desktop de serviços e perfil substituídos somente no build local. IndexedDB para projetos, slides, modelos, identidade visual e tomadas; autoria e biblioteca mantêm seus mecanismos locais. Sem login, sem sincronização: **não é uma sessão autenticada nem um cofre criptografado**. Separação por conta OS e armazenamento próprio do aplicativo piloto. Usar apenas materiais sintéticos/didáticos sem dados identificáveis nesta fase.
- Os arquivos de vídeo e áudio permanecem no dispositivo. Exportar RVDeck e baixar as gravações para uma pasta de backup; apagar o perfil do aplicativo pode remover dados locais. Não copiar banco/perfil web nem misturar perfis.

## Executar no MacBook Air M4

Somente na branch piloto, em um worktree separado. Requer Node compatível com o Vite do repositório, PNPM, acesso à rede para resolver as dependências iniciais e o binário Electron arm64. Depois da instalação/build o piloto bloqueia conexões externas.

```sh
git worktree add -b qa/rv-desktop-local ../rv-desktop-qa origin/codex/rv-desktop-pilot
cd ../rv-desktop-qa
pnpm install --frozen-lockfile
pnpm exec vite build --config vite.desktop.config.ts --mode desktop
npm --prefix desktop install --no-audit --no-fund
npm --prefix desktop test
npm --prefix desktop start
```

O pacote Electron está fixado, mas o lockfile da pasta desktop ainda deve ser gerado e revisado na primeira instalação autorizada. O comando abre um runtime de desenvolvimento, **não** gera um DMG ou aplicativo distribuível. Não desabilitar segurança do navegador, sandbox ou Gatekeeper. Certificado, entitlements, Info.plist de permissões, signing, notarização e empacotamento arm64 ficam para a etapa seguinte, depois do QA.

## QA obrigatório

| Critério | Resultado inicial |
|---|---|
| Build renderer desktop e web | PASS em Linux |
| Testes unitários (IndexedDB/Web APIs simuladas) | PASS, 112 testes em 20 arquivos |
| Testes política de protocolo e permissões | PASS, 2 testes Node |
| Runtime Electron no Mac M4, login local sem rede, reabertura | NOT_RUN |
| Criar/reabrir/excluir projeto, importar imagem/RVDeck, cenas | NOT_RUN em runtime real |
| Projeção em segunda janela, passador Bluetooth/USB | NOT_RUN |
| Câmera, microfone, som didático, saída dupla e gravação longa | NOT_RUN |
| Downloads, quota do IndexedDB, recuperação de erro, backup | NOT_RUN |
| PDF offline, compartilhamento de tela, controle por iPad/celular | BLOCKED por decisão de escopo: não habilitados no piloto |
| .app universal/arm64 independente, DMG, assinatura, notarização | NOT_RUN |

Testar sem conexão depois de iniciar: criar aula fictícia, inserir imagem e RVDeck, gravar 2 minutos 16:9 e 9:16, pausar/retomar, baixar e abrir vídeos, fechar/reabrir o app, confirmar dados e repetir com 30 min. Monitorar memória, temperatura e fluidez do M4. Projeção e permissões precisam de verificação física; não inferir dos testes de mocks. PDF usa leitor remoto na web, bloqueado no desktop até que seja empacotado localmente.

## Rollback

Fechar piloto, preservar exportações e perfil em backup; usar web existente ou checkout do SHA anterior. Não remover o diretório de dados do piloto sem confirmação do proprietário. Não publicar, mesclar ou distribuir esta branch antes de homologação, revisão das dependências e aceite.
