# RV ECG Lab — baseline e limites

**Data:** 17/12/2026  
**Branch:** `claude/rv-ecg-lab`  
**Base:** `49cfbb258644c470475cbb533b17696374fe74c6` (Studio 1C)  
**Fonte de auditoria/artefatos:** os arquivos `RV_ECG_Lab_Relatorio_Auditoria.html` e `Simulador de ECG.exe` não foram encontrados no workspace autorizado. Nenhum binário ou material externo foi executado ou incorporado.

## Implementado

- Motor determinístico em `src/lib/ecg/ecgEngine.ts`, com relógio de simulação, seed, 12 derivações relacionadas por vetores, frequência, PR, QRS, QT, eixo, amplitude, ruído, velocidade e ganho.
- Catálogo MVP de ritmo sinusal, bradicardia/taquicardia sinusais, FA, flutter, extrassístoles atrial/ventricular, bloqueios AV, TSV, TV e FV.
- Estado serializável, recuperação por `localStorage` isolado para o usuário, pausa/retomada, reset, exercício com resposta oculta e exportação JSON.
- Interface original do Raciocínio Vivo em `/laboratorio/ecg`, com aviso permanente de sinal sintético/educacional e sem uso diagnóstico.
- Derivação II em grade visual, catálogo de derivações e controles de calibração didática.

## Evidências

- `pnpm exec vitest run tests/ecgEngine.test.ts`: **5 passed**.
- `pnpm exec tsc --noEmit -p tsconfig.app.json`: **PASS**.
- `pnpm lint`: **PASS com avisos preexistentes**.
- `pnpm run build`: **PASS**.
- Testes manuais em navegador/dispositivos móveis: **NOT_RUN**.

## Limites

O motor é uma representação didática sintética, não uma fonte clínica, não reproduz aquisição real, não diferencia subtipos clínicos de bloqueios/ritmos e não deve ser usado para diagnóstico. Revisão clínica obrigatória antes de publicação. Licença/proveniência de artefatos externos permanece pendente porque os arquivos não foram encontrados.
