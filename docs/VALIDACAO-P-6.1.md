# Validação P-6.1/P-6.2 — Monitoramento independente dos gravadores e recuperação após conclusão parcial (versão 0.0.33)

**Natureza desta validação:** inspeção de código + testes automatizados escritos (NUNCA
executados — a plataforma Skip não roda vitest). Nenhuma execução real de navegador
aconteceu nesta rodada. O P-6.1 NÃO está funcionalmente validado até que o roteiro
manual da seção 3 seja executado por uma pessoa no preview.

**Mecanismo de simulação (dev-only):** flag `rv_dev_faults` no localStorage ou query
param `?rvFault=…`, gated por `import.meta.env.DEV` em `src/lib/studio/devFaults.ts`.
No build de produção o gate é constante `false`: as funções `shouldFailRecorder` /
`shouldFailPersist` sempre devolvem `false` e o ramo morto é eliminado na minificação.
Não há interface, botão ou comando de simulação no produto publicado.

Tokens da flag (combináveis por vírgula):

| Token | Efeito                                                     |
| ----- | ---------------------------------------------------------- |
| `h`   | gravador horizontal (16:9) falha ao finalizar              |
| `v`   | gravador vertical (9:16) falha ao finalizar                |
| `ph`  | persistência local do horizontal falha (estágio `storage`) |
| `pv`  | persistência local do vertical falha (estágio `storage`)   |
| `all` | os dois gravadores falham                                  |

Setar: `localStorage.setItem('rv_dev_faults','h')` (ou `?rvFault=h` na URL, que grava
no localStorage). Limpar: `localStorage.removeItem('rv_dev_faults')` + recarregar.

---

## 1. Resultado dos 8 cenários (contra o código real)

| #   | Cenário                                              | Resultado                                | Evidência                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Os dois formatos gravam e salvam normalmente         | **Escrito, não executado**               | `runFinalization` persiste cada formato e só dispara `COMPLETED` com `failed.length === 0 && saved.length === aspects.length` (recordingFlow.ts 251-252); teste (a) de recordingFlow.test.ts e (a) de useStudioRecorder.test.ts cobrem o caminho |
| 2   | Falha do HORIZONTAL preserva o vertical              | **Escrito, não executado**               | `stopOne` devolve `null` para o slot 16:9 → `runFinalization` registra `ASPECT_FAILED` só do 16:9 e persiste o resultado do 9:16 → `PARTIAL` com `saved: ['9:16']`; testes (b) e (e)                                                             |
| 3   | Falha do VERTICAL preserva o horizontal              | **Escrito, não executado**               | Simétrico ao #2 (loop por aspecto em recordingFlow.ts 222-247); teste (c)                                                                                                                                                                        |
| 4   | Conclusão parcial nunca aparece como "salvo"         | **Escrito, não executado**               | Ação `PARTIAL` do reducer produz fase `'partial'` (nunca `'saved'`); badge mostra "Concluído parcialmente"; teste (e) + teste de badge (a.2)                                                                                                     |
| 5   | Mensagem específica do formato afetado               | **Escrito, não executado**               | `failureMessageFor` por estágio ("16:9 não gravou…", "… não pôde ser salvo…"); toast do Estudio lista `failed` e `saved` por nome (Estudio.tsx 474-485); `AspectStatusBadges` mostra fase/erro por formato                                       |
| 6   | Navegação bloqueada com `partial`/`save-failed`      | **Escrito, não executado**               | `shouldBlockNavigation` devolve `true` para `partial` e `save-failed` (recordingFlow.ts 107-112); Estudio alimenta `blockActive` com ele + `useBlocker` (interna) + `beforeunload` (externa); teste (f)                                          |
| 7   | "Concluir mesmo assim" não descarta arquivos válidos | **Comprovado por inspeção de código**    | `onDiscardFailure` só despacha `RESET` e limpa o bypass (Estudio.tsx 715-718) — NÃO chama `deleteTake`, não toca no IndexedDB; os takes salvos antes do `RESET` continuam na Biblioteca                                                          |
| 8   | "Tentar novamente" tem comportamento definido        | **CORRIGIDO nesta rodada** — ver seção 2 | Retry de PERSISTÊNCIA (`runPersistRetry`) re-salva só o formato cujo Blob original ainda existe; sem Blob recuperável, o botão vira "Iniciar nova gravação" — nunca re-finaliza os gravadores (P-6.2)                                            |

## 2. Correção da lacuna do "Tentar novamente" (P-6.2, implementada nesta rodada)

**Antes (0.0.30):** `onRetry` re-executava `finishRecording` por inteiro. Como a
primeira finalização já tinha encerrado os MediaRecorder e consumido os buffers,
`recorder.stop()` devolvia `[]`, `runFinalization` marcava os DOIS formatos como
"não produziu dados" (fase `save-failed`, mensagem enganosa num estado parcial) e
`setResults` com a ref vazia esvaziava a lista de downloads — embora nenhum arquivo
do IndexedDB fosse apagado ou sobrescrito.

**Depois (P-6.2):** a finalização original guarda os resultados da última execução em
`lastResultsRef` (Estudio.tsx) e `setResults` acumula (`savedResultsRef.current`), em
vez de sobrescrever com lista vazia. O botão agora opera sobre o que ainda PODE falhar:

1. `recoveryPlan(failed, results)` (recordingFlow.ts) classifica cada formato em falha:
   - **(a) falha de captura/gravação** (`stage: 'recording'`) — não há dados
     recuperáveis → irrecuperável;
   - **(b) falha de finalização** sem blob em memória — não há dados recuperáveis →
     irrecuperável;
   - **(c) falha de PERSISTÊNCIA** (`stage: 'storage'`) com o Blob original ainda
     disponível e íntegro (bytes > 0) → nova tentativa de persistência POSSÍVEL.
2. **Há (c)?** `retryPersist()` chama `runPersistRetry`, que NÃO passa por
   `finishRecording`/`stopRecorders`: re-persiste SÓ os formatos retryable, cada um
   com id próprio gerado pelo mesmo `persistTake` da finalização inicial (nunca
   sobrescreve tomada). Formatos já salvos não são tocados — `ASPECT_SAVED` do
   reducer não duplica e não remove ninguém da lista; os downloads continuam.
3. **Não há (c)?** O botão "Tentar novamente" não aparece; no lugar dele fica
   "Iniciar nova gravação" (`startNewAfterFailure`), com a mensagem "Não há como
   recuperar este vídeo — inicie uma nova gravação. Os formatos já salvos continuam
   disponíveis para download." A nova gravação cria uma tomada NOVA (id próprio).
4. `runFinalization` documenta expressamente que roda UMA ÚNICA vez por tomada —
   nada do caminho de recuperação re-executa a finalização.

## 3. Roteiro manual para o dono (preview, 8 cenários)

Pré-requisitos: abrir o preview do Estúdio (`/estudio/<id>`), permitir câmera +
microfone, ter um projeto com ao menos 1 slide. Abrir o DevTools (F12) → Console.

**Limpar a simulação antes e depois de cada cenário:**

```js
localStorage.removeItem('rv_dev_faults')
location.reload()
```

**Cenário 1 — gravação normal dos dois formatos**

1. Garanta a flag limpa (comando acima). Clique "Gravar". Aguarde 5 s, pause, "Concluir".
2. Esperado: badges "Horizontal 16:9 · Salvo localmente" e "Vertical 9:16 · Salvo
   localmente"; badge global "Salvo localmente"; toast verde de conclusão; os dois
   arquivos aparecem em "Tomadas" e na Biblioteca; navegação para Biblioteca funciona
   sem diálogo.

**Cenário 2 — falha do horizontal preserva o vertical**

1. `localStorage.setItem('rv_dev_faults','h'); location.reload()`
2. Grave 5 s e "Concluir".
3. Esperado: badge "Horizontal 16:9 · Falhou"; badge "Vertical 9:16 · Salvo localmente";
   badge global "Concluído parcialmente" (nunca "Salvo localmente"); toast amigável
   citando "16:9 falhou … 9:16 foi salvo"; o arquivo vertical aparece na Biblioteca
   e abre com vídeo; tentar sair da página abre o diálogo de confirmação.

**Cenário 3 — falha do vertical preserva o horizontal**

1. `localStorage.setItem('rv_dev_faults','v'); location.reload()` e repita o cenário 2
   invertendo as expectativas (16:9 salvo, 9:16 Falhou).

**Cenário 4 — conclusão parcial nunca vira "salvo"**

1. `localStorage.setItem('rv_dev_faults','pv'); location.reload()`
2. Grave e "Concluir".
3. Esperado: badge global "Concluído parcialmente" com a linha "9:16 não pôde ser
   salvo: …" logo abaixo; os badges mostram 16:9 "Salvo localmente" e 9:16 "Falhou";
   em NENHUM momento aparece "Salvo localmente" como estado global.

**Cenário 5 — mensagem específica do formato afetado**

1. Repita o cenário 2 e o 4.
2. Esperado: a mensagem citada no badge global e no toast nomeia o formato exato
   (16:9 ou 9:16) e o estágio ("não gravou" × "não pôde ser salvo").

**Cenário 6 — proteção de navegação durante conclusão incompleta**

1. Com a flag `h` ativa, grave e "Concluir" (estado `partial`).
2. Clique em "Biblioteca" no menu interno → deve abrir o diálogo de confirmação de
   saída; "Cancelar" permanece no Estúdio.
3. Recarregue a página (F5) → deve aparecer o aviso nativo do navegador.
4. Confirme "Sair mesmo assim" → navega ocorre; o arquivo vertical permanece na
   Biblioteca.

**Cenário 7 — "Concluir mesmo assim" não descarta arquivos válidos**

1. Cenário 6 até o estado `partial`.
2. Antes de sair, verifique em DevTools → Application → IndexedDB → `rv-studio` →
   `takes`: deve existir 1 registro do aspecto `9:16`.
3. Clique "Concluir mesmo assim" → o registro permanece (a ação só limpa o estado
   de erro); a Biblioteca lista a tomada vertical.

**Cenário 8a — "Tentar salvar novamente" (falha de PERSISTÊNCIA, Blob recuperável)**

1. `localStorage.setItem('rv_dev_faults','v'); location.reload()`
2. Grave 5 s e "Concluir" (estado `partial`: 16:9 salvo, 9:16 falhou no armazenamento
   — o Blob do 9:16 continua em memória).
3. Confirme na seção vermelha de falhas a mensagem "Não há como recuperar…" NÃO
   aparece; no lugar: "O arquivo desta tomada ainda está disponível — você pode tentar
   salvá-lo novamente sem afetar os formatos já salvos."
4. Clique "Tentar salvar novamente".
5. Esperado: badge global passa por "Salvando" e volta para "Salvo localmente"; badge
   "Vertical 9:16 · Salvo localmente"; o download do 16:9 NÃO desaparece em nenhum
   momento; em DevTools → IndexedDB → `rv-studio` → `takes` existe agora UM registro
   do 9:16 com id próprio, e o registro do 16:9 continua intacto (nenhum sobrescrito).
6. **Limpe a flag**: `localStorage.removeItem('rv_dev_faults'); location.reload()`.

**Cenário 8b — recuperação impossível → "Iniciar nova gravação" (nova tomada)**

1. `localStorage.setItem('rv_dev_faults','h'); location.reload()`
2. Grave 5 s e "Concluir" (estado `partial`: 9:16 salvo, 16:9 falhou na captura —
   não há Blob do 16:9).
3. Esperado: NÃO existe botão "Tentar salvar novamente"; no lugar, "Iniciar nova
   gravação", com a mensagem "Não há como recuperar este vídeo — inicie uma nova
   gravação. Os formatos já salvos continuam disponíveis para download."
4. Clique "Iniciar nova gravação" e grave de novo (flag ainda `h`, depois de 5 s
   "Concluir").
5. Esperado: a nova tomada do 9:16 aparece na Biblioteca ALÉM da anterior (duas
   tomadas verticais, ids diferentes — nada sobrescrito); o download do primeiro 9:16
   segue disponível no card de resultados.
6. **Limpe a flag**: `localStorage.removeItem('rv_dev_faults'); location.reload()`.

## 4. Testes automatizados (status expresso)

- **NUNCA EXECUTADOS.** A plataforma Skip não roda a suíte e o package.json é
  protegido contra escrita de IA (preventAI) — vitest/jsdom/@testing-library não
  estão instalados neste ambiente.
- Revisados e corrigidos nesta rodada: `tests/recordingFlow.test.ts` — os cenários
  (b) e (c) esperavam `saved: []`, contrário à implementação real (que preserva o
  formato saudável e termina em `partial`); corrigidos para `saved: ['9:16']` /
  `['16:9']`. Adicionados 7 testes do gate de simulação (seção "gate de simulação
  dev-only") — réplica pura da lógica de `devFaults.ts`, executável sem
  `import.meta.env.DEV`.
- P-6.2 (esta rodada): nova suíte "P-6.2 — recuperação após conclusão parcial" em
  `tests/recordingFlow.test.ts` com os 6 cenários exigidos: (1) falha do horizontal
  com vertical preservado; (2) falha do vertical com horizontal preservado;
  (3) nova tentativa de persistência quando o Blob ainda existe; (4) impedimento de
  nova finalização com buffers consumidos; (5) downloads preservados após conclusão
  parcial; (6) nova gravação sem sobrescrever a tomada anterior. Também novos testes
  de badge "P-6.2 — ações de recuperação" em `tests/recordingStatusBadge.test.tsx`
  (retry com blob × "Iniciar nova gravação" sem blob × "Concluir mesmo assim").
- Para rodar localmente: instalar `vitest`, `jsdom`, `@testing-library/react` e
  trocar o script `test` por `vitest run`; então `pnpm vitest run`
  (6 + 7 = 13 cenários em recordingFlow.test.ts, mais useStudioRecorder e badges).
