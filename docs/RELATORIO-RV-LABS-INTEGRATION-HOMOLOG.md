# RV Labs Integration — baseline, decisão e homologação

**Data:** 17/12/2026  
**Branch autorizada:** `claude/rv-labs-integration-homolog`  
**Baseline remoto:** `f20ea73ebbb4cca518312fed624b924a7a7296b2`

## Ancestralidade verificada

A branch autorizada contém o Studio 1C (`49cfbb2`) como ancestral. ECG (`27c21db`), CardioLab (`02d5f73`) e contrato (`5768e05`) eram descendentes divergentes do mesmo Studio 1C e foram integrados uma única vez, na ordem ECG → CardioLab → contrato, via cherry-pick. Não foram feitas cópias manuais dos motores.

## Commits integrados

- `b14aeaf` — motor e página ECG Lab, preservando `27c21db`.
- `640ca3d` — motor e página CardioLab, preservando `02d5f73`.
- `aa6d46b` — contrato `rv.interactive-resource` v1, preservando `5768e05`.

## Verificações

- `pnpm test`: **98 testes / 18 arquivos passaram**.
- `pnpm exec tsc --noEmit -p tsconfig.app.json`: **PASS**.
- `pnpm lint`: **PASS**, com warnings preexistentes documentados.
- `pnpm run build`: **PASS**.
- `pnpm audit --audit-level high`: **sem vulnerabilidades conhecidas**.

## Estado de integração

Os laboratórios estão disponíveis nas rotas `/laboratorio/ecg` e `/laboratorio/cardio`, com persistência local, controles de ensino e aviso educacional. O contrato v1 fornece descriptor serializável, validação, lifecycle, fallback estático e coordenação de áudio exclusivo.

RVDeck, apresentações, gravação e controle remoto existentes permanecem intactos. A inserção efetiva dos simuladores como objetos de apresentação, captura audiovisual dos laboratórios e persistência PocketBase ainda requerem uma integração específica posterior; não foram simuladas como concluídas.

## Homologação

Nenhum deploy ou alteração de Hostinger foi realizado. A candidatura atual foi validada localmente por testes, TypeScript, lint, build e audit. Testes manuais em desktop real, iPad, iPhone, Android, Bluetooth/USB, áudio real, PocketBase remoto e captura audiovisual dos laboratórios: **NOT_RUN**.

## Materiais proprietários

`Heart_Sounds.rar`, `Heart_Sounds(1).zip`, `Simulador de ECG.exe` e relatório HTML não estão disponíveis no workspace autorizado. Nenhum arquivo foi executado ou publicado. A revisão clínica e a análise de licença continuam gates obrigatórios.

## Riscos residuais

- O CardioLab usa síntese matemática original e não representa gravações clínicas.
- O catálogo ECG é didático e não diagnóstico.
- O contrato ainda não está ligado ao RVDeck nem ao pipeline de gravação.
- Build mantém warnings de bundle/import dinâmico; lint mantém warnings existentes.
- PR draft, deploy de homologação e testes de dispositivos dependem das permissões/ambiente apropriados.
