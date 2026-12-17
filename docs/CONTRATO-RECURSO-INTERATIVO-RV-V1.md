# Contrato de recurso interativo RV — v1

**Identificador:** `rv.interactive-resource`  
**Versão:** 1  
**Branch:** `claude/rv-interactive-contract`

Este contrato permite transportar uma referência a simulador em documentos de aula sem incorporar runtime ou duplicar o motor de ECG/CardioLab. O conteúdo deve continuar exportável/importável como JSON serializável e renderizável em fallback estático quando o consumidor não entende o contrato.

## Descriptor serializável

Campos obrigatórios: `contract`, `version`, `kind` (`ecg` ou `cardio`), `resourceId`, `title`, `aspect` (`16:9` ou `9:16`), `state`, `staticFallback`, `educationalOnly: true`, `provenance`.

`state` é propriedade versionada do simulador e não pode conter referências DOM, streams, objetos WebAudio, closures, Blob não convertido nem credenciais. Exportações RVDeck devem incluir somente descriptor e metadados explícitos; nunca runtime.

## Runtime e ciclo de vida

O host poderá instanciar um runtime que fornece `mount`, `getState`, `pause`, `resume`, `serialize` e `dispose`. Transições permitidas: created → mounted → active/paused → disposed. `disposed` é terminal. Ao trocar cena, desmontar, navegar ou terminar gravação, o host deve chamar `dispose`; ao iniciar gravação, pausará a simulação, salvo capacidade futura explicitamente homologada.

## Áudio

O host mantém um `InteractiveAudioCoordinator` de proprietário único. Um simulador deve adquirir antes de tocar, liberar ao pausar/encerrar/desmontar, e não sobrepor sons de outra instância. Reprodução exige gesto do usuário. O mecanismo atual é API/contrato, não integração com material de áudio real.

## Gravação e fallback

Cada recurso define fallback estático com label acessível e tipo (`message`, `svg` ou `poster`). O fallback aparece durante gravação ou se versão/import/runtime não estiver disponível. `educationalOnly` e proveniência são obrigatórios. Conteúdo de saúde permanece sem dados pessoais; autenticação/compartilhamento ainda dependem de autorização já existente e validação de integração.

## Compatibilidade

Consumidores devem rejeitar versões desconhecidas sem descartar a apresentação: preservam o objeto desconhecido na importação quando a camada de documento permitir, exibem fallback e nunca executam payload recebido como código. O schema RVDeck atual não foi migrado nesta etapa; o contrato é separado para revisão antes de sua adoção.

## Fora desta entrega

Inserção efetiva do simulador em `EducationalObject`, renderização/gravador, projeção remota, aluno independente e autorização RV Club. Estas mudanças atravessam apresentação, RVDeck e controle remoto, devendo ser integradas após revisão do contrato, compatibilidade e segurança.

## Gate clínico e licenças

O contrato não certifica realismo nem adequação clínica. Toda experiência requer revisão clínica e de licença/proveniência antes de publicação.
