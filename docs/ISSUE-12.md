# Studio Core • #12
Base origin/codex/studio-hostinger-homolog-20261216 8ddb223, também release/rv-studio-canvas-presenter-homolog-20261216. É o último ancestral compartilhado das candidatas de homologação e contém o Presenter universal fae45e8 (remoto desativado). main 6ec8692 fica intacta. A comparação de src/lib/presentations/{rvdeck,audioCoordinator}.ts contra codex/rvdeck-v2-isolation baae99b é idêntica.

Ambas as frentes descendem de codex/rv-recording-workspace 2854f8d (Estudio, recordingOutputs). Incorporar esse trecho uma vez com claude/rv-stage1-studio-1c 49cfbb2 (SceneStudio, StageFrame, sceneEditor, localSceneStore, Estudio e estudo retrato em Apresentacoes). A configuração local trata enquadramento, não substitui PresentationDocument.

De codex/rv-stage1-stabilization 695ad1a aproveitar somente o delta desde 2854f8d. Primeiro rvdeck, recordingBridge e validação do Presenter, depois storage, nativeRecording, nativePlayback, scene, audioMixer, useMediaDevices e páginas. Revisar sobreposição em Apresentacoes e Estudio. Nenhuma implantação, migração, inclusão de Labs ou Electron.
