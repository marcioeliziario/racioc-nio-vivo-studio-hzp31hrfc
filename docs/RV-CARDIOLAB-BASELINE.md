# RV CardioLab — baseline e limites

**Data:** 17/12/2026  
**Branch:** `claude/rv-cardiolab`  
**Base:** `27c21db07a5d234682b61b6467f085c90f294cb4`  

## Auditoria de artefatos

`Heart_Sounds.zip`, relatório de auditoria, DXR, CXT e outros artefatos de sons cardíacos não foram encontrados no workspace autorizado. Nenhum áudio externo foi executado, copiado ou incorporado. O MVP usa uma síntese original baseada em envelopes matemáticos.

## Implementado

- Motor de ciclo cardíaco determinístico em `src/lib/cardio/cardioEngine.ts`.
- Relógio compartilhado para ciclo, fase mecânica e fonocardiograma sintético.
- B1, B2, desdobramento de B2, B3, B4 e sopros sintéticos de estenose aórtica, insuficiência mitral, insuficiência aórtica e estenose mitral.
- Ajuste de frequência, foco, intensidade, pausa, retomada, reinício, persistência local e modo ensino/avaliação.
- Catálogo com mecanismo, fase, foco, irradiação didática e limitações.
- Interface própria do Raciocínio Vivo em `/laboratorio/cardio`.

## Evidências

- `pnpm exec vitest run tests/cardioEngine.test.ts`: **4 passed**.
- `pnpm exec tsc --noEmit -p tsconfig.app.json`: **PASS**.
- Testes manuais de áudio real, mobile e acessibilidade: **NOT_RUN**.

## Limitações e gates

O MVP não reproduz gravações reais e não declara equivalência acústica com sons clínicos. A interface não usa autoplay nem sobreposição de áudio externo. Revisão clínica e licenciamento são obrigatórios antes de publicação. Manobras clínicas, aquisição real e integração de áudio licenciado permanecem pendentes.
