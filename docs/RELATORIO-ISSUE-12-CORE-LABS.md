# Issue 12 — Reconciliação e candidato Core + Labs

**Data:** 17/12/2026  
**Branch:** `claude/rv-labs-integration-homolog`  
**SHA remoto:** `dab157fba396e4fe5202967c6875c8697869c1fe`

## Reconciliação

A issue #12 foi comparada com a entrega #11 (`03abbb7591a254f1ec53b4d3a37a35110106ce60`) e com `codex/issue-12-studio-core` (`648f819d83efd59614fdfd8d6d27a0e6da44797b`). As branches de origem foram preservadas.

Foram incorporados os deltas Core de RVDeck, gravação nativa, playback, mixer Web Audio, storage, media devices, presenter e QA, com resolução do conflito de `Apresentacoes.tsx` preservando os recursos de Labs. O Studio Core não continha os engines Labs nem o patch de captura dos descritores; o patch `dab157f` foi aplicado sobre a implementação reconciliada.

## Entregas do candidato

- Captura nativa por Canvas para recursos `interactiveResource` ECG/Cardio, usando os engines existentes e o mesmo canvas vivo consumido pelos dois formatos do recorder.
- `recordingBridge` preserva o descriptor interativo no snapshot público.
- RVDeck v2/legado, importação transacional, validações de integridade, storage local, mixer e native recording do Studio Core.
- Áudio didático da biblioteca, mixer Web Audio de faixa única, pause/resume/finalização e fallback de falha conforme o Core.
- Piloto e edição de recursos preservados; não foi criado motor paralelo.

## Verificações no SHA `dab157f`

- `pnpm test`: **134 testes / 25 arquivos passaram**.
- `pnpm exec tsc --noEmit -p tsconfig.app.json`: **PASS**.
- `pnpm lint`: **PASS**, warnings existentes documentados.
- `pnpm run build`: **PASS**, warnings de bundle/import dinâmico.
- `pnpm audit --audit-level high`: **sem vulnerabilidades conhecidas**.

## Homologação e limites

A branch inclui artefatos QA herdados da homologação Core, mas não foram tratados como prova de captura dos Labs sem uma execução específica. Não executei Chrome/Safari/iOS/Android físico, passador, HDMI, câmera/microfone ou Hostinger nesta sessão.

A captura nativa agora desenha ECG/Cardio no canvas do recorder, mas a prova física de vídeo/áudio sincronizado permanece pendente. Cardio usa síntese matemática; não há Heart Sounds autorizado. `Heart_Sounds.zip`, `Heart_Sounds(1).zip`, `Simulador de ECG.exe` e HTML de auditoria não foram encontrados.

Persistência remota, reconexão, conflitos e alterações PocketBase continuam fora do candidato. Não houve merge, deploy, DNS, banco de produção ou habilitação de remoto.

## Rollback

Rollback de código: retornar a `03abbb7591a254f1ec53b4d3a37a35110106ce60` na branch autorizada. Os commits Core permanecem isolados e identificáveis no histórico (`62e941e`, `322faf0`, `3a7729b`, `4cdab3b`, `8cca212`, `3c1782c`, `dab157f`). Para Hostinger, utilizar o procedimento existente do handover, restaurando o SHA servido anterior; nenhum deploy novo foi executado.
