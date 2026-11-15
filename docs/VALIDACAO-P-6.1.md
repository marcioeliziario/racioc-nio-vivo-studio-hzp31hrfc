# Validação P-6.1 — Monitoramento independente dos gravadores (versão 0.0.30)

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

| #   | Cenário                                              | Resultado                             | Evidência                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Os dois formatos gravam e salvam normalmente         | **Escrito, não executado**            | `runFinalization` persiste cada formato e só dispara `COMPLETED` com `failed.length === 0 && saved.length === aspects.length` (recordingFlow.ts 251-252); teste (a) de recordingFlow.test.ts e (a) de useStudioRecorder.test.ts cobrem o caminho |
| 2   | Falha do HORIZONTAL preserva o vertical              | **Escrito, não executado**            | `stopOne` devolve `null` para o slot 16:9 → `runFinalization` registra `ASPECT_FAILED` só do 16:9 e persiste o resultado do 9:16 → `PARTIAL` com `saved: ['9:16']`; testes (b) e (e)                                                             |
| 3   | Falha do VERTICAL preserva o horizontal              | **Escrito, não executado**            | Simétrico ao #2 (loop por aspecto em recordingFlow.ts 222-247); teste (c)                                                                                                                                                                        |
| 4   | Conclusão parcial nunca aparece como "salvo"         | **Escrito, não executado**            | Ação `PARTIAL` do reducer produz fase `'partial'` (nunca `'saved'`); badge mostra "Concluído parcialmente"; teste (e) + teste de badge (a.2)                                                                                                     |
| 5   | Mensagem específica do formato afetado               | **Escrito, não executado**            | `failureMessageFor` por estágio ("16:9 não gravou…", "… não pôde ser salvo…"); toast do Estudio lista `failed` e `saved` por nome (Estudio.tsx 474-485); `AspectStatusBadges` mostra fase/erro por formato                                       |
| 6   | Navegação bloqueada com `partial`/`save-failed`      | **Escrito, não executado**            | `shouldBlockNavigation` devolve `true` para `partial` e `save-failed` (recordingFlow.ts 107-112); Estudio alimenta `blockActive` com ele + `useBlocker` (interna) + `beforeunload` (externa); teste (f)                                          |
| 7   | "Concluir mesmo assim" não descarta arquivos válidos | **Comprovado por inspeção de código** | `onDiscardFailure` só despacha `RESET` e limpa o bypass (Estudio.tsx 715-718) — NÃO chama `deleteTake`, não toca no IndexedDB; os takes salvos antes do `RESET` continuam na Biblioteca                                                          |
| 8   | "Tentar novamente" tem comportamento definido        | **LACUNA DOCUMENTADA** — ver seção 2  | Comportamento atual é determinístico mas não útil em todos os casos; não sobrescreve gravação válida (sem `deleteTake`, ids aleatórios), porém há efeitos colaterais indesejados                                                                 |

## 2. Achado: comportamento atual de "Tentar novamente" (onRetry)

**O que o código faz hoje** (`onRetry={() => void finishRecording()}`, Estudio.tsx 719):

1. Re-executa `finishRecording` por inteiro: `FINALIZING` → `recorder.stop()` → persist.
2. Como a primeira finalização JÁ esvaziou `slotsRef` (stop concluído, useStudioRecorder
   linha ~302), `recorder.stop()` devolve `[]` imediatamente. `runFinalization` então
   marca os DOIS formatos como "não produziu dados" → fase `save-failed`.
3. Propriedades desejáveis que JÁ valem: não há `deleteTake` em nenhum caminho de retry;
   `saveTake` usa id aleatório (nunca sobrescreve um registro existente); os arquivos já
   persistidos permanecem íntegros no IndexedDB e na Biblioteca.
4. **Efeitos colaterais Problemáticos**:
   - O retry NUNCA recupera nada: os gravadores já foram encerrados e os blobs em
     memória foram descartados pelo primeiro stop.
   - `setResults(savedResultsRef.current)` (Estudio.tsx 454) roda com a ref vazia →
     a lista "Baixar arquivos" da UI é esvaziada, embora os arquivos continuem no
     IndexedDB/Biblioteca.
   - Se o usuário retry quando a primeira finalização foi `partial`, o estado piora
     visualmente para `save-failed` com uma mensagem enganosa ("não produziu dados")
     sobre um formato cujo arquivo está salvo.

**Proposta registrada para a próxima rodada (NÃO implementada aqui, por escopo):**
fazer o retry operar apenas sobre o que ainda pode falhar — (a) desabilitar "Tentar
novamente" quando os slots já foram encerrados (só resta "Concluir mesmo assim" +
baixar da Biblioteca), ou (b) re-persistir somente os aspectos em `failed` cujo blob
ainda esteja em memória. Além disso, preservar `results` já salvos entre tentativas
(não sobrescrever com a ref vazia).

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

**Cenário 8 — "Tentar novamente" (comportamento definido; lacuna conhecida)**

1. Com a flag `v` ativa, grave e "Concluir" (estado `partial`).
2. Clique "Tentar novamente".
3. Esperado (comportamento ATUAL, documentado na seção 2): o estado global vira
   "Falha ao salvar" com ambos os formatos marcados como "não produziu dados" —
   mensagens enganosas, pois o horizontal já estava salvo; a lista de download some;
   NENHUM arquivo do IndexedDB é apagado ou sobrescrito.
4. Confirme na Biblioteca que a tomada horizontal continua lá e intacta.
5. **Limpe a flag**: `localStorage.removeItem('rv_dev_faults'); location.reload()`.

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
- Para rodar localmente: instalar `vitest`, `jsdom`, `@testing-library/react` e
  trocar o script `test` por `vitest run`; então `pnpm vitest run`
  (6 + 7 = 13 cenários em recordingFlow.test.ts, mais useStudioRecorder e badges).
