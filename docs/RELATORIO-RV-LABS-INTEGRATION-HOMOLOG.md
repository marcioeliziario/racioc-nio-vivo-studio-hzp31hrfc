

## Atualização de integração de apresentação — branch de homologação

A branch autorizada agora transporta `interactiveResource` no `EducationalObject`, mantém o estado dos controles sincronizado ao documento, mostra visualizações sintéticas no editor, modo de estudo e projeção, e valida o descriptor no RVDeck v2. A importação de JSON verifica compatibilidade e remapeia IDs de recursos. `Criar piloto RV Labs` monta cinco cenas exigidas, todas em revisão e marcadas como sintéticas.

Commits no alvo: `b14aeaf`, `640ca3d`, `aa6d46b`, `8fa3d44`.

Revalidação após integração de UI: `pnpm test` **101/101**, TypeScript **PASS**, lint **PASS com warnings existentes**, build **PASS**, audit **sem vulnerabilidades conhecidas**.

O modo áudio da UI apenas coordena exclusividade e anima a representação sintética; não reproduz gravação real e não comprova captura audiovisual pelo MediaRecorder. Persistência permanece no armazenamento local das apresentações; não foi alterado schema PocketBase.
