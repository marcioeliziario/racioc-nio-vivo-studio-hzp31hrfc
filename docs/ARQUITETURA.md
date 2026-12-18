# Arquitetura RV Studio

## Fonte canônica

`PresentationDocument` é o documento editável. Cenas contêm objetos, notas privadas, referências, revelação progressiva e dados visuais. O JSON v1 permanece compatível.

## Persistência

- Apresentações e recursos locais: IndexedDB.
- Binários: Blob original preservado; nunca em localStorage.
- Exportação portátil: RVDeck com manifesto lógico, documento, recursos referenciados, MIME e SHA-256.
- localStorage ainda guarda compatibilidade de documentos legados; migração para armazenamento versionado é evolução P9.

## Segurança

Importações validam esquema, limites, tipos, hashes e referências. RVDeck não executa JavaScript/HTML/SVG importado. IDs conflitantes são regenerados para documentos, cenas e objetos; recursos são deduplicados por hash e owner.

## Apresentação e gravação

O apresentador público deriva do estado React e mantém notas fora da árvore pública. O gravador existente permanece em `useStudioRecorder`; `recordingBridge` reduz o documento a frames públicos sem notas ou referências privadas.

## Integrações futuras

RV Live requer servidor autoritativo e avaliação de infraestrutura. RV Cursos requer contrato autenticado, idempotência e auditoria. Nenhuma dessas integrações está implementada ou deve ser inferida pela existência de tipos locais.
