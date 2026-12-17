# Studio Core • #12
Base origin/codex/studio-hostinger-homolog-20261216 8ddb223, também release/rv-studio-canvas-presenter-homolog-20261216. É o último ancestral compartilhado das candidatas de homologação e contém o Presenter universal fae45e8 (remoto desativado). main 6ec8692 fica intacta. A comparação de src/lib/presentations/{rvdeck,audioCoordinator}.ts contra codex/rvdeck-v2-isolation baae99b é idêntica.

Ambas as frentes descendem de codex/rv-recording-workspace 2854f8d (Estudio, recordingOutputs). Incorporar esse trecho uma vez com claude/rv-stage1-studio-1c 49cfbb2 (SceneStudio, StageFrame, sceneEditor, localSceneStore, Estudio e estudo retrato em Apresentacoes). A configuração local trata enquadramento, não substitui PresentationDocument.

De codex/rv-stage1-stabilization 695ad1a aproveitar somente o delta desde 2854f8d. Primeiro rvdeck, recordingBridge e validação do Presenter, depois storage, nativeRecording, nativePlayback, scene, audioMixer, useMediaDevices e páginas. Revisar sobreposição em Apresentacoes e Estudio. Nenhuma implantação, migração, inclusão de Labs ou Electron.

## Resultado da integração

Branch codex/issue-12-studio-core. Base completa 8ddb223b0bc554e0de12ef12b4adee2791acfcc8. O único conflito textual foi nos imports de Estudio.tsx. Foram preservados tanto o armazenamento local de configuração quanto a fonte nativa e o mixer.

| Commit local | Conteúdo incorporado |
|---|---|
| 3706a0a | Delta 8ddb223 até 49cfbb258644c470475cbb533b17696374fe74c6, incluindo 2854f8d152ec4a78c9a2afdfe9660d302bb0cc97 |
| 2ab1644 | Delta 2854f8d até 974b444, hash do documento, validação antes de descompactar, composição pública e testes do Presenter |
| 9d6fa4f | Delta 974b444 até 695ad1a2eb46830208cb30e4e60b15881089fe7d, motor nativo, áudio e testes |
| b57fd4d | Lint e verificação da prévia em palco e leitura vertical |
| 1a072e0 | Validação do documento, reversão da importação, RVDeck v1 e metadados científicos |
| 4452883 | Mesmo mapa de teclado na gravação, espera limitada pelo Web Audio |

O documento canônico fica em Apresentacoes, por usuário. A RV Library armazena binários no IndexedDB. Os IDs locais são reconstruídos na importação. A escrita do documento ocorre enquanto a transação de recursos pode ser abortada. Se a transação abortar depois da escrita, a cópia anterior é restaurada se não houve outra escrita. Os dois armazenamentos não oferecem transação conjunta contra encerramento abrupto do navegador.

Em Estúdio de gravação → Slides, selecionar o documento salvo e usar “Usar na gravação”. A fonte é uma leitura do documento salvo. Recarregar a fonte após novas edições. Cada revelação gera um quadro navegável. O professor aciona o áudio didático. A projeção não reproduz uma segunda cópia. A gravação é uma etapa posterior em um projeto, sem espelhamento simultâneo da janela do Presenter.

## Homologação local

| Função | Resultado | Evidência |
|---|---|---|
| Criar, editar, salvar, recarregar | GO Chrome e Firefox | Notas recuperadas, título alterado após importação |
| Exportar, importar em perfil limpo e reexportar | GO Chrome e Firefox | PNG e WAV comparados byte a byte com os originais e por SHA-256. Licença, referências e legado v1 testados no Vitest |
| Apresentar e controlar | GO Chrome e Firefox | Duas janelas, nota visível ao professor e ausente da projeção, PageDown revela texto. Teclado emulado |
| Gravar e baixar | GO Chrome for Testing 159.0.8154.107 | PageDown durante a tomada, dois MP4 VP9/Opus, 1920×1080 e 1080×1920. FFprobe mediu 3,38 s de vídeo, 3,31 s de áudio e FFmpeg mediu pico de −19,8 dB em ambos. O slide horizontal fica centralizado no quadro vertical |
| Gravar no Firefox 153 Linux | NO-GO | Com áudio, o preparo retornou ao estado inicial sem gravar. Sem áudio, a interface iniciou a tomada, mas os dois formatos falharam ao finalizar. Causa não confirmada |
| Falha parcial | GO em testes automatizados | recordingFlow e useStudioRecorder exercitam perda de uma saída e preservação da outra. Sem falha de disco físico induzida |
| Piloto científico | BLOQUEADO | RV_IC_02_Avaliacao_Clinica_Inicial.html e figuras indisponíveis. Nenhuma das cinco cenas foi substituída por material de outro capítulo |
| Equipamentos e serviços | NOT_RUN | Safari, iOS, iPad, Android físico, HDMI, projetor, passador HID físico, câmera, microfone, redes reais e backend real. Controle remoto desativado |

A suíte de navegador usa Playwright em modo headless, dois contextos isolados e autenticação e projeto de teste interceptados localmente. O projeto simulado permite testar a interface sem requisições reais ao PocketBase. Canvas, popup, armazenamento, áudio, MediaRecorder e downloads são do navegador. O material de QA usa public/skip.png e tom de 440 Hz. Não é material clínico.

[Editor](qa-12/chrome/editor.png) · [Professor](qa-12/chrome/presenter.png) · [Projeção](qa-12/chrome/projecao.png) · [Gravação](qa-12/chrome/gravacao.png) · [Finalização](qa-12/chrome/final.png) · [Arquivos e hashes](qa-12/)

## Reprodução

Node 24.22.3, npm ci. Executar npm test (116 testes em 19 arquivos), npm run lint (0 erros, 15 avisos), npx tsc --noEmit, npx tsc -p tsconfig.app.json --noEmit, npm run build (aviso de tamanho de chunk) e npm audit (0 vulnerabilidades). Para listar o delta por arquivo, executar git diff --name-status 8ddb223 HEAD.

Com Python, Playwright, FFmpeg, FFprobe e npm run dev em localhost:8080, executar na raiz do repositório em outro terminal. Os arquivos de teste ficam no diretório pai em evidence-*. Use uma pasta de trabalho de teste.

```sh
BROWSER=chrome CHROME=/caminho/para/chrome python qa/core.py
BROWSER=firefox python qa/core.py
NO_AUDIO=1 BROWSER=firefox python qa/core.py
```

Aceite integral pendente. Nenhum merge, deploy ou alteração de infraestrutura. Para descartar esta integração basta deixar de utilizar a branch isolada.
